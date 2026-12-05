// Selection flow
(() => {
  const root = document.getElementById('materialSelectionFlow');
  if (!root) return;
  const stagesWrap = root.querySelector('.flow-stages');
  const rail = root.querySelector('.flow-track');
  const fill = root.querySelector('.flow-track-fill');
  const stages = [...root.querySelectorAll('.flow-stage')];
  const nodes = [...root.querySelectorAll('.flow-node')];
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = window.matchMedia('(max-width: 900px)');
  let raf = 0, start = null, current = -1, visible = false;
  const fullCycle = 16000;
  const fillingDuration = 14000;
  const resetAt = 15400;
  let progressLast = 0;
  const thresholds = Array(nodes.length).fill(0);

  function layoutTrack() {
    const parent = stagesWrap.getBoundingClientRect();
    const first = nodes[0].getBoundingClientRect();
    const last = nodes[nodes.length-1].getBoundingClientRect();
    const center = rect => ({x:rect.left+rect.width/2-parent.left,y:rect.top+rect.height/2-parent.top});
    const a=center(first), b=center(last);
    if (narrow.matches) {
      rail.style.left = `${a.x - 2.5}px`;
      rail.style.top = `${a.y}px`;
      rail.style.width = '5px';
      rail.style.height = `${Math.max(0,b.y-a.y)}px`;
    } else {
      rail.style.left = `${b.x}px`;
      rail.style.top = `${a.y-3}px`;
      rail.style.width = `${Math.max(0,a.x-b.x)}px`;
      rail.style.height = '6px';
    }

    const travel = narrow.matches ? Math.max(1,b.y-a.y) : Math.max(1,a.x-b.x);
    nodes.forEach((node,i)=>{
      const pt=center(node.getBoundingClientRect());
      thresholds[i]=Math.max(0,Math.min(1,narrow.matches?(pt.y-a.y)/travel:(a.x-pt.x)/travel));
    });
    fill.style.transform = `${narrow.matches?'scaleY':'scaleX'}(${progressLast})`;
    current = -1;
    show(progressLast);
  }

  function show(progress) {
    progressLast=progress;
    fill.style.transform = `${narrow.matches?'scaleY':'scaleX'}(${progress})`;
    let active=0;
    for (let i=1; i<thresholds.length; i++) if (progress+0.00001>=thresholds[i]) active=i;
    if(active===current)return;
    current=active;
    stages.forEach((stage,i)=>{
      stage.classList.toggle('is-reached',i<=active);
      stage.classList.toggle('is-done',i<active);
      stage.classList.toggle('is-current',i===active);
    });
  }

  function draw(time) {
    if (!visible || reduced.matches) { raf=0; return; }
    if (start===null) start=time;
    const position=(time-start)%fullCycle;
    const progress=position<fillingDuration ? position/fillingDuration : position<resetAt ? 1 : 0;
    show(progress);
    raf=requestAnimationFrame(draw);
  }

  function updateVisibility(onScreen) {
    visible=onScreen;
    if (reduced.matches) { cancelAnimationFrame(raf);raf=0;show(1);return; }
    if (visible && !raf) {start=null;raf=requestAnimationFrame(draw);}
    if (!visible && raf) {cancelAnimationFrame(raf);raf=0;}
  }

  requestAnimationFrame(layoutTrack);
  if (document.fonts?.ready) document.fonts.ready.then(layoutTrack);
  window.addEventListener('resize', layoutTrack, {passive:true});
  if ('ResizeObserver' in window) new ResizeObserver(layoutTrack).observe(stagesWrap);
  const observer = new IntersectionObserver(entries=>updateVisibility(entries[0].isIntersecting),{threshold:0.12});
  observer.observe(root);
  reduced.addEventListener?.('change',()=>updateVisibility(visible));
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){if(raf)cancelAnimationFrame(raf);raf=0;}
    else if(visible)updateVisibility(true);
  });
})();

// Document zoom
// Gallery navigation
(() => {
  const trigger = document.getElementById('documentPreview');
  const modal = document.getElementById('documentModal');
  const viewport = document.getElementById('documentModalViewport');
  const img = document.getElementById('documentModalImage');
  const zoomIn = document.getElementById('documentZoomIn');
  const zoomOut = document.getElementById('documentZoomOut');
  const close = document.getElementById('documentClose');
  const readout = document.getElementById('documentZoomPercent');
  if (!trigger || !modal) return;
  let zoom = 1, baseWidth = 500;
  const clamp = n => Math.max(1, Math.min(3.5, n));
  function setZoom(value) {
    zoom = Math.round(clamp(value)*100)/100;
    img.style.width = Math.round(baseWidth*zoom)+'px';
    readout.textContent = Math.round(zoom*100)+'%';
    zoomOut.disabled = zoom <= 1;
    zoomIn.disabled = zoom >= 3.5;
  }
  function fitImage() {
    const ratio = img.naturalWidth && img.naturalHeight ? img.naturalWidth/img.naturalHeight : 1672/941;
    baseWidth = Math.max(160,Math.min(viewport.clientWidth-36,(viewport.clientHeight-36)*ratio,img.naturalWidth || 1672));
    setZoom(zoom);
  }
  trigger.addEventListener('click', () => {
    zoom = 1;
    img.src = trigger.querySelector('img').currentSrc || trigger.querySelector('img').src;
    modal.showModal();
    requestAnimationFrame(fitImage);
  });
  zoomIn.addEventListener('click', () => setZoom(zoom+.25));
  zoomOut.addEventListener('click', () => setZoom(zoom-.25));
  close.addEventListener('click', () => modal.close());
  viewport.addEventListener('wheel', e => {
    if (!modal.open) return;
    e.preventDefault();
    setZoom(zoom + (e.deltaY < 0 ? .15 : -.15));
  }, {passive:false});
  viewport.addEventListener('dblclick', () => setZoom(zoom>1?1:2));
  modal.addEventListener('click',e => {if(e.target === modal) modal.close();});
  modal.addEventListener('close', () => trigger.focus({preventScroll:true}));
  window.addEventListener('resize', () => {if(modal.open) fitImage();},{passive:true});
})();

(() => {
  const track = document.getElementById('polymerGalleryTrack');
  if (!track) return;
  const card = track.querySelector('.gallery-item');
  if (!card) return;
  document.querySelectorAll('[data-gallery-target]').forEach(button => {
    button.addEventListener('click', () => {
      document.getElementById(button.dataset.galleryTarget)?.scrollIntoView({
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
        inline: 'start', block: 'nearest'
      });
    });
  });
  document.querySelectorAll('[data-gallery-shift]').forEach(button => {
    button.addEventListener('click', () => {
      const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
      const step = card.getBoundingClientRect().width + gap;
      track.scrollBy({left:(button.dataset.galleryShift === 'next' ? -step : step),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
    });
  });
})();