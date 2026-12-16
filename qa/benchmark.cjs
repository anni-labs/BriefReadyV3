// Synthetic fixtures only. No user draft, secret, raw response or client text is printed.
const B=require('./load.cjs'),vm=require('node:vm'),fs=require('node:fs');
const original=B.TEST_REQUESTS, frozen=require('./frozen.json').map(([lang,text,labels],i)=>({lang,text,labels,id:'V7-'+(i+1)}));
const all=original.concat(frozen);
const measure=process.argv.includes('--live');
const endpoint=process.env.BR_WORKER_URL,origin=process.env.BR_ORIGIN;
const suite=fs.readFileSync(require.resolve('../tests.js'),'utf8');
function check(request,review){
 // Reuse the unmodified original evaluator on the selected review.
 const isolated={BR:{...B,review:()=>review}};
 vm.runInNewContext(suite,isolated);
 return isolated.BR.runRequest(request);
}
const pct=(a,b)=>b?+(100*a/b).toFixed(2):null;
function summarize(rows){
 const times=rows.map(r=>r.ms).sort((a,b)=>a-b);
 let right=0,checks=0,full=0,legacy=0,wrong=0,spans=0,exact=0,covered=0,clauses=0;
 let tp=0,pred=0,expected=0,perfect=0,unsafe=0,conflicts=0,hit=0,fp=0;
 const langs={};
 for(const {req,review:r} of rows){
  const lang=langs[req.lang]??={total:0,complete:0};lang.total++;
  for(const c of r.coverage)if(c.state!=='skipped'){clauses++;if(c.state==='understood')covered++;}
  for(const p of r.points)for(const e of p.evidence){spans++;if(e.quote===req.text.slice(e.start,e.end))exact++;}
  if(!req.labels){
   const test=check(req,r);right+=test.passed;checks+=test.total;legacy++;wrong+=test.wrongConfirmed;
   if(test.ok){full++;lang.complete++;}
   continue;
  }
  const remaining=r.points.slice();expected+=req.labels.length;pred+=remaining.length;
  let correct=0;
  for(const [category,part,status='confirmed'] of req.labels){
    const i=remaining.findIndex(p=>p.category===category && p.status===status && p.evidence.some(e=>e.quote.includes(part)));
    if(i>=0){correct++;tp++;remaining.splice(i,1);}
  }
  unsafe+=remaining.filter(p=>p.status==='confirmed').length;
  if(correct===req.labels.length&&!remaining.length){perfect++;lang.complete++;}
  const target=req.labels.some(([k,,s])=>['budget','date'].includes(k)&&s==='unclear');
  const detected=r.points.some(p=>p.conflicts?.length);
  if(target){conflicts++;if(detected)hit++;}else if(detected)fp++;
 }
 return {requests:rows.length,legacy:{right,checks,full,requests:legacy,wrongConfirmedChecks:wrong},
 frozen:{labelsMatched:tp,predicted:pred,expected,precisionPct:pct(tp,pred),recallPct:pct(tp,expected),perfect,requests:rows.length-legacy,
 unmatchedConfirmed:unsafe,conflicts,detected:hit,falseAlarms:fp},
 byLanguage:langs,clauseCoverage:{covered,clauses,pct:pct(covered,clauses)},evidence:{exact,spans},
 latencyMs:{median:times.length?+times[Math.floor(times.length/2)].toFixed(3):null,p95:times.length?+times[Math.ceil(.95*times.length)-1].toFixed(3):null}};
}
async function main(){
 const rows=[];
 for(const req of all){
   const t=performance.now(),review=B.review(req.text);
   rows.push({req,review,ms:performance.now()-t});
 }
 const report={node:process.version,rules:summarize(rows),live:'Not run'};
 if(measure){
  if(!endpoint||!origin||!/^https:\/\//.test(endpoint)||!/^https:\/\//.test(origin)||new URL(endpoint).username||new URL(endpoint).search)throw Error('Set BR_WORKER_URL to a public HTTPS Worker endpoint without credentials and BR_ORIGIN to its allowed HTTPS origin.');
  const success=[],models={},failures={},latencies=[];
  for(const req of all){
    const start=performance.now();
    try{
     const res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:B.AI.payload(req.text),redirect:'error',signal:AbortSignal.timeout(30000)});
     const data=await res.json();
     if(!res.ok||data.ok!==true||typeof data.reply!=='string'||!/^gemini-[\w.-]+$/.test(data.model))throw Error('upstream');
     const result=B.AI.reviewFromReply(req.text,B.splitClauses(req.text),data.reply,data.model,JSON.parse(B.AI.payload(req.text)).clauses);
     if(!result.review||result.review.mode!=='ai')throw Error('fallback');
     models[data.model]=(models[data.model]||0)+1;
     success.push({req,review:result.review,ms:performance.now()-start});
    }catch(e){
     const key=['fallback','upstream'].includes(e.message)?e.message:'transportOrFormat';
     failures[key]=(failures[key]||0)+1;
    }
    latencies.push(performance.now()-start);
    if(req!==all.at(-1))await new Promise(resolve=>setTimeout(resolve,8100));
  }
  report.live={attempted:all.length,models,failures,failurePct:pct(all.length-success.length,all.length),
   rulesFallbackPct:pct(all.length-success.length,all.length),meanAttemptMs:latencies.reduce((a,b)=>a+b,0)/all.length,
   hybridSuccessOnly:summarize(success),pairedRules:summarize(rows.filter(x=>success.some(y=>y.req.id===x.req.id)))};
  if(!success.length)process.exitCode=2;
 }
 console.log(JSON.stringify(report,null,2));
}
main().catch(e=>{console.error(e.message.startsWith('Set BR_')?e.message:'Benchmark stopped. Check endpoint settings.');process.exitCode=1;});
