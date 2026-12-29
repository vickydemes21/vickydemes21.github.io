/* Lecteur de panneaux : un véhicule miniature roule sur une maquette et règle sa vitesse sur les panneaux qu'il lit.
   La chaîne de vision est vraie : une seconde caméra 3D rend 160 x 120 pixels depuis l'objectif du véhicule, ces pixels sont relus,
   et tout le reste (masque, régions, forme, chiffre, distance, consigne) en est déduit. La vision ne reçoit rien d'autre que l'image. */
(function () {
  'use strict';
  const NOM = 'lecteur-de-panneaux', PI = Math.PI, SVG = 'http://www.w3.org/2000/svg';
  const TYPES = ['30', '50', '70', 'stop', 'fin'], NOMS = { 30: '30', 50: '50', 70: '70', stop: 'Stop', fin: 'Fin de 30' };
  const KMH = .04;            /* un panneau 50 demande 2 unités/s, soit 20 cm/s sur la maquette */
  const DIAM = .8;            /* panneaux de 80 mm */
  const borne = (x, a, b) => Math.max(a, Math.min(b, x)), ecartAngle = (a) => a - Math.round(a / (2 * PI)) * 2 * PI;

  /* ------------------------------------------------------------------ Dessin des panneaux (scène, gabarits et page) */
  const octo = (x, c, r) => { x.beginPath(); for (let i = 0; i < 8; i++) { const t = PI / 8 + i * PI / 4; x.lineTo(c + r / Math.cos(PI / 8) * Math.cos(t), c + r / Math.cos(PI / 8) * Math.sin(t)); } x.closePath(); };
  function dessinerPanneau(x, type, S, fond) {
    const c = S / 2, d = (r, f) => { x.fillStyle = f; x.beginPath(); x.arc(c, c, r * S, 0, 7); x.fill(); };
    if (fond) { x.fillStyle = fond; x.fillRect(0, 0, S, S); } x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    const texte = (s, taille, large, coul, gras) => { x.save(); x.translate(c, c + taille * S * .358); x.scale(large, 1); x.font = '700 ' + taille * S + 'px Arial, "Liberation Sans", Helvetica, sans-serif'; x.fillStyle = x.strokeStyle = coul; x.lineWidth = gras * S; x.lineJoin = 'round'; x.strokeText(s, 0, 0); x.fillText(s, 0, 0); x.restore(); };
    if (type === 'stop') { x.fillStyle = '#f6f6f2'; octo(x, c, .5 * S); x.fill(); x.fillStyle = '#c0121d'; octo(x, c, .474 * S); x.fill(); texte('STOP', .45, .62, '#f6f6f2', .012); return; }
    d(.5, '#f6f6f2');
    if (type === 'fin') { d(.5, '#1a1c1d'); d(.482, '#f6f6f2'); texte('30', .52, .98, '#74797a', .006); x.save(); x.beginPath(); x.arc(c, c, .482 * S, 0, 7); x.clip(); x.translate(c, c); x.rotate(-PI / 4); x.fillStyle = '#1a1c1d'; x.fillRect(-S, -.046 * S, 2 * S, .092 * S); x.restore(); return; }
    d(.482, '#c0121d'); d(.372, '#f6f6f2'); texte(type, .52, .98, '#141617', .008);
  }
  const ROUGE = { 30: .482, 50: .482, 70: .482, stop: .474, fin: .482 }; /* rayon utile, en part du diamètre */

  /* ------------------------------------------------------------------ Vision */
  const VL = 160, VH = 120, FOVY = 48.8, FPX = VH / 2 / Math.tan(FOVY / 2 * PI / 180); /* champ du module caméra V2 : 62 x 48,8 degrés */
  const G = 32, SEUIL = .62, MARGE = .05;
  function creerVision() {
    const N = VL * VH, masque = new Uint8Array(N), gros = new Uint8Array(N), lab = new Int32Array(N), pile = new Int32Array(N), rouge = new Float32Array(N), clair = new Float32Array(N);
    const grille = []; for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) grille.push([(i + .5) / G * 2 - 1, (j + .5) / G * 2 - 1]);
    const bil = (f, x, y) => { x = borne(x, 0, VL - 1.001); y = borne(y, 0, VH - 1.001); const i = x | 0, j = y | 0, a = x - i, b = y - j, k = j * VL + i; return (f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + VL] * (1 - a) + f[k + VL + 1] * a) * b; };
    /* Gabarits : le même dessin que le panneau, réduit à 26 pixels puis remis à 32, en gardant la voie la plus sombre des trois couleurs. */
    const gabarits = TYPES.map((t) => {
      const S = 208, c = document.createElement('canvas'); c.width = c.height = S; dessinerPanneau(c.getContext('2d'), t, S, '#000'); const p = document.createElement('canvas'), n = 26; p.width = p.height = n; const x = p.getContext('2d', { willReadFrequently: true }), m = S * (.5 - ROUGE[t]); x.imageSmoothingQuality = 'high'; x.drawImage(c, m, m, S - 2 * m, S - 2 * m, 0, 0, n, n);
      const d = x.getImageData(0, 0, n, n).data, v = (i, j) => { const k = (borne(j, 0, n - 1) * n + borne(i, 0, n - 1)) * 4; return Math.min(d[k], d[k + 1], d[k + 2]); }, val = new Float32Array(G * G);
      grille.forEach(([u, w], q) => { const X = (u + 1) / 2 * n - .5, Y = (w + 1) / 2 * n - .5, i = Math.floor(X), j = Math.floor(Y), a = X - i, b = Y - j; val[q] = (v(i, j) * (1 - a) + v(i + 1, j) * a) * (1 - b) + (v(i, j + 1) * (1 - a) + v(i + 1, j + 1) * a) * b; });
      const rm = t === 'stop' ? .9 : t === 'fin' ? .94 : .74, dans = []; grille.forEach(([u, w], q) => { if (u * u + w * w < rm * rm) dans.push(q); }); let mo = 0, no = 0; dans.forEach((q) => { mo += val[q]; }); mo /= dans.length; const z = new Float32Array(dans.length); dans.forEach((q, i) => { z[i] = val[q] - mo; no += z[i] * z[i]; }); return { t, val, dans, z, no: Math.sqrt(no) };
    });
    /* Régions connexes du masque (bit), en reliant les pixels voisins de moins de `lien`. */
    function regions(bit, lien) {
      gros.fill(0); for (let j = 0; j < VH; j++) for (let i = 0; i < VL; i++) if (masque[j * VL + i] === bit) for (let v = Math.max(0, j - lien); v <= Math.min(VH - 1, j + lien); v++) for (let u = Math.max(0, i - lien); u <= Math.min(VL - 1, i + lien); u++) gros[v * VL + u] = 1;
      lab.fill(0); const R = []; let n = 0;
      for (let k0 = 0; k0 < N; k0++) { if (!gros[k0] || lab[k0]) continue; n++; let h = 0; pile[h++] = k0; lab[k0] = n; const r = { x0: VL, x1: -1, y0: VH, y1: -1, aire: 0, somme: 0, bit };
        while (h) { const k = pile[--h], i = k % VL, j = (k / VL) | 0; if (masque[k] === bit) { r.aire++; r.somme += bit === 1 ? rouge[k] : clair[k]; if (i < r.x0) r.x0 = i; if (i > r.x1) r.x1 = i; if (j < r.y0) r.y0 = j; if (j > r.y1) r.y1 = j; } if (i > 0 && gros[k - 1] && !lab[k - 1]) { lab[k - 1] = n; pile[h++] = k - 1; } if (i < VL - 1 && gros[k + 1] && !lab[k + 1]) { lab[k + 1] = n; pile[h++] = k + 1; } if (j > 0 && gros[k - VL] && !lab[k - VL]) { lab[k - VL] = n; pile[h++] = k - VL; } if (j < VH - 1 && gros[k + VL] && !lab[k + VL]) { lab[k + VL] = n; pile[h++] = k + VL; } }
        if (r.aire >= 14) R.push(r); }
      return R.sort((p, q) => q.aire - p.aire);
    }
    /* Forme : 48 rayons partent du bord vers le centre. Un cercle donne un rayon constant, un octogone une ondulation à huit bosses. */
    const K = 48, CO = [], SI = [], OCT = []; for (let k = 0; k < K; k++) { const t = k / K * 2 * PI; CO.push(Math.cos(t)); SI.push(Math.sin(t)); const u = ((t + PI / 8) % (PI / 4) + PI / 4) % (PI / 4) - PI / 8; OCT.push(1 / Math.cos(u)); } const mo8 = OCT.reduce((s, v) => s + v, 0) / K; OCT.forEach((v, k) => { OCT[k] = v / mo8; });
    function forme(r) {
      r.l = r.x1 - r.x0 + 1; r.h = r.y1 - r.y0 + 1; r.cx = (r.x0 + r.x1) / 2; r.cy = (r.y0 + r.y1) / 2; r.rx = r.l / 2; r.ry = r.h / 2; r.etat = 'refus';
      if (r.l < 9 || r.h < 9) { r.motif = 'trop petite'; return false; } if (r.x0 < 1 || r.y0 < 1 || r.x1 > VL - 2 || r.y1 > VH - 2) { r.motif = 'coupée par le bord'; return false; }
      const f = r.bit === 1 ? rouge : clair, ref = r.somme / r.aire * (r.bit === 1 ? .5 : .74), ra = []; let mo = 0;
      for (let k = 0; k < K; k++) { let av = 0, t = 1.36, trouve = 0; for (; t > .4; t -= .05) { const v = bil(f, r.cx + CO[k] * r.rx * t, r.cy + SI[k] * r.ry * t); if (v >= ref) { trouve = av < v && t < 1.35 ? t + .05 * (v - ref) / (v - av) : t; break; } av = v; } ra.push(trouve || .4); }
      /* Les six rayons les plus écartés de la médiane sont oubliés : une barre noire ou une branche peut couper le bord. */
      const med = ra.slice().sort((p, q) => p - q)[K / 2], ok = [...ra.keys()].sort((p, q) => Math.abs(ra[p] - med) - Math.abs(ra[q] - med)).slice(0, K - 6); let mm = 0; ok.forEach((k) => { mo += ra[k]; mm += OCT[k]; }); mo /= ok.length; mm /= ok.length; r.profil = ra.map((v) => v / mo);
      let ec = 0, eo = 0; ok.forEach((k) => { const v = ra[k] / mo; ec += (v - 1) ** 2; eo += (v - OCT[k] / mm) ** 2; }); r.ec = Math.sqrt(ec / ok.length); r.eo = Math.sqrt(eo / ok.length);
      let pl = 0, n = 0; if (r.bit === 1) for (let j = r.y0; j <= r.y1; j++) for (let i = r.x0; i <= r.x1; i++) { const u = (i - r.cx) / r.rx, w = (j - r.cy) / r.ry; if (u * u + w * w < .42) { n++; pl += masque[j * VL + i] === 1 ? 1 : 0; } } r.plein = n ? pl / n : 0;
      const e = Math.min(r.ec, r.eo); r.ecart = e; const pr = r.l / r.h; if (e > .06 || pr < .66 || pr > 1.3) { r.motif = 'pas ronde'; return false; } const g = r.bit === 1 && r.plein > .15 ? 'octogone' : 'cercle'; r.forme = g; const kk = g === 'octogone' ? mo / mo8 : mo; r.rx *= kk; r.ry *= kk; r.Z = FPX * DIAM * ROUGE[g === 'octogone' ? 'stop' : '30'] / r.ry; r.etat = 'forme'; return true;
    }
    /* Lecture : corrélation de la région, ramenée à 32 x 32, avec chaque gabarit permis par la forme. Petits décalages essayés pour absorber l'erreur de cadrage. */
    const val = new Float32Array(G * G);
    function lire(r) {
      const permis = gabarits.filter((g) => (r.bit === 2 ? g.t === 'fin' : r.forme === 'octogone' ? g.t === 'stop' : g.t !== 'stop' && g.t !== 'fin')); r.scores = {}; r.norme = new Float32Array(G * G);
      for (const e of [.95, 1, 1.05]) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        for (let q = 0; q < G * G; q++) val[q] = bil(clair, r.cx + (grille[q][0] * e + dx * .045) * r.rx, r.cy + (grille[q][1] * e + dy * .045) * r.ry);
        for (const g of permis) { const n = g.dans.length; let m = 0; for (let i = 0; i < n; i++) m += val[g.dans[i]]; m /= n; let s = 0, v = 0; for (let i = 0; i < n; i++) { const d = val[g.dans[i]] - m; s += d * g.z[i]; v += d * d; } const c = v > 1e-6 ? s / Math.sqrt(v) / g.no : 0; if (c > (r.scores[g.t] == null ? -1 : r.scores[g.t])) { r.scores[g.t] = c; if (c > (r.score || -1)) { r.score = c; r.type = g.t; r.norme.set(val); } } }
      }
      let second = 0; for (const t in r.scores) if (t !== r.type) second = Math.max(second, r.scores[t]); r.lu = r.score >= SEUIL && r.score - second >= MARGE; r.etat = 'retenue'; return r;
    }
    function analyser(px) {
      let vmax = 0; const h = new Uint32Array(256);
      for (let k = 0, p = 0; k < N; k++, p += 4) {
        const r = px[p], v = px[p + 1], b = px[p + 2], M = Math.max(r, v, b), m = Math.min(r, v, b), d = M - m; clair[k] = m; rouge[k] = Math.max(0, r - Math.max(v, b) - .6 * Math.abs(v - b)); h[m]++;
        /* Teinte entre -20 et +14 degrés autour du rouge pur, saturation au-dessus de 0,45, valeur au-dessus de 0,16. */
        const t = d ? (v - b) / d * 60 : 0; masque[k] = r === M && M > 40 && d > .45 * M && t > -20 && t < 14 ? 1 : 0;
      }
      for (let s = 0, i = 255; i > 0; i--) { s += h[i]; if (s > N * .015) { vmax = i; break; } } for (let k = 0, p = 0; k < N; k++, p += 4) { const M = Math.max(px[p], px[p + 1], px[p + 2]); if (!masque[k] && clair[k] > 60 && clair[k] > .72 * vmax && M - clair[k] < .34 * M) masque[k] = 2; }
      const Rr = regions(1, 1), res = { masque, regions: Rr, retenue: null }; let bon = null; for (const r of Rr) if (forme(r) && !bon) bon = r;
      if (!bon) { const Rb = regions(2, 2).slice(0, 8); for (const r of Rb) if (forme(r)) { lire(r); if (r.score > .55) { bon = r; res.regions = Rr.concat(r); break; } } } else lire(bon);
      if (bon) res.retenue = bon; return res;
    }
    return { analyser, gabarits };
  }

  /* ------------------------------------------------------------------ Outils de géométrie */
  /* Réunit tous les maillages d'un groupe par matière : un appel de dessin par matière. */
  function fusionner(T, g) {
    g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), lots = new Map();
    g.traverse((o) => { if (!o.isMesh || !o.visible) return; const q = o.geometry.clone(); q.applyMatrix4(inv.clone().multiply(o.matrixWorld)); const n = q.attributes.position.count; for (const k in q.attributes) if (!['position', 'normal', 'uv', 'color'].includes(k)) q.deleteAttribute(k); if (!q.attributes.uv) q.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(n * 2), 2)); if (o.material.vertexColors) { if (!q.attributes.color) q.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3)); } else q.deleteAttribute('color'); q.morphAttributes = {}; q.clearGroups(); if (!q.index) q.setIndex([...Array(n).keys()]); if (!lots.has(o.material)) lots.set(o.material, []); lots.get(o.material).push(q); });
    const r = new T.Group(); lots.forEach((l, m) => { const q = l.length > 1 ? T.mergeGeometries(l) : l[0]; r.add(new T.Mesh(q, m)); }); return r;
  }
  /* Circuit : un polygone aux coins arrondis, parcouru à l'abscisse s. */
  function chemin(P) {
    const n = P.length, seg = [], u = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    const coins = P.map((p, i) => { const d1 = u(P[(i + n - 1) % n], p), d2 = u(p, P[(i + 1) % n]), th = Math.atan2(d1[0] * d2[1] - d1[1] * d2[0], d1[0] * d2[0] + d1[1] * d2[1]), t = p[2] * Math.tan(Math.abs(th) / 2); return { a: [p[0] - d1[0] * t, p[1] - d1[1] * t], b: [p[0] + d2[0] * t, p[1] + d2[1] * t], d1, d2, th, r: p[2] }; });
    let s = 0; for (let i = 0; i < n; i++) { const c = coins[i], e = coins[(i + 1) % n], l = Math.hypot(e.a[0] - c.b[0], e.a[1] - c.b[1]); seg.push({ s, l, o: c.b, d: c.d2, k: 0 }); s += l; const la = Math.abs(e.th) * e.r; seg.push({ s, l: la, o: e.a, d: e.d1, k: Math.sign(e.th) / e.r }); s += la; }
    const L = s; const au = (q) => { q = ((q % L) + L) % L; let g = seg[0]; for (const x of seg) if (x.s <= q) g = x; const v = q - g.s; if (!g.k) return { x: g.o[0] + g.d[0] * v, z: g.o[1] + g.d[1] * v, tx: g.d[0], tz: g.d[1], k: 0 }; const a = v * g.k, c = Math.cos(a), w = Math.sin(a), R = 1 / g.k; return { x: g.o[0] + (g.d[0] * w - g.d[1] * (1 - c)) * R, z: g.o[1] + (g.d[1] * w + g.d[0] * (1 - c)) * R, tx: g.d[0] * c - g.d[1] * w, tz: g.d[1] * c + g.d[0] * w, k: g.k }; };
    return { L, au, seg, droite: (q, o) => { const p = au(q); return [p.x - p.tz * o, p.z + p.tx * o, p]; } };
  }
  function ruban(T, ch, o1, o2, y, s0, s1, m) {
    const n = Math.max(1, Math.ceil((s1 - s0) / .11)), P = [], N = [], U = [], I = []; for (let i = 0; i <= n; i++) { const s = s0 + (s1 - s0) * i / n, a = ch.droite(s, o1), b = ch.droite(s, o2); P.push(a[0], y, a[1], b[0], y, b[1]); N.push(0, 1, 0, 0, 1, 0); U.push(o1 / 2, s / 2, o2 / 2, s / 2); if (i < n) { const k = i * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); const v = new T.Vector3(P[3] - P[0], 0, P[5] - P[2]).cross(new T.Vector3(P[6] - P[0], 0, P[8] - P[2])); if (v.y < 0) for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } g.setIndex(I); return new T.Mesh(g, m);
  }

  /* ------------------------------------------------------------------ Le véhicule. Avant vers +z, roues au sol à y = 0. 1 unité = 100 mm. */
  const EMPATTEMENT = .8, VOIE = .67, LENTILLE = [.045, 1.2, 1.17];
  function vehicule(a) {
    const T = a.T, bas = new T.Group(), haut = new T.Group(), fils = new T.Group(), roues = [], P = window.Pieces, pose = (o, p, x, y, z, ry) => { o.position.set(x, y, z); if (ry) o.rotation.y = ry; p.add(o); return o; };
    const plaque = a.mat.plastique(0xaeb4ae, { roughness: .42 }), laiton = a.mat.metal(0xc8a24e, { roughness: .35 }), noir = a.mat.plastique(0x26292a, { roughness: .6 }), Y1 = .44, Y2 = .735, E = .03;
    /* Deux platines découpées au laser : contour arrondi, fentes et perçages. */
    const contour = (l, p, r) => { const s = new T.Shape(), x = l / 2, z = p / 2, c = .16; s.moveTo(-x + r, -z); s.lineTo(x - r, -z); s.quadraticCurveTo(x, -z, x, -z + r); s.lineTo(x, z - c); s.lineTo(x - c, z); s.lineTo(-x + c, z); s.lineTo(-x, z - c); s.lineTo(-x, -z + r); s.quadraticCurveTo(-x, -z, -x + r, -z); return s; };
    const fente = (s, x, z, l, e, v) => { const p = new T.Path(), h = l / 2 - e / 2; if (v) { p.absarc(x, z + h, e / 2, 0, PI, false); p.absarc(x, z - h, e / 2, PI, 2 * PI, false); } else { p.absarc(x + h, z, e / 2, -PI / 2, PI / 2, false); p.absarc(x - h, z, e / 2, PI / 2, PI * 1.5, false); } p.closePath(); s.holes.push(p); };
    const platine = (y, trous) => { const s = contour(1.04, 2.34, .12); trous(s); const m = a.extrusion(s, E, plaque, { bevelSize: .004, bevelThickness: .004, bevelSegments: 1, curveSegments: 8 }); m.rotation.x = PI / 2; m.position.y = y + E; return m; };
    bas.add(platine(Y1, (s) => { [-.4, .4].forEach((x) => { fente(s, x, 1, .22, .04, true); fente(s, x, -1, .22, .04, true); }); fente(s, 0, 1.02, .4, .05); fente(s, 0, -1.02, .4, .05); }));
    haut.add(platine(Y2, (s) => { [-.36, .36].forEach((x) => { fente(s, x, .98, .2, .04, true); }); [-.3, 0, .3].forEach((x) => fente(s, x, -1.09, .16, .034)); fente(s, .44, -.28, .3, .05, true); fente(s, -.45, -.28, .3, .05, true); fente(s, .4, .4, .5, .04, true); }));
    /* Entretoises hexagonales et vis */
    [[-.44, .92], [.44, .92], [-.44, -.98], [.44, -.98], [-.46, 0], [.46, 0]].forEach(([x, z]) => { const h = Y2 - Y1 - E, c = new T.Mesh(new T.CylinderGeometry(.03, .03, h, 6), laiton); c.position.set(x, Y1 + E + h / 2, z); bas.add(c); }); haut.add(pose(P.vis(a, { d: 3, positions: [[-.44, 0, .92], [.44, 0, .92], [-.44, 0, -.98], [.44, 0, -.98], [-.46, 0, 0], [.46, 0, 0]] }), haut, 0, Y2 + E, 0));
    /* Quatre motoréducteurs, leurs équerres et les roues */
    const moteurs = []; [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([c, v]) => { const m = pose(P.moteurTT(a), bas, c * .42, .2125, v * (EMPATTEMENT - .192), v > 0 ? 0 : PI); moteurs.push(m); const q = a.boite(.03, .2, .16, a.mat.metal(0xaab0b1), .004); q.position.set(c * .305, Y1 - .1, v * .72); bas.add(q); const r = P.roueTT(a); r.position.set(c * VOIE, 0, v * EMPATTEMENT); if (c < 0) r.rotation.y = PI; r.userData.cote = c; roues.push(r); });
    /* Batterie USB pour la carte, entre les deux platines */
    const bat = new T.Group(), bl = a.boite(.62, .15, 1.12, a.mat.plastique(0x39424a, { roughness: .45 }), .045); bl.position.y = .075; bat.add(bl); const pr = a.boite(.5, .09, .012, a.mat.mat(0x181b1d), .003); pr.position.set(0, .075, -.557); bat.add(pr); [-.12, .12].forEach((x) => { const u = a.boite(.14, .06, .02, a.mat.metal(0xb9c0c2), .004); u.position.set(x, .075, -.558); bat.add(u); }); for (let i = 0; i < 4; i++) { const d = a.boite(.012, .012, .012, a.mat.plastique(0xdfe6e2), .002); d.position.set(.309, .1, -.36 + i * .05); bat.add(d); } const sg = a.boite(.64, .012, .05, a.mat.mat(0x1b1d1c), .003), sg2 = sg.clone(); sg.position.set(0, .152, .3); sg2.position.set(0, .152, -.24); bat.add(sg, sg2); pose(bat, bas, 0, Y1 + E, .02);
    /* Raspberry Pi 4, tourné : USB vers l'arrière, broches GPIO sur le côté droit */
    const yh = Y2 + E, pi = pose(P.raspberryPi4(a, { entretoises: 6 }), haut, -.12, yh, .44, PI / 2), pont = pose(P.l298n(a, { entretoises: 5 }), haut, 0, yh, -.36), piles = pose(P.coupleurPiles(a, { n: 2 }), haut, 0, yh, -.87);
    /* Support de caméra : équerre boulonnée, module vissé dessus, nappe jusqu'au connecteur de la carte */
    const eq = a.mat.plastique(0x2b2f31, { roughness: .7 }), xc = LENTILLE[0], pied = a.boite(.36, .035, .22, eq, .008); pied.position.set(xc, yh + .0175, 1.0); haut.add(pied); [-1, 1].forEach((s) => { const j = a.boite(.035, .56, .09, eq, .008); j.position.set(xc + s * .105, yh + .28, 1.045); haut.add(j); const n = new T.Shape(); n.moveTo(0, 0); n.lineTo(-.12, 0); n.lineTo(0, .2); n.closePath(); const e = a.extrusion(n, .02, eq, { bevelEnabled: false }); e.rotation.y = PI / 2; e.rotation.y = -PI / 2; e.position.set(xc + s * .105 + .01, yh + .03, 1.0); haut.add(e); }); haut.add(pose(P.vis(a, { d: 3, positions: [[-.14, 0, -.02], [.14, 0, -.02]] }), haut, xc, yh + .035, .95));
    const yCam = LENTILLE[1] - .122, csi = pi.userData.ancres.CSI.clone().applyMatrix4(new T.Matrix4().makeRotationY(PI / 2)).add(pi.position), zc = 1.078, ruban2 = [[xc, yCam + .012, zc - .03], [xc, yCam - .03, zc - .045], [xc, yCam - .09, zc - .16], [xc * .8 + csi.x * .2, yCam - .12, .82], [csi.x, csi.y + .16, csi.z + .16], [csi.x, csi.y + .09, csi.z + .02], [csi.x, csi.y - .015, csi.z]];
    const cam = pose(P.cameraPi(a, { pose: 'debout', nappe: false }), haut, xc, yCam, zc); fils.add(P.nappe(a, ruban2, { epaisseur: .25 }), P.nappe(a, [[csi.x, csi.y + .035, csi.z + .008], [csi.x, csi.y - .016, csi.z]], { largeur: 16.2, epaisseur: .5, couleur: 0x2f6cc4 })); haut.add(pose(P.vis(a, { d: 2, positions: [[-.105, .02, 0], [.105, .02, 0]] }), haut, xc, yCam + .1, zc + .01));
    /* Câblage : moteurs vers le pont, pont vers la carte, alimentations */
    const g = new T.Group(); g.add(bas, haut); const at = (p, n) => P.prise(p, n, g), f = [];
    [[0, 'OUT1', 'OUT2'], [2, 'OUT1', 'OUT2'], [1, 'OUT3', 'OUT4'], [3, 'OUT3', 'OUT4']].forEach(([i, p, q]) => [['+', p, 0xc22a26], ['-', q, 0x25282a]].forEach(([b, o, c], j) => { const A = at(pont, o), B = at(moteurs[i], b), s = Math.sign(A.x), e = (i > 1 ? -.03 : .03) + j * .03; f.push([[A, [A.x + s * .1, A.y - .02, A.z + e], [s * (.555 + j * .02), Y2 + .03, A.z + e * 2], [s * (.545 + j * .02), Y1 + .06, -.02 + e], [s * .5, .37, e * 1.5], [B.x, B.y + .02, B.z * .6], B], c, { bouts: 'nu', r: .75 }]); }));
    ['ENA', 'IN1', 'IN2', 'IN3', 'IN4', 'ENB'].forEach((n, i) => f.push([[at(pi, ['P33', 'P11', 'P13', 'P15', 'P16', 'P32'][i]), at(pont, n)], [0xe8b21e, 0x2f8f4e, 0x2c62c9, 0xe9ebe6, 0xd9772b, 0x7a4fa3][i], { hauteur: .08 + i * .012, tension: .7 }])); f.push([[at(pi, 'P39'), [-.47, yh + .3, -.02], [-.36, yh + .16, -.1], at(pont, 'GND')], 0x25282a, { bouts: ['femelle', 'nu'] }]);
    const pp = at(piles, '+'), pm = at(piles, '-'), v12 = at(pont, '12V'), gnd = at(pont, 'GND'); f.push([[pp, [-.46, yh + .1, -.72], [-.43, yh + .05, -.3], [-.3, yh + .06, -.08], v12], 0xc22a26, { bouts: 'nu', r: .9 }], [[pm, [-.42, yh + .16, -.68], [-.385, yh + .06, -.3], [-.22, yh + .05, -.05], gnd], 0x25282a, { bouts: 'nu', r: .9 }]); fils.add(P.faisceau(a, f));
    const uc = at(pi, 'USBC'), pl = a.boite(.16, .055, .11, noir, .02); pl.position.set(uc.x + .1, uc.y, uc.z); const ub = a.boite(.12, .05, .2, noir, .015); ub.position.set(.12, Y1 + E + .075, -.63); fils.add(pl, ub, a.cable([[uc.x + .17, uc.y, uc.z], [.42, uc.y + .01, uc.z - .03], [.565, uc.y - .1, uc.z - .12], [.575, Y1 + .2, uc.z - .3], [.56, Y1 + .1, -.3], [.46, Y1 + .1, -.66], [.24, Y1 + .1, -.82], [.12, Y1 + E + .075, -.73]], 0x232627, .02)); g.add(fils);
    return { g, bas, haut, fils, roues, pi, pont, piles, cam, bat, moteurs, Y2 };
  }

  /* ------------------------------------------------------------------ Un panneau posé : disque, bride, tube et platine boulonnée */
  function fabriquePanneaux(a) {
    const T = a.T, R = DIAM / 2, acier = a.mat.metal(0xa9b0b1, { roughness: .45, metalness: .7 }), dos = a.mat.metal(0x9ba2a3, { roughness: .55, metalness: .6 }), tex = {}, faces = {}; TYPES.forEach((t) => { tex[t] = a.texture(256, 256, (x, l) => dessinerPanneau(x, t, l, t === 'stop' ? '#f6f6f2' : '#e9e9e4')); faces[t] = new T.MeshStandardMaterial({ map: tex[t], roughness: .5, metalness: 0, color: 0xf2f2f2 }); });
    const oct = new T.Shape(); for (let i = 0; i < 8; i++) { const t = PI / 8 + i * PI / 4, r = R / Math.cos(PI / 8); i ? oct.lineTo(r * Math.cos(t), r * Math.sin(t)) : oct.moveTo(r * Math.cos(t), r * Math.sin(t)); } oct.closePath(); const rond = new T.Shape(); rond.absarc(0, 0, R, 0, 2 * PI, false);
    const face = (s) => { const g = new T.ShapeGeometry(s, 40), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / DIAM + .5, p.getY(i) / DIAM + .5); return g; }, tole = (s) => new T.ExtrudeGeometry(s, { depth: .022, bevelEnabled: true, bevelSize: .004, bevelThickness: .004, bevelSegments: 1, curveSegments: 40 });
    const GF = { rond: face(rond), oct: face(oct) }, GT = { rond: tole(rond), oct: tole(oct) }; const mat = new T.Group(), H = 1.32; const tube = a.cyl(.032, H + .1, acier, 'y', 20); tube.position.set(0, (H + .1) / 2, -.075); const pl = a.boite(.42, .035, .42, acier, .006); pl.position.set(0, .0175, -.075); const bague = a.cyl(.055, .07, acier, 'y', 20); bague.position.set(0, .07, -.075); mat.add(tube, pl, bague, (() => { const v = Pieces.vis(a, { d: 4, rondelle: true, positions: [[-.15, .035, -.225], [.15, .035, -.225], [-.15, .035, .075], [.15, .035, .075]] }); return v; })()); [-.17, .17].forEach((y) => { const c = a.boite(.16, .05, .03, acier, .006); c.position.set(0, H + y, -.045); const d = a.boite(.1, .05, .09, acier, .012); d.position.set(0, H + y, -.085); mat.add(c, d); }); const pied = fusionner(T, mat);
    return (type) => { const g = new T.Group(), f = new T.Mesh(GF.rond, faces[type]), t = new T.Mesh(GT.rond, dos); f.position.set(0, H, .0305); t.position.set(0, H, 0); g.add(pied.clone(), t, f); g.userData = { centre: new T.Vector3(0, H, .03), regler(n) { g.userData.type = n; f.geometry = n === 'stop' ? GF.oct : GF.rond; t.geometry = n === 'stop' ? GT.oct : GT.rond; f.material = faces[n]; } }; g.userData.regler(type); return g; };
  }

  /* ------------------------------------------------------------------ Courbe de vitesse en direct */
  function courbeVitesse(hote, duree) {
    if (!hote) return { ajouter() {}, dessiner() {} };
    const svg = document.createElementNS(SVG, 'svg'), el = (t, o, p, s) => { const e = document.createElementNS(SVG, t); for (const k in o) e.setAttribute(k, o[k]); if (s != null) e.textContent = s; (p || svg).append(e); return e; }; hote.textContent = ''; hote.append(svg);
    const fixe = el('g', {}), mobile = el('g', {}), cons = el('path', { fill: 'none', class: 'cons' }), vit = el('path', { fill: 'none', class: 'vit' }), tc = el('text', { class: 'bout' }, svg, 'consigne'), tv = el('text', { class: 'bout fort' }, svg, 'vitesse'), pts = [], ev = []; let L = 0, H = 0, D = 6, Dmax = duree; const B = 22, HT = 30, Gx = 34;
    const Y = (v) => HT + (H - HT - B) * (1 - v / 3.2), X = (t, T0) => Gx + (L - Gx - 84) * (1 - (T0 - t) / D);
    function taille() { const l = hote.clientWidth, h = hote.clientHeight; if (!l || !h) return; L = l; H = h; Dmax = l < 600 ? 12 : duree; D = Math.min(D, Dmax); svg.setAttribute('viewBox', `0 0 ${L} ${H}`); fixe.textContent = ''; [[0, '0'], [1.2, '12'], [2, '20'], [2.8, '28']].forEach(([v, t]) => { el('line', { x1: Gx, x2: L - 84, y1: Y(v), y2: Y(v), class: 'fil' }, fixe); el('text', { x: Gx - 8, y: Y(v) + 4, 'text-anchor': 'end' }, fixe, t); }); el('text', { x: 0, y: 12 }, fixe, 'cm/s'); [D, D / 2].forEach((s) => el('text', { x: X(-s, 0), y: H - 4, 'text-anchor': s === D ? 'start' : 'middle' }, fixe, '\u2212' + s + '\u00a0s')); el('text', { x: L - 84, y: H - 4, 'text-anchor': 'end' }, fixe, 'maintenant'); if (pts.length) dessiner(); }
    function dessiner() {
      if (!L || !pts.length) return; const T0 = pts[pts.length - 1][0]; let c = '', v = '', yp = null; pts.forEach(([t, k, s], i) => { const x = X(t, T0).toFixed(1), y = Y(k).toFixed(1); c += i ? (y !== yp ? `H${x}V${y}` : i === pts.length - 1 ? `H${x}` : '') : `M${x} ${y}`; yp = y; v += (i ? 'L' : 'M') + x + ' ' + Y(s).toFixed(1); }); cons.setAttribute('d', c); vit.setAttribute('d', pts.length > 1 ? v : v + 'h.01');
      const d = pts[pts.length - 1]; let yc = Y(d[1]), yv = Y(d[2]); if (Math.abs(yc - yv) < 17) { const m = (yc + yv) / 2, s = d[1] >= d[2] ? 1 : -1; yc = m - 8.5 * s; yv = m + 8.5 * s; } const bas = H - B + 2, dep = Math.max(yc, yv) - bas; if (dep > 0) { yc -= dep; yv -= dep; } tc.setAttribute('x', L - 76); tv.setAttribute('x', L - 76); tc.setAttribute('y', yc + 4); tv.setAttribute('y', yv + 4);
      mobile.textContent = ''; let xp = -99; ev.forEach(([t, n]) => { const x = X(t, T0); if (x < Gx + 6) return; el('line', { x1: x, x2: x, y1: HT - 6, y2: Y(0), class: 'lu' }, mobile); const w = String(n).length * 4; if (x - w > xp) el('text', { x, y: 14, 'text-anchor': 'middle', class: 'fort' }, mobile, n); xp = Math.max(xp, x + w + 5); });
    }
    const o = new ResizeObserver(taille); o.observe(hote); taille();
    return { ajouter(t, c, v) { pts.push([t, c, v]); if (D < Dmax && t - pts[0][0] > D) { D *= 2; taille(); } while (pts.length && t - pts[0][0] > D) pts.shift(); while (ev.length && t - ev[0][0] > D) ev.shift(); }, evenement(t, n) { ev.push([t, n]); }, dessiner, detruire() { o.disconnect(); } };
  }

  /* ------------------------------------------------------------------ Scène principale */
  const LUMIERES = {
    jour: { pos: [-6, 12, 7], force: 2.2, couleur: 0xfff6e8, env: .7, expo: .98, mur: .16, fenetre: 0, ombre: .26 },
    contre: { pos: [13, 5.2, -1.5], force: 3.2, couleur: 0xffe0b0, env: .2, expo: 1.25, mur: .09, fenetre: 9, ombre: .34 },
    penombre: { pos: [-6, 9, -5], force: .045, couleur: 0xbfd0ff, env: .009, expo: 14, mur: .0016, fenetre: 0, ombre: .3 }
  };
  Atelier.definir(NOM + '-principale', function (a) {
    const T = a.T, plateau = a.hote.closest('.plateau'), $ = (n) => plateau.querySelector('[data-lp="' + n + '"]'), V3 = (x, y, z) => new T.Vector3(x, y, z);
    const ch = chemin([[-4.4, 2.9, 1.9], [4.4, 2.9, 2], [4.4, -2.9, 2], [-.6, -2.9, 2.4], [-4.4, -.2, 1.7]]), dec = new T.Group();

    /* Support : panneau de contreplaqué posé, carton gris collé dessus */
    const BX = 12.7, BZ = 9.8, plis = a.texture(512, 32, (x, l, h) => { const c = ['#c79a63', '#a87a48', '#d2a870', '#a47643', '#cda16a']; for (let i = 0; i < 5; i++) { x.fillStyle = c[i]; x.fillRect(0, i * h / 5, l, h / 5 + 1); } x.globalAlpha = .16; for (let i = 0; i < 240; i++) { x.fillStyle = i % 2 ? '#5d3d1c' : '#f0d3a4'; x.fillRect((i * 97) % l, (i * 41) % h, 10 + (i * 13) % 34, 1); } }); plis.wrapS = T.RepeatWrapping; plis.repeat.set(3, 1);
    const bord = a.mat.mat(0xffffff, { map: plis, color: 0xd8d8d8 }), dessus = a.mat.mat(0x868c80), socle = new T.Mesh(new T.BoxGeometry(BX, .24, BZ), [bord, bord, dessus, dessus, bord, bord]); socle.position.y = -.12; dec.add(socle);
    a.sol({ y: -.24, opacite: .26 });

    /* Chaussée, marquage, bordures */
    const grain = a.texture(256, 256, (x, l, h) => { x.fillStyle = '#6a6f70'; x.fillRect(0, 0, l, h); const r = a.hasard(5); for (let i = 0; i < 5200; i++) { const v = 78 + r() * 66 | 0; x.fillStyle = `rgba(${v},${v + 3},${v + 4},.5)`; x.fillRect(r() * l, r() * h, 1.5, 1.5); } }); grain.wrapS = grain.wrapT = T.RepeatWrapping;
    const enrobe = a.mat.mat(0xb4b8b8, { map: grain }), blanc = a.mat.mat(0xe4e5df, { roughness: .75 }); dec.add(ruban(T, ch, -1.04, 1.04, .008, 0, ch.L, enrobe));
    const marques = new T.Group(); marques.add(ruban(T, ch, -.93, -.88, .013, 0, ch.L, blanc), ruban(T, ch, .88, .93, .013, 0, ch.L, blanc)); const sX = (x) => x - ch.seg[0].o[0], sLigne = sX(1.42), rect = (s0, s1, o1, o2) => marques.add(ruban(T, ch, o1, o2, .013, s0, s1, blanc)); rect(sLigne, sLigne + .14, -.8, .8); for (let i = 0; i < 6; i++) rect(sLigne + .34, sLigne + 1.06, -.78 + i * .275, -.78 + i * .275 + .165);
    const fleche = (s) => { const p = ch.au(s), f = new T.Shape(); [[-.035, -.42], [.035, -.42], [.035, .08], [.12, .08], [0, .42], [-.12, .08], [-.035, .08]].forEach((q, i) => (i ? f.lineTo(q[0], q[1]) : f.moveTo(q[0], q[1]))); const m = new T.Mesh(new T.ShapeGeometry(f), blanc); m.rotation.set(-PI / 2, 0, Math.atan2(-p.tx, -p.tz)); m.rotation.order = 'YXZ'; m.rotation.set(-PI / 2, Math.atan2(-p.tx, -p.tz), 0); m.position.set(p.x, .014, p.z); marques.add(m); }; [ch.seg[0].s + .7, ch.seg[2].s + .9, ch.seg[4].s + 1.2, ch.seg[6].s + 1.5].forEach(fleche);
    dec.add(fusionner(T, marques));
    const nb = Math.round(ch.L / .42), gb = new T.RoundedBoxGeometry(.13, .1, 1, 2, .02), ib = new T.InstancedMesh(gb, a.mat.mat(0xc9cbc4), nb * 2), M = new T.Matrix4(), Q = new T.Quaternion(), UP = V3(0, 1, 0), coul = new T.Color(); let n = 0; [-1.105, 1.105].forEach((o) => { for (let i = 0; i < nb; i++) { const p = ch.droite(i * ch.L / nb, o), q = ch.droite((i + 1) * ch.L / nb, o), l = Math.hypot(q[0] - p[0], q[1] - p[1]); M.compose(V3((p[0] + q[0]) / 2, .045, (p[1] + q[1]) / 2), Q.setFromAxisAngle(UP, Math.atan2(q[0] - p[0], q[1] - p[1])), V3(1, 1, l * .97)); ib.setMatrixAt(n, M); ib.setColorAt(n++, coul.setScalar(.88 + ((i * 7) % 5) * .03)); } }); dec.add(ib);

    /* Bâtiments en carton blanc, maison au toit rouge, arbres en mousse */
    const carton = a.mat.mat(0xd0d0c6), bati = new T.Group(), vitres = [], immeuble = (x, z, l, p, h, ry) => { const g = new T.Group(), c = a.boite(l, h, p, carton, .012); c.position.y = h / 2; const t = a.boite(l - .12, .05, p - .12, carton, .01); t.position.y = h + .02; g.add(c, t); g.position.set(x, 0, z); g.rotation.y = ry || 0; bati.add(g); g.updateMatrixWorld(true); const e = Math.max(2, Math.round(h / .42)), n1 = Math.max(2, Math.round(l / .34)), n2 = Math.max(2, Math.round(p / .34)); for (let j = 0; j < e; j++) { const y = (j + .55) * h / e; for (let i = 0; i < n1; i++) [-1, 1].forEach((s) => vitres.push([V3((i + .5) * l / n1 - l / 2, y, s * p / 2).applyMatrix4(g.matrixWorld), g.rotation.y])); for (let i = 0; i < n2; i++) [-1, 1].forEach((s) => vitres.push([V3(s * l / 2, y, (i + .5) * p / n2 - p / 2).applyMatrix4(g.matrixWorld), g.rotation.y + PI / 2])); } };
    immeuble(-5.25, -3.95, 1.5, 1.2, 1.9); immeuble(-3.5, -4.2, 1.35, .95, 1.25); immeuble(-5.55, -2.45, .95, 1.2, 1.1); immeuble(-1.2, .55, 1.5, .95, .85, .12); immeuble(1.7, .55, 1.25, 1.15, 1.15, -.08);
    const maison = new T.Group(), mx = 5.15, mz = -3.75, ml = 1.15, mp = 1.0, mh = .62; const corps = a.boite(mp, mh, ml, carton, .012); corps.position.y = mh / 2; const pign = new T.Shape(); pign.moveTo(-mp / 2, 0); pign.lineTo(mp / 2, 0); pign.lineTo(0, .46); pign.closePath(); const pg = a.extrusion(pign, ml - .02, carton, { bevelEnabled: false }); pg.position.set(0, mh, -ml / 2 + .01); maison.add(corps, pg); const tr = a.mat.mat(0x981a18, { roughness: .8 }), pente = Math.atan2(.46, mp / 2), lt = Math.hypot(.46, mp / 2) + .1; [-1, 1].forEach((s) => { const p = a.boite(lt, .035, ml + .14, tr, .008); p.rotation.z = -s * pente; p.position.set(s * (mp / 4 + .03), mh + .215, 0); maison.add(p); }); const porte = a.boite(.02, .36, .2, a.mat.mat(0x8f9893), .004); porte.position.set(-mp / 2 - .005, .18, .12); maison.add(porte); maison.position.set(mx, 0, mz); maison.rotation.y = 1.42; bati.add(maison); maison.updateMatrixWorld(true); [[-mp / 2, -.28], [mp / 2, -.28], [mp / 2, .3]].forEach(([x, z]) => vitres.push([V3(x, .36, z).applyMatrix4(maison.matrixWorld), PI / 2 + 1.42])); [-.25, .25].forEach((x) => [-1, 1].forEach((c) => vitres.push([V3(x, .36, c * ml / 2).applyMatrix4(maison.matrixWorld), 1.42])));
    dec.add(fusionner(T, bati)); const iv = new T.InstancedMesh(new T.BoxGeometry(.14, .2, .016), a.mat.plastique(0x8b9693, { roughness: .3 }), vitres.length); vitres.forEach(([p, r], i) => { M.compose(p, Q.setFromAxisAngle(UP, r), V3(1, 1, 1)); iv.setMatrixAt(i, M); }); dec.add(iv);
    const arbres = [[-2.35, .1, .9], [-.1, -.75, .8], [.55, -1.2, 1], [-1.0, -1.25, .72], [2.75, -.35, .9], [2.2, -1.25, .75], [.35, 1.35, .62], [-2.3, 1.3, .7], [-4.25, -3.05, .8], [-2.4, -4.45, .72], [5.6, 3.9, .9], [-5.95, -1.2, .68], [3.55, -4.45, .72], [-5.9, 4.3, .8]], ho = a.hasard(11), it = new T.InstancedMesh(new T.CylinderGeometry(.025, .035, 1, 8), a.mat.mat(0x8a6a48), arbres.length), ho2 = new T.SphereGeometry(.36, 26, 18), pf = ho2.attributes.position; for (let i = 0; i < pf.count; i++) { const x = pf.getX(i), y = pf.getY(i), z = pf.getZ(i), k = 1 + .05 * Math.sin(x * 21 + y * 9) * Math.sin(y * 19 + z * 12) + .035 * Math.sin(z * 31 + x * 17); pf.setXYZ(i, x * k, y * k, z * k); } ho2.computeVertexNormals(); const ifo = new T.InstancedMesh(ho2, a.mat.mat(0x84977a), arbres.length); arbres.forEach(([x, z, k], i) => { M.compose(V3(x, .3 * k, z), Q.identity(), V3(1, .62 * k, 1)); it.setMatrixAt(i, M); M.compose(V3(x, .82 * k, z), Q.setFromAxisAngle(UP, ho() * 6), V3(k, k * 1.08, k)); ifo.setMatrixAt(i, M); ifo.setColorAt(i, coul.setScalar(.86 + ho() * .2)); }); dec.add(it, ifo); a.aj(dec);

    /* Panneaux, chacun tourné vers le point de la chaussée d'où il doit être lu */
    const creerPanneau = fabriquePanneaux(a), panneaux = [['stop', sLigne + .2], ['30', ch.seg[2].s + ch.seg[2].l + .02, .85], ['fin', ch.seg[4].s + ch.seg[4].l * .62], ['70', ch.seg[6].s + ch.seg[6].l * .3], ['50', ch.seg[8].s + ch.seg[8].l + .1]].map(([t, s, av]) => { const g = creerPanneau(t), p = ch.droite(s, 1.52), v = ch.au(s - 3.4), w = [v.x + v.tx * 1.1, v.z + v.tz * 1.1]; if (av) { p[0] += p[2].tx * av; p[1] += p[2].tz * av; s += av; } g.position.set(p[0], 0, p[1]); const a0 = Math.atan2(-p[2].tx, -p[2].tz), a1 = Math.atan2(w[0] - p[0], w[1] - p[1]); g.rotation.y = a0 + ecartAngle(a1 - a0) * .8; a.aj(g); return { g, s, etiq: null }; });

    /* Véhicule */
    const veh = vehicule(a), auto = new T.Group(), rs = veh.roues.map((r) => { const g = new T.Group(); g.position.copy(r.position); g.rotation.copy(r.rotation); const f = fusionner(T, r.userData.roue); f.position.copy(r.userData.roue.position); g.add(f); g.userData = { roue: f, cote: r.userData.cote }; return g; }); veh.g.updateMatrixWorld(true); auto.add(fusionner(T, veh.g), ...rs); a.aj(auto);
    const oeil = new T.PerspectiveCamera(FOVY, VL / VH, .03, 80); oeil.position.set(...LENTILLE); oeil.rotation.y = PI; oeil.layers.enable(1); auto.add(oeil); a.camera.layers.enable(2);

    /* La pièce autour de la table : seule la caméra du véhicule la voit (calque 1). */
    const piece = new T.Group(), mur = new T.MeshBasicMaterial({ color: 0xffffff }), fen = new T.MeshBasicMaterial({ color: 0xffffff }), sombre = new T.MeshBasicMaterial({ color: 0xffffff }), table = new T.Mesh(new T.PlaneGeometry(60, 60), a.mat.mat(0xb98f2a)); table.rotation.x = -PI / 2; table.position.y = -.25; table.receiveShadow = false; const cube = new T.Mesh(new T.BoxGeometry(44, 26, 40), mur); mur.side = T.BackSide; cube.position.y = 6; piece.add(table, cube); [[21.8, 7, -2, .1, 11, 13, fen], [21.7, 7, -2, .1, 11.4, .5, sombre], [21.7, 7, -2, .1, .5, 13.4, sombre], [-6, 1.5, -19.8, 9, 10, .2, sombre], [9, -1, 19.8, 12, 5, .2, sombre], [-21.8, 1, 5, .2, 12, 5, sombre]].forEach(([x, y, z, l, h, p, m]) => { const b = new T.Mesh(new T.BoxGeometry(l, h, p), m); b.position.set(x, y, z); piece.add(b); }); piece.traverse((o) => { o.layers.set(1); o.userData.ombre = false; }); a.scene.add(piece);

    /* Capteur : la scène est rendue en 480 x 360, puis chaque pixel de 160 x 120 en moyenne neuf, avec exposition automatique et bruit. */
    const brut = new T.WebGLRenderTarget(VL * 3, VH * 3, { type: T.HalfFloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter }), capt = new T.WebGLRenderTarget(VL, VH, { minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false }), px = new Uint8Array(VL * VH * 4), camQ = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), sq = new T.Scene();
    const cap = new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { im: { value: brut.texture }, gain: { value: 1 }, graine: { value: 0 }, voile: { value: .035 } }, vertexShader: 'varying vec2 v;void main(){v=vec2(uv.x,1.-uv.y);gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `uniform sampler2D im;uniform float gain,graine,voile;varying vec2 v;
      float h(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      float n(vec2 p){return h(p)+h(p+17.3)+h(p+41.7)+h(p+73.1)-2.;}
      void main(){vec3 c=vec3(0.);for(int j=0;j<3;j++)for(int i=0;i<3;i++)c+=min(texture2D(im,v+(vec2(float(i),float(j))-1.)/vec2(480.,360.)).rgb,vec3(20.));c/=9.;
      vec3 w=vec3(0.);for(int j=0;j<6;j++)for(int i=0;i<8;i++)w+=min(texture2D(im,(vec2(float(i),float(j))+.5)/vec2(8.,6.)).rgb,vec3(20.));c+=voile*w/48.;
      vec2 r=(v-.5)*vec2(1.333,1.);c*=1.-.35*dot(r,r);vec2 g=floor(v*vec2(160.,120.))+graine*vec2(61.7,37.3);vec3 b=vec3(n(g),n(g+211.),n(g+499.));
      c=(c+b*sqrt(4e-7+1.1e-4*c))*gain;c=max(c,0.);c=c/(1.+.16*c);gl_FragColor=vec4(pow(min(c,1.),vec3(.4545)),1.);}` }); sq.add(new T.Mesh(new T.PlaneGeometry(2, 2), cap));
    const vision = creerVision(); let gain = 1, image = 0;
    function voir() {
      const r = a.rendu, auto0 = r.shadowMap.autoUpdate; a.scene.updateMatrixWorld(); r.shadowMap.autoUpdate = false; if (!image) r.shadowMap.needsUpdate = true; cap.uniforms.gain.value = gain; cap.uniforms.graine.value = ++image % 97; r.setRenderTarget(brut); r.setClearColor(0, 1); r.clear(); r.render(a.scene, oeil); r.setRenderTarget(capt); r.render(sq, camQ); r.readRenderTargetPixels(capt, 0, 0, VL, VH, px); r.setRenderTarget(null); r.setClearColor(0, 0); r.shadowMap.autoUpdate = auto0;
      let m = 0; for (let i = 0; i < px.length; i += 16) m += px[i] * .3 + px[i + 1] * .59 + px[i + 2] * .11; m /= px.length / 16; gain = borne(gain * Math.pow(118 / Math.max(4, m), .9), .25, 22);
    }

    /* Ce que la vision a compris, replacé dans la scène : champ de la caméra, ligne de visée et cadre au point calculé. */
    const bords = [new T.Plane(V3(1, 0, 0), BX / 2), new T.Plane(V3(-1, 0, 0), BX / 2), new T.Plane(V3(0, 0, 1), BZ / 2), new T.Plane(V3(0, 0, -1), BZ / 2)], encre = new T.LineBasicMaterial({ color: 0x171b18, transparent: true, opacity: .42, clippingPlanes: bords }), trait = new T.LineBasicMaterial({ color: 0x171b18 }), voile = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .2, depthWrite: false, side: T.DoubleSide, toneMapped: false, clippingPlanes: bords }), U = (g, m, C) => { const o = new (C || T.LineSegments)(g, m); o.layers.set(2); o.userData.ombre = false; o.frustumCulled = false; return o; }, portee = 4.4, dem = Math.atan(VL / 2 / FPX), arc = [V3(0, 0, 0)]; for (let i = 0; i <= 24; i++) { const t = -dem + 2 * dem * i / 24; arc.push(V3(Math.sin(t) * portee, 0, Math.cos(t) * portee)); }
    const champ = new T.Group(), eventail = new T.BufferGeometry().setFromPoints(arc), idx = []; for (let i = 1; i < arc.length - 1; i++) idx.push(0, i, i + 1); eventail.setIndex(idx); a.rendu.localClippingEnabled = true; champ.add(U(new T.BufferGeometry().setFromPoints(arc), encre, T.LineLoop), U(eventail, voile, T.Mesh)); champ.position.set(LENTILLE[0], .012, LENTILLE[2]); auto.add(champ);
    const visee = U(new T.BufferGeometry().setFromPoints([V3(0, 0, 0), V3(0, 0, -1)]), trait), cadre = U(new T.BufferGeometry().setFromPoints([V3(-.5, -.5, 0), V3(.5, -.5, 0), V3(.5, .5, 0), V3(-.5, .5, 0)]), trait, T.LineLoop); a.scene.add(visee, cadre); const viser = () => { if (!visee.visible) return; const g = visee.geometry.attributes.position, o = oeil.getWorldPosition(V3(0, 0, 0)), c = cadre.localToWorld(V3(0, -.5, 0)); g.setXYZ(0, o.x, o.y, o.z); g.setXYZ(1, c.x, c.y, c.z); g.needsUpdate = true; }; const surCadre = new T.Object3D(); surCadre.position.set(0, .5, 0); cadre.add(surCadre); const lu3d = a.etiquette('\u00a0', surCadre, { dx: 0, dy: -18, trait: false, classe: 'mono' }); lu3d.visible = false;
    const piege = a.etiquette('Toit rouge, un piège', V3(mx - .1, mh + .47, mz), { dx: -46, dy: -40, min: 700 });

    /* Panneau d'instruments */
    const ctx = (n) => { const c = $(n); return c && c.getContext('2d'); }, cImage = ctx('image'), cBoite = ctx('boite'), cMasque = ctx('masque'), cRegion = ctx('region'), cGab = ctx('gabarit'), cPan = ctx('panneau'), im = new ImageData(VL, VH), imM = new ImageData(VL, VH), petit = document.createElement('canvas'); petit.width = petit.height = G; const cp = petit.getContext('2d'), imP = new ImageData(G, G), dire = $('phrase'), demande = $('demande'), hist = $('courbe'), barres = {};
    const zb = $('barres'); if (zb) { zb.textContent = ''; TYPES.forEach((t) => { const l = document.createElement('li'), n = document.createElement('span'), p = document.createElement('i'), v = document.createElement('b'); n.textContent = NOMS[t]; p.append(document.createElement('u')); v.textContent = '\u2013'; l.append(n, p, v); zb.append(l); barres[t] = { l, u: p.firstChild, v }; }); }
    const carre = (c, val) => { if (!c) return; let mi = 1e9, ma = -1e9; for (const v of val) { mi = Math.min(mi, v); ma = Math.max(ma, v); } for (let i = 0; i < G * G; i++) { const v = (val[i] - mi) / (ma - mi || 1) * 255; imP.data[i * 4] = imP.data[i * 4 + 1] = imP.data[i * 4 + 2] = v; imP.data[i * 4 + 3] = 255; } cp.putImageData(imP, 0, 0); c.imageSmoothingEnabled = false; c.drawImage(petit, 0, 0, c.canvas.width, c.canvas.height); }, cm = (u) => a.nombre(u * 10) + '\u00a0cm';
    function afficher(R) {
      if (!cImage) return; im.data.set(px); cImage.putImageData(im, 0, 0);
      const d = imM.data; for (let k = 0; k < VL * VH; k++) { const v = R.masque[k], p = k * 4; d[p] = v === 1 ? 232 : v === 2 ? 74 : 20; d[p + 1] = v === 1 ? 48 : v === 2 ? 80 : 24; d[p + 2] = v === 1 ? 40 : v === 2 ? 78 : 23; d[p + 3] = 255; } cMasque.putImageData(imM, 0, 0);
      const e = cBoite.canvas.width / VL; cBoite.clearRect(0, 0, cBoite.canvas.width, cBoite.canvas.height); R.regions.forEach((r) => { if (r.l < 7 && r !== R.retenue) return; const b = r === R.retenue; cBoite.setLineDash(b ? [] : [7, 6]); cBoite.lineWidth = b ? 5 : 2.5; cBoite.strokeStyle = b ? '#ffd23c' : '#ffffff'; cBoite.strokeRect((r.x0 - 1.5) * e, (r.y0 - 1.5) * e, (r.l + 3) * e, (r.h + 3) * e); });
      const q = R.retenue; [cRegion, cGab].forEach((c) => { c.canvas.style.opacity = q ? 1 : .3; }); if (q) { carre(cRegion, q.norme); carre(cGab, vision.gabarits.find((g) => g.t === q.type).val); }
      TYPES.forEach((t) => { const s = q && q.scores[t] != null ? Math.max(0, q.scores[t]) : null, b = barres[t]; b.u.style.transform = 'scaleX(' + (s || 0).toFixed(3) + ')'; b.v.textContent = s == null ? '\u2013' : a.nombre(s, 2); b.l.className = q && q.lu && q.type === t ? 'choisi' : ''; });
      const gr = R.regions[0]; let s = 'Aucune région rouge'; if (q) s = q.lu ? NOMS[q.type] + ' reconnu à ' + cm(q.Z) : 'Rond trouvé à ' + cm(q.Z) + ', illisible'; else if (gr) s = 'Région rouge ' + ({ 'pas ronde': 'refusée, pas ronde' }[gr.motif] || gr.motif); if (dire.textContent !== s) dire.textContent = s;
    }
    let affiche = null; function montrerPanneau(t, c) { if (!cPan) return; if (t !== affiche) { affiche = t; const S = cPan.canvas.width; cPan.clearRect(0, 0, S, S); if (t) dessinerPanneau(cPan, t, S); } demande.textContent = a.nombre(c * 10) + '\u00a0cm/s'; }

    /* Pilotage : la dernière limite lue donne la consigne, un régulateur PI règle les moteurs. */
    const e = { s: 0, v: 0, u: 0, int: 0, limite: 50, consigne: 50 * KMH, etat: 'roule', reste: 0, attente: 0, ignore: 0, suite: [], actif: '50' }, journal = [], bilan = [], passages = []; e.s = ch.L - 1.05; e.v = 2; e.u = .5; e.int = .02;
    const courbe = courbeVitesse(hist, 24);
    const lent = a.donnee('État', 8), dv = a.donnee('Vitesse', 7), dm = a.donnee('Moteurs', 5), dl = a.donnee('Panneaux lus', 7), sLent = () => e.s + LENTILLE[2], ecartS = (s) => { let d = (s - sLent()) % ch.L; if (d < -ch.L / 2) d += ch.L; if (d > ch.L / 2) d -= ch.L; return d; };
    function decider(R) {
      const q = R.retenue; if (q && q.lu && q.type === e.dernier) e.depuis = 0; e.suite.push(q && q.lu ? q.type : null); if (e.suite.length > 3) e.suite.shift(); const t = e.suite[2]; if (q && q.lu && q.type === 'stop' && e.etat === 'freine') e.reste = q.Z - .62;
      if (!t || e.suite[0] !== t || e.suite[1] !== t) return; if (t === 'stop') { if (e.etat !== 'roule' || e.ignore > 0) return; e.etat = 'freine'; e.reste = q.Z - .62; } else { const l = t === 'fin' ? 50 : +t; e.limite = l; } if (e.dernier === t && e.depuis < 2.5) return; e.dernier = t; e.depuis = 0; e.actif = t;
      /* Comptage seulement : quel panneau était devant, et à quelle distance réelle. */
      const p = panneaux.map((x) => [x, ecartS(x.s)]).filter((x) => x[1] > .2 && x[1] < 5.5).sort((x, y) => x[1] - y[1]).find((x) => x[0].g.userData.type === t); journal.push({ type: t, Z: q.Z, vrai: p ? p[1] : null, juste: !!p }); if (journal.length > 400) journal.shift(); if (p) { p[0].lu = true; p[0].dist = q.Z; } courbe.evenement(a.t, NOMS[t] === 'Fin de 30' ? 'fin' : NOMS[t]);
    }
    function conduire(dt) {
      const p = ch.au(e.s); e.depuis = (e.depuis || 0) + e.v * dt; e.ignore = Math.max(0, e.ignore - e.v * dt); let c = e.limite * KMH;
      if (e.etat === 'freine') { e.reste -= e.v * dt; c = Math.min(c, Math.sqrt(2 * 1.25 * Math.max(0, e.reste))); if (e.reste < .03) { c = 0; if (e.v < .05) { e.etat = 'arret'; e.attente = 2; } } } else if (e.etat === 'arret') { c = 0; e.attente -= dt; if (e.attente <= 0) { e.etat = 'roule'; e.ignore = 3.5; e.dernier = null; e.actif = e.limite + ''; } }
      e.consigne = c; const er = c - e.v; e.int = borne(e.int + er * .5 * dt, -.2, .3); if (c === 0 && e.v < .12) { e.int = 0; e.u = 0; } else e.u = borne(c / 4 + .3 * er + e.int, 0, 1);
      /* Moteurs : premier ordre. En virage, les quatre roues fixes ripent et freinent. */
      e.v = Math.max(0, e.v + ((4 * e.u - .55 * Math.abs(p.k) * e.v) - e.v) / .22 * dt); if (e.u === 0 && e.v < .03) e.v = 0; const ds = e.v * dt; e.s += ds;
      panneaux.forEach((x) => { const d = ecartS(x.s); if (x.d != null && x.d > .2 && d <= .2 && x.d - d < 1) { bilan.push(!!x.lu); if (bilan.length > 5) bilan.shift(); x.compte = (x.compte || 0) + 1; passages.push([x.g.userData.type, x.lu ? x.dist : null]); if (passages.length > 400) passages.shift(); x.lu = false; } x.d = d; });
      const q = ch.au(e.s); auto.position.set(q.x, .009, q.z); auto.rotation.y = Math.atan2(q.tx, q.tz); rs.forEach((r) => { const k = 1 + r.userData.cote * q.k * VOIE; r.userData.roue.rotation.x += (r.userData.cote < 0 ? -1 : 1) * ds * k / .325; });
    }

    /* Vues : tout le circuit, ou derrière le véhicule */
    const orb = a.orbite({ cible: [.05, -.1, .25], az: -21, el: 41, dist: 25, fov: 27, largeur: 17, amplitude: 180, elMin: 8, elMax: 78 }); let vue = 'circuit', trans = 1, dep = null, azp = 0; const VUES = { circuit: { az: -21, el: 41, dist: 25, l: 17 }, poursuite: { az: 40, el: 27, dist: 10.5, l: 5.6 } }, cap2 = () => { const q = ch.au(e.s); return Math.atan2(-q.tx, -q.tz) * 180 / PI; }, visP = () => { const q = ch.au(e.s + 1.2), r = ch.au(e.s + .4); return V3((q.x + r.x) / 2 - r.tz * .35, .75, (q.z + r.z) / 2 + r.tx * .35); };
    function cadrer(dt) {
      if (vue === 'poursuite' || trans < 1) { const c0 = cap2(); azp += ecartAngle((c0 - azp) * PI / 180) * 180 / PI * (1 - Math.exp(-2.2 * dt)); }
      if (trans < 1) { trans = Math.min(1, trans + dt / 1.1); const k = a.doux(trans), V = VUES[vue], az = V.az + (vue === 'poursuite' ? azp : 0), but = vue === 'poursuite' ? visP() : V3(.05, -.1, .25); orb.az = dep.az + ecartAngle((az - dep.az) * PI / 180) * 180 / PI * k; orb.el = dep.el + (V.el - dep.el) * k; orb.dist = dep.dist + (V.dist - dep.dist) * k; orb.largeur = dep.l + (V.l - dep.l) * k; orb.cible.lerpVectors(dep.cible, but, k); orb.dernier = azp; } else if (vue === 'poursuite') { orb.az += ecartAngle((azp - orb.dernier) * PI / 180) * 180 / PI; orb.dernier = azp; orb.cible.copy(visP()); }
    }
    const allerVue = (v, sec) => { vue = v; dep = { az: orb.az, el: orb.el, dist: orb.dist, l: orb.largeur, cible: orb.cible.clone() }; trans = sec ? .999 : 0; if (a.enPause || sec) { azp = cap2(); trans = .9999; cadrer(.02); } piege.visible = v === 'circuit'; };

    /* Lumière */
    const L0 = LUMIERES.jour, sol = a.soleil({ pos: L0.pos, cible: [0, 0, 0], etendue: 8.4, force: L0.force, couleur: L0.couleur, carte: 4096 });
    let aRegler = false; /* exposition à régler dès que les shaders sont prêts */
    function eclairer(n) {
      const l = LUMIERES[n]; plateau.dataset.lumiere = n; sol.position.set(...l.pos); const c = sol.shadow.camera, d = sol.position.length(); c.near = Math.max(.1, d - 10); c.far = d + 11; c.updateProjectionMatrix(); sol.intensity = l.force; sol.color.set(l.couleur); a.scene.environmentIntensity = l.env; a.rendu.toneMappingExposure = l.expo; mur.color.setRGB(l.mur, l.mur * 1.03, l.mur); sombre.color.setScalar(l.mur * .45); fen.color.setScalar(l.fenetre || l.mur * 1.5);
      const enc = n === 'penombre' ? 0xe9ede8 : 0x171b18; trait.color.set(enc); encre.color.set(enc); voile.opacity = n === 'penombre' ? .07 : .2; image = 0; if (!a.pret) { aRegler = true; } else { for (let i = 0; i < 6; i++) voir(); if (a.enPause) coup(); }
    }
    const surPanneau = new T.Object3D(), annonce = a.etiquette('\u00a0', surPanneau, a.hote.clientWidth < 640 ? { dx: 0, dy: -60, trait: false } : { dx: 58, dy: 0, trait: false }); a.scene.add(surPanneau); annonce.visible = false;
    let horloge = 1; function coup() { voir(); const R = vision.analyser(px); if (!a.enPause || !api.vu) decider(R); api.vu = true; afficher(R); api.R = R; const q = R.retenue; visee.visible = cadre.visible = !!q; lu3d.visible = !!(q && q.lu); if (q) { const X = (q.cx - (VL - 1) / 2) / FPX * q.Z, Y = -(q.cy - (VH - 1) / 2) / FPX * q.Z; cadre.position.copy(oeil.localToWorld(V3(X, Y, -q.Z))); oeil.getWorldQuaternion(cadre.quaternion); cadre.scale.setScalar(DIAM * 1.12); cadre.updateMatrixWorld(); viser(); if (q.lu && cadre.position.distanceTo(surPanneau.position) < .8) annonce.visible = false; lu3d.texte(NOMS[q.type] + '\u00a0: ' + cm(q.Z)); } }
    a.segment('Lumière', [['jour', 'Jour'], ['contre', 'Contre-jour'], ['penombre', 'Pénombre']], 'jour', (v) => eclairer(v)); const segV = a.segment('Vue', [['circuit', 'Circuit'], ['poursuite', 'Poursuite']], a.etroit || a.hote.clientWidth < 640 ? 'poursuite' : 'circuit', (v) => allerVue(v));
    /* Un panneau change d'un clic sur la maquette, ou avec le bouton, utilisable au clavier. Le nouveau panneau est annoncé à côté de lui pendant trois secondes. */
    let fin = 0;
    const changer = (g) => { const u = g.userData; u.regler(TYPES[(TYPES.indexOf(u.type) + 1) % TYPES.length]); surPanneau.position.copy(g.localToWorld(u.centre.clone())); annonce.texte('Devient ' + NOMS[u.type].toLowerCase()); annonce.visible = true; clearTimeout(fin); fin = setTimeout(() => { annonce.visible = false; a.demander(); }, 3000); if (a.enPause) coup(); };
    a.clic(panneaux.map((p) => p.g), changer); a.bouton('Changer le prochain panneau', () => changer(panneaux.map((p) => [p.g, (ecartS(p.s) + ch.L - 2.5) % ch.L]).sort((p, q) => p[1] - q[1])[0][0]));

    /* Banc d'essai : l'objectif est placé face au panneau du stop à d unités, n images sont lues. Les valeurs du graphique de la page viennent d'ici. */
    function banc(type, lum, d, n) {
      eclairer(lum); const p = panneaux[0].g, t0 = p.userData.type; p.userData.regler(type); auto.visible = false; p.updateMatrixWorld(true); const c = p.localToWorld(p.userData.centre.clone()), v = p.localToWorld(p.userData.centre.clone().add(V3(0, 0, d))), par = oeil.parent, q0 = oeil.position.clone(), r0 = oeil.quaternion.clone(); a.scene.add(oeil); oeil.position.copy(v); oeil.position.y = LENTILLE[1]; oeil.lookAt(c.x, LENTILLE[1], c.z); let bon = 0, faux = 0, Z = 0; for (let i = 0; i < 6; i++) voir();
      for (let i = 0; i < n; i++) { oeil.rotateY((i % 7 - 3) * .012); voir(); oeil.rotateY(-(i % 7 - 3) * .012); const q = vision.analyser(px).retenue; if (q && q.lu) q.type === type ? (bon++, Z += q.Z) : faux++; } afficher(vision.analyser(px)); par.add(oeil); oeil.position.copy(q0); oeil.quaternion.copy(r0); auto.visible = true; p.userData.regler(t0); return [bon / n, faux / n, Z / (bon || 1)];
    }
    const api = {
      pas(dt) {
        if (aRegler) { aRegler = false; for (let i = 0; i < 6; i++) voir(); }
        conduire(dt); horloge += dt; cadrer(dt); if (horloge >= .1) { horloge = horloge > .3 ? 0 : horloge - .1; coup(); courbe.ajouter(a.t, e.consigne, e.v); courbe.dessiner(); montrerPanneau(e.etat === 'roule' ? e.actif : 'stop', e.consigne); lent({ roule: 'Roule', freine: 'Freine', arret: 'Arrêté' }[e.etat]); dv(a.nombre(e.v * 10) + '\u00a0cm/s'); dm(a.nombre(e.u * 100) + '\u00a0%'); dl(bilan.length ? bilan.filter(Boolean).length + ' sur ' + bilan.length : '\u2013'); } viser();
      },
      /* Les rendus vers la caméra du véhicule utilisent d'autres shaders : ils se compilent aussi en arrière-plan. */
      precompiler() { const r = a.rendu; r.setRenderTarget(brut); const p = r.compileAsync(a.scene, oeil); r.setRenderTarget(capt); const q = r.compileAsync(sq, camQ); r.setRenderTarget(null); return Promise.all([p, q]); },
      detruire(attente) { const f = () => { brut.dispose(); capt.dispose(); cap.dispose(); }; attente ? attente.then(f) : f(); clearTimeout(fin); courbe.detruire && courbe.detruire(); delete plateau.dataset.lumiere; },
      e, sLigne, passages, journal, panneaux, eclairer, coup, bilan, banc, L: ch.L
    };
    conduire(0); eclairer('jour'); if (a.hote.clientWidth < 640) allerVue('poursuite', true); return api;
  });

  /* ------------------------------------------------------------------ Scène du véhicule, démontable */
  Atelier.definir(NOM + '-vehicule', function (a) {
    const T = a.T, v = vehicule(a), V3 = (x, y, z) => new T.Vector3(x, y, z), pris = [v.bat, v.pi, v.pont, v.piles], base = pris.map((o) => { const p = o.position.clone(); o.parent.remove(o); return p; });
    const bas = fusionner(T, v.bas), haut = fusionner(T, v.haut), fils = Pieces.isoler(v.fils), tout = new T.Group(); tout.add(bas, haut, fils, ...pris, ...v.roues); a.aj(tout); a.sol({ opacite: .3 }); a.soleil({ pos: [4.5, 7, 4.5], cible: [0, .5, 0], etendue: 2.4, force: 2 }); a.scene.environmentIntensity = .55;
    /* Guides : chaque pièce soulevée reste reliée à sa place par des filets verticaux. [x, z, départ, hauteur du dessous de la pièce, élément] */
    const LEVEE = [.42, .5, .38, .62], guides = []; const guide = (x, z, y0, y1, i) => guides.push({ l: a.ligne([[x, y0, z], [x, y0, z]], 0x171b18, { opacity: .45 }), y0, y1, i });
    [[-.44, .92], [.44, .92], [-.44, -.98], [.44, -.98]].forEach(([x, z]) => guide(x, z, .73, .735, -1)); [[-.27, -.48], [.27, -.48], [-.27, .5], [.27, .5]].forEach(([x, z]) => guide(x, z, base[0].y, base[0].y + .02, 0));
    [1, 2].forEach((i) => pris[i].userData.trous.forEach((t) => { const c = Math.cos(pris[i].rotation.y), n = Math.sin(pris[i].rotation.y); guide(base[i].x + t.x * c + t.z * n, base[i].z - t.x * n + t.z * c, base[i].y, base[i].y, i); })); [[-.34, -.17], [.34, -.17], [-.34, .17], [.34, .17]].forEach(([x, z]) => guide(base[3].x + x, base[3].z + z, base[3].y, base[3].y, 3));
    const orb = a.orbite({ cible: [.08, .55, .02], az: 40, el: 25, dist: 6.1, fov: 27, largeur: 3.5, amplitude: 180, elMin: 6, elMax: 70 });
    /* Noms des pièces : décalage à l'écran du véhicule monté puis démonté, sur grand écran et sur téléphone. */
    const et = (t, x, y, z, grand, petit) => { const p = V3(x, y, z); return { p, y, grand, petit, e: a.etiquette(t, p, { dx: grand[0], dy: grand[1] }) }; }, E = [
      et('Caméra', LENTILLE[0] - .05, 1.3, 1.12, [-120, -44, -120, -44], [-70, -44, -60, -44]), et('Raspberry Pi', -.3, 1.0, .1, [-150, -92, -150, -92], [-100, -92, -100, -92]),
      et('Pont en H', .02, 1.07, -.3, [-14, -104, -14, -96], [-14, -112, -14, -112]), et('Accus des moteurs', .1, 1.0, -.9, [70, -62, 70, -54], [22, -72, 22, -72]),
      et('Batterie de la carte', .31, .56, -.28, [40, 226, 20, 226], [0, 236, 0, 230]), et('Motoréducteur', .5, .33, -.42, [50, 124, 90, 66], [56, 116, 56, 104])];
    let part = 0; function ecarter(k) {
      part = k; const h = k * 1.15, m = (i) => (i < 0 ? h : i ? h + k * LEVEE[i] : k * LEVEE[0]); haut.position.y = h; pris.forEach((o, i) => { o.position.copy(base[i]).y += m(i); }); fils.visible = k < .12; fils.userData.matieres.forEach((m) => { m.transparent = k > 0; m.opacity = Math.max(0, 1 - k * 9); });
      guides.forEach(({ l, y0, y1, i }) => { l.visible = k > .02; const g = l.geometry.attributes.position; g.setY(0, y0 + (i > 0 ? h : 0)); g.setY(1, y1 + m(i)); g.needsUpdate = true; });
      const r = a.etroit ? 1 : Math.min(1, (a.H || 734) / 734); [h, m(1), m(2), m(3), m(0), 0].forEach((d, i) => { const q = E[i], o = a.etroit ? q.petit : q.grand; q.p.y = q.y + d; q.e.o.dx = o[0] + (o[2] - o[0]) * k; q.e.o.dy = (o[1] + (o[3] - o[1]) * k) * r; });
      orb.cible.y = .55 + k * .78; orb.dist = 6.1 + k * 2.9; orb.largeur = 3.5 + k * .6; orb.placer();
    }
    a.curseur('Démonter', { min: 0, max: 100, pas: 1, valeur: 0, unite: '%' }, (x) => ecarter(a.doux(x / 100))); ecarter(0); return { ecarter, taille() { ecarter(part); } };
  });

  /* ------------------------------------------------------------------ Graphiques fixes. Valeurs relevées dans la scène de cette page. */
  /* Rayon du contour, tous les 7,5 degrés, divisé par sa moyenne. */
  const CONTOURS = [
    ['Panneau 50', 'rond, écart 0,8 %', [1.02, 1.024, 1.028, 1.019, 1.015, 1.012, 1.015, 1.013, 1.008, 1.009, .996, 1.002, 1.002, .989, .988, .988, .997, .992, .991, .985, .99, .999, .986, 1.001, 1.006, 1.003, .991, 1.007, .995, .997, .997, 1, 1.003, .999, .993, .999, 1.004, .996, .993, .998, 1.003, 1.001, .997, .997, 1.002, 1.015, 1.011, 1.019]],
    ['Stop', 'octogone, écart 1,5 %', [.992, 1.001, 1.024, 1.055, 1.011, .982, .97, .976, .998, 1.023, .992, .966, .957, .962, .989, 1.022, 1.009, .987, .978, .991, 1.015, 1.057, 1.03, 1.006, .997, 1.004, 1.028, 1.059, 1.019, .998, .982, .99, 1.014, 1.036, .996, .97, .964, .974, 1.003, 1.038, 1.009, .987, .98, .998, 1.024, 1.058, 1.025, 1]],
    ['Toit rouge', 'refusé, écart 8,6 %', [.893, .899, .921, .979, 1.067, 1.174, 1.307, 1.202, 1.104, 1.034, .991, .966, .958, .97, .998, 1.046, 1.115, 1.218, 1.307, 1.18, 1.068, .995, .936, .902, .894, .899, .898, .933, .996, 1.073, 1.185, 1.19, 1.093, 1.021, .978, .954, .944, .953, .98, 1.024, 1.091, 1.192, 1.166, 1.058, .985, .916, .893, .875]]
  ];
  /* Part des images bien lues de 20 à 120 cm, tous les 5 cm : quatre panneaux rouges, vingt images chacun. */
  const BANC = { jour: [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 91, 85, 66, 40, 29, 31, 21, 8, 0, 0], penombre: [100, 100, 100, 100, 100, 95, 100, 100, 100, 99, 98, 76, 64, 32, 28, 18, 14, 20, 8, 0, 0], contre: [100, 100, 100, 90, 90, 75, 60, 60, 15, 19, 1, 6, 0, 4, 0, 0, 0, 0, 0, 0, 0] };
  const trace = (hote, dessin) => { if (!hote || hote.dataset.pret) return; hote.dataset.pret = 1; let l0 = 0; new ResizeObserver(() => { const L = hote.clientWidth; if (!L || L === l0) return; l0 = L; hote.textContent = ''; const svg = document.createElementNS(SVG, 'svg'), el = (t, o, s) => { const e = document.createElementNS(SVG, t); for (const k in o) e.setAttribute(k, o[k]); if (s != null) e.textContent = s; svg.append(e); return e; }; const H = dessin(el, L); svg.setAttribute('viewBox', `0 0 ${L} ${H}`); svg.setAttribute('height', H); hote.append(svg); }).observe(hote); };
  function graphiques() {
    trace(document.getElementById('lp-contours'), (el, L) => {
      const h = 116, R = 34, x0 = R * 2 + 28, x1 = L - 2, Y = (v, i) => i * h + 78 - (v - 1) * 118;
      CONTOURS.forEach(([n, d, p], i) => {
        const cx = R + 4, cy = i * h + 66; el('circle', { cx, cy, r: R * .9, class: 'fil', fill: 'none' }); el('path', { d: p.map((v, k) => { const t = k / 48 * 2 * Math.PI; return (k ? 'L' : 'M') + (cx + v * R * .9 * Math.cos(t)).toFixed(1) + ' ' + (cy + v * R * .9 * Math.sin(t) * (i === 2 ? .45 : 1)).toFixed(1); }).join('') + 'Z', class: 'tr' + (i === 1 ? ' vif' : '') });
        el('line', { x1: x0, x2: x1, y1: Y(1, i), y2: Y(1, i), class: 'fil' }); el('path', { d: p.concat(p[0]).map((v, k) => (k ? 'L' : 'M') + (x0 + (x1 - x0) * k / 48).toFixed(1) + ' ' + Y(v, i).toFixed(1)).join(''), class: 'tr' + (i === 1 ? ' vif' : '') }); el('text', { x: x0, y: i * h + 24, class: 'nom' }, n); el('text', { x: x1, y: i * h + 24, 'text-anchor': 'end' }, d);
      }); const y = 3 * h + 14; [0, 90, 180, 270, 360].forEach((g) => el('text', { x: x0 + (x1 - x0) * g / 360, y, 'text-anchor': g === 0 ? 'start' : g === 360 ? 'end' : 'middle' }, g + '°')); return y + 8;
    });
    trace(document.getElementById('lp-portee'), (el, L) => {
      const H = 380, g = 46, b = 50, h = 16, X = (d) => g + (L - g - 6) * (d - 20) / 100, Y = (v) => h + (H - h - b) * (1 - v / 100); [0, 50, 100].forEach((v) => { el('line', { x1: g, x2: L - 6, y1: Y(v), y2: Y(v), class: 'fil' }); el('text', { x: g - 8, y: Y(v) + 4, 'text-anchor': 'end' }, v + '\u00a0%'); }); (L < 460 ? [20, 60, 100] : [20, 40, 60, 80, 100, 120]).forEach((d) => { el('line', { x1: X(d), x2: X(d), y1: Y(0), y2: Y(0) + 5, class: 'fil' }); el('text', { x: X(d), y: H - 27, 'text-anchor': d === 120 ? 'end' : 'middle' }, d); }); el('text', { x: L - 6, y: H - 4, 'text-anchor': 'end' }, 'distance au panneau, en cm');
      [['contre', 'Contre-jour', 52, 40, 'end'], ['penombre', 'Pénombre', 72, 82, 'end'], ['jour', 'Jour', 86, 72, 'start']].forEach(([k, n, xd, yv, an]) => { el('path', { d: BANC[k].map((v, i) => (i ? 'L' : 'M') + X(20 + i * 5).toFixed(1) + ' ' + Y(v).toFixed(1)).join(''), class: 'tr' + (k === 'jour' ? ' vif' : k === 'contre' ? ' pale' : '') }); el('text', { x: X(xd), y: Y(yv), 'text-anchor': an, class: 'nom' }, n); }); return H;
    });
  }
  document.addEventListener('vue', graphiques); if (document.readyState !== 'loading') graphiques(); else document.addEventListener('DOMContentLoaded', graphiques);
})();
