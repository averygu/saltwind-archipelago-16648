'use strict';
const assert=require('node:assert/strict');
const cfg=require('../data/world.json');
const route=require('./voyage.json');
const buy=(item,qty)=>({type:'buy',item,qty});
const sell=(item,qty)=>({type:'sell',item,qty});
const named={
  'just materials':[route[0],route[2],...route.slice(4)],
  'K1':route,
  'salt and sailcloth':[route[0],buy(3,4),route[2],sell(3,4),route[4],buy(4,1),route[5],sell(4,1),...route.slice(6)],
  'extra sailcloth and K1':[...route.slice(0,5),buy(4,1),route[5],{type:'fulfill',id:'K2'},...route.slice(6)]
};
function run(sequence,reward,wages){
  const world=structuredClone(cfg);
  world.orders[0].pay=reward;world.wages=wages;
  const routes=require('../src/routes.js')(world);
  const market=require('../src/trade.js')(world,routes);
  const jobs=require('../src/contracts.js')(world);
  const engine=require('../src/campaign.js')(world,routes,market,jobs);
  const h=require('../src/storage.js')(world,engine);
  const v=h.replay(sequence.slice(0,-1));
  const before=v.state.coins, paid=h.dispatch(v,sequence.at(-1));
  return [v.state.day,before,paid.ok,v.state.coins,v.state.fuel,v.state.done.length];
}
console.log('Route | arrival | before wages | lit | after | provisions | jobs');
for(let [label,seq] of Object.entries(named))console.log(label,...run(seq,cfg.orders[0].pay,cfg.wages));
assert.deepEqual(run(named['just materials'],21,25),[5,13,false,13,1,0]);
assert.deepEqual(run(route,21,25),[5,26,true,1,1,1]);
assert.deepEqual(run(named['salt and sailcloth'],21,25),[5,31,true,6,1,0]);
assert.deepEqual(run(named['extra sailcloth and K1'],21,25),[5,37,true,12,1,2]);
for(let p=18;p<=23;p++){
  const r=run(route,p,25);
  console.log('K1 reward',p,'=>',r[1],'before wages, lit?',r[2]);
  assert.equal(r[2],p>=20);
}
for(let port of cfg.ports)port.buy.forEach((n,i)=>{if(n!==null)assert(n>port.sell[i])});
console.log('PASS 4 routes, K1 threshold 20, no same-port round-trip profit');
