import worker,{Quota} from '../worker.js';
import assert from 'node:assert/strict';
Date.now=()=>1700000000000;
const origin='https://synthetic.invalid';
const store=new Map(),ctx={storage:{transaction:fn=>fn({get:k=>structuredClone(store.get(k)),put:(k,v)=>store.set(k,v)})}};
const env={ALLOWED_ORIGIN:origin,GEMINI_MODEL:'synthetic',GEMINI_API_KEY:'mock',DAILY_LIMIT:10,
 QUOTA:{idFromName:x=>x,get:()=>({fetch:(url,opts)=>new Quota(ctx).fetch(new Request(url,opts))})}};
let calls=0,prompt='';
globalThis.fetch=async(url,init)=>{
 if(url.includes('siteverify'))return Response.json({success:init.body.get('response')==='ok',hostname:'synthetic.invalid'});
 calls++;prompt=JSON.parse(init.body).contents[0].parts[0].text;
 return Response.json({candidates:[{content:{parts:[{text:'{"points":[]}'}]}}]});
};
const body={clauses:[{text:'Email a@b.org, token: synthetic, user ID: XY345 and phone 99999 88888'}]};
const post=(data=body,o=origin,headers={},config=env)=>worker.fetch(new Request('https://worker.invalid',{method:'POST',headers:{origin:o,'content-type':'application/json',...headers},body:typeof data==='string'?data:JSON.stringify(data)}),config);
let checks=0;
async function status(code,...args){assert.equal((await post(...args)).status,code);checks++;}
await status(403,body,'https://other.invalid');await status(403,body,'null');await status(403,body,'');
await status(415,body,origin,{'content-type':'text/plain'});await status(400,'{');
for(const d of [null,{},[],{clauses:[]},{clauses:[{text:'a',role:'admin'}]},{clauses:[{text:' '}]},{clauses:[{text:7}]},{clauses:[{text:'a'.repeat(601)}]},{clauses:Array(81).fill({text:'x'})},{clauses:Array(11).fill({text:'a'.repeat(600)})},{...body,extra:1}])await status(400,d);
await status(413,'₹'.repeat(16000));
await status(503,body,origin,{}, {...env,QUOTA:null});
env.TURNSTILE_SECRET='synthetic';
await status(403);await status(403,{...body,challenge:'bad'});assert.equal(calls,0);
await status(200,{...body,challenge:'ok'});delete env.TURNSTILE_SECRET;
assert(!/a@|99999|XY345|synthetic/.test(prompt));
for(let i=0;i<7;i++)await status(200);
await status(429);
for(let i=0;i<2;i++)await status(200,body,origin,{'cf-connecting-ip':'192.0.2.1'});
assert.equal((await (await post(body,origin,{'cf-connecting-ip':'192.0.2.2'})).json()).error,'daily_quota');
assert.equal(calls,10);
assert(!JSON.stringify([...store]).includes('192.0.2.1'));
console.log('Worker HTTP status assertions',checks,'plus quota, masking and upstream invariants');

// Reset the isolated test store and simulate a new time window.
Date.now=()=>1700100000000;
globalThis.fetch=async()=>Response.json({error:{message:'synthetic internal detail'}},{status:429});
const busy=await post();assert.equal(busy.status,429);assert.deepEqual(await busy.json(),{ok:false,error:'busy'});
globalThis.fetch=async()=>{throw new DOMException('synthetic','TimeoutError');};
const timeout=await post();assert.equal(timeout.status,503);assert.equal((await timeout.json()).error,'timeout');
console.log('Worker rollover, safe upstream quota and timeout passed');
