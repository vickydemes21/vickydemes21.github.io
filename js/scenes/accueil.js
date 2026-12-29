/* Accueil : le KUKA iiwa de NOVA_05, vu strictement de profil et boulonné sur son socle.
   La pince suit le pointeur, ou la ligne de projet survolée. */
Atelier.definir('accueil', function (a) {
  'use strict';
  const T = a.T, L0 = 760, H0 = 700, E = 510, O = [410, 650], SVG = 'http://www.w3.org/2000/svg';
  const bras = Iiwa.creer(T), rad = Math.PI / 180; a.aj(bras.groupe);

  /* Socle : bride en acier, quatre vis, massif. Le dessus est à z = 0. */
  const acier = a.mat.metal(0xb4babb, { roughness: .42, metalness: .75 }), fonte = a.mat.peint(0x3c4540, { roughness: .6, clearcoat: .15 });
  const bride = a.boite(.3, .02, .3, acier, .003); bride.position.y = -.01; a.aj(bride);
  const massif = a.boite(.38, .045, .38, fonte, .004); massif.position.y = -.0425; a.aj(massif);
  [-1, 1].forEach((x) => [-1, 1].forEach((z) => { const v = a.cyl(.011, .012, a.mat.metal(0x7e8686), 'y', 6); v.position.set(x * .125, .006, z * .125); a.aj(v); const r = a.cyl(.015, .003, acier); r.position.set(x * .125, .0015, z * .125); a.aj(r); }));

  /* Vue de face du plan de travail : axe optique horizontal, très longue focale, donc cotes exactes et rien vu par-dessous. */
  const D = 40, cam = a.camera; cam.near = D - 3; cam.far = D + 3; cam.fov = 2 * Math.atan(H0 / E / 2 / D) / rad;
  cam.position.set(D, (O[1] - H0 / 2) / E, (O[0] - L0 / 2) / E); cam.lookAt(0, cam.position.y, cam.position.z);
  a.soleil({ pos: [3.2, 4.2, 2.6], cible: [0, .5, 0], etendue: 1.4, force: 2.1 }); a.scene.environmentIntensity = .72;

  /* Consigne à l'écran (repère 760 x 700) vers un point atteignable du plan de travail. */
  const cible = (g) => {
    const u = (g[0] - O[0]) / E, m0 = Math.abs(u), bas = m0 < .42 ? .34 + Math.sqrt(.1764 - m0 * m0) : m0 < .56 ? .34 - (m0 - .42) * 1.7 : .1, z = Math.max(bas, (O[1] - g[1]) / E) - .34;
    const r = Math.hypot(u, z), k = r > .86 ? .86 / r : r < .5 ? .5 / (r || 1) : 1; return [0, u * k, Math.max(.1, z * k + .34)];
  };
  /* Le bras travaille dans le plan de l'écran : seuls A2, A4 et A6 tournent, il reste donc de profil. La cinématique inverse est exacte :
     direction de l'outil d'abord, puis triangle épaule, coude, poignet (deux segments de 400 mm). Pour changer de côté, les trois angles
     changent de signe : le bras se redresse et bascule par-dessus son épaule. */
  const repos = [175, 330]; let but = repos.slice(), cur = [240, 220], dernier = 0, manuel = false, reste = 0, cote = 1; const w = [0, 0, 0];
  const angles = (c) => {
    const x = -c[1] * cote, y = c[2] - .34, f = Math.min(Math.PI, Math.atan2(x, y) + .9), px = x - .126 * Math.sin(f), py = y - .126 * Math.cos(f), g = Math.atan2(px, py), k = Math.acos(Math.min(1, Math.hypot(px, py) / .8));
    return [(g - k) * cote, -2 * k * cote, (f - g - k) * cote];
  };
  const unPas = () => {
    cur[0] += (but[0] - cur[0]) * .2; cur[1] += (but[1] - cur[1]) * .2; const u = cur[0] - O[0]; if (Math.abs(u) > 24) cote = u < 0 ? 1 : -1;
    const v = angles(cible(cur)), q = bras.q.slice(); [1, 3, 5].forEach((i, n) => { w[n] = Math.max(-2.6, Math.min(2.6, w[n] + ((v[n] - q[i]) * 49 - w[n] * 14) / 60)); q[i] += w[n] / 60; }); bras.poser(q);
  };
  bras.poser([-Math.PI / 2, 0, 0, 0, 0, 0, 0]); angles(cible(cur)).forEach((v, n) => { bras.q[1 + 2 * n] = v; }); bras.poser(bras.q.slice());

  /* Cotes, bâti et viseur, en vectoriel par-dessus la scène. */
  const g = document.createElementNS(SVG, 'g'); a.calque.querySelector('svg').append(g);
  const forme = (t, o, p) => { const e = document.createElementNS(SVG, t); for (const k in o) e.setAttribute(k, o[k]); (p || g).append(e); return e; };
  const sol = O[1] + .065 * E; let hach = ''; for (let x = O[0] - 176; x <= O[0] + 176; x += 14) hach += `M${x + 6} ${sol}l-10 12`;
  forme('path', { d: `M${O[0] - 180} ${sol}H${O[0] + 180}` + hach });
  const cotes = [340, 400, 400, 126].map((v) => { const c = forme('g', {}); const t = forme('text', { 'text-anchor': 'middle', dy: 5, fill: 'currentColor', 'font-family': 'var(--mono)' }, c); t.textContent = v; return { c, l: forme('path', {}, c), t }; });
  const viseur = forme('g', { stroke: 'var(--accent)', 'stroke-width': 1.5, fill: 'none' }); forme('circle', { r: 11 }, viseur); const croix = forme('path', { d: 'M-19 0H-5M5 0H19M0-19V-5M0 5V19' }, viseur); croix.style.cssText = 'stroke:var(--accent);opacity:1';
  const axes = [...document.querySelectorAll('[data-axe]')], sens = [1, 1, 1]; let premier = 3;
  const ecran = (p) => [O[0] + E * p[1], O[1] - E * p[2]], f = (n) => n.toFixed(1);
  const dessinerCotes = () => {
    const M = bras.T, pt = (i) => ecran([0, M[i][10], M[i][11]]), P = [pt(0), pt(2), pt(4), ecran([0, M[5][10] + M[5][7] * .19, M[5][11] + M[5][8] * .19]), ecran(bras.E)], k = Math.max(1, Math.min(2, 610 / (a.L || 760)));
    const cx = (i) => (P[i + 1][0] - P[i][0]) * (P[i + 2][1] - P[i + 1][1]) - (P[i + 1][1] - P[i][1]) * (P[i + 2][0] - P[i + 1][0]);
    [(Math.abs(P[2][0] - P[0][0]) > 60 ? P[2][0] : P[4][0]) < P[0][0] ? 1 : -1, cx(1) < 0 ? 1 : -1, cx(2) < 0 ? 1 : -1].forEach((c, i) => { sens[i] += (c - sens[i]) * (premier > 0 ? 1 : .14); }); premier--;
    cotes.forEach((c, i) => {
      const p = P[i], q = P[i + 1], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, sg = sens[[0, 1, 1, 2][i]], nx = -sg * dy / l, ny = sg * dx / l, o = [92, 76, 76, 66][i], A = [p[0] + nx * o, p[1] + ny * o], B = [q[0] + nx * o, q[1] + ny * o], h = A[1] < B[1] ? A : B;
      const lx = (A[0] + B[0]) / 2 + nx / (Math.abs(sg) || 1) * 26 * k, bord = lx > L0 - 14 * k || lx < 14 * k, x = bord ? Math.max(-14, Math.min(774, h[0])) : lx, y = bord ? h[1] - 11 * k : (A[1] + B[1]) / 2 + ny / (Math.abs(sg) || 1) * 18 * k;
      c.l.setAttribute('d', `M${f(A[0])} ${f(A[1])}L${f(B[0])} ${f(B[1])}M${f(A[0] - nx * 7)} ${f(A[1] - ny * 7)}l${f(nx * 14)} ${f(ny * 14)}M${f(B[0] - nx * 7)} ${f(B[1] - ny * 7)}l${f(nx * 14)} ${f(ny * 14)}`);
      c.t.setAttribute('x', f(x)); c.t.setAttribute('y', f(y)); c.t.setAttribute('font-size', f(15 * k));
      /* Une cote vue en raccourci n'a pas de sens : elle s'efface pendant que le bras pivote. */
      const vrai = [340, 400, 400, 126][i] / 1000 * E; c.c.setAttribute('opacity', f(Math.max(0, Math.abs(sg) * 2 - 1) * Math.max(0, Math.min(1, (l / vrai - .9) * 14))));
    });
    const t = ecran(cible(cur)); viseur.setAttribute('transform', `translate(${f(t[0])} ${f(t[1])})`);
    axes.forEach((e, i) => { e.textContent = String(Math.round(bras.q[i] / rad)).replace('-', '\u2212') + '°'; });
  };

  /* Pointeur sur toute la première section, et survol de la liste de projets. */
  const zone = a.hote.closest('[data-zone-bras]') || a.hote, viser = (x, y) => { but = [x, y]; dernier = a.t; manuel = true; if (a.enPause) { for (let i = 0; i < (a.reduit ? 160 : 0); i++) unPas(); a.demander(); } };
  a.ecoute(zone, 'pointermove', (e) => { const r = a.hote.getBoundingClientRect(), x = (e.clientX - r.left) * L0 / r.width; if (x > -10) viser(Math.min(738, x), (e.clientY - r.top) * H0 / r.height); });
  zone.querySelectorAll('[data-vise]').forEach((l) => ['pointerenter', 'focus'].forEach((t) => a.ecoute(l, t, () => { const r = a.hote.getBoundingClientRect(), b = l.getBoundingClientRect(); viser(36, Math.max(120, Math.min(600, (b.top + b.height / 2 - r.top) * H0 / r.height))); })));
  a.ecoute(zone, 'pointerleave', () => { but = repos.slice(); dernier = a.t; });

  return {
    /* Sans pointeur, un cycle lent de prise et de dépose, toujours du même côté : le bras reste ainsi de profil. */
    pas(dt, t) {
      if (t - dernier > (manuel ? 5 : 2.6)) { const s = [[96, 358], [80, 514], [104, 328], [230, 198], [300, 224], [196, 498], [176, 348]], i = Math.floor((t - dernier) / 2.4) % s.length; but = s[i]; }
      reste = Math.min(reste + dt * 60, 3); while (reste >= 1) { unPas(); reste--; }
    },
    avantRendu: dessinerCotes,
    taille(l, h) { g.setAttribute('transform', `scale(${l / L0} ${h / H0})`); },
    etat: () => ({ q: bras.q, E: bras.E, cible: cible(cur), but, cur, cote, coude: [bras.T[4][10], bras.T[4][11]] }), viser
  };
});
