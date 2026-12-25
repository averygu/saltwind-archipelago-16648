'use strict';
const assert=require('node:assert/strict');
const w=require('../data/world.json');
const routes=require('../src/routes.js')(w);
const market=require('../src/trade.js')(w,routes);
const contracts=require('../src/contracts.js')(w);
const e=require('../src/campaign.js')(w,routes,market,contracts);
const history=require('../src/storage.js')(w,e);
const play=require('./voyage.json');
let count=0;
function eq(a,b,m){assert.deepEqual(a,b,m);count++}
function blocked(s,a){
 const orig=structuredClone(s),r=e.step(s,a);
 eq(r.ok,false);eq(orig,s);eq(r.state,s);
}
const start=e.begin();
eq([w.ports.length,w.goods.length,w.orders.length,w.lanes.length],[4,6,8,6]);
const pair=new Set();
for(let p=0;p<4;p++)for(let dest=0;dest<4;dest++)for(let day=1;day<=10;day++){
 const a={...start,day,port:p},b=structuredClone(a),r=routes.plan(a,dest);
 eq(b,a);
 if(dest===p)eq(r,null);else {
   pair.add(p+'>'+dest);
   eq(r.arrival,day+r.days);eq(r.reason.length===0,r.arrival<=10);
   eq(r.shut,r.arrival%4===w.ports[dest].rest);
   eq(r.cost>=1&&r.cost<=4,true);
 }
}
eq(pair.size,12);
eq(routes.plan(start,1).effect,'顺潮');
eq(routes.plan({...start,day:3},1).effect,'逆潮');
blocked({...start,fuel:0},{type:'sail',to:1});
blocked({...start,day:10},{type:'sail',to:2});
console.log('SW1: 4 ports, 6 goods, 8 orders, 12 directed crossings × 10 departure days');
const buy=(i,q)=>({type:'buy',item:i,qty:q});
const a=e.step(start,buy(0,3)).state;
eq([a.coins,a.bag[0]],[62,3]);eq(start,e.begin());
eq(e.step(a,{type:'sell',item:0,qty:2}).state.coins,70);
const full=e.step(start,buy(0,8)).state;
blocked(full,buy(0,1));blocked(a,buy(0,6));blocked(a,buy(1,1));blocked(a,buy(0,-1));
blocked({...a,day:4},buy(0,1));blocked({...a,coins:4},buy(0,1));
blocked(a,{type:'sell',item:0,qty:4});
eq(e.step({...a,fuel:11},{type:'rest'}).state.fuel,12);
blocked({...a,fuel:12},{type:'supply'});
console.log('SW2: 80 -> 62 for 3 timber, insufficient funds, full hold, closed market and invalid quantities rejected');
for(const o of w.orders){
 const s=e.begin();s.bag[o.item]=o.qty;s.port=o.port;s.day=o.due;
 const f={type:'fulfill',id:o.id};
 const paid=e.step(s,f);eq(paid.ok,true);eq(paid.state.coins,80+o.pay);eq(paid.state.bag[o.item],0);
 blocked({...paid.state,bag:s.bag},f);
 if(o.due<10)blocked({...s,day:o.due+1},f);
 blocked({...s,port:(o.port+1)%4},f);
}
console.log('SW3: all 8 orders pay once, including due date, late or wrong port blocked');
const part=history.replay(play.slice(0,7));
eq(part.state.donated,[4,3,0,0,0,0]);eq(part.state.bag,[0,0,0,0,0,0]);
blocked(part.state,{type:'unload'});blocked(part.state,{type:'light'});
const charged=history.replay(play.slice(0,11));
eq(charged.state.coins,26);blocked({...charged.state,coins:24},{type:'light'});
const win=history.replay(play);
eq(win.state.end,'lit');eq([win.state.day,win.state.coins,win.state.fuel],[5,1,1]);
blocked(win.state,{type:'light'});blocked(win.state,{type:'supply'});
console.log('SW4: staged delivery 4/3/0 then 4/3/2; day 5, 26 - 25 = 1 coin, 1 supply, lamp lit');
const overdue=Array.from({length:9},()=>({type:'rest'})).concat({type:'finish'});
const loss=history.replay(overdue);
eq([loss.state.day,loss.state.end],[10,'late']);blocked(loss.state,{type:'rest'});blocked(start,{type:'finish'});
for(const seq of [play,overdue]){
 for(let i=0;i<=seq.length;i++){
   let saved=history.serialize(history.replay(seq.slice(0,i)));
   const v=history.restore(saved);
   for(let a of seq.slice(i))eq(history.dispatch(v,a).ok,true);
   eq(v,history.replay(seq));
 }
}
for(let value of ['',null,'null','{}',JSON.stringify({title:w.id,version:w.version+1,actions:[]}),JSON.stringify({title:w.id,version:w.version,actions:[{type:'buy',item:1,qty:10}]}),JSON.stringify({title:w.id,version:w.version,actions:[{type:'__proto__'}]})]){
 assert.throws(()=>history.restore(value));count++;
}
console.log('SW5: both endings, all 24 save boundaries restored, rejected 7 damaged or mismatched saves');
let seed=87017;const rng=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>8)%n;
let accepted=0,rejected=0;
for(let n=0;n<400;n++){
 let v=history.start();
 for(let k=0;k<30;k++){
   const a=[{type:'rest'},{type:'sail',to:rng(4)},buy(rng(6),rng(11)),{type:'sell',item:rng(6),qty:rng(8)},{type:'supply'},{type:'unload'},{type:'fulfill',id:'K'+(1+rng(8))},{type:'finish'},{type:'light'}][rng(9)];
   const prev=JSON.stringify(v),r=history.dispatch(v,a);eq(e.valid(v.state),true);
   if(!r.ok){eq(JSON.stringify(v),prev);rejected++}else accepted++;
 }
 eq(history.restore(history.serialize(v)),v);
}
console.log('12000 mixed actions:',accepted,'committed,',rejected,'blocked without mutation');
const sample=require('./compact-v0.json');
const converted=history.restore(JSON.stringify(sample));eq(converted,part);
eq(JSON.parse(history.serialize(converted)).version,1);
for(const steps of [[['buy',0]],[['sell',0,1]],[['sail',7]],[['unknown']], [['__proto__']]]){
 assert.throws(()=>history.restore(JSON.stringify({...sample,steps})));count++;
}
console.log('SW5b: v0 tuples -> v1 events, same day 3 checkpoint, 5 malformed imports rejected');
console.log('PASS',count,'assertions');
