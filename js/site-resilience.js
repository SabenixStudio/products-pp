// Icon font fallback
(() => {
  'use strict';
  if (document.querySelector('[data-pp-icon]') && document.fonts?.load) {
    document.fonts.load('24px "Material Symbols Rounded"','arrow_back')
      .then(faces => { if (faces.length) document.documentElement.classList.add('pp-symbols-ready'); })
      .catch(() => {});
  }
  // Remote photo fallback
  document.querySelectorAll('img[src^="https://"],img[src^="http://"]').forEach(image => {
    const fallback = () => {
      if (image.dataset.ppFallbackApplied) return;
      image.dataset.ppFallbackApplied='true';
      image.src='img/media-fallback.svg';
      image.alt='تصویر گرافیکی پلیمرپلاست';
    };
    image.addEventListener('error',fallback,{once:true});
    if (image.complete && !image.naturalWidth) fallback();
  });
})();
