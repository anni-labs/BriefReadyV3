/* A reply always references an immutable copy of the sent message, including edits. */
(function(B){
  'use strict';
  B.snapshot=(text,questions)=>{
    const parts=text.split(/(?=^\s*\d+[.):]\s*)/m).map(x=>x.trim()).filter(x=>/^\d+[.):]/.test(x));
    const items=parts.map(part=>{
      const [,num,ask]=part.match(/^(\d+)[.):]\s*([^\n]*)/);
      const q=questions.find(x=>x.ask===ask.trim());
      const options={};
      for(const m of part.matchAll(/^\s*([A-Z])[.)]\s*(.+)$/gm))options[m[1]]=m[2].trim();
      return {num,ask:ask.trim(),options,key:q?.key||'custom-'+B.key(ask),id:q?.id||'custom-'+B.key(ask),related:q?.pointIds||[]};
    });
    if(new Set(items.map(x=>x.num)).size!==items.length)throw Error('Use each question number once.');
    return {text,items};
  };
  const cat={deliverable:'deliverable',budget:'budget',deadline:'date',content:'responsibility',done:'done',brand:'constraint',platform:'constraint',format:'constraint'};
  const BARE_YES=/^(?:yes|yeah|yep|yup|haan|ha|han|ok|okay|sure|fine)\.?$/i;
  const BARE_NO=/^(?:no|nah|nope|nahi|nhi|nako|नको|नाही)\.?$/i;
  const NUM_WORD={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,ek:1,do:2,teen:3,char:4,chaar:4,paanch:5,panch:5,chhe:6,saat:7,aath:8,nau:9,das:10};

  function isYesNoQuestion(q){
    if(!q)return false;
    const opts=Object.values(q.options||{});
    if(opts.length>=2 && opts.some(v=>/^(?:yes|include\b)/i.test(v)) && opts.some(v=>/^no\b/i.test(v)))return true;
    if(/^(?:what|when|which|how|who|where|kitna|kab)\b/i.test(q.ask||''))return false;
    return /^(?:is|are|do|does|did|should|can|could|will|would|have|has|kya)\b/i.test(q.ask||'');
  }

  function extractCorrection(value){
    const s=String(value||'').trim();
    const m=/^(?:correction[:,\s-]+)?(.+?)\s+(?:nahi|nahin|nhi|instead of|rather than|changed to|make it|actually)\s+(.+)$/i.exec(s)
      || /^not\s+([^,]+?),\s*(?:but\s+)?(.+)$/i.exec(s);
    if(!m)return null;
    const from=m[1].trim(), to=m[2].trim();
    if(!from || !to || /^(?:chahiye|needed|required|hona|karna|want|fix|done)$/i.test(to))return null;
    return {from,to};
  }

  const PAGE_UNIT_RE=/^(?:pages?|screens?|views?|tabs?|sections?|steps?|modules?|only|total|max|minimum|min|around|approx|approximately|plus|more|extra|additional|aur|or|and)$/i;
  const PAGE_NAME_RE=/\b(?:home|about|contact|menu|services?|products?|pricing|gallery|blog|faq|faqs|testimonials?|login|sign[- ]?up|dashboard|admin|cart|checkout|portfolio|landing|booking|profile|settings?|terms|privacy|career|team|shop|store|pages?|screens?|sections?|views?|tabs?|one|single)\b/i;
  const DONE_MEANING_RE=/\b(?:approv\w*|sign[- ]?off|accept\w*|confirm\w*|verify|verified|validat\w*|test(?:ed|ing|s)?|pass(?:ed|es|ing)?|live|deploy(?:ed|ment)?|launch(?:ed)?|release(?:d)?|complete(?:d|s)?|finish(?:ed|es)?|ready|review(?:ed)?|demo(?:ed)?|staging|production|milestone|handover|deliver(?:y|ed|able)?|checklist|bug[- ]?free|error[- ]?free|responsive|works?|running|uploads?|submits?|sends?|loads?|payment|invoice|happy|satisfied|agreed|final)\b/i;
  const BAD_UNIT_RE=/\b\d+\s+(?:bananas?|apples?|oranges?|mangoes?|cars?|dogs?|cats?|shoes?|pizzas?)\b/i;

  function validateTyped(key,value,q,fromChoice,isNeg){
    const reasons=[];
    const trimmed=String(value||'').trim();
    if (/\?|\b(?:unknown|not applicable|unconfirmed|not yet|no thanks|n\/a|not available)\b/i.test(trimmed))
      reasons.push('No definite decision was supplied.');
    if (['budget','deadline','done'].includes(key) && (isNeg || /\b(?:not|never|nahi|nhi)\b/i.test(trimmed)) && !/se (?:zyada|jyada|jyaada) nahi|not more than/i.test(trimmed))
      reasons.push('Negation does not establish a final value.');
    if(B.UNCERTAIN_REPLY_RE?.test(trimmed))reasons.push('Uncertain wording requires further clarification.');
    if(B.CONDITIONAL_REPLY_RE?.test(trimmed))reasons.push('Conditional phrasing cannot be marked Confirmed.');
    if(!isNeg && /\b(?:or|ya|either)\b/i.test(trimmed))reasons.push('Multiple alternatives require a clear choice.');

    if(BARE_YES.test(trimmed) || BARE_NO.test(trimmed)){
      if(!isYesNoQuestion(q)){
        reasons.push('Bare “'+trimmed+'” is insufficient for an open question.');
      }
      return reasons;
    }
    if(BAD_UNIT_RE.test(trimmed))reasons.push('Unsupported or non-relevant unit in answer.');

    if(key==='pages' && !fromChoice && !isNeg){
      if(B.ambiguousCount(trimmed) || /^0+(?:\s|$)/.test(trimmed) || /(?:^|\s)[-−]\d+/.test(trimmed)){
        reasons.push('Confirm a positive page or screen count.');
      }else{
        const hasDigit=/\d/.test(trimmed);
        if(hasDigit){
          const afterDigits=[...trimmed.matchAll(/\d[\d,]*\s+([a-zA-Z]+)/g)];
          const badAfter=afterDigits.find(m=>!PAGE_UNIT_RE.test(m[1]) && !PAGE_NAME_RE.test(m[1]));
          if(badAfter)reasons.push('Unsupported unit “'+badAfter[1]+'” for pages or screens.');
          const bareNum=/^\d+$/.test(trimmed)?Number(trimmed):null;
          if(bareNum!==null && (bareNum<=0 || bareNum>500))reasons.push('Page count must be between 1 and 500.');
        }else if(!PAGE_NAME_RE.test(trimmed) && !B.isPageText(trimmed)){
          reasons.push('Specify a positive page/screen count or named pages (e.g. Home, About, Contact).');
        }
      }
    }
    if(key==='budget' && !isNeg){
      if(B.incidentalCost(trimmed) && !/\bbudget\b/i.test(trimmed))reasons.push('This looks like a separate expense. Confirm the project budget explicitly.');
      const check=B.validateBudgetText?B.validateBudgetText(trimmed,trimmed):{ok:/\d/.test(trimmed),reason:'Budget needs a valid amount.'};
      if(!check.ok)reasons.push(check.reason);
    }
    if(key==='deadline' && !isNeg){
      const dates=B.findDates(trimmed);
      const hasIso=/\d{4}-\d{2}-\d{2}/.test(trimmed);
      if(!dates.length && !hasIso)reasons.push('No valid deadline date was stated.');
      else if(B.hasInvalidDate?.(trimmed))reasons.push('Invalid calendar date (verify day and month).');
      else if(B.FUZZY_DATE_RE?.test(trimmed))reasons.push('Fuzzy timeframe is not a fixed deadline.');
      else if(dates.length>1)reasons.push('Multiple dates mentioned; confirm one deadline.');
    }
    if(key==='done' && !fromChoice && !isNeg){
      const clean=trimmed.replace(/[^\w\s]/g,' ').trim();
      const words=clean.split(/\s+/).filter(Boolean);
      const hasCriteria=DONE_MEANING_RE.test(clean) || B.DONE_RE.test(trimmed) || B.DONE_HI_RE.test(trimmed);
      if(!reasons.length && ((words.length<2 && !DONE_MEANING_RE.test(clean)) || (clean.length<6 && words.length<2) || (!hasCriteria && !words.some(w=>/^(?:when|once|after|until|before|all|every|zero)$/i.test(w))))){
        reasons.push('Definition of done needs clear completion, testing, or approval criteria.');
      }
    }
    if(!fromChoice && !isNeg && !['budget','deadline','done','pages'].includes(key)){
      const clean=trimmed.replace(/[^\w\s]/g,' ').trim();
      const words=clean.split(/\s+/).filter(Boolean);
      if(words.length===1){
        const domainMap={
          content:/^(?:client|customer|we|us|i|builder|developer|designer|team|agency|both|shared|hum|ham|aap|you|already|ready)$/i,
          roles:/^(?:admin|admins|user|users|customer|customers|member|members|student|students|tutor|tutors|teacher|teachers|doctor|doctors|patient|patients|staff|editor|viewer|manager|owner|guest|public|single|both|all|none)$/i,
          platform:/^(?:android|ios|iphone|ipad|web|mobile|desktop|windows|mac|macos|linux|browser|responsive|cross|both|all)$/i,
          format:/^(?:svg|png|jpg|jpeg|webp|pdf|figma|psd|ai|eps|mp4|mov|zip|html|code|source|git|repo|web|print|digital|all|none)$/i,
          auth:/^(?:login|auth|authentication|otp|sso|email|phone|google|password|include|required|optional|none)$/i,
          payments:/^(?:razorpay|stripe|paytm|upi|gpay|phonepe|paypal|cod|cash|card|online|include|required|none)$/i,
          booking:/^(?:booking|appointment|reservation|calendar|slots?|required|include|none)$/i,
          admin:/^(?:admin|dashboard|panel|cms|required|include|none)$/i,
          notifications:/^(?:email|sms|push|whatsapp|alerts?|reminders?|required|include|none)$/i,
          integrations:/^(?:stripe|razorpay|google|crm|webhook|webhooks|api|slack|zapier|none|required|include)$/i
        };
        const keyStr=String(key||'');
        if(domainMap[keyStr] && !domainMap[keyStr].test(clean)){
          reasons.push('Reply “'+trimmed+'” does not clearly answer the '+keyStr+' question.');
        }else if(!keyStr.startsWith('detail-') && !['brand','deliverable'].includes(keyStr) && !domainMap[keyStr] && clean.length<12 && !/^(?:none|all|both|included?|required|optional)$/i.test(clean)){
          reasons.push('Answer is too brief or unrelated to confirm automatically.');
        }
      }
    }
    return reasons;
  }

  B.manualIssues=(key,value)=>{
    if(!['budget','deadline','done','pages'].includes(key))return [];
    const clean=value.replace(/^(?:budget|deadline|definition of done)\s*[:—-]\s*/i,'').trim();
    return validateTyped(key,clean,null,false,/^(?:no\b|without\b|nahi\b)/i.test(clean));
  };

  function proposal(snap,msg,raw,offset,num,answer,found){
    const q=num?snap?.items.find(x=>x.num===num):null;
    const letter=/^[a-z]$/i.test(answer)?answer.toUpperCase():null;
    const choice=letter?q?.options[letter]:null;
    const value=choice||answer;
    const key=q?.key||found?.key;
    const unknown=(!q && num)||(!q&&!found)|| (letter && !choice);
    const label=B.spec[key]?.[0]||q?.ask||found?.point.meaning||'Unmatched answer';
    const p=found?.point;

    const corr=!choice && !p ? extractCorrection(value) : null;
    const binaryYes=!choice && BARE_YES.test(value) && isYesNoQuestion(q);
    const binaryNo=!choice && BARE_NO.test(value) && isYesNoQuestion(q);

    let effectiveValue=value;
    if(binaryYes){
      const yesOpt=Object.values(q?.options||{}).find(v=>!/^no\b/i.test(v));
      effectiveValue=yesOpt||'Include '+label.toLowerCase();
    }else if(binaryNo){
      const noOpt=Object.values(q?.options||{}).find(v=>/^no\b/i.test(v));
      effectiveValue=noOpt||'No '+label.toLowerCase();
    }

    const negative=!corr && (binaryNo || /\bnako(?:y|t)?\b|नको|नाही/i.test(value) || /^(no\b|nahi\b|nahin\b|nhi\b|exclude\b|without\b|remove\b|drop\b|cancel\b)/i.test(value)
      || /\b(?:nahi chahiye|nhi chahiye|not needed|not required|no longer needed)\b/i.test(value));
    const category=p?.category||(negative && (isYesNoQuestion(q) || !['budget','deadline','done'].includes(key))?'exclusion':cat[key]||'feature');

    const typedReasons=[];
    if(unknown)typedReasons.push('Question or option does not match the saved round.');
    if(p?.status==='unclear')typedReasons.push(...(p.reasons?.length?p.reasons:['Answer needs clarification.']));
    if(corr){
      typedReasons.push('Correction detected (“'+corr.from+'” → “'+corr.to+'”). Verify final value.');
      typedReasons.push(...validateTyped(key,corr.to,q,false,false));
    }else if(!p){
      typedReasons.push(...validateTyped(key,value,q,!!choice,negative));
    }else if(!['other'].includes(p.category)){
      if(B.UNCERTAIN_REPLY_RE?.test(value))typedReasons.push('Uncertain wording requires further clarification.');
      if(B.CONDITIONAL_REPLY_RE?.test(value))typedReasons.push('Conditional phrasing cannot be confirmed.');
    }

    const unclear=unknown||p?.status==='unclear'||typedReasons.length>0;
    const reasons=[...new Set(typedReasons.length?typedReasons:(unclear?['Answer needs further clarification.']:[]))];
    const meaning=corr?(label+' — '+corr.to+' (replaces '+corr.from+')')
      :(p?.meaning || (binaryYes||binaryNo?effectiveValue:(choice && !cat[key]?choice:label+' — '+effectiveValue)));
    const evidence={message:msg,quote:raw,start:offset,end:offset+raw.length,clause:found?.clause||1,question:q?'Q'+num+' '+q.ask+(choice?' · '+letter+') '+choice:''):'',context:(q?'Q'+num+' '+q.ask+(choice?' · '+letter+') '+choice:'')+' → ':'')+raw,method:'reply'};
    return {key,num,label,unknown:!!unknown,question:q,correction:corr,point:{category,meaning,quotes:[raw],locs:[],clause:0,source:'reply',decision:key,
      item:key,status:unclear?'unclear':'confirmed',_hardUnclear:!!unclear,reasons,
      evidence:[evidence]}};
  }

  B.parseAnswers=(text,snap,msg)=>{
    const out=[];
    const tokens=[...text.matchAll(/(?:^|\.\s+(?=\d{1,3}[.):=])|,(?!\d{2,3}(?:[.,\s]|$))\s*|[;\n]\s*|\s+(?=\d+[A-Z]\b))\s*([1-9]\d{0,2})(?:[.=-](?!\d)\s*|[):]\s*|(?=[A-Za-z]\b)|\s+(?=[A-Za-z₹$]))/g)];
    const natural=(t,start)=>{
      if(!t.trim())return;
      const r=B.review(t);
      for(const c of r.clauses){
        const pts=r.points.filter(p=>p.evidence.some(e=>e.clause===c.id));
        if(!pts.length && !B.isFiller(c.text)){
          out.push(proposal(snap,msg,c.text,start+c.start,null,c.text,null));
        }
        for(const point of pts){
          const key=B.decisionKeys(point)[0]||'detail-'+B.key(B.topic(point));
          out.push(proposal(snap,msg,c.text,start+c.start,null,c.text,{key,point,clause:c.id}));
        }
      }
    };
    const valid=tokens.filter(m=>snap?.items.some(x=>x.num===m[1])||/[.):=-]/.test(m[0])||/\d[A-Za-z]\b/.test(m[0]));
    natural(text.slice(0,valid[0]?.index??text.length),0);
    valid.forEach((m,i)=>{
      const start=m.index+m[0].indexOf(m[1]),end=valid[i+1]?.index??text.length;
      const raw=text.slice(start,end).trimEnd(),answer=text.slice(m.index+m[0].length,end).trim();
      if(answer)out.push(proposal(snap,msg,raw,start,m[1],answer));
    });

    const groups=new Map();
    for(const item of out){
      const gKey=['budget','deadline','done','deliverable'].includes(item.key)?'k:'+item.key:item.num?'q:'+item.num:null;
      if(!gKey)continue;
      if(!groups.has(gKey))groups.set(gKey,[]);
      groups.get(gKey).push(item);
    }
    for(const [,items] of groups){
      if(items.length<2)continue;
      const vals=new Set(items.map(x=>B.normalize(x.point.meaning)+'|'+x.point.category));
      if(vals.size<2)continue;
      for(const item of items){
        item.point.status='unclear';
        item.point._hardUnclear=true;
        item.point.conflicts=items.filter(o=>o!==item).map(o=>o.point.meaning);
        item.point.reasons=[...new Set([...(item.point.reasons||[]),'Multiple conflicting answers provided for the same question.'])];
      }
    }
    return out;
  };

  function parseQuantity(p){
    const text=(p.meaning+' '+(p.quotes||[]).join(' ')).toLowerCase();
    const m=/\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|ek|do|teen|char|chaar|paanch|panch|chhe|saat|aath|nau|das)(?:\s+(more|additional|extra|aur))?\s+(pages?|screens?|products?|items?|posts?)\b/i.exec(text);
    if(!m)return null;
    const count=/^\d+$/.test(m[1])?Number(m[1]):NUM_WORD[m[1].toLowerCase()];
    if(!count)return null;
    const additive=!p.computedTotal && (!!m[2] || /\b(?:add|more|additional|extra|aur)\b/i.test((p.quotes||[]).join(' ')));
    return {count,unit:m[3].toLowerCase().replace(/s$/,''),additive};
  }

  B.compare=(old,now)=>{
    const used=new Set(),nowUsed=new Set(),changes=[];

    // 1. Explicit exclusions removing an active baseline requirement
    for(const p of now){
      if(p.category!=='exclusion' || p.status!=='confirmed')continue;
      const t=B.topic(p);
      const prev=old.find(x=>!used.has(x)&&x.category!=='exclusion'&&(B.topic(x)===t||(p.item&&x.item===p.item)));
      if(prev){
        used.add(prev);nowUsed.add(p);
        changes.push({kind:'Removed',explicit:true,changeType:'explicit_removal',before:prev,point:prev,evidencePoint:p});
      }
    }

    // 2. Direct modifications (including additive count increments) and additions/refinements
    for(const p of now){
      if(nowUsed.has(p))continue;
      const prev=old.find(x=>!used.has(x)&&B.identity(x)===B.identity(p))||
        old.find(x=>!used.has(x)&&((x.id && x.id===p.id) || B.topic(x)===B.topic(p) ||
          (p.category==='responsibility' && x.category===p.category && x.item===p.item)));
      if(prev){
        used.add(prev);
        const qPrev=parseQuantity(prev), qNow=parseQuantity(p);
        if(prev.meaning===p.meaning && prev.status===p.status && prev.source===p.source)continue;
        if(qPrev && qNow && qPrev.unit===qNow.unit && qNow.additive && prev.category!=='exclusion' && p.status==='confirmed' && prev.status==='confirmed'){
          const newTotal=qPrev.count+qNow.count;
          const combined={...p,computedTotal:newTotal,category:prev.category,item:prev.item,meaning:newTotal+' '+qPrev.unit+'s ('+qPrev.count+' existing + '+qNow.count+' added)'};
          changes.push({kind:'Modified',changeType:'quantity_increase',before:prev,point:combined,rawPoint:p,prevTotal:qPrev.count,deltaAdded:qNow.count,newTotal});
        }else if(prev.meaning!==p.meaning||prev.status!==p.status||prev.source!==p.source){
          changes.push({kind:'Modified',changeType:'modified',before:prev,point:p});
        }
        continue;
      }
      const pKeys=B.decisionKeys?B.decisionKeys(p):[];
      const rel=old.find(x=>x.category!=='exclusion'&&((B.decisionKeys&&B.decisionKeys(x).some(k=>pKeys.includes(k)))||(B.topic(p).includes(B.topic(x))&&B.topic(x).length>=3)));
      changes.push({kind:'Added',changeType:rel?'possible_refinement':'added',point:p,refinementOf:rel||null});
    }

    // 3. Omitted baseline items (marked non-explicit so B.delta excludes silent omissions)
    for(const p of old)if(!used.has(p))changes.push({kind:'Removed',explicit:false,changeType:'omitted',point:p});
    return changes;
  };
  B.delta=(baseline,proposals)=>B.compare(baseline,proposals).filter(d=>d.kind!=='Removed'||d.explicit);
  B.changeImpact=changes=>{
    const flags=[];
    if(changes.some(d=>d.kind==='Added'||d.changeType==='quantity_increase'))flags.push('Scope expands beyond original baseline — review budget and timeline before approving.');
    if(changes.some(d=>d.explicit))flags.push('Explicit scope removal requested — confirm impact on dependent workflows.');
    if(changes.some(d=>d.changeType==='possible_refinement'))flags.push('Proposed change may refine an existing requirement — confirm whether to add alongside or replace.');
    if(changes.some(d=>d.point?.category==='budget'||d.point?.category==='date'))flags.push('Commercial or schedule change detected — record updated agreement.');
    return flags;
  };
})(globalThis.BR);
