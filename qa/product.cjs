const assert=require('node:assert/strict'),B=require('./load.cjs');require('../workspace.js');
const view=(t,type,overrides)=>B.scope(B.makeView(B.review(t)),type,overrides);
for(const [s,type] of Object.entries({'Website':'business','Online store':'shop','Mobile app':'mobile',SaaS:'saas','AI app':'ai','UI/UX':'ux','Logo':'brand','Build software':'general'}))assert.equal(view(s).type,type);
const demo=view(B.demo);
assert.deepEqual([demo.score.confirmed,demo.score.total,demo.score.percent],[5,8,63]);
assert.equal(demo.checklist.find(r=>r.key==='payments').status,'excluded');
assert.equal(demo.checklist.find(r=>r.key==='auth').status,'na');
assert.equal(view(B.demo,'auto',{auth:true}).score.total,9);
assert.equal(view('Website','mobile').type,'mobile');
const conflict=view('Budget Rs 3000. Budget Rs 6000. Deadline by Friday. Deadline by Tuesday.');
assert.equal(conflict.blockers.filter(q=>q.priority==='Critical').length,2);
assert.equal(conflict.score.confirmed,0);
assert.equal(view('Unknown gibberish').score.confirmed,0);
assert(view('SaaS').questions.length>5);
const message=B.questionMessage(demo).text,snap=B.snapshot(message,demo.questions);
const reply='1: Rs 6000, 2: 10 April, 3A';
const result=B.parseAnswers(reply,snap,'reply-1');
assert.deepEqual(result.map(a=>a.key),['budget','deadline','done']);
for(const a of result){const e=a.point.evidence[0];assert.equal(reply.slice(e.start,e.end),e.quote);}
assert.equal(B.parseAnswers('3A',snap,'reply-2')[0].point.status,'confirmed');
assert(B.parseAnswers('8B',snap,'reply-2')[0].unknown);
const custom=B.snapshot('7. Preferred style?\n A) Copper\n B) Indigo',demo.questions);
assert(B.parseAnswers('7B',custom,'reply-2')[0].point.meaning.includes('Indigo'));
assert.equal(B.parseAnswers('Budget 8000 hai. 20 March tak. Content hum denge.',snap,'reply-3').length,3);
assert.equal(B.parseAnswers('1: maybe',snap,'reply-4')[0].point.status,'unclear');
assert(B.criteria(demo,{}).every(x=>x.status==='Suggested'));
const base=view('Website. 3 pages. Budget 3000. By Friday. We will provide content.');
const update=view('6 pages. Budget 5000. By Monday. You will provide content. Add booking.');
const changes=B.delta(base.points,update.points);
assert.equal(changes.filter(d=>d.kind==='Modified').length,4);assert.equal(changes.filter(d=>d.kind==='Added').length,1);
assert.equal(B.delta(base.points,base.points).length,0);
const data='Sam Smith, a@b.org 98765 43210. Password: demo-pass. Token: synthetic. Client ID: C3456. Address: 42 Test Road, Blue City.';
const payload=B.AI.payload(data,'Sam Smith');
assert.doesNotMatch(payload,/Sam|Smith|a@|98765|demo-pass|synthetic|C3456|Test Road|Blue City/);
console.log('Project types, readiness, replies, criteria, change comparison, masking passed');

for(const text of ['If approved, add booking','Agar possible, login chahiye','Budget 5000 nahi 8000','No admin dashboard. Admin dashboard.','Admin login. No login.'])
  assert(B.review(text).points.length&&B.review(text).points.every(p=>p.status==='unclear'),text);
assert.equal(B.review('Deadline 2027-03-20').points[0].quotes[0],'2027-03-20');
assert.equal(B.review('₹5000-₹8000').points.length,1);
assert.equal(B.review('Website with no booking').points.length,2);
assert.equal(B.review('Login. Login.').points[0].evidence.length,2);
assert.equal(B.review('Add 2 more pages.').points.length,1);

const bad=B.AI.reviewFromReply('Need website',B.splitClauses('Need website'),{points:[{clause:1,category:'deliverable',meaning:'Website',quote:'website'}]},'synthetic',[{text:'Need [PRIVATE]'}]);
assert.equal(bad.review.aiStats.rejected,1);
assert.equal(bad.review.mode,'rules');
