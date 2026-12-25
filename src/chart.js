function createChart(world,canvas,shapes){
 const el=id=>shapes.querySelector('#'+id);
 const c=canvas.getContext('2d'),pi=Math.PI;
 const anchors=world.ports.map(x=>x.at);
 const dock=[[302,256],[359,151],[324,472],[617,306]];
 const water=document.createElement('canvas');water.width=1800;water.height=1160;
 const staticSea=water.getContext('2d');
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
 function sea(ctx){
    let seed=75121;
    function rand(){return ((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>4)/268435456}
    ctx.scale(2,2);
    const g=ctx.createLinearGradient(0,0,230,640);
    g.addColorStop(0,'#368a95');g.addColorStop(.52,'#247889');g.addColorStop(1,'#205574');
    ctx.fillStyle=g;ctx.fillRect(0,0,900,580);
    ctx.save();ctx.scale(1,.73);
    for(const [x,y] of anchors){
       let ripple=ctx.createRadialGradient(x,y/.73,30,x,y/.73,209);
       ripple.addColorStop(0,'#9ae0b5');ripple.addColorStop(.42,'#67ceba');ripple.addColorStop(1,'#4db4ac00');
       ctx.fillStyle=ripple;ctx.fillRect(x-210,y/.73-210,420,420)
    }ctx.restore();
    for(let j=0;j<5400;j++){
       const x=rand()*900,y=rand()*580;
       ctx.fillStyle=rand()>.45?'rgba(208,252,208,'+rand()*.11+')':'rgba(19,64,92,'+rand()*.13+')';
       ctx.fillRect(x,y,1+rand()*28,.5+rand()*1.25)
    }
    ctx.strokeStyle='#c4ede01a';ctx.lineWidth=1;
    for(let i=0;i<14;i++){
      ctx.beginPath();ctx.moveTo(23+i*76,0);ctx.lineTo(23+i*76,580);ctx.stroke();
      if(i<8){ctx.beginPath();ctx.moveTo(0,25+i*76);ctx.lineTo(900,25+i*76);ctx.stroke()}
    }
    ctx.strokeStyle='rgba(220,244,213,.55)';ctx.lineWidth=1.7;ctx.lineCap='round';
    for(let j=0;j<65;j++){
       const x=rand()*900,y=rand()*580,s=rand()*9+5;
       ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+s*.5,y+4,x+s,y);
       ctx.quadraticCurveTo(x+1.5*s,y+4,x+2*s,y);ctx.stroke();
    }
    // Engraved compass rose.
    ctx.save();ctx.translate(799,88);
    ctx.strokeStyle='#d7f7dc75';ctx.lineWidth=1.2;
    for(let r of [25,34]){ctx.beginPath();ctx.arc(0,0,r,0,2*pi);ctx.stroke()}
    for(let i=0;i<16;i++){
       ctx.rotate(pi/8);ctx.beginPath();ctx.moveTo(0,29);ctx.lineTo(0,34);ctx.stroke();
       if(i%2) {
          let len=i%4===3?44:24;
          ctx.fillStyle='#f4ebbaa6';ctx.beginPath();ctx.moveTo(0,-len);ctx.lineTo(-5,0);ctx.lineTo(0,0);ctx.fill();
          ctx.fillStyle='#1f5d6da0';ctx.beginPath();ctx.moveTo(0,-len);ctx.lineTo(5,0);ctx.lineTo(0,0);ctx.fill();
       }
    }
    ctx.fillStyle='#faf8cc';ctx.textAlign='center';ctx.font='bold 14px Georgia';ctx.fillText('N',0,-48);
    ctx.restore();
    for(let j=0;j<8;j++){
      const x=52+j*12+rand()*11,y=377+rand()*46;
      ctx.fillStyle='#113f50a5';ctx.beginPath();ctx.ellipse(x,y,rand()*10+4,rand()*5+3,0,0,pi*2);ctx.fill();
      ctx.fillStyle='#d1cc9a9f';ctx.fillRect(x-4,y-2,9,2)
    }
    ctx.strokeStyle='#16394985';ctx.lineWidth=2.4;
    for(const [x,y] of [[266,95],[286,77],[303,91],[668,466],[699,475]]){
      ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+6,y-4,x+10,y+3);ctx.quadraticCurveTo(x+14,y-4,x+20,y);ctx.stroke()
    }
 }
 sea(staticSea);
 const active=el('boat');
 function paint(state,destination,progress=1,from=state.port){
    c.setTransform(2,0,0,2,0,0);c.drawImage(water,0,0,900,580);
    const paths=world.lanes.map(([a,b])=>({a,b,hot:[a,b].includes(state.port)&&[a,b].includes(destination)})).sort((x,y)=>x.hot-y.hot);
    for(const {a,b,hot} of paths){
       const [x,y]=anchors[a],[u,v]=anchors[b];
       c.save();c.beginPath();c.moveTo(x,y);
       const bend=a===1&&b===2?65:a===0&&b===3?55:-29;
       c.quadraticCurveTo((x+u)/2+(a===1&&b===2?bend:0),(y+v)/2+bend,u,v);
       c.strokeStyle=hot?'#143c52a9':'#123a4c36';c.lineWidth=hot?7:4;c.stroke();
       c.lineCap='round';c.strokeStyle=hot?'#ffe79d':'#d2f0dc8a';c.setLineDash(hot?[11,8]:[3,8]);c.lineWidth=hot?3.5:2;c.stroke();c.restore();
    }
    const [x0,y0]=dock[from],[x1,y1]=dock[state.port],f=progress;
    const x=x0+(x1-x0)*f,y=y0+(y1-y0)*f-Math.sin(f*pi)*48;
    active.setAttribute('transform','translate('+x+' '+y+') scale('+(progress<1&&x1<x0?-1:1)+' 1)');
    el('lightbeam').setAttribute('opacity',state.end==='lit'?'1':'0');
    el('lamp').setAttribute('fill',state.end==='lit'?'#fff592':'#51777c');
    shapes.querySelectorAll('.isle').forEach(e=>e.classList.toggle('here',Number(e.dataset.place)===state.port));
 }
 let raf=0;
 function show(state,goal,from=state.port){
   cancelAnimationFrame(raf);
   if(from===state.port||reduced.matches||document.hidden){paint(state,goal);return}
   const t0=performance.now();
   function tick(t){
     const f=Math.max(0,Math.min(1,(t-t0)/700));paint(state,goal,f*f*(3-2*f),from);if(f<1)raf=requestAnimationFrame(tick)
   }
   raf=requestAnimationFrame(tick);
 }
 return {show};
}
if(typeof module!=='undefined')module.exports=createChart;
