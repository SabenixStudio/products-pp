/* Hero particles */
(() => {
  'use strict';
  const host=document.querySelector('.polymer-portal');
  const canvas=document.querySelector('#polymerHeroField');
  if(!host||!canvas)return;
  const g=canvas.getContext('2d',{alpha:true});
  if(!g)return;

  const reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
  const coarse=window.matchMedia('(pointer:coarse)');
  const memory=Number(navigator.deviceMemory||0);
  const cores=Number(navigator.hardwareConcurrency||0);
  const powerSaver=!!navigator.connection?.saveData;
  const lowPower=document.documentElement.classList.contains('polymer-ios')||powerSaver||(memory>0&&memory<=3)||(cores>0&&cores<=4);
  const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
  const TWO_PI=Math.PI*2;
  const randomFrom=(seed)=>{
    let s=seed>>>0;
    return ()=>{
      s+=0x6D2B79F5;
      let t=s;
      t=Math.imul(t^(t>>>15),t|1);
      t^=t+Math.imul(t^(t>>>7),t|61);
      return ((t^(t>>>14))>>>0)/4294967296;
    };
  };

  let w=1,h=1,dpr=1;
  let particles=[],sprites={virgin:[],recycled:[]};
  const spriteAtlases={virgin:null,recycled:null};
  function packHeroSkins(tiles){
    if(!tiles.length)return null;
    const cols=7,sw=72,sh=72,gap=2;
    const packed=document.createElement('canvas');
    packed.width=cols*(sw+gap*2);
    packed.height=Math.ceil(tiles.length/cols)*(sh+gap*2);
    const p=packed.getContext('2d');
    if(!p)return null;
    tiles.forEach((tile,i)=>p.drawImage(tile,(i%cols)*(sw+gap*2)+gap,Math.floor(i/cols)*(sh+gap*2)+gap));
    return {canvas:packed,cols,sw,sh,strideX:sw+gap*2,strideY:sh+gap*2,gap};
  }
  let pointer=null,parallax={x:0,y:0};
  let visible=false,raf=0,lastPaint=0,ready=false;
  let avgPaintCost=0,lastCadenceCheck=0;
  let frameMs=coarse.matches?33:lowPower?32:15;

  function pelletOutline(c,width,height,radius){
    const x=-width/2,y=-height/2;
    c.beginPath();
    c.moveTo(x+radius,y);c.lineTo(x+width-radius,y);
    c.quadraticCurveTo(x+width,y,x+width,y+radius);
    c.lineTo(x+width,y+height-radius);
    c.quadraticCurveTo(x+width,y+height,x+width-radius,y+height);
    c.lineTo(x+radius,y+height);
    c.quadraticCurveTo(x,y+height,x,y+height-radius);
    c.lineTo(x,y+radius);
    c.quadraticCurveTo(x,y,x+radius,y);c.closePath();
  }

  function sampleImage(image){
    if(!image?.naturalWidth||!image?.naturalHeight)return null;
    try{
      const source=document.createElement('canvas');
      const scale=Math.min(1,580/image.naturalWidth);
      source.width=Math.max(1,Math.floor(image.naturalWidth*scale));
      source.height=Math.max(1,Math.floor(image.naturalHeight*scale));
      const c=source.getContext('2d',{willReadFrequently:true});
      if(!c)return null;
      c.drawImage(image,0,0,source.width,source.height);
      return {width:source.width,height:source.height,rgba:c.getImageData(0,0,source.width,source.height).data,source};
    }catch(_){return null}
  }

  function pickPatch(sample,random,family){
    if(!sample)return null;
    const {width:sw,height:sh,rgba}=sample;
    for(let trial=0;trial<75;trial++){
      const x=Math.floor(sw*(.07+random()*.76));
      const y=Math.floor(sh*(.4+random()*.54));
      const i=(y*sw+x)*4;
      const brightness=(rgba[i]+rgba[i+1]+rgba[i+2])/3;
      if(rgba[i+3]<190||brightness<(family==='virgin'?142:70))continue;
      return {x,y,r:rgba[i],g:rgba[i+1],b:rgba[i+2]};
    }
    return null;
  }

  function skin(family,index,image,sample){
    const tile=document.createElement('canvas');
    tile.width=72;tile.height=72;
    const c=tile.getContext('2d');
    if(!c)return null;
    const r=randomFrom(45613+index*1423+(family==='recycled'?9527:0));
    const patch=pickPatch(sample,r,family);
    const palette=family==='virgin'
      ? [[230,232,224],[252,244,221],[192,208,212],[245,241,227],[203,213,203],[247,248,241]]
      : [[56,111,132],[39,88,113],[121,147,147],[83,130,139],[32,65,78],[80,118,117]];
    const base=patch?[patch.r,patch.g,patch.b]:palette[index%palette.length];
    const bw=29+r()*10,bh=29+r()*8,corner=8+r()*4;
    c.save();c.translate(36,36);c.rotate((r()-.5)*.43);
    c.save();c.translate(2,4);
    c.shadowColor='rgba(0,9,18,.77)';c.shadowBlur=9;
    c.fillStyle='rgba(0,11,20,.42)';
    pelletOutline(c,bw,bh,corner);c.fill();c.restore();

    c.save();pelletOutline(c,bw,bh,corner);c.clip();
    c.fillStyle='rgb('+base.join(',')+')';c.fillRect(-bw/2,-bh/2,bw,bh);
    if(image&&patch&&sample){
      const sx=clamp((patch.x-20)*(image.naturalWidth/sample.width),0,Math.max(0,image.naturalWidth-60));
      const sy=clamp((patch.y-20)*(image.naturalHeight/sample.height),0,Math.max(0,image.naturalHeight-60));
      const sw=Math.min(60,image.naturalWidth-sx),sh=Math.min(60,image.naturalHeight-sy);
      if(sw>0&&sh>0){
        c.globalAlpha=family==='virgin'?.85:.9;
        c.drawImage(image,sx,sy,sw,sh,-bw/2,-bh/2,bw,bh);
        c.globalAlpha=1;
      }
    }
    const shade=c.createLinearGradient(-bw/2,-bh/2,bw/2,bh/2);
    shade.addColorStop(0,'rgba(255,255,255,.52)');
    shade.addColorStop(.33,'rgba(255,255,255,.09)');
    shade.addColorStop(.65,'rgba(3,28,43,.05)');
    shade.addColorStop(1,'rgba(0,8,18,.47)');
    c.fillStyle=shade;c.fillRect(-bw/2,-bh/2,bw,bh);
    const glow=c.createRadialGradient(-bw*.20,-bh*.32,0,-bw*.16,-bh*.23,bw*.73);
    glow.addColorStop(0,'rgba(255,255,255,.26)');glow.addColorStop(1,'rgba(255,255,255,0)');
    c.fillStyle=glow;c.fillRect(-bw/2,-bh/2,bw,bh);
    c.restore();
    pelletOutline(c,bw,bh,corner);
    c.strokeStyle=family==='virgin'?'rgba(255,255,245,.53)':'rgba(173,231,235,.34)';
    c.lineWidth=1;c.stroke();
    c.beginPath();c.ellipse(-bw*.06,-bh*.34,bw*.32,bh*.1,-.2,0,TWO_PI);
    c.fillStyle=family==='virgin'?'rgba(255,255,255,.49)':'rgba(232,247,251,.25)';
    c.fill();c.restore();
    return tile;
  }

  function prepareSkins(family,image){
    const sample=sampleImage(image);
    const next=Array.from({length:14},(_,i)=>skin(family,i,image,sample)).filter(Boolean);
    if(next.length){
      sprites[family]=next;
      spriteAtlases[family]=packHeroSkins(next);
    }
    if(ready&&(!visible||reduce.matches))paint(performance.now(),true);
  }
  function loadSkins(){
    for(const family of ['virgin','recycled']){
      prepareSkins(family,null);
      const image=host.querySelector('.polymer-portal-product img[data-poly-scene="'+family+'"]');
      if(!image)continue;
      const load=()=>prepareSkins(family,image);
      if(image.complete&&image.naturalWidth)load();
      else image.addEventListener('load',load,{once:true});
    }
  }

  function populate(){
    const r=randomFrom(87259);
    const small=w<680;
    const count=small?(lowPower?320:465):(w<1100?(lowPower?570:810):(lowPower?960:1500));
    particles=Array.from({length:count},(_,i)=>{
      const sky=r()<.17;
      const z=.15+r()*13.8;
      const recycled=r()<.22;
      return {
        sky,z,family:recycled?'recycled':'virgin',
        x:sky?r():(r()+r()+r()-1.5)*1.32,
        y:r(),
        size:(.73+r()*.68)*(r()>.97?1.4:1),
        skin:(r()*14)|0,
        phase:r()*TWO_PI,
        drift:.5+r()*1.7,
        dx:0,dy:0,vx:0,vy:0,
        alpha:sky?.3+r()*.35:.66+r()*.33
      };
    }).sort((a,b)=>b.z-a.z);
  }

  function resize(){
    const rect=host.getBoundingClientRect();
    if(!rect.width||!rect.height)return;
    const nw=Math.round(rect.width),nh=Math.round(rect.height);
    const ndpr=Math.min(window.devicePixelRatio||1,lowPower?1:(nw<680?1.12:1.4));
    if(w===nw&&h===nh&&dpr===ndpr&&ready)return;
    w=nw;h=nh;dpr=ndpr;
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    canvas.style.width=w+'px';canvas.style.height=h+'px';
    g.setTransform(dpr,0,0,dpr,0,0);
    populate();ready=true;
    paint(performance.now(),true);
    canvas.classList.add('is-ready');host.classList.add('pellets-painted');
  }

  function project(p,t){
    const isSmall=w<680;
    if(p.sky){
      return {
        x:w*(isSmall?.055:.025)+p.x*w*(isSmall?.89:.63)
          +Math.sin(t*.00012*p.drift+p.phase)*8,
        y:h*(isSmall?.40:.15)+p.y*h*(isSmall?.44:.65)
          +Math.cos(t*.00011+p.phase)*8,
        diameter:(2.5+5*p.size)/(1+p.z*.082),
        alpha:p.alpha*.56
      };
    }
    const distance=1+p.z*.165;
    const undulation=Math.sin(p.x*1.8+p.z*.49+t*.000065+p.phase*.13)*h*.015;
    const center=w*(isSmall?.5:.315)+Math.sin(p.z*.53+t*.000035)*w*.032;
    const width=w*(isSmall?.53:.275)/Math.pow(distance,.8);
    return {
      x:center+p.x*width,
      y:h*(.22+.72/distance)+undulation,
      diameter:(6+7*p.size)*1.62/Math.pow(distance,.76),
      alpha:p.alpha*clamp((15-p.z)/12,.37,1)
    };
  }

  function paint(t,still=false){
    if(!ready)return;
    g.setTransform(dpr,0,0,dpr,0,0);
    g.clearRect(0,0,w,h);
    const radius=clamp(w*.16,100,w<680?128:200);
    const targetX=pointer?clamp((pointer.x/w-.5)*13,-7,7):0;
    const targetY=pointer?clamp((pointer.y/h-.5)*8,-5,5):0;
    parallax.x+=(targetX-parallax.x)*.052;
    parallax.y+=(targetY-parallax.y)*.052;

    for(let i=0;i<particles.length;i++){
      const p=particles[i];
      const pos=project(p,still?0:t);
      const baseX=pos.x+parallax.x*(p.sky?1:.45);
      const baseY=pos.y+parallax.y*(p.sky?1:.35);
      if(!still){
        if(pointer){
          const diffX=baseX+p.dx-pointer.x,diffY=baseY+p.dy-pointer.y;
          const d=Math.hypot(diffX,diffY);
          if(d<radius){
            const strength=Math.pow(1-d/radius,2)*(p.sky?2.5:3.9);
            const angle=d>1?Math.atan2(diffY,diffX):p.phase;
            p.vx+=Math.cos(angle)*strength;
            p.vy+=Math.sin(angle)*strength;
          }
        }
        p.vx=(p.vx-p.dx*.052)*.86;
        p.vy=(p.vy-p.dy*.052)*.86;
        p.dx=clamp(p.dx+p.vx,-140,140);
        p.dy=clamp(p.dy+p.vy,-140,140);
      }
      const x=baseX+p.dx,y=baseY+p.dy;
      if(x<-45||x>w+45||y<-45||y>h+45)continue;
      const tiles=sprites[p.family];
      if(!tiles?.length)continue;
      const diameter=pos.diameter;
      if(diameter<1.2)continue;
      const drawSize=diameter*2.17;
      g.globalAlpha=pos.alpha;
      const atlas=spriteAtlases[p.family],tileIndex=p.skin%tiles.length;
      if(atlas){
        g.drawImage(atlas.canvas,(tileIndex%atlas.cols)*atlas.strideX+atlas.gap,
          Math.floor(tileIndex/atlas.cols)*atlas.strideY+atlas.gap,atlas.sw,atlas.sh,
          x-drawSize/2,y-drawSize/2,drawSize,drawSize);
      }else{
        g.drawImage(tiles[tileIndex],x-drawSize/2,y-drawSize/2,drawSize,drawSize);
      }
    }
    g.globalAlpha=1;
  }

  function move(x,y){
    const rect=host.getBoundingClientRect();
    pointer={x:x-rect.left,y:y-rect.top};
  }
  host.addEventListener('pointermove',event=>{
    if(event.pointerType==='touch')return;
    move(event.clientX,event.clientY);
  },{passive:true});
  host.addEventListener('pointerleave',event=>{
    if(event.pointerType!=='touch')pointer=null;
  },{passive:true});
  host.addEventListener('touchstart',event=>{
    const touch=event.touches[0];if(touch)move(touch.clientX,touch.clientY);
  },{passive:true});
  host.addEventListener('touchmove',event=>{
    const touch=event.touches[0];if(touch)move(touch.clientX,touch.clientY);
  },{passive:true});
  host.addEventListener('touchend',()=>{pointer=null},{passive:true});
  host.addEventListener('touchcancel',()=>{pointer=null},{passive:true});

  function stop(){
    if(raf)cancelAnimationFrame(raf);
    raf=0;
  }
  function loop(t){
    raf=0;
    if(!visible||document.hidden||reduce.matches)return;
    if(t-lastPaint>=frameMs-1.5){
      const began=performance.now();
      paint(t);lastPaint=t;
      const cost=performance.now()-began;
      avgPaintCost=avgPaintCost?avgPaintCost*.88+cost*.12:cost;
      if(t-lastCadenceCheck>1600){
        frameMs=coarse.matches?(avgPaintCost>19?49:33)
          :lowPower?(avgPaintCost>22?48:32):(avgPaintCost>22?33:15);
        lastCadenceCheck=t;
      }
    }
    raf=requestAnimationFrame(loop);
  }
  function start(){
    if(!visible||document.hidden||reduce.matches||raf)return;
    lastPaint=0;
    raf=requestAnimationFrame(loop);
  }

  loadSkins();
  resize();
  if('IntersectionObserver' in window){
    const observer=new IntersectionObserver(entries=>{
      visible=!!entries[0]?.isIntersecting;
      if(visible){resize();start()}else stop();
    },{threshold:.01});
    observer.observe(host);
  }else{visible=true;start()}
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)stop();else start();
  });
  window.addEventListener('resize',resize,{passive:true});
  if(reduce.addEventListener)reduce.addEventListener('change',()=>{
    if(reduce.matches){stop();paint(0,true)}else start();
  });
})();
/* Product studio */
(() => {
  'use strict';
  const host = document.querySelector('.cinema-story');
  if (!host) return;
  const track = host.querySelector('.cinema-story-scroll');
  const stage = host.querySelector('.cinema-story-stage');
  const canvas = host.querySelector('.cinema-canvas');
  const nameEl = host.querySelector('#cinemaName');
  const descriptionEl = host.querySelector('#cinemaDescription');
  const variantsEl = host.querySelector('#cinemaVariants');
  const rail = host.querySelector('.cinema-rail');
  const railHeader = host.querySelector('.cinema-family-tabs');
  const stageMeta = host.querySelector('#cinemaStageMeta');
  const navigation = [...rail.querySelectorAll('.cinema-rail-item')];
  const familyTabs = [...host.querySelectorAll('[data-family-filter]')];
  const familyPanels = [...rail.querySelectorAll('[data-family-panel]')];
  const products = navigation.map(button => ({
    id: button.id,
    name: button.querySelector('.cinema-rail-item-name').textContent.trim(),
    family: button.closest('[data-family-panel]').dataset.familyPanel,
    description: button.dataset.description || '',
    variants: button.dataset.variants?.split('|') || []
  }));
  const familyIndexes = {
    virgin:products.map((item,i)=>item.family==='virgin'?i:-1).filter(i=>i>=0),
    recycled:products.map((item,i)=>item.family==='recycled'?i:-1).filter(i=>i>=0)
  };
  familyTabs.forEach(button=>{
    button.querySelector('span').textContent=String(familyIndexes[button.dataset.familyFilter].length)
      .replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
  });
  const compact = window.matchMedia('(max-width: 900px)');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const memory=Number(navigator.deviceMemory||0);
  const cores=Number(navigator.hardwareConcurrency||0);
  const lowPower=document.documentElement.classList.contains('polymer-ios')||!!navigator.connection?.saveData||(memory>0&&memory<=3)||(cores>0&&cores<=4);
  const ctx = canvas.getContext('2d',{alpha:true});
  if(!ctx)return;
  const TAU = Math.PI*2;
  const clamp = (v,min=0,max=1)=>Math.max(min,Math.min(max,v));

  let width=1,height=1,ratio=1;
  let active=-1;
  let activeMotion='pellets';
  let motionStart=0;
  let family='virgin';
  const selectedByFamily={virgin:familyIndexes.virgin[0],recycled:familyIndexes.recycled[0]};
  let visible=false;
  let particles=[];
  let backdropDots=[];
  let animationFrame=0;
  let lastFrame=0;
  let rollingPaintMs=0;
  let dynamicParticleBudget=1;
  let lastBudgetAdjustment=0;
  let railFrame=0;
  let railHoldUntil=0;
  let mobileGestureStart=null;
  const materialSkins={virgin:[],recycled:[]};
  const materialAtlases={virgin:null,recycled:null};
  const skinCount=24;
  function packMaterialSkins(tiles){
    if(!tiles.length)return null;
    const cols=6,sw=68,sh=70,gap=2;
    const packed=document.createElement('canvas');
    packed.width=cols*(sw+gap*2);
    packed.height=Math.ceil(tiles.length/cols)*(sh+gap*2);
    const p=packed.getContext('2d');
    if(!p)return null;
    tiles.forEach((tile,i)=>p.drawImage(tile,(i%cols)*(sw+gap*2)+gap,Math.floor(i/cols)*(sh+gap*2)+gap));
    return {canvas:packed,cols,sw,sh,strideX:sw+gap*2,strideY:sh+gap*2,gap};
  }

  function rng(seed) {
    return () => {
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return seed/4294967296;
    };
  }

  function shapePoint(type,i,index,rand) {
    const a=rand()*TAU,u=rand(),v=rand(),w=rand();
    let x=0,y=0,z=0,group=0,lane=(i%3)-1,flow=u;
    let phase=a,radius=.18+v*.35,offset=(w-.5)*.13;
    if(type==='pellets') {
      x=(u-.5)*1.86+(w-.5)*.04;
      const along=clamp((x+.93)/1.86);
      const crest=-.79+along*.96+Math.sin(along*Math.PI*3)*.04;
      const base=.72-along*.1;
      y=crest+Math.pow(v,.76)*(base-crest);
      z=(w-.5)*(.72-along*.19);
    } else if(type==='stream') {
      x=(u-.5)*1.85;
      y=(v-.5)*(.24+u*.65)+Math.sin(x*3.2)*.14;
      z=(w-.5)*(.25+u*.48);
    } else if(type==='cascade') {
      const spread=.35+v*.88;
      x=(u-.5)*spread*1.6;
      y=(v-.5)*1.75;
      z=(w-.5)*(.30+v*.42);
      flow=v;
    } else if(type==='hopper') {
      const section=i%10;
      if(section<5) {
        group=0;
        y=-.80+v*.59;
        x=(u-.5)*2*(.90-v*.62);
        z=(w-.5)*(.35+v*.10);
      } else if(section<8) {
        group=1;flow=v;
        y=-.21+v*.88;
        x=(w-.5)*.18;
        z=(u-.5)*.23;
      } else {
        group=2;
        x=(u-.5)*1.24;
        y=.70+Math.pow(v,.65)*.16-Math.abs(x)*.09;
        z=(w-.5)*.35;
      }
    } else if(type==='blend') {
      if(i%10<6) {
        group=0;lane=i%2?1:-1;
        x=lane*(.89-.62*u)+(v-.5)*.14;
        y=-.75+u*.97+(w-.5)*.10;
        z=(w-.5)*.30;
      } else {
        group=1;
        radius=.11+Math.sqrt(u)*.40;
        x=Math.cos(a)*radius;
        y=.43+Math.sin(a)*radius*.48;
        z=(w-.5)*.35;
      }
    } else if(type==='extruder') {
      lane=i%2;offset=(w-.5)*.065;phase=(v-.5)*.16;
      const angle=u*TAU*3.1+lane*Math.PI+phase;
      x=(u-.5)*1.83;
      y=Math.sin(angle)*.33+offset;
      z=Math.cos(angle)*.28;
    } else if(type==='gearbuild') {
      const sector=((a/TAU*10)%1+1)%1;
      const tooth=clamp((sector-.14)/.11)*clamp((.86-sector)/.11);
      const outer=.71+.21*tooth;
      const inner=.25;
      radius=Math.sqrt(inner*inner+u*(outer*outer-inner*inner));
      x=Math.cos(a)*radius;
      y=Math.sin(a)*radius;
      z=(w-.5)*.26;
      flow=clamp((.94-y)/1.88)*.79+v*.21;
    } else if(type==='sorter') {
      lane=i%3-1;
      x=(u-.5)*1.84;
      y=lane*(.085+.42*u)+(v-.5)*.11;
      z=(w-.5)*.41;
    }
    return {x,y,z,group,lane,flow,phase,radius,offset};
  }

  const materialPresets={
    'material-pa':'pellets',
    'material-pc':'hopper',
    'material-abs':'blend',
    'material-pp':'extruder',
    'material-pe':'stream',
    'material-mb':'blend',
    'material-pu':'hopper',
    'material-pom':'gearbuild',
    'material-pbt':'extruder',
    'material-gpps':'pellets',
    'material-hips':'pellets',
    'material-pvc':'cascade',
    'recycled-pp':'sorter',
    'recycled-pe':'hopper',
    'recycled-pa':'extruder',
    'recycled-abs':'sorter',
    'recycled-pvc':'cascade'
  };
  const supportedPresets=new Set(Object.values(materialPresets));
  const motionDensity={
    pellets:1100,stream:830,cascade:910,hopper:1030,blend:900,
    extruder:650,gearbuild:1000,sorter:820
  };
  const wrap01=v=>v-Math.floor(v);
  const flowFade=u=>clamp(Math.min(u,1-u)/.085);

  function makeParticles() {
    const random=rng(38271);
    const count=compact.matches?(lowPower?195:(innerWidth<540?290:380)):(lowPower?760:1100);
    particles=Array.from({length:count},(_,i)=>({
      x:(random()-.5)*2.8,
      y:(random()-.5)*1.9,
      z:(random()-.5)*2,
      tx:0,ty:0,tz:0,
      flow:0,lane:0,group:0,phase:0,radius:0,offset:0,
      size:.6+random()*1.25,
      skin:Math.floor(random()*skinCount),
      drift:random()*TAU,
      opacity:.76+random()*.23,
      foreground:random()>.86,
    }));
    backdropDots=Array.from({length:compact.matches?(lowPower?20:36):75},()=>({
      x:random(),y:random()*.80,
      size:.3+random()*1.2,
      glow:random(),phase:random()*TAU
    }));
  }

  function pelletPath(g,w,h,r) {
    const x=-w/2,y=-h/2;
    g.beginPath();
    g.moveTo(x+r,y);
    g.lineTo(x+w-r,y);
    g.quadraticCurveTo(x+w,y,x+w,y+r);
    g.lineTo(x+w,y+h-r);
    g.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
    g.lineTo(x+r,y+h);
    g.quadraticCurveTo(x,y+h,x,y+h-r);
    g.lineTo(x,y+r);
    g.quadraticCurveTo(x,y,x+r,y);
    g.closePath();
  }

  function photoSampler(image) {
    if(!image?.naturalWidth||!image?.naturalHeight)return null;
    try {
      const probe=document.createElement('canvas');
      const scale=Math.min(1,384/image.naturalWidth);
      probe.width=Math.max(1,Math.round(image.naturalWidth*scale));
      probe.height=Math.max(1,Math.round(image.naturalHeight*scale));
      const g=probe.getContext('2d',{willReadFrequently:true});
      if(!g)return null;
      g.drawImage(image,0,0,source.width,source.height);
      const data=g.getImageData(0,0,probe.width,probe.height).data;
      return {width:probe.width,height:probe.height,data};
    } catch(err) {
      return null;
    }
  }

  function findPhotoPatch(sample,random,family) {
    if(!sample)return null;
    const {width:w,height:h,data}=sample;
    for(let tries=0;tries<90;tries++) {
      const x=Math.floor(w*(.075+random()*.78));
      const y=Math.floor(h*(.38+random()*.55));
      const offset=(y*w+x)*4;
      const alpha=data[offset+3];
      const light=(data[offset]+data[offset+1]+data[offset+2])/3;
      if(alpha<190||light<(family==='recycled'?88:155))continue;
      const adjacent=(Math.min(h-1,y+12)*w+Math.min(w-1,x+9))*4;
      if(data[adjacent+3]<105)continue;
      return {x,y,color:[data[offset],data[offset+1],data[offset+2]]};
    }
    return null;
  }

  function makePelletSkin(family,image,sample,index) {
    const tile=document.createElement('canvas');
    tile.width=68;tile.height=70;
    const g=tile.getContext('2d');
    if(!g)return null;
    const random=rng(92027+index*3217+(family==='recycled'?199:0));
    const patch=findPhotoPatch(sample,random,family);
    const fallback=family==='recycled'
      ? [[77,124,130],[39,98,119],[111,149,150],[42,62,70],[110,179,174],[22,93,122]]
      : [[225,225,212],[246,241,225],[206,213,216],[228,225,207],[244,245,239]];
    const color=patch?.color || fallback[index%fallback.length];
    const w=27+random()*10,h=27+random()*9;
    const r=8+random()*5;
    g.save();g.translate(34,35);
    g.rotate((index%7-3)*.135);

    g.save();g.translate(1.5,3);
    g.shadowColor='rgba(0,0,0,.64)';g.shadowBlur=8;
    g.fillStyle='rgba(8,10,14,.56)';
    pelletPath(g,w,h,r);g.fill();g.restore();

    pelletPath(g,w,h,r);
    g.fillStyle=`rgb(${color.join(',')})`;
    g.fill();
    g.save();
    pelletPath(g,w,h,r);g.clip();
    if(image&&patch) {
      const sw=45,sh=45;
      const sx=clamp(patch.x*image.naturalWidth/sample.width-sw/2,0,Math.max(0,image.naturalWidth-sw));
      const sy=clamp(patch.y*image.naturalHeight/sample.height-sh/2,0,Math.max(0,image.naturalHeight-sh));
      g.globalAlpha=family==='recycled'?.91:.88;
      g.drawImage(image,sx,sy,sw,sh,-w/2,-h/2,w,h);
      g.globalAlpha=1;
    }
    const edge=g.createLinearGradient(-w/2,-h/2,w/2,h/2);
    edge.addColorStop(0,'rgba(255,255,255,.50)');
    edge.addColorStop(.20,'rgba(255,255,255,.12)');
    edge.addColorStop(.62,'rgba(18,32,39,.06)');
    edge.addColorStop(1,'rgba(0,0,0,.43)');
    g.fillStyle=edge;g.fillRect(-w/2,-h/2,w,h);
    const face=g.createRadialGradient(-w*.16,-h*.27,.3,-w*.1,-h*.23,w*.65);
    face.addColorStop(0,'rgba(255,255,255,.33)');
    face.addColorStop(1,'rgba(255,255,255,0)');
    g.fillStyle=face;g.fillRect(-w/2,-h/2,w,h);
    g.restore();

    pelletPath(g,w,h,r);
    g.strokeStyle=family==='virgin'?'rgba(255,255,246,.50)':'rgba(181,238,242,.31)';
    g.lineWidth=1.15;g.stroke();
    g.beginPath();
    g.ellipse(-w*.065,-h*.36,w*.34,h*.095,-.12,0,TAU);
    g.fillStyle=family==='virgin'?'rgba(255,255,255,.38)':'rgba(214,241,244,.22)';
    g.fill();
    g.restore();
    return tile;
  }

  function prepareMaterialSkins(family,image) {
    const sample=photoSampler(image);
    materialSkins[family]=Array.from({length:skinCount},(_,i)=>
      makePelletSkin(family,image,sample,i)
    ).filter(Boolean);
    materialAtlases[family]=packMaterialSkins(materialSkins[family]);
  }

  function initMaterialSkins() {
    for(const family of ['virgin','recycled']) {
      prepareMaterialSkins(family,null);
      const image=document.querySelector(`[data-poly-scene="${family}"]`);
      if(!image)continue;
      const ready=()=>{
        prepareMaterialSkins(family,image);
        if(compact.matches||reduce.matches)paint(performance.now(),true);
      };
      if(image.complete&&image.naturalWidth)ready();
      else image.addEventListener('load',ready,{once:true});
    }
  }

  function updateFormation(index,immediate=false) {
    const random=rng(164903 + index*97);
    const override=products[index]?.animation;
    const type=supportedPresets.has(override)
      ?override
      :(materialPresets[products[index]?.id]||'pellets');
    activeMotion=type;
    motionStart=performance.now();
    particles.forEach((p,i)=>{
      const point=shapePoint(type,i,index,random);
      p.tx=point.x;p.ty=point.y;p.tz=point.z;
      p.flow=point.flow;p.lane=point.lane;p.group=point.group;
      p.phase=point.phase;p.radius=point.radius;p.offset=point.offset;
      if(immediate){p.x=p.tx;p.y=p.ty;p.z=p.tz;}
    });
  }

  function sizeCanvas() {
    const rect=canvas.getBoundingClientRect();
    if(!rect.width||!rect.height)return;
    width=rect.width;height=rect.height;
    ratio=compact.matches?(lowPower?1:Math.min(window.devicePixelRatio||1,1.08))
      :Math.min(window.devicePixelRatio||1,lowPower?1.15:1.45,1440/width);
    const pixelW=Math.max(1,Math.round(width*ratio));
    const pixelH=Math.max(1,Math.round(height*ratio));
    if(canvas.width!==pixelW||canvas.height!==pixelH){
      canvas.width=pixelW;
      canvas.height=pixelH;
    }
    ctx.setTransform(ratio,0,0,ratio,0,0);
  }

  function drawWaves(t,accent,wg) {
    wg.save();
    wg.lineCap='round';
    const baseY=height*.72;
    const lanes=compact.matches?(lowPower?4:6):11;
    for(let lane=0;lane<lanes;lane++) {
      const layer=lane/lanes;
      const opacity=.018+.038*(1-layer);
      wg.strokeStyle=accent==='recycled'
        ? `rgba(139,205,193,${opacity})`
        : `rgba(254,175,119,${opacity})`;
      wg.lineWidth=.35+layer*.7;
      wg.beginPath();
      for(let xi=0;xi<=width+20;xi+=(compact.matches?32:19)) {
        const x=xi/width;
        const wave=Math.sin(x*TAU*1.28+t*.00024+lane*.17)*22
          +Math.sin(x*TAU*3.6-t*.00017+lane*.23)*7;
        const perspective=(x-.5)*(x-.5)*height*.105;
        const y=baseY+layer*height*.235+wave*(1-layer*.38)-perspective;
        if(xi===0)wg.moveTo(xi,y);else wg.lineTo(xi,y);
      }
      wg.stroke();
    }
    wg.strokeStyle=accent==='recycled'?'rgba(142,211,201,.22)':'rgba(255,161,99,.25)';
    wg.lineWidth=1.2;
    wg.beginPath();
    for(let x=0;x<=width+20;x+=(compact.matches?22:12)) {
      const y=baseY+Math.sin(x/width*TAU*1.1+t*.0003)*24-Math.abs(x/width-.50)*17;
      if(x===0)wg.moveTo(x,y);else wg.lineTo(x,y);
    }
    wg.stroke();
    wg.restore();
  }

  const waveCache=document.createElement('canvas');
  const waveCtx=waveCache.getContext('2d',{alpha:true});
  let lastWavePaint=-Infinity,lastWaveAccent='';
  function drawCachedWaves(t,accent){
    if(!waveCtx){drawWaves(t,accent,ctx);return;}
    if(waveCache.width!==canvas.width||waveCache.height!==canvas.height){
      waveCache.width=canvas.width;
      waveCache.height=canvas.height;
      lastWavePaint=-Infinity;
    }
    if(accent!==lastWaveAccent||t-lastWavePaint>90){
      waveCtx.setTransform(1,0,0,1,0,0);
      waveCtx.clearRect(0,0,waveCache.width,waveCache.height);
      waveCtx.setTransform(ratio,0,0,ratio,0,0);
      drawWaves(t,accent,waveCtx);
      lastWavePaint=t;
      lastWaveAccent=accent;
    }
    ctx.drawImage(waveCache,0,0,width,height);
  }

  function drawProcessGuides(accent) {
    if(['pellets','stream','cascade','gearbuild'].includes(activeMotion))return;
    const scale=Math.min(width*.315,height*.44)*(compact.matches ? .76 : 1);
    ctx.save();
    ctx.translate(width*.51,height*(compact.matches?.43:.435));
    ctx.scale(scale,scale);
    ctx.strokeStyle=accent==='recycled'?'rgba(156,221,213,.14)':'rgba(238,208,180,.14)';
    ctx.lineWidth=1.15/scale;
    ctx.lineCap='round';ctx.lineJoin='round';
    ctx.beginPath();
    if(activeMotion==='hopper') {
      ctx.moveTo(-.98,-.91);ctx.lineTo(-.16,-.19);ctx.lineTo(-.16,.40);
      ctx.moveTo(.98,-.91);ctx.lineTo(.16,-.19);ctx.lineTo(.16,.40);
    } else if(activeMotion==='blend') {
      ctx.moveTo(-1,-.86);ctx.lineTo(-.20,.27);
      ctx.moveTo(1,-.86);ctx.lineTo(.20,.27);
      ctx.moveTo(-.37,.30);ctx.quadraticCurveTo(0,.79,.37,.30);
    } else if(activeMotion==='extruder') {
      ctx.moveTo(-1,-.49);ctx.lineTo(1,-.49);
      ctx.moveTo(-1,.49);ctx.lineTo(1,.49);
    } else if(activeMotion==='sorter') {
      for(let lane=-1;lane<=1;lane++) {
        ctx.moveTo(-1,lane*.085);
        ctx.lineTo(1,lane*.55);
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawDust(t,accent) {
    ctx.save();
    for(const dot of backdropDots) {
      const y=dot.y*height+Math.sin(t*.0003+dot.phase)*3;
      const fade=.25+dot.glow*.35;
      ctx.globalAlpha=fade;
      ctx.fillStyle=accent==='recycled'?'#8ccac7':'#d9a180';
      ctx.fillRect(dot.x*width,y,dot.size,dot.size);
    }
    ctx.restore();
  }

  function drawParticles(t,instant) {
    const accent=active>=12?'recycled':'virgin';
    const spring=instant?1:.11;
    const theta=['pellets','blend'].includes(activeMotion)?t*.000035:0;
    const sine=Math.sin(theta),cosine=Math.cos(theta);
    const size=Math.min(width*.315,height*.44)*(compact.matches ? 1.02 : 1);
    const cx=width*.51,cy=height*(compact.matches ? .43 : .435);
    const skins=materialSkins[accent];
    const count=Math.floor(Math.min(particles.length,motionDensity[activeMotion]||1100)*dynamicParticleBudget);
    const progress=clamp((t-motionStart-180)/1050);
    const motionMix=(reduce.matches||instant)?0:progress*progress*(3-2*progress)*(compact.matches?.68:1);
    const assembling=activeMotion==='gearbuild'&&!compact.matches&&!reduce.matches&&!instant;
    const assemblyCycle=Math.max(0,t-motionStart)%10200;
    ctx.save();
    ctx.globalCompositeOperation='source-over';
    for(let i=0;i<count;i++) {
      const p=particles[i];
      p.x+=(p.tx-p.x)*spring;
      p.y+=(p.ty-p.y)*spring;
      p.z+=(p.tz-p.z)*spring;
      let x=p.x,y=p.y,z=p.z;
      let flowAlpha=1;
      if(assembling) {
        const arrival=p.flow*3000;
        if(assemblyCycle<arrival)continue;
        const duration=780+p.size*220;
        const q=clamp((assemblyCycle-arrival)/duration);
        const fromY=-1.21-(p.skin%6)*.035;
        x=p.tx+Math.sin(p.phase+t*.00155)*.13*(1-q);
        y=fromY+(p.ty-fromY)*q*q;
        if(q>.87&&q<1)y-=Math.sin((q-.87)/.13*Math.PI)*.019;
        z=p.tz;
        flowAlpha=clamp(q/.11);
        if(assemblyCycle>8900)flowAlpha*=1-clamp((assemblyCycle-8900)/850);
        if(flowAlpha<=0)continue;
      } else if(motionMix) {
        let dx=p.tx,dy=p.ty,dz=p.tz;
        if(activeMotion==='pellets') {
          dy+=Math.sin(t*.0008+p.drift)*.007;
        } else if(activeMotion==='stream') {
          const u=wrap01(p.flow+t*.000075*(.77+p.size*.12));
          dx=(u-.5)*1.85;
          dy+=Math.sin(t*.0011+p.phase)*.018;
          flowAlpha=flowFade(u);
        } else if(activeMotion==='cascade') {
          const u=wrap01(p.flow+t*.00016*(.70+p.size*.13));
          dy=(u-.5)*1.75;
          dx=p.tx*(.88+.12*u)+Math.sin(t*.001+p.phase)*.018;
          flowAlpha=flowFade(u);
        } else if(activeMotion==='hopper') {
          if(p.group===1) {
            const u=wrap01(p.flow+t*.00018*(.70+p.size*.13));
            dy=-.21+u*.88;
            dx+=Math.sin(t*.0012+p.drift)*.025;
            flowAlpha=flowFade(u);
          } else {
            dx+=Math.sin(t*.0008+p.drift)*.009;
          }
        } else if(activeMotion==='blend') {
          if(p.group===0) {
            const u=wrap01(p.flow+t*.00011*(.80+p.size*.10));
            const jitter=p.tx-p.lane*(.89-.62*p.flow);
            dx=p.lane*(.89-.62*u)+jitter;
            dy=p.ty+.97*(u-p.flow);
            flowAlpha=flowFade(u);
          } else {
            const a=p.phase+t*.00023;
            dx=Math.cos(a)*p.radius;
            dy=.43+Math.sin(a)*p.radius*.48;
          }
        } else if(activeMotion==='extruder') {
          const u=wrap01(p.flow+t*.000051*(.78+p.size*.09));
          const a=u*TAU*3.1+p.lane*Math.PI+t*.00028+p.phase;
          dx=(u-.5)*1.83;
          dy=Math.sin(a)*.33+p.offset;
          dz=Math.cos(a)*.28;
          flowAlpha=flowFade(u);
        } else if(activeMotion==='sorter') {
          const u=wrap01(p.flow+t*.000085*(.84+p.size*.11));
          dx=(u-.5)*1.84;
          dy=p.lane*(.085+.42*u)+(p.ty-p.lane*(.085+.42*p.flow));
          flowAlpha=flowFade(u);
        }
        x+=(dx-p.tx)*motionMix;
        y+=(dy-p.ty)*motionMix;
        z+=(dz-p.tz)*motionMix;
      }
      const rotatedX=x*cosine+z*sine;
      const rotatedZ=z*cosine-x*sine;
      const depth=1/(1+rotatedZ*.23);
      const flicker=.93+.07*Math.sin(p.drift+t*.0009);
      const sx=cx+rotatedX*size*depth;
      const sy=cy+y*size*depth;
      if(sx<0||sy<0||sx>width||sy>height)continue;
      const envelope=assembling?flowAlpha:1-(1-flowAlpha)*motionMix;
      ctx.globalAlpha=clamp(p.opacity*depth*flicker*envelope,0,.99);
      const widthPx=(4.8+p.size*3.4)*(p.foreground?1.55:1)*depth;
      const heightPx=widthPx*1.05;
      const skinIndex=activeMotion==='sorter'&&accent==='recycled'
        ?Math.floor(p.skin/6)*6+[3,2,4][p.lane+1]
        :p.skin;
      const atlas=materialAtlases[accent];
      const tileIndex=skins.length?skinIndex%skins.length:0;
      if(atlas){
        ctx.drawImage(atlas.canvas,(tileIndex%atlas.cols)*atlas.strideX+atlas.gap,
          Math.floor(tileIndex/atlas.cols)*atlas.strideY+atlas.gap,atlas.sw,atlas.sh,
          sx-widthPx*.6,sy-heightPx*.62,widthPx*1.2,heightPx*1.2);
      }else if(skins[tileIndex]){
        ctx.drawImage(skins[tileIndex],sx-widthPx*.6,sy-heightPx*.62,widthPx*1.2,heightPx*1.2);
      }else {
        ctx.fillStyle=accent==='recycled'?'#78b8bb':'#ece9dd';
        ctx.fillRect(sx-widthPx/2,sy-heightPx/2,widthPx,heightPx);
      }
    }
    ctx.restore();
  }

  function paint(t,instant=false) {
    ctx.clearRect(0,0,width,height);
    const accent=active>=12?'recycled':'virgin';
    drawDust(t,accent);
    drawCachedWaves(t,accent);
    drawProcessGuides(accent);
    drawParticles(t,instant);
  }

  function animate(t) {
    animationFrame=0;
    if(!visible || document.hidden || reduce.matches)return;
    const frameGap=compact.matches?(rollingPaintMs>20?49:33)
      :lowPower?(rollingPaintMs>22?48:32):(rollingPaintMs>24?33:15);
    if(t-lastFrame>=frameGap-1.5) {
      lastFrame=t;
      const began=performance.now();
      paint(t);
      const cost=performance.now()-began;
      rollingPaintMs=rollingPaintMs?rollingPaintMs*.88+cost*.12:cost;
      if(t-lastBudgetAdjustment>1600){
        const ceiling=compact.matches?10:17;
        if(rollingPaintMs>ceiling)
          dynamicParticleBudget=Math.max(lowPower?.55:.65,dynamicParticleBudget-.12);
        else if(rollingPaintMs<ceiling*.48)
          dynamicParticleBudget=Math.min(1,dynamicParticleBudget+.07);
        lastBudgetAdjustment=t;
      }
    }
    animationFrame=requestAnimationFrame(animate);
  }

  function start() {
    if(!visible||document.hidden||reduce.matches||animationFrame)return;
    animationFrame=requestAnimationFrame(animate);
  }
  function stop() {
    if(animationFrame)cancelAnimationFrame(animationFrame);
    animationFrame=0;
  }

  function showVariants(list) {
    variantsEl.replaceChildren();
    variantsEl.hidden=!list.length;
    for(const variant of list) {
      const chip=document.createElement('span');
      chip.textContent=variant;
      variantsEl.appendChild(chip);
    }
  }

  function switchFamily(next,activate=true) {
    if(!familyIndexes[next]?.length)return;
    family=next;
    host.dataset.cinemaFamily=family;
    familyTabs.forEach(button=>{
      button.setAttribute('aria-pressed',String(button.dataset.familyFilter===family));
    });
    familyPanels.forEach(panel=>{
      panel.hidden=panel.dataset.familyPanel!==family;
    });
    if(activate)setActive(selectedByFamily[family]);
  }

  function setActive(index) {
    index=Math.max(0,Math.min(products.length-1,index));
    const item=products[index];

    if(item.family!==family)switchFamily(item.family,false);
    if(index===active)return;
    active=index;
    selectedByFamily[family]=index;
    if(stageMeta){
      const place=familyIndexes[family].indexOf(index)+1;
      const farsi=n=>String(n).padStart(2,'0').replace(/\d/g,n=>'۰۱۲۳۴۵۶۷۸۹'[Number(n)]);
      stageMeta.innerHTML=farsi(place)+' / '+farsi(familyIndexes[family].length)+' <span>'+(family==='virgin'?'مواد نو':'بازیافتی')+'</span>';
    }
    nameEl.textContent=item.name;
    nameEl.classList.remove('is-changing');
    void nameEl.offsetWidth;
    if(!reduce.matches)nameEl.classList.add('is-changing');
    descriptionEl.textContent=item.description;
    showVariants(item.variants||[]);
    navigation.forEach(button=>{
      const chosen=Number(button.dataset.storyIndex)===index;
      button.dataset.active=String(chosen);
      if(chosen)button.setAttribute('aria-current','step');
      else button.removeAttribute('aria-current');
    });
    updateFormation(index,reduce.matches);
    if(reduce.matches || compact.matches)paint(performance.now(),reduce.matches);
    start();
  }

  function centerRailItem(index,behavior='smooth') {
    const item=navigation[index];
    if(!item||item.closest('[hidden]'))return;
    const railBounds=rail.getBoundingClientRect();
    const itemBounds=item.getBoundingClientRect();
    const stickyHeight=compact.matches?26:railHeader.offsetHeight+30;
    const room=Math.max(35,rail.clientHeight-stickyHeight);
    const absoluteTop=itemBounds.top-railBounds.top+rail.scrollTop;
    const target=Math.max(0,absoluteTop-stickyHeight-room*.35);
    railHoldUntil=performance.now()+(behavior==='smooth'?600:100);
    rail.scrollTo({top:target,behavior:reduce.matches?'auto':behavior});
  }

  function onRailScroll() {
    railFrame=0;
    if(performance.now()<railHoldUntil)return;
    const railBounds=rail.getBoundingClientRect();
    const boundary=compact.matches?railBounds.top+13:railHeader.getBoundingClientRect().bottom;
    const maxScroll=Math.max(1,rail.scrollHeight-rail.clientHeight);
    const progress=Math.max(0,Math.min(1,rail.scrollTop/maxScroll));
    const point=compact.matches
      ?Math.min(railBounds.bottom-25,boundary+43)
      :boundary+42+Math.max(0,railBounds.bottom-36-(boundary+42))*progress;
    let best=-1,dist=Infinity;
    for(const index of familyIndexes[family]){
      const box=navigation[index].getBoundingClientRect();
      const delta=Math.abs((box.top+box.bottom)*.5-point);
      if(delta<dist){dist=delta;best=index;}
    }
    if(best>=0)setActive(best);
  }

  rail.addEventListener('scroll',()=>{
    if(railFrame)return;
    railFrame=requestAnimationFrame(onRailScroll);
  },{passive:true});
  for(const eventName of ['touchstart','wheel','pointerdown']){
    rail.addEventListener(eventName,()=>{railHoldUntil=0;},{passive:true});
  }

  function scrollToIndex(index,reposition=true) {
    if(!Number.isInteger(index)||index<0||index>=products.length)return;
    setActive(index);
    if(compact.matches){
      centerRailItem(index);
      if(reposition){
        const rect=host.getBoundingClientRect();
        if(rect.top<65 || rect.top>115){
          window.scrollTo({
            top:Math.max(0,window.scrollY+rect.top-20),
            behavior:reduce.matches?'auto':'smooth'
          });
        }
      }
      return;
    }
    centerRailItem(index);
    if(!reposition)return;
    const rect=host.getBoundingClientRect();
    const top=window.scrollY+rect.top-20;
    window.scrollTo({top:Math.max(0,top),behavior:reduce.matches?'auto':'smooth'});
  }


  navigation.forEach(button=>button.addEventListener('click',()=>{
    scrollToIndex(Number(button.dataset.storyIndex),false);
  }));
  familyTabs.forEach(button=>button.addEventListener('click',()=>{
    if(button.dataset.familyFilter===family)return;
    switchFamily(button.dataset.familyFilter);
    centerRailItem(selectedByFamily[family],'auto');
  }));
  function stepWithinFamily(direction){
    const indexes=familyIndexes[family];
    const position=indexes.indexOf(active);
    const next=indexes[(position+direction+indexes.length)%indexes.length];
    scrollToIndex(next,false);
  }
  host.querySelector('#cinemaPrev').addEventListener('click',()=>stepWithinFamily(-1));
  host.querySelector('#cinemaNext').addEventListener('click',()=>stepWithinFamily(1));

  stage.addEventListener('touchstart',event=>{
    if(!compact.matches||event.touches.length!==1)return;
    if(event.target.closest('button, a, .cinema-frame')) {mobileGestureStart=null;return;}
    mobileGestureStart={x:event.touches[0].clientX,y:event.touches[0].clientY};
  },{passive:true});
  stage.addEventListener('touchend',event=>{
    if(!compact.matches||!mobileGestureStart||!event.changedTouches.length)return;
    const dx=event.changedTouches[0].clientX-mobileGestureStart.x;
    const dy=event.changedTouches[0].clientY-mobileGestureStart.y;
    if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.35)
      stepWithinFamily(dx<0?1:-1);
    mobileGestureStart=null;
  },{passive:true});

  let lastResponsiveMode=compact.matches;
  function refresh() {
    stop();
    sizeCanvas();
    if(lastResponsiveMode!==compact.matches || !particles.length){
      makeParticles();
      updateFormation(Math.max(0,active),true);
      lastResponsiveMode=compact.matches;
    }
    paint(performance.now(),true);
    start();
  }

  if('IntersectionObserver' in window) {
    const observer=new IntersectionObserver(entries=>{
      visible=!!entries[0].isIntersecting;
      if(visible)start();else stop();
    },{threshold:0});
    observer.observe(stage);
  } else {visible=true;}

  if('ResizeObserver' in window) {
    const canvasObserver=new ResizeObserver(()=>{
      sizeCanvas();
      paint(performance.now(),compact.matches||reduce.matches);
    });
    canvasObserver.observe(canvas);
  }

  window.addEventListener('resize',refresh,{passive:true});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)stop();else start();
  });
  compact.addEventListener?.('change',refresh);
  reduce.addEventListener?.('change',refresh);

  sizeCanvas();
  initMaterialSkins();
  makeParticles();
  switchFamily('virgin',false);
  setActive(familyIndexes.virgin[0]);
  const hash=decodeURIComponent(location.hash.replace(/^#/,''));
  let initial=products.findIndex(p=>p.id===hash);
  if(hash==='recycled')initial=familyIndexes.recycled[0];
  if(initial>=0)requestAnimationFrame(()=>scrollToIndex(initial));
})();
