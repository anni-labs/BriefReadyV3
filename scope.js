/* Project decisions are a second layer over the original five diagnostic rows. */
(function(B){
  'use strict';
  B.types={business:'Business website',shop:'E-commerce website',mobile:'Mobile application',saas:'SaaS',ai:'AI application',ux:'UI/UX',brand:'Branding/design',general:'General software project'};
  B.detect=t=>{
    for(const [id,re] of [
      ['ai',/\b(ai|llm|machine learning|chat ?bot)\b/i],['saas',/\bsaas\b/i],
      ['ux',/ui\/ux|\b(wireframes?|prototype|ux design)\b/i],
      ['mobile',/\b(mobile app(?:lication)?|ios|android)\b/i],
      ['shop',/\b(e-?commerce|online (store|shop)|checkout|dukaan|dukan)\b/i],
      ['business',/\b(website|web site|site|landing page|portfolio)\b/i],
      ['brand',/\b(logo|brand(?:ing)?|poster|brochure|video|flyer|posts?|design)\b/i],
      ['mobile',/\bapp\b/i]
    ])if(re.test(t))return id;
    return 'general';
  };
  const defaults={
    business:['pages','content'],shop:['pages','content','payments','admin'],
    mobile:['pages','platform'],saas:['auth','roles','admin','pages'],
    ai:['data','integrations'],ux:['pages','format'],brand:['format','brand'],general:[]
  };
  // Suggested choices are prompts. No option is included in a project until explicitly answered.
  const spec={
    deliverable:['Project outcome','What exactly should be delivered?',[], 'A deliverable sets the boundary of the work.'],
    pages:['Pages and screens','Which pages or screens are in scope?',[], 'A list or count sets the size of the interface.'],
    auth:['Authentication','Should users sign in?',['Include login','No login'],'Account access affects onboarding.'],
    admin:['Admin access','What access do administrators need?',['Admin dashboard','No admin access'],'Administration changes access boundaries.'],
    roles:['Roles and permissions','Who can view or change what?',[],'Permissions determine what users may do.'],
    payments:['Payments','How should payments work?',['Online payments','No payments'],'Payment handling changes the purchase flow.'],
    booking:['Booking','Should customers be able to book?',['Include booking','No booking'],'Booking changes the customer journey.'],
    notifications:['Notifications','Which notifications are needed?',['Email notifications','No notifications'],'Channels determine delivery work.'],
    integrations:['Integrations','Which services must connect?',['No integrations'],'External dependencies can delay delivery.'],
    content:['Content ownership','Who supplies the text?',['Client provides content','Builder provides content'],'Missing copy can hold up delivery.'],
    platform:['Platform','Which platforms must be supported?',['Android','iOS','Android and iOS'],'Platform choice determines testing.'],
    data:['AI inputs','Which data may the AI use?',[],'Data access needs an explicit decision.'],
    format:['Handoff format','Which file formats should we deliver?',['SVG','PNG','PDF'],'Deliverable formats affect handoff.'],
    brand:['Brand constraints','Which brand assets or guidelines should we follow?',[],'Existing assets can constrain design.'],
    budget:['Budget','What amount or range and currency can we plan for?',[],'Cost limits affect feasibility.'],
    deadline:['Deadline','When must the project be delivered?',[],'Delivery timing affects planning.'],
    done:['Definition of done','What will count as completed work?',['Client approves final delivery'],'A clear acceptance test prevents rework.']
  };
  B.SCOPE_GROUPS=['Deliverables','Core functionality','Content and responsibilities','Technical requirements','Budget and timeline','Completion criteria'];
  const GROUP_OF={
    deliverable:'Deliverables',pages:'Deliverables',
    auth:'Core functionality',admin:'Core functionality',roles:'Core functionality',booking:'Core functionality',payments:'Core functionality',notifications:'Core functionality',
    content:'Content and responsibilities',data:'Content and responsibilities',format:'Content and responsibilities',
    platform:'Technical requirements',integrations:'Technical requirements',brand:'Technical requirements',
    budget:'Budget and timeline',deadline:'Budget and timeline',
    done:'Completion criteria'
  };
  B.spec=spec;
  B.STATUS_WORD.excluded='Explicitly excluded';B.STATUS_WORD.na='Not applicable';
  B.decisionKeys=p=>{
    if(p.decision)return [p.decision];
    if(p.unverified)return ['verify-'+p.id];
    const s=p.meaning,keys=new Set();
    if(p.item)keys.add(p.item);
    if(p.category==='deliverable')keys.add('deliverable');
    if(p.category==='budget')keys.add('budget');
    if(p.category==='done')keys.add('done');
    if(p.category==='responsibility')return [...keys];
    if(p.category==='date'||p.category==='vague')return [...keys];
    for(const [k,re] of Object.entries({
      auth:/login|sign[- ]?(?:up|in)|authentication|password|\botp\b/i,admin:/\badmin/i,
      roles:/permissions?|role[- ]|^access:/i,booking:/booking|reservation|appointment/i,payments:/payment|stripe|razorpay|\bupi\b/i,
      notifications:/notification|alert|reminder/i,integrations:/\bapi\b|integration|webhook/i,
      pages:/\bscreens?\b|(?:home|contact|menu|about|landing|\d+) pages?\b/i,
      platform:/android|ios\b|platform:/i,format:/file format|format:|\b(?:png|svg|pdf)\b/i,
      brand:/brand assets|colour|palette|guideline/i,data:/training data|data source/i
    }))if(re.test(s))keys.add(k);
    return [...keys];
  };
  const resolved=r=>['confirmed','excluded'].includes(r.status);
  B.readiness=rows=>{
    const applicable=rows.filter(r=>r.status!=='na'),total=applicable.length,confirmed=applicable.filter(resolved).length;
    return {total,confirmed,percent:total?Math.round(100*confirmed/total):0,remaining:applicable.filter(r=>!resolved(r)).map(r=>r.label)};
  };
  B.projectParts=text=>{
    const headings=[...text.matchAll(/(?:^|[\n.;!?]\s*)[ \t]*(project\s+(?:[a-z]|\d+|one|two|three|four|five))\s*[:–—-]\s*/gi)];
    if(headings.length<2 || new Set(headings.map(h=>h[1].toLowerCase())).size<2)return [];
    return headings.map((h,i)=>({title:h[1],text:text.slice(h.index+h[0].length,headings[i+1]?.index??text.length).trim()}));
  };
  B.scope=(view,selection='auto',overrides={})=>{
    const type=selection==='auto'?B.detect(view.text):selection;
    view.type=type;
    const required=['deliverable','budget','deadline','done',...defaults[type]];
    const byKey=new Map(Object.keys(spec).map(k=>[k,[]]));
    const extra={};
    for(const p of view.points){
      let keys=B.decisionKeys(p);
      if(!keys.length && p.category!=='other') keys=['detail-'+B.key(B.topic(p))];
      for(const key of keys){
        if(!byKey.has(key)){
          byKey.set(key,[]);
          const name=p.unverified?'AI interpretation':p.category==='vague'?p.quotes[0]:p.meaning;
          extra[key]=[name,'Could you clarify “'+(p.unverified?p.meaning:name)+'”?',[],'The original wording needs a specific decision.'];
        }
        byKey.get(key).push(p);
      }
    }
    view.parts=B.projectParts(view.text);
    if(view.parts.length){
      byKey.set('split-projects',[]);
      extra['split-projects']=['Separate projects','Should we prepare separate briefs for '+view.parts.map(x=>x.title).join(', ')+'?',[],'Confirm the different budgets and deadlines separately.'];
    }
    const unknowns=new Set();
    for(const c of view.notUnderstood){
      const normalized=B.normalize(c.redacted);
      if(unknowns.has(normalized))continue;
      unknowns.add(normalized);
      if(B.incidentalCost(c.text) && /(?:₹|\$|\b(?:rs|inr|usd)\b)\.?\s*\d/i.test(c.text) && !/\bbudget\b/i.test(c.text))continue;
      if(view.points.some(p=>p.supersededClauses?.includes(c.id)))continue;
      const key='unknown-'+c.id;
      if(!byKey.has(key))byKey.set(key,[]);
      extra[key]=['Clause '+c.id,'What should we do about “'+c.redacted+'”?',[],'No supported interpretation was found.'];
    }
    const rows=[];
    for(const [key,pts] of byKey){
      const [label,ask,options,reason]=spec[key]||extra[key];
      const conflict=pts.some(p=>p.conflicts?.length)||(['auth','payments','booking','admin','notifications','integrations'].includes(key)&&pts.some(p=>p.category==='exclusion')&&pts.some(p=>p.category!=='exclusion'&&B.topic(p)===key));
      const applicable=pts.length||required.includes(key)||extra[key]||overrides[key]===true;
      let status=pts.length?(pts.some(p=>p.status!=='confirmed')?'unclear':pts.every(p=>p.category==='exclusion')?'excluded':'confirmed'):applicable?'missing':'na';
      if(conflict)status='unclear';
      if(!pts.length && overrides[key]===false && !['deliverable','budget','deadline','done'].includes(key) && !extra[key])status='na';
      const evidence=pts.map(p=>p.meaning+' · '+B.sources[p.source]+(p.quotes.length?' “'+p.quotes.join('” “')+'”':'')).join(' / ');
      const why=conflict?'Conflicting evidence. Choose which statement stands.':status==='na'?(overrides[key]===false?'Marked outside this project.':'No mention or project-specific need.'):status==='missing'?reason:status==='unclear'?pts.flatMap(p=>p.reasons).join(' '):status==='excluded'?'Explicitly ruled out.':'Supported by reviewed evidence or a local decision.';
      const priority=conflict||key==='split-projects'?'Critical':['deliverable','budget','deadline','done','roles','payments','data','auth'].includes(key)?'High':'Normal';
      const group=GROUP_OF[key]||(pts.some(p=>p.category==='date'||p.category==='budget')?'Budget and timeline':pts.some(p=>p.category==='responsibility')?'Content and responsibilities':'Core functionality');
      rows.push({key,label,group,status,pointIds:pts.map(p=>p.id),why,evidence,priority,reason,ask:conflict?'Which '+label.toLowerCase()+' should we use?':ask,
        options:conflict?[...new Set(pts.map(p=>p.meaning))]:options,canToggle:!pts.length&&!extra[key]&&!['deliverable','budget','deadline','done'].includes(key)});
    }
    view.checklist=rows;
    view.questions=rows.filter(r=>!resolved(r)&&r.status!=='na').map(r=>({...r,id:'q-'+r.key}))
      .sort((a,b)=>['Critical','High','Normal'].indexOf(a.priority)-['Critical','High','Normal'].indexOf(b.priority));
    if(view.parts.length) view.questions.sort((a,b)=>Number(b.key==='split-projects')-Number(a.key==='split-projects'));
    view.blockers=view.questions.filter(q=>q.priority!=='Normal');
    view.score=B.readiness(rows);
    return view;
  };
  B.formatQuestion=(q,i)=> (i+1)+'. '+q.ask+q.options.map((o,j)=>'\n   '+String.fromCharCode(65+j)+') '+o).join('')+'\n   Or write your own answer.';
  B.questionMessage=v=>({text:v.questions.slice(0,5).map(B.formatQuestion).join('\n\n'),count:Math.min(5,v.questions.length),extra:Math.max(0,v.questions.length-5)});
  const original=B.buildBrief;
  B.buildBrief=(v,meta={})=>{
    if(!v.score)return original(v,meta);
    const pri=p=>p.priority&&p.priority!=='unassigned'?' ['+(B.PRIORITY_WORD?.[p.priority]||p.priority)+']':'';
    const prot=meta?.protection?.enabled&&Array.isArray(meta.protection.clauses)
      ? meta.protection.clauses.filter(c=>c.selected&&c.text?.trim()).map(c=>'• '+c.text.trim()) : [];
    return ['PROJECT BRIEF · '+B.types[v.type],v.score.percent+'% ready · '+v.score.confirmed+'/'+v.score.total+' decisions resolved','',
      ...['deliverable','feature','constraint','budget','date','responsibility','exclusion','done','other'].flatMap(cat=>{
        const lines=v.points.filter(p=>p.category===cat&&p.status==='confirmed').map(p=>'• '+p.meaning+pri(p)+' ['+B.sources[p.source]+']');
        return lines.length?[B.CATEGORY_WORD[cat].toUpperCase(),...lines,'']:[];
      }),
      'TO CONFIRM',
      ...v.questions.map(q=>'• '+q.label+' — '+(q.evidence||'To be confirmed')),
      ...(prot.length?['','SUGGESTED COMMERCIAL TERMS — SUBJECT TO AGREEMENT','(Optional suggestions only — not agreed or legally binding)',...prot]:[])
    ].join('\n');
  };
  B.criteria=(view,saved)=>view.points.filter(p=>p.status==='confirmed' && !['other','vague','budget','date','responsibility'].includes(p.category)).map(p=>{
    const id=p.id+'-'+B.key(p.meaning);
    const test=p.category==='exclusion'?'Check the delivered scope excludes '+p.meaning.replace(/^no /i,'')+'.':
      /login/i.test(p.meaning)?'Demonstrate a successful sign-in for '+p.meaning+'.':
      /(\d+)\s*pages?/i.test(p.meaning)?'Count the delivered pages and verify the agreed total of '+RegExp.$1+'.':
      p.category==='constraint'?'Inspect the delivery for compliance with “'+p.meaning+'”.':
      p.category==='feature'?'Demonstrate “'+p.meaning+'” in the delivered product.':
      'Compare the delivered work against “'+p.meaning+'” and record pass or fail.';
    return {id,meaning:p.meaning,text:test,status:'Suggested',...saved[id]};
  });
})(globalThis.BR);
