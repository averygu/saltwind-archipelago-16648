function createCampaign(world,routes,market,contracts){
  function begin(){
    return {port:0,day:1,coins:80,fuel:6,bag:world.goods.map(()=>0),donated:world.goods.map(()=>0),done:[],end:null};
  }
  function valid(s){
    const within=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
    return within(s.port,world.ports.length-1)&&s.day>0&&within(s.day,world.days)&&
      within(s.fuel,world.fuelMax)&&within(s.coins,100000)&&
      s.bag.length===world.goods.length&&s.bag.every(n=>within(n,world.capacity))&&market.used(s)<=world.capacity&&
      s.donated.length===world.goods.length&&s.donated.every((n,i)=>within(n,world.required[i]))&&
      new Set(s.done).size===s.done.length&&s.done.every(id=>world.orders.some(o=>o.id===id))&&
      [null,'lit','late'].includes(s.end);
  }
  function act(s,a){
    if(s.end)return {error:'本次航程已经结束'};
    switch(a.type){
      case 'buy':case 'sell':return market.trade(s,a);
      case 'supply':return market.resupply(s);
      case 'fulfill':return contracts.fulfill(s,a.id);
      case 'unload':return contracts.unload(s);
      case 'light':return contracts.light(s);
      case 'sail':{
        const p=routes.plan(s,a.to);
        if(!p||p.reason)return {error:p?p.reason:'航线无效'};
        s.day=p.arrival;s.fuel-=p.cost;s.port=p.to;
        return {note:p.effect+'航行 '+p.days+' 天，抵达'+world.ports[p.to].name+'，−'+p.cost+' 补给'};
      }
      case 'rest':
        if(s.day===world.days)return {error:'已是最后一天，请在港口收工'};
        s.day++;s.fuel=Math.min(world.fuelMax,s.fuel+2);
        return {note:'在'+world.ports[s.port].name+'休整一天，补给恢复至 '+s.fuel};
      case 'finish':
        if(s.day<world.days)return {error:'航季尚未结束'};
        s.end='late';return {note:'第十日收工，塔灯仍未点亮'};
      default:return {error:'未知行动'};
    }
  }
  // Never mutate the previous snapshot. A failed transaction has no side effects.
  function step(state,action){
    if(!action||typeof action.type!=='string')return {ok:false,state,error:'无效操作'};
    const next={...state,bag:[...state.bag],donated:[...state.donated],done:[...state.done]};
    const result=act(next,action);
    if(result.error)return {ok:false,state,error:result.error};
    if(!valid(next))throw new Error('Invalid state after '+action.type);
    return {ok:true,state:next,note:result.note};
  }
  return {step,begin,valid};
}
if(typeof module!=='undefined')module.exports=createCampaign;
