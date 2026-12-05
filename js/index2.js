/* Canvas motion */
(()=>{
 'use strict';
 const nodes=[...document.querySelectorAll('canvas[data-grain-scene]')];
 if(!nodes.length) return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const small=matchMedia('(max-width: 700px)');
 const lowPower=!!navigator.connection?.saveData ||
      (navigator.deviceMemory!==undefined && navigator.deviceMemory<=3) ||
      (navigator.hardwareConcurrency!==undefined && navigator.hardwareConcurrency<=3);
 const TAU=Math.PI*2;
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 const mix=(a,b,t)=>a+(b-a)*t;
 const randFrom=(seed)=>()=>{seed=(seed+0x6D2B79F5)|0;let x=Math.imul(seed^(seed>>>15),1|seed);x^=x+Math.imul(x^(x>>>7),61|x);return ((x^(x>>>14))>>>0)/4294967296;};
 const makePath=(g,w,h,r)=>{let x=-w/2,y=-h/2;g.beginPath();g.moveTo(x+r,y);g.lineTo(x+w-r,y);g.quadraticCurveTo(x+w,y,x+w,y+r);g.lineTo(x+w,y+h-r);g.quadraticCurveTo(x+w,y+h,x+w-r,y+h);g.lineTo(x+r,y+h);g.quadraticCurveTo(x,y+h,x,y+h-r);g.lineTo(x,y+r);g.quadraticCurveTo(x,y,x+r,y);g.closePath();};

 const resinPalettes={
   pp:['#f8f6ea','#e4e7e4','#c8d8dd','#fcf8e4','#c0ced0','#e0e5db'],
   abs:['#31373c','#64747c','#131e24','#596a75','#1a262d','#9ca5a9'],
   pa:['#fff3d0','#e5dac0','#fbefd8','#d4c1a4','#e5e9db','#aabcb5'],
   reinforced:['#f7e4ce','#2d3539','#fbfded','#1b2934','#ffba8c','#45545c'],
   recycled:['#e6ddd1','#152f41','#ff8b61','#607782','#283a3b','#bfc9c4'],
   lab:['#f7f4e8','#283b46','#ff8b61','#a0bac3','#f5d7b6','#122837']
 };
 const rockTones=[['#111923','#3f5563','#a2afb2'],['#24323b','#70838b','#d0d9da'],['#8f442e','#e77840','#ffbd88'],['#b9c7ca','#e8ece9','#fffefa'],['#172b36','#56636e','#afb5b8']];

 const resinSkins={},stoneSkins=[];
 const SPRITE_PITCH=64,SPRITE_COLUMNS=12;
 let spriteAtlas=null,skinsReady=false;
 function makeResin(color,i){
   const c=document.createElement('canvas');c.width=58;c.height=58;const g=c.getContext('2d');const r=randFrom(5901+i*117);
   const bw=28+r()*10,bh=24+r()*10,corner=7+r()*3;
   g.translate(29,29);g.rotate((r()-.5)*.35);
   g.save();g.translate(1.8,2.5);g.shadowColor='rgba(0,8,18,.50)';g.shadowBlur=6;makePath(g,bw,bh,corner);g.fillStyle='rgba(0,13,23,.40)';g.fill();g.restore();
   const grd=g.createLinearGradient(-bw/2,-bh/2,bw/2,bh/2);grd.addColorStop(0,'#ffffff');grd.addColorStop(.25,color);grd.addColorStop(.72,color);grd.addColorStop(1,'#283740');
   makePath(g,bw,bh,corner);g.fillStyle=grd;g.fill();
   makePath(g,bw,bh,corner);g.strokeStyle='rgba(255,255,255,.54)';g.lineWidth=1;g.stroke();
   g.beginPath();g.ellipse(-bw*.17,-bh*.27,bw*.28,bh*.09,-.15,0,TAU);g.fillStyle='rgba(255,255,255,.38)';g.fill();
   return c;
 }
 function makeStone(tone,i){
   const r=randFrom(1315+i*643);const c=document.createElement('canvas');c.width=42;c.height=42;const g=c.getContext('2d');
   const pts=Array.from({length:10},(_,j)=>{const a=j*TAU/10;const m=.69+r()*.40;return [Math.cos(a)*15*m,Math.sin(a)*15*m];});
   const outline=()=>{g.beginPath();pts.forEach(([x,y],j)=>j?g.lineTo(x,y):g.moveTo(x,y));g.closePath()};
   g.translate(21,21);g.rotate((r()-.5)*1.05);g.save();g.translate(2,2.5);g.shadowBlur=5;g.shadowColor='rgba(0,0,0,.47)';outline();g.fillStyle='rgba(0,8,18,.42)';g.fill();g.restore();
   let grad=g.createLinearGradient(-15,-15,15,15);grad.addColorStop(0,tone[2]);grad.addColorStop(.47,tone[1]);grad.addColorStop(1,tone[0]);outline();g.fillStyle=grad;g.fill();
   g.save();outline();g.clip();g.beginPath();g.moveTo(-13,-4);g.lineTo(-4,-13);g.lineTo(8,-6);g.lineTo(1,3);g.closePath();g.fillStyle='rgba(255,255,255,.16)';g.fill();g.beginPath();g.moveTo(0,4);g.lineTo(14,-1);g.lineTo(15,13);g.lineTo(-7,12);g.closePath();g.fillStyle='rgba(0,5,13,.25)';g.fill();g.restore();
   return c;
 }

 function prepareSkins(){
   if(skinsReady)return;
   skinsReady=true;
   spriteAtlas=document.createElement('canvas');
   spriteAtlas.width=SPRITE_PITCH*SPRITE_COLUMNS;
   spriteAtlas.height=SPRITE_PITCH*9;
   const g=spriteAtlas.getContext('2d',{alpha:true});
   let tileCount=0;
   const place=(tile)=>{
     const id=tileCount++;
     const x=(id%SPRITE_COLUMNS)*SPRITE_PITCH+Math.floor((SPRITE_PITCH-tile.width)*.5);
     const y=Math.floor(id/SPRITE_COLUMNS)*SPRITE_PITCH+Math.floor((SPRITE_PITCH-tile.height)*.5);
     g.drawImage(tile,x,y);
     return {x,y,w:tile.width,h:tile.height};
   };
   Object.entries(resinPalettes).forEach(([key,colors])=>{
     resinSkins[key]=colors.flatMap((color,i)=>[
       place(makeResin(color,i)),place(makeResin(color,i+15))
     ]);
   });
   rockTones.forEach((tone,i)=>{
     for(let j=0;j<5;j++)stoneSkins.push(place(makeStone(tone,i*7+j)));
   });
 }
 const records=nodes.map((canvas,i)=>({
   canvas,ctx:null,kind:canvas.dataset.grainScene,host:canvas.parentElement,
   i,visible:false,active:false,w:0,h:0,dpr:1,p:[]
 }));
 const recordByHost=new Map(records.map(record=>[record.host,record]));
 let raf=0,last=0;
 function populate(s){
  const rand=randFrom(8602+s.i*512);const journal=s.kind.startsWith('journal-');
  const lab=s.kind==='lab';const recycled=s.kind==='market-recycled';const vortex=s.kind==='market-abs';
  const n=journal?(small.matches?65:95):(lab?(small.matches?95:170):(small.matches?105:176));
  s.p=Array.from({length:lowPower?Math.floor(n*.70):n},(_,i)=>{
   const r=rand(),r2=rand(),angle=rand()*TAU;
   const sky=r>.77;
   let x,y;
   if(journal){x=rand();y=rand()}
   else if(lab){x=rand();y=rand()}
   else if(vortex||recycled){x=.50+Math.cos(angle)*r*.40;y=.51+Math.sin(angle)*r*.38;}
   else if(sky){x=.31+rand()*.44;y=.08+rand()*.55;}
   else{y=.38+Math.pow(rand(),.64)*.56;const spread=Math.pow(clamp((y-.29)/.72,0,1),.82);x=.52+(rand()*2-1)*.46*spread;}
   return {x,y,angle,phase:rand()*TAU,radius:.10+rand()*.36,depth:.55+rand()*.90,size:5+rand()*10,skin:Math.floor(rand()*12),stone:Math.floor(rand()*stoneSkins.length),sky,flutter:rand()*2-1,shade:r2,step:rand(),side:i%2?1:-1};
  });
 }
 function resize(s){
  const b=s.host.getBoundingClientRect();
  const w=Math.round(b.width),h=Math.round(b.height);
  if(w<1||h<1)return;
  const dpr=Math.min(devicePixelRatio||1,lowPower?1:(small.matches?1.12:1.45));
  if(s.ctx&&w===s.w&&h===s.h&&dpr===s.dpr)return;
  if(!s.ctx)s.ctx=s.canvas.getContext('2d',{alpha:true,desynchronized:true});
  if(!s.ctx)return;
  prepareSkins();
  s.w=w;s.h=h;s.dpr=dpr;
  s.canvas.width=Math.round(w*dpr);s.canvas.height=Math.round(h*dpr);
  s.ctx.setTransform(dpr,0,0,dpr,0,0);
  populate(s);draw(s,0,true);
 }
 function draw(s,time,still=false){
  const {ctx:g,w,h,dpr}=s;if(!w||!h)return;
  g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);
  const journal=s.kind.startsWith('journal-'),lab=s.kind==='lab';
  const family=s.kind.slice(7);
  const t=still?0:time*.001;
  if(journal){

    s.p.forEach((p,i)=>{
      const a=p.angle+t*(s.active?.28:.13)*p.side;
      const radius=(.20+p.radius*.73)*Math.min(w,h);
      const x=w*.50+Math.cos(a)*radius*.80;
      const y=h*.51+Math.sin(a)*radius*.49 + Math.sin(t*.6+p.phase)*2.0;
      const size=p.size*(.57+p.depth*.38)*(s.active?1.06:1);
      g.globalAlpha=clamp(.45+p.depth*.35,.38,.9);
      const spr=stoneSkins[p.stone];g.drawImage(spriteAtlas,spr.x,spr.y,spr.w,spr.h,x-size,y-size,size*2,size*2);
    });
  }else if(lab){

    s.p.forEach((p,i)=>{
      const drift=(p.x+t*(.031+p.depth*.016))%1;
      const x=mix(-w*.10,w*1.12,drift);
      const y=h*(.57+(.24*(p.y-.5))) + Math.sin(drift*TAU*1.3+p.phase)*h*.22;
      const size=(p.size*.55+4)*p.depth;
      const sk=resinSkins.lab[p.skin%resinSkins.lab.length];
      g.globalAlpha=clamp(.24+p.depth*.46,.28,.87);
      g.drawImage(spriteAtlas,sk.x,sk.y,sk.w,sk.h,x-size,y-size,size*2,size*2);
    });
  }else{
    const skins=resinSkins[family]||resinSkins.pp;
    s.p.forEach((p,i)=>{
      let x,y;
      if(family==='recycled'||family==='abs'){
        const a=p.angle+t*(family==='recycled'?.16:.115)*(p.side>0?1:-.50);
        const r=p.radius*(family==='recycled'?1.08:.87);
        x=w*(.48+Math.cos(a)*r*.93);
        y=h*(.55+Math.sin(a)*r*.68);
      }else if(p.sky){
        x=w*p.x+Math.sin(t*.45+p.phase)*7;
        y=h*((p.y+t*.026*(1+p.depth))%1);
      }else{
        x=w*p.x+Math.sin(t*.30+p.phase)*3.7;
        y=h*p.y+Math.sin(t*.38+p.phase)*2.4;
      }
      const size=(p.size*.68+2.3)*p.depth;
      g.globalAlpha=clamp((p.sky?.64:.82)*(family==='recycled'?.88:1),.37,.98);
      const sk=skins[p.skin%skins.length];g.drawImage(spriteAtlas,sk.x,sk.y,sk.w,sk.h,x-size,y-size,size*2,size*2);
      if(family==='reinforced'&&p.shade<.27){
       g.strokeStyle='rgba(248,246,225,.74)';g.lineWidth=.8+p.depth*.6;g.beginPath();g.moveTo(x-11,y-4);g.lineTo(x+11,y+12);g.stroke();
      }
    });
  }
  g.globalAlpha=1;
 }

 function renderVisibleStatic(){records.forEach(s=>{if(s.ctx&&s.visible){resize(s);draw(s,0,true);}});}
 function stop(){if(raf)cancelAnimationFrame(raf);raf=0;}
 function wantMotion(){return !document.hidden&&!reduced.matches&&records.some(s=>s.visible&&s.ctx);}
 let baseFps=()=>lowPower?(small.matches?24:30):(small.matches?30:60);
 let fpsTarget=baseFps(),costAverage=0,lastTune=0;
 function loop(now){
   raf=0;
   if(!wantMotion())return;
   const maxFps=baseFps();
   fpsTarget=Math.min(fpsTarget,maxFps);
   if(now-last>=1000/fpsTarget-1){
     const begin=performance.now();
     for(const s of records){if(s.visible&&s.ctx)draw(s,now,false);}
     const cost=performance.now()-begin;
     costAverage=costAverage?costAverage*.88+cost*.12:cost;
     last=now;

     if(now-lastTune>2000){
       if(costAverage>1000/maxFps*.83&&fpsTarget>24){
         fpsTarget=Math.max(24,Math.round(fpsTarget*.75));
       }else if(costAverage<1000/maxFps*.40&&fpsTarget<maxFps){
         fpsTarget=Math.min(maxFps,fpsTarget+10);
       }
       lastTune=now;
     }
   }
   raf=requestAnimationFrame(loop);
 }
 function start(){if(wantMotion()&&!raf){last=0;raf=requestAnimationFrame(loop);}}

 records.forEach(s=>{
   const interactive=s.host.closest('.market-card,.article,.why-photo')||s.host;
   interactive.addEventListener('pointerenter',()=>s.active=true,{passive:true});
   interactive.addEventListener('pointerleave',()=>s.active=false,{passive:true});
 });
 if('IntersectionObserver' in window){
   const io=new IntersectionObserver(entries=>{
     for(const e of entries){
       const s=recordByHost.get(e.target);
       if(!s)continue;
       s.visible=e.isIntersecting;
       if(s.visible)resize(s);
     }
     if(!wantMotion())stop();else start();
   },{threshold:0,rootMargin:'240px 0px'});
   records.forEach(s=>io.observe(s.host));
 }else{
   records.forEach(s=>{s.visible=true;resize(s);});
   start();
 }

 let resizeJob=0;
 window.addEventListener('resize',()=>{
   if(resizeJob)clearTimeout(resizeJob);
   resizeJob=setTimeout(()=>{
     resizeJob=0;
     for(const s of records){if(s.visible)resize(s);}
     start();
   },small.matches?140:80);
 },{passive:true});
 document.addEventListener('visibilitychange',()=>document.hidden?stop():start());
 if(reduced.addEventListener)reduced.addEventListener('change',()=>{
   if(reduced.matches){stop();renderVisibleStatic();}else start();
 });
 window.addEventListener('pagehide',stop);

})();