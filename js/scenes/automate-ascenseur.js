/* Ascenseur commandé par automate.
   Le grafcet et les réseaux d'action ci-dessous sont ceux du programme final du TP, relevés dans le projet EcoStruxure Machine Expert – Basic.
   Ils sont exécutés cycle après cycle. La maquette 3D fournit les capteurs, la carte du grafcet et les voyants lisent la même mémoire. */
(function () {
  'use strict';

  /* ---------- 1. Le programme ---------- */
  /* étape:ligne:colonne, aux places du grafcet d'origine. L'étape 1 est l'étape initiale. */
  const ETAPES = '1:0:11 2:1:3 3:1:9 4:1:12 5:1:17 6:2:3 7:3:3 8:4:3 9:2:9 10:3:8 11:2:8 12:3:11 13:4:8 14:2:12 15:4:11 16:2:11 17:2:17 18:3:17 19:4:17 21:7:3 22:7:8 23:7:11 24:7:17 25:9:2 26:8:2 27:10:2 28:1:5 29:8:8 30:2:5 31:8:9 32:9:8 33:8:11 34:10:8 35:8:12 36:3:5 37:9:11 38:10:11 39:4:5 40:8:17 41:9:17 42:10:17 43:2:6 44:1:14 45:2:14 46:3:14 47:4:14 49:2:15';
  /* ligne:colonne:étape quittée:étape atteinte:réceptivité ('+' ou, '/' non). */
  const TRANSITIONS = '0:3:1:2:AMRDC 0:4:1:21:P_RDC 0:5:1:28:AD1 0:8:1:22:P1 0:9:1:3:AM1 0:11:1:23:P2 0:12:1:4:AM2 0:14:1:44:AD2 0:16:1:24:P3 0:17:1:5:AD3 1:2:2:7:CPRDC 1:3:2:6:/CPRDC 1:4:28:36:CP1 1:5:28:30:CP2+CP3 1:6:28:43:CPRDC 1:7:3:10:CP1 1:8:3:11:CP2+CP3 1:9:3:9:CPRDC 1:10:4:12:CP2 1:11:4:16:CP3 1:12:4:14:CPRDC+CP1 1:13:44:46:CP2 1:14:44:45:CPRDC+CP1 1:15:44:49:CP3 1:16:5:18:CP3 1:17:5:17:/CP3 2:3:6:7:CPRDC 2:5:30:36:CP1 2:6:43:36:CP1 2:8:11:10:CP1 2:9:9:10:CP1 2:11:16:12:CP2 2:12:14:12:CP2 2:14:45:46:CP2 2:15:49:46:CP2 2:17:17:18:CP3 3:3:7:8:PORDC 3:5:36:39:PO1 3:8:10:13:PO1 3:11:12:15:PO2 3:14:46:47:PO2 3:17:18:19:PO3 4:3:8:1:PFRDC 4:5:39:1:PF1 4:8:13:1:PF1 4:11:15:1:PF2 4:14:47:1:PF2 4:17:19:1:PF3 7:2:21:26:CP1+CP2+CP3 7:3:21:25:CPRDC 7:7:22:32:CP1 7:8:22:29:CP2+CP3 7:9:22:31:CPRDC 7:10:23:37:CP2 7:11:23:33:CP1+CP2 7:12:23:35:CP3 7:16:24:41:CP3 7:17:24:40:CPRDC+CP2+CP1 8:2:26:25:CPRDC 8:8:29:32:CP1 8:9:31:32:CP1 8:11:33:37:CP2 8:12:35:37:CP2 8:17:40:41:CP3 9:2:25:27:PORDC 9:8:32:34:PO1 9:11:37:38:PO2 9:17:41:42:PO3 10:2:27:1:PFRDC 10:8:34:1:PF1 10:11:38:1:PF2 10:17:42:1:PF3';
  /* Seul écart avec le fichier : cette transition s'appelle « CP1 + CPRDC » mais y lit CP2 (%I1.2) au lieu de CPRDC (%I0.13). */
  const CORRECTION = { '7:11': 'CP1+CPRDC' };
  /* sortie:étapes qui la commandent. Un réseau par sortie. */
  const RESEAUX = 'DC:6,11,16,26,30,49,29,35 OPRDC:7,25 H0:7,25 FPRDC:8,27 MC:9,14,17,43,45,31,33,40 OP1:10,36,32 H1:10,36,32 FP1:13,39,34 OP2:12,46,37 H2:12,46,37 FP2:15,38,47 H3:18,41 FP3:19,42 OP3:18,41 HD1:28,30,43 HD2:44,45,49 HMRDC:2,6 HM1:3,9,11 HM2:4,14,16 HD3:5,17';
  const ADRESSES = 'I0.0:P2 I0.1:P3 I0.2:P_RDC I0.3:AM1 I0.5:AD1 I0.6:P1 I0.7:AD2 I0.9:AD3 I0.10:AM2 I0.11:AMRDC I0.12:CP3 I0.13:CPRDC I1.0:PORDC I1.1:PO3 I1.2:CP2 I1.3:PO1 I1.4:PFRDC I1.5:PO2 I1.6:PF3 I1.7:CP1 I1.8:PF1 I1.9:PF2 Q0.0:FPRDC Q0.1:OPRDC Q0.2:DC Q0.3:OP1 Q0.4:MC Q0.5:FP1 Q0.6:FP3 Q0.7:FP2 Q0.8:OP2 Q0.9:OP3 Q2.0:H0 Q2.1:H1 Q2.2:H2 Q2.3:H3 Q2.4:HD3 Q2.5:HM2 Q2.6:HMRDC Q2.7:HD1 Q2.8:HM1 Q2.9:HD2';

  const E = ETAPES.split(' ').map((s) => { const [n, l, c] = s.split(':').map(Number); return { n, l, c }; }), parN = new Map(E.map((e) => [e.n, e]));
  const lire = (s) => { const q = s.split('+').map((x) => (x[0] === '/' ? [x.slice(1), 1] : [x, 0])); return (I) => q.some(([n, non]) => (non ? !I[n] : !!I[n])); };
  const transitions = (origine) => TRANSITIONS.split(' ').map((s) => { const [l, c, de, vers, r] = s.split(':'), si = !origine && CORRECTION[l + ':' + c] || r; return { l: +l, c: +c, de: +de, vers: +vers, r: si, vrai: lire(si) }; });
  const TR = transitions(false), R = RESEAUX.split(' ').map((s) => { const [q, x] = s.split(':'); return { q, x: x.split(',').map(Number) }; });
  const AD = ADRESSES.split(' ').map((s) => s.split(':')), ADR = Object.fromEntries(AD.map(([a, s]) => [s, a]));
  E.forEach((e) => { e.actions = R.filter((r) => r.x.includes(e.n)).map((r) => r.q); });
  const BOUTONS = ['AD3', 'AM2', 'AD2', 'AM1', 'AD1', 'AMRDC', 'P3', 'P2', 'P1', 'P_RDC'], niv = (s) => (/RDC/.test(s) ? 0 : +s.slice(-1));

  /* ---------- 2. L'automate et la mécanique ---------- */
  function banc(origine) {
    const tr = origine ? transitions(true) : TR, TS = .02, VMAX = .55;
    const S = { X: new Set([1]), I: {}, Q: {}, z: 0, v: 0, porte: [0, 0, 0, 0], presses: {}, t: 0, reste: 0, vues: new Set([1]), franchies: new Set(), trajets: 0 };
    const nom = (p, n) => p + (n ? n : 'RDC');
    S.appuyer = (b) => { S.presses[b] = .22; };
    /* Un cycle : lecture des entrées, évolution du grafcet, écriture des sorties. */
    S.cycle = () => {
      const I = S.I, Q = S.Q;
      for (let n = 0; n < 4; n++) { I[nom('CP', n)] = Math.abs(S.z - n) < .036; I[nom('PO', n)] = S.porte[n] > .995; I[nom('PF', n)] = S.porte[n] < .005; }
      for (const b of BOUTONS) { I[b] = S.presses[b] > 0; if (I[b]) S.presses[b] -= TS; }
      const f = tr.filter((t) => S.X.has(t.de) && t.vrai(I));
      if (f.length) {
        if (S.X.has(1)) { S.vues.clear(); S.franchies.clear(); S.vues.add(1); }
        f.forEach((t) => S.X.delete(t.de)); f.forEach((t) => { S.X.add(t.vers); S.vues.add(t.vers); S.franchies.add(t.l + ':' + t.c); if (t.vers === 1) S.trajets++; });
      }
      for (const r of R) Q[r.q] = r.x.some((n) => S.X.has(n));
    };
    S.pas = (dt) => {
      S.reste += dt;
      while (S.reste >= TS) {
        S.reste -= TS; S.t += TS; S.cycle(); const Q = S.Q;
        S.v += (((Q.MC ? 1 : 0) - (Q.DC ? 1 : 0)) * VMAX - S.v) * TS / .06; if (Math.abs(S.v) < .002) S.v = 0; S.z = Math.max(0, Math.min(3, S.z + S.v * TS));
        for (let n = 0; n < 4; n++) S.porte[n] = Math.max(0, Math.min(1, S.porte[n] + ((Q[nom('OP', n)] ? 1 : 0) - (Q[nom('FP', n)] ? 1 : 0)) * TS / 1.3));
      }
    };
    S.cycle(); return S;
  }

  /* ---------- 3. Les mots ---------- */
  const quoi = (s) => { const n = niv(s), p = s.replace(/_?RDC$|\d$/, ''); return { P: 'bouton ' + n + ' de la cabine', AM: 'appel au niveau ' + n + ', pour monter', AD: 'appel au niveau ' + n + ', pour descendre', CP: 'cabine au niveau ' + n, PO: 'porte ' + n + ' ouverte', PF: 'porte ' + n + ' fermée', MC: 'monter', DC: 'descendre', OP: 'ouvrir la porte ' + n, FP: 'fermer la porte ' + n, H: 'voyant de présence ' + n, HM: 'voyant d’appel ' + n + ', montée', HD: 'voyant d’appel ' + n + ', descente' }[p]; };
  const enCours = (e) => { const a = e.actions, o = a.find((x) => /^[OF]P/.test(x)); return e.n === 1 ? 'Le programme attend un appel' : a.includes('MC') ? 'La cabine monte' : a.includes('DC') ? 'La cabine descend' : o ? 'La porte ' + niv(o) + (o[0] === 'O' ? ' s’ouvre' : ' se ferme') : 'Où est la cabine ?'; };
  const attente = (e) => { if (e.n === 1) return 'un des dix boutons'; const s = TR.filter((t) => t.de === e.n); return s.length > 1 ? 'un capteur de position' : quoi(s[0].r) + ' (' + s[0].r + ', %' + ADR[s[0].r] + ')'; };

  /* ---------- 4. La carte du grafcet ---------- */
  const NS = 'http://www.w3.org/2000/svg';
  const el = (t, at, parent, texte) => { const e = document.createElementNS(NS, t); for (const k in at) e.setAttribute(k, at[k]); if (texte != null) e.textContent = texte; if (parent) parent.append(e); return e; };
  const ht = (t, c, parent, texte) => { const e = document.createElement(t); if (c) e.className = c; if (texte != null) e.textContent = texte; if (parent) parent.append(e); return e; };
  const etat = (e, c, v) => { const k = '__' + c; if (e[k] !== v) { e[k] = v; e.classList.toggle(c, v); } };

  function carte(hote) {
    const PX = 76, PY = 78, G = 34, LARGE = [[2, 10], [3, 22], [6, 14], [9, 14], [15, 14]], X = (c) => 32 + (c - 2) * PX + LARGE.reduce((n, [k, d]) => n + (c > k ? d : 0), 0), L = X(17) + 90, Y = (l) => 16 + (l > 4 ? (l - 2) * PY + G : l * PY), H = Y(10) + PY + 14, C = 15;
    hote.textContent = ''; const s = el('svg', { viewBox: `0 0 ${L} ${H}`, width: L, height: H, 'aria-hidden': 'true' }), fond = el('g', {}, s), dessus = el('g', {}, s), et = new Map(), tr = [];
    const COULOIRS = { 4: X(3) + 69, 8: X(6) + 61, 11: X(9) + 61, 16: X(15) + 61 };
    TR.forEach((t) => {
      const a = parN.get(t.de), b = parN.get(t.vers), x = X(t.c), y = Y(t.l) + 54, xa = X(a.c), g = el('g', { class: 'lien' }, fond);
      let d = `M${xa} ${Y(a.l) + C + 15}V${Y(a.l) + 40}` + (x !== xa ? `H${x}` : '') + `V${y}`;
      if (t.vers !== 1) { const xb = X(b.c), yb = Y(b.l) - C + 15; if (b.l - t.l > 3) { const k = COULOIRS[t.c]; d += `V${y + 10}H${k}V${yb - 9}H${xb}V${yb}`; } else d += x === xb ? `V${yb}` : `V${yb - 9}H${xb}V${yb}`; } else d += `V${y + 14}`;
      el('path', { d }, g); if (t.vers === 1) el('path', { d: `M${x - 4} ${y + 10}l4 6 4-6`, class: 'fleche' }, g);
      const h = el('g', { class: 'transition' }, dessus); el('path', { d: `M${x - 9} ${y}h18` }, h);
      const m = t.r.split('+'), lignes = t.r[0] === '/' ? ['non', t.r.slice(1)] : m.length > 2 ? [m[0] + '+' + m[1], '+' + m[2]] : m.length === 2 ? [m[0], '+' + m[1]] : [t.r]; lignes.forEach((q, i) => el('text', { x: x + 13, y: y + 4.5 + i * 14 - (lignes.length - 1) * 5 }, h, q.replace('P_RDC', 'PRDC')));
      if (t.vers === 1) el('text', { x: x + 9, y: y + 21, class: 'renvoi' }, h, 'vers 1'); tr.push([g, h, t]);
    });
    E.forEach((e) => {
      const x = X(e.c), y = Y(e.l), g = el('g', { class: 'etape' }, dessus); el('rect', { x: x - 17, y, width: 34, height: 30 }, g); if (e.n === 1) el('rect', { x: x - 13.5, y: y + 3.5, width: 27, height: 23, class: 'initiale' }, g);
      el('text', { x, y: y + 20, 'text-anchor': 'middle', class: 'numero' }, g, e.n); const a = [...e.actions].sort((p, q) => (p[0] === 'H') - (q[0] === 'H') || 0); a.forEach((q, i) => el('text', { x: x + 22, y: y + (a.length > 1 ? 12 + i * 14 : 19), class: 'action' }, g, q)); et.set(e.n, g);
    });
    el('text', { x: 0, y: 30, class: 'bloc-nom' }, dessus, 'Appels faits depuis les paliers'); el('text', { x: X(4) - 26, y: Y(7) + 20, class: 'bloc-nom' }, dessus, 'Boutons de la cabine'); el('text', { x: X(4) - 26, y: Y(7) + 40, class: 'bloc-note' }, dessus, 'reliés eux aussi à l’étape 1');
    hote.append(s); let suivi = 0;
    return (S, dt) => {
      et.forEach((g, n) => { etat(g, 'actif', S.X.has(n)); etat(g, 'passe', S.vues.has(n)); }); tr.forEach(([g, h, t]) => { const p = S.franchies.has(t.l + ':' + t.c); etat(g, 'passe', p); etat(h, 'passe', p); etat(h, 'attendue', S.X.has(t.de) && t.de !== 1); });
      /* Sur petit écran, la carte glisse d'elle-même jusqu'à l'étape active. */
      suivi -= dt; const c = hote.parentElement; if (suivi < 0 && c.scrollWidth > c.clientWidth + 8 && !c.__main) { suivi = .4; const n = [...S.X][0], x = X(parN.get(n).c) * s.clientWidth / L - c.clientWidth / 2, but = Math.max(0, Math.min(c.scrollWidth - c.clientWidth, x)); if (Math.abs(but - c.scrollLeft) > 60) c.scrollTo({ left: but, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
    };
  }

  /* Le réseau de la sortie MC, tel qu'il est écrit : huit étapes en parallèle, une bobine. */
  function reseau(hote) {
    const r = R.find((q) => q.q === 'MC'), P = 40, H = r.x.length * P + 14, L = 430; hote.textContent = ''; const s = el('svg', { viewBox: `0 0 ${L} ${H}`, 'aria-hidden': 'true' }), y0 = 28, g = [];
    el('path', { d: `M4 0V${H}M${L - 4} 0V${H}`, class: 'rail' }, s);
    r.x.forEach((n, i) => { const y = y0 + i * P, k = el('g', { class: 'contact' }, s); el('path', { d: `M4 ${y}H84M100 ${y}H190` + (i ? `V${y - P}` : '') }, k); el('path', { d: `M84 ${y - 10}v20M100 ${y - 10}v20`, class: 'lames' }, k); el('text', { x: 92, y: y - 15, 'text-anchor': 'middle' }, k, '%X' + n); g.push([k, n]); });
    const b = el('g', { class: 'contact' }, s); el('path', { d: `M190 ${y0}H304M332 ${y0}H${L - 4}` }, b); el('path', { d: `M310 ${y0 - 12}q-9 12 0 24M326 ${y0 - 12}q9 12 0 24`, class: 'lames' }, b); el('text', { x: 318, y: y0 - 17, 'text-anchor': 'middle' }, b, '%Q0.4'); el('text', { x: 318, y: y0 + 32, 'text-anchor': 'middle', class: 'note' }, b, 'MC, moteur en montée'); hote.append(s);
    return (S) => { g.forEach(([k, n]) => etat(k, 'actif', S.X.has(n))); etat(b, 'actif', !!S.Q.MC); };
  }

  /* Le pupitre de la page : boutons, étape en cours, voyants des entrées et des sorties. */
  function pupitre(hotes, appeler) {
    const pad = hotes.pad, bt = {}; pad.textContent = '';
    ht('span', 'col', pad); ht('span', 'col', pad, 'Au palier'); ht('span', 'col', pad, 'En cabine');
    [3, 2, 1, 0].forEach((n) => {
      ht('span', 'niveau', pad, 'Niveau ' + n); const p = ht('span', 'paire', pad), c = ht('span', 'paire', pad);
      const faire = (parent, s, contenu, nom) => { const b = ht('button', 'touche', parent); b.type = 'button'; b.innerHTML = contenu; b.setAttribute('aria-label', nom); b.title = s.replace('_', ' ') + ', %' + ADR[s]; b.addEventListener('click', () => appeler(s)); bt[s] = b; return b; };
      const fl = (h) => `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="${h ? 'M10 3l7 8h-4v6H7v-6H3z' : 'M10 17l7-8h-4V3H7v6H3z'}"/></svg>`;
      if (n < 3) faire(p, n ? 'AM' + n : 'AMRDC', fl(1), 'Appeler au niveau ' + n + ' pour monter'); if (n) faire(p, 'AD' + n, fl(0), 'Appeler au niveau ' + n + ' pour descendre'); faire(c, n ? 'P' + n : 'P_RDC', String(n), 'Dans la cabine, demander le niveau ' + n);
    });
    const leds = hotes.leds, L = []; leds.textContent = ''; [['I0', 14], ['I1', 16], ['Q0', 10], ['Q2', 16]].forEach(([b, k]) => { const l = ht('div', 'rangee', leds); ht('span', '', l, '%' + b); for (let i = 0; i < k; i++) { const s = (AD.find((q) => q[0] === b + '.' + i) || [])[1], v = ht('i', b[0] === 'Q' ? 'sortie' : '', l); if (s) { v.title = '%' + b + '.' + i + ' ' + s + ' : ' + quoi(s); L.push([v, s, b[0]]); } else v.classList.add('libre'); } });
    let vu = 0, stable = 0, avis = 0; const { num, dit, att, sor } = hotes, mettre = (e, t) => { if (e.textContent !== t) e.textContent = t; };
    return {
      ignorer() { avis = 3.2; }, maj(S, dt) {
        L.forEach(([v, s, b]) => etat(v, 'actif', !!(b === 'I' ? S.I[s] : S.Q[s]))); BOUTONS.forEach((b) => etat(bt[b], 'presse', S.presses[b] > 0));
        const n = [...S.X][0], e = parN.get(n); if (n === vu) stable += dt; else { vu = n; stable = 0; } avis -= dt;
        if (stable > .05 || !num.textContent) { mettre(num, 'X' + n); mettre(dit, enCours(e)); mettre(att, avis > 0 ? 'Appel ignoré : le programme final n’écoute les boutons qu’à l’étape 1.' : 'Condition attendue : ' + attente(e) + '.'); const q = R.filter((r) => S.Q[r.q]).map((r) => r.q); mettre(sor, q.length ? 'Sorties actives : ' + q.map((x) => x + ', ' + quoi(x)).join(' ; ') + '.' : 'Aucune sortie active.'); }
      }
    };
  }
  const id = (n) => document.getElementById('ascenseur-' + n);
  let majCarte = null, majReseau = null;
  const dessins = () => { const c = id('grafcet'), r = id('reseau'); if (c && !c.firstChild) { majCarte = carte(c); const p = c.parentElement; ['pointerdown', 'wheel', 'touchstart'].forEach((t) => p.addEventListener(t, () => { p.__main = true; }, { passive: true })); majCarte(banc(), 0); } if (r && !r.firstChild) { majReseau = reseau(r); } };
  dessins(); document.addEventListener('vue', dessins); document.addEventListener('DOMContentLoaded', dessins);

  /* ---------- 5. La maquette et l'automate. 1 = 10 cm ---------- */
  Atelier.definir('automate-ascenseur-principale', function (a) {
    const T = a.T, S = banc(), petit = a.hote.clientWidth < 640, M = a.mat, B = new T.Object3D(); dessins();
    const poser = (m, x, y, z, parent) => { m.position.set(x, y, z); a.aj(m, parent); return m; }, plat = (l, h, map, o) => { const m = new T.Mesh(new T.PlaneGeometry(l, h), new T.MeshStandardMaterial({ map, roughness: .6, ...o })); m.userData.ombre = false; return m; };
    const serie = (g, m, pts, parent) => { const i = new T.InstancedMesh(g, m, pts.length); pts.forEach((p, k) => { B.position.set(p[0], p[1], p[2]); B.rotation.set(p[3] || 0, p[4] || 0, p[5] || 0); B.scale.setScalar(1); B.updateMatrix(); i.setMatrixAt(k, B.matrix); }); i.userData.ombre = false; (parent || a.scene).add(i); return i; };
    const tole = M.peint(0xb4bab8, { roughness: .5 }), acier = M.metal(0xb3b9bb), noir = M.plastique(0x202322), blanc = M.plastique(0xbfc4c0), sombre = M.plastique(0x373d40);
    const temoin = (c, k) => { const off = new T.Color(c).multiplyScalar(k || .2), on = new T.Color(c), m = new T.MeshBasicMaterial({ color: off.clone(), toneMapped: false }); let v0; return { m, etat(v) { if (v !== v0) { v0 = v; m.color.copy(v ? on : off); } } }; };
    a.soleil({ pos: [-5.5, 13, 11], cible: [.4, 3, 0], etendue: 8.4, force: 1.75 }); a.sol({ y: -.3, opacite: .13 }); a.scene.environmentIntensity = .4;

    /* Plan de travail. */
    poser(a.boite(12.3, .24, 5.4, M.plastique(0x9fa8a5, { roughness: .55 }), .03), .42, -.12, -.3); poser(a.boite(12.34, .16, 5.44, M.plastique(0x434a4c), .03), .42, -.17, -.3);

    /* ----- La maquette ----- */
    const MX = -2.65, LG = 4.3, HG = 7, Y0 = 1.72, PAS = 1.28, BAS = .97, GX = .1, GL = 1.12, ZF = .3, mq = a.groupe(); mq.position.set(MX, 0, -.35); a.aj(mq);
    const pm = (m, x, y, z, p) => { m.position.set(x, y, z); a.aj(m, p || mq); return m; };
    /* Coffret de base, vissé, avec ses douilles sur le côté droit. */
    pm(a.boite(5.1, 1.62, 3.1, tole, .035), 0, .87, .35); pm(a.boite(4.9, .06, 2.9, noir, .01), 0, .04, .35); serie(new T.CylinderGeometry(.065, .065, .03, 20), acier, [[-2.32, .3], [2.32, .3], [-2.32, 1.45], [2.32, 1.45]].map(([x, y]) => [x, y, 1.905, Math.PI / 2]), mq); pm(a.boite(.02, 1.36, 2.8, sombre, .008), 2.555, .87, .35);
    /* Caisson : deux flancs, un dos, un toit. */
    const PF = 1.15, zc = ZF - PF / 2 - .04; for (const x of [-1, 1]) pm(a.boite(.07, HG, PF, tole, .015), x * (LG / 2 - .035), Y0 + HG / 2, zc); pm(a.boite(LG, .08, PF + .1, tole, .02), 0, Y0 + HG + .03, zc + .05); pm(a.boite(LG, HG, .05, tole, .01), 0, Y0 + HG / 2, zc - PF / 2);

    /* Façade imprimée, dessinée ici. Origine en bas au centre, unités de la scène. */
    const EC = 240, TL = Math.round(LG * EC), TH = Math.round(HG * EC), yb = (n) => BAS + n * PAS;
    const facade = a.texture(TL, TH, (c) => {
      c.scale(EC, EC); c.translate(LG / 2, HG); c.scale(1, -1);
      const rect = (x, y, l, h, k) => { c.fillStyle = k; c.fillRect(x, y, l, h); }, forme = (p, k) => { c.fillStyle = k; c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); c.fill(); }, rond = (x, y, r, k) => { c.fillStyle = k; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
      const mot = (s, x, y, t, k, al, g) => { c.save(); c.translate(x, y); c.scale(1, -1); c.fillStyle = k; c.font = (g || 600) + ' ' + t + 'px "Hanken Grotesk", Arial'; c.textAlign = al || 'left'; c.textBaseline = 'middle'; c.fillText(s, 0, 0); c.restore(); };
      const g1 = -LG / 2, FX = ['#a94f14', '#b25f1f', '#c47a2e', '#cf8a3c'];
      rect(g1, 0, LG, HG, '#8f8791'); for (let n = 0; n < 4; n++) rect(g1, yb(n), LG, PAS, FX[n]); for (let n = 0; n < 5; n++) rect(g1, yb(n) - .055, LG, .1, '#3a4347');
      mot('ASCENSEUR', -1.9, HG - .34, .25, '#33393c', 'left', 700); mot('LIFT', -1.9, HG - .62, .2, '#33393c', 'left', 600); mot('4 niveaux', 1.9, HG - .47, .21, '#33393c', 'right', 600);
      /* Paliers : flèches, trous des boutons, numéro. */
      const fl = (y, s) => forme([[-.95, y + s * .2], [-.71, y - s * .03], [-.84, y - s * .03], [-.84, y - s * .15], [-1.06, y - s * .15], [-1.06, y - s * .03], [-1.19, y - s * .03]], '#2f383c');
      for (let n = 0; n < 4; n++) { const y = yb(n); if (n < 3) fl(y + (n ? 1.03 : .92), 1); if (n) fl(y + (n < 3 ? .23 : .34), -1); mot(n, -.6, y + .63, .3, '#f3efe6', 'center', 700); }
      /* Décor des étages, à droite de la gaine. */
      const D = .72, F = LG / 2 - .06, lampe = (x, y, l, k) => { rect(x - .008, y - l, .016, l, '#4a3a4c'); forme([[x - .1, y - l - .1], [x + .1, y - l - .1], [x + .035, y - l], [x - .035, y - l]], k); }, cadre = (x, y, l, h, k) => { rect(x, y, l, h, '#3d3350'); rect(x + .03, y + .03, l - .06, h - .06, k); }, chaise = (x, y, s, k) => { c.lineWidth = .045; c.lineCap = 'round'; rect(x - .1, y + .2, .2, .05, k); c.fillStyle = k; c.beginPath(); c.roundRect(x - s * .13 - .03, y + .2, .06, .34, .03); c.fill(); rect(x - .012, y + .04, .024, .17, '#2e2c3a'); rect(x - .1, y + .02, .2, .025, '#2e2c3a'); }, ecran = (x, y, k) => { rect(x - .11, y + .05, .22, .15, '#2c3340'); rect(x - .095, y + .065, .19, .12, k); rect(x - .012, y, .024, .05, '#2c3340'); };
      let y = yb(3) + .07; lampe(1.02, y + 1.16, .2, '#5d4763'); lampe(1.4, y + 1.16, .2, '#5d4763'); lampe(1.78, y + 1.16, .2, '#5d4763'); cadre(.84, y + .66, .18, .16, '#f4efe4'); cadre(1.82, y + .6, .2, .24, '#d9d3ea'); [.92, 1.86].forEach((x, i) => chaise(x, y, i ? -1 : 1, '#b3274a')); [1.2, 1.41, 1.62].forEach((x) => { c.fillStyle = '#3a4c94'; c.beginPath(); c.roundRect(x - .07, y + .3, .14, .3, .05); c.fill(); }); rect(.99, y + .34, .82, .05, '#4b2a5e'); rect(1.05, y + .02, .03, .32, '#4b2a5e'); rect(1.72, y + .02, .03, .32, '#4b2a5e');
      y = yb(2) + .07; lampe(1.0, y + 1.16, .22, '#8c4f86'); lampe(1.8, y + 1.16, .22, '#8c4f86'); cadre(1.3, y + .62, .24, .28, '#e9dcef'); rect(.8, y + .36, 1.24, .045, '#f2ece2'); [.84, 1.24, 1.6, 1.98].forEach((x) => rect(x, y + .02, .025, .34, '#e6dccd')); [1.0, 1.42, 1.84].forEach((x, i) => { ecran(x, y + .405, ['#c23a63', '#6f4fa0', '#c23a63'][i]); chaise(x + .02, y - .02, i % 2 ? 1 : -1, ['#e2643a', '#34508f', '#e2643a'][i]); });
      y = yb(1) + .07; cadre(.84, y + .72, .17, .3, '#e4def0'); cadre(1.84, y + .72, .17, .3, '#e4def0'); cadre(.85, y + .54, .14, .09, '#f4efe4'); cadre(1.85, y + .54, .14, .09, '#f4efe4'); rect(1.08, y + .36, .7, .045, '#efe3cf'); [1.13, 1.71].forEach((x) => rect(x, y + .02, .03, .34, '#d7c6aa')); chaise(.95, y, 1, '#1f4d5a'); chaise(1.9, y, -1, '#1f4d5a'); rect(1.24, y + .405, .16, .11, '#26324c'); rect(1.5, y + .405, .14, .09, '#c9d4dc'); lampe(1.42, y + 1.16, .26, '#e9c06a');
      y = yb(0) + .05; forme([[.73, y], [F, y], [F, y + .16], [.73, y + .3]], '#d96a33'); rect(.76, y + .5, .26, .42, '#3d9fb8'); rect(.79, y + .53, .09, .36, '#8fd0db'); rect(.9, y + .53, .09, .36, '#8fd0db'); c.fillStyle = '#7f78a8'; c.beginPath(); c.roundRect(1.14, y + .12, .7, .38, .04); c.fill(); rect(1.1, y + .49, .78, .045, '#e9e4f2'); ecran(1.62, y + .53, '#c9d4dc'); [1.3, 1.48, 1.66].forEach((x) => rond(x, y + .86, .055, '#f3e7cf')); cadre(1.86, y + .62, .18, .22, '#f0b13a'); rect(.8, y + .26, .12, .12, '#8a3b22'); [[.86, .5], [.79, .46], [.93, .46]].forEach(([x, h]) => forme([[.86, y + .36], [x - .035, y + h], [x + .035, y + h]], '#3f7d4a'));
      /* Panneau de la cabine. */
      c.fillStyle = '#efa31d'; c.beginPath(); c.roundRect(-1.98, 1.42, .74, 1.7, .03); c.fill(); mot('CABINE', -1.61, 2.98, .145, '#33291a', 'center', 700); mot('ÉCLAIRAGE', -1.61, 2.79, .075, '#33291a', 'center'); mot('STOP', -1.83, 2.5, .08, '#33291a', 'center', 700); for (let n = 0; n < 4; n++) mot(n, -1.83, 1.72 + n * .185, .11, '#33291a', 'center', 700); mot('OBSTACLE', -1.61, 1.51, .068, '#33291a', 'center');
      mot('DÉVERROUILLAGE', -1.5, .27, .075, '#33393c', 'center'); rond(-1.5, .5, .1, '#6f6972');
    });
    facade.repeat.set(1 / LG, 1 / HG); facade.offset.set(.5, 0);
    const forme = new T.Shape([[-LG / 2, 0], [LG / 2, 0], [LG / 2, HG], [-LG / 2, HG]].map((p) => new T.Vector2(...p))), trou = new T.Path([[GX - GL / 2, BAS + .045], [GX - GL / 2, BAS + 4 * PAS - .055], [GX + GL / 2, BAS + 4 * PAS - .055], [GX + GL / 2, BAS + .045]].map((p) => new T.Vector2(...p))); forme.holes.push(trou);
    const fg = new T.Mesh(new T.ExtrudeGeometry(forme, { depth: .05, bevelEnabled: false }), [new T.MeshStandardMaterial({ map: facade, roughness: .55 }), M.plastique(0xd9d6d2)]); pm(fg, 0, Y0, ZF - .05); fg.castShadow = true;
    /* Vitre et ses vis. */
    const vitre = new T.Mesh(new T.PlaneGeometry(LG - .02, HG - .02), M.verre(0xffffff, { opacity: .07, roughness: .04 })); vitre.userData.ombre = false; vitre.renderOrder = 4; pm(vitre, 0, Y0 + HG / 2, ZF + .035); serie(new T.CylinderGeometry(.055, .062, .05, 20), acier, [-1.98, 1.98].flatMap((x) => [.62, BAS + 1.28 * 2, BAS + 1.28 * 4 - .16].map((y) => [x, Y0 + y, ZF + .04, Math.PI / 2])), mq);

    /* Gaine : fond clair, guides, carte des capteurs, courroie et moteur. */
    const HGA = 4 * PAS, yG = Y0 + BAS; pm(a.boite(GL + .5, HGA + .1, .04, M.mat(0xe9ebe7), .005), GX, yG + HGA / 2, -.72); for (const x of [-1, 1]) pm(a.cyl(.035, HGA, acier, 'y', 20), GX + x * .47, yG + HGA / 2, -.56);
    pm(a.boite(.2, HGA - .5, .025, M.plastique(0x2e7d4f), .004), GX - .2, yG + HGA / 2 - .1, -.69); serie(new T.BoxGeometry(.12, .09, .06), noir, [0, 1, 2, 3].map((n) => [GX - .2, yG + n * PAS + .92, -.66]), mq); serie(new T.BoxGeometry(.09, .05, .03), M.metal(0xd8c27a), Array.from({ length: 11 }, (_, i) => [GX - .2 + (i % 2 ? .05 : -.05), yG + .3 + i * .4, -.67]), mq);
    const poulie = pm(a.cyl(.17, .1, M.metal(0xd2a24a), 'x', 40), GX + .16, yG + HGA - .2, -.3); pm(a.cyl(.11, .34, acier, 'x', 32), GX + .4, yG + HGA - .2, -.3); pm(a.cyl(.05, .11, noir, 'x', 20), GX + .16, yG + HGA - .2, -.3); for (let i = 0; i < 4; i++) { const q = a.cyl(.03, .108, noir, 'x', 12), w = i * Math.PI / 2; q.position.set(0, .1 * Math.cos(w), .1 * Math.sin(w)); poulie.add(q); }
    const fil = new T.Mesh(new T.CylinderGeometry(.014, .014, 1, 8), M.metal(0x4b5052)); fil.userData.ombre = false; mq.add(fil);

    /* Cabine : lambris de bois, plancher, main courante. */
    const cab = a.groupe(), CL = .98, CH = 1.0, CP = .62, bois = M.plastique(0x7a4326, { roughness: .6 }); mq.add(cab); cab.position.set(GX, 0, -.18); const pc = (m, x, y, z) => { m.position.set(x, y, z); cab.add(m); return m; };
    pc(a.boite(CL, .05, CP, sombre, .008), 0, .025, 0); pc(a.boite(CL, .05, CP, sombre, .008), 0, CH, 0); for (const x of [-1, 1]) pc(a.boite(.04, CH, CP, bois, .006), x * (CL / 2 - .02), CH / 2, 0); pc(a.boite(CL, CH, .04, bois, .006), 0, CH / 2, -CP / 2 + .02); [-.24, .24].forEach((x) => pc(a.boite(.42, .5, .02, M.plastique(0x93583a, { roughness: .5 }), .012), x * .95, .7, -CP / 2 + .05)); pc(a.boite(CL - .1, .34, .02, M.plastique(0x5f321c), .008), 0, .22, -CP / 2 + .05); pc(a.cyl(.02, CL - .16, acier, 'x', 14), 0, .44, -CP / 2 + .1);
    const pf = pc(a.boite(.5, .015, .26, M.lueur(0xfff0d2), .005), 0, CH - .035, .02); pf.userData.ombre = false; const lum = new T.PointLight(0xffe3b8, .5, 1.6, 1.7); lum.position.set(0, CH - .16, .06); cab.add(lum); a.aj(cab, mq);

    /* Portes palières : une plaque dépolie par niveau, avec son numéro. Elle coulisse derrière la façade. */
    const portes = [0, 1, 2, 3].map((n) => {
      const t = a.texture(256, 256, (c, l, h) => { c.fillStyle = 'rgba(238,242,240,.34)'; c.fillRect(0, 0, l, h); c.fillStyle = '#2c373b'; c.font = '700 190px "Hanken Grotesk", Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, l / 2, h / 2 + 10); }), g = a.groupe(), f = plat(1.0, .96, t, { roughness: .3, transparent: true, depthWrite: false }); f.position.z = .017; f.renderOrder = 2;
      const v = a.boite(1.06, 1.02, .025, M.verre(0xe6eeec, { opacity: .3, roughness: .3 }), .006); v.userData.ombre = false; v.renderOrder = 1; g.add(v, f); for (const y of [-1, 1]) { const b = a.boite(1.08, .035, .05, acier, .006); b.position.y = y * .51; g.add(b); } for (const x of [-1, 1]) { const b = a.boite(.03, 1.02, .05, acier, .006); b.position.x = x * .525; g.add(b); }
      g.position.set(GX, yG + n * PAS + .56, ZF - .09); a.aj(g, mq); return g;
    });
    for (let n = 0; n < 4; n++) pm(a.boite(GL + .3, .04, .1, acier, .006), GX, yG + n * PAS + .03, ZF - .1);

    /* Boutons, voyants d'appel et de présence : 'bouton noir, voyant jaune, présence rouge', comme sur la maquette. */
    const boutons = {}, voyants = [], cibles = []; const bouton = (s, x, y, r) => { const b = pm(a.cyl(r, .12, noir, 'z', 28), x, Y0 + y, ZF + .06); pm(a.cyl(r * 1.35, .03, acier, 'z', 28), x, Y0 + y, ZF + .045); boutons[s] = b; const h = new T.Mesh(new T.PlaneGeometry(r * 5, r * 4.4)); h.visible = false; h.position.set(x, Y0 + y, ZF + .13); h.userData.s = s; mq.add(h); cibles.push(h); };
    const voyant = (s, x, y, c, r) => { const k = temoin(c, .3), v = pm(a.sphere(r, k.m, 20), x, Y0 + y, ZF + .045); v.userData.ombre = false; v.scale.z = .8; pm(a.cyl(r * 1.35, .03, acier, 'z', 24), x, Y0 + y, ZF + .035); voyants.push([s, k]); };
    for (let n = 0; n < 4; n++) { const y = yb(n), q = n || 'RDC'; if (n < 3) { bouton('AM' + q, -1.08, y + (n ? .76 : .6), .055); voyant('HM' + q, -.82, y + (n ? .76 : .6), 0xffb52e, .042); } if (n) { bouton('AD' + q, -1.08, y + (n < 3 ? .5 : .66), .055); voyant('HD' + q, -.82, y + (n < 3 ? .5 : .66), 0xffb52e, .042); } voyant('H' + n, -.95, y + (n === 3 ? .82 : n ? .63 : .44), 0xff3324, .042); bouton(n ? 'P' + n : 'P_RDC', -1.66, 1.72 + n * .185, .05); const vr = pm(a.sphere(.034, M.plastique(0x6e1d1a, { roughness: .3 }), 16), -1.42, Y0 + 1.72 + n * .185, ZF + .045); vr.scale.z = .7; }
    pm(a.cyl(.05, .07, M.plastique(0x8a6a34), 'z', 20), -1.61, Y0 + 2.67, ZF + .05); pm(a.cyl(.075, .13, M.plastique(0xcf2a1e), 'z', 28), -1.6, Y0 + 2.5, ZF + .06); pm(a.boite(.1, .05, .08, noir, .01), -1.42, Y0 + 1.6, ZF + .05); pm(a.cyl(.09, .08, acier, 'z', 28), -1.5, Y0 + .5, ZF + .04); pm(a.boite(.015, .1, .05, noir, .003), -1.5, Y0 + .5, ZF + .07);

    /* ----- Le pupitre de l'automate ----- */
    const CX = 3.55, CL2 = 4.9, P0 = 2.0, P1 = -1.15, H0 = .42, H1 = 2.05, pente = Math.atan2(H1 - H0, P0 - P1), LF = Math.hypot(H1 - H0, P0 - P1);
    const prof = new T.Shape([[P0, 0], [P0, H0], [P1, H1], [P1, 0]].map((p) => new T.Vector2(...p))), corps = new T.Mesh(new T.ExtrudeGeometry(prof, { depth: CL2 - .12, bevelEnabled: true, bevelSize: .05, bevelThickness: .06, bevelSegments: 3 }), blanc); corps.rotation.y = -Math.PI / 2; corps.position.set(CX + CL2 / 2 - .06, 0.05, 0); a.aj(corps);
    const face = a.groupe(); face.position.set(CX, (H0 + H1) / 2 + .1, (P0 + P1) / 2); face.rotation.x = -(Math.PI / 2 - pente); face.translateZ(.012); a.aj(face); const pf2 = (m, x, y, z, p) => { m.position.set(x, y, z); (p || face).add(m); return m; };
    /* Rangées de douilles : une par adresse. */
    const U = (i) => -2.12 + i * .282, RG = { I0: -1.02, I1: -1.38, Q0: 1.0, Q2: 1.36 }, xy = (ad) => { const [b, i] = ad.split('.'); return [U(+i), RG[b]]; };
    const serig = a.texture(2048, Math.round(2048 * (LF - .1) / (CL2 - .1)), (c, l, h) => { const k = l / (CL2 - .1); c.fillStyle = '#c1c6c2'; c.fillRect(0, 0, l, h); c.textAlign = 'center'; c.textBaseline = 'middle'; const m = (s, x, y, t, g, al, coul) => { c.fillStyle = coul || '#2b302e'; c.textAlign = al || 'center'; c.font = (g || 500) + ' ' + (t * k).toFixed(0) + 'px "Hanken Grotesk", Arial'; c.fillText(s, l / 2 + x * k, h / 2 - y * k); };
      Object.entries(RG).forEach(([b, y]) => { for (let i = 0; i < (b === 'I0' ? 14 : b === 'Q0' ? 10 : 16); i++) m(i, U(i), y + .155, .085, 600); m('%' + b, U(0) - .16, y + .155, .085, 600, 'right', '#7a3a12'); }); m('24 V', U(14), RG.I0 + .155, .075, 600); m('COM', U(15), RG.I0 + .155, .075, 600); m('ENTRÉES', -2.28, -.78, .1, 700, 'left'); m('SORTIES', -2.28, .77, .1, 700, 'left'); });
    pf2(plat(CL2 - .1, LF - .1, serig, { roughness: .5 }), 0, 0, 0); serie(new T.CylinderGeometry(.05, .05, .05, 16), acier, [-2.3, 2.3].flatMap((x) => [-1.66, 1.66].map((y) => [x, y, .02, Math.PI / 2])), face);
    const douille = new T.LatheGeometry([[.045, -.02], [.045, .05], [.085, .05], [.1, .035], [.1, 0]].map((p) => new T.Vector2(...p)), 22), toutes = (b, n) => Array.from({ length: n }, (_, i) => [U(i), RG[b], 0, Math.PI / 2]); douille.computeVertexNormals();
    serie(douille, M.plastique(0xb8261c, { side: T.DoubleSide }), [...toutes('Q0', 10), ...toutes('Q2', 16), [U(14), RG.I0, 0, Math.PI / 2]], face); serie(douille, M.plastique(0x1d2020, { side: T.DoubleSide }), [...toutes('I0', 14), ...toutes('I1', 16), [U(15), RG.I0, 0, Math.PI / 2]], face);
    /* Fenêtre et rail DIN. */
    pf2(a.boite(3.3, 1.42, .06, M.plastique(0x2a2f31), .03), .35, 0, .015); pf2(a.boite(3.12, 1.24, .02, M.plastique(0x14171a, { roughness: .7 }), .01), .35, 0, .04); pf2(a.boite(3.0, .36, .06, acier, .01), .35, .0, .07); pf2(a.boite(3.0, .22, .03, M.metal(0x8e9598), .006), .35, .0, .1);

    /* L'automate et ses deux modules, à l'échelle 1,3. */
    const k3 = 1.3, api = a.groupe(); api.scale.setScalar(k3); api.position.set(.02, 0, .06); face.add(api); const pa = (m, x, y, z) => { m.position.set(x, y, z); api.add(m); return m; }, clair = M.plastique(0xcfd2ce), gris = M.plastique(0x5a6266), borne = M.plastique(0x2f3538), leds = [];
    const bornier = (x, y, n, l) => { pa(a.boite(l, .13, .2, borne, .012), x, y, .3); serie(new T.CylinderGeometry(.018, .018, .02, 12), acier, Array.from({ length: n }, (_, i) => [x - l / 2 + l / n * (i + .5), y, .403, Math.PI / 2]), api); };
    pa(a.boite(1.1, .9, .34, clair, .02), -.24, 0, .17); pa(a.boite(1.04, .56, .1, clair, .02), -.24, 0, .36); bornier(-.24, .36, 18, 1.02); bornier(-.24, -.36, 16, 1.02);
    const led = (x, y, s, l, h) => { const q = temoin(0x4be06f, .16), v = pa(new T.Mesh(new T.BoxGeometry(l || .024, h || .024, .012), q.m), x, y, .432); v.userData.ombre = false; if (s) leds.push([s, q]); return q; };
    const f1 = a.texture(832, 448, (c) => { c.fillStyle = '#cfd2ce'; c.fillRect(0, 0, 832, 448); c.fillStyle = '#2b3134'; c.beginPath(); c.roundRect(330, 40, 480, 368, 14); c.fill(); c.fillStyle = '#eef0ec'; c.font = '600 30px "Hanken Grotesk", Arial'; c.textAlign = 'left'; c.fillText('TM221CE24R', 352, 84); c.font = '500 21px "Hanken Grotesk", Arial'; c.textAlign = 'center'; for (let i = 0; i < 14; i++) c.fillText(i, 372 + i * 32, 190); for (let i = 0; i < 10; i++) c.fillText(i, 372 + i * 32, 330); c.textAlign = 'left'; c.fillText('IN', 352, 136); c.fillText('OUT', 352, 276); c.fillStyle = '#4a5256'; c.fillRect(34, 60, 130, 130); c.fillStyle = '#1b1f21'; c.fillRect(50, 84, 98, 92); c.fillStyle = '#4a5256'; c.fillRect(34, 230, 130, 150); c.fillStyle = '#1b1f21'; c.fillRect(52, 250, 94, 60); c.fillRect(52, 330, 94, 30); c.strokeStyle = '#8b9397'; c.lineWidth = 6; [110, 200].forEach((y) => { c.beginPath(); c.arc(248, y, 26, 0, 7); c.stroke(); }); });
    pa(plat(1.0, .54, f1), -.24, 0, .4125); const lx = (i) => -.24 - .5 + (372 + i * 32) / 832, ly = (y) => .27 - y / 448 * .54; for (let i = 0; i < 14; i++) led(lx(i), ly(210), (AD.find((q) => q[0] === 'I0.' + i) || [])[1]); for (let i = 0; i < 10; i++) led(lx(i), ly(350), (AD.find((q) => q[0] === 'Q0.' + i) || [])[1]); const marche = led(-.24 + .43, ly(76), null); marche.etat(true);
    const module = (x, nom, b) => { pa(a.boite(.27, .9, .34, clair, .014), x, 0, .17); pa(a.boite(.25, .84, .08, clair, .012), x, 0, .37); const t = a.texture(208, 672, (c) => { c.fillStyle = '#cfd2ce'; c.fillRect(0, 0, 208, 672); c.fillStyle = '#2b3134'; c.beginPath(); c.roundRect(12, 18, 184, 246, 10); c.fill(); c.fillStyle = '#eef0ec'; c.font = '600 25px "Hanken Grotesk", Arial'; c.textAlign = 'center'; c.fillText(nom, 104, 50); c.font = '500 19px "Hanken Grotesk", Arial'; for (let i = 0; i < 16; i++) c.fillText(i, i < 8 ? 46 : 162, 84 + (i % 8) * 23); c.fillStyle = '#2f3538'; c.fillRect(24, 286, 160, 366); c.fillStyle = '#9aa2a5'; for (let i = 0; i < 20; i++) { c.beginPath(); c.arc(i % 2 ? 142 : 66, 306 + (i >> 1) * 36, 10, 0, 7); c.fill(); } }); pa(plat(.24, .775, t), x, 0, .4125); for (let i = 0; i < 16; i++) led(x - .12 + (i < 8 ? 78 : 130) / 208 * .24, .3875 - (78 + (i % 8) * 23) / 672 * .775, (AD.find((q) => q[0] === b + '.' + i) || [])[1], .016, .013); };
    module(.46, 'TM3DI16', 'I1'); module(.74, 'TM3DQ16R', 'Q2'); a.aj(api, face); face.traverse((m) => { if (m.isMesh && m.userData.ombre !== false) { m.castShadow = m.receiveShadow = true; } }); face.updateMatrixWorld(true); mq.updateMatrixWorld(true);

    /* ----- L'écran du poste : le grafcet en ligne, redessiné à chaque changement d'étape ----- */
    const ecran = a.texture(1280, 768, (c, l, h, actives, vues, franchies) => {
      c.fillStyle = '#eef1ef'; c.fillRect(0, 0, l, h); c.fillStyle = '#2f3a3d'; c.fillRect(0, 0, l, 44); c.fillStyle = '#eef1ef'; c.font = '600 22px "Hanken Grotesk", Arial'; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillText('Grafcet, programme final', 20, 23); c.textAlign = 'right'; c.fillText('En ligne', l - 20, 23); c.fillStyle = '#4be06f'; c.beginPath(); c.arc(l - 118, 22, 7, 0, 7); c.fill();
      const X = (k) => 52 + (k - 2) * 78, Y = (k) => 74 + (k > 4 ? (k - 2) * 71 + 30 : k * 71), CO = { 4: 3.5, 8: 6.5, 11: 9.5, 16: 15.5 };
      [0, 1].forEach((passe) => TR.forEach((t) => { const p = !!franchies && franchies.has(t.l + ':' + t.c); if (+p !== passe) return; const q = parN.get(t.de), b = parN.get(t.vers), x = X(t.c), y = Y(t.l) + 49; c.strokeStyle = p ? '#c04a0c' : '#8a9492'; c.lineWidth = p ? 4 : 1.6; c.beginPath(); c.moveTo(X(q.c), Y(q.l) + 26); c.lineTo(X(q.c), Y(q.l) + 36); c.lineTo(x, Y(q.l) + 36); c.lineTo(x, y); if (t.vers === 1) c.lineTo(x, y + 13); else { if (b.l - t.l > 3) { c.lineTo(x, y + 9); c.lineTo(X(CO[t.c]), y + 9); c.lineTo(X(CO[t.c]), Y(b.l) - 9); } else c.lineTo(x, Y(b.l) - 9); c.lineTo(X(b.c), Y(b.l) - 9); c.lineTo(X(b.c), Y(b.l)); } c.stroke(); c.lineWidth = 4; c.strokeStyle = p ? '#c04a0c' : '#2f3a3d'; c.beginPath(); c.moveTo(x - 11, y); c.lineTo(x + 11, y); c.stroke(); }));
      c.textAlign = 'center'; E.forEach((e) => { const v = actives ? actives.has(e.n) : e.n === 1, x = X(e.c), y = Y(e.l); c.fillStyle = v ? '#c04a0c' : '#fff'; c.strokeStyle = v || (vues && vues.has(e.n)) ? '#c04a0c' : '#2f3a3d'; c.lineWidth = 2.4; c.beginPath(); c.rect(x - 19, y, 38, 27); c.fill(); c.stroke(); c.fillStyle = v ? '#fff' : '#20292b'; c.font = '500 19px "Chivo Mono", monospace'; c.fillText(e.n, x, y + 15); });
    });
    const mo = a.groupe(); mo.position.set(3.75, 0, -1.95); mo.rotation.y = -.06; a.aj(mo); const me = (m, x, y, z) => { m.position.set(x, y, z); a.aj(m, mo); return m; };
    me(a.boite(4.9, 3.08, .16, M.plastique(0x23282a), .05), 0, 4.0, 0); const dalle = new T.Mesh(new T.PlaneGeometry(4.68, 2.81), new T.MeshBasicMaterial({ map: ecran, toneMapped: false, color: 0xe2e2e2 })); dalle.userData.ombre = false; me(dalle, 0, 4.05, .083); me(a.boite(.5, 2.9, .12, M.plastique(0x2c3234), .03), 0, 1.55, -.14); me(a.boite(2.1, .06, 1.1, M.plastique(0x2c3234), .03), 0, .04, -.05); let vuEcran = '';

    /* ----- Les cordons : un par entrée et par sortie du programme, plus deux d'alimentation ----- */
    const h = a.hasard(23), CO = { I: [0x1b6b3a, 0x36c06c], Q: [0x9c261c, 0xff5238], N: [0x232726, 0x232726] }, matC = Object.fromEntries(Object.entries(CO).map(([c, [o, v]]) => [c, [M.plastique(o, { roughness: .55 }), M.plastique(v, { roughness: .5, emissive: v, emissiveIntensity: .28 })]])), cordons = [];
    const tous = [...AD.map(([ad, s]) => [ad, s]), ['I0.14', '24V'], ['I0.15', 'COM']], fiche = new T.CylinderGeometry(.06, .07, .34, 14), V3 = (x, y, z) => new T.Vector3(x, y, z), OX = MX + 2.56;
    tous.sort((p, q) => { const [a1, b1] = xy(p[0]), [a2, b2] = xy(q[0]); return b1 - b2 || a1 - a2; }).forEach(([ad, s], j) => {
      const [u, v] = xy(ad), t = s === '24V' || s === 'COM' ? 'N' : ad[0], col = j % 15, li = Math.floor(j / 15), z = 1.18 - col * .172 - li * .04, y = 1.32 - li * .42, i = +ad.split('.')[1], haut = v > 0;
      const l = (x, yy, zz) => face.localToWorld(V3(x, yy, zz)), g = a.groupe(), m = new T.Mesh(fiche, matC[t][0]), n = new T.Mesh(fiche, matC[t][0]); m.position.set(OX + .17, y, z); m.rotation.z = Math.PI / 2; n.position.copy(l(u, v, .2)); n.quaternion.copy(face.quaternion).multiply(new T.Quaternion().setFromAxisAngle(V3(1, 0, 0), Math.PI / 2));
      const e = .32 + (i / 16) * .42 + h() * .05, d = (h() - .5) * .09, pts = [V3(OX + .33, y, z), V3(OX + .5, y - .02, z + (h() - .5) * .05), V3(OX + .72, haut ? 1.35 + li * .1 + h() * .16 : .74 + h() * .22 + li * .07, haut ? -.1 - h() * .4 : 1.28 + h() * .3), l(-2.5, v * .93 + d, .28 + e * .55), l(Math.max(-2.3, -2.4 + (u + 2.4) * .5), v + d + (haut ? .03 : -.03), .3 + e), l(u - .1, v + d * .5, .44 + e * .62), l(u, v, .36)];
      const c = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts, false, 'centripetal'), 54, .026, 7), matC[t][0]); g.add(m, n, c); a.aj(g); cordons.push([s, [m, n, c], matC[t]]);
    });

    /* ---------- Commandes ---------- */
    let prochain = 1.4, invite = 0; const auto = a.hasard(5); const mains = { pad: id('pad'), leds: id('leds'), num: id('num'), dit: id('dit'), att: id('attente'), sor: id('sorties') };
    const appeler = (s) => { invite = 12; if (a.enPause) a.pause(false); if (!S.X.has(1)) pp.ignorer(); S.appuyer(s); a.demander(); }, pp = pupitre(mains, appeler);
    a.clic(cibles, (o) => appeler(o.userData.s));
    const VUES = petit ? { ensemble: [[.35, 3.9, 0], 13, 10, 15.4, 27], maquette: [[MX, 5.1, 0], 6, 8, 12, 8.2], automate: [[CX - .1, 1.35, .4], 0, 38, 8, 5.4] } : { ensemble: [[.5, 3.78, 0], 11, 11, 25.4, 13.6], maquette: [[MX, 5.2, 0], 7, 7, 17, 6], automate: [[CX, 1.3, .35], 3, 40, 8.6, 5.4] };
    const v0 = VUES[petit ? 'maquette' : 'ensemble'], vue = a.orbite({ cible: v0[0], az: v0[1], el: v0[2], dist: v0[3], fov: 25, largeur: v0[4], amplitude: 48, elMin: 4, elMax: 40 }); let but = null;
    a.segment('Vue', [['ensemble', 'Ensemble'], ['maquette', 'Maquette'], ['automate', 'Automate']], petit ? 'maquette' : 'ensemble', (v) => { const q = VUES[v]; etA.visible = v === 'ensemble'; vue.elMax = v === 'automate' || vue.el > 40 ? 62 : 40; but = { de: { c: vue.cible.clone(), az: vue.az, el: vue.el, dist: vue.dist, l: vue.largeur }, q, t: 0 }; });
    const ecrire = a.donnee('Trajets terminés', 3);
    a.etiquette('Maquette Langlois', V3(MX + LG / 2, Y0 + HG - .5, -.1), { dx: 40, dy: -8, min: 560, detail: 'réf. ASC19' }); const etA = a.etiquette('Automate', face.localToWorld(V3(-.72, .45, .5)), { dx: -88, dy: -128, min: 1050, detail: 'M221 et TM3' });

    const appliquer = (dt) => {
      const yc = yG + S.z * PAS + .06; cab.position.y = yc; const hf = yG + HGA - .2 - (yc + CH); fil.position.set(GX, yc + CH + hf / 2, -.3); fil.scale.y = Math.max(.01, hf); poulie.rotation.x = -S.z * PAS / .17;
      portes.forEach((g, n) => { g.position.x = GX + a.doux(S.porte[n]) * 1.12; }); voyants.forEach(([s, k]) => k.etat(!!S.Q[s])); leds.forEach(([s, k]) => k.etat(!!(s in S.Q ? S.Q[s] : S.I[s]))); BOUTONS.forEach((b) => { boutons[b].position.z = ZF + (S.presses[b] > 0 ? .02 : .06); });
      cordons.forEach(([s, ms, mt]) => { const v = +!!(s in S.Q ? S.Q[s] : S.I[s]); if (ms.v !== v) { ms.v = v; ms.forEach((m) => { m.material = mt[v]; }); } }); const cle = [...S.X].join() + S.franchies.size; if (cle !== vuEcran) { vuEcran = cle; ecran.redessiner(S.X, S.vues, S.franchies); } pp.maj(S, dt); if (majCarte) majCarte(S, dt); if (majReseau) majReseau(S); ecrire(a.nombre(S.trajets));
    };
    appliquer(0);
    return {
      S, appeler, pas(dt) {
        invite -= dt; if (S.X.has(1)) { prochain -= dt; if (prochain < 0 && invite < 0) { let b; do b = BOUTONS[Math.floor(auto() * 10)]; while (Math.abs(niv(b) - S.z) < .5); S.appuyer(b); } } else prochain = 1.6; S.pas(dt); appliquer(dt);
      },
      toujours(dt) { if (but) { but.t = Math.min(1, but.t + dt / .9); const k = a.doux(but.t), { de, q } = but, m = (x, y) => x + (y - x) * k; vue.cible.lerpVectors(de.c, V3(...q[0]), k); vue.az = m(de.az, q[1]); vue.el = m(de.el, q[2]); vue.dist = m(de.dist, q[3]); vue.largeur = m(de.l, q[4]); if (but.t >= 1) { vue.elMax = q[2] > 30 ? 62 : 40; but = null; } a.demander(); } }
    };
  });
})();
