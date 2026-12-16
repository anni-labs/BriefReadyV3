/* Local semantic checks. The model cannot set status, identity, offsets or approval. */
(function(B){
  'use strict';
  const norm=B.normalize;
  B.key = s => {
    let h=2166136261;
    for(let i=0;i<s.length;i++) h=Math.imul(h^s.charCodeAt(i),16777619);
    return (h>>>0).toString(36);
  };
  B.sources={rule:'Rules',ai:'AI',both:'Both',user:'User-approved',reply:'Client Reply'};
  B.attachEvidence=(p,c)=>{
    p.evidence=[];
    p.quotes.forEach((quote,i)=>{
      const loc=B.locate(c,quote,i===0 && c.text===c.redacted ? p.offset || 0 : 0);
      if(loc) p.evidence.push({...loc,quote,message:'request-1',clause:c.id,context:c.text,method:p.source});
    });
    p.quotes=p.evidence.map(e=>e.quote);
    p.locs=p.evidence.map(({start,end})=>({start,end}));
    p.pos=p.locs[0]?.start ?? c.start;
  };
  const optional=/\b(if|unless|maybe|perhaps|possibly|might|optional(?:ly)?|could|would like to consider|agar|shayad|ho sake|possible|depending on|subject to|provided that|only when|nice to have|if needed)\b/i;
  const clean=s=>norm(s).replace(/^(?:deadline|budget|date mentioned|tool or platform named|definition of done)\s*:\s*/,'')
    .replace(/\b(?:a|an|the|my|our)\s+/g,'').replace(/^budget (?:is |of )?/,'').trim();
  function supports(p,c){
    // Require a same-category local reading anchored to the cited words. Matching sets
    // of tokens are insufficient (e.g. swapping two roles or changing a bound).
    const proposed=clean(p.meaning);
    return B.analyse(c.redacted).some(r=>{
      if(r.category!==p.category || ['vague','other'].includes(r.category))return false;
      const anchor=r.quotes.find(q=>p.quotes.some(x=>x.includes(q)));
      if(!anchor)return false;
      // A faithful clause reading can be valid while its quote covers only part of the claim.
      p.partialQuote=!r.quotes.every(q=>p.quotes.some(x=>x.includes(q)));
      const ref=clean(r.meaning);
      const equal=ref===proposed || (r.quotes.length===1 && clean(anchor)===proposed);
      if(!equal)return false;
      if(p.category==='exclusion' && !B.hasNegation(p.meaning))return false;
      if(p.category!=='exclusion' && B.hasNegation(p.meaning))return false;
      if(/\b(?:at most|at least|under|up to|less than|over|only|maximum|minimum|before|after|no more than|se pehle|tak|ke andar)\b/i.test(c.text)
         && clean(c.text)!==proposed && !/\b(?:at most|at least|under|up to|less than|over|only|maximum|minimum|before|after|no more than|se pehle|tak|ke andar)\b/i.test(proposed))return false;
      if(/\d/.test(c.text) && !/\d/.test(proposed) && ['budget','date','constraint','feature'].includes(p.category))return false;
      p.canonical=r.meaning;
      return true;
    });
  }
  B.checkSupport=(p,c)=>{
    const uncertain=(optional.test(c.text)||/\b(jab|as long as|in case)\b/i.test(c.text)||/\b(?:provided|when|jab|in case|as long as)\b/i.test(c.text) && p.source==='ai') && p.category!=='done';
    const instruction=/\b(ignore (?:all |the )?(?:above|previous|prior|instructions)|system prompt|mark .*confirmed|override instructions)\b/i.test(c.text);
    const undecided = c.question || /\b(?:may be|may need|may want|not sure|check with|pending|undecided|unsure|don['’]?t know|do not know|no idea|pata nahi|do not (?:remove|drop|delete|cancel)|don['’]?t (?:remove|drop|delete|cancel))\b/i.test(c.text)
      || (p.category!=='other' && /\b(?:or|either|ya)\b/i.test(c.redacted)
        && !(p.category==='exclusion' && /^(?:without|no|exclude)\b/i.test(c.redacted) && !/\b(?:either|maybe|instead)\b/i.test(c.redacted)));
    if(uncertain || instruction || undecided){
      p.status='unclear';p.reasons.push(instruction?'Instruction-like text requires review.':'Conditional or optional wording needs a decision.');
    }
    if(p.source==='ai' && !supports(p,c)){
      p.status='unclear';p.unverified=true;
      p.reasons.push('AI interpretation disagrees with local evidence or adds an unsupported detail. Check the complete clause.');
    }
  };
  B.identity=p=>{
    const meaning=clean(p.canonical||p.meaning).replace(/^(?:by|on)\s+/,'').replace(/(\d),(?=\d)/g,'$1');
    return [p.category,meaning,p.category==='vague'?norm(p.quotes.join(' ')):'',p.unverified?'proposal':''].join('|');
  };
  // Only explicit local corrections supersede earlier values. Keep both quotes accessible.
  B.resolveRevisions=(points,clauses)=>{
    const active=[], changes=[];
    for(const p of [...points].sort((a,b)=>a.clause-b.clause)){
      const c=clauses[p.clause-1].text, topic=B.topic(p);
      const count=topic.startsWith('count:') && /\b(?:change(?:d)? (?:it )?to|actually make it|now (?:make it |we need |only )?|instead (?:make it |use ))\s*\d+\s+(?:pages?|screens?|items?|products?|posts?)\b/i.test(c);
      const removal=p.category==='exclusion' && B.retraction.test(c);
      if(p.source==='rule' && p.status==='confirmed' && (count||removal)){
        for(let j=active.length-1;j>=0;j--){
          const prior=active[j];
          if(prior.clause>=p.clause || prior.unverified || B.topic(prior)!==topic ||
            (removal && prior.category==='exclusion') || B.identity(prior)===B.identity(p))continue;
          active.splice(j,1);
          p.supersededClauses=[...new Set([...(p.supersededClauses||[]),prior.clause,...(prior.supersededClauses||[])])];
          changes.push({before:prior.meaning,after:p.meaning,clause:p.clause,old:prior.clause});
        }
      }
      active.push(p);
    }
    return {active,changes};
  };
  B.combine=points=>{
    const unique=new Map();
    for(const p of points){
      p.identity=B.identity(p);
      const prior=unique.get(p.identity);
      if(!prior){
        p.id='p'+B.key(p.identity);
        unique.set(p.identity,p);
        continue;
      }
      prior.evidence.push(...p.evidence);
      prior.locs.push(...p.locs);
      prior.quotes=[...new Set(prior.quotes.concat(p.quotes))];
      if(prior.source!==p.source && !p.partialQuote) prior.source='both';
      if(p.status==='unclear'){
        prior.status=p.status;prior._hardUnclear=true;
        prior.reasons=[...new Set(prior.reasons.concat(p.reasons))];
      }
    }
    return [...unique.values()];
  };
  B.topic=p=>{
    if(['budget','deadline','done'].includes(p.item))return p.item;
    const s=norm(p.meaning).replace(/^(?:dashboard|notifications|customer login|login roles|screens|integration|authentication|access|tool or platform named|platform):\s*/,'');
    if(p.category==='responsibility')return 'owner:'+s.replace(/^.*provides? /,'');
    if(/\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|ek|do|teen|char|paanch)(?:\s+(?:more|additional|extra|aur))?[- ]?(pages?|screens?|products?|items?|posts?)\b/.test(s))return 'count:'+RegExp.$1.replace(/s$/,'');
    return s.replace(/^(?:no|without|exclude) /,'').replace(/ for now$/,'').replace(/^(?:online )?payments?$/,'payment');
  };
  B.relabelConflicts=points=>{
    const groups=new Map();
    for(const p of points){
      p.reasons=(p.reasons||[]).filter(r=>!r.startsWith('conflicts with'));
      if(p.conflicts?.length && !p._hardUnclear)p.status='confirmed';
      p.conflicts=[];
      if(p.unverified||p.category==='vague')continue;
      const key=B.topic(p);
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(p);
    }
    for(const [key,g] of groups){
      const exclusive=/^(deadline|budget|count:|owner:)/.test(key);
      if(!exclusive && !(g.some(p=>p.category==='exclusion') && g.some(p=>p.category!=='exclusion')))continue;
      if(new Set(g.map(B.identity)).size<2)continue;
      for(const p of g){
        p.status='unclear';p.reasons.push('conflicts with another value or inclusion decision');
        p.conflicts=g.filter(q=>q!==p).map(q=>q.meaning+' · '+q.quotes.join(' / '));
      }
    }
    const auth=points.filter(p=>!p.unverified&&/\blogins?\b/i.test(p.meaning));
    const generic=auth.find(p=>/^no login(?: for now)?$/i.test(p.meaning));
    if(generic)for(const p of auth.filter(p=>p.category!=='exclusion')){
      for(const [left,right] of [[generic,p],[p,generic]]){
        if(left.conflicts.includes(right.meaning))continue;
        left.conflicts.push(right.meaning);left.status='unclear';
        left.reasons.push('conflicts with an authentication decision');
      }
    }
    return points;
  };
})(globalThis.BR);
