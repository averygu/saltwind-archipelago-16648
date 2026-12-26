'use strict';
// Regression test for closing-day advice. Use a fresh context and inspect the real port UI.
const {chromium}=require('playwright');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'),dir=path.resolve(process.argv[2]||'test-results/final-day');
const world=require('../data/world.json');
const voyage=require('./voyage.json');
const original=voyage.slice(0,10); // K1 completed and both barrels of oil still aboard.
const game=pathToFileURL(path.join(root,'build/index.html')).href;
const day=n=>Buffer.from(JSON.stringify({title:world.id,version:1,actions:[...original,...Array.from({length:n-5},()=>({type:'rest'}))]}));
const fixture=JSON.parse(fs.readFileSync(path.join(root,'tests/final-morning.json'),'utf8'));
assert.deepEqual(fixture,JSON.parse(day(10)));
fs.mkdirSync(dir,{recursive:true});
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH||undefined});
 const issues=[];
 try{
  for(const [width,height] of [[1380,920],[390,844],[320,690]]){
   const phone=width<600,c=await b.newContext({offline:true,viewport:{width,height},hasTouch:phone,isMobile:phone,reducedMotion:'reduce'});
   c.setDefaultTimeout(4600);
   c.on('request',r=>{if(!r.url().startsWith('file:'))issues.push('unexpected '+r.url().split(':')[0])});
   c.on('weberror',e=>issues.push(e.error().message));
   let p=await c.newPage();
   const q=s=>p.locator(s),hit=async s=>phone?q(s).tap():q(s).click();
   const stats=()=>q('#resources strong').evaluateAll(rows=>rows.map(n=>Number(n.innerText)));
   const restore=async d=>{
    await hit('#save');await q('#fileInput').setInputFiles({name:'day.json',mimeType:'application/json',buffer:d===10?Buffer.from(JSON.stringify(fixture)):day(d)});
    await hit('#confirm');assert.deepEqual(await stats(),[d,26,1+(d-5)*2,2]);assert.equal(await q('#place').innerText(),'霜灯岬');
   };
   await p.goto(game);
   await restore(6);assert.match(await q('#stage').innerText(),/明日/);assert(await q('[data-buy="3"]').isDisabled());
   await restore(9);await hit('[data-tab="sail"]');await hit('[data-route="0"]');
   assert(await q('#go').isDisabled());assert.match(await q('.marketnote').innerText(),/第 12 天/);
   await restore(10);
   const visible=await q('#stage').innerText();
   const reasons=await q('#stage button[title]').evaluateAll(ns=>ns.map(n=>n.title));
   assert.doesNotMatch(visible+reasons.join(' '),/明日|休整等开市|明天/);
   assert.match(visible,/灯塔/);assert.match(await q('#hours').innerText(),/闭市/);
   assert.equal(await q('#stage button:enabled').count(),0);
   await hit('[data-tab="sail"]');assert(await q('#go').isDisabled());assert.equal(await q('[data-route]').count(),0);
   assert.doesNotMatch(await q('#stage').innerText(),/当日开市|可交易|仍可交货/);
   await hit('[data-tab="market"]');await p.evaluate(()=>window.scrollTo(0,0));
   await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))));
   await p.screenshot({path:path.join(dir,width+'-closed.png'),fullPage:true});
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await hit('[data-tab="repair"]');await hit('#unload');
   assert.deepEqual(await stats(),[10,26,11,0]);await hit('#rest');
   assert.match(await q('#dialogBody').innerText(),/可以点灯/);
   await hit('#cancel');await hit('#light');
   assert.equal(await q('#dialogTitle').innerText(),'灯塔已点亮');assert.deepEqual(await stats(),[10,1,11,0]);
   await hit('#close');await p.close();p=await c.newPage();await p.goto(game);
   assert.equal(await q('#lightbeam').getAttribute('opacity'),'1');assert.deepEqual(await stats(),[10,1,11,0]);
   await hit('#undo');assert.deepEqual(await stats(),[10,26,11,0]);
   await hit('#rest');await hit('#confirm');assert.match(await q('#dialogTitle').innerText(),/落幕/);
   assert.deepEqual(await stats(),[10,26,11,0]);await c.close();
   console.log('PASS',width,'v1 import, day 6 vs day 10 closure, late sail refused, unload, cancel closing, light, reopen, undo, close unlit');
  }
  assert.deepEqual(issues,[]);
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
