function createVoyage(world,engine){
  const allowed={buy:['item','qty'],sell:['item','qty'],supply:[],rest:[],finish:[],fulfill:['id'],unload:[],light:[],sail:['to']};
  function canonical(event){
    if(!event||typeof event!=='object'||typeof event.type!=='string'||!Object.hasOwn(allowed,event.type))throw new Error('未知动作');
    const clean={type:event.type};
    for(let k of allowed[event.type]){
      if(k==='id'?!world.orders.some(o=>o.id===event[k]):!Number.isSafeInteger(event[k]))throw new Error('航行动作格式不正确');
      clean[k]=event[k];
    }
    return clean;
  }
  function start(){return {state:engine.begin(),actions:[],log:[{day:1,note:'白帆埠启航准备，十日期限从今日算起'}]}}
  function dispatch(v,e){
    if(v.actions.length>=1500)return {ok:false,error:'航海日志已满，请先撤销一次操作'};
    let a;
    try{a=canonical(e)}catch{return {ok:false,error:'动作无效'}}
    const r=engine.step(v.state,a);
    if(!r.ok)return r;
    v.actions.push(a);v.log.push({day:r.state.day,note:r.note});v.state=r.state;
    return r;
  }
  function replay(actions){
    if(!Array.isArray(actions)||actions.length>1500)throw new Error('行动数超出范围');
    let v=start();
    for(let a of actions){const r=dispatch(v,a);if(!r.ok)throw new Error('存档无法复演')}
    return v;
  }
  const serialize=v=>JSON.stringify({title:world.id,version:world.version,actions:v.actions});
  function restore(raw){
    if(typeof raw!=='string'||raw.length>200000)throw new Error('文件超出存档大小');
    const value=JSON.parse(raw);
    // Read the documented compact v0 exchange format. Always write current format.
    if(value&&value.title===world.id&&value.version===0&&Array.isArray(value.steps)){
      if(value.steps.length>1500)throw new Error('记录过长');
      return replay(value.steps.map(tuple=>{
        if(!Array.isArray(tuple)||typeof tuple[0]!=='string'||!Object.hasOwn(allowed,tuple[0]))throw new Error('存档格式错误');
        const [type,...values]=tuple,keys=allowed[type];
        if(keys.length!==values.length)throw new Error('存档参数个数有误');
        return {type,...Object.fromEntries(keys.map((k,i)=>[k,values[i]]))};
      }))
    }
    if(!value||value.title!==world.id||value.version!==world.version)throw new Error('游戏或存档版本不匹配');
    return replay(value.actions);
  }
  return {start,dispatch,replay,serialize,restore};
}
if(typeof module!=='undefined')module.exports=createVoyage;
