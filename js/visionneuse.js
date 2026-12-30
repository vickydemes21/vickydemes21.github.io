/* Visionneuse : agrandit un certificat ou un écran dans une fenêtre, avec sa légende.
   Un déclencheur porte data-agrandir="groupe", data-titre, data-sous, data-cle, data-texte et, si besoin, data-lien et data-lien-texte.
   Flèches du clavier, glissement du doigt, Échap et bouton Retour du téléphone sont pris en charge. */
(function () {
  'use strict';
  const en = document.documentElement.lang === 'en', T = en ? { f: 'Close', p: 'Previous', s: 'Next', sur: 'of', nom: 'Enlarged view' } : { f: 'Fermer', p: 'Précédent', s: 'Suivant', sur: 'sur', nom: 'Vue agrandie' };
  const fleche = (d) => '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="' + d + '"/></svg>';
  const d = document.createElement('dialog'); if (!d.showModal) return;
  d.className = 'visionneuse'; d.setAttribute('aria-label', T.nom);
  d.innerHTML = '<div class="v-image"><img alt=""></div><div class="v-panneau"><button type="button" class="v-touche v-fermer" aria-label="' + T.f + '">' + fleche('M5 5l10 10M15 5L5 15') + '</button><div class="v-texte" aria-live="polite"><p class="v-sous"></p><h2></h2><p class="v-cle"></p><p class="v-corps"></p><a class="bouton" target="_blank" rel="noopener"></a></div>'
    + '<div class="v-nav"><button type="button" class="v-touche" data-pas="-1" aria-label="' + T.p + '">' + fleche('M12 4l-6 6 6 6') + '</button><button type="button" class="v-touche" data-pas="1" aria-label="' + T.s + '">' + fleche('M8 4l6 6-6 6') + '</button><span class="v-compte"></span></div></div>';
  document.body.append(d);
  const q = (s) => d.querySelector(s), img = q('img'), lien = q('a'), calme = matchMedia('(prefers-reduced-motion:reduce)'); let liste = [], n = 0, pousse = false;
  const source = (e) => e.getAttribute('href') || e.querySelector('img').getAttribute('src');
  function montrer(i, sens) {
    n = (i + liste.length) % liste.length; const e = liste[n], o = e.querySelector('img');
    img.width = o.getAttribute('width'); img.height = o.getAttribute('height'); img.src = source(e); img.alt = o.alt;
    q('.v-sous').textContent = e.dataset.sous || ''; q('h2').textContent = e.dataset.titre; q('.v-cle').textContent = e.dataset.cle || ''; q('.v-corps').textContent = e.dataset.texte || '';
    lien.hidden = !e.dataset.lien; if (e.dataset.lien) { lien.href = e.dataset.lien; lien.textContent = e.dataset.lienTexte; }
    q('.v-compte').textContent = (n + 1) + ' ' + T.sur + ' ' + liste.length;
    if (sens && !calme.matches) img.animate([{ opacity: 0, transform: 'translateX(' + sens * 24 + 'px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.22,1,.36,1)' });
    [1, -1].forEach((k) => { new Image().src = source(liste[(n + k + liste.length) % liste.length]); });
  }
  function ouvrir(e) {
    liste = [...(e.closest('.vue') || document).querySelectorAll('[data-agrandir="' + e.dataset.agrandir + '"]')]; d.dataset.groupe = e.dataset.agrandir; montrer(liste.indexOf(e));
    const a = e.querySelector('img').getBoundingClientRect(); d.showModal(); document.documentElement.classList.add('fige'); history.pushState({ visionneuse: 1 }, ''); pousse = true;
    /* L'image grandit depuis sa place dans la page. */
    const b = img.getBoundingClientRect(); if (calme.matches || !b.width) return;
    img.animate([{ transform: 'translate(' + (a.left + a.width / 2 - b.left - b.width / 2) + 'px,' + (a.top + a.height / 2 - b.top - b.height / 2) + 'px) scale(' + a.width / b.width + ')' }, { transform: 'none' }], { duration: 360, easing: 'cubic-bezier(.22,1,.36,1)' });
    q('.v-panneau').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 360 });
  }
  document.addEventListener('click', (ev) => { const e = ev.target.closest('[data-agrandir]'); if (!e || ev.ctrlKey || ev.metaKey || ev.shiftKey) return; ev.preventDefault(); ouvrir(e); });
  d.addEventListener('click', (ev) => { const b = ev.target.closest('[data-pas]'); if (b) montrer(n + +b.dataset.pas, +b.dataset.pas); else if (ev.target.closest('.v-fermer') || ev.target.classList.contains('v-image')) d.close(); });
  d.addEventListener('keydown', (ev) => { const s = { ArrowRight: 1, ArrowLeft: -1 }[ev.key]; if (s) { ev.preventDefault(); montrer(n + s, s); } });
  let x0 = null, y0 = 0; const zone = q('.v-image');
  zone.addEventListener('touchstart', (ev) => { x0 = ev.touches.length === 1 ? ev.touches[0].clientX : null; y0 = ev.touches[0].clientY; }, { passive: true });
  zone.addEventListener('touchend', (ev) => { if (x0 === null || (window.visualViewport && visualViewport.scale > 1.05)) return; const t = ev.changedTouches[0], dx = t.clientX - x0; x0 = null; if (Math.abs(dx) > 48 && Math.abs(dx) > 1.5 * Math.abs(t.clientY - y0)) montrer(n + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1); });
  d.addEventListener('close', () => { document.documentElement.classList.remove('fige'); const e = liste[n]; if (pousse) { pousse = false; history.back(); } if (e && e.isConnected) e.focus({ preventScroll: true }); });
  addEventListener('popstate', () => { if (d.open) { pousse = false; d.close(); } });
})();
