/* Accueil : le KUKA iiwa de NOVA_05, vu strictement de profil et boulonné sur son socle.
   La pince suit le pointeur, ou la ligne de projet survolée, des deux côtés du socle. Sans visiteur, elle va d'un poste à l'autre. */
Atelier.definir('accueil', function (a) {
  'use strict';
  const T = a.T, L0 = 760, H0 = 700, E = 510, O = [400, 650], SVG = 'http://www.w3.org/2000/svg';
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

  /* Le bras travaille dans le plan de l'écran, d'un côté ou de l'autre de son socle. A2, A4 et A6 placent l'outil ; pour changer de côté,
     A1 fait pivoter tout le bras d'un demi-tour. x : distance au socle, positive à gauche, z : hauteur, en mètres. L'outil est vertical près
     de la table et se relève en hauteur. Cinématique inverse exacte : triangle épaule, coude, poignet, dont deux côtés mesurent 400 mm.
     Les bords de la zone de travail (bras tendu, bras replié, table, socle, cadre) sont arrondis : à leur approche la cible ralentit au lieu
     de buter. Le côté ne change que si la cible passe franchement de l'autre côté du socle, donc jamais par à-coups au-dessus de lui. */
  const EP = .34, OUT = .126, XMAX = [(L0 - O[0] - 34) / E, (O[0] - 34) / E], borne = (v, m, n) => Math.max(m, Math.min(n, v)), doux = a.doux;
  const mou = (v, m, n, s) => m + s * Math.log1p(Math.exp((n - s * Math.log1p(Math.exp((n - v) / s)) - m) / s));
  let cote = 1;
  const pose = (x, z) => {
    if (Math.abs(x) > .09) cote = x > 0 ? 1 : -1;
    z = mou(z, .1, 1.4, .02); x = mou(Math.abs(x), .4 - .23 * doux((z - .45) / .75), XMAX[cote > 0 ? 1 : 0], .03);
    const f = Math.PI - 1.15 * doux((z - .36) / .8), px = x - OUT * Math.sin(f), py = z - EP - OUT * Math.cos(f), k = Math.acos(mou(Math.hypot(px, py), .45, .76, .02) / .8), g = Math.atan2(px, py);
    return [-cote * Math.PI / 2, g - k, -2 * k, f - g - k];
  };
  const bout = ([a1, a2, a4, a6]) => { const v = a2 - a4, f = v + a6; return [-Math.sin(a1) * (.4 * (Math.sin(a2) + Math.sin(v)) + OUT * Math.sin(f)), EP + .4 * (Math.cos(a2) + Math.cos(v)) + OUT * Math.cos(f)]; };
  const poser = (q) => bras.poser([q[0], q[1], 0, q[2], 0, q[3], 0]);

  /* Commande dans l'espace des articulations, en deux étages : une consigne à vitesse bornée, les quatre axes partant et arrivant ensemble,
     puis un filtre du second ordre sans dépassement. Passer d'une pose à l'autre, ou d'un côté à l'autre, ne traverse donc aucune singularité. */
  const VITESSE = 7, REPONSE = 20, H = 1 / 240, POSTES = [[.7, .1], [.47, .3], [-.55, .1], [-.42, .4], [.62, .12], [-.6, .3]];
  let but = pose(...POSTES[1]), ref = but.slice(), etat = but.slice(), dernier = -9, manuel = false, reste = 0, trajet = null, poste = 1; const w = [0, 0, 0, 0];
  const unPas = () => {
    const e = but.map((v, i) => v - ref[i]), n = Math.max(...e.map(Math.abs)), k = n > VITESSE * H ? VITESSE * H / n : 1; ref = ref.map((v, i) => v + e[i] * k);
    etat = etat.map((v, i) => { w[i] += (REPONSE * REPONSE * (ref[i] - v) - 2 * REPONSE * w[i]) * H; return v + w[i] * H; });
  };
  /* Trajet d'un poste à l'autre : monter, traverser, descendre, avec des angles arrondis et un seul départ arrêté. */
  const tracer = (A, B) => {
    const haut = Math.max(A[1], B[1], .4) + .12, P = [A, [A[0], haut], [B[0], haut], B], L = [A]; let l = 0; const D = [0];
    for (let i = 1; i < 3; i++) { const p = P[i], u = P[i - 1], v = P[i + 1], dp = Math.hypot(u[0] - p[0], u[1] - p[1]), dv = Math.hypot(v[0] - p[0], v[1] - p[1]), r = Math.min(.13, dp / 2, dv / 2), q = (o, d) => [p[0] + (o[0] - p[0]) * r / (d || 1), p[1] + (o[1] - p[1]) * r / (d || 1)], a1 = q(u, dp), b1 = q(v, dv); for (let t = 0; t <= 16; t++) { const s = t / 16; L.push([0, 1].map((c) => a1[c] * (1 - s) * (1 - s) + 2 * p[c] * s * (1 - s) + b1[c] * s * s)); } }
    L.push(B); for (let i = 1; i < L.length; i++) { l += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]); D.push(l); }
    return { L, D, l, t: 0, T: .7 + l * 1.5, B };
  };
  const suivre = (tr, dt) => { tr.t += dt; const u = borne(tr.t / tr.T, 0, 1), s = tr.l * u * u * u * (10 + u * (6 * u - 15)); let i = 1; while (i < tr.D.length - 1 && tr.D[i] < s) i++; const k = (s - tr.D[i - 1]) / (tr.D[i] - tr.D[i - 1] || 1), A = tr.L[i - 1], B = tr.L[i]; but = pose(A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k); };
  poser(etat);

  /* Cotes, bâti et viseur, en vectoriel par-dessus la scène. */
  const g = document.createElementNS(SVG, 'g'); a.calque.querySelector('svg').append(g);
  const forme = (t, o, p) => { const e = document.createElementNS(SVG, t); for (const k in o) e.setAttribute(k, o[k]); (p || g).append(e); return e; };
  const sol = O[1] + .065 * E; let hach = ''; for (let x = O[0] - 176; x <= O[0] + 176; x += 14) hach += `M${x + 6} ${sol}l-10 12`;
  forme('path', { d: `M${O[0] - 180} ${sol}H${O[0] + 180}` + hach });
  const cotes = [340, 400, 400, 126].map((v) => { const c = forme('g', {}); const t = forme('text', { 'text-anchor': 'middle', dy: 5, fill: 'currentColor', 'font-family': 'var(--mono)' }, c); t.textContent = v; return { c, l: forme('path', {}, c), t }; });
  const viseur = forme('g', { stroke: 'var(--accent)', 'stroke-width': 1.5, fill: 'none' }); forme('circle', { r: 11 }, viseur); const croix = forme('path', { d: 'M-19 0H-5M5 0H19M0-19V-5M0 5V19' }, viseur); croix.style.cssText = 'stroke:var(--accent);opacity:1';
  const axes = [...document.querySelectorAll('[data-axe]')], sens = [1, 1, 1]; let premier = 3, vis = bout(but);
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
    const t = ecran([0, -vis[0], vis[1]]); viseur.setAttribute('transform', `translate(${f(t[0])} ${f(t[1])})`);
    axes.forEach((e, i) => { e.textContent = String(Math.round(bras.q[i] / rad)).replace('-', '\u2212') + '°'; });
  };

  /* Pointeur sur toute la première section, et survol de la liste de projets. */
  const zone = a.hote.closest('[data-zone-bras]') || a.hote, viser = (x, y) => { but = pose((O[0] - x) / E, (O[1] - y) / E); vis = bout(but); trajet = null; dernier = a.t; manuel = true; if (a.enPause) { if (a.reduit) { ref = but.slice(); etat = but.slice(); w.fill(0); poser(etat); } a.demander(); } };
  a.ecoute(zone, 'pointermove', (e) => { const r = a.hote.getBoundingClientRect(), x = (e.clientX - r.left) * L0 / r.width; viser(Math.max(20, Math.min(L0 - 20, x)), (e.clientY - r.top) * H0 / r.height); });
  zone.querySelectorAll('[data-vise]').forEach((l) => ['pointerenter', 'focus'].forEach((t) => a.ecoute(l, t, () => { const r = a.hote.getBoundingClientRect(), b = l.getBoundingClientRect(); viser(20, Math.max(120, Math.min(600, (b.top + b.height / 2 - r.top) * H0 / r.height))); })));
  a.ecoute(zone, 'pointerleave', () => { dernier = Math.min(dernier, a.t - 3.6); });

  return {
    /* Sans pointeur : un trajet, une seconde d'arrêt sur le poste, puis le suivant. */
    pas(dt, t) {
      if (t - dernier > (manuel ? 4.5 : .8)) { if (!trajet || trajet.t > trajet.T + 1) { poste = (poste + 1) % POSTES.length; trajet = tracer(trajet ? trajet.B : bout(but), POSTES[poste]); } suivre(trajet, dt); }
      reste = Math.min(reste + dt / H, 24); while (reste >= 1) { unPas(); reste--; } poser(etat);
      if (trajet) { const k = 1 - Math.exp(-dt * 9); vis = vis.map((x, i) => x + (trajet.B[i] - x) * k); }
    },
    avantRendu: dessinerCotes,
    taille(l, h) { g.setAttribute('transform', `scale(${l / L0} ${h / H0})`); },
    etat: () => ({ q: bras.q, E: bras.E, cible: bout(but), coude: [bras.T[4][10], bras.T[4][11]] }), viser
  };
});
