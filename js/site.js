/* Navigation entre les vues. Une vue par projet, adressée par le # de l'URL : le site tient dans une page et s'ouvre même sans serveur. */
(function () {
  'use strict';
  const vues = [...document.querySelectorAll('.vue')], titre = document.title, positions = {}; let courante = null;
  function aller(premiere) {
    const id = decodeURIComponent(location.hash.slice(1)), v = vues.find((x) => x.dataset.vue === id), section = !v && id && document.getElementById(id), vue = v || (section && (section.closest('.vue') || courante)) || vues[0];
    if (vue !== courante) {
      if (courante) Atelier.vider(courante);
      vues.forEach((x) => { x.hidden = x !== vue; }); courante = vue; document.title = vue.dataset.titre ? vue.dataset.titre + ' | ' + titre : titre;
      document.querySelectorAll('.menu a').forEach((l) => { const la = l.getAttribute('href') === '#projets' && vue !== vues[0]; la ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current'); });
      Atelier.observer(vue); vue.querySelectorAll('video[data-src]').forEach((x) => { x.src = x.dataset.src; x.removeAttribute('data-src'); });
      if (!section) { scrollTo(0, vue === vues[0] ? positions.accueil || 0 : 0); const h = vue.querySelector('h1'); if (!premiere && h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
      document.dispatchEvent(new CustomEvent('vue', { detail: vue }));
    }
    if (section) section.scrollIntoView();
  }
  addEventListener('scroll', () => { if (courante === vues[0]) positions.accueil = scrollY; }, { passive: true });
  document.addEventListener('click', (e) => { const l = e.target.closest('a[href^="#"]'); if (!l) return; if (l.getAttribute('href') === '#accueil') positions.accueil = 0; if (l.getAttribute('href') === location.hash) { e.preventDefault(); aller(); if (l.getAttribute('href') === '#accueil') scrollTo(0, 0); } });
  /* Changement de langue : le choix est gardé, et on reste sur la même page du site. */
  document.addEventListener('click', (e) => { const l = e.target.closest('a[data-langue]'); if (!l) return; e.preventDefault(); try { localStorage.setItem('langue', l.dataset.langue); } catch (x) {} location.href = (l.dataset.langue === 'en' ? 'en.html' : location.protocol === 'file:' ? 'index.html' : './') + location.hash; });
  history.scrollRestoration = 'manual'; addEventListener('hashchange', () => aller()); aller(true);
  document.addEventListener('visibilitychange', () => Atelier.actives.forEach((a) => { const r = a.hote.getBoundingClientRect(); a.montrer(!document.hidden && r.bottom > 0 && r.top < innerHeight); }));
})();
