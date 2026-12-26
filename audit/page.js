'use strict';
(() => {
const book=/* RECORDS */;
const get=id=>document.getElementById(id);
const el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n};
const set=(id,text)=>{get(id).textContent=text};
const pages=[
 ['启航','八个舱位，九件货','霜灯岬的灯熄了。十天之内，得送去四箱松木、三箱玻璃和两桶灯油。哪怕一格都不浪费，也得跑两趟。','备航清单','10 天期限',[['第一批 · 松木和玻璃','7 格'],['第二批 · 灯油','2 格'],['点灯前还须留出','25 银币']]],
 ['备货','空舱里多捎两袋盐','先试一次满舱，撤销一笔，再确认重开。正式出发只装四箱木头，多带两袋盐。镜砂岛的玻璃窑正在收盐。','重开后的支出','80 − 24 − 8 ＝ 48',[['松木　4 箱 × 6','−24'],['海盐　2 袋 × 4','−8'],['出港前余额','48']]],
 ['委托','盐到了，钱还没到','顺潮一天抵达镜砂岛。窑口开的价是 21 枚银币，第三天截止。此时只打开了委托簿，盐还在船上。','待交的委托','K1 · 窑口缺盐',[['海盐占用','2 格'],['交付后可得','21 银币'],['当前余额','48']]],
 ['卸货','船空了，还剩四十二','用两袋海盐换来 21 枚银币，再花 27 枚买齐玻璃。在霜灯岬卸下七箱材料。还差两桶油和一趟往返。','从镜砂岛到霜灯岬','48 ＋ 21 − 27 ＝ 42',[['交付两袋海盐 · K1','＋21'],['玻璃　3 箱 × 9','−27'],['卸货后余额','42']]],
 ['点灯','留一枚银币回家','先验证读档，再从第三天继续。去橘湾提两桶灯油，回岬卸货。工钱付清的那一刻，船上还剩一份补给。','最后一趟','42 − 16 − 25 ＝ 1',[['灯油　2 桶 × 8','−16'],['点灯工钱','−25'],['结算余额','1']]],
 ['余晖','海图上的那束光','关掉结算窗，看霜灯岬的光束。灯光由点亮状态控制。此处没有新的交易，结算窗内外的银币和补给应当一致。','完工复核','第 5 天',[['仓库里的木、玻璃、油','4 / 3 / 2'],['可用补给','1 份'],['结算后余额','1']]],
 ['逾期','另一条路，没能点灯','另开一局，在白帆埠休整九次。第十天确认收工，船还系在原来的码头。银币一枚没少，灯塔也一件材料没收到。','独立失败测试','另开新局',[['连续休整','9 次'],['已卸入灯塔','0 件'],['余额','80']]]
];
const storage='saltwind.review.ce35577';
let i=0,w=matchMedia('(max-width:640px)').matches?390:1380;
try{
 const cfg=JSON.parse(localStorage.getItem(storage));
 if(cfg&&[1380,390].includes(cfg.width)){
  const index=book.records[cfg.width].findIndex(r=>r.key===cfg.key);
  if(index>=0){i=index;w=cfg.width}
 }
}catch{}
const actionText=a=>{
 const [op,id]=a.split('=');
 if(op==='buy')return '买入 1 份'+book.goods[id];
 if(op==='tab')return '打开'+(id==='jobs'?'委托簿':'市场');
 if(op==='job')return '交付「窑口缺盐」';
 if(op==='island')return '预览前往'+book.ports[id]+'的航路';
 return ({
  start:'开始一局',guide:'打开指南',close:'关闭弹窗',undo:'撤销上一步',restart:'申请重开',cancel:'取消',
  confirm:'确认',go:'出航',unload:'卸入灯塔仓库',light:'支付工钱点灯',save:'打开存档菜单',
  export:'导出进度','close and reopen':'关闭后重新打开游戏',rest:'休整或申请收工',
  'import invalid':'拒绝无效文件','import valid':'选择有效文件',newTrip:'开始另一局'
 })[op]||op;
};
const nav=pages.map(([label],n)=>{
 const b=el('button');b.append(el('small',String(n+1).padStart(2,'0')),el('span',label));
 b.addEventListener('click',()=>flip(n));get('stops').append(b);return b;
});
function draw(remember=true){
 const r=book.records[w][i],[label,title,story,bill,math,entries]=pages[i];
 if(remember)try{localStorage.setItem(storage,JSON.stringify({width:w,key:r.key}))}catch{}
 nav.forEach((n,j)=>n.setAttribute('aria-current',j===i?'true':'false'));
 get('desktop').setAttribute('aria-pressed',w===1380);get('phone').setAttribute('aria-pressed',w===390);
 get('picture').dataset.view=w;
 get('scene').style.objectPosition='center '+[0,64,61,0,18,0,15][i]+'%';
 set('magLabel',w===390?'局部 · 看全图':'放大');
 get('scene').src=r.shot;get('scene').alt=(w===390?'手机':'电脑')+'实测，'+r.port+'，'+r.report+'，余 '+r.coins+' 银币';
 set('file',r.file);set('date',r.width+' × '+r.height+'　＋'+r.at+' ms');
 set('day','第 '+r.day+' 天　/　'+label);set('port',r.port);
 set('headline',title);set('blurb',story);set('bill',bill);set('calc',math);
 set('money',r.coins);set('food',r.supply);set('hold',r.cargo);
 get('entries').replaceChildren(...entries.map(([what,change])=>{
  const n=el('div','','entry');n.append(el('span',what),el('strong',change,change.startsWith('＋')?'plus':change.startsWith('−')?'minus':''));return n
 }));
 get('prev').disabled=i===0;get('next').disabled=i===pages.length-1;
 set('next',i===5?'看另一局　→':i===6?'已到末页':'下一幕　→');
 set('num',r.ops.length+' 步');set('observed','原始反馈　'+r.report);
 get('steps').replaceChildren(...r.ops.map((o,k)=>{
  const tr=el('tr'),cell=el('td',actionText(o.action)),city='第 '+o.day+' 天 · '+o.port;
  cell.append(el('br'),el('code',o.action),el('span',city+'　余 '+o.fuel+' 补给','compact'));
  const money=el('td',o.coins,o.delta===0?'':o.delta<0?'minus':'plus');
  tr.append(el('td',k+1),cell,el('td',city),money,el('td',o.fuel),el('td',o.cargo));return tr
 }));
 set('reference',book.release.slice(0,7)+'　/　'+r.key+'　/　PNG '+r.sha.slice(0,10));
 get('reference').title='PNG SHA-256 '+r.sha+'\nGame SHA-256 '+book.gameSha;
}
function flip(n){
 if(n<0||n>=pages.length)return;
 i=n;draw();
 if(get('stops').getBoundingClientRect().top<=0||get('picture').getBoundingClientRect().top<0)window.scrollTo(0,0);
}
get('desktop').onclick=()=>{w=1380;draw()};get('phone').onclick=()=>{w=390;draw()};
get('prev').onclick=()=>flip(i-1);get('next').onclick=()=>flip(i+1);
document.addEventListener('keydown',e=>{
 if(e.altKey||e.shiftKey||e.metaKey||e.ctrlKey||get('zoom').open)return;
 if(['ArrowLeft','ArrowRight'].includes(e.key)){
  e.preventDefault();const anchored=nav.includes(document.activeElement);flip(i+(e.key==='ArrowLeft'?-1:1));if(anchored)nav[i].focus({preventScroll:true})
 }
});
get('rebuild').onclick=()=>{
 const r=book.records[w][i];const a=el('a');a.download='盐风群岛-'+r.key+'-第'+r.day+'天.json';
 a.href=URL.createObjectURL(new Blob([r.exchange],{type:'application/json'}));document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(a.href),45000);
};
function zoom(one,width=false){
 get('enlarge').dataset.sized=one?'one':width?'width':'fit';set('sizing',one?'适应窗口':'原始大小');
 get('enlarge').scrollTo(0,0);
}
get('picture').onclick=()=>{
 const r=book.records[w][i];get('full').src=r.shot;get('full').alt=get('scene').alt;
 set('pixel',r.width+' × '+r.height);get('zoom').showModal();zoom(false,w===390);
};
get('sizing').onclick=()=>zoom(get('enlarge').dataset.sized!=='one');
get('back').onclick=()=>get('zoom').close();
get('zoom').addEventListener('click',e=>{if(e.target===get('zoom'))get('zoom').close()});
draw(false);
})();
