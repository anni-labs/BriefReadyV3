const { chromium }=require('playwright');
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const url=require('url').pathToFileURL(path.resolve(process.env.BR_APP||'index.html')).href;
(async()=>{
  const b=await chromium.launch({channel:process.env.BR_BROWSER||undefined});
  try{
    const p=await b.newPage({reducedMotion:'reduce',viewport:{width:1360,height:900},deviceScaleFactor:0.7});
    const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(5000);
    const click=selector=>p.click(selector),tab=name=>click('[data-tab="'+name+'"]');
    async function shot(name){if(process.env.BR_SHOTS)await p.screenshot({path:path.join(process.env.BR_SHOTS,name+'.png')})}
    async function review(text){
      await p.fill('#request',text);await click('#review-btn');await p.waitForSelector('#decisions:visible')
    }
    await p.goto(url);await p.evaluate(()=>document.fonts.ready);await shot('landing');
    await click('#open-workspace');
    await review('Need a website. Add login. Actually forget login, use guest checkout only. Initially 6 pages. Now change to 4 pages. My train ticket cost Rs 400.');
    assert.match(await p.innerText('#decision-trail'),/6 pages.*4 pages/);
    assert.match(await p.innerText('#decision-list'),/No login/);
    assert.doesNotMatch(await p.inputValue('#brief'),/Budget: Rs 400/);
    await p.locator('#decisions').evaluate(n=>n.scrollIntoView({block:'center'}));await shot('decisions');
    await click('.decision-line');assert.match(await p.innerText('#evidence-inspector'),/forget login/);
    await tab('overview');await click('#examples button:has-text("Two projects")');
    await p.waitForSelector('#split-box:visible');
    assert.equal(await p.locator('.split-part').count(),2);
    await tab('brief');assert.equal(await p.isDisabled('#approve'),true);
    await tab('overview');await click('#split-save');await tab('projects');
    const count=()=>p.locator('.proj-card').count();
    assert.equal(await count(),2);
    const records=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('briefready.projects.v9')).projects);
    const pair=await records();
    assert.match(pair[0].draft,/20000/);assert.doesNotMatch(pair[0].draft,/3000/);assert.match(pair[1].draft,/3000/);
    console.log('Evidence navigation, revisions and project separation passed');
    await p.evaluate(()=>{
      for(let i=0;i<49;i++)[...document.querySelectorAll('#projects-list button')].find(b=>b.textContent==='Duplicate').click();
    });
    assert.equal(await count(),51);
    const ids=(await records()).map(r=>r.id).sort();
    await p.reload();await tab('projects');assert.equal(await count(),51);
    await tab('share');await click('#share-redact');
    const download=p.waitForEvent('download');await click('#share-export-all');await click('#confirm-ok');
    const raw=fs.readFileSync(await (await download).path(),'utf8');
    assert.deepEqual(JSON.parse(raw).projects.map(r=>r.id).sort(),ids);
    await p.setInputFiles('#share-import-file',{name:'backup.json',mimeType:'application/json',buffer:Buffer.from(raw)});
    await p.locator('#share-import-preview button:has-text("Import as new project")').first().click();
    await tab('projects');assert.equal(await count(),52);
    await p.evaluate(()=>{
      const initial=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v){if(k==='briefready.projects.v9')throw new DOMException('Full','QuotaExceededError');initial.call(this,k,v)};
    });
    await p.locator('#projects-list button:has-text("Duplicate")').first().click();
    assert.equal(await count(),52);assert.match(await p.innerText('#library-alert'),/not saved/);
    await p.locator('#projects-list button:has-text("Delete")').first().click();await click('#confirm-ok');
    assert.equal(await count(),52);assert.equal((await records()).length,52);
    console.log('51 records retained after reload and download, import commit and failed-write rollback passed');
    await p.reload();await tab('overview');await click('#private-toggle');await click('#confirm-ok');
    await review('Website. Login nako. Email sample@example.org. Flat 7, Lotus Heights, Pune 411001.');
    assert.match(await p.inputValue('#brief'),/No login/);
    await tab('share');await click('#share-preview-btn');
    const masked=await p.innerText('#share-preview');
    assert.doesNotMatch(masked,/sample@example|Lotus Heights/);
    assert.match(masked,/EMAIL/);
    assert.equal(await p.evaluate(()=>localStorage.getItem('briefready.v7')),null);
    await tab('brief');await p.fill('#brief','Local hand edit');await tab('export');
    assert.equal(await p.isVisible('#export-edits'),true);
    const pdf=p.waitForEvent('download');await click('#pdf');assert.equal(fs.readFileSync(await (await pdf).path()).subarray(0,4).toString(),'%PDF');
    await tab('overview');await p.setViewportSize({width:375,height:812});await p.locator('#decisions').evaluate(n=>n.scrollIntoView({block:'center'}));await shot('mobile');
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await p.setViewportSize({width:1360,height:900});await click('#clear-btn');await click('#judge');await p.waitForSelector('#guide');
    await tab('clarify');
    const formDownload=p.waitForEvent('download');await click('#make-form');
    const contents=fs.readFileSync(await (await formDownload).path(),'utf8');
    assert.doesNotMatch(contents,/Studio booking website|sample@example.org|extra.replies/);
    const client=await b.newPage({viewport:{width:800,height:1040},deviceScaleFactor:.7});
    client.on('pageerror',e=>errors.push(e.message));client.setDefaultTimeout(4000);
    await client.setContent(contents);
    const answers=client.locator('fieldset input[type=text]');
    await answers.nth(0).fill('Rs 18000');await answers.nth(1).fill('15 March');await client.locator('fieldset input[type=radio]').first().check();
    assert.match(await client.textContent('#count'),/3 of 3/);
    if(process.env.BR_SHOTS)await client.screenshot({path:path.join(process.env.BR_SHOTS,'client.png'),fullPage:true});
    const returned=client.waitForEvent('download');await client.click('#download');
    const buffer=fs.readFileSync(await (await returned).path());
    await p.setInputFiles('#reply-file',{name:'other.txt',mimeType:'text/plain',buffer:Buffer.from('BriefReady round other\\n1: Rs 12')});
    await p.waitForFunction(()=>document.getElementById('answer-note').textContent.includes('No matching'));
    await p.setInputFiles('#reply-file',{name:'reply.txt',mimeType:'text/plain',buffer});
    await p.waitForSelector('#proposals .proposal-card');
    assert.equal(await p.textContent('#percent'),'63%');
    const valid=await p.locator('#proposals input[type=checkbox]:enabled').all();
    assert.equal(valid.length,3);for(const item of valid)await item.check();
    await click('#apply');assert.equal(await p.textContent('#percent'),'100%');
    console.log('Offline form → client answers → round match → manual approval passed');
    assert.deepEqual(errors,[]);
    console.log('Private intake, masked preview, Marathi exclusion, edit notice, PDF and mobile passed')
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
