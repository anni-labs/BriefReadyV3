// Chrome, local files only. Set BR_OUTPUT to retain full-page screenshots.
const {chromium}=require('playwright'), assert=require('node:assert/strict');
const path=require('node:path'), fs=require('node:fs');
const url=require('node:url').pathToFileURL(path.resolve('index.html')).href;
const out=process.env.BR_OUTPUT;
if(out) fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({channel:process.env.BR_BROWSER||undefined});
 try {
  const ctx=await b.newContext({reducedMotion:'reduce'});
  const page=await ctx.newPage();
  page.setDefaultTimeout(4500);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  // Give axe a same-origin stylesheet for contrast analysis without network access.
  if(process.env.BR_AXE)await ctx.route('**/*',route=>{
   const u=new URL(route.request().url()),file=u.pathname.slice(1);
   if(u.hostname!=='local.invalid')return route.abort();
   if(!/^(?:fonts\/|vendor\/)?[\w.-]+\.(?:html|js|css|woff2|svg)$/.test(file)||!fs.existsSync(file))return route.fulfill({status:204});
   return route.fulfill({path:file});
  });
  await page.goto(process.env.BR_AXE?'https://local.invalid/index.html':url);
  await page.click('#hero-demo');
  await page.waitForSelector('#guide');
  const tabs=await page.locator('#ws-sidebar [data-tab]').evaluateAll(els=>els.map(e=>e.dataset.tab));
  assert.equal(tabs.length,13);
  let total=0;
  for(const theme of ['dark','light']){
   if(await page.getAttribute('html','data-theme')!==theme)await page.click('#ws-theme-btn');
   for(const [width,height] of [[1440,900],[768,1024],[375,812]]){
    await page.setViewportSize({width,height});
    for(const tab of tabs){
     if(width<=960)await page.click('#ws-menu-btn');
     await page.click('[data-tab="'+tab+'"]');
     await page.waitForSelector('[data-tab-panel="'+tab+'"]:visible');
     const clipped=await page.evaluate(()=>{
      const off=Array.from(document.querySelectorAll('#workspace-view :is(button,.card,select,textarea,h2,h3,.ws-pill,.point,.record,.label,.hint,.stat,.chip)')).filter(e=>{
       const r=e.getBoundingClientRect();
       return r.width>0 && getComputedStyle(e).visibility!=='hidden' && (r.right>innerWidth+1||r.left < -1);
      });
      return [...new Set([...(document.documentElement.scrollWidth>innerWidth?['body']:[]),...off.map(e=>e.id||e.className)])];
     });
     if(clipped.length)errors.push([theme,width,tab,clipped]);
     if(process.env.BR_AXE){
      const {AxeBuilder}=require('@axe-core/playwright');
      const audit=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
      for(const violation of audit.violations)errors.push([theme,width,tab,violation.id,violation.nodes.map(n=>n.target)]);
     }
     if(out)await page.screenshot({fullPage:true,path:path.join(out,[theme,width,tab].join('-')+'.png')});
     total++;
    }
   }
  }
  console.log('Workspace layouts',total,'errors',errors.length,JSON.stringify(errors.slice(0,12)));
  assert.equal(errors.length,0);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
