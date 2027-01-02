/* Lecture automatique : une vidéo démarre quand elle est à moitié visible et s'arrête quand elle sort de l'écran.
   Une pause demandée par le visiteur est respectée jusqu'au changement de page. Les vidéos [data-pilote] sont commandées par leur scène 3D. */
(function () {
  'use strict';
  if (!('IntersectionObserver' in window)) return;
  const calme = matchMedia('(prefers-reduced-motion: reduce)'), eco = navigator.connection && navigator.connection.saveData;
  const suivies = [...document.querySelectorAll('video:not([data-pilote])')].map((v) => ({ v, visible: false, arret: false }));
  const regler = (s) => {
    if (!s.visible) { if (!s.v.paused) s.v.pause(); return; }
    if (s.arret || !s.v.paused || calme.matches || eco || document.hidden) return;
    s.v.muted = true; const p = s.v.play(); if (p) p.catch(() => {});
  };
  const vue = new IntersectionObserver((es) => es.forEach((e) => {
    const s = suivies.find((x) => x.v === e.target), h = Math.min(e.boundingClientRect.height, innerHeight);
    s.visible = e.isIntersecting && h > 0 && e.intersectionRect.height >= h * .5; regler(s);
  }), { threshold: [0, .1, .2, .3, .4, .5, .6, .75, 1] });
  suivies.forEach((s) => {
    vue.observe(s.v);
    s.v.addEventListener('pause', () => { if (s.visible && !document.hidden && !s.v.seeking && !s.v.ended) s.arret = true; });
    s.v.addEventListener('play', () => { s.arret = false; });
  });
  document.addEventListener('vue', () => suivies.forEach((s) => { s.arret = false; }));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) suivies.forEach(regler); });
})();
