const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const read=file=>fs.readFileSync(file,'utf8');
for(const file of ['index.html','tests.html']){
 const html=read(file),ids=[...html.matchAll(/ id="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(ids.length,new Set(ids).size,'Duplicate ID in '+file);
 for(const [,url] of html.matchAll(/(?:href|src)="([^"]+)"/g)){
  if(url.startsWith('#'))assert(ids.includes(url.slice(1)),url);
  else assert(!url.startsWith('/')&&fs.existsSync(url),url);
 }
}
for(const [,url] of read('style.css').matchAll(/url\("([^"]+)"\)/g))if(!url.startsWith('data:'))assert(fs.existsSync(url),url);
assert.equal(read('vendor/pdf-lib.min.js'),read('node_modules/pdf-lib/dist/pdf-lib.min.js'));
assert(!/innerHTML\s*=|document\.write\(|\beval\(/.test(['app','workspace','projects','api','scope','site','pdf'].map(n=>read(n+'.js')).join('')));
assert(!/console\./.test(read('worker.js')));
for(const [file,hash] of Object.entries(require('./fixtures.sha.json'))){
 const text=read(file).replace(/\r\n/g,'\n');
 assert.equal(crypto.createHash('sha256').update(text).digest('hex'),hash,file);
}
console.log('Static references, vendor bundle, rendering sinks and fixture hashes passed');
