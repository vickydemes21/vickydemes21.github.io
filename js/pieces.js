/* Pièces : la bibliothèque de composants électroniques et mécaniques partagée par les scènes.
   Tout est modélisé en code, aux cotes réelles. 1 unité = 100 mm. Aucune image, aucun logo de marque.

   USAGE   const mega = Pieces.arduinoMega(a, { entretoises: 6 }); mega.position.x = 1; a.aj(mega);
   Chaque fonction reçoit l'atelier `a`, rend un THREE.Group centré en x et z, dessous à y = 0. Appeler a.aj() pour les ombres.
   userData.ancres = { broche: Vector3 local }, userData.sens = { broche: direction de sortie du fil }, userData.trous = [Vector3] trous de fixation.
   Repère : les cartes sont à plat, composants vers +y, le haut du texte vers -z (on les lit depuis +z).
   Pour les dresser face à +z (façade) : rotation.x = Math.PI / 2, le haut du texte passe alors en haut.
   Les pièces identiques partagent géométries et matières : pour changer la matière d'un seul exemplaire (fondu, transparence), Pieces.isoler(piece) d'abord.

   CARTES
   arduinoMega(a, { entretoises })     101,6 x 53,3. USB et jack vers -x. entretoises : hauteur en mm, 0 = posée à nu.
                                       Ancres D0..D53, A0..A15, 5V 5V2 5V3, 3V3, VIN, GND GND1..GND5 (GND = GND1, GND3 côté D13, GND4-5 au bout), RESET IOREF AREF SDA SCL NC, USB, JACK.
   arduinoUno(a, { entretoises })      68,6 x 53,4. Mêmes noms, D0..D13, A0..A5, GND1..GND3.
   raspberryPi4(a, { entretoises })    85 x 56. USB et Ethernet vers +x. Ancres P1..P40 (numéro physique), GPIO2..GPIO27, 5V 3V3 GND, USBC HDMI0 HDMI1 USB2 USB3 ETHERNET CSI DSI.
   l298n(a, { entretoises, cavaliers: true })   43 x 43 x 27. Alimentation et commandes vers +z. Ancres 12V GND 5V, OUT1 OUT2 (vers -x), OUT3 OUT4 (vers +x), ENA IN1 IN2 IN3 IN4 ENB.
   rc522(a, { entretoises, broches: true })     60 x 39. Broches vers -x, antenne vers +x. Ancres SDA SCK MOSI MISO IRQ GND RST 3V3.
   breadboard(a, { colonnes: 30 | 63 })         83 x 55 ou 165 x 55. userData.trou(colonne, rangée) rend un Vector3 : rangées 'a'..'j', rails '+' '-' (vers +z), '+2' '-2' (vers -z). userData.colonnes, userData.trousRail.

   CAPTEURS ET AFFICHAGE
   hcsr04(a, { pose: 'debout' | 'couche', broches: 'haut' | 'bas' })   45 x 20 x 15. Debout, il vise +z. Ancres VCC TRIG ECHO GND, emetteur, recepteur (centres des grilles, sens = visée).
   cameraPi(a, { pose: 'debout' | 'couche', nappe: true | false | [points locaux] })   25 x 24. Debout, elle vise +z et sa nappe part vers -z. Ancres nappe, nappeFin.
   lcd1602(a, { l1, l2, allume: true, broches: false })   80 x 36. userData.ecrire(l1, l2) (16 caractères, accents retirés comme sur le vrai), userData.allumer(bool), userData.lignes, userData.ecran (mesh).
                                       Ancres VSS VDD V0 RS RW E D0..D7 A K, au dos. broches: true fait dépasser le connecteur sous y = 0.
   clavier4x4(a, { nappe: false | true | [points locaux] })   69 x 77. userData.touches = 16 meshes à donner à a.clic(), chacun avec userData.touche ('1'..'9', '0', 'A'..'D', '*', '#').
                                       userData.enfoncer(touche ou mesh, durée en s = 0.22, Infinity pour maintenir), userData.relacher(). Ancres L1..L4, C1..C4.
   led(a, couleur, { pattes: 6, allumee: false })   5 mm. userData.allumer(bool), userData.dome. Ancres anode, cathode.
   buzzer(a, { pattes: 0 })            diamètre 12. Ancres + et -.
   badgeRfid(a, { couleur })           85,6 x 54. jetonRfid(a, { couleur })   38 x 28, œillet vers -x. Ancre centre.

   MÉCANIQUE ET ÉNERGIE
   sg90(a, { palonnier: 'double' | 'simple' | 'croix', angle, cable: true | false | [points locaux], connecteur: true })   22,8 x 12,2 x 22,7. Arbre vers le haut, à x = +0.055.
                                       userData.palonnier : groupe à tourner (rotation.y). Y attacher ce que le servo entraîne, dessus du palonnier à y = +0.041. Ancres cable, fin, axe (dessus de l'arbre). trous : oreilles.
   roueTT(a, { couleur })              65 x 26. Axe selon x, face visible vers +x. userData.roue (rotation.x), userData.rayon = 0.325. Ancre moyeu.
   moteurTT(a, { couleur })            70 x 22,5 x 18,8. Arbre selon x, moteur vers -z. userData.arbre (rotation.x). Ancres axe (+x), axeOppose (-x), + et -. Roue à 0.25 du centre du moteur sur l'axe de l'arbre (z = +0.192, y = +0.1125).
   roueFolle(a, { hauteur: 33 })       platine 38 x 32, galet de 25. userData.pivot (rotation.y), userData.roue (rotation.x), userData.rayon, userData.deport (galet en arrière, vers -z). Ancre platine.
   coupleurPiles(a, n ou { n: 4, cellules: true })   77 x (19,6 n + 2,4). Cellules selon x. Ancres + et -.
   vis(a, { d: 3, l: 0, positions: [[x,y,z]…], rondelle: false, couleur })   tête à six pans creux, appui à y = 0, tige de l mm vers le bas. positions : plusieurs vis en une géométrie.

   CÂBLAGE (points en unités de scène)
   prise(piece, nom ou Vector3, dans)  point de branchement dans le repère de la scène, ou du groupe `dans`, avec sa direction (.sens).
   cableDupont(a, [A, B], couleur, { bouts: 'femelle' | 'male' | 'nu' ou [debut, fin], hauteur, tension: 1, sortie, entree, r: 0.65 })
                                       Deux points : arche automatique. Trois points ou plus : passe par les points. hauteur relève l'arche (en unités), tension la tend (< 1) ou la gonfle.
                                       Ex. a.aj(Pieces.cableDupont(a, [Pieces.prise(capteur, 'TRIG'), Pieces.prise(mega, 'D22')], 0xe8b21e))
   faisceau(a, [[points, couleur, options], …], optionsCommunes)   plusieurs fils en 1 à 3 appels de dessin : à préférer dès 3 fils.
   nappe(a, points, { largeur: 16, couleur, axe: [1,0,0], epaisseur })   bande plate souple.

   COÛT    1 à 7 appels de dessin et moins de 11 000 triangles par pièce. */
