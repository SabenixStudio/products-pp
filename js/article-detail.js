 /* Reading progress */
    (() => {
      const bar = document.querySelector('.reading-progress');
      const fill = document.getElementById('readingProgressFill');
      const article = document.getElementById('articleContent');
      if (!bar || !fill || !article) return;
      let queued = false;
      const clamp = value => Math.max(0, Math.min(100, value));
      const update = () => {
        queued = false;
        const articleTop = article.getBoundingClientRect().top + window.scrollY;
        const articleHeight = article.offsetHeight;
        const travel = Math.max(1, articleHeight - window.innerHeight);
        const progress = clamp(((window.scrollY - articleTop) / travel) * 100);
        fill.style.width = progress.toFixed(2) + '%';
        bar.setAttribute('aria-valuenow', String(Math.round(progress)));
      };
      const schedule = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
      window.addEventListener('scroll', schedule, {passive:true});
      window.addEventListener('resize', schedule, {passive:true});
      window.addEventListener('load', schedule, {once:true});
      if ('ResizeObserver' in window) new ResizeObserver(schedule).observe(article);
      update();
    })();
    
    /* Image viewer */
    (() => {
      const article = document.getElementById('articleContent');
      const dialog = document.getElementById('imageViewer');
      const stage = document.getElementById('viewerStage');
      const viewerImage = document.getElementById('viewerImage');
      const zoomValue = document.getElementById('viewerZoomValue');
      if (!article || !dialog || !stage || !viewerImage || !zoomValue) return;
    
      const zoomInButton = dialog.querySelector('[data-zoom-in]');
      const zoomOutButton = dialog.querySelector('[data-zoom-out]');
      const resetButton = dialog.querySelector('[data-zoom-reset]');
      const closeButton = dialog.querySelector('[data-viewer-close]');
      const clamp = (value,min,max) => Math.max(min,Math.min(max,value));
      let zoom = 1, offsetX = 0, offsetY = 0;
      let drag = null;
      const pointers = new Map();
      let pinchStartDistance = 0, pinchStartZoom = 1, pinchStartCenter = null;
    
      function clampPan() {
        const maxX = Math.max(0, (viewerImage.clientWidth * zoom - stage.clientWidth) / 2);
        const maxY = Math.max(0, (viewerImage.clientHeight * zoom - stage.clientHeight) / 2);
        offsetX = clamp(offsetX, -maxX, maxX);
        offsetY = clamp(offsetY, -maxY, maxY);
      }
      function render() {
        clampPan();
        viewerImage.style.transform = `translate3d(${offsetX}px,${offsetY}px,0) scale(${zoom})`;
        zoomValue.textContent = `${Math.round(zoom * 100)}%`;
      }
      function reset() { zoom = 1; offsetX = 0; offsetY = 0; render(); }
      function setZoom(next, clientX, clientY) {
        const previous = zoom;
        const nextZoom = clamp(next,.75,5);
        if (clientX != null && clientY != null) {
          const rect = stage.getBoundingClientRect();
          const anchorX = clientX - rect.left - rect.width / 2;
          const anchorY = clientY - rect.top - rect.height / 2;
          offsetX = anchorX - (anchorX - offsetX) * (nextZoom / previous);
          offsetY = anchorY - (anchorY - offsetY) * (nextZoom / previous);
        }
        zoom = nextZoom;
        render();
      }
      function openImage(image) {
        viewerImage.src = image.currentSrc || image.src;
        viewerImage.alt = image.alt || 'تصویر مقاله';
        reset();
        if (!dialog.open) dialog.showModal();
        closeButton?.focus({preventScroll:true});
      }
      function closeViewer() { if (dialog.open) dialog.close(); }
    
      article.querySelectorAll('img').forEach(image => {
        if (!image.hasAttribute('tabindex')) image.tabIndex = 0;
        if (!image.hasAttribute('role')) image.setAttribute('role', 'button');
        if (!image.hasAttribute('aria-label')) image.setAttribute('aria-label', 'نمایش تمام‌صفحه تصویر');
      });
      article.addEventListener('click', event => {
        const image = event.target.closest('img');
        if (!image || !article.contains(image)) return;
        event.preventDefault();
        openImage(image);
      });
      article.addEventListener('keydown', event => {
        const image = event.target.closest('img');
        if (!image || !article.contains(image)) return;
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openImage(image); }
      });
    
      zoomInButton?.addEventListener('click', () => setZoom(zoom + .25));
      zoomOutButton?.addEventListener('click', () => setZoom(zoom - .25));
      resetButton?.addEventListener('click', reset);
      closeButton?.addEventListener('click', closeViewer);
      dialog.addEventListener('click', event => { if (event.target === dialog) closeViewer(); });
      dialog.addEventListener('close', () => {
        viewerImage.removeAttribute('src');viewerImage.alt='';reset();
        pointers.clear();drag=null;stage.classList.remove('is-dragging');
      });
      stage.addEventListener('wheel', event => {
        event.preventDefault();
        setZoom(zoom * (event.deltaY < 0 ? 1.14 : .88),event.clientX,event.clientY);
      }, {passive:false});
      stage.addEventListener('dblclick', event => {
        if (zoom > 1.05) reset(); else setZoom(2,event.clientX,event.clientY);
      });
    
      stage.addEventListener('pointerdown', event => {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        stage.setPointerCapture(event.pointerId);
        pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
        if (pointers.size === 1) {
          drag = {x:event.clientX,y:event.clientY,offsetX,offsetY};
          if (zoom > 1) stage.classList.add('is-dragging');
        } else if (pointers.size === 2) {
          const points = [...pointers.values()];
          pinchStartDistance = Math.hypot(points[0].x-points[1].x,points[0].y-points[1].y);
          pinchStartZoom = zoom;
          pinchStartCenter = {x:(points[0].x+points[1].x)/2,y:(points[0].y+points[1].y)/2};
          drag = null;
        }
      });
      stage.addEventListener('pointermove', event => {
        if (!pointers.has(event.pointerId)) return;
        pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
        if (pointers.size >= 2 && pinchStartDistance > 0) {
          const points = [...pointers.values()].slice(0,2);
          const distance = Math.hypot(points[0].x-points[1].x,points[0].y-points[1].y);
          const center = {x:(points[0].x+points[1].x)/2,y:(points[0].y+points[1].y)/2};
          const previousZoom = zoom;
          setZoom(pinchStartZoom * distance / pinchStartDistance,center.x,center.y);
          if (previousZoom === zoom && pinchStartCenter) {
            offsetX += center.x - pinchStartCenter.x;offsetY += center.y - pinchStartCenter.y;render();
          }
          pinchStartCenter = center;
        } else if (pointers.size === 1 && drag && zoom > 1) {
          offsetX = drag.offsetX + event.clientX - drag.x;
          offsetY = drag.offsetY + event.clientY - drag.y;
          render();
        }
      });
      function endPointer(event) {
        pointers.delete(event.pointerId);
        if (pointers.size < 2) { pinchStartDistance = 0;pinchStartCenter = null; }
        if (pointers.size === 1) {
          const point = [...pointers.values()][0];drag = {x:point.x,y:point.y,offsetX,offsetY};
        } else if (!pointers.size) { drag=null;stage.classList.remove('is-dragging'); }
      }
      stage.addEventListener('pointerup',endPointer);
      stage.addEventListener('pointercancel',endPointer);
    })();