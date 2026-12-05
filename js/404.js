(() => {
 'use strict';
 const host=document.getElementById('errorArt'),canvas=document.getElementById('errorCanvas'),atlas=document.getElementById('pelletAtlas');
 const ctx=canvas.getContext('2d',{alpha:true});
 if(!ctx)return;
 const calm=window.matchMedia('(prefers-reduced-motion: reduce)');
 const dataSaver=navigator.connection?.saveData===true;
 const memory=Number(navigator.deviceMemory||0),cores=Number(navigator.hardwareConcurrency||0);
 const lowPower=dataSaver||(memory>0&&memory<=3)||(cores>0&&cores<=4);
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 let w=0,h=0,dpr=1,dots=[],pointer=null,frame=0,last=0,visible=true,loaded=false,started=0;
 function random(seed){let v=seed>>>0;return ()=>{v+=0x6D2B79F5;let t=v;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}}
 const rng=random(4042026);

 function renderSize(){
   const r=host.getBoundingClientRect();w=Math.max(1,r.width);h=Math.max(1,r.height);
   dpr=Math.min(devicePixelRatio||1,w<650?1.15:1.55);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
   ctx.setTransform(dpr,0,0,dpr,0,0);
   build();if(calm.matches)paint(0,true);
 }
 function build(){
   const c=document.createElement('canvas'),o=c.getContext('2d',{willReadFrequently:true});
   c.width=Math.round(w);c.height=Math.round(h);
   const font='800';let px=Math.min(h*.99,w*.43);
   o.font=`${font} ${px}px Manrope, Arial, sans-serif`;
   const measure=o.measureText('404');
   if(measure.width>w*.84)px*=w*.84/measure.width;
   o.font=`${font} ${px}px Manrope, Arial, sans-serif`;
   o.textAlign='center';o.textBaseline='middle';o.fillStyle='#fff';
   o.fillText('404',w/2,h*.49);
   const data=o.getImageData(0,0,c.width,c.height).data;
   const mobile=w<650,spacing=mobile?(lowPower?6:5):lowPower?7:5;
   const max=mobile?(lowPower?520:850):(lowPower?1180:1900);
   const targets=[];
   let seen=0;

   for(let yy=8;yy<h-8;yy+=spacing)for(let xx=8;xx<w-8;xx+=spacing){
     const px0=Math.min(c.width-1,Math.round(xx)),py0=Math.min(c.height-1,Math.round(yy));
     if(data[(py0*c.width+px0)*4+3]<=135||rng()<=.08)continue;
     const q={x:xx+(rng()-.5)*spacing*.7,y:yy+(rng()-.5)*spacing*.7};
     seen++;
     if(targets.length<max)targets.push(q);
     else{const n=Math.floor(rng()*seen);if(n<max)targets[n]=q;}
   }
   dots=targets.map((q,i)=>{
      const row=((q.x/w)*3);const orange=Math.abs(row-1.5)<.28;
      const mode=orange?(rng()<.74?'orange':'virgin'):(rng()<.11?'recycled':'virgin');
      const sprite=mode==='orange'?([2,5,8,12,14,17][Math.floor(rng()*6)]):(mode==='recycled'?9+Math.floor(rng()*6):Math.floor(rng()*9));
      return {tx:q.x,ty:q.y,group:q.x/w<.407?0:q.x/w>.593?2:1,x:q.x+(rng()-.5)*w*1.45,y:-35-rng()*h*1.35,vx:0,vy:0,size:(mobile?5.7:6.9)+(rng()-.5)*(mobile?3.4:4.1),sprite,phase:rng()*6.28,delay:rng()*350,alpha:.66+rng()*.34,seed:rng()};
   });
   started=performance.now();last=0;
   if(!calm.matches)request();
 }
 function request(){if(!frame&&visible&&!document.hidden&&!calm.matches)frame=requestAnimationFrame(animate)}

 function paint(now,instant=false){
   ctx.clearRect(0,0,w,h);
   if(instant)for(const d of dots){d.x=d.tx;d.y=d.ty;d.vx=0;d.vy=0;}

   const t=now*.001;
   const progress=clamp((now-started-1400)/2300,0,1);
   const floatIn=progress*progress*(3-2*progress);
   const baseX=floatIn*(1.6*Math.sin(t*.55+.5)+.5*Math.sin(t*.31));
   const baseY=floatIn*(5.5*Math.sin(t*.78-.6)+2.1*Math.sin(t*.49+.9));
   const groupX=[0,1,2].map(g=>baseX+floatIn*.75*Math.sin(t*.43+g*.48));
   const groupY=[0,1,2].map(g=>baseY+floatIn*1.35*Math.sin(t*.59+g*.57));
   const dt=Math.min(2.1,Math.max(.5,(now-last)/16.67||1));
   for(let i=0;i<dots.length;i++){
     const p=dots[i];
     if(!instant){
       const elapsed=now-started-p.delay;
       if(elapsed>0){
         const hoverDist=pointer?Math.hypot(p.x-pointer.x,p.y-pointer.y):999;
         if(hoverDist<118){const force=(1-hoverDist/118)*2.8;const angle=Math.atan2(p.y-pointer.y,p.x-pointer.x);p.vx+=Math.cos(angle)*force*dt;p.vy+=Math.sin(angle)*force*dt;}

         const drift=Math.sin(t*.67+p.phase)*.45*floatIn;
         p.vx+=(p.tx+groupX[p.group]-p.x)*.024*dt;
         p.vy+=(p.ty+groupY[p.group]+drift-p.y)*.024*dt;
         p.vx*=Math.pow(.825,dt);p.vy*=Math.pow(.825,dt);
         p.x+=p.vx*dt;p.y+=p.vy*dt;
       }
     }
     if(p.x< -25||p.x>w+25||p.y<-30||p.y>h+30)continue;
     ctx.globalAlpha=p.alpha;
     const sx=(p.sprite%6)*72,sy=Math.floor(p.sprite/6)*72;
     if(loaded)ctx.drawImage(atlas,sx,sy,72,72,p.x-p.size/2,p.y-p.size/2,p.size,p.size);
     else{ctx.fillStyle=(p.sprite%3===2)?'#ff8b61':'#d9e4e7';ctx.fillRect(p.x,p.y,2.4,2.4)}
   }
   ctx.globalAlpha=1;
 }
 function animate(now){frame=0;if(!visible||document.hidden||calm.matches)return;
    const fps=lowPower?24:32,interval=1000/fps;
    if(!last||now-last>=interval){paint(now);last=now;}
    request();
 }
 function move(e){const r=canvas.getBoundingClientRect();pointer={x:e.clientX-r.left,y:e.clientY-r.top};request()}
 canvas.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'||e.pointerType==='pen')move(e)},{passive:true});
 canvas.addEventListener('pointerleave',()=>{pointer=null},{passive:true});
 canvas.addEventListener('pointerdown',e=>{move(e);if(e.pointerType==='touch')setTimeout(()=>pointer=null,500)},{passive:true});

 const observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible)request();else{cancelAnimationFrame(frame);frame=0;}},{threshold:.01});
 observer.observe(canvas);
 document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(frame);frame=0}else request()});
 atlas.addEventListener('load',()=>{loaded=true;if(calm.matches)paint(0,true)});
 if(atlas.complete&&atlas.naturalWidth)loaded=true;
 const resize=new ResizeObserver(()=>renderSize());resize.observe(host);
 document.fonts?.ready.then(()=>renderSize());
 renderSize();
 calm.addEventListener('change',()=>{if(calm.matches){cancelAnimationFrame(frame);frame=0;paint(0,true)}else{build();request()}});
})();