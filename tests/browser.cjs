'use strict';
// Optional independent black-box check. No packages are required by the game itself.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const game=pathToFileURL(path.resolve(__dirname,'../build/index.html')).toString();
const root=path.resolve(process.argv[2]||'test-results');
fs.mkdirSync(root,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH||undefined});
 const errors=[],urls=[];
 console.log('Node',process.version,'Playwright',require('playwright/package.json').version,'Chromium',browser.version());
 try{
 for(const [width,height] of [[1380,920],[390,844],[844,640],[320,690]]){
  const phone=width<600;
  const c=await browser.newContext({viewport:{width,height},isMobile:phone,hasTouch:width<950,offline:true,deviceScaleFactor:1,reducedMotion:'reduce',acceptDownloads:true});
  c.setDefaultTimeout(4500);
  c.on('weberror',e=>errors.push(e.error().message));c.on('request',q=>{if(q.url().startsWith('http'))urls.push(q.url())});
  let page;
  const tape=['scene,after_ms,frame,actions,day,coins,supplies,cargo,port,result'];
  const ticks=process.hrtime.bigint();
  let actions=[];
  const button=sel=>sel.replace(/["\[\]#]/g,'').replace(/data-/g,'');
  const q=sel=>page.locator(sel);
  const tap=async sel=>{if(phone)await q(sel).tap();else await q(sel).click();actions.push(button(sel))};
  const text=async sel=>q(sel).innerText();
  const tally=async()=>q('#resources strong').evaluateAll(nodes=>nodes.map(e=>Number(e.textContent)));
  const go=async i=>{await tap('[data-island="'+i+'"]');await tap('#go')};
  const buy=async(i,n)=>{for(let j=0;j<n;j++)await tap('[data-buy="'+i+'"]')};
  const frame=async(n)=>{
   const extra=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
   assert(extra<=1,'horizontal overflow '+extra+'px @ '+width+' / '+n);
   const file=width+'-'+n+'.png';
   const now=(process.hrtime.bigint()-ticks)/1000000n;
   const note=await text('#report');
   tape.push([n,now,file,actions.join(' > ')||'start',...await tally(),await text('#place'),note].join(','));
   actions=[];
   if(phone)await page.evaluate(()=>window.scrollTo(0,0));
   await page.screenshot({path:path.join(root,file),fullPage:true});
  };
  const open=async()=>{
   page=await c.newPage();await page.goto(game);await q('.trade').first().waitFor();assert.deepEqual(errors,[]);
  };
  await open();await frame('start');
  assert.deepEqual(await tally(),[1,80,6,0]);
  await tap('#guide');await tap('#close');await buy(0,3);assert.deepEqual(await tally(),[1,62,6,3]);
  await buy(0,5);assert.deepEqual(await tally(),[1,32,6,8]);assert.equal(await q('.buy:enabled').count(),0);
  await tap('#undo');assert.deepEqual(await tally(),[1,38,6,7]);await tap('#restart');await tap('#cancel');
  assert.deepEqual(await tally(),[1,38,6,7]);await tap('#restart');await tap('#confirm');
  await buy(0,4);await buy(3,2);await tap('[data-island="1"]');
  await frame('route');await tap('#go');assert.equal(await text('#place'),'镜砂岛');
  await tap('[data-tab="jobs"]');await frame('commission');await tap('[data-job="K1"]');
  assert.equal(await q('[data-job="K1"]').count(),0);assert.equal((await tally())[1],69);
  await tap('[data-tab="market"]');await buy(1,3);await go(3);await tap('#unload');
  await frame('beacon');const state=await tally();assert.equal(state[3],0);assert.equal(state[1],42);
  await tap('#save');const result=page.waitForEvent('download');await tap('#export');const download=await result;
  const saved=fs.readFileSync(await download.path());await tap('#close');await page.close();await open();actions.push('close and reopen');
  assert.deepEqual(await tally(),state);assert.equal(await text('#place'),'霜灯岬');assert.match(await text('#report'),/已恢复/);
  await tap('#rest');await tap('#save');
  const put=async data=>{actions.push(data===saved?'import valid':'import invalid');await q('#fileInput').setInputFiles({name:'day.json',mimeType:'application/json',buffer:data})};
  await put(Buffer.from('{"actions":[],"title":"different","version":1}'));
  await q('#dialogTitle').filter({hasText:'没有改动'}).waitFor();assert.equal((await tally())[0],state[0]+1);
  await tap('#close');await tap('#save');await put(saved);await tap('#confirm');assert.deepEqual(await tally(),state);
  await go(2);await buy(2,2);await go(3);await tap('#unload');await tap('#light');
  assert.equal(await text('#dialogTitle'),'灯塔已点亮');assert.deepEqual(await tally(),[5,1,1,0]);
  await frame('success');assert.notEqual(await q('#beam').getAttribute('opacity'),'0');await tap('#close');await frame('lit');assert.equal(await q('#lightbeam').getAttribute('opacity'),'1');
  await tap('#newTrip');for(let j=0;j<9;j++)await tap('#rest');assert.equal((await tally())[0],10);
  await tap('#rest');await tap('#confirm');assert.match(await text('#dialogTitle'),/落幕/);
  await frame('late');await tap('#close');await tap('#undo');assert.equal((await tally())[0],10);
  assert(await q('#rest').isEnabled());await tap('#rest');await tap('#confirm');await tap('#repeat');
  assert.deepEqual(await tally(),[1,80,6,0]);await c.close();
  fs.writeFileSync(path.join(root,width+'-scenes.csv'),tape.join('\n')+'\n');
  console.log('PASS',width+'x'+height,phone?'touch':'mouse','offline trade, capacity, cancel, sail, K1, unload, reopen, export, reject invalid, import, day 5 lit, day 10 late, undo, restart');
 }
 assert.deepEqual(errors,[]);assert.deepEqual(urls,[]);
 console.log('PASS 4 viewports. No page errors, external HTTP requests or viewport overflow.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
