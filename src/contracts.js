function createContracts(world) {
  function need(state,i){return Math.max(0,world.required[i]-state.donated[i])}
  function available(state){return state.bag.map((n,i)=>Math.min(n,need(state,i)))}
  function ready(state){return world.required.every((n,i)=>n===state.donated[i])}
  function jobStatus(s,order){
    if(s.done.includes(order.id)) return {label:'已交付',code:'finished'};
    if(s.day>order.due) return {label:'已过期',code:'expired'};
    if(s.port!==order.port) return {label:'送至'+world.ports[order.port].name,code:'away'};
    if(s.bag[order.item]<order.qty) return {label:'还缺 '+(order.qty-s.bag[order.item])+world.goods[order.item].unit,code:'short'};
    return {label:'交货领款',code:'ready'};
  }
  function fulfill(s,id){
    const order=world.orders.find(o=>o.id===id);
    if(!order)return {error:'没有这份委托'};
    const status=jobStatus(s,order);
    if(status.code!=='ready')return {error:status.label};
    s.bag[order.item]-=order.qty;s.done.push(id);s.coins+=order.pay;
    return {note:'交付「'+order.title+'」，获得 '+order.pay+' 银币'};
  }
  function unload(s){
    if(s.port!==3)return {error:'请先到达霜灯岬'};
    const cargo=available(s);
    if(!cargo.some(Boolean))return {error:'船舱里没有尚需的建材'};
    const items=[];
    for(const [i,n] of cargo.entries()){
      if(!n)continue;
      s.bag[i]-=n;s.donated[i]+=n;items.push(world.goods[i].name+' ×'+n);
    }
    return {note:'卸入灯塔仓库，'+items.join('、')};
  }
  function light(s){
    if(s.port!==3)return {error:'请先到达霜灯岬'};
    if(!ready(s))return {error:'还有材料未卸入灯塔'};
    if(s.coins<world.wages)return {error:'请留足 '+world.wages+' 银币工钱'};
    s.coins-=world.wages;s.end='lit';
    return {note:'支付 '+world.wages+' 银币，霜灯岬的灯亮了'};
  }
  return {need,available,ready,jobStatus,fulfill,unload,light};
}
if(typeof module!=='undefined')module.exports=createContracts;
