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

 // Optional smart header: enable with data-smart-hide="true" on the header.
 if (header.dataset.smartHide === 'true') {
  let lastY = window.scrollY, scheduled = false;
  const check = () => {
   const y = window.scrollY;
   const delta = y - lastY;
   if (y < 160 || delta < -5 || header.contains(document.activeElement) || panel.matches(':popover-open')) header.classList.remove('pph-is-hidden');
   else if (delta > 7) header.classList.add('pph-is-hidden');
   lastY = y; scheduled = false;
  };
  window.addEventListener('scroll',() => {if (!scheduled) {scheduled=true;requestAnimationFrame(check);}},{passive:true});
  header.addEventListener('focusin',()=>header.classList.remove('pph-is-hidden'));
 }
})();