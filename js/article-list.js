// Scroll reveal
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-revealed');
      observer.unobserve(entry.target);
    }
  }, { threshold: .14, rootMargin: '0px 0px -5% 0px' });
  document.documentElement.classList.add('is-motion-enhanced');
  document.querySelectorAll('.products-hero, .material-panel').forEach(el => observer.observe(el));
})();

// Hero canvas
(() => {
  const hero = document.getElementById('articles');
  const canvas = document.getElementById('journalHeroCanvas');
  const ctx = canvas ? canvas.getContext('2d', {alpha:true, desynchronized:true}) : null;
  if (!hero || !ctx) return;

  const mobileScreen = window.matchMedia('(max-width:680px)');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion:reduce)');
  const finePointer = window.matchMedia('(hover:hover) and (pointer:fine)');
  const TAU = Math.PI * 2;
  const clamp = (v,lo,hi) => Math.max(lo,Math.min(hi,v));
  const lerp = (a,b,t) => a+(b-a)*t;
  const smooth = t => {t=clamp(t,0,1);return t*t*(3-2*t)};
  const randomFrom = seed => () => {
    seed=(seed+0x6D2B79F5)|0;
    let x=Math.imul(seed^(seed>>>15),1|seed);
    x^=x+Math.imul(x^(x>>>7),61|x);
    return ((x^(x>>>14))>>>0)/4294967296;
  };

  const tones = [
    ['#0C1217','#25313A','#55636B'], ['#111923','#364450','#74838B'],
    ['#1B2229','#45515C','#86949B'], ['#283139','#56616A','#9AA5AA'],
    ['#303942','#68747C','#ABB5B7'], ['#363D42','#717B82','#BBC1C0'],
    ['#242B32','#4B5963','#83939D'], ['#03070B','#0C1722','#4A6070'],
    ['#06111B','#202F3C','#546C7B'], ['#667783','#AEBCC5','#DCE5E7'],
    ['#87949C','#C2CCD1','#F1F1ED'], ['#596B79','#A5B6BF','#E4ECEA'],
    ['#9C5029','#DE8249','#FFCA82'], ['#BC6D37','#F3A66C','#FFE1A3'],
    ['#B5BFC3','#E1E8E8','#FCFAF4'], ['#9FAEB5','#DAE3E5','#FFFDF8'],
    ['#111A21','#4C5D67','#A0ADB3'], ['#A93D1C','#E96625','#FF9D58']
  ];
  const SPRITE_SIZE=44,SPRITE_COLUMNS=12;
  let skinAtlas=null;
  const look={targetX:0,targetY:0,x:0,y:0};
  let scene=null, width=0, height=0, scale=1;
  let frame=0, active=false, startTime=0, lastPaint=0, pausedAt=0;
  let resizeFrame=0;

  const cycle=25.5, meetAt=6.6, formAt=14.1, holdUntil=19.4, exitUntil=24.2;

  const lowPower=!!(navigator.connection && navigator.connection.saveData) ||
    (navigator.deviceMemory!==undefined && navigator.deviceMemory<=2) ||
    (navigator.hardwareConcurrency!==undefined && navigator.hardwareConcurrency<=2);
  const quality={
    density:lowPower?.86:1,
    targetDensity:lowPower?.86:1,
    lastChange:0,slowSamples:0
  };
  if(lowPower)document.documentElement.classList.add('hero-low-power');

  function makeStoneSkins(){
    if(skinAtlas) return;
    const rnd=randomFrom(639018);

    const tile=document.createElement('canvas');
    tile.width=SPRITE_SIZE;tile.height=SPRITE_SIZE;
    const g=tile.getContext('2d');
    const atlas=document.createElement('canvas');
    atlas.width=SPRITE_COLUMNS*SPRITE_SIZE;
    atlas.height=Math.ceil(tones.length*6/SPRITE_COLUMNS)*SPRITE_SIZE;
    const atlasContext=atlas.getContext('2d',{alpha:true});
    for(let palette=0;palette<tones.length;palette++){
      const [dark,mid,light]=tones[palette];
      for(let variant=0;variant<6;variant++){
        g.clearRect(0,0,SPRITE_SIZE,SPRITE_SIZE);
        g.save();
        const points=[];
        const corners=10+Math.floor(rnd()*7);
        for(let k=0;k<corners;k++){
          const a=-Math.PI*.5+TAU*k/corners;
          const irregular=rnd()<.23?.65+rnd()*.17:.81+rnd()*.27;
          points.push([Math.cos(a)*16*irregular,Math.sin(a)*15*irregular]);
        }
        const outline=()=>{
          g.beginPath();
          points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
          g.closePath();
        };
        g.translate(22,22);
        g.rotate((rnd()-.5)*1.25);
        g.save();g.translate(1.1,1.9);
        g.shadowBlur=3.5;g.shadowColor='rgba(0,0,0,.56)';
        g.fillStyle='rgba(0,3,9,.57)';outline();g.fill();g.restore();
        const body=g.createLinearGradient(-13,-13,15,15);
        body.addColorStop(0,light);body.addColorStop(.43,mid);body.addColorStop(1,dark);
        g.fillStyle=body;outline();g.fill();
        g.save();outline();g.clip();
        g.beginPath();g.moveTo(-15,-6);g.lineTo(-6,-15);g.lineTo(8,-8);
        g.lineTo(1,3);g.lineTo(-11,4);g.closePath();
        g.fillStyle=palette>=9&&palette<=11?'rgba(255,255,248,.21)':'rgba(224,231,235,.17)';g.fill();
        g.beginPath();g.moveTo(1,5);g.lineTo(14,-3);g.lineTo(16,13);
        g.lineTo(-6,13);g.closePath();
        g.fillStyle='rgba(0,5,12,.31)';g.fill();

        g.strokeStyle='rgba(4,12,18,.21)';g.lineWidth=.7;
        g.beginPath();g.moveTo(-8,-3);g.lineTo(-2,2);g.lineTo(3,-1);g.stroke();
        for(let k=0;k<5;k++){
          g.beginPath();g.ellipse((rnd()-.5)*22,(rnd()-.5)*20,
            1+rnd()*2.3,.7+rnd()*1.5,rnd()*3.14,0,TAU);
          g.fillStyle='rgba(0,4,9,.36)';g.fill();
        }
        for(let k=0;k<11;k++){
          g.fillStyle=rnd()<.5?'rgba(236,242,238,.15)':'rgba(0,2,8,.17)';
          g.fillRect((rnd()-.5)*28,(rnd()-.5)*27,.5+rnd()*1.3,.7+rnd());
        }
        g.restore();outline();g.lineWidth=.8;
        g.strokeStyle='rgba(189,208,216,.20)';g.stroke();
        g.restore();
        const index=palette*6+variant;
        atlasContext.drawImage(tile,
          (index%SPRITE_COLUMNS)*SPRITE_SIZE,
          Math.floor(index/SPRITE_COLUMNS)*SPRITE_SIZE);
      }
    }
    skinAtlas=atlas;
  }

  function paperTarget(kind,rnd){
    const {paperW:w,paperH:h}=scene;
    const jitter=()=>(rnd()-.5)*2.7;
    const pose=(x,y)=>{
      const taper=.92+.065*(y/h+.5);
      return {x:x*taper+y*.080+Math.sin(y*.017)*2.1,
        y:y-x*.054+Math.sin(x*.021)*1.05};
    };
    if(kind==='edge'){
      const p=rnd()*(2*h+2*w);
      let x,y,u;
      if(p<h){u=p/h;x=-w*.5-2.6*Math.sin(u*18.1+.6)-1.5*Math.sin(u*39.4);y=(u-.5)*h;}
      else if(p<2*h){u=(p-h)/h;x=w*.5+2.1*Math.sin(u*16.7+1.2)+1.7*Math.sin(u*37.8);y=(u-.5)*h;}
      else if(p<2*h+w){u=(p-2*h)/w;x=(u-.5)*w;y=-h*.5-2.8*Math.sin(u*12.4+.5)-1.3*Math.sin(u*33.1);}
      else{u=(p-2*h-w)/w;x=(u-.5)*w;y=h*.5+2.4*Math.sin(u*13.9+2.2)+1.2*Math.sin(u*31.7);}
      return pose(x+jitter()*1.8,y+jitter()*1.8);
    }
    if(kind==='title'){
      const line=rnd()<.72?0:1;
      return pose(w*.34-rnd()*w*(line===0?.70:.43),h*(line===0?-.324:-.257)+jitter()*1.7);
    }
    if(kind==='ink'){
      const row=Math.floor(rnd()*7);
      const widths=[.81,.70,.78,.83,.62,.74,.47];
      return pose(w*.34-rnd()*w*widths[row],h*(-.125+row*.086)+jitter()*1.15);
    }
    return pose((rnd()-.5)*w*.96,(rnd()-.5)*h*.96);
  }

  function makeParticles(){
    const rnd=randomFrom(20301026);
    const {mobile,cloudW,cloudH}=scene;
    const total=mobile?4800:7900;
    const items=[];
    for(const side of [-1,1]){
      for(let i=0;i<total/2;i++){
        const axis=(rnd()+rnd()+rnd())/1.5-1;
        const head=Math.max(0,axis*(side===-1?1:-1));
        const thickness=(.84-head*.44)*(.9+.15*Math.sin(axis*8+side));
        const cross=rnd()+rnd()-1;
        const cloudX=axis*cloudW*.565;
        const cloudY=(Math.sin(axis*3+side*.7)*.21+
          Math.sin(axis*7.5-side)*.11)*cloudH+
          cross*cloudH*.58*thickness;
        const depth=rnd()*2-1;
        const v=rnd();
        const category=v<.29?'edge':v<.39?'title':v<.57?'ink':'paper';
        const target=paperTarget(category,rnd);
        const sourcePalette=side===-1?
          (rnd()<.17?(rnd()<.5?7:8):Math.floor(rnd()*6)):
          (rnd()<.07?Math.floor(rnd()*3):9+Math.floor(rnd()*3));
        const sourceSkin=sourcePalette*6+Math.floor(rnd()*6);
        const targetPalette=category==='edge'?(rnd()<.83?15:14):
          category==='title'?(rnd()<.75?17:12):
          category==='ink'?(rnd()<.94?16:7):(rnd()<.25?14:15);
        const targetSkin=targetPalette*6+Math.floor(rnd()*6);
        const size=(mobile?2.85:3.8)*(.75+rnd()*1.0)*(1+depth*.10);
        const targetRatio=category==='edge'?1.37:category==='title'?1.22:
          category==='ink'?1.32:1.16;
        items.push({side,cloudX,cloudY,tx:target.x,ty:target.y,
          sourceSkin,targetSkin,category,depth,cloudSize:size,
          paperSize:size*targetRatio,phase:rnd()*TAU,delay:rnd()*.56,
          orbitRadius:.13+Math.sqrt(rnd())*.78,orbitLean:(rnd()-.5)*.62,
          alpha:(category==='paper'?.82:category==='edge'?.84:.92)+
            rnd()*(category==='edge'?.14:.08)});
      }
    }
    items.sort((a,b)=>a.depth-b.depth);
    scene.items=items;
    scene.bySide={'-1':[],'1':[]};
    scene.byCategory={paper:[],edge:[],title:[],ink:[]};
    scene.moving=[];
    scene.tracers=[];

    for(let i=0;i<items.length;i++){
      const p=items[i];
      scene.bySide[p.side].push(p);
      scene.byCategory[p.category].push(p);
      if(i%3===0)scene.moving.push(p);
      if(i%(mobile?17:22)===0)scene.tracers.push(p);
    }

    for(const [index,p] of scene.moving.entries()){

      p.detailRank=(Math.imul(index+1,0x9E3779B1)>>>0)/4294967296;
      p.thetaBase=(p.side===-1?Math.PI:0)+p.phase*.42+p.orbitLean*.32;
      p.turnDepth=1+p.depth*.065;
      p.radiusBase=scene.paperW*(.13+p.orbitRadius*.54)*(mobile?.89:1);
      p.sinPhase=Math.sin(p.phase);
      p.cosPhase=Math.cos(p.phase);
      p.depthSin=Math.sin(p.depth*.68);
      p.depthCos=Math.cos(p.depth*.68);
      p.beginX=(p.side===-1?scene.meetLeft:scene.meetRight)+p.cloudX;
      p.beginY=scene.impactY+p.cloudY;
      p.compressedX=scene.paperX+p.side*scene.paperW*.065+p.cloudX*.12;
      p.compressedY=scene.impactY+p.cloudY*.26;
    }
    scene.flightPool=scene.moving.map(source=>({source}));
    scene.flightBins=Array.from({length:24},()=>[]);

  }

  function makeBurstDust(){
    const rnd=randomFrom(260911);
    const dust=[];
    for(let i=0,n=scene.mobile?220:390;i<n;i++){
      const side=i%2===0?-1:1;
      const palette=side===-1?(rnd()<.23?7:Math.floor(rnd()*7)):
        9+Math.floor(rnd()*3);
      dust.push({side,angle:rnd()*TAU,radius:.23+rnd()*.88,
        depth:rnd()*2-1,launch:.038+rnd()*.095,phase:rnd()*TAU,
        skin:palette*6+Math.floor(rnd()*6),
        size:(scene.mobile?2.4:3.1)*(.53+rnd()*.9)});
    }
    scene.dust=dust;
  }

  function drawStone(g,skin,x,y,size,opacity=1){
    if(!skinAtlas||opacity<=.002)return;
    g.globalAlpha=clamp(opacity,0,1);

    g.drawImage(skinAtlas,
      (skin%SPRITE_COLUMNS)*SPRITE_SIZE,
      Math.floor(skin/SPRITE_COLUMNS)*SPRITE_SIZE,
      SPRITE_SIZE,SPRITE_SIZE,
      x-size*.5,y-size*.5,size,size);
  }

  function makeCloud(side){
    const {cloudW,cloudH}=scene;
    const w=Math.round(cloudW*1.30+45),h=Math.round(cloudH*2+45);
    const layers=[-1,0,1].map(depth=>{
      const tile=document.createElement('canvas');tile.width=w;tile.height=h;
      const g=tile.getContext('2d');g.translate(w*.5,h*.5);
      return {image:tile,w,h,depth,g};
    });
    for(const p of scene.bySide[side]){
      const index=p.depth<-.32?0:p.depth<.32?1:2;
      const l=layers[index];
      drawStone(l.g,p.sourceSkin,p.cloudX,p.cloudY,p.cloudSize,p.alpha);
    }
    return {layers:layers.map(({image,w,h,depth})=>({image,w,h,depth}))};
  }

  function* paperBuildSteps(){
    const {paperW,paperH,mobile}=scene;
    const w=Math.ceil(paperW+66),h=Math.ceil(paperH+66);
    const names=['paper','edge','title','ink'];
    const layers={};
    for(const name of names){
      const image=document.createElement('canvas');image.width=w;image.height=h;
      const g=image.getContext('2d');g.translate(w*.5,h*.5);
      layers[name]={image,g};
    }
    const rnd=randomFrom(490877);
    const g=layers.paper.g;
    g.save();g.beginPath();g.rect(-paperW*.5,-paperH*.5,paperW,paperH);g.clip();
    const microCount=mobile?650:1400;
    for(let i=0;i<microCount;i++){
      const x=(rnd()-.5)*paperW,y=(rnd()-.5)*paperH;
      const skin=(rnd()<.24?14:15)*6+Math.floor(rnd()*6);
      const size=(mobile?3.2:3.7)*(.68+rnd()*.72);
      const taper=.92+.065*(y/paperH+.5);
      drawStone(g,skin,x*taper+y*.080+Math.sin(y*.017)*2.1,
        y-x*.054+Math.sin(x*.021)*1.05,size,.53+rnd()*.28);
      if(i%96===95) yield;
    }
    g.restore();
    let stepCount=0;
    for(const category of names){
      const layer=layers[category].g;
      for(const p of scene.byCategory[category]){
        if(category==='paper'&&p.phase>TAU*.33)continue;
        if(category==='edge'&&p.phase>TAU*.22)continue;
        if(category==='title'&&p.phase>TAU*.82)continue;
        if(category==='edge'){
          drawStone(layer,6*6+p.targetSkin%6,p.tx+1.6,p.ty+2.3,p.paperSize*.85,.36);
        }
        if(category==='ink'){
          drawStone(layer,15*6+p.targetSkin%6,p.tx+.25,p.ty+1.3,p.paperSize*1.12,.31);
        }
        drawStone(layer,p.targetSkin,p.tx,p.ty,p.paperSize,p.alpha);
        if(++stepCount%96===0) yield;
      }
    }
    const merged=document.createElement('canvas');merged.width=w;merged.height=h;
    const m=merged.getContext('2d');
    for(const name of names)m.drawImage(layers[name].image,0,0);
    const layerImages={};
    for(const name of names)layerImages[name]=layers[name].image;
    return {image:merged,w,h,layers:layerImages};
  }

  function makePaper(){
    const it=paperBuildSteps();
    let r;
    do {r=it.next();} while(!r.done);
    return r.value;
  }

  let paperBuildSerial=0;
  function schedulePaperBuild(owner){
    const serial=++paperBuildSerial;
    const it=paperBuildSteps();
    const work=()=>{
      if(scene!==owner||serial!==paperBuildSerial)return;
      const begun=performance.now();
      let result;
      do {
        result=it.next();
        if(result.done){
          owner.paper=result.value;
          owner.paperFragments=makePaperFragments();
          return;
        }
      } while(performance.now()-begun<(owner.mobile?3.5:5));
      schedule();
    };
    const schedule=()=>{
      if(typeof requestIdleCallback==='function')
        requestIdleCallback(work,{timeout:160});
      else setTimeout(work,16);
    };
    schedule();
  }

  function ensurePaper(){
    if(scene.paper)return;

    ++paperBuildSerial;
    scene.paper=makePaper();
    scene.paperFragments=makePaperFragments();
  }

  function makePaperFragments(){
    const {w,h}=scene.paper;
    const rnd=randomFrom(190823);
    const cols=scene.mobile?9:12, rows=scene.mobile?12:15;
    const fragments=[];
    for(let row=0;row<rows;row++){
      for(let col=0;col<cols;col++){
        const x0=Math.round(col*w/cols), x1=Math.round((col+1)*w/cols);
        const y0=Math.round(row*h/rows), y1=Math.round((row+1)*h/rows);
        const midX=(x0+x1)*.5-w*.5,midY=(y0+y1)*.5-h*.5;
        const angle=Math.atan2(midY,midX)+((rnd()-.5)*.9);
        fragments.push({x:x0,y:y0,w:x1-x0,h:y1-y0,midX,midY,
          vx:Math.cos(angle)*(.22+rnd()*.42),
          vy:Math.sin(angle)*(.20+rnd()*.38),
          swirl:(rnd()<.5?-1:1)*(.4+rnd()*.7),
          spin:(rnd()-.5)*.46,
          delay:rnd()*.12});
      }
    }
    return fragments;
  }

  function makeGlow(radius,colors){
    const tile=document.createElement('canvas');tile.width=radius*2;tile.height=radius*2;
    const g=tile.getContext('2d');
    const grad=g.createRadialGradient(radius,radius,0,radius,radius,radius);
    for(const [stop,color] of colors)grad.addColorStop(stop,color);
    g.fillStyle=grad;g.fillRect(0,0,radius*2,radius*2);
    return {image:tile,radius};
  }
  function makeLights(){
    const r=scene.mobile?190:360;
    return {
      cool:makeGlow(r,[[0,'rgba(104,150,169,.29)'],[.30,'rgba(55,100,129,.16)'],[1,'rgba(42,72,95,0)']]),
      warm:makeGlow(Math.round(r*.67),[[0,'rgba(239,127,72,.22)'],[.35,'rgba(230,119,65,.12)'],[1,'rgba(200,91,45,0)']]),
      flash:makeGlow(Math.round(r*.52),[[0,'rgba(235,241,242,.52)'],[.24,'rgba(180,209,216,.18)'],[.72,'rgba(124,163,176,.05)'],[1,'rgba(124,163,176,0)']])
    };
  }
  function makeShadow(){
    const w=Math.round(scene.paperW*1.64),h=Math.round(scene.paperH*.36);
    const tile=document.createElement('canvas');tile.width=w;tile.height=h;
    const g=tile.getContext('2d');
    g.save();g.translate(w*.5,h*.52);g.scale(w*.5,h*.48);
    const grad=g.createRadialGradient(0,0,0,0,0,1);
    grad.addColorStop(0,'rgba(0,0,0,.64)');grad.addColorStop(.38,'rgba(0,0,0,.32)');
    grad.addColorStop(.78,'rgba(0,0,0,.10)');grad.addColorStop(1,'rgba(0,0,0,0)');
    g.fillStyle=grad;g.beginPath();g.arc(0,0,1,0,TAU);g.fill();g.restore();
    return {image:tile,w,h};
  }
  function makeAmbient(){
    const rnd=randomFrom(239331);
    const motes=[];
    for(let i=0,n=scene.mobile?66:118;i<n;i++){
      motes.push({x:(rnd()-.5)*2.8,y:(rnd()-.5)*2.5,
        depth:.35+rnd()*1.25,phase:rnd()*TAU,speed:.18+rnd()*.42,
        amber:rnd()<.09,size:.45+rnd()*1.05});
    }
    return motes;
  }

  function setup(){
    const rect=hero.getBoundingClientRect();
    const w=Math.max(1,Math.round(rect.width)),h=Math.max(1,Math.round(rect.height));

    if(w===width&&Math.abs(h-height)<(mobileScreen.matches?12:3))return;
    width=w;height=h;
    const mobile=mobileScreen.matches;

    scale=Math.min(window.devicePixelRatio||1,
      lowPower?(mobile?1:1.15):(mobile?1.12:1.35));
    canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
    ctx.setTransform(scale,0,0,scale,0,0);

    const compactMobile=mobile && h<485;
    const paperW=Math.min(w*(mobile?(compactMobile?.53:.60):.30),mobile?240:400);
    const paperH=Math.min(paperW*(mobile?1.40:1.43),h*(mobile?.48:.65));
    scene={mobile,paperW,paperH,
      paperX:w*(mobile?.50:.30),paperY:h*(mobile?(compactMobile?.58:.57):.52),
      cloudW:Math.min(w*(mobile?.86:.47),mobile?355:730),
      cloudH:Math.min(h*(mobile?.17:.25),mobile?136:250),
      items:[],moving:[],tracers:[],dust:[],flight:[],clouds:{},
      paper:null,shadow:null,lights:null,ambient:[]};
    scene.impactY=scene.paperY-paperH*.13;
    scene.shadowY=Math.min(h*.91,scene.paperY+paperH*.62);
    scene.meetLeft=scene.paperX-paperW*.55;
    scene.meetRight=scene.paperX+paperW*.55;
    makeStoneSkins();makeParticles();makeBurstDust();
    scene.clouds[-1]=makeCloud(-1);scene.clouds[1]=makeCloud(1);
    scene.shadow=makeShadow();
    scene.lights=makeLights();scene.ambient=makeAmbient();

    if(reducedMotion.matches){
      ++paperBuildSerial;
      scene.paper=makePaper();
      scene.paperFragments=makePaperFragments();
    }else{
      schedulePaperBuild(scene);
    }
  }

  function cloudCenter(side,p){
    const {cloudW,impactY,meetLeft,meetRight,cloudH}=scene;
    const startX=side===-1?-cloudW*.25:width+cloudW*.25;
    const endX=side===-1?meetLeft:meetRight;
    const arc=Math.sin(Math.PI*p);
    return {
      x:lerp(startX,endX,Math.pow(p,1.39)),
      y:impactY+side*height*.018*(1-p)-arc*height*.052+
        Math.sin(p*TAU+side)*cloudH*.038*(1-p)
    };
  }

  function drawLight(texture,x,y,alpha,size=1){
    if(alpha<=.002)return;
    ctx.save();ctx.globalAlpha=alpha;ctx.globalCompositeOperation='screen';
    const d=texture.radius*2*size;
    ctx.drawImage(texture.image,x-d*.5,y-d*.5,d,d);
    ctx.restore();
  }
  function drawAtmosphere(t){
    const {lights,paperX,impactY,paperW}=scene;
    const surge=smooth((t-(meetAt-1.25))/1.5)*(1-smooth((t-(formAt+.3))/1.9));
    const floating=.65+.35*Math.sin(t*.38+.8);
    drawLight(lights.cool,paperX,impactY+paperW*.2,.26+surge*.46,.90+surge*.12);
    drawLight(lights.warm,paperX+paperW*.40,impactY-paperW*.19,
      .11+surge*.20+floating*.025,1);
  }
  function drawAmbient(t){
    ctx.save();ctx.globalCompositeOperation='screen';
    for(const m of scene.ambient){
      const x=scene.paperX+m.x*scene.paperW*.78+
        Math.sin(t*m.speed+m.phase)*scene.paperW*.055*m.depth;
      const y=scene.impactY+m.y*scene.paperH*.55-
        t*.55*m.depth+Math.cos(t*m.speed*1.5+m.phase)*3;
      const a=(.10+.13*Math.sin(t*.7+m.phase)**2)*m.depth;
      ctx.globalAlpha=a;
      ctx.fillStyle=m.amber?'#F4AD7E':'#DCE9EC';
      ctx.fillRect(x,y,m.size*m.depth,m.size*m.depth);
    }
    ctx.restore();
  }
  function groundShadow(x,y,alpha=1,sx=1){
    const s=scene.shadow;
    ctx.save();ctx.globalAlpha=alpha;ctx.translate(x,y);ctx.scale(sx,1);
    ctx.drawImage(s.image,-s.w*.5,-s.h*.5,s.w,s.h);ctx.restore();
  }

  function drawCloudLayers(side,t,center,travel,compression=0,opacity=1,release=0){
    if(opacity<=.002)return;
    const cloud=scene.clouds[side];
    const arc=Math.sin(Math.PI*clamp(travel,0,1));
    for(const l of cloud.layers){
      const depth=l.depth;
      const turbulence=Math.sin(t*1.34+side*1.5+depth*1.3);
      const sideways=depth*(10+8*arc)*(1-compression*.75);
      const floatY=Math.cos(t*1.10+side+depth*2.0)*
        (3.1+2.7*Math.abs(depth))*(1-compression*.7);
      ctx.save();
      ctx.globalAlpha=opacity*(depth===-1?.88:1);
      ctx.translate(center.x+sideways+turbulence*2.2,
        center.y+floatY+depth*release*6.5);
      ctx.rotate(side*(.035*Math.sin(t*.55+depth)+arc*.032)*
        (1-compression*.40)+side*release*(.23+depth*.075));
      const elastic=arc*.070;
      const perspective=1+depth*.043;
      ctx.scale((1+elastic)*perspective*(1-compression*.43)*(1-release*.13),
        (1-elastic*.34)*(1+compression*.12)*perspective*(1-release*.08));
      if(release>.006){

        const slices=7;
        for(let i=0;i<slices;i++){
          const sx=Math.round(l.w*i/slices);
          const ex=Math.round(l.w*(i+1)/slices);
          const sw=ex-sx;
          const shiftX=release*(Math.sin(t*.85+i*1.15+depth)*7.5+
            (i-(slices-1)*.5)*4.6);
          const shiftY=release*(Math.cos(t*1.1+i*.82+side)*9.0+
            depth*(i-3)*1.7);
          ctx.drawImage(l.image,sx,0,sw,l.h,
            sx-l.w*.5+shiftX,-l.h*.5+shiftY,sw,l.h);
        }
      }else{
        ctx.drawImage(l.image,-l.w*.5,-l.h*.5,l.w,l.h);
      }
      ctx.restore();
    }
  }

  function drawTracers(t,progress,opacity=1){
    if(opacity<=.002)return;
    for(const p of scene.tracers){
      const lag=(.018+.055*((p.phase/TAU)))*(1-progress);
      const center=cloudCenter(p.side,clamp(progress-lag,0,1));
      const turbulence=Math.sin(t*2.1+p.phase+p.cloudX*.025);
      const float=Math.cos(t*1.45+p.phase*.62+p.cloudY*.04);
      const perspective=1+p.depth*.22;
      const x=center.x+p.cloudX*(.95+.05*turbulence)+
        p.side*(7+9*Math.abs(p.depth))*Math.sin(t*.9+p.phase);
      const y=center.y+p.cloudY*.96+float*(4.2+3*Math.abs(p.depth));
      const brightness=opacity*(.22+.34*(.5+.5*turbulence));

      if(p.phase<TAU*.58){
        drawStone(ctx,p.sourceSkin,x+p.side*(4.0+5.0*Math.abs(p.depth)),
          y-float*1.1,p.cloudSize*.34*perspective,brightness*.29);
      }
      drawStone(ctx,p.sourceSkin,x,y,p.cloudSize*.75*perspective,brightness);
    }
    ctx.globalAlpha=1;
  }

  function drawApproach(t){
    const p=clamp(t/meetAt,0,1);
    for(const side of [-1,1]){
      const center=cloudCenter(side,p);
      groundShadow(center.x,scene.shadowY,.22+.10*p,.78);
      drawCloudLayers(side,t,center,p,0,1);
    }
    drawTracers(t,p,1);

    if(p>.75)drawLight(scene.lights.flash,scene.paperX,scene.impactY,
      .045*smooth((p-.75)/.25),.56);
  }

  function drawImpactLight(u){

    const impact=Math.exp(-Math.pow((u-.055)/.070,2));
    const afterglow=Math.exp(-Math.pow((u-.18)/.15,2));
    const orbitGlow=smooth((u-.10)/.29)*(1-smooth((u-.70)/.24));
    drawLight(scene.lights.flash,scene.paperX,scene.impactY,
      .72*impact+.11*afterglow,.72+impact*.48);
    drawLight(scene.lights.cool,scene.paperX,scene.impactY,
      .11*orbitGlow,1.08);
    drawLight(scene.lights.warm,scene.paperX+scene.paperW*.12,
      scene.impactY-scene.paperH*.13,.23*impact+.06*orbitGlow,.73+impact*.4);
  }

  function drawBurstDust(u){
    if(u<.035||u>.69)return;
    const {paperX:x,paperW:w,impactY:y}=scene;
    for(const d of scene.dust){
      const age=(u-d.launch)/(.54-d.launch*.14);
      if(age<=0||age>=1)continue;
      const travel=(1-Math.exp(-3.7*age))/.975;
      const z=clamp(d.depth+.20*Math.cos(d.angle*1.7),-1,1);
      const perspective=1/(1-z*.28);
      const distance=w*d.radius*(.075+1.07*travel)*perspective;
      const vx=Math.cos(d.angle+Math.sin(d.phase)*.11);
      const vy=Math.sin(d.angle);
      const px=x+vx*distance+
        Math.sin(d.phase+age*5.2)*w*.014*(1-age);

      const py=y+vy*distance*.49-
        Math.max(0,-vy)*w*.22*Math.sin(Math.PI*age)+
        w*.34*age*age;
      const size=d.size*perspective*(1-.43*age);
      const fade=smooth(age/.11)*(1-smooth((age-.52)/.47));
      drawStone(ctx,d.skin,px,py,size,(.42+z*.17)*fade);
    }
    ctx.globalAlpha=1;
  }

  function paperReveal(u){
    return {
      paper:smooth((u-.69)/.27),
      edge:smooth((u-.72)/.25),
      ink:smooth((u-.77)/.21),
      title:smooth((u-.80)/.18)
    };
  }

  function drawAssemblingPaper(u,t,alpha){
    ensurePaper();
    const b=scene.paper;
    const unfold=1-smooth((u-.64)/.33);
    ctx.save();
    ctx.translate(scene.paperX,scene.paperY+Math.sin(t*.48)*1.7);
    ctx.transform(1-.08*unfold,-.028*unfold,.075*unfold,
      1-.10*unfold,0,0);
    for(const category of ['paper','edge','title','ink']){
      if(alpha[category]<=.001)continue;
      ctx.globalAlpha=alpha[category];
      ctx.drawImage(b.layers[category],-b.w*.5,-b.h*.5,b.w,b.h);
    }
    ctx.restore();
  }

  function drawTransition(t){
    const u=clamp((t-meetAt)/(formAt-meetAt),0,1);
    const crush=smooth(u/.17);
    const rebound=Math.sin(Math.PI*smooth((u-.055)/.32));
    const handoff=smooth((u-.018)/.34);
    const massAlpha=1-handoff;
    groundShadow(scene.paperX,scene.shadowY,.38+.47*smooth(u),1);

    for(const side of [-1,1]){
      const center={
        x:lerp(side===-1?scene.meetLeft:scene.meetRight,
          scene.paperX+side*scene.paperW*.075,crush),
        y:scene.impactY+Math.sin(u*10+side)*scene.paperH*.021*rebound
      };
      const release=smooth((u-.023)/.29);
      drawCloudLayers(side,t,center,1,crush,massAlpha,release);
    }
    drawTracers(t,1,massAlpha*.50);
    drawImpactLight(u);
    drawBurstDust(u);

    const entering=smooth((u-.010)/.35);
    const turning=smooth((u-.10)/.78);
    const layers=paperReveal(u);
    const bins=scene.flightBins;
    for(const bin of bins)bin.length=0;
    const angleAtFrame=TAU*2.15*turning;
    const thetaRadial=t*.90;
    const thetaTurb=t*2.9;
    const sinRadial=Math.sin(thetaRadial),cosRadial=Math.cos(thetaRadial);
    const sinTurb=Math.sin(thetaTurb),cosTurb=Math.cos(thetaTurb);

    for(const r of scene.flightPool){
      const p=r.source;

      const detail=quality.density>=.999?1:
        clamp(1+(quality.density-p.detailRank)*16,0,1);
      if(detail<=.002)continue;

      const emerged=smooth((u-.017-p.delay*.018)/.33);
      if(emerged*(1-layers[p.category])*detail<=.002)continue;
      const theta=p.thetaBase+angleAtFrame*p.turnDepth;
      const sine=Math.sin(theta),cosine=Math.cos(theta);
      const depth=clamp(sine*.78+p.depth*.3,-1,1);
      const perspective=1/(1-.38*depth);
      const gather=smooth((u-.61-p.delay*.035)/.31);
      const radius=p.radiusBase*(1+.034*(sinRadial*p.cosPhase+cosRadial*p.sinPhase))*(1-.19*gather);
      const orbitX=scene.paperX+cosine*radius*perspective;
      const orbitY=scene.impactY+(sine*p.depthCos+cosine*p.depthSin)*radius*.32*perspective+
        p.depth*scene.paperH*.15;
      const settle=smooth((u-.61-p.delay*.065)/.30);
      const turbulence=(1-settle)*(sinTurb*p.cosPhase+cosTurb*p.sinPhase)*1.5;
      const approach=lerp(p.beginX,p.compressedX,crush);
      const approachY=lerp(p.beginY,p.compressedY,crush);
      r.x=lerp(lerp(approach,orbitX,entering),scene.paperX+p.tx,settle)+turbulence;
      r.y=lerp(lerp(approachY,orbitY,entering),scene.paperY+p.ty,settle)+turbulence*.5;
      r.size=lerp(p.cloudSize*(.71+.59*perspective),p.paperSize,settle);
      r.opacity=p.alpha*(.77+.22*depth)*emerged*(1-layers[p.category])*detail;
      if(r.opacity<=.002)continue;
      r.sine=sine;r.cosine=cosine;
      r.skin=p.sourceSkin;r.targetSkin=p.targetSkin;
      r.mix=smooth((settle-.20)/.55);
      r.tail=p.phase<.72;
      r.trailing=1-settle;
      const band=Math.max(0,Math.min(23,Math.floor((depth+1)*12)));
      bins[band].push(r);
    }

    for(const bin of bins){
      for(const p of bin){
        if(p.tail&&u>.13&&u<.78){
          drawStone(ctx,p.skin,p.x+p.sine*p.size*2.3,
            p.y-p.cosine*p.size*1.2,
            p.size*.45,p.opacity*.13*p.trailing);
        }
        if(p.mix<.995)drawStone(ctx,p.skin,p.x,p.y,p.size,p.opacity*(1-p.mix));
        if(p.mix>.005)drawStone(ctx,p.targetSkin,p.x,p.y,p.size,p.opacity*p.mix);
      }
    }
    if(u>.69)drawAssemblingPaper(u,t,layers);
    ctx.globalAlpha=1;
  }

  function drawTitleGlints(t,opacity){
    const age=t-formAt;
    if(age<0)return;
    const phase=((age*.118)%1);
    for(let i=0;i<3;i++){
      const x=scene.paperX+scene.paperW*(.34-phase*.70)+i*2.6;
      const y=scene.paperY-scene.paperH*.324+
        Math.sin(age*.48)*1.6+Math.sin(i*2.8)*2.0;
      ctx.fillStyle=`rgba(255,188,123,${(.14-i*.038)*opacity})`;
      ctx.beginPath();ctx.arc(x,y,scene.mobile?1.1:1.5-i*.22,0,TAU);ctx.fill();
    }
  }
  function drawPaper(t,opacity=1){
    if(opacity<=.002)return;
    ensurePaper();
    const b=scene.paper;

    const wave=Math.sin(t*.48)*1.7;
    groundShadow(scene.paperX,scene.shadowY,.86*opacity,1);
    ctx.save();ctx.globalAlpha=opacity;
    ctx.translate(scene.paperX,scene.paperY+wave);
    const lean=Math.sin(t*.26)*.004*smooth((t-formAt)/.8);
    ctx.transform(1,lean,-lean*.48,1,0,0);
    ctx.drawImage(b.image,-b.w*.5,-b.h*.5,b.w,b.h);
    ctx.restore();
    drawTitleGlints(t,opacity);
  }

  function drawFracturedPaper(t,opacity,release){
    if(opacity<=.002)return;
    if(release<=.002){drawPaper(t,opacity);return;}
    ensurePaper();
    const b=scene.paper;
    const wave=Math.sin(t*.48)*1.7;
    const bloom=smooth(release);
    ctx.save();
    ctx.translate(scene.paperX,scene.paperY+wave);
    ctx.globalAlpha=opacity;
    const distance=scene.paperW*(scene.mobile?.34:.40)*bloom;
    for(const piece of scene.paperFragments){
      const progress=smooth((release-piece.delay)/(.86-piece.delay));
      const spread=progress*distance;
      const jitter=progress*scene.paperW*.027*
        Math.sin(t*1.35+piece.midY*.04+piece.midX*.026);
      const x=piece.midX+piece.vx*spread-piece.swirl*progress*scene.paperW*.12;
      const y=piece.midY+piece.vy*spread+piece.swirl*progress*scene.paperH*.07+jitter;
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(piece.spin*progress);
      ctx.drawImage(b.image,piece.x,piece.y,piece.w,piece.h,
        -piece.w*.5,-piece.h*.5,piece.w,piece.h);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawDisperse(t){
    const u=clamp((t-holdUntil)/(exitUntil-holdUntil),0,1);

    const release=smooth((u-.045)/.51);
    const travel=smooth((u-.065)/.88);
    const tail=1-smooth((u-.76)/.23);
    drawFracturedPaper(t,1-release,release);
    groundShadow(scene.paperX,scene.shadowY,.50*(1-travel)*(1-release),1);
    for(const p of scene.moving){
      const detail=quality.density>=.999?1:
        clamp(1+(quality.density-p.detailRank)*16,0,1);
      if(detail<=.002)continue;
      const destination=(p.side===-1?-width*.46:width*1.46)+p.cloudX;
      const swirl=Math.sin(Math.PI*travel)*Math.sin(p.phase+t*.73);
      const x=lerp(scene.paperX+p.tx,destination,travel)+
        swirl*(scene.mobile?18:49);
      const y=lerp(scene.paperY+p.ty,scene.impactY+p.cloudY,travel)-
        Math.sin(Math.PI*travel)*height*.058+
        scene.paperH*.12*travel*travel;
      const mix=smooth((travel-.18)/.62);
      const opacity=p.alpha*release*tail*.95*detail;
      if(opacity<=.002)continue;
      if(mix<.995)drawStone(ctx,p.targetSkin,x,y,
        lerp(p.paperSize,p.cloudSize,travel),opacity*(1-mix));
      if(mix>.005)drawStone(ctx,p.sourceSkin,x,y,
        lerp(p.paperSize,p.cloudSize,travel),opacity*mix);
    }
    ctx.globalAlpha=1;
  }

  function paint(timestamp){
    if(!scene)return;
    ctx.clearRect(0,0,width,height);
    const stationary=reducedMotion.matches;
    const t=stationary?formAt+1:
      ((timestamp-startTime)*.001%cycle+cycle)%cycle;
    look.x=lerp(look.x,look.targetX,.065);
    look.y=lerp(look.y,look.targetY,.065);
    ctx.save();
    if(!stationary)ctx.translate(look.x*(scene.mobile?0:13),look.y*(scene.mobile?0:9));
    drawAtmosphere(t);
    drawAmbient(t);
    if(stationary)drawPaper(formAt+1);
    else if(t<meetAt)drawApproach(t);
    else if(t<formAt)drawTransition(t);
    else if(t<holdUntil)drawPaper(t);
    else if(t<exitUntil)drawDisperse(t);
    ctx.restore();
  }

  let averagePaintMs=0;
  let fpsTarget=lowPower?30:60;
  function tick(timestamp){
    frame=0;
    if(!active)return;
    const t=(((timestamp-startTime)*.001)%cycle+cycle)%cycle;
    const isOrbit=t>=meetAt&&t<formAt;
    const isPaperHold=t>=formAt&&t<holdUntil;

    const desiredFps=isPaperHold?Math.min(fpsTarget,30):fpsTarget;
    if(!document.hidden&&timestamp-lastPaint>=1000/desiredFps-1){
      lastPaint=timestamp;
      const before=performance.now();
      paint(timestamp);
      const cost=performance.now()-before;
      if(isOrbit){
        averagePaintMs=averagePaintMs?averagePaintMs*.88+cost*.12:cost;

        const strained=cost>22;
        quality.slowSamples=clamp(quality.slowSamples+(strained?1:-.7),0,18);
        if(quality.slowSamples>=14 && timestamp-quality.lastChange>2000){
          fpsTarget=30;
          quality.targetDensity=averagePaintMs>26?.90:1;
          quality.lastChange=timestamp;
          quality.slowSamples=0;
        }
        if(fpsTarget<60 && !lowPower && averagePaintMs<12 &&
            timestamp-quality.lastChange>2300){
          fpsTarget=60;
          quality.targetDensity=1;
          quality.lastChange=timestamp;
        }
      }

      quality.density=lerp(quality.density,quality.targetDensity,.065);
    }
    frame=requestAnimationFrame(tick);
  }
  function start(){
    if(!startTime)startTime=performance.now();
    if(reducedMotion.matches)paint(performance.now());
    else if(!frame)frame=requestAnimationFrame(tick);
  }

  function resize(){
    if(resizeFrame)clearTimeout(resizeFrame);
    resizeFrame=setTimeout(()=>{
      resizeFrame=0;setup();
      if(reducedMotion.matches)paint(performance.now());
    },mobileScreen.matches?150:90);
  }
  if(finePointer.matches){
    hero.addEventListener('pointermove',event=>{
      const rect=hero.getBoundingClientRect();
      look.targetX=clamp((event.clientX-rect.left)/rect.width-.5,-.5,.5);
      look.targetY=clamp((event.clientY-rect.top)/rect.height-.5,-.5,.5);
    },{passive:true});
    hero.addEventListener('pointerleave',()=>{look.targetX=0;look.targetY=0;});
  }
  window.addEventListener('resize',resize,{passive:true});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){
      pausedAt=performance.now();
      if(frame)cancelAnimationFrame(frame);
      frame=0;
    }else if(active){
      if(pausedAt&&startTime)startTime+=performance.now()-pausedAt;
      pausedAt=0;start();
    }
  });
  const onMotionChange=()=>{
    if(frame)cancelAnimationFrame(frame);
    frame=0;
    if(active)start();
  };
  if(reducedMotion.addEventListener)reducedMotion.addEventListener('change',onMotionChange);
  else if(reducedMotion.addListener)reducedMotion.addListener(onMotionChange);
  setup();
  if('IntersectionObserver' in window){
    const observer=new IntersectionObserver(([entry])=>{
      active=entry.isIntersecting;
      if(active)start();
      else if(frame){cancelAnimationFrame(frame);frame=0;}
    },{threshold:0});
    observer.observe(hero);
  }else{active=true;start();}
})();