'use strict';
// Compile a verifiable, read-only scene log from the UI test run and the game engine.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const text=f=>fs.readFileSync(path.join(root,f),'utf8');
const world=require('../data/world.json'),routes=require('../src/routes.js')(world),market=require('../src/trade.js')(world,routes);
const game=require('../src/campaign.js')(world,routes,market,require('../src/contracts.js')(world));
const history=require('../src/storage.js')(world,game);
const keys=['start','route','commission','beacon','success','lit','late'];
const release='278b903bea530094e268b0e64961be357b37ff3a';
const digest=s=>crypto.createHash('sha256').update(s).digest('hex');
function compile(w){
 const source=text('evidence/scenes/'+w+'-scenes.csv').trimEnd().split(/\r?\n/);
 const cols=source.shift().split(',');
 assert.equal(source.length,keys.length);
 let ledger=history.start(),island,confirm=null,save,clock=-1;
 const go=act=>{
  const result=history.dispatch(ledger,act);
  assert(result.ok,result.error);return result.note
 };
 return source.map((line,index)=>{
  // Exact fixture contract. These test rows contain neither escaped quotes nor commas in the values.
  const row=line.split(',');
  assert.equal(row.length,cols.length);
  const r=Object.fromEntries(row.map((v,i)=>[cols[i],v]));
  assert.equal(r.scene,keys[index]);assert.equal(r.frame,w+'-'+r.scene+'.png');
  const image=fs.readFileSync(path.join(root,'evidence/scenes',r.frame));
  assert.equal(image.readUInt32BE(16),w);
  assert(Number(r.after_ms)>clock);clock=Number(r.after_ms);
  let n=0,ops=[];
  const actions=r.actions.split(' > ');
  for(const action of actions){
    let before=ledger.state.coins;
    const [verb,ref]=action.split('=');
    switch(verb){
     case 'start':case 'guide':case 'close':case 'tab':case 'save':break;
     case 'buy':go({type:'buy',item:Number(ref),qty:1});break;
     case 'job':go({type:'fulfill',id:ref});break;
     case 'undo':ledger=history.replay(ledger.actions.slice(0,-1));break;
     case 'restart':confirm=()=>{ledger=history.start()};break;
     case 'confirm':assert(confirm);confirm();confirm=null;break;
     case 'cancel':assert(confirm);confirm=null;break;
     case 'island':island=Number(ref);break;
     case 'go':go({type:'sail',to:island});island=undefined;break;
     case 'unload':case 'light':go({type:verb});break;
     case 'export':save=history.serialize(ledger);break;
     case 'close and reopen':ledger=history.restore(history.serialize(ledger));break;
     case 'import invalid':assert.throws(()=>history.restore('{"actions":[],"title":"different","version":1}'));break;
     case 'import valid':assert(save);confirm=()=>{ledger=history.restore(save)};break;
     case 'newTrip':ledger=history.start();break;
     case 'rest':
      if(ledger.state.day===world.days)confirm=()=>go({type:'finish'});
      else go({type:'rest'});
      break;
     default:throw Error('Unrecognised action '+action);
    }
    let st=ledger.state;
    ops.push({action,delta:st.coins-before,coins:st.coins,day:st.day,port:world.ports[st.port].name,
     cargo:market.used(st),fuel:st.fuel});
    n++;
  }
  const s=ledger.state;
  assert.equal(confirm,null);assert.equal(n,actions.length);
  assert.deepEqual([s.day,s.coins,s.fuel,market.used(s),world.ports[s.port].name],[+r.day,+r.coins,+r.supplies,+r.cargo,r.port]);
  assert.equal(r.result,'第 '+s.day+' 天　'+ledger.log.at(-1).note);
  assert.deepEqual(history.restore(history.serialize(ledger)).state,s);
  return {key:r.scene,at:clock,file:r.frame,port:r.port,day:s.day,coins:s.coins,supply:s.fuel,cargo:market.used(s),
   state:s,report:r.result,ops,exchange:history.serialize(ledger),sha:digest(image),width:w,height:image.readUInt32BE(20),
   shot:'data:image/png;base64,'+image.toString('base64')};
 })
}
const desktop=compile(1380),phone=compile(390);
desktop.forEach((r,i)=>{
 assert.deepEqual(r.ops,phone[i].ops);assert.deepEqual(r.state,phone[i].state);
 assert.equal(r.exchange,phone[i].exchange);
});
assert.equal(desktop[3].exchange,text('tests/third-day.json').trim(),'Day-three checkpoint must be identical to the reconstructed voyage');
const book={release,gameSha:digest(text('build/index.html')),records:{1380:desktop,390:phone},goods:world.goods.map(g=>g.name),ports:world.ports.map(p=>p.name)};
const contents=text('audit/book.html').replace('@@BUILD@@',release.slice(0,7)).replace('<!-- MARKS -->',()=>text('art/supplies.svg')).replace('/* CODE */',()=>text('audit/page.js')).replace('/* RECORDS */',()=>JSON.stringify(book).replaceAll('<','\\u003c'));
assert(!/(?:<script[^>]*\ssrc|@import |\bfetch\(|<iframe|<object)/i.test(contents));
fs.writeFileSync(path.join(root,'build/logbook.html'),contents);
console.log('PASS',desktop.length+phone.length,'original PNGs, corresponding logs and exact states. Actions per viewport',desktop.reduce((n,r)=>n+r.ops.length,0),'bytes',Buffer.byteLength(contents));
