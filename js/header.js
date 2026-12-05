(() => {
 'use strict';
 const header = document.querySelector('[data-pp-header]');
 const mobileNav = document.querySelector('[data-pp-mobile-nav]');
 if (!header || !mobileNav || header.dataset.pphInitialized === 'true') return;
 header.dataset.pphInitialized = 'true';

 // Match relative HTML filenames; works for a local folder and GitHub Pages subpaths.
 const file = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
 const routes = {'index.html':'home','products.html':'products','articles.html':'articles','article-detail.html':'articles','about.html':'about'};
 const current = header.dataset.currentPage !== 'auto' ? header.dataset.currentPage : (routes[file] || '');
 [...header.querySelectorAll('[data-pph-page]'),...mobileNav.querySelectorAll('[data-pph-page]')].forEach(link => {
   if (link.dataset.pphPage === current) link.setAttribute('aria-current','page');
   else link.removeAttribute('aria-current');
 });

 const panel = header.querySelector('#pph-search-panel');
 const trigger = header.querySelector('.pph-search-trigger');
 const form = header.querySelector('.pph-search-form');
 const input = header.querySelector('.pph-search-input');
 const items = [...header.querySelectorAll('.pph-search-item')];
 const groups = [...header.querySelectorAll('.pph-search-group')];
 const empty = header.querySelector('.pph-search-empty');
 if (!panel || !trigger || !form || !input || !empty) return;

 // Search is entirely client-side over the real, prelinked pages in this file.
 const normalize = value => String(value || '').toLocaleLowerCase('fa').normalize('NFKC')
   .replace(/[يى]/g,'ی').replace(/ك/g,'ک')
   .replace(/[ً-ٟـ‌‍]/g,' ')
   .replace(/[^\p{L}\p{N}]+/gu,' ').trim().replace(/\s+/g,' ');
 const searchable = items.map(node => ({node, text:normalize(node.textContent+' '+(node.dataset.search || ''))}));
 const resultCount = header.querySelector('.pph-search-count');
 function filter() {
  const terms = normalize(input.value).split(' ').filter(Boolean);
  const perGroup = new Map();
  let count = 0;
  searchable.forEach(({node,text}) => {
    const group = node.closest('.pph-search-group');
    const used = perGroup.get(group) || 0;
    const match = terms.every(term => text.includes(term));
    const show = match && (terms.length > 0 || used < 2);
    node.hidden = !show;
    if (show) {count++;perGroup.set(group, used+1);}
  });
  groups.forEach(section => {section.hidden = !section.querySelector('.pph-search-item:not([hidden])');});
  empty.hidden = count > 0 || terms.length === 0;
  if (resultCount) resultCount.textContent = terms.length > 0 ? `${count.toLocaleString('fa-IR')} نتیجه` : 'مقالات و محصولات';
  return count;
 }
 input.addEventListener('input', filter);
 form.addEventListener('submit',event => {
   event.preventDefault();
   if (!normalize(input.value)) {input.focus();return;}
   filter();
   const first = items.find(item => !item.hidden);
   if (first) window.location.assign(first.getAttribute('href'));
   else input.focus();
 });
 panel.addEventListener('keydown',event => {
   if (event.key === 'Escape') {
     event.preventDefault();event.stopPropagation();
     if (typeof panel.hidePopover === 'function') panel.hidePopover();
     trigger.focus({preventScroll:true});
   }
 });
 panel.addEventListener('toggle',() => {
   const isOpen = panel.matches(':popover-open');
   trigger.setAttribute('aria-expanded', String(isOpen));
   trigger.setAttribute('aria-label', isOpen ? 'بستن جستجو' : 'باز کردن جستجو');
   if (isOpen) {header.classList.remove('pph-is-hidden');input.focus({preventScroll:true});}
   else {input.value='';filter();}
 });
 filter();

 // Smart scroll header
 if (header.dataset.smartHide === 'true') {
  let previousY = Math.max(0, window.scrollY);
  let direction = 0, distance = 0, scheduled = 0;
  const show = () => header.classList.remove('pph-is-hidden');
  const check = () => {
   scheduled = 0;
   const y = Math.max(0, window.scrollY);
   const delta = y - previousY;
   previousY = y;
   const keyboardFocus = header.contains(document.activeElement) &&
     document.activeElement.matches(':focus-visible');
   if (y <= 120 || panel.matches(':popover-open') || keyboardFocus) {
    direction = 0;
    distance = 0;
    show();
    return;
   }
   if (Math.abs(delta) < 1) return;
   const nextDirection = delta > 0 ? 1 : -1;
   if (nextDirection !== direction) {
    direction = nextDirection;
    distance = 0;
   }
   distance += Math.abs(delta);
   if (nextDirection > 0 && distance >= 20) {
    header.classList.add('pph-is-hidden');
    distance = 0;
   } else if (nextDirection < 0 && distance >= 12) {
    show();
    distance = 0;
   }
  };
  window.addEventListener('scroll', () => {
   if (!scheduled) scheduled = requestAnimationFrame(check);
  }, {passive:true});
  window.addEventListener('pageshow', () => {
   previousY = Math.max(0, window.scrollY);
   if (previousY <= 120) show();
  });
  header.addEventListener('focusin', event => {
   if (event.target.matches(':focus-visible')) show();
  });
 }
})();