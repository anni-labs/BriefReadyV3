const B=require('./load.cjs'), assert=require('node:assert/strict');
require('../workspace.js');
const demo=B.scope(B.makeView(B.review(B.demo))), snap=B.snapshot(B.questionMessage(demo).text,demo.questions);
const parse=(t,s=snap)=>B.parseAnswers(t,s,'reply-1');
let total=0;
const failures=[];
function check(ok,name){ total++;if(!ok)failures.push(name) }
for(const t of ['1: no budget','1: Rs 5000 / Rs 8000','1: 30%','1: -₹5000','1: Rs 20,00','1: 123abc','1: 2000 3000','1: Rs 8000?','2: no deadline','2: not Friday','2: 31-04-2026','3: no thanks','3: unknown','1: 98765 43210','1: Rs 5000, 1: 7000','2: 0 days','1: TBD','1: Rs 5.5.2','1: 0-2000','3: not applicable']){
 const a=parse(t);
 check(a.length>0 && a.every(x=>x.point.status==='unclear'),t);
}
for(const t of ['1: ₹1,50,000','1: 3.5 lakh','1: 4500 to 6000','2: 29-02-2028','2: 30 April 2027','3: All tests pass']){
 const a=parse(t);
 check(a.length===1 && a[0].point.status==='confirmed',t);
}
for(const t of ['Budget Rs 5,000.','Budget ₹1,50,000.','Budget Rs 5,000 to Rs 8,000.']){
 const a=parse(t);
 check(a.length===1&&a[0].point.status==='confirmed'&&a[0].point.meaning.includes(t.slice(7,-1)),t);
}
for(const t of ['Need login or booking.','Do not remove booking.','Booking?','Budget: -₹5000','Deadline 31-04-2026','Budget 30%','Booking may be needed.','Budget 5000 and 7000','Budget 5000?']){
 check(!B.review(t).points.some(p=>p.status==='confirmed'),t);
}
const edited=B.snapshot('1. '+demo.questions[0].ask+'\n A) 45 bananas',demo.questions);
check(parse('1A',edited)[0].point.status==='unclear','invalid edited option');
const dup=parse('Budget Rs 4000, 1: Rs 7000');
check(dup.length===2&&dup.every(a=>a.point.status==='unclear'),'mixed contradictory formats');
const text='Website for a florist.';
const mixed=B.AI.reviewFromReply(text,B.splitClauses(text),{points:[{clause:1,category:'deliverable',meaning:'Website for a florist',quote:'Website'}]}).review;
check(!mixed.points.some(p=>p.source==='both'),'partial AI quote omits purpose');
const repeat=B.AI.reviewFromReply('Login.',B.splitClauses('Login.'),{points:[{clause:1,category:'feature',meaning:'Login',quote:'Login'}]}).review;
const restored=B.review('Login.',structuredClone(repeat.aiRaw));
check(restored.points[0].source==='both'&&restored.points[0].evidence.length===2,'replay clean AI candidates');
for(const t of ['Authorization: Basic dummyValue','client_secret=dummyValue','refresh_token=dummyValue','Password: dummyValue','api_key: dummyValue']){
 const payload=B.AI.payload(t);
 check(!payload.includes('dummyValue')&&!payload.includes('[[SECRET]'),t.split(/[=:]/)[0]);
}
const raw='Three pages.',change='Add two more pages.';
const delta=B.delta(B.review(raw).points,B.review(change).points);
check(delta[0]?.newTotal===5,'addition');
check(B.compare(B.review(change).points,B.review(change).points).length===0,'no self change');
for(const t of ['Password: syntheticExample','client_secret=syntheticExample','Authorization: Basic syntheticExample']){
 const v=B.scope(B.makeView(B.review('Website. '+t)));
 check(!v.questions.some(q=>q.ask.includes('syntheticExample')),'private value omitted from question '+t.split(/[=:]/)[0]);
}
for(const t of ['-₹5000','I do not know about booking','Approval pending for booking','Budget Rs 6000 per month.','Budget 30%.']){
 check(!B.review(t).points.some(p=>p.status==='confirmed'&&!p.meaning.includes('per month')),t);
}
check(parse('1: Rs 5k - Rs 10k')[0]?.point.status==='confirmed','scaled range');
check(parse('1: Rs 8,000. 2: Friday. 3A').filter(a=>a.point.status==='confirmed').length===3,'period-delimited replies');
check(!B.delta(B.review('Booking.').points,B.review('Do not remove booking.').points).some(d=>d.explicit),'unclear removal');
check(B.review('Budget 7000 ke andar hai').points[0]?.meaning==='Budget: 7000 ke andar','preserve bound without inventing k');
check(parse('1: one day 100')[0]?.point.status==='unclear','non monetary prefix');
for(const t of ['-3 pages','0 pages','3 to 5 pages','Budget Rs 8000-5000']){
 check(!B.review(t).points.some(p=>p.status==='confirmed'),t);
}
check(B.review('Budget 4500 and deadline 20 March').points.filter(p=>p.status==='confirmed').length===2,'two commercial terms');
check(!B.manualIssues('budget','Rs 2k - Rs 3k').length && B.manualIssues('budget','-1500').length,'manual amounts');
check(B.manualIssues('deadline','31 November').length,'manual calendar');
check(B.compare(B.review(raw).points,[delta[0].point])[0].point.meaning.startsWith('5 pages'),'snapshot total never added twice');
console.log('V8.1 independent logic',total-failures.length,'/',total,failures);
assert.equal(failures.length,0);
