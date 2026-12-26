(() => {
'use strict';
const w=world, $=s=>document.querySelector(s), all=s=>Array.from(document.querySelectorAll(s));
const routes=createRoutes(w), shop=createTrade(w,routes), contracts=createContracts(w),engine=createCampaign(w,routes,shop,contracts), historyModel=createVoyage(w,engine);
const chart=createChart(w,$('#water'),$('.illustration')),memoryKey='saltwind-16648-v1';
let voyage=historyModel.start(),tab='market',dest=null,initialError='',lockedSave=false;
const state=()=>voyage.state, mobile=()=>matchMedia('(max-width:800px)').matches;
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const name=i=>w.ports[i].name;
const disabled=why=>why?' disabled title="'+why+'"':'';
const dialog=$('#dialog');
function load(){
  try{
    const raw=localStorage.getItem(memoryKey);
    if(raw){voyage=historyModel.restore(raw);initialError='已恢复上次航程'}
    $('#saveState').textContent='本机自动存档 · 可从航海日志导出备份';
  }catch{
    lockedSave=true;$('#saveState').textContent='无法恢复旧记录。本局在内存中运行，可导出存档。';initialError='本机存档不可用，未改动已有记录';
  }
}
function store(){
  if(lockedSave)return;
  try{localStorage.setItem(memoryKey,historyModel.serialize(voyage));$('#saveState').textContent='已在本机存档 · 可从航海日志导出备份'}
  catch{$('#saveState').textContent='本机写入失败。关闭前请从航海日志导出存档。'}
}
function tell(msg,bad=false){
  $('#report').classList.toggle('bad',bad);$('#report').textContent=msg;
}
function focusDesk(){
  if(!mobile())return;
  $('#desk').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
}
function perform(action){
  const old=state().port;
  const r=historyModel.dispatch(voyage,action);
  if(!r.ok){tell(r.error,true);return}
  if(action.type==='sail'){
    dest=null;tab=state().port===3?'repair':'market';
  }
  store();paint(old);
  if(state().end)showEnd();
  if(action.type==='sail'&&mobile())$('#board').scrollIntoView({block:'start'});
}
function renderMap(from){
  const s=state(),tide=routes.tideAt(s.day);
  $('#tide').innerHTML='<strong><b>'+['→','↓','←','↑'][tide]+'</b>潮向'+w.tides[tide]+'</strong>';
  $('#islandKeys').innerHTML=w.ports.map((p,i)=>'<button data-island="'+i+'" class="flag'+(i===s.port?' current':'')+(i===dest?' selected':'')+'" style="left:'+p.at[0]/9+'%;top:'+((p.at[1]+79)/5.8)+'%" aria-label="'+(i===s.port?'目前停靠':'选择')+p.name+'"'+(s.end?' disabled':'')+'>'+p.name+(i===s.port?'<i>停靠中</i>':'')+'</button>').join('');
  const route=dest===null?null:routes.plan(s,dest);
  $('#mapHint').textContent=s.end?(s.end==='lit'?'塔灯已经照亮航道':'第十日已结束'):route?
    name(s.port)+' → '+name(dest)+' · '+route.effect+'，用时 '+route.days+' 天':
    s.day===w.days?'今日为最后一天。可处理港内事务。':'点岛名查看航程。只有出航和休整会消耗天数。';
  $('#switchRoute').disabled=Boolean(s.end);$('#switchRoute').textContent=route?'查看航线 ↗':'规划航线 ↗';
  chart.show(s,dest,from);
}
function renderGoal(){
  const s=state();
  const horizon=Array.from({length:Math.min(4,w.days-s.day+1)},(_,i)=>s.day+i);
  $('#forecast').innerHTML=s.end?'<strong>'+ (s.end==='lit'?'霜灯岬恢复通航。':'本季航线已关闭。')+'</strong>':('<strong>潮汐与休市港口</strong><div class="days">'+horizon.map(day=>{
   const tide=routes.tideAt(day);
   return '<div><small>'+(day===s.day?'今日':'第 '+day+' 天')+'</small><b>'+['→','↓','←','↑'][tide]+' 向'+w.tides[tide]+'</b><small>'+name(w.ports.findIndex((p,i)=>routes.closed(i,day)))+'休市</small></div>';
  }).join('')+'</div>');
  $('#questTitle').textContent=s.end==='lit'?'霜灯岬已点亮':s.end?'错过了本次潮汛':'在第十日结束前点亮霜灯岬';
  $('#target').innerHTML=[0,1,2,3].map(i=>{
    const wage=i===3,have=wage?(s.end==='lit'?w.wages:s.coins):s.donated[i],need=wage?w.wages:w.required[i];
    return '<div><div class="minor">'+icon(wage?'silver':'good'+i)+'<span>'+(wage?'工钱':w.goods[i].name)+'</span><b>'+(wage&&have>=need?(s.end==='lit'?'已付':'已够'):have+'/'+need)+'</b></div><div class="bar'+(have>=need?' ready':'')+'"><i style="width:'+100*Math.min(have/need,1)+'%"></i></div></div>'
  }).join('');
}
function stats(){
 const s=state();
 $('#resources').innerHTML='<div class="res">第 <strong>'+s.day+'</strong><i>/ 10</i> 天</div>'+
  [['silver',s.coins,'银币',0],['stock',s.fuel,'补给',w.fuelMax],['box',shop.used(s),'货舱',w.capacity]].map(([id,n,label,limit])=>'<div class="res" aria-label="'+label+' '+n+(limit?' / '+limit:'')+'">'+icon(id)+'<strong>'+n+'</strong>'+(limit?'<i>/'+limit+'</i>':'')+'<span>'+label+'</span></div>').join('');
 $('#place').textContent=name(s.port);$('#placeSub').textContent='当前停泊 · '+w.ports[s.port].sub;
 const shut=routes.closed(s.port,s.day);$('#hours').textContent=s.end?'已结算':shut?'今日闭市':'货市开放';$('#hours').classList.toggle('shut',shut);
 $('#supply').disabled=!!s.end||s.fuel>=w.fuelMax||s.coins<2;
 $('#rest').disabled=!!s.end;$('#rest').innerHTML=s.day===w.days?'结束第十日':'休整一天<span>补给 +2</span>';
 $('#undo').disabled=!voyage.actions.length;
 const jobCount=w.orders.filter(o=>contracts.jobStatus(s,o).code==='ready').length;
 $('[data-tab="jobs"]').innerHTML='委托'+(jobCount>0?'<i aria-label="有可交付委托"></i>':'');
 $('[data-tab="repair"]').innerHTML='灯塔'+(s.port===3&&contracts.available(s).some(Boolean)?'<i aria-label="可以卸货"></i>':'');
}
function canLight(s){
 return s.port===3&&contracts.ready(s)&&s.coins>=w.wages;
}
function lastChance(s){
 if(s.port!==3)return '今天无法再到达霜灯岬。可撤销操作调整航线，或留在本港收工。';
 if(contracts.available(s).some(Boolean))return '船上还有灯塔需要的材料，去「灯塔」卸货。';
 if(canLight(s))return '材料和工钱已备齐，去「灯塔」付工钱点灯。';
 if(contracts.ready(s))return '工钱还差 '+(w.wages-s.coins)+' 银币。可撤销操作，调整先前的交易。';
 return '材料还没收齐。可撤销操作，调整先前的航程。';
}
function table(s){
 const closed=routes.closed(s.port,s.day), port=w.ports[s.port];
 const last=s.day===w.days;
 const hint=closed&&last?'最后一天，货市关闭。灯塔仍可收货和点灯。':closed?'今日闭市。明日恢复交易，委托和补给照常。':'每次交易 1 件。下方价格以银币计，「—」表示缺货。';
 const stock=port.buy.map((v,i)=>v===null?null:i).filter(i=>i!==null);
 const missing=i=>Math.max(0,contracts.need(s,i)-s.bag[i]);
 const rest=stock.filter(i=>missing(i)>0);
 const note=last?lastChance(s):closed?'可到委托页查看收货人，或休整等开市。':rest.length?'在这里还能补齐 '+rest.map(i=>w.goods[i].name+' ×'+missing(i)).join('、')+'。':'各地货价不同，出航前查一查委托。';
 return '<p class="hint">'+hint+'</p><div class="trade head"><span>货物</span><span>在船</span><span>买进价</span><span>卖出价</span></div>'+
  w.goods.map((g,i)=>{
    const buy=shop.quote(s,i,'buy'),sell=shop.quote(s,i,'sell');
    return '<div class="trade"><div class="item">'+icon('good'+i)+'<b>'+g.name+'</b></div><span class="qty'+(s.bag[i]?'':' none')+'">'+s.bag[i]+'</span>'+
     '<button class="buy" data-buy="'+i+'" aria-label="买入'+g.name+'"'+disabled(buy.error)+'>'+(buy.unit===null?'—':'买 '+buy.unit)+'</button>'+
     '<button data-sell="'+i+'" aria-label="卖出'+g.name+'"'+disabled(sell.error)+'>卖 '+sell.unit+'</button></div>'
  }).join('')+'<p class="marketnote"><b>港口提示　</b>'+note+'</p>';
}
function orders(s){
 let parts=w.orders.map(o=>({o,status:contracts.jobStatus(s,o)}));
 const rank=['ready','short','away','finished','expired'];
 parts.sort((a,b)=>rank.indexOf(a.status.code)-rank.indexOf(b.status.code)||a.o.due-b.o.due);
 return '<p class="hint">无需预先接取，带齐货物按时到港即可。已交付 '+s.done.length+' / '+w.orders.length+'。</p><div class="jobs">'+parts.map(({o,status})=>{
   const g=w.goods[o.item],away=status.code==='away',ok=status.code==='ready';
   return '<div class="row job'+(rank.indexOf(status.code)>=3?' completed':'')+'"><div class="desc">'+icon('good'+o.item)+'<div><h3>'+o.title+' <span class="fee">+'+o.pay+' 币</span></h3><small>'+name(o.port)+' · '+o.qty+g.unit+g.name+' · 第 '+o.due+' 天截止</small></div></div>'+
    '<button '+(away?'data-to="'+o.port+'"':ok?'class="primary" data-job="'+o.id+'"':'disabled')+'>'+status.label+'</button></div>'
 }).join('')+'</div>';
}
function routesTab(s){
 const p=w.ports.map((o,i)=>routes.plan(s,i)).filter(Boolean);
 const chosen=p.find(o=>o.to===dest);
 if(s.day===w.days){
  return '<p class="hint">今天是航季最后一天，所有航线都来不及靠港。</p><p class="marketnote">'+lastChance(s)+'</p>'+
   '<button class="primary full" id="go" disabled>本季无法再出航</button>';
 }
 const head='<p class="hint">从'+name(s.port)+'出发。逆潮多用 1 天，顺潮节省 1 份补给。闭市日可交货。</p>';
 const list='<div class="routes">'+p.map(z=>'<button data-route="'+z.to+'" aria-pressed="'+(z.to===dest)+'"><span>'+name(z.to)+'<small>'+z.effect+' · '+z.days+' 天 · '+z.cost+' 补给</small></span><span class="ell">'+(z.arrival>w.days?'超期':'第 '+z.arrival+' 天抵达')+'<small class="'+(z.shut?'warn':'')+'">'+(z.arrival>w.days?'超过十日':z.shut?'闭市仍可交货':'当日开市')+'</small></span></button>').join('')+'</div>';
 if(!chosen)return head+list+'<p class="marketnote">选择航线后可先看目的地的货源与交货期限。</p>';
 if(chosen.arrival>w.days)return head+list+'<p class="marketnote">这条航线要到第 '+chosen.arrival+' 天才能抵达，已超出十日期限。</p><button class="primary full" id="go" disabled>抵达时已超过十日</button>';
 const z=chosen,port=w.ports[z.to],stock=port.buy.map((price,i)=>price===null?'':w.goods[i].name+' '+price).filter(Boolean),jobs=w.orders.filter(o=>o.port===z.to&&!s.done.includes(o.id)&&z.arrival<=o.due);
 const hint=(z.shut?'抵港日闭市。开市售价为':'货市售价为')+stock.join('、')+'。';
 return head+list+'<div class="sailInfo"><h3>'+port.name+' · '+port.sub+'</h3><p>'+hint+'</p><p>'+(jobs.length?'可赶上的委托有'+jobs.map(o=>o.title).join('、')+'。':'没有仍在期限内的委托。')+(z.to===3?'可将木材、玻璃和灯油卸入灯塔。':'')+'</p></div><button id="go" class="primary full"'+disabled(z.reason)+'>'+(z.reason||'出航前往'+port.name+'　−'+z.cost+' 补给')+'</button>';
}
function repairs(s){
 const can=contracts.available(s),total=can.reduce((a,b)=>a+b,0),ready=contracts.ready(s),here=s.port===3;
 const left=ready?Math.max(w.wages-s.coins,0):0;
 let buttons=!here?'<button class="primary full" data-to="3">查看到霜灯岬的航线</button>':ready?
 '<button class="primary full" id="light"'+disabled(left?'工钱不够':'')+'>'+(left?'还差 '+left+' 银币':'支付 25 银币 · 点亮灯塔')+'</button>':
 '<button class="primary full" id="unload"'+disabled(!total?'船上没有待交材料':'')+'>'+(total?'卸下 '+total+' 件维修材料':'船上没有待交材料')+'</button>';
 return '<div class="repair"><p class="hint">收集 9 件材料，船舱仅有 8 格。可以分次卸货，卸下后将留在灯塔。</p>'+
 [0,1,2].map(i=>'<div class="row"><div class="desc">'+icon('good'+i)+'<div><b>'+w.goods[i].name+'</b><small>'+name(i)+'有售 · 舱内 '+s.bag[i]+'</small></div></div><b>已交 '+s.donated[i]+' / '+w.required[i]+'</b></div>').join('')+
 '<div class="row"><div class="desc">'+icon('silver')+'<div><b>维修工钱</b><small>点灯时支付</small></div></div><b>留出 '+w.wages+' 银币</b></div><div class="final">'+buttons+'</div><p class="hint">出航前看看委托。帮岛民送货能补足工钱。货市关闭时也可以交货和修灯。</p></div>';
}
function finalWords(){
 const s=state(),won=s.end==='lit';
 return '<div class="endcap"><p class="over">航程结束 · 第 '+s.day+' 天</p><h3>'+(won?'海雾里，又有了光。':'潮汛到了。')+'</h3><p>'+(won?'你让霜灯岬重新亮起，晚归的船可以靠港了。':'维修未能及时完成。下一次，试试出发时多带两袋海盐送到镜砂岛。')+'</p><p>共完成 '+s.done.length+' 张委托，余下 '+s.coins+' 银币。灯塔收到 '+s.donated.reduce((a,b)=>a+b,0)+' / 9 件材料。</p><button id="newTrip" class="full primary">再来一局</button></div>';
}
function panel(){
 const s=state();all('[data-tab]').forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.tab===tab));b.disabled=!!s.end});
 $('#stage').innerHTML=s.end?finalWords():({market:table,jobs:orders,sail:routesTab,repair:repairs})[tab](s);
}
function paint(from=state().port){
 renderMap(from);stats();renderGoal();panel();
 const r=voyage.log.at(-1);tell('第 '+r.day+' 天　'+r.note)
}
function toTab(t,to=null,move=false){
 if(state().end){showEnd();return}
 tab=t;dest=t==='sail'?to:null;
 renderMap(state().port);panel();if(move)focusDesk()
}
function show(title,html,handler=null){
 $('#dialogTitle').textContent=title;$('#dialogBody').innerHTML=html;$('#dialogBody').onclick=handler;
 if(!dialog.open)dialog.showModal();dialog.scrollTop=0;
}
const approve=(title,desc,ok,go)=>show(title,'<p>'+desc+'</p><div class="dialogfooter"><button id="cancel">取消</button><button id="confirm" class="primary">'+ok+'</button></div>',e=>{
 if(e.target.id==='cancel')dialog.close();
 if(e.target.id==='confirm'){dialog.close();go()}
});
function showEnd(){show(state().end==='lit'?'灯塔已点亮':'第十日 · 航季落幕',finalWords().replace('id="newTrip"','id="repeat"'),e=>{if(e.target.id==='repeat'){dialog.close();restart()}})}
function restart(){voyage=historyModel.start();tab='market';dest=null;store();paint();window.scrollTo(0,0)}
function journal(){
 show('航海日志','<ul class="log">'+[...voyage.log].reverse().map(r=>'<li><time>第 '+r.day+' 天</time>'+r.note+'</li>').join('')+'</ul><div class="logops"><button id="export">导出存档</button><button id="import">读入存档</button></div><p>只记录本局操作。导入时先验证可否从零复演，成功后由你确认是否替换本局。换浏览器前请导出。</p>',e=>{
   if(e.target.id==='export'){
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([historyModel.serialize(voyage)],{type:'application/json'}));a.download='saltwind-day-'+state().day+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1200)
   }
   if(e.target.id==='import')$('#fileInput').click();
 })
}
$('#fileInput').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;
 try{
   if(f.size>200000)throw new Error();
   const next=historyModel.restore(await f.text());
   approve('读入第 '+next.state.day+' 天的记录','这个存档停泊在'+name(next.state.port)+'。确认后，本次航程将被替换。','替换当前进度',()=>{
    voyage=next;tab='market';dest=null;lockedSave=false;store();paint();tell('已恢复导入的记录')
   })
 }catch{show('没有改动当前记录','<p>存档无效或版本不兼容。请选择本游戏导出的完整 JSON。</p>')}
 finally{e.target.value=''}
};
$('#close').onclick=()=>dialog.close();$('#save').onclick=journal;
$('#guide').onclick=()=>show('十天，点亮一座灯塔','<p><b>第一步　买货与接单</b><br>出发前在白帆埠买 4 箱木材和 2 袋海盐。第 3 天结束前，把盐交给镜砂岛的玻璃窑，可以领 21 银币。</p><p><b>第二步　出航</b><br>点地图上的岛名或航线页，选好再确认。注意抵港日期、闭市与补给。每份补给花 2 银币，或休整一天免费补 2 份。</p><p><b>第三步　分批交材料</b><br>松木在白帆埠，玻璃在镜砂岛，灯油在橘湾。运到霜灯岬，进入灯塔页卸货。一次装不下九件，路过可以先卸一批。</p><p><b>最后　付工钱</b><br>在霜灯岬交齐材料并支付 25 银币。闭市也能交委托、卸货和修灯。第十天仍能处理港内事务，当天收工前必须点亮。</p><p>页面底部可撤销一步。键盘可用 Tab 移焦和回车操作。航海日志可导入或导出存档。</p>');
$('#restart').onclick=()=>approve('重新启航？','确定后重置本局进度。若想保留，可以先在航海日志里导出。','重新启航',restart);
$('#undo').onclick=()=>{
 if(!voyage.actions.length)return;
 voyage=historyModel.replay(voyage.actions.slice(0,-1));tab='market';dest=null;store();paint();tell('已撤销上一步，回到'+name(state().port)+'。')
};
$('#goal').onclick=()=>toTab('repair',null,true);
$('#switchRoute').onclick=()=>toTab('sail',dest,true);
$('#rest').onclick=()=>{
 if(state().day===w.days)approve('结束第十日？',(canLight(state())?'现在还可以点灯。':state().port===3&&contracts.available(state()).some(Boolean)?'还有材料可以卸入灯塔。':'塔灯尚未点亮。')+'现在收工将结算为未完成。','确认收工',()=>perform({type:'finish'}));
 else perform({type:'rest'});
};
$('#supply').onclick=()=>perform({type:'supply'});
$('#islandKeys').onclick=e=>{
 const b=e.target.closest('[data-island]');if(!b)return;
 const i=Number(b.dataset.island);
 if(i===state().port)toTab(i===3?'repair':'market',null,true);else toTab('sail',i,true)
};
$('#desk').addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return;
 const k=b.dataset;
 if(k.tab){toTab(k.tab, k.tab==='sail'?dest:null);return}
 if('route'in k){toTab('sail',Number(k.route));return}
 if('to'in k){toTab('sail',Number(k.to));return}
 let action=null;
 if('buy'in k)action={type:'buy',item:Number(k.buy),qty:1};
 if('sell'in k)action={type:'sell',item:Number(k.sell),qty:1};
 if('job'in k)action={type:'fulfill',id:k.job};
 if(b.id==='go'&&dest!==null)action={type:'sail',to:dest};
 if(['unload','light'].includes(b.id))action={type:b.id};
 if(b.id==='newTrip')restart();
 if(action){
   const ownFocus=e.detail===0&&('buy'in k||'sell'in k);
   perform(action);
   if(ownFocus){
     const target=$('[data-'+action.type+'="'+action.item+'"]');
     if(target&&!target.disabled)target.focus({preventScroll:true});
     else $('[data-tab="market"]').focus({preventScroll:true})
   }
 }
});
load();paint();if(initialError)tell(initialError,lockedSave)
})();
