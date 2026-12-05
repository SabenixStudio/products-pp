/* Polymerplast footer — scoped behaviour, safe for repeated template includes.
   There are no global page classes, scroll handlers or logo rewrites. */
(() => {
  'use strict';

  function initFooter(footer) {
    if (footer.dataset.ppfInitialized === 'true') return;
    footer.dataset.ppfInitialized = 'true';

    // Material Symbols font is optional. Leave inline SVG fallbacks visible
    // if the font stylesheet is absent or cannot be downloaded.
    if (document.fonts && typeof document.fonts.load === 'function') {
      document.fonts.load('22px "Material Symbols Rounded"', 'location_on')
        .then((faces) => {
          if (faces.length > 0) footer.classList.add('ppf-icon-font-ready');
        })
        .catch(() => {});
    }

    const reducedMotion = window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion || !('IntersectionObserver' in window)) return;

    const elements = [...footer.querySelectorAll('.footer-grid > div')];
    if (!elements.length) return;

    elements.forEach((element, index) => {
      element.classList.add('ppf-reveal-item');
      element.style.setProperty('--ppf-reveal-delay', `${index * 55}ms`);
    });

    const compact = window.matchMedia && window.matchMedia('(max-width:900px)').matches;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('ppf-is-revealed');
        observer.unobserve(entry.target);
      }
    }, {
      rootMargin: compact ? '0px 0px -6% 0px' : '0px 0px -10% 0px',
      threshold: compact ? 0.08 : 0.12
    });

    footer.classList.add('ppf-reveal-ready');
    elements.forEach((element) => observer.observe(element));
  }

  function init() {
    document.querySelectorAll('.pp-footer').forEach(initFooter);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();