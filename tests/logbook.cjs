'use strict';
// Test the offline reading copy and a real game import in ephemeral, isolated contexts.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..');
const file=f=>pathToFileURL(path.join(root,f)).href;
const book=file('build/logbook.html'),game=file('build/index.html');
const out=path.resolve(process.argv[2]||'test-results/reader');
fs.mkdirSync(out,{recursive:true});
const scenes=['start','route','commission','beacon','success','lit','late'];
const totals=[[1,80,6,0],[1,48,6,6],[2,48,5,6],[3,42,4,0],[5,1,1,0],[5,1,1,0],[10,80,12,0]];
const postings=[1,22,2,8,19,1,12];
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH||undefined});
 const errors=[],urls=[];
 try{
  for(const [width,height] of [[1380,920],[390,844],[844,640],[320,690],[980,720]]){
   const touch=width<=844;
   const c=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:width<600,offline:true,acceptDownloads:true,reducedMotion:'reduce'});
   c.setDefaultTimeout(5000);
   c.on('weberror',e=>errors.push(e.error().message));c.on('request',q=>{if(q.url().startsWith('http'))urls.push(q.url())});
   let p=await c.newPage();const loc=sel=>p.locator(sel),hit=async sel=>touch?loc(sel).tap():loc(sel).click();
   const check=async key=>{
    const gap=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
    assert(gap<=1,'overflow '+gap+'px @'+width+' '+key);
   };
   const shot=async s=>p.screenshot({path:path.join(out,width+'-'+s+'.png'),fullPage:true});
   await p.goto(book);
   const mode=width<=640?390:1380;
   assert.equal(await loc('#picture').getAttribute('data-view'),String(mode));
   assert(await loc('#prev').isDisabled());
   for(const w of [mode,mode===1380?390:1380]){
    await hit(w===390?'#phone':'#desktop');
    for(let i=0;i<7;i++){
     const key=scenes[i],name=w+'-'+key+'.png';
     await hit('#stops button:nth-child('+(i+1)+')');
     assert.equal(await loc('#file').innerText(),name);
     assert.equal(await loc('#stops button[aria-current=true]').count(),1);
     const src=await loc('#scene').evaluate(async e=>{await e.decode();return e.src});
     assert(Buffer.from(src.split(',')[1],'base64').equals(fs.readFileSync(path.join(root,'evidence/scenes',name))));
     const stats=await p.evaluate(()=>['day','money','food','hold'].map(id=>Number(document.getElementById(id).textContent.match(/\d+/)[0])));
     assert.deepEqual(stats,totals[i]);assert.equal(await loc('#steps tr').count(),postings[i]);
     await check(key);
     if(i===3){
      assert.match(await loc('#calc').textContent(),/48 ＋ 21 − 27 ＝ 42/);
      await p.evaluate(()=>window.scrollTo(0,0));await shot(key+'-'+w);
      await hit('#picture');await loc('#full').evaluate(e=>e.decode());
      await hit('#sizing');assert.equal(await loc('#full').evaluate(e=>e.clientWidth),w);
      await hit('#sizing');await hit('#back');assert(!await loc('#zoom').isVisible());
      await hit('summary');await check('table');await shot('bill-'+w);await hit('summary');
     }
    }
    assert(await loc('#next').isDisabled());
   }
   await hit('#prev');assert.match(await loc('#file').innerText(),/lit/);
   await p.keyboard.press('ArrowLeft');assert.match(await loc('#file').innerText(),/success/);
   await hit('#next');await hit('#stops button:nth-child(4)');await hit('summary');
   const download=p.waitForEvent('download');await hit('#rebuild');
   const data=fs.readFileSync(await (await download).path());
   assert.equal(data.toString('utf8'),fs.readFileSync(path.join(root,'tests/third-day.json'),'utf8').trim());
   await p.close();p=await c.newPage();await p.goto(book);
   assert.equal(await loc('#file').textContent(),(mode===390?1380:390)+'-beacon.png');
   assert.deepEqual(await p.evaluate(()=>Object.keys(localStorage)),['saltwind.review.ce35577']);
   await p.goto(game);const tally=()=>loc('#resources strong').evaluateAll(n=>n.map(e=>Number(e.textContent)));
   assert.deepEqual(await tally(),totals[0]);
   await hit('#save');await loc('#fileInput').setInputFiles({name:'day3.json',mimeType:'application/json',buffer:data});await hit('#confirm');
   assert.deepEqual(await tally(),totals[3]);assert.equal(await loc('#place').innerText(),'霜灯岬');
   await p.goto(book);await hit('#next');await p.goto(game);
   assert.deepEqual(await tally(),totals[3]);assert.equal(await loc('#place').innerText(),'霜灯岬');
   for(const s of ['[data-island="2"]','#go','[data-buy="2"]','[data-buy="2"]','[data-island="3"]','#go','#unload','#light'])await hit(s);
   assert.equal(await loc('#dialogTitle').innerText(),'灯塔已点亮');assert.deepEqual(await tally(),totals[4]);
   await c.close();
   console.log('PASS',width,'14 original images and ledgers, zoom, selection restored, unchanged game save, day 3 import through day 5 win');
  }
  assert.deepEqual(errors,[]);assert.deepEqual(urls,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