(function () {
  'use strict';
  const T = window.THREE, PI = Math.PI, E = .01; /* on dessine en millimètres, on livre à 1 unité = 100 mm */
  const v3 = (x, y, z) => new T.Vector3(x, y, z), V = (p) => (p.isVector3 ? p : v3(p[0], p[1], p[2]));
  const coffres = new WeakMap();
  /* Mémoire par atelier : matières, textures et géométries identiques ne sont calculées qu'une fois. */
  const memo = (a, cle, f) => { let m = coffres.get(a); if (!m) coffres.set(a, m = new Map()); if (!m.has(cle)) m.set(cle, f()); return m.get(cle); };

  /* ---------- Matières : la couleur est portée par les sommets, donc une matière = un appel de dessin. ---------- */
  const REGLAGES = {
    plast: { roughness: .5, ton: .74 }, mat: { roughness: .9, ton: .8 }, verni: { roughness: .16, ton: .72 },
    metal: { roughness: .28, metalness: .86 }, poli: { roughness: .15, metalness: .92 },
    bleu: { roughness: .2, transparent: true, opacity: .86, ton: .72 }, laiteux: { roughness: .35, transparent: true, opacity: .9, ton: .74 }
  };
  /* ton : retenue de l'albédo, pour que les faces tournées vers le ciel gardent leur couleur sous l'éclairage de l'atelier. */
  const matiere = (a, lot) => memo(a, 'mat:' + lot, () => { const { ton, ...r } = REGLAGES[lot]; return new T.MeshStandardMaterial({ vertexColors: true, ...r, color: new T.Color().setScalar(ton || 1) }); });

  /* ---------- Formes élémentaires, en mm, posées sur y = 0. ---------- */
  function geometrie(P, N, I, C, U) {
    const g = new T.BufferGeometry(), n = P.length / 3; g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(U || new Array(n * 2).fill(0), 2)); if (C) g.setAttribute('color', new T.Float32BufferAttribute(C, 3));
    /* Remet chaque triangle dans le sens de ses normales. */
    for (let i = 0; i < I.length; i += 3) {
      const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2];
      if ((uy * wz - uz * wy) * (N[a] + N[b] + N[c]) + (uz * wx - ux * wz) * (N[a + 1] + N[b + 1] + N[c + 1]) + (ux * wy - uy * wx) * (N[a + 2] + N[b + 2] + N[c + 2]) < 0) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; }
    }
    g.setIndex(I); return g;
  }
  /* Pavé aux arêtes adoucies : 44 triangles, les normales font l'arrondi. */
  function bloc(l, h, p, c) {
    const m = Math.min(l, h, p); c = Math.min(c == null ? m * .1 : c, m / 2.02); const D = [l / 2, h / 2, p / 2], P = [], N = [], I = [], id = (s, k) => ((s[0] > 0) * 4 + (s[1] > 0) * 2 + (s[2] > 0) * 1) * 3 + k;
    [-1, 1].forEach((x) => [-1, 1].forEach((y) => [-1, 1].forEach((z) => { const s = [x, y, z]; for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) { P.push(s[j] * (D[j] - (j === k ? 0 : c)) + (j === 1 ? D[1] : 0)); N.push(j === k ? s[j] : 0); } I.push(id(s, 0), id(s, 1), id(s, 2)); })));
    for (let k = 0; k < 3; k++) { const u = (k + 1) % 3, w = (k + 2) % 3, f = (a, b, d) => { const s = []; s[k] = a; s[u] = b; s[w] = d; return s; }; [-1, 1].forEach((e) => { const q = [f(e, -1, -1), f(e, 1, -1), f(e, 1, 1), f(e, -1, 1)].map((s) => id(s, k)); I.push(q[0], q[1], q[2], q[0], q[2], q[3]); [-1, 1].forEach((b) => { const A = f(e, b, -1), B = f(e, b, 1), r = [id(A, k), id(B, k), id(B, u), id(A, u)]; I.push(r[0], r[1], r[2], r[0], r[2], r[3]); }); }); }
    return geometrie(P, N, I);
  }
  /* Tas de facettes planes : pour les pièces à trous et les formes libres. */
  function tas() {
    const P = [], N = [], C = [], I = [], k = new T.Color();
    return {
      face(pts, n, c) { const b = P.length / 3; if (!n) { const u = V(pts[1]).clone().sub(V(pts[0])), w = V(pts[2]).clone().sub(V(pts[0])); n = u.cross(w).normalize().toArray(); } pts.forEach((p, i) => { P.push(p[0], p[1], p[2]); N.push(n[0], n[1], n[2]); k.set(Array.isArray(c) ? c[i] : c == null ? 0xffffff : c); C.push(k.r, k.g, k.b); }); for (let i = 1; i < pts.length - 1; i++) I.push(b, b + i, b + i + 1); },
      /* Hexaèdre : 4 points du bas puis 4 points du haut, sans face du dessous. */
      hexa(q, c) { const m = [0, 0, 0]; q.forEach((p) => p.forEach((v, i) => { m[i] += v / 8; })); [[4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]].forEach((f) => { const p = f.map((i) => q[i]), u = V(p[1]).clone().sub(V(p[0])), w = V(p[2]).clone().sub(V(p[0])), n = u.cross(w).normalize(), d = [0, 1, 2].map((i) => (p[0][i] + p[1][i] + p[2][i] + p[3][i]) / 4 - m[i]); if (n.dot(V(d)) < 0) n.negate(); this.face(p, n.toArray(), c); }); },
      geo() { return geometrie(P, N, I, C); }
    };
  }
  const pave = (l, h, p) => { const t = tas(), x = l / 2, z = p / 2; t.hexa([[-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z], [-x, h, -z], [x, h, -z], [x, h, z], [-x, h, z]]); const g = t.geo(); g.deleteAttribute('color'); return g; };
  /* Pièce de révolution autour de y. profil : [rayon, y], du bas vers le haut par l'extérieur. */
  function tour(profil, seg) {
    seg = seg || 28; const n = profil.length, nn = [], P = [], N = [], I = []; for (let i = 0; i < n - 1; i++) { const dr = profil[i + 1][0] - profil[i][0], dy = profil[i + 1][1] - profil[i][1], l = Math.hypot(dr, dy) || 1; nn.push([dy / l, -dr / l, l]); }
    for (let i = 0; i < n - 1; i++) {
      const moy = (j, d) => { if (j < 0 || j > n - 2) return d; const s = d[0] * nn[j][0] + d[1] * nn[j][1]; if (s < .55) return d; const x = d[0] * d[2] + nn[j][0] * nn[j][2], y = d[1] * d[2] + nn[j][1] * nn[j][2], l = Math.hypot(x, y); return [x / l, y / l]; }, A = moy(i - 1, nn[i]), B = moy(i + 1, nn[i]), b = P.length / 3;
      for (let k = 0; k <= seg; k++) { const t = k / seg * 2 * PI, c = Math.cos(t), s = Math.sin(t); P.push(profil[i][0] * c, profil[i][1], profil[i][0] * s, profil[i + 1][0] * c, profil[i + 1][1], profil[i + 1][0] * s); N.push(A[0] * c, A[1], A[0] * s, B[0] * c, B[1], B[0] * s); }
      for (let k = 0; k < seg; k++) { const q = b + k * 2; if (profil[i][0] > 1e-6) I.push(q, q + 1, q + 2); if (profil[i + 1][0] > 1e-6) I.push(q + 1, q + 3, q + 2); }
    }
    return geometrie(P, N, I);
  }
  const cyl = (r, h, seg, c) => { c = c == null ? Math.min(r, h) * .1 : c; const k = c * .3; return tour([[0, 0], [r - c, 0], [r - k, k], [r, c], [r, h - c], [r - k, h - k], [r - c, h], [0, h]], seg || 24); };
  /* Normales lissées tant que l'angle entre deux facettes reste faible. */
  function lisser(g, seuil) {
    const p = g.attributes.position, n = p.count, F = [], cles = new Map(), A = v3(), B = v3(), C = v3(), cos = Math.cos((seuil || 32) * PI / 180), N = new Float32Array(n * 3);
    for (let i = 0; i < n; i += 3) { A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1); C.fromBufferAttribute(p, i + 2); B.sub(A); C.sub(A); const f = B.clone().cross(C); F.push(f, f.clone().normalize()); }
    const cle = (i) => Math.round(p.getX(i) * 500) + ',' + Math.round(p.getY(i) * 500) + ',' + Math.round(p.getZ(i) * 500); for (let i = 0; i < n; i++) { const k = cle(i); if (!cles.has(k)) cles.set(k, []); cles.get(k).push(i / 3 | 0); }
    for (let i = 0; i < n; i++) { const m = F[(i / 3 | 0) * 2 + 1]; A.set(0, 0, 0); for (const f of cles.get(cle(i))) if (F[f * 2 + 1].dot(m) > cos) A.add(F[f * 2]); A.normalize(); N.set([A.x, A.y, A.z], i * 3); }
    g.setAttribute('normal', new T.BufferAttribute(N, 3)); return g;
  }
  /* Extrusion verticale d'une forme dessinée vue de dessus (son axe y pointe vers -z). b : biseau. */
  const extr = (f, h, b, seg) => { b = b || 0; const g = new T.ExtrudeGeometry(f, { depth: h - 2 * b, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 1, curveSegments: seg || 10 }); g.translate(0, 0, b); g.rotateX(-PI / 2); return lisser(g); };
  const rond = (r, x, y) => { const p = new T.Path(); p.absarc(x || 0, y || 0, r, 0, 2 * PI, true); return p; };
  const disque = (r) => { const s = new T.Shape(); s.absarc(0, 0, r, 0, 2 * PI, false); return s; };
  const rect = (l, p, r) => { const s = new T.Shape(), x = l / 2, y = p / 2; r = Math.min(r || 0, x, y); if (!r) { s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath(); return s; } s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, PI / 2); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, PI / 2, PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, PI, 1.5 * PI); return s; };
  const poly = (pts) => new T.Shape(pts.map((p) => new T.Vector2(p[0], p[1])));
  /* Boîte dont le dessus est percé de n x m puits rectangulaires (barrettes, prises, borniers). */
  function troue(n, m, px, pz, h, o) {
    o = { ax: .62, az: .62, bx: .36, bz: .36, prof: 1.4, corps: 0x292b2e, mur: 0x0a0a0b, fond: 0x040404, ...o }; const t = tas(), X = n * px / 2, Z = m * pz / 2;
    [[[-X, 0, -Z], [X, 0, -Z], [X, h, -Z], [-X, h, -Z], [0, 0, -1]], [[-X, 0, Z], [X, 0, Z], [X, h, Z], [-X, h, Z], [0, 0, 1]], [[-X, 0, -Z], [-X, 0, Z], [-X, h, Z], [-X, h, -Z], [-1, 0, 0]], [[X, 0, -Z], [X, 0, Z], [X, h, Z], [X, h, -Z], [1, 0, 0]], [[-X, 0, -Z], [X, 0, -Z], [X, 0, Z], [-X, 0, Z], [0, -1, 0]]].forEach((f) => t.face(f.slice(0, 4), f[4], o.corps));
    const S = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const x = (i + .5) * px - X, z = (j + .5) * pz - Z, q = (a, b, y) => S.map((s) => [x + s[0] * a, y, z + s[1] * b]), A = q(px / 2, pz / 2, h), B = q(o.ax, o.az, h), C = q(o.bx, o.bz, h - o.prof);
      for (let k = 0; k < 4; k++) { const l = (k + 1) % 4; t.face([A[k], A[l], B[l], B[k]], [0, 1, 0], o.corps); t.face([B[k], B[l], C[l], C[k]], [[0, .3, 1], [-1, .3, 0], [0, .3, -1], [1, .3, 0]][k], [o.mur2 || o.corps, o.mur2 || o.corps, o.mur, o.mur]); } t.face(C, [0, 1, 0], o.fond);
    }
    return t.geo();
  }
  /* Tige carrée à pointe, pour les broches mâles. */
  const picot = (h, c) => { const t = tas(), s = (c || .64) / 2, e = s * .45, k = Math.min(.8, h * .2); t.hexa([[-s, 0, -s], [s, 0, -s], [s, 0, s], [-s, 0, s], [-s, h - k, -s], [s, h - k, -s], [s, h - k, s], [-s, h - k, s]]); t.hexa([[-s, h - k, -s], [s, h - k, -s], [s, h - k, s], [-s, h - k, s], [-e, h, -e], [e, h, -e], [e, h, e], [-e, h, e]]); const g = t.geo(); g.deleteAttribute('color'); return g; };
  /* Patte de puce en aile de mouette, sortie vers +x. */
  const patte = (l, h, e) => { const t = tas(), z = e / 2, q = [[0, h], [l * .3, h], [l * .55, .12], [l, .12]]; for (let i = 0; i < 3; i++) t.face([[q[i][0], q[i][1], -z], [q[i + 1][0], q[i + 1][1], -z], [q[i + 1][0], q[i + 1][1], z], [q[i][0], q[i][1], z]], i === 1 ? [.8, .6, 0] : [0, 1, 0]); const g = t.geo(); g.deleteAttribute('color'); return g; };
  /* Section constante r (ou fonction de t) le long d'une courbe. */
  const tuyau = (courbe, r, n, k) => new T.TubeGeometry(courbe, n || 24, r, k || 7, false);
  class Helice extends T.Curve { constructor(r0, r1, h, n) { super(); Object.assign(this, { r0, r1, h, n }); } getPoint(t, o) { const w = t * this.n * 2 * PI, r = this.r0 + (this.r1 - this.r0) * t; return (o || v3()).set(r * Math.cos(w), t * this.h, r * Math.sin(w)); } }

  /* ---------- Circuits imprimés : une planche de texture par pièce, sérigraphie et marquages de puces ensemble. ---------- */
  const POLICE = '"Helvetica Neue", Arial, "Liberation Sans", sans-serif';
  function crayon(x, m, ox, oy) {
    const X = (v) => (v + ox) * m, Y = (v) => (v + oy) * m;
    return {
      x, m, X, Y,
      plein(a, b, l, h, c, r) { x.fillStyle = c; x.beginPath(); if (r) x.roundRect(X(a), Y(b), l * m, h * m, r * m); else x.rect(X(a), Y(b), l * m, h * m); x.fill(); },
      cadre(a, b, l, h, c, e, r) { x.strokeStyle = c; x.lineWidth = (e || .2) * m; x.beginPath(); x.roundRect(X(a), Y(b), l * m, h * m, (r || 0) * m); x.stroke(); },
      rond(a, b, r, c) { x.fillStyle = c; x.beginPath(); x.arc(X(a), Y(b), r * m, 0, 7); x.fill(); },
      anneau(a, b, r, e, c) { x.strokeStyle = c; x.lineWidth = e * m; x.beginPath(); x.arc(X(a), Y(b), r * m, 0, 7); x.stroke(); },
      trait(p, e, c) { x.strokeStyle = c; x.lineWidth = e * m; x.lineJoin = x.lineCap = 'round'; x.beginPath(); p.forEach((q, i) => (i ? x.lineTo(X(q[0]), Y(q[1])) : x.moveTo(X(q[0]), Y(q[1])))); x.stroke(); },
      texte(s, a, b, t, o) { o = { al: 'center', rot: 0, c: '#eef2f2', g: 600, ...o }; x.save(); x.translate(X(a), Y(b)); x.rotate(o.rot * PI / 180); x.font = o.g + ' ' + (t * m).toFixed(1) + 'px ' + POLICE; x.textAlign = o.al; x.textBaseline = 'middle'; x.fillStyle = o.c; if (o.esp) x.letterSpacing = o.esp * m + 'px'; x.fillText(s, 0, 0); x.restore(); }
    };
  }
  /* Pistes de cuivre sous le vernis : faisceaux parallèles coudés à 45°, et leurs vias. */
  function pistes(c, W, H, coul, graine, n) {
    let s = graine; const h = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < n; i++) {
      let x = (h() - .5) * W * .94, y = (h() - .5) * H * .94, d = Math.floor(h() * 4) * 90; const nb = 1 + Math.floor(h() * 4), P = [[x, y]]; for (let k = 0; k < 3 + h() * 3; k++) { const l = 2 + h() * 9; x = Math.max(-W / 2 + 1.5, Math.min(W / 2 - 1.5, x + Math.cos(d * PI / 180) * l)); y = Math.max(-H / 2 + 1.5, Math.min(H / 2 - 1.5, y + Math.sin(d * PI / 180) * l)); P.push([x, y]); d += h() < .5 ? 45 : -45; }
      for (let j = 0; j < nb; j++) { const Q = P.map((p) => [p[0] + j * .52, p[1] + j * .52]); c.trait(Q, .2 + (nb === 1 ? h() * .3 : 0), coul); [Q[0], Q[Q.length - 1]].forEach((p) => { c.rond(p[0], p[1], .38, coul); c.rond(p[0], p[1], .15, 'rgba(0,0,0,.45)'); }); }
    }
  }
  /* W x H mm de circuit et, dessous, les vignettes { nom: [largeur, hauteur, dessin] }. */
  function planche(a, cle, W, H, ppm, fond, dessin, vignettes, reglages) {
    return memo(a, 'planche:' + cle, () => {
      const zones = {}, v = { bord: [2, 2, (c) => c.plein(-2, -2, 4, 4, fond)], ...vignettes }, WT = Math.max(W, ...Object.values(v).map((z) => z[0])); let x = 0, y = H + (H ? .8 : 0), hl = 0;
      for (const n in v) { const [l, h] = v[n]; if (x + l > WT + .01) { x = 0; y += hl + .8; hl = 0; } zones[n] = [x, y, l, h]; x += l + .8; hl = Math.max(hl, h); } const HT = y + hl;
      const tex = a.texture(Math.round(WT * ppm), Math.round(HT * ppm), (ctx, l, h) => {
        ctx.fillStyle = fond; ctx.fillRect(0, 0, l, h); if (dessin) { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W * ppm, H * ppm); ctx.clip(); dessin(crayon(ctx, ppm, W / 2, H / 2)); ctx.restore(); }
        for (const n in v) { const z = zones[n]; ctx.save(); ctx.beginPath(); ctx.rect(z[0] * ppm, z[1] * ppm, z[2] * ppm, z[3] * ppm); ctx.clip(); v[n][2](crayon(ctx, ppm, z[0] + z[2] / 2, z[1] + z[3] / 2)); ctx.restore(); }
      });
      return { zones, WT, HT, mat: new T.MeshStandardMaterial({ map: tex, color: new T.Color().setScalar(.5), roughness: .46, ...reglages }), uv: (X, Z) => [(X + W / 2) / WT, 1 - (Z + H / 2) / HT] };
    });
  }
  /* Applique une vignette sur un rectangle horizontal. */
  function decal(pl, nom, l, p) { const z = pl.zones[nom]; l = l || z[2]; p = p || z[3]; const u0 = z[0] / pl.WT, u1 = (z[0] + z[2]) / pl.WT, v0 = 1 - z[1] / pl.HT, v1 = 1 - (z[1] + z[3]) / pl.HT; return geometrie([-l / 2, 0, -p / 2, l / 2, 0, -p / 2, l / 2, 0, p / 2, -l / 2, 0, p / 2], [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], [0, 1, 2, 0, 2, 3], null, [u0, v0, u1, v0, u1, v1, u0, v1]); }
  /* Plaque de circuit percée : le dessus prend la sérigraphie, les chants la couleur unie. */
  function plaque(pl, forme, ep) { const g = extr(forme, ep == null ? 1.6 : ep, 0, 14), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, z = pl.zones.bord, b = [(z[0] + z[2] / 2) / pl.WT, 1 - (z[1] + z[3] / 2) / pl.HT]; for (let i = 0; i < p.count; i++) { const q = n.getY(i) > .5 ? pl.uv(p.getX(i), p.getZ(i)) : b; u.setXY(i, q[0], q[1]); } return g; }

  /* ---------- Chantier : range les formes par matière, puis fusionne. ---------- */
  const mat4 = new T.Matrix4(), eul = new T.Euler(), qua = new T.Quaternion(), un = v3(1, 1, 1);
  function chantier(a) {
    const lots = new Map(), k = {
      a, ancres: {}, sens: {}, trous: [],
      add(lot, g, c, x, y, z, rx, ry, rz) {
        g = g.clone(); const n = g.attributes.position.count; if (!g.index) g.setIndex([...Array(n).keys()]); if (!g.attributes.uv) g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(n * 2), 2));
        if (!g.attributes.color) { const q = new T.Color(c == null ? 0xffffff : c), t = new Float32Array(n * 3); for (let i = 0; i < n; i++) { t[i * 3] = q.r; t[i * 3 + 1] = q.g; t[i * 3 + 2] = q.b; } g.setAttribute('color', new T.BufferAttribute(t, 3)); }
        g.applyMatrix4(mat4.compose(v3(x || 0, y || 0, z || 0), qua.setFromEuler(eul.set(rx || 0, ry || 0, rz || 0)), un)); g.clearGroups(); for (const n in g.attributes) if (!['position', 'normal', 'uv', 'color'].includes(n)) g.deleteAttribute(n); if (!lots.has(lot)) lots.set(lot, []); lots.get(lot).push(g); return k;
      },
      ancre(nom, x, y, z, s) { k.ancres[nom] = v3(x, y, z); k.sens[nom] = V(s || [0, 1, 0]).clone(); },
      livrer(M) {
        const S = new T.Matrix4().makeScale(E, E, E), pieces = []; if (M) S.multiply(M); lots.forEach((L, lot) => { const g = T.mergeGeometries(L, false); g.applyMatrix4(S); L.forEach((x) => x.dispose()); pieces.push([g, typeof lot === 'string' ? matiere(a, lot) : lot]); });
        for (const n in k.ancres) { k.ancres[n].applyMatrix4(S); if (M) k.sens[n].transformDirection(M); } k.trous.forEach((t) => t.applyMatrix4(S)); return { pieces, ancres: k.ancres, sens: k.sens, trous: k.trous };
      }
    };
    for (const n of Object.keys(REGLAGES)) k[n] = (g, c, x, y, z, rx, ry, rz) => k.add(n, g, c, x, y, z, rx, ry, rz);
    return k;
  }
  /* Coule un moule une seule fois par atelier, puis en tire des exemplaires. f(k) peut renvoyer une matrice de pose. */
  function piece(a, nom, cle, f) {
    const m = memo(a, 'piece:' + nom + JSON.stringify(cle || 0), () => { const k = chantier(a); return k.livrer(f(k)); }), g = new T.Group(); g.name = nom; m.pieces.forEach(([geo, mt]) => g.add(new T.Mesh(geo, mt)));
    g.userData.ancres = {}; g.userData.sens = {}; for (const n in m.ancres) { g.userData.ancres[n] = m.ancres[n].clone(); g.userData.sens[n] = m.sens[n].clone(); } if (m.trous.length) g.userData.trous = m.trous.map((t) => t.clone()); return g;
  }
  const sousPiece = (a, nom, cle, f, x, y, z) => { const g = piece(a, nom, cle, f); g.position.set(x * E, y * E, z * E); delete g.userData.ancres; delete g.userData.sens; return g; };

  /* ---------- Petits composants posés sur les circuits. ---------- */
  const NOIR = 0x26282b, PUCE = 0x2f3235, ACIER = 0xd8dddf, OR = 0xf4cf74, ETAIN = 0xd2d7d9;
  const cms = (k, x, y, z, r, c, l) => { l = l || 2; const s = r ? PI / 2 : 0, p = l * .6; k.plast(pave(l * .64, .62, p), c == null ? 0x2a2c2f : c, x, y, z, 0, s); [-1, 1].forEach((e) => k.metal(pave(l * .2, .64, p * 1.03), ETAIN, x + (r ? 0 : e * l * .41), y, z + (r ? e * l * .41 : 0), 0, s)); };
  const quartz = (k, x, y, z, r, l) => { l = l || 11; k.poli(extr(rect(l, 4.6, 2.3), .5, .12, 8), ACIER, x, y, z, 0, r ? PI / 2 : 0); k.poli(extr(rect(l - .8, 3.8, 1.9), 3.5, .35, 8), ACIER, x, y, z, 0, r ? PI / 2 : 0); };
  const chimique = (k, x, y, z, r, h) => { r = r || 3.1; h = h || 5.4; k.plast(bloc(r * 2.1, .9, r * 2.1, .3), NOIR, x, y, z); k.metal(tour([[r, .5], [r, 1.1], [r - .25, 1.35], [r - .25, 1.6], [r, 1.85], [r, h - .4], [r - .4, h], [0, h]], 28), 0xd3d7d8, x, y, z); const s = new T.Shape(); s.absarc(0, 0, r - .45, PI * .68, PI * 1.32); k.mat(extr(s, .05), 0x2a2c2f, x, y + h - .02, z); };
  const bouton = (k, x, y, z, c) => { k.metal(bloc(6, 3.2, 6, .25), 0xb7bcbe, x, y, z); k.plast(cyl(1.75, 1.6, 20, .2), c == null ? 0x2a2c2f : c, x, y + 3.1, z); [-1, 1].forEach((i) => [-1, 1].forEach((j) => { k.metal(pave(1.2, .3, .7), ETAIN, x + i * 3.5, y, z + j * 2.25); k.plast(cyl(.45, .15, 8), NOIR, x + i * 2.2, y + 3.15, z + j * 2.2); })); };
  const regulateur = (k, x, y, z, r) => { const g = r ? PI / 2 : 0, w = (dx, dz) => (r ? [x + dz, z - dx] : [x + dx, z + dz]); k.verni(bloc(6.5, 1.7, 3.5, .2), PUCE, x, y + .1, z, 0, g); let q = w(0, -2.6); k.metal(pave(3, .5, 1.9), ETAIN, q[0], y, q[1], 0, g); [-2.3, 0, 2.3].forEach((i) => { q = w(i, 2.4); k.metal(pave(.75, .5, 1.6), ETAIN, q[0], y, q[1], 0, g); }); };
  /* Puce à pattes sur 2 ou 4 côtés. */
  const puce = (k, x, y, z, l, p, h, nx, nz, pas) => {
    k.plast(bloc(l, h - .15, p, .18), PUCE, x, y + .15, z); const L = 1.15, e = pas * .5;
    for (let i = 0; i < nx; i++) { const d = (i - (nx - 1) / 2) * pas; k.metal(patte(L, h * .5, e), ETAIN, x + d, y, z + p / 2 - .05, 0, -PI / 2); k.metal(patte(L, h * .5, e), ETAIN, x + d, y, z - p / 2 + .05, 0, PI / 2); }
    for (let i = 0; i < nz; i++) { const d = (i - (nz - 1) / 2) * pas; k.metal(patte(L, h * .5, e), ETAIN, x + l / 2 - .05, y, z + d); k.metal(patte(L, h * .5, e), ETAIN, x - l / 2 + .05, y, z + d, 0, PI); }
  };
  /* Barrette mâle n x m, socle noir et picots. */
  const males = (k, n, m, x, y, z, o) => { o = { ry: 0, haut: 8.5, c: ACIER, socle: NOIR, ...o }; const co = Math.cos(o.ry), si = Math.sin(o.ry); k.plast(bloc(n * 2.54, 2.5, m * 2.54, .25), o.socle, x, y, z, 0, o.ry); const g = picot(o.haut); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = (i - (n - 1) / 2) * 2.54, b = (j - (m - 1) / 2) * 2.54; k.metal(g, o.c, x + a * co + b * si, y + 2.3, z - a * si + b * co); } };
  const etain = (k, x, y, z, r) => k.poli(tour([[r || .8, 0], [(r || .8) * .55, .35], [.25, .8], [0, .85]], 10), ACIER, x, y, z);
  const entretoises = (k, h, couleur) => { if (!h) return null; const T0 = k.trous.slice(); T0.forEach((t) => { k.metal(cyl(2.6, h, 6, .15), couleur || OR, t.x, -h, t.z); k.metal(tour([[2.6, 1.6], [2.6, 2.6], [2, 3.3], [0, 3.5]], 18), ACIER, t.x, 0, t.z); k.mat(pave(3.2, .1, .5), 0x3a3d3f, t.x, 3.42, t.z); k.mat(pave(.5, .1, 3.2), 0x3a3d3f, t.x, 3.42, t.z); }); return new T.Matrix4().makeTranslation(0, h, 0); };

  /* ---------- Cartes Arduino ---------- */
  const suite = (d, f, p) => { const r = []; for (let i = d; p < 0 ? i >= f : i <= f; i += p) r.push(i); return r; };
  function arduino(a, type, o) {
    o = { entretoises: 0, ...o }; const M = type === 'mega', W = M ? 101.6 : 68.58, H = 53.34, at = (x, y) => [x - W / 2, H / 2 - y], bleu = '#143f86';
    const trous = M ? [[15.24, 50.8], [13.97, 2.54], [90.17, 50.8], [96.52, 2.54]] : [[15.24, 50.8], [13.97, 2.54], [66.04, 35.56], [66.04, 7.62]];
    const contour = M ? [[0, 0], [96.52, 0], [99.06, 2.54], [99.06, 12.7], [101.6, 15.24], [101.6, 49.53], [99.06, 52.07], [99.06, 53.34], [0, 53.34]] : [[0, 0], [64.77, 0], [66.04, 1.27], [66.04, 12.7], [68.58, 15.24], [68.58, 48.26], [66.04, 50.8], [66.04, 53.34], [0, 53.34]];
    /* Rangées de broches : abscisse de la première, ordonnée, noms de gauche à droite. */
    const D = (l) => l.map((n) => 'D' + n), A = (d, f) => suite(d, f, 1).map((n) => 'A' + n), R = [[18.796, 50.8, ['SCL', 'SDA', 'AREF', 'GND3', ...D(suite(13, 8, -1))]], [45.72, 50.8, D(suite(7, 0, -1))], [27.94, 2.54, ['NC', 'IOREF', 'RESET', '3V3', '5V', 'GND1', 'GND2', 'VIN']]];
    if (M) R.push([68.58, 50.8, D(suite(14, 21, 1))], [50.8, 2.54, A(0, 7)], [73.66, 2.54, A(8, 15)]); else R.push([50.8, 2.54, A(0, 5)]);
    const net = (n) => n.replace(/^D/, '').replace(/^GND\d/, 'GND').replace('NC', ''), pwm = M ? suite(2, 13, 1) : [3, 5, 6, 9, 10, 11];
    const pl = planche(a, 'arduino-' + type, W, H, M ? 19 : 22, bleu, (c) => {
      pistes(c, W, H, 'rgba(74,128,205,.34)', M ? 77 : 31, M ? 95 : 62); trous.forEach((t) => { const [x, z] = at(...t); c.rond(x, z, 3.1, '#1b4b98'); c.anneau(x, z, 2.05, .8, '#cfd6d8'); });
      R.forEach(([x0, y0, noms]) => { const haut = y0 > 20; noms.forEach((n, i) => { const [x, z] = at(x0 + i * 2.54, y0), s = net(n), no = +s; c.texte((pwm.includes(no) && haut ? '~' : '') + s, x, z + (haut ? 1.9 : -1.9), 1.55, { rot: -90, al: haut ? 'right' : 'left' }); }); const [xa, za] = at(x0 - 1.27, y0), l = noms.length * 2.54; c.cadre(xa - .1, za - 1.4, l + .2, 2.8, '#e8eded', .18); });
      const t = (s, x, y, h, op) => { const q = at(x, y); c.texte(s, q[0], q[1], h, op); }, trait = (x1, x2, y) => c.trait([at(x1, y), at(x2, y)], .18, '#e8eded');
      t('DIGITAL (PWM ~)', M ? 41 : 49, 43.2, 1.8); trait(M ? 50.5 : 58.5, M ? 64 : 64.5, 43.2); t('POWER', 42, 9.6, 1.6); if (M) { t('ANALOG IN', 71, 9.2, 1.8); t('COMMUNICATION', 77.5, 43.4, 1.7); t('MEGA', 72, 18.4, 4.6, { g: 700, al: 'left' }); t('2560', 72, 13.8, 4.6, { g: 700, al: 'left' }); } else { t('ANALOG IN', 57, 9.6, 1.6); t('UNO', 41, 33.2, 6, { g: 700 }); t('R3', 52.5, 33.2, 6, { g: 400 }); c.cadre(at(48.6, 0)[0], at(0, 36.9)[1], 8, 7.4, '#e8eded', .3, .8); }
      t('RESET', M ? 74 : 5.6, M ? 32.4 : 45.2, 1.2); t('ICSP', M ? 64.6 : 64.6, 22.6, 1.3); t('TX', 29.8, 38.4, 1.2); t('RX', 29.8, 35.8, 1.2); t('L', 29.8, 41, 1.2); t('ON', M ? 87.2 : 63.4, M ? 37 : 40.4, 1.2);
      if (M) { for (let i = 0; i < 18; i++) { const g = i === 0 ? ['5V', '5V'] : i === 17 ? ['GND', 'GND'] : [20 + i * 2, 21 + i * 2], q = at(92.3, 50.8 - i * 2.54), r = at(98.2, 50.8 - i * 2.54); c.texte('' + g[0], q[0], q[1], 1.35, { al: 'right' }); c.texte('' + g[1], r[0], r[1], 1.2, { al: 'left' }); } const b = at(92.71, 52.07); c.cadre(b[0], b[1], 5.08, 45.72, '#e8eded', .18); }
    }, {
      mcu: M ? [13, 13, (c) => { c.plein(-9, -9, 18, 18, '#3a3e42'); c.texte('ATMEGA2560', 0, -1.6, 1.5, { c: '#a9adaf', g: 500 }); c.texte('16AU', 0, .5, 1.5, { c: '#a9adaf', g: 500 }); c.rond(-5, 5, .6, '#101113'); }] : [33, 6, (c) => { c.plein(-20, -5, 40, 10, '#3a3e42'); c.texte('ATMEGA328P-PU', -1, .1, 2, { c: '#a9adaf', g: 500 }); c.rond(-15.4, 0, .9, '#0d0e0f'); }]
    });
    return piece(a, M ? 'arduinoMega' : 'arduinoUno', o, (k) => {
      const f = poly(contour.map((p) => [p[0] - W / 2, p[1] - H / 2])); trous.forEach((t) => { f.holes.push(rond(1.6, t[0] - W / 2, t[1] - H / 2)); const q = at(...t); k.trous.push(v3(q[0], 0, q[1])); }); k.add(pl.mat, plaque(pl, f)); const y = 1.6;
      R.forEach(([x0, y0, noms]) => { const [x, z] = at(x0 + (noms.length - 1) * 1.27, y0); k.mat(troue(noms.length, 1, 2.54, 2.54, 8.5), null, x, y, z); noms.forEach((n, i) => k.ancre(n, at(x0 + i * 2.54, y0)[0], y + 8.5, z)); });
      if (M) { const [x, z] = at(95.25, 29.21); k.mat(troue(2, 18, 2.54, 2.54, 8.5), null, x, y, z); for (let i = 0; i < 18; i++) [0, 1].forEach((j) => { const q = at(93.98 + j * 2.54, 50.8 - i * 2.54); k.ancre(i === 0 ? (j ? '5V3' : '5V2') : i === 17 ? (j ? 'GND5' : 'GND4') : 'D' + (20 + i * 2 + j), q[0], y + 8.5, q[1]); }); }
      k.ancre('GND', ...k.ancres.GND1.toArray());
      /* USB-B, prise jack, régulateur, condensateurs, quartz */
      let q = at(9.5, 38); k.metal(troue(1, 1, 10.9, 12, 16, { ax: 4.6, az: 5.1, bx: 4.3, bz: 4.8, prof: 9, corps: ACIER, mur2: 0x6d7173, mur: 0x2a2c2d, fond: 0x141516 }), null, q[0], y + 5.45, q[1], 0, 0, PI / 2); k.plast(bloc(8, 3.1, 5.6, .3), 0xe9e9e4, q[0] - 11.6, y + 3.9, q[1]); [-2, 0, 2].forEach((d) => k.metal(pave(7, .15, .9), OR, q[0] - 11.6, y + 7, q[1] + d)); [-3, 3].forEach((d) => { k.mat(pave(4.4, .03, 1.5), 0x34383a, q[0] - 10, y + 10.9, q[1] + d); k.metal(pave(3.8, .22, 1), ACIER, q[0] - 10.4, y + 10.9, q[1] + d); }); k.ancre('USB', q[0] - 16, y + 5.45, q[1], [-1, 0, 0]);
      q = at(5, 8.14); { const arche = new T.Shape(), droit = (f, l, c, x) => { const e = extr(f, l, .3, 16); e.rotateX(PI / 2); e.rotateY(-PI / 2); k.plast(e, c, x, y + 6.5, q[1]); }; arche.moveTo(-4.5, -6.5); arche.lineTo(4.5, -6.5); arche.absarc(0, 0, 4.5, 0, PI); arche.closePath(); const col = rect(9.1, 11.1, .8); arche.holes.push(rond(3.2)); const c2 = new T.Shape(col.getPoints(5).map((p) => new T.Vector2(p.x, p.y - .95))); c2.holes.push(rond(3.2)); droit(arche, 11, NOIR, q[0] + 6.7); droit(c2, 3.4, NOIR, q[0] - 4.3); k.mat(cyl(3.3, 1, 20, 0), 0x050505, q[0] + 4, y + 6.5, q[1], 0, 0, PI / 2); k.poli(cyl(1, 8.6, 12, .4), ACIER, q[0] + 3, y + 6.5, q[1], 0, 0, PI / 2); }
      k.ancre('JACK', q[0] - 8.8, y + 6.4, q[1], [-1, 0, 0]);
      q = at(8, 22); regulateur(k, q[0], y, q[1]); [7.6, 15.2].forEach((v) => { const p = at(18.2, v); chimique(k, p[0], y, p[1]); }); q = at(17.2, 28.6); quartz(k, q[0], y, q[1]);
      q = at(M ? 23 : 21, 37.4); if (M) puce(k, q[0], y, q[1], 9.9, 3.9, 1.6, 8, 0, 1.27); else puce(k, q[0], y, q[1], 5, 5, .9, 8, 8, .5);
      if (!M) { q = at(20.4, 42.9); males(k, 3, 2, q[0], y, q[1], { haut: 8 }); } q = at(64.6, 28); males(k, 2, 3, q[0], y, q[1], { haut: 8 });
      q = M ? at(74, 28) : at(5.6, 49.4); bouton(k, q[0], y, q[1], M ? 0xc8402e : 0xb3392c);
      if (M) { q = at(48, 27.5); puce(k, q[0], y, q[1], 14, 14, 1.4, 25, 25, .5); k.add(pl.mat, decal(pl, 'mcu'), null, q[0], y + 1.43, q[1]); q = at(35, 21); quartz(k, q[0], y, q[1], true); } else {
        q = at(44.6, 16.4); k.mat(bloc(35.8, 4.4, 10, .3), 0x121315, q[0], y, q[1]); k.plast(bloc(34.8, 3.4, 6.5, .35), PUCE, q[0], y + 5, q[1]); k.add(pl.mat, decal(pl, 'mcu'), null, q[0], y + 8.43, q[1]);
        const g = pave(1.3, 1.6, .25), g2 = pave(.5, 2, .25); for (let i = 0; i < 14; i++) [-1, 1].forEach((s) => { const x = q[0] + (i - 6.5) * 2.54; k.metal(g, ETAIN, x, y + 5.5, q[1] + s * 3.55); k.metal(g2, ETAIN, x, y + 4, q[1] + s * 3.65); }); }
      const L = M ? [[29, 24], [29, 27], [29, 30], [40, 34], [44, 37.6], [52, 38.2], [58, 33], [58, 22], [40, 16], [46, 16.4], [54, 16.4], [84, 26], [84, 29], [84, 32], [80, 35], [12, 26, 1], [26, 14, 1]] : [[29, 24.6], [33, 24.6], [37, 24.6], [52, 24.4], [56, 24.4], [29, 28], [13, 46.8, 1], [60.4, 33], [60.4, 30, 1], [26.4, 31.6, 1], [47, 39.6], [51, 39.6], [36, 39.6], [40, 39.6], [12, 23, 1], [25.4, 14, 1]]; L.forEach((p, i) => { const r = at(p[0], p[1]); cms(k, r[0], y, r[1], p[2], i % 3 ? 0x2a2c2f : 0xa98b62); });
      [[27.6, 38.4, 0xe8d48a], [27.6, 35.8, 0xe8d48a], [27.6, 41, 0xe8d48a], [M ? 85 : 61, M ? 37 : 40.4, 0x9fe08a]].forEach((p) => { const r = at(p[0], p[1]); k.verni(pave(1.5, .75, .85), p[2], r[0], y, r[1]); });
      return entretoises(k, o.entretoises);
    });
  }

  /* ---------- Raspberry Pi 4 ---------- */
  const GPIO = '3V3 5V GPIO2 5V GPIO3 GND GPIO4 GPIO14 GND GPIO15 GPIO17 GPIO18 GPIO27 GND GPIO22 GPIO23 3V3 GPIO24 GPIO10 GND GPIO9 GPIO25 GPIO11 GPIO8 GND GPIO7 ID_SD ID_SC GPIO5 GND GPIO6 GPIO12 GPIO13 GND GPIO19 GPIO16 GPIO26 GPIO20 GND GPIO21'.split(' ');
  function raspberryPi4(a, o) {
    o = { entretoises: 0, ...o }; const W = 85, H = 56, at = (x, y) => [x - W / 2, H / 2 - y], trous = [[3.5, 3.5], [61.5, 3.5], [3.5, 52.5], [61.5, 52.5]];
    const pl = planche(a, 'pi4', W, H, 20, '#17693f', (c) => {
      pistes(c, W, H, 'rgba(92,184,128,.30)', 41, 120); trous.forEach((t) => { const [x, z] = at(...t); c.rond(x, z, 3.1, '#d5b964'); c.rond(x, z, 1.6, '#17693f'); }); const t = (s, x, y, h, op) => { const q = at(x, y); c.texte(s, q[0], q[1], h, op); };
      const g = at(7.1, 55.04); c.cadre(g[0], g[1], 50.8, 5.08, '#eef4ef', .2); t('GPIO', 62.6, 46.6, 1.7, { al: 'left' }); t('1', 6, 51.2, 1.3); t('2', 6, 53.8, 1.3); t('RASPBERRY PI 4 MODEL B', 35, 45.6, 2, { g: 700 }); t('4 GB', 52, 20.6, 1.4); t('HDMI 0', 26, 9.4, 1.3); t('HDMI 1', 39.5, 9.4, 1.3); t('PWR IN', 11.2, 10.6, 1.3); t('DISPLAY', 7.6, 28, 1.3, { rot: 90 }); t('CAMERA', 49.4, 12, 1.3, { rot: 90 }); t('A/V', 54, 16, 1.2);
    }, { soc: [10, 10, (c) => { c.plein(-6, -6, 12, 12, '#c4c9cb'); c.texte('BCM2711', 0, -1.4, 1.45, { c: '#5b6164' }); c.texte('SoC', 0, .8, 1.3, { c: '#5b6164', g: 500 }); }], ram: [9, 6, (c) => { c.plein(-6, -6, 12, 12, '#3a3e42'); c.texte('LPDDR4', 0, 0, 1.4, { c: '#a9adaf', g: 500 }); }] });
    return piece(a, 'raspberryPi4', o, (k) => {
      const f = rect(W, H, 3); trous.forEach((t) => { f.holes.push(rond(1.35, t[0] - W / 2, t[1] - H / 2)); const q = at(...t); k.trous.push(v3(q[0], 0, q[1])); }); k.add(pl.mat, plaque(pl, f, 1.4)); const y = 1.4; let q = at(32.5, 52.5);
      males(k, 20, 2, q[0], y, q[1], { c: OR }); GPIO.forEach((n, i) => { const p = at(8.37 + (i >> 1) * 2.54, i % 2 ? 53.77 : 51.23); k.ancre('P' + (i + 1), p[0], y + 2.5, p[1]); if (!k.ancres[n]) k.ancre(n, p[0], y + 2.5, p[1]); });
      /* Puce sous capot métallique, mémoire, contrôleurs, module radio */
      q = at(29.4, 32.4); k.plast(bloc(15, .8, 15, .1), 0x1d4a34, q[0], y, q[1]); k.metal(extr(rect(13.6, 13.6, 1.4), 1.5, .3), 0xc6cbcd, q[0], y + .8, q[1]); k.add(pl.mat, decal(pl, 'soc'), null, q[0], y + 2.33, q[1]);
      q = at(44, 32.4); k.plast(bloc(10, 1, 14.5, .12), PUCE, q[0], y, q[1]); k.add(pl.mat, decal(pl, 'ram', 9, 6), null, q[0], y + 1.03, q[1]); q = at(57, 27); puce(k, q[0], y, q[1], 7, 7, .9, 12, 12, .5); q = at(56, 40); puce(k, q[0], y, q[1], 6, 6, .9, 10, 10, .5); q = at(11, 40.6); k.metal(bloc(12, 1.6, 10, .3), 0xc4c9cb, q[0], y, q[1]); q = at(19.6, 21); puce(k, q[0], y, q[1], 5, 5, .9, 8, 8, .5); q = at(17, 27.5); k.metal(bloc(3.2, .9, 2.5, .15), ACIER, q[0], y, q[1]);
      /* USB 3 et USB 2 à deux étages, Ethernet */
      [[27, 0x2b6fd0], [9, 0x2a2c2f]].forEach(([v, c], i) => { const p = at(87.6, v); k.metal(troue(2, 1, 7.8, 13.4, 17.4, { ax: 2.75, az: 6.1, bx: 2.75, bz: 6.1, prof: 10, corps: ACIER, mur2: 0x8d9294, mur: 0x303233, fond: 0x121314 }), null, p[0] - 17.4, y + 7.8, p[1], 0, 0, -PI / 2); [3.9, 11.7].forEach((h) => { k.plast(bloc(9, 1.9, 11, .2), c, p[0] - 5.2, y + h + .3, p[1]); }); [-3.4, 3.4].forEach((d) => { k.mat(pave(3.6, .03, 1.5), 0x34383a, p[0] - 5, y + 15.6, p[1] + d); k.metal(pave(3, .22, 1), ACIER, p[0] - 5.4, y + 15.6, p[1] + d); }); k.ancre(i ? 'USB2' : 'USB3', p[0], y + 3.9, p[1], [1, 0, 0]); });
      q = at(87.6, 45.75); k.metal(troue(1, 1, 13.5, 15.9, 21.2, { ax: 4.7, az: 6, bx: 4.7, bz: 6, prof: 11, corps: ACIER, mur2: 0x33363a, mur: 0x1c1e20, fond: 0x0c0d0e }), null, q[0] - 21.2, y + 6.75, q[1], 0, 0, -PI / 2); k.plast(bloc(8, 1.4, 6.6, .2), 0x2a2c2f, q[0] - 4.1, y + 1.9, q[1]); k.verni(pave(.2, 1.5, 2.4), 0xe0a63a, q[0] + .05, y + 11.6, q[1] - 5.2); k.verni(pave(.2, 1.5, 2.4), 0x6bc04b, q[0] + .05, y + 11.6, q[1] + 5.2); for (let i = 0; i < 8; i++) k.metal(pave(7, .15, .5), OR, q[0] - 6, y + 10.4, q[1] + (i - 3.5) * 1.02); k.ancre('ETHERNET', q[0], y + 6.7, q[1], [1, 0, 0]);
      /* USB-C, micro-HDMI, audio */
      const bas = (x, l, h, p, r, nom) => { const z = at(x, -1.2), s = rect(l, h, r); s.holes.push((() => { const t = rect(l - .7, h - .7, Math.max(.2, r - .3)); return new T.Path(t.getPoints(6)); })()); k.metal(extr(s, p, 0, 6), ACIER, z[0], y + h / 2 + .1, z[1] - p, PI / 2); k.mat(pave(l - .8, .1, h - .8), 0x0c0d0e, z[0], y + h / 2 + .1, z[1] - 3, PI / 2); k.plast(pave(l * .62, .6, 3), 0x2a2c2f, z[0], y + h / 2 - .2, z[1] - 2); k.metal(pave(l - .4, .3, p - .4), ACIER, z[0], y + h - .3, z[1] - p / 2); k.metal(bloc(l - .3, h - .3, .6, .1), ACIER, z[0], y + .25, z[1] - p + .3); k.ancre(nom, z[0], y + h / 2, z[1], [0, 0, 1]); };
      bas(11.2, 9, 3.3, 7.4, 1.6, 'USBC'); bas(26, 6.8, 3.2, 7.6, .8, 'HDMI0'); bas(39.5, 6.8, 3.2, 7.6, .8, 'HDMI1'); q = at(54, 6.5); k.plast(bloc(7, 5.8, 12, .3), NOIR, q[0], y, q[1]); k.plast(tour([[1.8, 1.9], [1.8, 0], [3, 0], [3, 2], [2.7, 2.3], [1.8, 2.3], [1.8, .1]], 20), 0x26282a, q[0], y + 3, q[1] + 6, PI / 2); k.mat(cyl(1.8, .1, 16, 0), 0x050505, q[0], y + 3, q[1] + 6.4, PI / 2);
      /* Connecteurs de nappe et petits composants */
      [[46.4, 11.4, 'CSI'], [4, 28, 'DSI']].forEach(([x, v, n]) => { const p = at(x, v); k.plast(bloc(2.6, 5.2, 21, .2), 0xe6e4dc, p[0], y, p[1]); k.plast(bloc(3, 1.2, 22.4, .2), 0x2a2c2f, p[0], y + 4.4, p[1]); k.ancre(n, p[0], y + 5.6, p[1]); });
      [[8, 17.5], [14, 16.5], [20, 15.6], [31, 17], [35.6, 18.4], [31, 13.2], [41, 21], [52, 24], [52, 18.4], [22, 27.6, 1], [21.4, 37, 1], [38, 41, 0], [48.5, 43, 0], [60, 34, 1], [63, 40, 1], [5.4, 14, 1], [66, 19, 1], [63.4, 10.4, 1]].forEach((p, i) => { const r = at(p[0], p[1]); cms(k, r[0], y, r[1], p[2], i % 2 ? 0xa98b62 : 0x2a2c2f, 1.6); }); q = at(18, 11.4); k.plast(bloc(4.2, 2, 4.2, .4), 0x4a4d50, q[0], y, q[1]); q = at(58.5, 46.4); males(k, 2, 2, q[0], y, q[1], { c: OR, haut: 7 });
      return entretoises(k, o.entretoises);
    });
  }

  /* Bande souple (nappe) le long d'une courbe, largeur portée par l'axe w. */
  function bande(points, l, w, ep) {
    const c = new T.CatmullRomCurve3(points.map(V), false, 'centripetal'), n = Math.max(12, points.length * 10), t = tas(), P = c.getSpacedPoints(n), W = V(w).clone().normalize().multiplyScalar(l / 2), N = P.map((p, i) => { const d = P[Math.min(n, i + 1)].clone().sub(P[Math.max(0, i - 1)]); return d.cross(W).normalize().multiplyScalar(ep / 2); });
    for (let i = 0; i < n; i++) [1, -1].forEach((s) => { const a = P[i].clone().addScaledVector(N[i], s), b = P[i + 1].clone().addScaledVector(N[i + 1], s); t.face([a.clone().add(W), b.clone().add(W), b.clone().sub(W), a.clone().sub(W)].map((p) => p.toArray()), N[i].clone().normalize().multiplyScalar(s).toArray()); }); const g = t.geo(); g.deleteAttribute('color'); return g;
  }
  const debout = (y, z, retourne) => { const m = new T.Matrix4().makeRotationX(PI / 2); if (retourne) m.multiply(new T.Matrix4().makeRotationY(PI)); return new T.Matrix4().makeTranslation(0, y, z).multiply(m); };

  /* ---------- Module caméra ---------- */
  function cameraPi(a, o) {
    o = { pose: 'debout', nappe: true, ...o }; const W = 25, H = 24, trous = [[-10.5, -9.9], [10.5, -9.9], [-10.5, 2.6], [10.5, 2.6]], couche = o.pose === 'couche', bas = o.nappe === true ? 13 : 12;
    const pl = planche(a, 'camera', W, H, 28, '#17693f', (c) => { pistes(c, W, H, 'rgba(92,184,128,.32)', 9, 26); trous.forEach((t) => { c.anneau(t[0], t[1], 1.45, .8, '#d9c27a'); }); c.texte('CAMERA V2', 0, 10.2, 1.5); c.cadre(-4.7, -4.9, 9.4, 9.4, '#eef4ef', .15); });
    return piece(a, 'cameraPi', o, (k) => {
      const f = rect(W, H, 2); trous.forEach((t) => { f.holes.push(rond(1.1, t[0], -t[1])); k.trous.push(v3(t[0], 0, t[1])); }); k.add(pl.mat, plaque(pl, f, 1)); const y = 1;
      k.plast(bloc(8.6, 3, 8.6, .3), 0x2a2c2f, 0, y, -.2); k.plast(tour([[4.1, 3], [4.1, 4.6], [3.8, 5], [2.5, 5], [1.7, 4.3], [1.7, 4.2]], 32), 0x141517, 0, y, -.2); k.verni(tour([[1.7, 4.15], [1.2, 4.5], [.6, 4.66], [0, 4.7]], 24), 0x1c2440, 0, y, -.2); k.plast(bloc(8.4, 1.4, 3.4, .2), 0x2a2320, 0, y, 6.6); k.metal(pave(6.5, .12, 3), 0xb98544, 0, y + .3, 4.8);
      [[-8.8, -3], [-8.8, -1], [8.8, -4], [8.8, -2], [-7, 7.4], [7.6, 6.4]].forEach((p, i) => cms(k, p[0], y, p[1], i > 3, i % 2 ? 0xa98b62 : 0x2a2c2f, 1.4)); k.plast(bloc(21, 2.7, 5.6, .2), 0xe9e7df, 0, -2.7, 8.8); k.plast(bloc(22, 1.3, 1.6, .2), 0x2a2c2f, 0, -2.1, 11.2); k.ancre('nappe', 0, -1.4, 12.2, [0, 0, 1]);
      if (o.nappe) { const inv = couche ? null : 1, pts = Array.isArray(o.nappe) ? o.nappe.map((p) => { const q = V(p); return inv ? [q.x / E, q.z / E - 1.5, -q.y / E + bas] : [q.x / E, q.y / E - 2.7, q.z / E]; }) : couche ? [[0, -1.6, 11], [0, -1.9, 16], [0, -2.4, 24], [0, -2.4, 50], [0, -2.4, 72]] : [[0, -1.5, 10], [0, -1.7, 11.6], [0, -3.4, 12.6], [0, -8, 12.75], [0, -30, 12.75], [0, -62, 12.75]];
        k.plast(bande(pts, 16, [1, 0, 0], .25), 0xf1f1ec); const n = pts.length, u = V(pts[n - 1]), d = u.clone().sub(V(pts[n - 2])).normalize(); k.plast(bande([u.clone().addScaledVector(d, -5).toArray(), u.clone().addScaledVector(d, .1).toArray()], 16.2, [1, 0, 0], .5), 0x2f6cc4); k.ancre('nappeFin', ...u.toArray(), d.toArray()); }
      return couche ? new T.Matrix4().makeTranslation(0, 2.7, 0) : debout(bas, 1.5);
    });
  }

  /* ---------- Capteur à ultrasons HC-SR04 ---------- */
  function hcsr04(a, o) {
    o = { pose: 'debout', broches: 'haut', ...o }; const W = 45, H = 20, noms = ['VCC', 'TRIG', 'ECHO', 'GND'], trous = [[-20.6, -8], [20.6, -8], [-20.6, 8], [20.6, 8]];
    const pl = planche(a, 'hcsr04', W, H, 26, '#0f4b8f', (c) => { pistes(c, W, H, 'rgba(84,150,214,.30)', 17, 26); trous.forEach((t) => c.anneau(t[0], t[1], 1.4, .8, '#cfd6d8')); c.texte('HC-SR04', 0, -2.4, 2.1); c.texte('T', -20.4, -4.4, 2.6); c.texte('R', 20.4, -4.4, 2.6); ['Vcc', 'Trig', 'Echo', 'Gnd'].forEach((n, i) => c.texte(n, (i - 1.5) * 2.54, 6.6, 1.55, { rot: -90, al: 'left' })); }, {
      grille: [14, 14, (c) => { c.plein(-7, -7, 14, 14, '#0b0c0d'); const g = c.x.createRadialGradient(c.X(-.8), c.Y(-.8), 0, c.X(0), c.Y(0), 5.6 * c.m); g.addColorStop(0, '#8b9296'); g.addColorStop(.25, '#4d5357'); g.addColorStop(.7, '#1c1f21'); g.addColorStop(1, '#0b0c0d'); c.x.fillStyle = g; c.x.fillRect(c.X(-7), c.Y(-7), 14 * c.m, 14 * c.m); for (let i = -7; i <= 7; i += .62) { c.trait([[i, -7], [i, 7]], .15, '#a3aaad'); c.trait([[-7, i], [7, i]], .15, '#8c9396'); } }]
    });
    return piece(a, 'hcsr04', o, (k) => {
      const f = rect(W, H, .4); trous.forEach((t) => { f.holes.push(rond(1, t[0], -t[1])); k.trous.push(v3(t[0], 0, t[1])); }); k.add(pl.mat, plaque(pl, f)); const y = 1.6;
      const g = decal(pl, 'grille'), G = (() => { const n = 40, P = [0, 0, 0], N = [0, 1, 0], I = [], U = [], z = pl.zones.grille, uv = (x, w) => U.push((z[0] + 7 + x) / pl.WT, 1 - (z[1] + 7 + w) / pl.HT); uv(0, 0); for (let i = 0; i <= n; i++) { const t = i / n * 2 * PI, x = 6.95 * Math.cos(t), w = 6.95 * Math.sin(t); P.push(x, 0, w); N.push(0, 1, 0); uv(x, w); if (i) I.push(0, i, i + 1); } return geometrie(P, N, I, null, U); })(); g.dispose();
      [-13, 13].forEach((x) => { k.plast(cyl(8.2, .8, 40), 0x2a2c2f, x, y, 0); k.metal(tour([[7.75, .6], [7.75, 10.6], [8.1, 10.9], [8.1, 12], [7.85, 12.3], [7.2, 12.3], [6.95, 12], [6.95, 11.1]], 44), 0xeef1f2, x, y, 0); k.add(pl.mat, G, null, x, y + 11.2, 0); });
      quartz(k, 0, y, -7, false, 10.4); noms.forEach((n, i) => { const x = (i - 1.5) * 2.54; etain(k, x, y, 8.7, .85); k.metal(picot(9.4), ACIER, x, -1.27, 8.2, PI / 2); k.ancre(n, x, -1.27, 10.6, [0, 0, 1]); }); k.plast(bloc(10.16, 2.5, 2.5, .2), NOIR, 0, -2.5, 8.1); [[-6, -8.6], [6.4, -8.6]].forEach((p) => cms(k, p[0], y, p[1], true, 0x2a2c2f, 1.6)); [[-7, 0], [-1.5, 0], [6, 2]].forEach((p) => k.plast(bloc(5, 1.5, 3.9, .15), PUCE, p[0] * 1.6, -1.5, p[1] - 3));
      k.ancre('emetteur', -13, y + 12.3, 0); k.ancre('recepteur', 13, y + 12.3, 0); if (o.pose === 'couche') return new T.Matrix4().makeTranslation(0, 2.54, 0); const h = o.broches === 'haut'; return debout(h ? 10 : 17.6, -5.6, h);
    });
  }

  /* ---------- Servomoteur SG90 ---------- */
  const BRINS = [0x6b3f24, 0xc62f28, 0xe88a1e];
  /* Nappe de fils parallèles, points en unités de scène. Renvoie des géométries en mm. */
  function brins(k, pts, couleurs, r, pas, w) {
    const c = new T.CatmullRomCurve3(pts.map(V), false, 'centripetal'), n = Math.max(20, Math.round(c.getLength() / 2)), P = c.getSpacedPoints(n), haut = V(w || [0, 1, 0]);
    couleurs.forEach((q, i) => { const d = (i - (couleurs.length - 1) / 2) * pas, L = P.map((p, j) => { const t = P[Math.min(n, j + 1)].clone().sub(P[Math.max(0, j - 1)]), s = t.cross(haut); if (s.lengthSq() < 1e-6) s.set(0, 0, 1); return p.clone().addScaledVector(s.normalize(), d); }); for (let j = 1; j < L.length; j++) if (L[j].distanceTo(L[j - 1]) > pas * 3) L[j].copy(P[j]); k.plast(tuyau(new T.CatmullRomCurve3(L), r, n, 6), q); }); return P;
  }
  function sg90(a, o) {
    o = { cable: true, palonnier: 'double', angle: 0, ...o }; const ax = 5.5;
    const g = piece(a, 'sg90', { c: o.cable }, (k) => {
      const B = 0x1c4fc6; k.bleu(bloc(22.6, 4.2, 12, .5), B); k.bleu(bloc(22.8, 11.6, 12.2, .45), B, 0, 4.3, 0); k.bleu(bloc(22.8, 6.7, 12.2, .45), B, 0, 16, 0);
      const f = rect(32.4, 12, .6); [-1, 1].forEach((s) => { f.holes.push(rond(1.05, s * 14, 0)); k.trous.push(v3(s * 14, 18.4, 0)); }); f.holes.push(new T.Path(rect(22.2, 11, .3).getPoints(2))); k.bleu(extr(f, 2.5, .15), B, 0, 15.9, 0); [-1, 1].forEach((s) => k.bleu(pave(3.6, 1.3, .8), B, s * 13, 14.7, 4.6));
      k.bleu(extr((() => { const s = new T.Shape(); s.absarc(ax, 0, 5.85, -PI * .8, PI * .8); s.absarc(ax - 6.6, 0, 2.6, PI * .55, PI * 1.45); return s; })(), 4, .25, 20), B, 0, 22.6, 0);
      /* Vus par transparence : moteur, engrenages, circuit de commande */
      k.metal(cyl(5, 13, 24), 0x9aa0a3, -4.6, 5, 0); k.plast(cyl(4.4, 1.3, 20), 0xf2f1ea, ax, 18.6, 0); k.plast(cyl(3.4, 1.4, 20), 0xf2f1ea, -1.2, 20, 0); k.mat(bloc(19.6, 1.2, 10, .1), 0x14301f, 0, 2, 0); k.mat(cyl(4.6, 6, 20), 0x1f2224, ax, 7, 0);
      k.plast(cyl(2.4, 3.4, 22), 0xf4f3ec, ax, 26.4, 0); [-1, 1].forEach((i) => [-1, 1].forEach((j) => k.metal(cyl(.9, .3, 10), 0x8b9093, i * 9.6, 22.65, j * 4.4)));
      k.plast(bloc(1.6, 2.6, 4.6, .3), 0x2a2c2f, 11.6, 4, 0); k.ancre('cable', 12.4, 5.2, 0, [1, 0, 0]);
      if (o.cable) { const lib = Array.isArray(o.cable), pts = lib ? o.cable.map((p) => V(p).clone().multiplyScalar(1 / E)) : [v3(11.6, 5.2, 0), v3(16, 4.8, 0), v3(21, 1.6, .6), v3(28, .8, 3), v3(42, .8, 9), v3(60, .8, 10)]; const P = brins(k, pts, BRINS, .62, 1.24), n = P.length - 1, d = P[n].clone().sub(P[n - 2]).normalize(); if (o.connecteur !== false) { const w = bloc(2.6, 14, 7.6, .25); const m = new T.Matrix4().lookAt(v3(0, 0, 0), d.clone().negate(), v3(0, 1, 0)); const e2 = new T.Euler().setFromRotationMatrix(m.multiply(new T.Matrix4().makeRotationX(PI / 2)).multiply(new T.Matrix4().makeRotationY(PI / 2))); const c = P[n].clone(); c.y = Math.max(c.y, lib ? -1e9 : 1.3); k.plast(w, 0x2a2c2f, c.x, c.y, c.z, e2.x, e2.y, e2.z); } k.ancre('fin', ...P[n].clone().addScaledVector(d, o.connecteur === false ? 0 : 14).toArray(), d.toArray()); }
    });
    /* Palonnier : bras percés, moyeu cannelé, vis centrale. */
    const p = sousPiece(a, 'palonnier', o.palonnier, (k) => {
      const s = new T.Shape(), n = { simple: 1, double: 2, croix: 4 }[o.palonnier] || 2, L = o.palonnier === 'croix' ? 12 : 15.5, R = 3.5, r = 1.9, w = Math.asin(2.9 / R), pas = 2 * PI / n; for (let i = 0; i < n; i++) { const t = i * pas, c = Math.cos(t), z = Math.sin(t); s.absarc(c * (L - r), z * (L - r), r, t - PI / 2 + .06, t + PI / 2 - .06); s.absarc(0, 0, R, t + w, t + pas - w); }
      for (let i = 0; i < n; i++) for (let j = 0; j < (n === 4 ? 3 : 4); j++) { const t = i * pas, d = L - 2 - j * 2.3; s.holes.push(rond(.5, Math.cos(t) * d, Math.sin(t) * d)); }
      k.plast(extr(s, 1.5, .2, 8), 0xf5f4ee, 0, 2.2, 0); k.plast(tour([[2.7, 0], [3.4, .1], [3.4, 3.8], [3.1, 4.1], [2, 4.1], [2, 3.2], [0, 3.2]], 26), 0xf5f4ee); k.metal(tour([[1.6, 3.2], [1.6, 3.7], [1.2, 4], [0, 4.05]], 16), 0xaeb3b5); k.mat(pave(2.2, .08, .4), 0x2d2f31, 0, 4.02, 0); k.mat(pave(.4, .08, 2.2), 0x2d2f31, 0, 4.02, 0);
    }, ax, 26.4, 0);
    p.rotation.y = o.angle; g.add(p); g.userData.palonnier = p; g.userData.ancres.axe = v3(ax * E, .305, 0); g.userData.sens.axe = v3(0, 1, 0); return g;
  }

  /* ---------- Pont en H L298N ---------- */
  /* Bornier à vis bleu de n plots au pas de 5,08 mm, entrées de fils vers +z. */
  function bornier(k, n, x, y, z, ry, c) {
    const L = n * 5.08, co = Math.cos(ry), si = Math.sin(ry), at = (u, w) => [x + u * co + w * si, z - u * si + w * co]; c = c || 0x2467b8;
    k.add('plast', (() => { const g = troue(n, 1, 5.08, 9.6, 7.6, { ax: 1.75, az: 1.9, bx: 1.6, bz: 1.75, prof: 3.4, corps: c, mur2: 0x173f73, mur: 0x0c1c30, fond: 0x8f979b }); g.rotateX(PI / 2); g.translate(0, 0, -3.8); g.rotateY(ry); return g; })(), null, x, y + 4.8, z);
    const b = at(0, -.6); k.plast(bloc(L, 1.4, 5.8, .5), c, b[0], y + 9.4, b[1], 0, ry); for (let i = 0; i < n; i++) { const q = at((i - (n - 1) / 2) * 5.08, -.6); k.mat(cyl(2.15, .1, 20, 0), 0x0e2440, q[0], y + 10.78, q[1]); k.poli(cyl(1.85, .35, 18, .1), ACIER, q[0], y + 10.75, q[1]); k.mat(pave(3.2, .05, .55), 0x33373a, q[0], y + 11.1, q[1], 0, ry + .5); }
  }
  function l298n(a, o) {
    o = { entretoises: 0, cavaliers: true, ...o }; const W = 43, H = 43, trous = [[-18.5, -18.5], [18.5, -18.5], [-18.5, 18.5], [18.5, 18.5]], E6 = ['ENA', 'IN1', 'IN2', 'IN3', 'IN4', 'ENB'];
    const pl = planche(a, 'l298n', W, H, 26, '#b3211f', (c) => {
      pistes(c, W, H, 'rgba(236,104,84,.34)', 5, 40); trous.forEach((t) => { c.rond(t[0], t[1], 2.9, '#c42a27'); c.anneau(t[0], t[1], 2, .8, '#d3d8d9'); }); c.texte('L298N', -12.6, -20, 1.7); c.texte('OUT1', -17, 8.6, 1.3); c.texte('OUT2', -11.9, -.5, 1.2, { rot: -90 }); c.texte('OUT4', 17.8, 8.4, 1.2); c.texte('OUT3', 11.9, -.5, 1.2, { rot: 90 }); ['+12V', 'GND', '+5V'].forEach((n, i) => c.texte(n, -13 + i * 5.08, 12.4, 1.3));
      E6.forEach((n, i) => c.texte(n, 1.6 + i * 2.54, 14.7, 1.2, { rot: -90, al: 'left' })); c.cadre(.3, 14.9, 15.3, 5.2, '#eef0f0', .16); [-16.6, 16.6].forEach((x) => [-15.6, -12, -8.4, -4.8].forEach((z, i) => c.texte('D' + (i + (x > 0 ? 5 : 1)), x, z, 1, { c: 'rgba(255,255,255,.6)' })));
    });
    return piece(a, 'l298n', o, (k) => {
      const f = rect(W, H, .6); trous.forEach((t) => { f.holes.push(rond(1.6, t[0], -t[1])); k.trous.push(v3(t[0], 0, t[1])); }); k.add(pl.mat, plaque(pl, f)); const y = 1.6;
      /* Radiateur : profilé en peigne, vertical */
      const P = [[-11.5, 6.5], [11.5, 6.5], [11.5, 21]], n = 8, w = 1.15, e = (23 - n * w) / (n - 1); for (let i = n - 1; i >= 0; i--) { const x = -11.5 + i * (w + e); if (i < n - 1) P.push([x + w, 9.4], [x + w, 21]); P.push([x, 21]); if (i > 0) P.push([x, 9.4]); } k.metal(extr(poly(P), 25.2, .12), 0x24272a, 0, y, 0); k.mat(bloc(23.4, .8, 14, .1), 0x2a2c2f, 0, y, -13.7);
      /* Puce boulonnée sur le radiateur, 15 pattes en quinconce */
      k.metal(bloc(19.8, 17.4, 1.5, .2), ACIER, 0, y + 6, -5.7); k.plast(bloc(19.6, 10.6, 4.3, .4), PUCE, 0, y + 5.6, -3.4); k.poli(cyl(2.9, 1.8, 20), ACIER, 0, y + 20, -4.9, PI / 2); k.mat(pave(4.4, .1, .7), 0x3a3d3f, 0, y + 20, -3.06, PI / 2); for (let i = 0; i < 15; i++) { const x = (i - 7) * 1.27, z = i % 2 ? -3.4 : 1.2; k.metal(pave(.75, 6, .5), ETAIN, x, y, z); if (i % 2 === 0) k.metal(pave(.75, .5, 4.8), ETAIN, x, y + 5.4, -1); }
      bornier(k, 3, -7.9, y, 17.2, 0); bornier(k, 2, -17.2, y, 2, -PI / 2); bornier(k, 2, 17.2, y, 2, PI / 2); [['12V', -12.98], ['GND', -7.9], ['5V', -2.82]].forEach(([m, x]) => k.ancre(m, x, y + 4.6, 20.6, [0, 0, 1])); [['OUT1', -1, 4.54], ['OUT2', -1, -.54], ['OUT4', 1, 4.54], ['OUT3', 1, -.54]].forEach(([m, s, z]) => k.ancre(m, s * 20.6, y + 4.6, z, [s, 0, 0]));
      const x0 = 1.6; males(k, 6, 1, x0 + 6.35, y, 18.7); [0, 5].forEach((i) => { males(k, 1, 1, x0 + i * 2.54, y, 16.16); if (o.cavaliers) k.plast(bloc(2.5, 6.4, 5, .3), 0x2a2c2f, x0 + i * 2.54, y + 2.6, 17.43); }); E6.forEach((m, i) => k.ancre(m, x0 + i * 2.54, y + (o.cavaliers && (i === 0 || i === 5) ? 9 : 2.5), 18.7));
      [[-8.6, 7.4], [8.4, 7.4]].forEach(([x, z]) => { k.plast(tour([[4, 0], [4, .6], [3.75, 1], [4, 1.4], [4, 11], [3.6, 11.6], [3.3, 11.6]], 30), 0x1d2a4a, x, y, z); k.metal(tour([[3.4, 11.5], [0, 11.45]], 24), 0xc7cccd, x, y, z); k.mat(pave(4.6, .05, .25), 0x6f7577, x, y + 11.47, z); k.mat(pave(.25, .05, 4.6), 0x6f7577, x, y + 11.47, z); k.plast(bloc(.3, 9, 2.2, .1), 0xd6dade, x + (x < 0 ? 3.92 : -3.92), y + 1.6, z); });
      k.plast(bloc(6.4, 2.3, 5.6, .2), PUCE, -.1, y, 7.4); k.metal(pave(5.4, .6, 1.4), ETAIN, -.1, y, 4.3); [-2.3, 2.3].forEach((d) => k.metal(pave(.8, .6, 2.2), ETAIN, -.1 + d, y, 10.8)); [-1, 1].forEach((s) => [-15.4, -11.8, -8.2, -4.6].forEach((z) => { k.plast(bloc(4.3, 2.2, 2.6, .2), PUCE, s * 16.6, y, z); k.plast(pave(.6, .05, 2.4), 0xc9cdcf, s * 16.6 - 1.4, y + 2.19, z); [-1, 1].forEach((t) => k.metal(pave(.8, .9, 1.5), ETAIN, s * 16.6 + t * 2.5, y, z)); })); cms(k, 15.6, y, 9.4, false); cms(k, 15.6, y, 11.6, false); k.verni(pave(1.8, .8, 1), 0xe25a4a, 15.6, y, 13.8);
      return entretoises(k, o.entretoises);
    });
  }

  /* ---------- Roues et moteurs ---------- */
  /* Roue de 65 mm : axe selon x, face visible vers +x. */
  function roueTT(a, o) {
    o = { couleur: 0xf4c514, ...o }; const g = new T.Group(); g.name = 'roueTT'; const r = sousPiece(a, 'roue', o.couleur, (k) => {
      const J = o.couleur, R = (lot, geo, c, h) => k.add(lot, geo, c, h || 0, 0, 0, 0, 0, -PI / 2);
      R('mat', tour([[24.4, -12.2], [26, -13], [27.4, -12.9], [27.7, -13.3], [28.4, -13.3], [28.7, -12.9], [30.4, -12.2], [31.4, -10.8], [31.4, 10.8], [30.4, 12.2], [28.7, 12.9], [28.4, 13.3], [27.7, 13.3], [27.4, 12.9], [26, 13], [24.4, 12.4]], 64), 0x323437);
      const t = tas(), N = 25, b = (y0, y1, dec, inc, jeu) => { for (let i = 0; i < N; i++) { const p = 2 * PI / N, c = (i + dec) * p, w = p * .5 * (1 - jeu), q = (rr, y, s, m) => { const th = c + s * w * m + inc * ((y - y0) / (y1 - y0) - .5) * p; return [rr * Math.cos(th), y, rr * Math.sin(th)]; }, e = .35, r0 = 30.4, y2 = y0 + Math.sign(y1 - y0) * e, y3 = y1 - Math.sign(y1 - y0) * e; t.hexa([q(r0, y0, -1, 1), q(r0, y1, -1, 1), q(r0, y1, 1, 1), q(r0, y0, 1, 1), q(32.5, y2, -1, .88), q(32.5, y3, -1, .88), q(32.5, y3, 1, .88), q(32.5, y2, 1, .88)], 0x2a2c2f); } };
      b(.5, 7.4, 0, .55, .13); b(-.5, -7.4, .5, .55, .13); b(8.3, 12.2, .3, .15, .2); b(-8.3, -12.2, .8, .15, .2); R('mat', t.geo());
      R('plast', tour([[24.7, 11], [24.9, 12.8], [24.4, 13.4], [22.6, 13.4], [21.4, 12.2], [21.1, -12.4], [24.4, -12.8]], 64), J); const s = disque(22.8); for (let i = 0; i < 5; i++) { const t0 = i * 2 * PI / 5 + PI / 2 + PI / 5, h = new T.Path(), d = .455; h.absarc(0, 0, 19.7, t0 - d, t0 + d, false); h.absarc(0, 0, 10.6, t0 + .13, t0 - .13, true); h.closePath(); s.holes.push(h); }
      R('plast', extr(s, 3.2, .45, 30), J, 8.6); R('plast', tour([[8.6, 11.6], [8.2, 12.6], [7, 12.8], [6.6, 12.3], [3.6, 12.3], [3.4, 12.5], [2.7, 12.5], [2.7, 9]], 36), J); R('plast', tour([[6.4, -12], [6.4, 9]], 28), J); R('plast', tour([[2.5, -12], [6.4, -12]], 28), J); R('mat', cyl(2.6, .1, 16, 0), 0x2a2410, 10.4); R('plast', bloc(3.6, 1.6, 5, .2), 0xf1f0ea, 10.5);
      for (let i = 0; i < 5; i++) { const w = i * 2 * PI / 5 + PI / 2; k.plast(cyl(.75, .35, 10), J, 11.75, Math.sin(w) * 11.4, -Math.cos(w) * 11.4, 0, 0, -PI / 2); }
    }, 0, 32.5, 0); g.add(r); g.userData = { roue: r, rayon: .325, ancres: { moyeu: v3(-.12, .325, 0) }, sens: { moyeu: v3(-1, 0, 0) } }; return g;
  }
  /* Motoréducteur jaune : arbre selon x, moteur vers -z. */
  function moteurTT(a, o) {
    o = { couleur: 0xf4c514, ...o }; const J = o.couleur, yA = 11.25, zA = 18.6;
    const g = piece(a, 'moteurTT', o, (k) => {
      const s = new T.Shape(); s.moveTo(-8, -11.25); s.lineTo(18.6, -11.25); s.absarc(18.6, 0, 11.25, -PI / 2, PI / 2); s.lineTo(-8, 11.25); s.closePath(); const f = (x, l, c, sh, b) => { const e = extr(sh, l, b == null ? .5 : b, 16); e.rotateX(PI / 2); e.rotateY(-PI / 2); k.plast(e, c, x + l, yA, 0); };
      /* carter en deux coques, plan de joint au milieu */
      f(-9.4, 9.3, J, s); f(.1, 9.3, J, s); k.mat(bloc(.6, 21.4, 25, .1), 0x8a6f10, 0, .5, 5); k.plast(bloc(3, 7.6, 7, .4), J, 0, yA - 3.8, 32.2); k.mat(cyl(1.5, 3.1, 14, 0), 0x2c2508, -1.55, yA, 32.8, 0, 0, -PI / 2);
      [-1, 1].forEach((q) => { k.plast(tour([[5.2, 0], [5.2, .8], [4.6, 1.2], [3, 1.2]], 26), J, q * 9.2, yA, zA, 0, 0, -q * PI / 2); [[2.4, 8.4], [2.4, -8.4], [-5, 8.4], [-5, -8.4]].forEach(([z, y], i) => { k.metal(cyl(1.7, .7, 14), i < 2 ? 0x8d9294 : 0x5a5e60, q * 9.1, yA + y, z + 6, 0, 0, -q * PI / 2); }); k.plast(bloc(.7, 6, 10, .2), J, q * 9.5, yA - 3, 3); });
      /* moteur type 130 : cage acier à deux méplats, flasque, cosses */
      const m = new T.Shape(), an = Math.asin(7.7 / 10); m.absarc(0, 0, 10, PI / 2 - an, PI / 2 + an); m.absarc(0, 0, 10, 1.5 * PI - an, 1.5 * PI + an); m.closePath(); const cage = extr(m, 25, .8, 14); k.metal(cage, 0xbfc4c6, 0, yA, -8, -PI / 2); const m2 = extr(m, 3.4, .3, 14); k.plast(m2, 0x232527, 0, yA, -32.6, -PI / 2); k.metal(cyl(3.1, 1.6, 20), ACIER, 0, yA, -35.6, -PI / 2);
      k.plast(bloc(16.4, 1, 6, .3), 0xe9e8e0, 0, yA + 9.9, -20); k.plast(bloc(16.4, 1, 6, .3), 0xe9e8e0, 0, yA - 10.9, -20); [-1, 1].forEach((q) => { k.plast(bloc(1, 21.4, 6, .3), 0xe9e8e0, q * 8.3, yA - 10.7, -20); k.metal(pave(2.4, 4.6, .4), 0xc99a4c, q * 4.6, yA + 3, -36.2); k.ancre(q > 0 ? '+' : '-', q * 4.6, yA + 7.4, -36.2, [0, 0, -1]); k.ancre(q > 0 ? 'axe' : 'axeOppose', q * 18.5, yA, zA, [q, 0, 0]); });
      return new T.Matrix4().makeTranslation(0, 0, .6);
    });
    const arbre = sousPiece(a, 'arbre', 0, (k) => { const s = new T.Shape(), an = Math.asin(1.85 / 2.7); s.absarc(0, 0, 2.7, -an, an); s.absarc(0, 0, 2.7, PI - an, PI + an); s.closePath(); k.plast(extr(s, 37, .3, 8), 0xf2f1ea, 18.5, 0, 0, 0, 0, PI / 2); }, 0, yA, zA + .6); g.add(arbre); g.userData.arbre = arbre; return g;
  }
  /* Roulette pivotante : platine et chape en acier, galet blanc. */
  function roueFolle(a, o) {
    o = { hauteur: 33, ...o }; const Hh = o.hauteur, r = 12.5, dep = 8;
    const g = piece(a, 'roueFolle', o, (k) => { const f = rect(38, 32, 3); [-1, 1].forEach((i) => [-1, 1].forEach((j) => { const p = new T.Path(rect(6, 3.4, 1.7).getPoints(6).map((q) => new T.Vector2(q.x + i * 13.5, q.y + j * 11))); f.holes.push(p); k.trous.push(v3(i * 13.5, Hh, j * 11)); })); k.metal(extr(f, 1.6, .2, 8), 0xc2c7c9, 0, Hh - 1.6, 0); k.metal(tour([[8, -4.2], [10.2, -3.6], [10.4, -2.4], [9, -1.6], [9, 0]], 32), 0xaeb4b6, 0, Hh - 1.6, 0); k.metal(cyl(3, 1, 6), 0x9aa0a2, 0, Hh, 0); k.ancre('platine', 0, Hh, 0); });
    const p = sousPiece(a, 'chape', Hh, (k) => { const y0 = r - Hh; k.metal(cyl(8.4, 1.6, 30), 0xb9bfc1, 0, -5.9, 0); k.metal(bloc(16.4, 1.5, 15, .4), 0xb9bfc1, 0, -6.6, -1); const s = poly([[-8.6, 0], [6.4, 0], [6.2, -3.5], [-dep + 3.6, y0 + 6.2 - 2.2], [-dep - 3.6, y0 + 6.2 - 2.2], [-9.6, -4]]), e = extr(s, 1.3, .15, 8); e.rotateX(PI / 2); e.rotateY(-PI / 2); [-1, 1].forEach((q) => { k.metal(e, 0xc2c7c9, q * 7.6 + .65, -6.2, 0); k.metal(cyl(3.8, 1.3, 22), 0xc2c7c9, q * 7.6 - .65, y0, -dep, 0, 0, -PI / 2); k.poli(cyl(2.9, 1.6, 6, .15), ACIER, q * 8.2, y0, -dep, 0, 0, -q * PI / 2); }); }, 0, Hh, 0);
    const w = sousPiece(a, 'galet', 0, (k) => { k.laiteux(tour([[4, -5.2], [11.2, -5.6], [12.2, -4.8], [12.5, -3.4], [12.5, 3.4], [12.2, 4.8], [11.2, 5.6], [4, 5.2]], 44), 0xeceae2, 0, 0, 0, 0, 0, -PI / 2); k.plast(cyl(5, 12, 26), 0xdcdad2, -6, 0, 0, 0, 0, -PI / 2); [-1, 1].forEach((s) => k.plast(tour([[10.4, 0], [10.4, .5], [9.6, .5], [9.6, 0]], 40), 0xd8d6cd, s * 5.45, 0, 0, 0, 0, -s * PI / 2)); }, 0, r - Hh, -dep);
    p.add(w); g.add(p); Object.assign(g.userData, { pivot: p, roue: w, rayon: r * E, deport: dep * E }); return g;
  }

  /* ---------- Alimentation ---------- */
  function coupleurPiles(a, o) {
    if (typeof o === 'number') o = { n: o }; o = { n: 4, cellules: true, ...o }; const n = o.n, pas = 19.6, L = 77, P = n * pas + 2.4, yC = 11.2, r = 9.2;
    const pl = planche(a, 'cellule', 0, 0, 12, '#1d6b3a', null, { tube: [65, 58, (c) => { c.plein(-33, -30, 66, 60, '#1f7440'); c.plein(17, -30, 6, 60, '#e9ece4'); c.plein(24.4, -30, 1, 60, '#e9ece4'); [-14.5, 14.5].forEach((z) => { c.texte('RECHARGEABLE', -8, z - 2, 4.6, { g: 700 }); c.texte('3.7 V', -8, z + 3.4, 3.6, { g: 500 }); c.texte('+', 20, z, 6, { c: '#1f7440', g: 700 }); }); }] }, { roughness: .38 });
    return piece(a, 'coupleurPiles', o, (k) => {
      const N = 0x2a2c2f; k.plast(bloc(L, 1.8, P, .4), N); [-1, 1].forEach((s) => k.plast(bloc(2, 20.4, P, .5), N, s * (L / 2 - 1), 0, 0)); const c = poly([[-L / 2, 0], [L / 2, 0], [L / 2, 20.4], [L / 2 - 13, 20.4], [L / 2 - 18, 12.5], [-L / 2 + 18, 12.5], [-L / 2 + 13, 20.4], [-L / 2, 20.4]]), e = extr(c, 1.8, .25); e.rotateX(PI / 2); [-1, 1].forEach((s) => k.plast(e, N, 0, 0, s * (P / 2 - .9) - .9));
      const c2 = poly([[-L / 2 + 1, 0], [L / 2 - 1, 0], [L / 2 - 1, 15], [L / 2 - 6, 15], [L / 2 - 9, 6], [-L / 2 + 9, 6], [-L / 2 + 6, 15], [-L / 2 + 1, 15]]), e2 = extr(c2, 1.1, 0); e2.rotateX(PI / 2); for (let i = 1; i < n; i++) k.plast(e2, N, 0, 0, -P / 2 + 1.2 + i * pas - .55);
      const tube = (() => { const g = new T.CylinderGeometry(r, r, 62.6, 36, 1, true), u = g.attributes.uv, z = pl.zones.tube; for (let i = 0; i < u.count; i++) { const cu = u.getX(i), cv = u.getY(i); u.setXY(i, (z[0] + cv * z[2]) / pl.WT, 1 - (z[1] + cu * z[3]) / pl.HT); } g.rotateZ(-PI / 2); return g; })();
      for (let i = 0; i < n; i++) {
        const z = -P / 2 + 1.2 + (i + .5) * pas, s = i % 2 ? -1 : 1, q = s > 0 ? 0 : PI, X = (x) => s * x + s * 1.6; if (o.cellules) { k.add(pl.mat, tube, null, X(0), yC, z, i * 1.3 + .5, q, 0); k.plast(tour([[r, 0], [r - .7, .9], [5.4, .9]], 32), 0x1f7440, X(31.2), yC, z, 0, 0, -s * PI / 2); k.metal(tour([[5.6, .7], [2.9, .8], [2.9, 2], [2.6, 2.3], [0, 2.3]], 22), ACIER, X(31.2), yC, z, 0, 0, -s * PI / 2); k.metal(tour([[r, 0], [r - .7, .6], [0, .6]], 28), 0xb4babc, X(-31.2), yC, z, 0, 0, s * PI / 2); }
        k.metal(tuyau(new Helice(6, 3.4, o.cellules ? 5.2 : 9, 4), .45, 64, 5), ACIER, -s * 36.6, yC, z, 0, 0, -s * PI / 2); k.metal(bloc(.4, 13, 12, .1), ACIER, s * 36.3, yC - 6.5, z); [-1, 1].forEach((t) => { k.metal(tour([[3.2, 0], [3.2, .3], [2.6, .6], [1.5, .6], [1.2, .2], [0, .2]], 18), 0xcfa258, t * L / 2, yC, z, 0, 0, -t * PI / 2); });
      }
      const s = 1; k.ancre('+', s * (L / 2 + .6), yC, -P / 2 + 1.2 + .5 * pas, [1, 0, 0]); k.ancre('-', (n % 2 ? -1 : 1) * (L / 2 + .6), yC, P / 2 - 1.2 - .5 * pas, [n % 2 ? -1 : 1, 0, 0]);
    });
  }

  /* ---------- Afficheur LCD 16 x 2 ---------- */
  /* Matrice 5 x 7 du contrôleur HD44780, colonnes en hexadécimal, de l'espace à « } ». */
  const G5 = '0000000000 00005F0000 0007000700 147F147F14 242A7F2A12 2313086462 3649552250 0005030000 001C224100 0041221C00 14083E0814 08083E0808 0050300000 0808080808 0060600000 2010080402 3E5149453E 00427F4000 4261514946 2141454B31 1814127F10 2745454539 3C4A494930 0171090503 3649494936 064949291E 0036360000 0056360000 0814224100 1414141414 0041221408 0201510906 324979413E 7E1111117E 7F49494936 3E41414122 7F4141221C 7F49494941 7F09090901 3E4149497A 7F0808087F 00417F4100 2040413F01 7F08142241 7F40404040 7F020C027F 7F0408107F 3E4141413E 7F09090906 3E4151215E 7F09192946 4649494931 01017F0101 3F4040403F 1F2040201F 3F4038403F 6314081463 0708700807 6151494543 007F414100 0204081020 0041417F00 0402010204 4040404040 0001020400 2054545478 7F48444438 3844444420 384444487F 3854545418 087E090102 0C5252523E 7F08040478 00447D4000 2040443D00 7F10284400 00417F4000 7C04180478 7C08040478 3844444438 7C14141408 081414187C 7C08040408 4854545420 043F444020 3C4040207C 1C2040201C 3C4030403C 4428102844 0C5050503C 4464544C44 0008364100 00007F0000 0041360800'.split(' ').map((s) => [0, 2, 4, 6, 8].map((i) => parseInt(s.substr(i, 2), 16)));
  function lcd1602(a, o) {
    o = { broches: false, l1: '', l2: '', allume: true, ...o }; const W = 80, H = 36, trous = [[-37.5, -15.5], [37.5, -15.5], [-37.5, 15.5], [37.5, 15.5]], noms = ['VSS', 'VDD', 'V0', 'RS', 'RW', 'E', 'D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'A', 'K'];
    const pl = planche(a, 'lcd', W, H, 18, '#1a5a3a', (c) => { pistes(c, W, H, 'rgba(96,178,128,.3)', 12, 40); trous.forEach((t) => { c.anneau(t[0], t[1], 1.9, .9, '#d9c27a'); }); noms.forEach((n, i) => { const x = -32 + i * 2.54; c.rond(x, -15.4, .95, '#d9c27a'); c.texte(n, x, -13.1, 1, { c: '#e9f0ea' }); }); });
    const g = piece(a, 'lcd1602', { b: o.broches }, (k) => {
      const f = rect(W, H, .6); trous.forEach((t) => { f.holes.push(rond(1.5, t[0], -t[1])); k.trous.push(v3(t[0], 0, t[1])); }); k.add(pl.mat, plaque(pl, f)); const y = 1.6, z = .6;
      k.plast(bloc(74, 4.4, 24, .3), 0xe8ebe6, 0, y, z); /* rétroéclairage */ const s = rect(71.4, 25, .6), t = rect(65, 15.6, .3); s.holes.push(new T.Path(t.getPoints(4))); k.metal(extr(s, 6.6, .35, 4), 0x2a2c2f, 0, y + .3, z);
      [-28, -10, 10, 28].forEach((x) => [-1, 1].forEach((d) => k.metal(bloc(3, .7, 1.6, .15), 0x24272a, x, y, z + d * 13))); noms.forEach((n, i) => { const x = -32 + i * 2.54; etain(k, x, y, -15.4, .8); if (o.broches) { k.metal(picot(8.5), ACIER, x, 0, -15.4, PI); } k.ancre(n, x, o.broches ? -2.5 : 0, -15.4, [0, -1, 0]); }); if (o.broches) k.plast(bloc(40.64, 2.5, 2.5, .2), NOIR, -12.95, -2.5, -15.4);
    });
    const M = [' '.repeat(16), ' '.repeat(16)], px = 16, tex = a.texture(65 * px, Math.round(15.6 * px), (x, l, h) => {
      const d = x.createLinearGradient(0, 0, l, 0); d.addColorStop(0, '#1d55f0'); d.addColorStop(.5, '#1748e2'); d.addColorStop(1, '#1d55f0'); x.fillStyle = d; x.fillRect(0, 0, l, h); const pt = .6, X0 = (65 - 16 * 6 * pt + pt) / 2, Y0 = (15.6 - 17.4 * .68) / 2;
      for (let r = 0; r < 2; r++) for (let i = 0; i < 16; i++) { const n = M[r].charCodeAt(i), c = n === 0x2588 ? [255, 255, 255, 255, 255] : n === 176 ? [7, 5, 7, 0, 0] : G5[n - 32] || G5[0]; for (let u = 0; u < 5; u++) for (let v = 0; v < 8; v++) { x.fillStyle = c[u] >> v & 1 ? '#f2f8ff' : 'rgba(6,26,110,.11)'; x.fillRect((X0 + (i * 6 + u) * pt) * px, (Y0 + (r * 9.4 + v) * .68) * px, pt * px - 1.3, .68 * px - 1.3); } }
    });
    const ecran = new T.Mesh(new T.PlaneGeometry(.65, .156), new T.MeshStandardMaterial({ color: 0x05070c, roughness: .2, envMapIntensity: .6, emissive: 0xffffff, emissiveMap: tex })); ecran.rotation.x = -PI / 2; ecran.position.set(0, .078, .006); g.add(ecran);
    const net = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[«»“”]/g, '"').replace(/’/g, "'").padEnd(16).slice(0, 16);
    Object.assign(g.userData, { ecran, ecrire(l1, l2) { const p = net(l1), q = net(l2); if (p === M[0] && q === M[1]) return; M[0] = p; M[1] = q; tex.redessiner(); }, allumer(v) { ecran.material.emissiveIntensity = v === false ? .07 : 1; a.demander(); } }); Object.defineProperty(g.userData, 'lignes', { get: () => M.slice() });
    g.userData.ecrire(o.l1, o.l2); g.userData.allumer(o.allume); return g;
  }

  /* ---------- Clavier à membrane 4 x 4 ---------- */
  function clavier4x4(a, o) {
    o = { nappe: false, ...o }; const W = 69, H = 77, T4 = ['123A', '456B', '789C', '*0#D'], px = 14.4, pz = 14.6, z0 = -23.4, x0 = -21.6, c = 11.2, rouge = '#cf3039', bleu = '#2b86d3', vign = {};
    [...T4.join('')].forEach((t) => { vign['t' + t] = [c, c, (k) => { const r = /[A-D*#]/.test(t); k.plein(-c, -c, 2 * c, 2 * c, '#eef1f1'); k.plein(-c / 2 + .55, -c / 2 + .55, c - 1.1, c - 1.1, r ? rouge : bleu, .9); k.texte(t, 0, t === '*' ? 1.4 : .4, t === '*' ? 8.4 : 6.4, { g: 500, c: '#f7fafa' }); }]; });
    const pl = planche(a, 'clavier', W, H, 13, '#0c0d0e', (k) => { k.cadre(-W / 2 + 3.2, -H / 2 + 3.2, W - 6.4, H - 6.4, '#eef1f1', .75, 3.2); }, vign, { roughness: .42, vertexColors: true });
    const g = piece(a, 'clavier4x4', { n: o.nappe }, (k) => {
      k.add(pl.mat, plaque(pl, rect(W, H, 3.5), 1)); if (o.nappe) { const pts = Array.isArray(o.nappe) ? o.nappe.map((p) => V(p).clone().multiplyScalar(1 / E)) : [v3(0, .4, H / 2 - 1), v3(0, .3, H / 2 + 14), v3(0, .3, H / 2 + 40), v3(0, .3, H / 2 + 72)]; k.plast(bande(pts, 20, [1, 0, 0], .3), 0x24262a); for (let i = 0; i < 8; i++) k.plast(bande(pts.map((p) => { const q = p.clone(); q.x += (i - 3.5) * 2.4; q.y += .1; return q; }), .8, [1, 0, 0], .3), 0x9aa0a4); const u = pts[pts.length - 1]; k.plast(bloc(20.6, 2.6, 14, .3), NOIR, u.x, Math.max(0, u.y - 1.3), u.z + 6); }
      for (let i = 0; i < 8; i++) k.ancre(i < 4 ? 'L' + (i + 1) : 'C' + (i - 3), (i - 3.5) * 2.54, .5, H / 2, [0, 0, 1]);
    });
    /* Les 16 touches forment une seule géométrie ; un appui déplace et éclaircit ses propres sommets. */
    const lots = [], touches = []; T4.forEach((r, j) => [...r].forEach((t, i) => { const x = x0 + i * px, z = z0 + j * pz, b = bloc(c, 1.1, c, .3), d = pl.zones['t' + t], q = b.attributes.position, u = b.attributes.uv; for (let n = 0; n < q.count; n++) u.setXY(n, (d[0] + c / 2 + q.getX(n)) / pl.WT, 1 - (d[1] + c / 2 + q.getZ(n)) / pl.HT); b.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(q.count * 3).fill(1), 3)); b.translate(x, .75, z); b.scale(E, E, E); lots.push(b); const m = new T.Mesh(new T.BoxGeometry(c * E, .014, c * E), new T.MeshBasicMaterial()); m.position.set(x * E, .012, z * E); m.visible = false; m.userData.touche = t; touches.push(m); g.add(m); }));
    const geo = T.mergeGeometries(lots), corps = new T.Mesh(geo, pl.mat), NV = 24, y0 = geo.attributes.position.array.slice(), etat = new Float32Array(16); g.add(corps);
    const poser = (i, e) => { if (etat[i] === e) return; etat[i] = e; const p = geo.attributes.position, k = geo.attributes.color; for (let n = i * NV; n < (i + 1) * NV; n++) { p.setY(n, y0[n * 3 + 1] - e * .0065); k.setXYZ(n, 1 + e * 1.1, 1 + e * 1.1, 1 + e * 1.1); } p.needsUpdate = k.needsUpdate = true; a.demander(); }; let raf = 0;
    const relacher = () => { cancelAnimationFrame(raf); raf = 0; for (let i = 0; i < 16; i++) poser(i, 0); };
    const enfoncer = (t, duree) => { const i = touches.findIndex((m) => m === t || m.userData.touche === String(t).toUpperCase()); if (i < 0) return; relacher(); poser(i, 1); const d = (duree == null ? .22 : duree) * 1000, t0 = performance.now(); if (d === Infinity) return; const pas = () => { const s = performance.now() - t0; poser(i, s < d ? 1 : Math.max(0, 1 - (s - d) / 120)); raf = etat[i] > 0 ? requestAnimationFrame(pas) : 0; }; raf = requestAnimationFrame(pas); };
    Object.assign(g.userData, { touches, enfoncer, relacher }); return g;
  }

  /* ---------- RFID ---------- */
  function rc522(a, o) {
    o = { entretoises: 0, broches: true, ...o }; const W = 60, H = 39, noms = ['SDA', 'SCK', 'MOSI', 'MISO', 'IRQ', 'GND', 'RST', '3V3'], trous = [[-26.5, -16.5], [-26.5, 16.5], [22.4, -12.4], [22.4, 12.4]], ax = 10.6;
    const pl = planche(a, 'rc522', W, H, 22, '#1450a6', (c) => {
      pistes(c, W * .9, H, 'rgba(92,156,228,.0)', 3, 1); c.x.save(); c.x.beginPath(); c.x.rect(c.X(-30), c.Y(-19.5), 21 * c.m, 39 * c.m); c.x.clip(); pistes(c, W, H, 'rgba(92,156,228,.36)', 23, 70); c.x.restore(); trous.forEach((t) => c.anneau(t[0], t[1], 1.95, .7, '#cfd6d8')); noms.forEach((n, i) => c.texte(n === '3V3' ? '3.3V' : n, -22.6, (i - 3.5) * 2.54, 1.35, { al: 'left' })); c.texte('RFID-RC522', ax, 8.6, 2.3); for (let i = 0; i < 3; i++) { c.x.strokeStyle = '#eef2f2'; c.x.lineWidth = .7 * c.m; c.x.beginPath(); c.x.arc(c.X(ax - 3.4), c.Y(-.5), (2.6 + i * 2.1) * c.m, -.85, .85); c.x.stroke(); } c.rond(ax - 3.4, -.5, 1, '#eef2f2');
    }, { mf: [4.4, 4.4, (c) => { c.plein(-3, -3, 6, 6, '#3a3e42'); c.texte('RC522', 0, 0, 1.15, { c: '#a9adaf', g: 500 }); }] });
    return piece(a, 'rc522', o, (k) => {
      const f = rect(W, H, 1); trous.forEach((t) => { f.holes.push(rond(1.6, t[0], -t[1])); k.trous.push(v3(t[0], 0, t[1])); }); k.add(pl.mat, plaque(pl, f)); const y = 1.6;
      /* Antenne : spirale rectangulaire de cuivre, quatre tours */
      const cu = tas(), tr = (i) => { const l = 37 - i * 3, p = 36 - i * 3; return rect(l, p, 5 - i * .7).getPoints(5).map((q) => [q.x + ax, q.y]); }; for (let i = 0; i < 4; i++) { const A = tr(i), n = A.length; for (let j = 0; j < n - 1; j++) { const p = A[j], q = A[j + 1], vers = (r, w) => { const dx = r[0] - ax, dy = r[1], m = (37 - i * 3) / 2; return [ax + dx * (1 - w / m), y + .04, -dy * (1 - w / m)]; }; cu.face([vers(p, 0), vers(q, 0), vers(q, 1.05), vers(p, 1.05)], [0, 1, 0], 0xc98a5a); } } k.metal(cu.geo()); [-1.6, 1.6].forEach((z) => k.metal(pave(7, .06, 1), 0xc98a5a, -9.2, y, z));
      k.plast(bloc(5, .9, 5, .1), PUCE, -13, y, -4); k.add(pl.mat, decal(pl, 'mf'), null, -13, y + .93, -4); for (let i = 0; i < 8; i++) { const d = (i - 3.5) * .5; [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([u, w]) => k.metal(pave(u ? .5 : .25, .25, u ? .25 : .5), ETAIN, -13 + u * 2.6 + (u ? 0 : d), y, -4 + w * 2.6 + (u ? d : 0))); } quartz(k, -14.4, y, 8.6, false, 10);
      [[-17.4, -9], [-14.6, -9], [-11.6, -9], [-17.6, -1, 1], [-8, -5.6, 1], [-8, 5.6, 1], [-12.6, 1.6], [-15.8, 2.4], [-9.4, -12.6], [-13, -13], [-16.6, -13], [-9.2, 11.6, 1], [-17.8, 13.4]].forEach((p, i) => cms(k, p[0], y, p[1], p[2], i % 2 ? 0xa98b62 : 0x2a2c2f, 1.6)); k.verni(pave(1.5, .7, .8), 0xe25a4a, -20.6, y, 14);
      if (o.broches) { k.plast(bloc(2.5, 2.5, 20.32, .2), NOIR, -27.8, y, 0); noms.forEach((n, i) => { const z = (i - 3.5) * 2.54; k.metal(picot(7.6), ACIER, -29, y + 1.27, z, 0, 0, PI / 2); k.metal(pave(3.6, .5, .5), ACIER, -25.4, y + 1.05, z); etain(k, -23.9, y, z, .8); }); } noms.forEach((n, i) => k.ancre(n, -29.1, y + 1.27, (i - 3.5) * 2.54, [-1, 0, 0])); return entretoises(k, o.entretoises);
    });
  }
  /* Badge blanc au format carte bancaire. */
  function badgeRfid(a, o) { o = { couleur: 0xf4f5f1, ...o }; return piece(a, 'badgeRfid', o, (k) => { const s = rect(85.6, 54, 3.2); k.verni(extr(s, .9, .18, 10), o.couleur); k.ancre('centre', 0, .9, 0); }); }
  /* Porte-clés bleu : tête ronde, bossage central, œillet. */
  function jetonRfid(a, o) {
    o = { couleur: 0x1f5fc8, ...o }; return piece(a, 'jetonRfid', o, (k) => { const f = (d) => { const s = new T.Shape(); s.absarc(4, 0, 14 - d, -PI * .62, PI * .62); s.absarc(-14.6, 0, 5.4 - d, PI * .56, PI * 1.44); s.closePath(); return s; }, s = f(0); s.holes.push(rond(2.3, -15, 0)); k.plast(extr(s, 4, .7, 16), o.couleur); k.plast(tour([[11, 3.9], [10.7, 4.5], [9.6, 4.8], [8.6, 4.5], [0, 4.5]], 40), o.couleur, 4, 0, 0); k.metal(tour([[3.5, 3.8], [3.4, 4.2], [2.9, 4.4], [2.1, 4.3], [1.9, 3.9], [1.9, 0]], 28), ACIER, -15, 0, 0); k.ancre('centre', 4, 4.5, 0); });
  }

  /* ---------- Plaque d'essai ---------- */
  function breadboard(a, o) {
    o = { colonnes: 30, ...o }; const n = o.colonnes, W = n === 30 ? 83 : n * 2.54 + 5.4, H = 55, h = 8.6, Z = { a: 13.97, b: 11.43, c: 8.89, d: 6.35, e: 3.81, f: -3.81, g: -6.35, h: -8.89, i: -11.43, j: -13.97, '+': 20.2, '-': 22.74, '+2': -22.74, '-2': -20.2 }, X = (i) => (i - (n + 1) / 2) * 2.54, nr = Math.floor((n - 1) / 6) * 5 + (n > 40 ? 0 : 5), rail = (i) => { const p = i - 1; return ((p - (nr - 1) / 2) + Math.floor(p / 5) - (nr / 5 - 1) / 2) * 2.54; };
    const pl = planche(a, 'breadboard' + n, W, H, n > 40 ? 12 : 20, '#f1f1ec', (c) => {
      const trou = (x, z) => { c.plein(x - .72, z - .72, 1.44, 1.44, '#d2d2ca', .15); c.plein(x - .5, z - .5, 1, 1, '#2b2c2c'); c.plein(x - .28, z - .1, .56, .5, '#55585a'); }; [16.95, -16.95].forEach((z) => { c.trait([[-W / 2, z], [W / 2, z]], .35, '#bdbdb4'); });
      [[18.6, '#d23b34'], [24.4, '#2f62c0'], [-18.6, '#2f62c0'], [-24.4, '#d23b34']].forEach(([z, k]) => c.trait([[-W / 2 + 3, z], [W / 2 - 3, z]], .5, k)); [[20.2, '+', '#d23b34'], [22.74, '\u2212', '#2f62c0'], [-22.74, '+', '#d23b34'], [-20.2, '\u2212', '#2f62c0']].forEach(([z, s, k]) => [-1, 1].forEach((d) => c.texte(s, d * (W / 2 - 1.9), z, 2.6, { c: k }))); for (let i = 1; i <= nr; i++) [20.2, 22.74, -20.2, -22.74].forEach((z) => trou(rail(i), z));
      for (let i = 1; i <= n; i++) { for (const r of 'abcdefghij') trou(X(i), Z[r]); if (i === 1 || i % 5 === 0) [15.75, -15.75].forEach((z) => c.texte('' + i, X(i), z, 1.35, { c: '#5b5f5d', rot: -90 })); } for (const r of 'abcdefghij') [-1, 1].forEach((d) => c.texte(r, d * (W / 2 - 1.7), Z[r], 1.5, { c: '#5b5f5d', rot: -90 }));
    }, null, { roughness: .6 });
    const g = piece(a, 'breadboard', o, (k) => {
      /* Deux moitiés et le fond de la rainure centrale */
      const moitie = (z0, z1) => { const t = bloc(W, h, z1 - z0, .35), p = t.attributes.position, m = t.attributes.normal, u = t.attributes.uv, b = pl.zones.bord; for (let i = 0; i < p.count; i++) { const q = m.getY(i) > .5 ? pl.uv(p.getX(i), p.getZ(i) + (z0 + z1) / 2) : [(b[0] + 1) / pl.WT, 1 - (b[1] + 1) / pl.HT]; u.setXY(i, q[0], q[1]); } const P = plaque(pl, rect(W - .7, z1 - z0 - .7), .02), s = P.attributes.position, v = P.attributes.uv, w = P.attributes.normal; for (let i = 0; i < s.count; i++) if (w.getY(i) > .5) { const q = pl.uv(s.getX(i), s.getZ(i) + (z0 + z1) / 2); v.setXY(i, q[0], q[1]); } for (let i = 0; i < p.count; i++) u.setXY(i, (b[0] + 1) / pl.WT, 1 - (b[1] + 1) / pl.HT); k.add(pl.mat, t, null, 0, 0, (z0 + z1) / 2); k.add(pl.mat, P, null, 0, h, (z0 + z1) / 2); };
      moitie(-H / 2, -1.6); moitie(1.6, H / 2); k.mat(bloc(W - .4, h - 3, 3.6, .1), 0xdcdcd4); for (const x of [-W / 3, 0, W / 3]) k.mat(bloc(4, h - 2, 1.6, .2), 0xeaeae4, x, .5, H / 2 + .6);
    });
    g.userData.trou = (col, r) => { const p = v3((/[+-]/.test(r) ? rail(col) : X(col)) * E, (h + .02) * E, Z[r] * E); p.sens = v3(0, 1, 0); return p; }; g.userData.colonnes = n; g.userData.trousRail = nr; return g;
  }

  /* ---------- Petites pièces ---------- */
  /* LED de 5 mm, éteinte ou allumée. */
  function led(a, couleur, o) {
    o = { pattes: 6, allumee: false, ...o }; const c = new T.Color(couleur == null ? 0xe0342b : couleur), h = o.pattes, g = piece(a, 'led', { h }, (k) => { [[1.27, h + 1], [-1.27, h + 1]].forEach(([x, l]) => { k.metal(pave(.5, l, .5), ETAIN, x, 0, 0); }); k.metal(pave(1.7, 2.2, .4), ETAIN, -.7, h + 1.2, 0); k.metal(pave(.5, 2.6, .4), ETAIN, 1.27, h + 1.2, 0); k.ancre('anode', 1.27, 0, 0, [0, -1, 0]); k.ancre('cathode', -1.27, 0, 0, [0, -1, 0]); });
    const geo = memo(a, 'led-dome', () => { const p = [[0, 0], [2.7, 0], [2.95, .2], [2.95, .9], [2.7, 1.1], [2.5, 1.1], [2.5, 6.1]]; for (let i = 1; i <= 8; i++) p.push([2.5 * Math.cos(i * PI / 16), 6.1 + 2.5 * Math.sin(i * PI / 16)]); p[p.length - 1][0] = 0; const q = tour(p, 28); q.scale(E, E, E); return q; }), terne = c.clone().multiplyScalar(.6), sombre = c.clone().multiplyScalar(.3), m = new T.MeshStandardMaterial({ color: terne, roughness: .18, transparent: true, opacity: .84, emissive: c, emissiveIntensity: 0 }), dome = new T.Mesh(geo, m); dome.position.y = h * E; g.add(dome);
    g.userData.dome = dome; g.userData.allumer = (v) => { m.emissiveIntensity = v === false ? 0 : 1.05; m.color.copy(v === false ? terne : sombre); m.opacity = v === false ? .84 : .98; a.demander(); }; g.userData.allumer(o.allumee); return g;
  }
  /* Buzzer de 12 mm. */
  function buzzer(a, o) { o = { pattes: 0, ...o }; return piece(a, 'buzzer', o, (k) => { const h = o.pattes; k.plast(tour([[5.6, 0], [6, .4], [6, 8.8], [5.6, 9.4], [5, 9.5], [1.5, 9.5], [1.3, 9.2], [1.3, 7]], 40), NOIR, 0, h, 0); k.plast(tour([[5.6, 0], [0, 0]], 24), NOIR, 0, h, 0); k.mat(cyl(1.35, .1, 18, 0), 0x030303, 0, h + 7, 0); k.mat(pave(1.8, .06, .4), 0xd8dcdc, 3.6, h + 9.5, 0); k.mat(pave(.4, .06, 1.8), 0xd8dcdc, 3.6, h + 9.5, 0); [3.8, -3.8].forEach((x, i) => { if (h) k.metal(pave(.6, h + .5, .6), ETAIN, x, 0, 0); k.ancre(i ? '-' : '+', x, 0, 0, [0, -1, 0]); }); }); }
  /* Vis CHC : tête cylindrique à six pans creux, appui de la tête à y = 0. */
  function vis(a, o) {
    o = { d: 3, l: 0, couleur: 0xb4babc, positions: null, rondelle: false, ...o }; const d = o.d, R = d * .92, h = d, pos = o.positions ? o.positions.map((p) => V(p).toArray()) : [[0, 0, 0]]; return piece(a, 'vis', { ...o, positions: pos }, (k) => {
      const s = disque(R), t = new T.Path(), c = d * .5; for (let i = 0; i < 6; i++) { const w = -i * PI / 3; t[i ? 'lineTo' : 'moveTo'](c * Math.cos(w), c * Math.sin(w)); } t.closePath(); s.holes.push(t); const tete = extr(s, h, d * .06, 14), b = o.rondelle ? d * .18 : 0;
      pos.forEach((p) => { const [x, y, z] = p.map((v) => v / E); if (b) k.metal(cyl(R * 1.35, b, 24, b * .3), 0xc9cdcf, x, y, z); k.metal(tete, o.couleur, x, y + b, z); k.mat(cyl(R * .9, .05, 12, 0), 0x17191a, x, y + b + h * .42, z); if (o.l) { k.metal(cyl(d / 2, o.l, 14), o.couleur, x, y - o.l, z); } });
    });
  }

  /* ---------- Câblage ---------- */
  /* Point de branchement d'une pièce, dans le repère de la scène (ou du groupe `dans`), avec son sens de sortie. */
  function prise(p, nom, dans) { p.updateWorldMatrix(true, false); const A = nom.isVector3 ? nom : p.userData.ancres[nom]; if (!A) { console.warn('Pieces : ancre inconnue', p.name, nom); return v3(0, 0, 0); } const v = A.clone().applyMatrix4(p.matrixWorld), s = (nom.isVector3 ? nom.sens || v3(0, 1, 0) : p.userData.sens[nom]).clone().transformDirection(p.matrixWorld); if (dans) { dans.updateWorldMatrix(true, false); const m = dans.matrixWorld.clone().invert(); v.applyMatrix4(m); s.transformDirection(m); } v.sens = s; return v; }
  function tirer(k, points, couleur, o) {
    o = { r: .65, bouts: ['femelle', 'femelle'], tension: 1, ...o }; if (typeof o.bouts === 'string') o.bouts = [o.bouts, o.bouts]; const P = points.map((p) => { const q = V(p).clone().multiplyScalar(1 / E); q.sens = p.sens; return q; }), n = P.length - 1, seuls = n === 1, sens = (i, j, s) => (s ? V(s).clone().normalize() : P[i].sens ? P[i].sens.clone().normalize() : seuls ? v3(0, 1, 0) : P[j].clone().sub(P[i]).normalize()), S = [sens(0, 1, o.sortie), sens(n, n - 1, o.entree)], B = [];
    [0, n].forEach((i, e) => {
      const t = o.bouts[e], d = S[e], p = P[i], q = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(v3(0, 1, 0), d)), L = t === 'femelle' || t === 'male' ? 14 : 0; if (L) { k.plast(bloc(2.5, 14, 2.5, .22), 0x2a2c2f, p.x + d.x * .1, p.y + d.y * .1, p.z + d.z * .1, q.x, q.y, q.z); k.mat(pave(1.1, 3.2, .1), 0x050505, ...p.clone().addScaledVector(d, 7).toArray(), q.x, q.y, q.z); if (t === 'male') { const m = p.clone().addScaledVector(d, -6); k.metal(picot(6.4), ACIER, m.x, m.y, m.z, q.x, q.y, q.z); } } else if (t === 'nu') { const m = p.clone().addScaledVector(d, -2.4); k.metal(cyl(o.r * .7, 2.6, 8), 0xc98a5a, m.x, m.y, m.z, q.x, q.y, q.z); }
      B[e] = p.clone().addScaledVector(d, L ? L - .4 : 0);
    });
    let c; if (seuls) { const D = B[0].distanceTo(B[1]), h = (.42 * D + 8) * o.tension + (o.hauteur || 0) / E * 1.33; c = new T.CubicBezierCurve3(B[0], B[0].clone().addScaledVector(S[0], h), B[1].clone().addScaledVector(S[1], h), B[1]); } else c = new T.CatmullRomCurve3([B[0], B[0].clone().addScaledVector(S[0], 3), ...P.slice(1, -1), B[1].clone().addScaledVector(S[1], 3), B[1]], false, 'centripetal');
    k.plast(tuyau(c, o.r, Math.max(14, Math.min(90, Math.round(c.getLength() / 2.4))), 7), couleur);
  }
  /* Fil Dupont isolant de couleur, connecteurs noirs aux deux bouts. */
  function cableDupont(a, points, couleur, o) { return faisceau(a, [[points, couleur, o]]); }
  /* Plusieurs fils en une seule géométrie : liste de [points, couleur, options]. */
  function faisceau(a, liste, commun) { const k = chantier(a); liste.forEach(([p, c, o]) => tirer(k, p, c == null ? 0x2c62c9 : c, { ...commun, ...o })); const l = k.livrer(), g = new T.Group(); g.name = 'fils'; l.pieces.forEach(([geo, m]) => g.add(new T.Mesh(geo, m))); g.userData.ancres = {}; return g; }
  /* Donne à une pièce ses propres matières, pour la rendre transparente ou la teinter sans toucher aux autres. */
  function isoler(g) { const m = new Map(); g.traverse((o) => { if (o.isMesh && o.visible) { if (!m.has(o.material)) m.set(o.material, o.material.clone()); o.material = m.get(o.material); } }); g.userData.matieres = [...m.values()]; return g; }
  /* Nappe plate souple, points en unités de scène. */
  function nappe(a, points, o) { o = { largeur: 16, couleur: 0xf1f1ec, axe: [1, 0, 0], epaisseur: .3, ...o }; const k = chantier(a); k.plast(bande(points.map((p) => V(p).clone().multiplyScalar(1 / E)), o.largeur, o.axe, o.epaisseur), o.couleur); const g = new T.Group(); k.livrer().pieces.forEach(([geo, m]) => g.add(new T.Mesh(geo, m))); g.userData.ancres = {}; return g; }

  window.Pieces = {
    arduinoMega: (a, o) => arduino(a, 'mega', o), arduinoUno: (a, o) => arduino(a, 'uno', o), raspberryPi4, cameraPi, hcsr04, sg90, l298n, roueTT, moteurTT, roueFolle, coupleurPiles,
    lcd1602, clavier4x4, rc522, badgeRfid, jetonRfid, breadboard, led, buzzer, vis, cableDupont, faisceau, nappe, prise, isoler
  };
})();
