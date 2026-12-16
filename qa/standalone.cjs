const fs=require('node:fs');
const read=f=>fs.readFileSync(f,'utf8');
const bin=f=>fs.readFileSync(f).toString('base64');
const inlineScript=src=>'<script>'+read(src).replace(/<\/script/gi,'<\\/script')+'</script>';
function page(file){
  const css=read('style.css').replace(/url\("(fonts\/[^"]+)"\)/g,(_,font)=>'url("data:font/woff2;base64,'+bin(font)+'")');
  return read(file).replace('href="favicon.svg"','href="data:image/svg+xml;base64,'+bin('favicon.svg')+'"')
    .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+css+'</style>')
    .replace(/<script src="([^"]+)"><\/script>/g,(_,src)=>(src==='pdf.js'?inlineScript('vendor/pdf-lib.min.js'):'')+inlineScript(src));
}
const tests=page('tests.html').replaceAll('href="index.html"','href="#" onclick="parent.document.getElementById(\'test-modal\').close();return false"');
const resources=['vendor','fonts'].flatMap(folder=>fs.readdirSync(folder).filter(name=>/^LICENSE/.test(name)).map(name=>read(folder+'/'+name))).join('\n').replace(/-->/g,'-- >');
const base64=Buffer.from(tests).toString('base64');
const dialog=`<dialog id="test-modal" style="width:95vw;height:94vh;background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:10px" aria-label="Local regression tests">
<button type="button" class="btn small" onclick="document.getElementById('test-modal').close()">Close tests</button>
<iframe title="Browser test results" style="width:100%;height:calc(100% - 50px);border:0;margin-top:10px"></iframe></dialog>
<script>
document.querySelectorAll('a[href="#test-modal"]').forEach(a=>a.addEventListener('click',e=>{
  e.preventDefault(); const modal=document.getElementById('test-modal');modal.showModal();
  modal.querySelector('iframe').srcdoc=new TextDecoder().decode(Uint8Array.from(atob('${base64}'),c=>c.charCodeAt(0)));
}));
</script>`;
const html=page('index.html').replaceAll('href="tests.html"','href="#test-modal"').replace(/<\/body>(?=\s*<\/html>\s*$)/,()=>dialog+'\n</body>')+'\n<!-- THIRD PARTY LICENSES\n'+resources+'\n-->\n';
fs.writeFileSync(process.argv[2]||'BriefReady-V10.html',html);
