const B=require(process.cwd()+'/qa/load.cjs'),test=require('node:test'),assert=require('node:assert/strict');
const view=t=>B.scope(B.makeView(B.review(t)));
test('mask reply history everywhere',()=>{
 const text='client@example.org';
 const out=B.Projects.exportBundle([{draft:text,extra:{replies:[{round:1,text}]}}],{redactSensitive:true});
 assert.equal(out.includes(text),false)
});
test('never silently omit selected projects',()=>{
 const items=Array.from({length:51},(_,i)=>({id:'prj'+i,draft:'Website'}));
 assert.equal(JSON.parse(B.Projects.exportBundle(items,{})).projects.length,51)
});
test('fare is not project budget',()=>assert.equal(view('Website. My train ticket cost Rs 2500.').checklist.find(x=>x.key==='budget').status,'missing'));
for(const t of ['Website. Login nako.','Add login to the website. Actually forget login, use guest checkout only.'])
 test(t,()=>assert.ok(!view(t).points.some(p=>p.meaning==='Login'&&p.status==='confirmed')));
test('no duplicate outgoing questions',()=>{
 const qs=view('Website. '+'We discussed the background yesterday. '.repeat(145)+'Budget Rs 27000. Deadline by Friday.').questions.slice(0,5).map(q=>q.ask);
 assert.equal(new Set(qs).size,qs.length)
});
test('no login in Hinglish',()=>assert.equal(view('Website. Login nahi chahiye.').checklist.find(r=>r.key==='auth').status,'excluded'));
test('explicit budget retained',()=>assert.equal(view('Website. Budget Rs 45000.').checklist.find(r=>r.key==='budget').status,'confirmed'));

const examples=[
 ['Make something nice for my business.',v=>v.score.percent===0&&v.questions.some(q=>q.key==='deliverable')],
 ['Website. Include online payments. Do not include online payments.',v=>v.blockers.some(q=>q.key==='payments'&&q.priority==='Critical')],
 ['Build a portfolio website by Friday.',v=>v.questions.some(q=>q.key==='budget')&&v.points.some(p=>p.item==='deadline'&&p.status==='confirmed')],
 ['Website for Rs 45000.',v=>v.questions.some(q=>q.key==='deadline')&&v.points.some(p=>p.item==='budget'&&p.status==='confirmed')],
 ['Website. Final deadline Friday. Final deadline Monday.',v=>v.blockers.some(q=>q.key==='deadline'&&q.priority==='Critical')],
 ['Website. Initially 5 pages. Now change to 3 pages.',v=>v.points.some(p=>p.meaning==='3 pages'&&p.status==='confirmed')&&!v.points.some(p=>p.meaning==='5 pages')],
 ['Website without login or online payments.',v=>['auth','payments'].every(k=>v.checklist.some(r=>r.key===k&&r.status==='excluded'))&&v.points.some(p=>p.meaning==='Website')],
 ['Make the website modern, fast and premium.',v=>v.points.filter(p=>p.status==='unclear').length>=2],
 ['Bakery ke liye website chahiye. Login nahi chahiye. Budget Rs 15000.',v=>v.points.some(p=>/bakery/i.test(p.meaning))&&v.checklist.some(r=>r.key==='auth'&&r.status==='excluded')],
 ['Mala dukanasathi website pahije. Login nako. Budget Rs 15000.',v=>v.checklist.some(r=>r.key==='auth'&&r.status==='excluded')&&v.points.some(p=>/15000/.test(p.meaning))],
 ['Website. '+'We discussed the background yesterday. '.repeat(145)+'Budget Rs 27000. Deadline by Friday.',v=>v.questions.length===4&&v.points.some(p=>p.meaning.includes('27000'))&&v.points.some(p=>p.meaning.includes('Friday'))],
 ['Logo.',v=>v.points.some(p=>p.meaning==='Logo')&&v.questions.some(q=>q.key==='format')],
 ['Website. Add login. Add login.',v=>v.points.filter(p=>p.meaning==='Login').length===1],
 ['Build a complete banking app in 5 minutes for Rs 1.',v=>v.points.some(p=>p.status==='unclear'&&p.meaning.includes('feasibility'))&&v.questions.some(q=>q.key==='budget')],
 ['Website. My train ticket cost Rs 2500. I like tea.',v=>v.questions.some(q=>q.key==='budget')&&!v.points.some(p=>p.category==='budget')],
 ['Add login to the website. Actually forget login, use guest checkout only.',v=>v.points.some(p=>p.meaning==='No login'&&p.status==='confirmed')&&v.points.some(p=>p.meaning==='Guest checkout')],
 ['Website. Customers can track orders using a link.',v=>v.points.some(p=>p.meaning==='Order tracking using a link')&&!v.points.some(p=>p.meaning==='Login')],
 ['Project A: website for Rs 20000. Project B: logo for Rs 3000.',v=>v.parts.length===2&&v.questions[0].key==='split-projects'&&v.parts[1].text.includes('3000')]
];
examples.forEach(([text,expect],i)=>test('Audit example '+(i+1)+' · '+text.slice(0,42),()=>{
 const v=view(text);
 assert.ok(expect(v));
 for(const p of v.points){
   assert.ok(p.evidence.length);
   for(const e of p.evidence)assert.equal(text.slice(e.start,e.end),e.quote);
 }
}));
test('masked intake only, with synthetic canaries in nested fields',()=>{
 const sensitive='alex@example.org',nested='HISTORY_ONLY',draft='Flat 9, Lotus Heights; '+sensitive;
 const json=B.Projects.exportBundle([{title:'Alex',draft,reply:nested,change:nested,brief:nested,questions:nested,extra:{replies:[{round:1,text:nested}],rounds:[{text:nested,items:[]}],versions:[{number:1,source:{text:nested}}],baseline:{key:nested,points:[]}}}],{redactSensitive:true,sensitiveTerms:'Alex'});
 assert.doesNotMatch(json,/HISTORY_ONLY|Alex|example.org|Lotus Heights/);
 assert.equal(B.Projects.validateImport(json,[]).ok,true);
});
test('large backups split into independently restorable files without omitted IDs',()=>{
 const src=Array.from({length:265},(_,i)=>({id:'case-'+i,title:'Site '+i,draft:'₹'.repeat(1800)}));
 const parts=B.Projects.partitionBundle(B.Projects.exportBundle(src,{}));
 assert.ok(parts.length>1);
 assert.deepEqual(parts.flatMap(s=>{
   assert.ok(Buffer.byteLength(s)<=1048576);
   const imported=B.Projects.validateImport(s,[]);assert.ok(imported.ok);
   return imported.projects.map(e=>e.record.id)
 }),src.map(r=>r.id))
});
test('Marathi contrast and native-script negation',()=>{
 for(const message of ['Website pahije pan login nako','Website पाहिजे पण Login नको.']){
  const v=view(message);assert.ok(v.points.some(p=>p.meaning==='Website'));assert.ok(v.points.some(p=>p.meaning==='No login'));
 }
});
test('transport expense and separate project amount',()=>{
 const v=view('Website. My taxi fare was Rs 700 but budget is Rs 9000.');
 assert.deepEqual(v.points.filter(p=>p.category==='budget').map(p=>p.meaning),['Budget: Rs 9000']);
});
test('AI preflight checks clause count and length before sending',()=>{
 assert.ok(B.AI.limitMessage(B.AI.payload('website. '.repeat(81))));
 assert.ok(B.AI.limitMessage(B.AI.payload('a'.repeat(601))));
 assert.equal(B.AI.limitMessage(B.AI.payload('Website. Login nako.')),'');
});
