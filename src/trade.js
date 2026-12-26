function createTrade(world,routes) {
  const used = s=>s.bag.reduce((a,b)=>a+b,0);
  const validQty = qty=>Number.isInteger(qty)&&qty>0&&qty<=world.capacity;
  function quote(s,item,kind,qty=1){
    if(!Number.isInteger(item)||item<0||item>=world.goods.length || !validQty(qty))return {error:'数量或货品无效'};
    if(!['buy','sell'].includes(kind))return {error:'没有这项交易'};
    const unit=world.ports[s.port][kind][item];
    const cost=qty*unit, buy=kind==='buy';
    let error='';
    if(unit===null)error='此港不出售这种货物';
    else if(routes.closed(s.port,s.day))error=s.day===world.days?'本季最后一日，货市已关闭':'今日闭市，明日再来';
    else if(buy&&qty+used(s)>world.capacity)error='船舱空间不足';
    else if(buy&&cost>s.coins)error='银币不足';
    else if(!buy&&qty>s.bag[item])error='船上没有足够的货物';
    return {item,buy,unit,cost,qty,error};
  }
  function trade(s,action){
    const q=quote(s,action.item,action.type,action.qty);
    if(q.error)return {error:q.error};
    const delta=q.buy?1:-1;
    s.bag[q.item]+=delta*q.qty;s.coins-=delta*q.cost;
    const good=world.goods[q.item];
    return {note:(q.buy?'买入':'卖出')+' '+q.qty+good.unit+good.name+'，'+(q.buy?'−':'+')+q.cost+' 银币'};
  }
  function resupply(s){
    if(s.fuel>=world.fuelMax)return {error:'补给已满'};
    if(s.coins<2)return {error:s.day===world.days?'银币不足':'银币不足，可休整一天补给'};
    s.fuel++;s.coins-=2;
    return {note:'购买 1 份补给，−2 银币'};
  }
  return {used,quote,trade,resupply};
}
if(typeof module!=='undefined')module.exports=createTrade;
