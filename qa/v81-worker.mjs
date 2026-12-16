// Local-only Worker contract checks. No external requests or real credentials.
import worker from '../worker.js';
import assert from 'node:assert/strict';
const origin='https://review.invalid';
const env={ALLOWED_ORIGIN:origin,GEMINI_API_KEY:'synthetic',GEMINI_MODEL:'synthetic',DAILY_LIMIT:'2',
 QUOTA:{idFromName:name=>name,get:()=>({fetch:async()=>new Response('ok')})}};
let calls=0;
globalThis.fetch=async (url,init)=>{
 calls++;
 assert.equal(init.redirect,'error');
 if(url.includes('siteverify'))return Response.json({success:true,hostname:'different.invalid'});
 assert(!init.body.includes('dummyValue'));
 return Response.json({candidates:[{content:{parts:[{text:'private intermediate',thought:true},{text:'{"points":[]}'}]}}]});
};
const send=(method,overrides={})=>worker.fetch(new Request('https://worker.invalid',{
 method,headers:{origin,'Content-Type':'application/json'},
 body:method==='POST'?JSON.stringify({clauses:[{text:'Authorization: Basic dummyValue'}],challenge:'test'}):undefined
}),{...env,...overrides});
for(const DAILY_LIMIT of ['0','1.5','invalid']){
 const res=await send('GET',{DAILY_LIMIT});
 assert.equal((await res.json()).configured,false);
 assert.equal((await send('POST',{DAILY_LIMIT})).status,503);
}
const health=await send('GET');
assert.equal(health.headers.get('Cache-Control'),'no-store');
assert.equal(health.headers.get('Referrer-Policy'),'no-referrer');
assert.equal(health.headers.get('Access-Control-Allow-Origin'),origin);
assert.equal((await send('POST',{TURNSTILE_SECRET:'synthetic'})).status,403);
assert.equal(calls,1);
const ok=await send('POST');
assert.equal((await ok.json()).reply,'{"points":[]}');
assert.equal(calls,2);
console.log('V8.1 Worker health, headers, hostname, masking, redirects and output filtering passed');
