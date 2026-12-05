(() => {
  'use strict';
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Material panels
  const panels = [...document.querySelectorAll('.industry-panel')];
  if (panels.length) {
    const compact = matchMedia('(max-width: 900px)');
    const hover = matchMedia('(hover: hover) and (pointer: fine)');
    const sync = (panel, expanded) => {
      panel.setAttribute('aria-expanded', String(expanded));
      panel.querySelector('.industry-reveal')?.setAttribute('aria-hidden', String(!expanded));
    };
    const close = () => panels.forEach(panel => {
      panel.classList.remove('is-open');
      sync(panel, false);
    });
    const toggle = selected => {
      const expand = !selected.classList.contains('is-open');
      close();
      if (expand) {
        selected.classList.add('is-open');
        sync(selected, true);
      }
    };
    for (const panel of panels) {
      panel.addEventListener('click', () => {
        if (compact.matches || !hover.matches) toggle(panel);
      });
      panel.addEventListener('keydown', event => {
        if (!['Enter', ' '].includes(event.key)) return;
        event.preventDefault();
        if (compact.matches || !hover.matches) toggle(panel);
        else sync(panel, true);
      });
      panel.addEventListener('pointerenter', () => {
        if (!compact.matches && hover.matches) {
          close();
          sync(panel, true);
        }
      });
      panel.addEventListener('pointerleave', () => {
        if (!compact.matches && hover.matches) sync(panel, panel.matches(':focus-visible'));
      });
      panel.addEventListener('focusin', () => {
        if (!compact.matches && panel.matches(':focus-visible')) sync(panel, true);
      });
      panel.addEventListener('focusout', () => {
        if (!compact.matches && !panel.matches(':hover')) sync(panel, false);
      });
    }
    compact.addEventListener('change', close);
  }

  // Hero carousel
  const hero = document.querySelector('.toon-hero');
  const heroBlock = document.getElementById('toonHeroBlock');
  const slides = [...document.querySelectorAll('.toon-item')];
  const chips = [...document.querySelectorAll('.toon-family-chip')];
  const current = document.getElementById('toonSlideCurrent');
  const total = document.getElementById('toonSlideTotal');
  const progress = document.getElementById('toonSlideProgress');
  const number = new Intl.NumberFormat('fa-IR', { minimumIntegerDigits: 2, useGrouping: false });
  let active = 0;

  // Reuse embedded images
  document.querySelectorAll('.industry-cover-image[data-hero-image]').forEach(image => {
    const source = slides[Number(image.dataset.heroImage)]?.querySelector('.toon-visual img');
    if (source) image.src = source.getAttribute('src');
  });

  const render = () => {
    if (!hero || !slides.length) return;
    const selected = slides[active];
    for (const [cssVar, data] of Object.entries({
      '--toon-hero-bg': 'bg',
      '--toon-hero-glow-1': 'glow1',
      '--toon-hero-glow-2': 'glow2',
      '--toon-ui': 'ui',
      '--toon-accent': 'accent',
      '--toon-accent-ink': 'accentInk'
    })) heroBlock.style.setProperty(cssVar, selected.dataset[data]);
    if (current) current.textContent = number.format(active + 1);
    if (total) total.textContent = number.format(slides.length);
    if (progress) progress.style.width = `${(active + 1) * 100 / slides.length}%`;
    chips.forEach((chip, index) => {
      const selectedChip = index === active;
      chip.classList.toggle('is-current', selectedChip);
      chip.setAttribute('aria-pressed', String(selectedChip));
    });
    const slots = ['front', 'previous', 'next', 'back'];
    slides.forEach((slide, index) => {
      const slot = (index - active + slides.length) % slides.length;
      const selectedSlide = index === active;
      slide.dataset.slot = slots[slot] || 'back';
      slide.classList.toggle('is-active', selectedSlide);
      slide.setAttribute('aria-hidden', String(!selectedSlide));
    });
  };
  const navigate = step => {
    active = (active + step + slides.length) % slides.length;
    render();
  };
  document.getElementById('toonPrev')?.addEventListener('click', () => navigate(-1));
  document.getElementById('toonNext')?.addEventListener('click', () => navigate(1));
  chips.forEach(chip => chip.addEventListener('click', () => {
    const index = Number(chip.dataset.toonIndex);
    if (Number.isInteger(index) && index >= 0 && index < slides.length) {
      active = index;
      render();
    }
  }));
  if (slides.length) render();

  // Scrollable rails
  const initRail = rail => {
    if (!rail) return;
    let drag = null;
    rail.addEventListener('pointerdown', event => {
      if (innerWidth <= 900 || event.pointerType !== 'mouse' || event.button !== 0 || event.target.closest('a,button')) return;
      drag = { x: event.clientX, scroll: rail.scrollLeft };
      rail.setPointerCapture?.(event.pointerId);
    });
    rail.addEventListener('pointermove', event => {
      if (drag) rail.scrollLeft = drag.scroll - (event.clientX - drag.x);
    });
    const stop = event => {
      drag = null;
      if (rail.hasPointerCapture?.(event.pointerId)) rail.releasePointerCapture(event.pointerId);
    };
    rail.addEventListener('pointerup', stop);
    rail.addEventListener('pointercancel', stop);
    rail.addEventListener('wheel', event => {
      if (innerWidth <= 900 || !event.shiftKey || Math.abs(event.deltaY) < 1) return;
      event.preventDefault();
      rail.scrollLeft -= event.deltaY;
    }, { passive: false });
  };
  const materialRail = document.querySelector('.track-wrap');
  if (materialRail) {
    requestAnimationFrame(() => { materialRail.scrollLeft = materialRail.scrollWidth - materialRail.clientWidth; });
    initRail(materialRail);
  }
  initRail(document.getElementById('journalRail'));

  // Pointer glow
  const spotlight = document.querySelector('.spotlight');
  if (spotlight && !reducedMotion) {
    let frame = 0;
    let point = { x: 0, y: 0 };
    addEventListener('pointermove', event => {
      if (event.pointerType === 'touch' || innerWidth <= 580) return;
      point = { x: event.clientX, y: event.clientY };
      if (frame) return;
      frame = requestAnimationFrame(() => {
        spotlight.style.transform = `translate3d(${point.x}px,${point.y}px,0) translate(-50%,-50%)`;
        frame = 0;
      });
    }, { passive: true });
  }

  // Scroll reveals
  if (!reducedMotion && 'IntersectionObserver' in window) {
    const targets = document.querySelectorAll('.scroll-reveal');
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-revealed');
        observer.unobserve(entry.target);
      });
    }, { rootMargin: innerWidth <= 900 ? '0px 0px -6% 0px' : '0px 0px -10% 0px', threshold: .08 });
    requestAnimationFrame(() => {
      document.documentElement.classList.add('reveal-ready');
      targets.forEach(target => observer.observe(target));
    });
    const ambientObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => entry.target.classList.toggle('is-motion-offscreen', !entry.isIntersecting));
    }, { rootMargin: '120px 0px' });
    document.querySelectorAll('.markets,.security,.journal,.pricing,.faq-final,#company')
      .forEach(scene => ambientObserver.observe(scene));
  }

  // FAQ categories; answers use native details.
  const tabs = [...document.querySelectorAll('.faq-tab')];
  const groups = [...document.querySelectorAll('.faq-group')];
  const selectTab = selected => {
    tabs.forEach(tab => {
      const activeTab = tab === selected;
      tab.classList.toggle('active', activeTab);
      tab.setAttribute('aria-selected', String(activeTab));
      tab.tabIndex = activeTab ? 0 : -1;
    });
    groups.forEach(group => group.classList.toggle('active', group.dataset.faqGroup === selected.dataset.faqTarget));
  };
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectTab(tab));
    tab.addEventListener('keydown', event => {
      const direction = event.key === 'ArrowRight' ? -1 : event.key === 'ArrowLeft' ? 1 : 0;
      if (!direction && event.key !== 'Home' && event.key !== 'End') return;
      event.preventDefault();
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + direction + tabs.length) % tabs.length;
      selectTab(tabs[next]);
      tabs[next].focus();
    });
  });
})();