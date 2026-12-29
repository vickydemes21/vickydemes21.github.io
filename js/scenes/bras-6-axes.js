/* Bras à six axes imprimé en 3D.
   1. Le bras pièce par pièce : cycle de prise et dépose par cinématique inverse, vue éclatée cotée, pilotage axe par axe.
   2. Son squelette cinématique, construit ligne par ligne d'après le tableau de Denavit-Hartenberg.
   3. Le plan de la pince, en SVG, avec la même géométrie que la 3D.
   Le bras est dessiné en millimètres dans un groupe à l'échelle 0,01 : 1 unité de scène = 100 mm. */
(function () {
  'use strict';
  const T = window.THREE, PI = Math.PI, RAD = PI / 180, v3 = (x, y, z) => new T.Vector3(x, y, z);

  /* ---------- Cotes, en mm. Les valeurs commentées « planche » sont celles de la vue éclatée. ---------- */
  const C = {
    embase: 55, epaule: 39.78, bras: 120, avantBras: 115, poignet: 29.5, pince: 77, bielle: 30.49, biellette: 31, doigt: 60.31, /* planche */
    deport: 14, coude: 20, /* relevés sur le dessin */
    roue: { u: 38, z: 13, n: 15.4 }, m: 1, dents: 26, pivots: 22, beta: 20 * RAD
  };
  C.L2 = C.avantBras - C.coude + C.poignet; /* axe du coude à axe du poignet */
  C.pivot = [C.roue.u + C.pivots * Math.cos(C.beta), C.roue.z - C.pivots * Math.sin(C.beta)];

  /* Pince : roue dentée menante et roue menée tournent du même angle phi. Bielle, doigt et biellette forment un quadrilatère articulé. */
  function pince(phi) {
    const A = [C.roue.u + C.bielle * Math.cos(phi), C.roue.z + C.bielle * Math.sin(phi)], P = C.pivot, dx = A[0] - P[0], dz = A[1] - P[1], d = Math.hypot(dx, dz), x = (d * d + C.biellette * C.biellette - C.pivots * C.pivots) / (2 * d), h = Math.sqrt(Math.max(0, C.biellette * C.biellette - x * x));
    const B = [P[0] + (x * dx + h * dz) / d, P[1] + (x * dz - h * dx) / d], w = Math.atan2(B[1] - A[1], B[0] - A[0]); /* angle du doigt */
    const pt = (s, t) => [A[0] + s * Math.cos(w) - t * Math.sin(w), A[1] + s * Math.sin(w) + t * Math.cos(w)];
    return { A, B, P, w, bi: Math.atan2(B[1] - P[1], B[0] - P[0]), contact: pt(52, 6.04), bout: pt(60.31, 10), pt };
  }
  /* Angle qui donne un demi-écartement voulu entre les mors. */
  function phiPour(demi) { let a = -.03, b = 1.1; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (pince(m).contact[1] < demi) a = m; else b = m; } return (a + b) / 2; }

  /* ---------- Contours ---------- */
  /* Polygone aux coins arrondis : [x, y, rayon]. */
  function contour(pts, chemin) {
    const s = chemin || new T.Shape(), n = pts.length;
    for (let i = 0; i < n; i++) {
      const p = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], r = p[2] || 0; if (!r) { s[i ? 'lineTo' : 'moveTo'](p[0], p[1]); continue; }
      let ux = a[0] - p[0], uy = a[1] - p[1], wx = b[0] - p[0], wy = b[1] - p[1]; const lu = Math.hypot(ux, uy), lw = Math.hypot(wx, wy); ux /= lu; uy /= lu; wx /= lw; wy /= lw;
      const demi = Math.acos(Math.max(-1, Math.min(1, ux * wx + uy * wy))) / 2, d = r / Math.tan(demi), bx = ux + wx, by = uy + wy, lb = Math.hypot(bx, by), k = r / Math.sin(demi) / lb, cx = p[0] + bx * k, cy = p[1] + by * k, x0 = p[0] + ux * d, y0 = p[1] + uy * d, x1 = p[0] + wx * d, y1 = p[1] + wy * d;
      s[i ? 'lineTo' : 'moveTo'](x0, y0); s.absarc(cx, cy, r, Math.atan2(y0 - cy, x0 - cx), Math.atan2(y1 - cy, x1 - cx), ux * wy - uy * wx > 0);
    }
    s.closePath(); return s;
  }
  const rond = (r, x, y) => { const p = new T.Path(); p.absarc(x || 0, y || 0, r, 0, 2 * PI, true); return p; };
  const disque = (r, x, y) => { const s = new T.Shape(); s.absarc(x || 0, y || 0, r, 0, 2 * PI, false); return s; };
  const percer = (s, ...h) => { s.holes.push(...h); return s; };
  /* Gélule entre deux centres. */
  function gelule(x0, y0, x1, y1, r, chemin) { const s = chemin || new T.Shape(), w = Math.atan2(y1 - y0, x1 - x0); s.absarc(x0, y0, r, w + PI / 2, w + 1.5 * PI, false); s.absarc(x1, y1, r, w - PI / 2, w + PI / 2, false); s.closePath(); return s; }

  /* Roue dentée à profil en développante, module m, z dents, dentée sur un secteur seulement, prolongée par la bielle percée.
     Vue de dessus, bielle vers +x, dents du côté `cote` (+1 : y positif). phase : décalage en dents. */
  function secteur(cote, phase) {
    const m = C.m, z = C.dents, r = m * z / 2, rb = r * Math.cos(20 * RAD), ra = r + m, rf = r - 1.25 * m, inv = (x) => Math.tan(x) - x, jeu = .06, moitie = (PI * m / 2 - jeu) / 2 / r, pas = 2 * PI / z, pts = [];
    const ep = (q) => moitie + inv(20 * RAD) - inv(Math.acos(Math.min(1, rb / q))); /* demi-angle de la dent au rayon q */
    const L = C.bielle, w = 3.3, e = 4.3, a0 = Math.asin(w / ra), pol = (q, t) => pts.push([q * Math.cos(t), cote * q * Math.sin(t)]);
    const t0 = 62 * RAD, t1 = 182 * RAD, k0 = Math.ceil((t0 - phase * pas) / pas), k1 = Math.floor((t1 - phase * pas) / pas);
    for (let i = 0; i <= 12; i++) { const t = -PI / 2 + i / 12 * PI; pts.push([L + e * Math.cos(t), cote * e * Math.sin(t)]); }
    pts.push([L - 5, cote * w]); pol(ra, a0); for (let t = a0 + .1; t < (k0 - .5 + phase) * pas; t += .1) pol(ra, t);
    for (let k = k0; k <= k1; k++) { const c = (k + phase) * pas, q0 = Math.max(rb, rf); pol(rf, c - pas / 2); pol(rf, c - ep(q0) - .012); for (let i = 0; i <= 3; i++) { const q = q0 + (ra - q0) * i / 3; pol(q, c - ep(q)); } for (let i = 3; i >= 0; i--) { const q = q0 + (ra - q0) * i / 3; pol(q, c + ep(q)); } pol(rf, c + ep(q0) + .012); }
    pol(rf, (k1 + .5 + phase) * pas); for (let t = (k1 + .5 + phase) * pas; t < 2 * PI - a0; t += .1) pol(ra, t); pol(ra, 2 * PI - a0); pts.push([L - 5, -cote * w]);
    if (cote < 0) pts.reverse(); return pts;
  }
  const PAS = 2 * PI / C.dents;
  /* La roue du côté +z voit ses dents tourner vers la roue du côté -z ; un demi-pas de décalage fait tomber chaque dent dans un creux. */
  const dents = { plus: secteur(1, .25), moins: secteur(-1, .25) };
  /* Contour du doigt : origine au premier trou, x vers le second, y vers l'extérieur. Intérieur plat sur toute la zone de serrage. */
  const doigt = [[-4.6, -4.6, 4.5], [24, -4.6, 6], [36, .9, 8], [60.31, 8.7, .8], [60.31, 11.6, 1], [52, 13.6, 8], [38, 11.8, 14], [22, 4.6, 14], [-4.6, 4.6, 4.5]];

  /* ---------- Volumes ---------- */
  /* Normales lissées seulement entre facettes voisines d'orientation proche. */
  function lisser(g, seuil) {
    if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); const p = g.attributes.position, n = p.count, F = [], M = new Map(), A = v3(), B = v3(), D = v3(), cos = Math.cos((seuil || 38) * RAD), N = new Float32Array(n * 3), cle = (i) => Math.round(p.getX(i) * 200) + ',' + Math.round(p.getY(i) * 200) + ',' + Math.round(p.getZ(i) * 200);
    for (let i = 0; i < n; i += 3) { A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1); D.fromBufferAttribute(p, i + 2); B.sub(A); D.sub(A); const f = B.clone().cross(D); F.push(f, f.clone().normalize()); }
    const K = []; for (let i = 0; i < n; i++) { const k = cle(i); K.push(k); if (!M.has(k)) M.set(k, []); M.get(k).push(i / 3 | 0); }
    for (let i = 0; i < n; i++) { const m = F[(i / 3 | 0) * 2 + 1]; A.set(0, 0, 0); for (const f of M.get(K[i])) if (F[f * 2 + 1].dot(m) > cos) A.add(F[f * 2]); if (A.lengthSq() < 1e-12) A.copy(m); A.normalize(); N[i * 3] = A.x; N[i * 3 + 1] = A.y; N[i * 3 + 2] = A.z; }
    g.setAttribute('normal', new T.BufferAttribute(N, 3)); return g;
  }
  /* Remplace chaque arc par juste assez de segments pour rester à moins de 0,02 mm de la courbe. */
  function facettes(s) {
    const L = [], ajoute = (p) => { const q = L[L.length - 1]; if (!q || Math.hypot(p.x - q.x, p.y - q.y) > 1e-4) L.push(p); };
    for (const c of s.curves) { const r = c.isEllipseCurve ? c.xRadius : 0, n = r ? Math.max(1, Math.ceil(c.getLength() / r / Math.min(PI / 6, 2 * Math.acos(1 - Math.min(.5, .02 / r))) - 1e-6)) : 1; c.getPoints(n).forEach(ajoute); }
    if (L.length > 1 && Math.hypot(L[0].x - L[L.length - 1].x, L[0].y - L[L.length - 1].y) < 1e-4) L.pop(); return L;
  }
  /* Extrusion selon z de z0 à z1, arêtes cassées de b. */
  function extr(s, z0, z1, b) { b = b == null ? .6 : b; const f = new T.Shape(facettes(s)); f.holes = (s.holes || []).map((h) => new T.Path(facettes(h))); const g = new T.ExtrudeGeometry(f, { depth: z1 - z0 - 2 * b, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 1 }); g.translate(0, 0, z0 + b); return lisser(g); }
  /* La même, vue de dessus : le contour est dans le plan (x, -z), l'épaisseur selon y. */
  const plan = (s, y0, y1, b) => { const g = extr(s, y0, y1, b); g.rotateX(-PI / 2); return g; };
  const tour = (profil, seg) => lisser(new T.LatheGeometry(profil.map((q) => new T.Vector2(q[0], q[1])), seg || 48));
  const pave = (l, h, p, r) => lisser(new T.RoundedBoxGeometry(l, h, p, 2, r == null ? .6 : r), 40);
  const en = (g, x, y, z, rx, ry, rz) => { if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz); return g.translate(x, y, z); };
  const fusion = (l) => { const g = T.mergeGeometries(l); l.forEach((x) => x.dispose()); return g; };
  const teinte = (g, c) => { const k = new T.Color(c), n = g.attributes.position.count, t = new Float32Array(n * 3); for (let i = 0; i < n; i++) { t[i * 3] = k.r; t[i * 3 + 1] = k.g; t[i * 3 + 2] = k.b; } g.setAttribute('color', new T.BufferAttribute(t, 3)); return g; };
  /* Vis à tête bombée fendue, comme sur le vrai bras. Tête vers +y, appui à y = 0, tige de l mm. */
  function visFendue(d, l, tourne, rondelle) {
    const R = d * .98, h = d * .66, p = [[0, 0], [R, 0], [R, h * .6], [R * .95, h * .86], [R * .84, h], [0, h]], g = [teinte(tour(p, 20), 0xc6cbcd), teinte(en(new T.BoxGeometry(R * 1.72, .3, d * .2).toNonIndexed(), 0, h - .13, 0, 0, tourne || .6), 0x2b2e2f)]; g[1].deleteAttribute('uv');
    if (l) g.push(teinte(en(tour([[0, 0], [d / 2 - .3, 0], [d / 2, .4], [d / 2, l], [0, l]], 14), 0, -l, 0), 0xaeb4b6)); if (rondelle) g.push(teinte(en(tour([[0, 0], [R * 1.35, 0], [R * 1.35, .6], [0, .6]], 24), 0, 0, 0), 0x9da3a5)); return fusion(g);
  }
  const vis = (liste) => fusion(liste.map(([x, y, z, d, l, rx, ry, rz]) => en(visFendue(d || 3, l || 0, x * 1.7 + z), x, y, z, rx, ry, rz)));

  /* Matière imprimée : stries de couche perpendiculaires à l'axe d'impression, lignes de remplissage sur le dessus. */
  const HORLOGE = { nuancier: [] };
  function imprime(a, axe, reel, cao, o) {
    const m = a.mat.plastique(reel, { roughness: .56, ...o }), u = { value: v3(axe === 'x' ? 1 : 0, axe === 'y' ? 1 : 0, axe === 'z' ? 1 : 0) }; m.userData.teintes = [new T.Color(reel), new T.Color(cao)];
    m.onBeforeCompile = (s) => {
      s.uniforms.uAxe = u; s.vertexShader = 'uniform vec3 uAxe; varying vec3 vImp; varying vec3 vAxe;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vImp = position; vAxe = normalize(normalMatrix * uAxe);');
      s.fragmentShader = 'uniform vec3 uAxe; varying vec3 vImp; varying vec3 vAxe; float ha(float x){return fract(sin(x*127.1)*43758.5453);} float vn(float x){float i=floor(x),f=fract(x);return mix(ha(i),ha(i+1.),f*f*(3.-2.*f));}\n' + s.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\n float cI=dot(vImp,uAxe); float bande=(vn(cI*.9)-.5)*.05+(vn(cI*.23+7.)-.5)*.05; diffuseColor.rgb*=1.+bande;')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { vec3 ax=normalize(vAxe); float k=dot(normal,ax), c=cI/1.1, f=1.-smoothstep(.22,.55,fwidth(c));
            normal=normalize(normal+ax*sin(6.2832*c)*.045*f*(1.-k*k));
            vec3 q=vImp-uAxe*cI; float r=(q.x+q.y+q.z)/1.3, g=1.-smoothstep(.22,.55,fwidth(r)); vec3 t=normalize(cross(ax,vec3(.31,.93,.17)));
            normal=normalize(normal+t*sin(6.2832*r)*.05*g*smoothstep(.9,.99,abs(k))); }`);
    };
    m.customProgramCacheKey = () => 'imprime'; return m;
  }

  /* ================================================================== */
  /*  SCÈNE 1 : le bras                                                 */
  /* ================================================================== */
  Atelier.definir('bras-6-axes-principale', function (a) {
    const doux = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
    /* ---- Matières : couleur du vrai bras, couleur de la CAO ---- */
    const VERT = 0x2c6c1d, ROUGE = 0x8e2420, GRIS = 0x4f605e, BLANC = 0xc2c5c1;
    const M = {}, mat = (nom, axe, r, c, o) => (M[nom] = imprime(a, axe, r, c, o));
    mat('embase', 'y', 0x5a8419, GRIS, { roughness: .4 }); mat('bague', 'y', 0xb4531f, GRIS); mat('tourelle', 'y', 0x235f27, GRIS); mat('bras', 'z', ROUGE, BLANC); mat('avant', 'z', VERT, GRIS); mat('poignet', 'z', VERT, BLANC); mat('fourche', 'y', VERT, BLANC); mat('roues', 'y', VERT, 0x70888a); mat('biellettes', 'y', VERT, 0xb9bcba); mat('doigts', 'y', VERT, 0xaeb2b0);
    mat('fond', 'z', 0x8f1d19, 0x8e8f7b);
    const metal = new T.MeshStandardMaterial({ vertexColors: true, roughness: .3, metalness: .86 }), noir = a.mat.plastique(0x25282a, { roughness: .45 }), nylon = a.mat.plastique(0xe9e8e0, { roughness: .4 });

    const G = new T.Group(); G.scale.setScalar(.01); a.scene.add(G);
    /* Chaque pièce est un groupe `place` (cinématique) contenant un groupe `ecart` (vue éclatée). */
    const ecarts = [], nouveau = (parent, x, y, z) => { const g = new T.Group(); g.position.set(x || 0, y || 0, z || 0); (parent || G).add(g); return g; };
    const ecarter = (o, x, y, z) => { ecarts.push({ o, p: o.position.clone(), d: v3(x, y, z) }); return o; };
    const poser = (parent, geo, m) => { const e = new T.Mesh(geo, m); parent.add(e); return e; };

    /* Servomoteur de gabarit standard : arbre vers +y à l'origine, corps vers +x, dessus du boîtier à y = 0. */
    const servoStandard = (() => {
      const corps = fusion([en(pave(40.6, 27, 19.8, .8), 10.2, -23.4, 0), en(pave(40.6, 9.2, 19.8, .8), 10.2, -5, 0), en(plan(percer(contour([[-17.1, -9.9, 1], [37.5, -9.9, 1], [37.5, 9.9, 1], [-17.1, 9.9, 1]]), rond(2.2, -14, 5), rond(2.2, -14, -5), rond(2.2, 34.4, 5), rond(2.2, 34.4, -5)), 0, 2.6, .3), 0, -12.4, 0), en(tour([[0, 0], [9.6, 0], [9.6, 1.6], [9, 2.2], [0, 2.2]], 32), 0, -.4, 0), en(tour([[0, 0], [6, 0], [6, 1.4], [5.6, 1.8], [0, 1.8]], 28), 9.6, -.4, 0)]);
      const roue = tour([[0, 0], [9.6, 0], [10, .4], [10, 1.9], [9.6, 2.3], [3.6, 2.3], [3.4, 5], [0, 5]], 40); roue.translate(0, 1.4, 0); return { corps, roue };
    })();
    const servo = (parent, x, y, z, rx, ry, rz, ordre) => { const g = nouveau(parent, x, y, z); g.rotation.set(rx || 0, ry || 0, rz || 0, ordre || 'XYZ'); poser(g, servoStandard.corps, noir); poser(g, servoStandard.roue, nylon); return g; };
    const mini = (parent, x, y, z) => { const p = nouveau(parent, x, y, z), s = Pieces.sg90(a, { cable: false, palonnier: 'double' }); s.scale.setScalar(100); p.add(s); return { p, s }; };

    /* ---- Embase, boulonnée au plateau ---- */
    const embase = nouveau();
    poser(embase, tour([[0, 0], [59.8, 0], [60.5, .7], [60.5, 3.5], [59.8, 4.2], [50.4, 4.2], [49.4, 4.6], [49, 5.6], [49, 39.5], [48.6, 40], [48.6, 50], [49, 50.4], [49, 54.3], [48.3, 55], [0, 55]], 96), M.embase);
    poser(embase, tour([[48.7, 40.4], [49.7, 40.8], [49.9, 41.4], [49.9, 49], [49.7, 49.6], [48.7, 50]], 96), M.bague);
    const pied = nouveau(embase); poser(pied, vis([0, 1, 2, 3, 4, 5].map((i) => { const t = (i + .5) * PI / 3; return [55 * Math.cos(t), 4.2, 55 * Math.sin(t), 3.6, 12]; })), metal); ecarter(pied, 0, 26, 0);
    const moteurBase = ecarter(servo(embase, 0, 51, 0, 0, .5, 0), 0, 34, 0);

    /* ---- Tourelle et épaule ---- */
    const J1 = ecarter(nouveau(G, 0, C.embase, 0), 0, 66, 0), sx = C.deport, sy = C.epaule;
    const flanc = contour([[-46.4, -37], [12.3, -37], [12.3, -27, 14], [24.5, -9.5, 24.5], [24.5, 24.5, 24.5], [-10.1, 24.5, 24.4], [-46.4, -11.8, 14]]);
    poser(J1, fusion([tour([[0, .3], [47.9, .3], [48.5, .9], [48.5, 3.7], [47.9, 4.3], [0, 4.3]], 96), en(extr(flanc, -20, 7.5, 1.2), sx, sy, 0), en(extr(percer(gelule(0, 0, -12.2, -12.6, 19), rond(9.4)), 7, 9, .9), sx, sy, 0), en(extr(percer(contour([[-4, 0], [4.6, 0], [4.6, 13, 2], [-4, 13, 2]]), contour([[-1.8, 4], [2.4, 4], [2.4, 9.5], [-1.8, 9.5]].reverse(), new T.Path())), 7, 14, .5), sx - 37, 4, 0)]), M.tourelle);
    const moteurEpaule = ecarter(servo(J1, sx, sy, 4.6, PI / 2, 0, -.78 + PI, 'ZXY'), -84, 34, -60);
    moteurEpaule.rotation.set(0, 0, 0); moteurEpaule.quaternion.setFromRotationMatrix(new T.Matrix4().makeRotationZ(-2.36).multiply(new T.Matrix4().makeRotationX(PI / 2)));

    /* ---- Bras en os de 120 mm ---- */
    const J2 = ecarter(nouveau(J1, sx, sy, 0), 26, 16, 84);
    const osseux = contour([[-19.9, -19.9, 19.8], [10.5, -19.9, 4], [24, -12.4, 16], [96, -12.4, 16], [109.5, -19.9, 4], [139.9, -19.9, 19.8], [139.9, 19.9, 19.8], [109.5, 19.9, 4], [96, 12.4, 16], [24, 12.4, 16], [10.5, 19.9, 4], [-19.9, 19.9, 19.8]]); percer(osseux, rond(16.8), rond(16.8, 120));
    poser(J2, fusion([extr(osseux, 10.5, 31, 1.1), extr(gelule(31, 0, 89, 0, 10.6), 30.4, 32.4, .9), en(extr(percer(contour([[-3.6, 0], [3.6, 0], [3.6, 9.5, 1.5], [-3.6, 9.5, 1.5]]), rond(2, 0, 5.6)), 11, 19, .5), -14, 14, 0, 0, 0, PI / 4)]), M.bras);
    poser(J2, fusion([0, 120].map((x) => en(extr(percer(disque(17), rond(3.2), rond(1.5, 7.2), rond(1.5, -7.2)), 11, 15.5, .3), x, 0, 0))), M.fond);
    const visBras = nouveau(J2); poser(visBras, vis([].concat(...[0, 120].map((x) => [[x + 7.2, 0, 15.5, 2.6, 9, PI / 2], [x - 7.2, 0, 15.5, 2.6, 9, PI / 2], [x, 0, 14.6, 3, 8, PI / 2]]))), metal); ecarter(visBras, 0, 0, 34);

    /* ---- Avant-bras : coude, caisson et logement de servo ---- */
    const J3 = ecarter(nouveau(J2, C.bras, 0, 0), 40, -12, -84), bout = C.avantBras - C.coude;
    const caisson = percer(contour([[43, -7.2], [45.5, -8.2, 3], [49.5, -13.5, 3], [bout, -13.5, 1.6], [bout, 13.5, 1.6], [33, 13.5]]), contour([[85, 6.7, .8], [85, -6.7, .8], [54, -6.7, .8], [53, -2.6, .5], [40, -1.6, 1.4], [40, 1.6, 1.4], [53, 2.6, .5], [54, 6.7, .8]], new T.Path()));
    poser(J3, fusion([extr(contour([[-20, -20, 19.9], [45, -20], [45, 20], [-20, 20, 19.9]]), -13.5, 7.5, 1.2), extr(percer(gelule(0, 0, 22, 0, 16.6), rond(9.6)), 7, 9, .9), plan(caisson, -20.6, 22.4, .9), en(pave(42, 3, 24, .8), 72, -20.6, 0), extr(contour([[52, -15, 2], [91, -15, 2], [91, 17, 2], [52, 17, 2]]), -15.4, -13, 1)]), M.avant);
    const moteurCoude = nouveau(J3, 0, 0, 4.6); moteurCoude.quaternion.setFromRotationMatrix(new T.Matrix4().makeRotationX(PI / 2)); poser(moteurCoude, servoStandard.corps, noir); poser(moteurCoude, servoStandard.roue, nylon); ecarter(moteurCoude, -8, 56, -50);
    const r4 = mini(J3, 64, 0, 0); r4.s.rotation.z = -PI / 2; r4.s.position.set(0, 5.5, 0); ecarter(r4.p, 0, 52, 0);

    /* ---- Poignet ---- */
    const J4 = ecarter(nouveau(J3, bout, 0, 0), 38, 0, 0), arche = () => contour([[.8, -16, 1.4], [45.5, -16, 15.9], [45.5, 16, 15.9], [.8, 16, 1.4]]);
    poser(J4, fusion([extr(percer(arche(), rond(6.5, C.poignet)), -11, 6.4, 1), extr(percer(arche(), gelule(14.5, 0, C.poignet, 0, 12.6, new T.Path())), 5.4, 8.2, .8)]), M.poignet);
    /* Palonniers raccourcis pour tenir dans la joue et dans le poignet, comme sur la photo où ils ne dépassent pas. */
    const r5 = mini(J4, C.poignet, 0, -19); [r4, r5].forEach((r) => { r.s.userData.palonnier.scale.x = .62; }); r5.s.rotation.x = PI / 2; /* arbre dans l'axe de la fourche */ r5.s.position.set(-5.5, 0, 0); ecarter(r5.p, 0, 0, -46);

    /* ---- Fourche et platine de la pince, pièce de 77 mm ---- */
    const J5 = ecarter(nouveau(J4, C.poignet, 0, 0), 48, 0, 30), R0 = C.roue, P = C.pivot;
    const joue = contour([[-14.1, -14, 9], [10.8, -14, 6], [28.4, 3.9, 2], [30, 5, 1], [30, 13.85, .5], [-14.1, 13.85, 9]]); percer(joue, gelule(-4.3, 0, 4.3, 0, 3.5, new T.Path()));
    const bord = [[4, -18], [22, -18, 6], [30, -21, 8], [50, -21, 9], [55, -11, 5], [62.9, -11, 4.5], [62.9, 11, 4.5], [55, 11, 5], [50, 21, 9], [25, 21, 7], [20, -9, 7], [4, -9]];
    poser(J5, fusion([extr(joue, 9.2, 18, 1.1), plan(percer(contour(bord), rond(1.6, R0.u, -R0.z), rond(6.4, R0.u, R0.z)), 9.2, 13.85, .6), plan(contour([[27.6, -9, 2], [48, -9, 2], [48, 24, 2], [27.6, 24, 2]]), 3.7, 9.6, .5), en(tour([[0, 0], [5, 0], [5, 1.4], [0, 1.4]], 28), R0.u, 13.7, R0.z), ...[1, -1].map((s) => en(tour([[0, 0], [4, 0], [4, 1.4], [0, 1.4]], 24), P[0], 13.7, s * P[1]))]), M.fourche);
    poser(J5, extr(gelule(-4.3, 0, 4.3, 0, 3.7), 9.4, 14, .1), nylon); poser(J5, vis([[-4.4, 0, 14, 2.2, 0, PI / 2], [4.4, 0, 14, 2.2, 0, PI / 2]]), metal);
    const r6 = mini(J5, R0.u, -14.7, -R0.z); r6.s.rotation.y = PI / 2; r6.s.position.set(0, 0, 5.5); ecarter(r6.p, 0, -72, 0);
    const forme = (pts) => new T.Shape(pts.map((q) => new T.Vector2(q[0], q[1])));
    const roue = (s) => { const g = nouveau(J5, R0.u, R0.n, s * R0.z), e = ecarter(nouveau(g), 0, 26, 0), menee = s > 0; poser(e, plan(percer(forme(menee ? dents.plus : dents.moins), ...(menee ? [rond(1.7)] : [rond(2.4), rond(1.3, 0, 5), rond(1.3, 0, -5)]), rond(1.7, C.bielle)), 0, 5, .35), M.roues); const w = ecarter(nouveau(g), 0, 46, 0); poser(w, vis([...(menee ? [[0, 5, 0, 3, 14]] : [[0, 5, 5, 2.3, 5], [0, 5, -5, 2.3, 5]]), [C.bielle, 5, 0, 3, 24]]), metal); return g; };
    const biellette = (s) => { const g = nouveau(J5, P[0], R0.n, s * P[1]), e = ecarter(nouveau(g), 0, 40, 0); poser(e, plan(percer(contour([[-4.2, -4.2, 4.1], [4, -4.2, 3], [8, -2.7, 3], [23, -2.7, 3], [27, -4.2, 3], [35.2, -4.2, 4.1], [35.2, 4.2, 4.1], [27, 4.2, 3], [23, 2.7, 3], [8, 2.7, 3], [4, 4.2, 3], [-4.2, 4.2, 4.1]]), rond(1.7), rond(1.7, C.biellette)), 0, 5, .4), M.biellettes); const w = ecarter(nouveau(g), 0, 58, 0); poser(w, vis([[0, 5, 0, 3, 12], [C.biellette, 5, 0, 3, 24]]), metal); return g; };
    const mors = (s) => { const g = nouveau(J5, 0, 15.1, 0), e = ecarter(nouveau(g), 26, 0, 0), pts = doigt.map((q) => [q[0], -s * q[1], q[2]]); if (s > 0) pts.reverse(); poser(e, plan(percer(contour(pts), rond(1.7), rond(1.7, C.pivots)), -11, 0, .7), M.doigts); return g; };
    const roues = [1, -1].map(roue), biellettes = [1, -1].map(biellette), doigts = [1, -1].map(mors), centre = nouveau(J5, 0, 9.6, 0);

    /* ---- Plateau de travail, repères A et B, cube ---- */
    const RAYON = 205, PSI = { A: -38 * RAD, B: 30 * RAD }, COTE = 24, X0 = -345, X1 = 325, Z0 = -168, Z1 = 182;
    const pl = [X1 - X0, Z1 - Z0], planche = a.texture(2048, Math.round(2048 * pl[1] / pl[0]), (x, l, h) => {
      const k = l / pl[0], X = (v) => (v - X0) * k, Z = (v) => (v - Z0) * k; x.fillStyle = '#fff'; x.fillRect(0, 0, l, h); x.strokeStyle = 'rgba(30,40,34,.16)'; x.lineWidth = 1.2; x.beginPath(); for (let v = -300; v <= 320; v += 50) { x.moveTo(X(v), 0); x.lineTo(X(v), h); } for (let v = -150; v <= 200; v += 50) { x.moveTo(0, Z(v)); x.lineTo(l, Z(v)); } x.stroke();
      x.strokeStyle = 'rgba(20,28,24,.62)'; x.lineWidth = 2.2; x.setLineDash([12, 9]); x.beginPath(); x.arc(X(0), Z(0), RAYON * k, -PSI.B + .13, -PSI.A - .13); x.stroke(); x.setLineDash([]);
      for (const n in PSI) { x.save(); x.translate(X(RAYON * Math.cos(PSI[n])), Z(-RAYON * Math.sin(PSI[n]))); x.rotate(-PSI[n]); const c = (COTE / 2 + 3) * k; x.strokeStyle = '#141a16'; x.lineWidth = 3; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { x.beginPath(); x.moveTo(i * c, j * c * .45); x.lineTo(i * c, j * c); x.lineTo(i * c * .45, j * c); x.stroke(); } x.fillStyle = '#141a16'; x.font = '600 ' + 15 * k + 'px "Hanken Grotesk", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.translate(31 * k, 0); x.rotate(PSI[n]); x.fillText(n, 0, 0); x.restore(); }
    });
    if (document.fonts) document.fonts.load('600 40px "Hanken Grotesk"').then(() => planche.redessiner());
    const chant = a.mat.mat(0x8f7f62, { roughness: .85 }), table = a.boite(pl[0] / 100, .16, pl[1] / 100, chant, .02); table.position.set((X0 + X1) / 200, -.082, (Z0 + Z1) / 200); a.aj(table);
    const dessus = new T.Mesh(new T.PlaneGeometry(pl[0] / 100 - .03, pl[1] / 100 - .03), a.mat.mat(0x777d75, { map: planche, roughness: .74 })); dessus.rotation.x = -PI / 2; dessus.position.set(table.position.x, 0, table.position.z); dessus.receiveShadow = true; dessus.userData.ombre = false; a.scene.add(dessus);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([i, j]) => { const p = a.cyl(.14, .1, a.mat.caoutchouc()); p.position.set(table.position.x + i * (pl[0] / 200 - .3), -.21, table.position.z + j * (pl[1] / 200 - .3)); a.aj(p); });
    /* Le sol, à peine éclairé, se fond dans le noir du plateau. */
    const halo = a.texture(512, 512, (x, l) => { const g = x.createRadialGradient(l / 2, l / 2, l * .08, l / 2, l / 2, l / 2); g.addColorStop(0, '#fff'); g.addColorStop(.45, '#8a8a8a'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, l, l); }); halo.colorSpace = T.NoColorSpace;
    const sol = new T.Mesh(new T.PlaneGeometry(22, 14), new T.MeshStandardMaterial({ color: 0x1d211e, roughness: .95, transparent: true, alphaMap: halo, depthWrite: false })); sol.rotation.x = -PI / 2; sol.position.set(0, -.26, 0); sol.receiveShadow = true; sol.userData.ombre = false; a.scene.add(sol);
    const cube = new T.Mesh(pave(COTE, COTE, COTE, 1), imprime(a, 'y', 0xe0a51f, 0xe0a51f)); G.add(cube); const surMarque = (n) => { cube.position.set(RAYON * Math.cos(PSI[n]), COTE / 2, -RAYON * Math.sin(PSI[n])); cube.quaternion.setFromAxisAngle(v3(0, 1, 0), PSI[n]); };

    /* ---- Électronique : Arduino Mega, platine d'essai, fils ---- */
    const mega = Pieces.arduinoMega(a, { entretoises: 4 }); mega.position.set(-2.36, 0, .98); a.aj(mega);
    a.aj((() => { const v = Pieces.vis(a, { d: 3, positions: mega.userData.trous.map((p) => [p.x + mega.position.x, (4 + 1.6) / 100, p.z + mega.position.z]) }); return v; })());
    const essai = Pieces.breadboard(a, { colonnes: 63 }); essai.position.set(-2.22, 0, -.22); a.aj(essai);
    const trou = (c, r) => { const q = essai.userData.trou(c, r).clone(); q.sens = v3(0, 1, 0); return Pieces.prise(essai, q); };
    const COL = [18, 25, 32, 39, 46, 53], fils = [], TEINTES = [0xe8c22a, 0xe2792a, 0x2f9a4a, 0x2f6fc4, 0xe9e9e4, 0x7d4fa8];
    COL.forEach((c, i) => { fils.push([[Pieces.prise(mega, 'D' + (i + 2)), trou(c - 1, 'a')], TEINTES[i], { hauteur: .1 + .05 * i, tension: .8 }]); fils.push([[trou(c, 'b'), trou(c, '+')], 0xc92a22, { bouts: 'nu', hauteur: -.02 }], [[trou(c + 1, 'b'), trou(c + 1, '-')], 0x24272a, { bouts: 'nu', hauteur: -.02 }]); });
    fils.push([[Pieces.prise(mega, '5V'), v3(-3.05, .16, 1.62), v3(-3.24, .06, .7), trou(3, '+')], 0xc92a22, {}], [[Pieces.prise(mega, 'GND1'), v3(-2.95, .14, 1.7), v3(-3.32, .05, .8), trou(2, '-')], 0x24272a, {}]);
    a.aj(Pieces.faisceau(a, fils, { bouts: 'male', r: .6 }));
    const usb = Pieces.prise(mega, 'USB'), fiche = a.boite(.2, .11, .125, a.mat.plastique(0x2b3fb0, { roughness: .35, transparent: true, opacity: .9 }), .02); fiche.position.copy(usb).add(v3(-.16, 0, 0)); a.aj(fiche); a.aj(a.cable([usb.clone().add(v3(-.24, 0, 0)), usb.clone().add(v3(-.5, -.02, .02)), [-3.5, .03, .98], [-3.8, -.2, 1.2], [-4.5, -.235, 1.7], [-6.4, -.235, 1.9]], 0x3a46b4, .021));
    const prises = COL.map((c) => { const p = trou(c, 'd'); return p; }); a.aj(new T.Mesh(fusion(prises.map((p) => en(pave(.076, .14, .026, .003), p.x, p.y + .08, p.z))), noir));

    /* ---- Nappes des servomoteurs : elles suivent le bras. Trois brins par servo. ---- */
    const cordons = (() => {
      const N = 6, S = 80, K = 5, n = N * 3 * (S + 1) * K, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), idx = [], t3 = [0x6b3216, 0xb0241c, 0xdf7d1a].map((c) => new T.Color(c));
      for (let i = 0; i < N * 3; i++) for (let j = 0; j <= S; j++) for (let k = 0; k < K; k++) { const q = (i * (S + 1) + j) * K + k, c = t3[i % 3]; col.set([c.r, c.g, c.b], q * 3); if (j < S) { const w = q - k + (k + 1) % K; idx.push(q, w, q + K, w, w + K, q + K); } }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setIndex(idx);
      const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: .55 })); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; a.scene.add(m);
      const L = Array.from({ length: S + 1 }, () => v3()), t = v3(), b = v3(), nn = v3(), r = .0062;
      return { m, tracer(i, pts) { const c = new T.CatmullRomCurve3(pts, false, 'centripetal'), cu = [0]; for (let j = 1; j < pts.length; j++) cu.push(cu[j - 1] + pts[j].distanceTo(pts[j - 1])); const tot = cu[cu.length - 1];
        /* Les échantillons sont répartis selon la longueur, pas selon le nombre de points de passage. */
        const ou = (u) => { const l = u * tot; let j = 1; while (j < cu.length - 1 && cu[j] < l) j++; return (j - 1 + (l - cu[j - 1]) / (cu[j] - cu[j - 1] || 1)) / (pts.length - 1); }; L.forEach((p, j) => c.getPoint(ou(j / S), p)); for (let j = 0; j <= S; j++) { const p = L[j]; t.subVectors(L[Math.min(S, j + 1)], L[Math.max(0, j - 1)]).normalize(); if (!j) { b.set(0, 0, 1).addScaledVector(t, -t.z); if (b.lengthSq() < .05) b.set(1, 0, 0).addScaledVector(t, -t.x); } else b.addScaledVector(t, -b.dot(t)); b.normalize(); nn.crossVectors(t, b); for (let s = 0; s < 3; s++) for (let k = 0; k < K; k++) { const w = k / K * 2 * PI, cb = Math.cos(w), cn = Math.sin(w), o = (((i * 3 + s) * (S + 1) + j) * K + k) * 3, d = (s - 1) * .0125; for (let e = 0; e < 3; e++) { const B = b.getComponent(e), V = nn.getComponent(e); nor[o + e] = B * cb + V * cn; pos[o + e] = p.getComponent(e) + B * (d + r * cb) + V * r * cn; } } } }, finir() { g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; } };
    })();
    const monde = (o, x, y, z) => o.localToWorld(v3(x, y, z)), attache = a.aj(new T.Mesh(fusion([[58, -22, -5], [6, -20.6, -4]].map(([x, y, z]) => en(pave(3.4, 4.4, 16, .8), x, y, z))), noir), J3);
    function cabler() {
      const clip = (i) => monde(J1, sx - 37.4 + (i % 2) * 2.6, 10 + (i % 3) * 1.4, 10.5 + i * .3), k = [];
      const table3 = (i) => { const d = prises[i], e = v3(d.x, d.y + .15, d.z); return [v3(-.78 - .05 * i, .05 + .012 * i, .16 - .09 * i), v3(d.x + .3, .46 + .03 * i, d.z + .05), v3(d.x + .02, d.y + .3, d.z), e]; };
      const boucle = (i, dep) => { const c = clip(i), l = dep.distanceTo(c), creux = Math.sqrt(Math.max(0, 1.75 * 1.75 - l * l)) * .3, p = dep.clone().lerp(c, .5); p.y -= creux * .35; p.x -= creux * .5 + .04 * i; p.z -= .04 * (i - 2); return p; };
      const long = (i, d) => { const z = -10 + 4.2 * d, e = monde(J3, 6, -22.6, z); return [monde(J3, 58, -23.6, z), e, monde(J3, -8, -26, z + 2), boucle(i, monde(J3, -8, -26, z + 2)), clip(i)]; };
      k[0] = [monde(embase, -44, 10, -26), v3(-.72, .06, -.34), ...table3(0).slice(1)];
      k[1] = [monde(J1, sx - 22, sy - 24, -26), monde(J1, sx - 44, 16, -18), clip(1), ...table3(1)];
      k[2] = [monde(J3, 31, -2, -28), monde(J3, 26, -20, -24), monde(J3, 4, -27, -17), boucle(2, monde(J3, 4, -27, -17)), clip(2), ...table3(2)];
      k[3] = [monde(J3, 56, 15, 0), monde(J3, 47, 23.6, -1), monde(J3, 44, 20, -15), monde(J3, 46, -8, -17.5), ...long(3, 0), ...table3(3)];
      k[4] = [monde(J4, 12, 0, -15), monde(J4, -2, -12, -19), monde(J3, 78, -25, -9), ...long(4, 1), ...table3(4)];
      k[5] = [monde(J5, 36, -10, 5), monde(J5, 20, -19, 4), monde(J4, 18, -21, 0), monde(J3, 82, -26, 0), ...long(5, 2), ...table3(5)];
      k.forEach((p, i) => cordons.tracer(i, p)); cordons.finir();
    }

    /* ---- Cinématique ---- */
    const q = [0, 0, 0, 0, 0], OUV = { min: 5, max: 27, libre: 19 }; let demi = OUV.libre;
    const prisePince = (d) => pince(phiPour(d)).contact[0], N3 = 9.6;
    /* Inverse : point de prise à la distance r de l'axe de la base, hauteur h, pince inclinée de g (-90° : vers le bas). */
    function inverse(o) {
      const u = prisePince(o.d), x = o.r - (u * Math.cos(o.g) - N3 * Math.sin(o.g)) - C.deport, y = o.h - (u * Math.sin(o.g) + N3 * Math.cos(o.g)) - C.embase - C.epaule, c = (x * x + y * y - C.bras * C.bras - C.L2 * C.L2) / (2 * C.bras * C.L2), q3 = -Math.acos(Math.max(-1, Math.min(1, c))), q2 = Math.atan2(y, x) - Math.atan2(C.L2 * Math.sin(q3), C.bras + C.L2 * Math.cos(q3)); return { q: [o.p, q2, q3, 0, o.g - q2 - q3], ok: Math.abs(c) <= 1 };
    }
    function articuler(v, d) {
      J1.rotation.y = v[0]; J2.rotation.z = v[1]; J3.rotation.z = v[2]; J4.rotation.x = v[3]; J5.rotation.z = v[4]; const f = phiPour(d), g = pince(f);
      [1, -1].forEach((s, i) => { roues[i].rotation.y = -s * f; biellettes[i].rotation.y = -s * g.bi; doigts[i].position.set(g.A[0], 15.1, s * g.A[1]); doigts[i].rotation.y = -s * g.w; }); centre.position.x = g.contact[0]; r6.s.userData.palonnier.rotation.y = PI / 2 * 0 + f; r4.s.userData.palonnier.rotation.y = v[3]; r5.s.userData.palonnier.rotation.y = v[4];
    }

    /* ---- Cycle de prise et dépose ---- */
    const REPOS = { p: 0, r: 222, h: 214, g: -8 * RAD, d: OUV.libre }, HAUT = 82, BAS = COTE / 2 + .4, SERRE = COTE / 2;
    const PHASES = [['Repos', .9], ['Approche', 1.9], ['Descente', 1.2], ['Serrage', .7], ['Levage', 1], ['Transfert', 2.7], ['Dépose', 1.2], ['Ouverture', .6], ['Dégagement', 1], ['Retour', 1.7]], DUREE = PHASES.reduce((s, p) => s + p[1], 0);
    const mel = (A, B, s) => { const o = {}; for (const k in A) o[k] = A[k] + (B[k] - A[k]) * s; return o; };
    function consigne(t) {
      const n = Math.floor(t / DUREE), de = n % 2 ? 'B' : 'A', vers = n % 2 ? 'A' : 'B'; let x = t - n * DUREE, i = 0; while (x >= PHASES[i][1] && i < PHASES.length - 1) x -= PHASES[i++][1]; const s = doux(x / PHASES[i][1]);
      const p = (m, h, d) => ({ p: PSI[m], r: RAYON, h, g: -PI / 2, d }), K = [REPOS, REPOS, p(de, HAUT, OUV.libre), p(de, BAS, OUV.libre), p(de, BAS, SERRE), p(de, HAUT, SERRE), p(vers, HAUT, SERRE), p(vers, BAS, SERRE), p(vers, BAS, OUV.libre), p(vers, HAUT, OUV.libre), REPOS], o = mel(K[i], K[i + 1], s);
      if (i === 5) { const b = Math.sin(PI * s); o.h += 62 * b; o.g += .7 * b; o.r += 12 * b; } return { o, i, de, vers, tient: i >= 4 && i <= 6 || (i === 3 && s > .98) || (i === 7 && s < .02) };
    }

    /* ---- État ---- */
    let mode = 'cycle', temps = 0, e = 0, eBut = 0, teinteBut = 0, tq = 0, tient = false, chute = 0, manuel = q.slice(), dManuel = OUV.libre, melange = 1, depart = null, reprise = null; const relatif = new T.Matrix4(), inv = new T.Matrix4(), ECLATE = [0, 50 * RAD, -44 * RAD, 0, -6 * RAD], ici = v3();
    surMarque('A');
    const lire = a.donnee('Étape', 11), lirePos = a.donnee('Pince x, y, z (mm)', 16);
    const segMode = a.segment('Commande', [['cycle', 'Cycle automatique'], ['manuel', 'Axe par axe']], 'cycle', (m) => changer(m));
    a.segment('Couleurs', [[0, 'Bras réel'], [1, 'CAO']], 0, (v) => { teinteBut = v; });
    const eclater = a.curseur('Vue éclatée', { min: 0, max: 100, pas: 1, unite: '%' }, (v) => { eBut = v / 100; });
    const deg = (v) => Math.round(v / RAD), AXES = [['Base', -100, 100], ['Épaule', 20, 150], ['Coude', -150, -5], ['Rotation du poignet', -90, 90], ['Inclinaison du poignet', -105, 90], ['Pince', 2 * OUV.min, 2 * OUV.max]];
    const curseurs = AXES.map(([n, mi, ma], i) => a.curseur(n, { min: mi, max: ma, pas: 1, valeur: 0, unite: i < 5 ? '°' : 'mm' }, (v) => { if (i < 5) manuel[i] = v * RAD; else dManuel = v / 2; }));
    const barres = [...a.reglages.querySelectorAll('.reglage')].slice(-6); barres.forEach((b) => { b.hidden = true; b.style.display = 'none'; });
    /* Le <label> du curseur contient aussi un <output>, qui prend le nom à la place du curseur : on nomme donc le curseur lui-même. */
    a.reglages.querySelectorAll('.reglage input').forEach((i, n) => i.setAttribute('aria-label', n ? AXES[n - 1][0] : 'Vue éclatée'));
    function changer(m) {
      if (m === mode) return; mode = m; barres.forEach((b) => { b.style.display = m === 'manuel' ? '' : 'none'; });
      if (m === 'manuel') { manuel = q.slice(); dManuel = demi; curseurs.forEach((c, i) => c.regler(i < 5 ? deg(q[i]) : Math.round(demi * 2))); if (eBut) { eBut = 0; eclater.regler(0); } }
      else { depart = { q: q.slice(), d: demi }; melange = 0; temps = 0; if (tient) lacher(); const a0 = Math.hypot(cube.position.x, cube.position.z), p0 = Math.atan2(-cube.position.z, cube.position.x); reprise = null; if (chute || Math.abs(a0 - RAYON) > .5 || (Math.abs(p0 - PSI.A) > .01 && Math.abs(p0 - PSI.B) > .01)) { chute = 0; surMarque('A'); } else if (Math.abs(p0 - PSI.B) <= .01) temps = DUREE; }
    }
    /* Pilotage manuel : le bras refuse un pas qui le ferait toucher la table, la carte ou sa propre embase. */
    const GARDE = [[J5, 128, 3, 0], [J5, 122, 3, 34], [J5, 122, 3, -34], [J5, 66, 22, 40], [J5, 66, 22, -40], [J5, 60, -8, 0], [J5, 38, -15.5, -20], [J5, 38, -15.5, 5], [J5, 38, 22, 0], [J4, 45, 0, 0], [J4, 30, -16, -20], [J4, 30, 16, -20], [J3, 95, -23, 14], [J3, 95, -23, -16], [J3, 95, 23, 0], [J3, 40, -28, 0], [J3, -20, 0, 0], [J3, 20, 0, -34]], g0 = v3();
    function libre() { G.updateMatrixWorld(true); for (const [o, x, y, z] of GARDE) { g0.set(x, y, z).applyMatrix4(o.matrixWorld).multiplyScalar(100); if (g0.y < 3) return false; if (g0.x < -85 && g0.x > -340 && g0.z > -60 && g0.z < 150 && g0.y < 42) return false; if (o !== J3 && Math.hypot(g0.x, g0.z) < 64 && g0.y < 104) return false; } return true; }
    const saisir = () => { G.updateMatrixWorld(true); relatif.copy(inv.copy(centre.matrixWorld).invert()).multiply(cube.matrixWorld); tient = true; };
    function lacher() { tient = false; if (cube.position.y > COTE / 2 + .6) chute = .001; }
    function suivre() { G.updateMatrixWorld(true); inv.copy(G.matrixWorld).invert().multiply(centre.matrixWorld).multiply(relatif); inv.decompose(cube.position, cube.quaternion, g0); }

    function piloter(dt) {
      const w = [1.5, 1.2, 1.4, 2.2, 1.9];
      for (let i = 0; i < 5; i++) { const d = manuel[i] - q[i]; if (Math.abs(d) < 1e-4) continue; const avant = q[i]; q[i] += Math.sign(d) * Math.min(Math.abs(d), w[i] * dt); articuler(q, demi); if (!libre()) { q[i] = avant; manuel[i] = avant; curseurs[i].regler(deg(avant)); articuler(q, demi); } }
      const dd = dManuel - demi, entre = () => { G.updateMatrixWorld(true); centre.worldToLocal(ici.setFromMatrixPosition(cube.matrixWorld)); return Math.abs(ici.x) < 9 && Math.abs(ici.y) < 8 && Math.abs(ici.z) < 14; };
      if (Math.abs(dd) > 1e-3) { const n = demi + Math.sign(dd) * Math.min(Math.abs(dd), 24 * dt); if (tient && n > SERRE + .4) { lacher(); demi = n; } else if (n < SERRE && (tient || entre())) { demi = SERRE; dManuel = SERRE; curseurs[5].regler(COTE); if (!tient) saisir(); } else demi = n; }
      articuler(q, demi);
    }
    function tomber(dt) {
      chute += dt; const v = 981 * 1.2 * chute; cube.position.y -= v * dt; const r = Math.hypot(cube.position.x, cube.position.z), but = new T.Quaternion().setFromAxisAngle(v3(0, 1, 0), Math.atan2(-cube.position.z, cube.position.x)); cube.quaternion.slerp(but, Math.min(1, dt * 14));
      if (cube.position.y <= COTE / 2) { cube.position.y = COTE / 2; if (chute > .35) { cube.quaternion.copy(but); chute = 0; if (r < 80 || cube.position.x < -70 || cube.position.x > X1 - 15 || cube.position.z > Z1 - 15 || cube.position.z < Z0 + 15) surMarque('A'); } }
    }

    /* ---- Cotes de la planche, portées par les pièces ---- */
    const cotes = [], TRAIT = new T.LineBasicMaterial({ color: 0xf2a35c, transparent: true, opacity: 0 });
    const coter = (parent, p, r, dec, texte, min) => {
      const A = v3(...p), B = v3(...r), D = v3(...dec), n = D.clone().normalize(), t = B.clone().sub(A).normalize(), A1 = A.clone().add(D), B1 = B.clone().add(D), f = 2.6, pts = [A.clone().addScaledVector(n, 2), A1.clone().addScaledVector(n, 3), B.clone().addScaledVector(n, 2), B1.clone().addScaledVector(n, 3), A1, B1];
      [[A1, 1], [B1, -1]].forEach(([q0, s]) => [1, -1].forEach((k) => pts.push(q0, q0.clone().addScaledVector(t, s * f * 1.6).addScaledVector(n, k * f * .6)))); const l = new T.LineSegments(new T.BufferGeometry().setFromPoints(pts), TRAIT); l.userData.ombre = false; parent.add(l);
      const c = nouveau(parent, ...A1.clone().lerp(B1, .5).addScaledVector(n, 7).toArray()), et = a.etiquette(texte, c, { dx: 0, dy: 0, trait: false, classe: 'etiq--cote', min: min || 0 }); et.visible = false; cotes.push({ l, et });
    };
    coter(embase, [-60.5, 0, 0], [-60.5, 55, 0], [-14, 0, 0], '55'); coter(J1, [48.5, 0, 0], [48.5, sy, 0], [16, 0, 0], '39,78', 360); coter(J2, [0, 0, 31], [C.bras, 0, 31], [0, 34, 0], '120'); coter(J3, [-20, -20, 9], [bout, -20, 9], [0, -16, 0], '115'); coter(J4, [0, -16, 8], [C.poignet, -16, 8], [0, -14, 0], '29,5'); coter(J5, [-14.1, -14, 18], [62.9, -14, 18], [0, -16, 0], '77'); coter(doigts[0].children[0], [0, -11, 0], [60.31, -11, 6], [0, -14, 0], '60,31', 360);

    /* ---- Cadre et lumière ---- */
    a.soleil({ pos: [-3, 9, 4], cible: [-.2, .5, 0], etendue: 3.9, force: 2.9, carte: a.hote.clientWidth < 640 ? 2048 : 4096 }); a.scene.environmentIntensity = .36;
    const contre = new T.DirectionalLight(0xdfeaff, .9); contre.position.set(5, 3.5, -6); a.scene.add(contre);
    a.aj(G); [sol, dessus].forEach((m) => { m.castShadow = false; });
    const vue = a.orbite({ cible: [-.12, .86, 0], az: 9, el: 13.5, dist: 9.1, fov: 24, largeur: 5.2, amplitude: 120, elMin: 5, elMax: 62 }), PLAN = { d: 9.1, y: .86, x: -.12, l: 5.2 }, LOIN = { d: 11.7, y: 1.56, x: .95, l: 8.4 }, PLAN_E = { d: 8.9, y: 1.12, x: .52, l: 4.1 }, LOIN_E = { d: 11.4, y: 1.75, x: 2.1, l: 6.7 }, recul = { h: 0, l: 0 };

    function toujours(dt) {
      const e0 = e; e = Math.abs(eBut - e) < .002 ? eBut : a.vers(e, eBut, 5, dt); if (a.reduit) e = eBut; const f = doux(e), tq0 = tq; tq = Math.abs(teinteBut - tq) < .004 ? teinteBut : a.vers(tq, teinteBut, 7, dt); if (tq !== tq0 || e !== e0) a.demander();
      for (const k in M) M[k].color.lerpColors(M[k].userData.teintes[0], M[k].userData.teintes[1], tq);
      if (mode === 'manuel') { const s = q.join() + demi; piloter(Math.min(dt, .05)); if (q.join() + demi !== s || chute) a.demander(); }
      else {
        const c = consigne(temps), r = inverse(c.o); let v = r.q, d = c.o.d; if (melange < 1) { melange = Math.min(1, melange + dt / 1.6); const s = doux(melange); v = v.map((x, i) => depart.q[i] + (x - depart.q[i]) * s); d = depart.d + (d - depart.d) * s; if (melange < 1) a.demander(); }
        for (let i = 0; i < 5; i++) q[i] = v[i]; demi = d; articuler(q.map((x, i) => x + (ECLATE[i] - x) * f), demi + (OUV.libre - demi) * f);
        if (c.tient !== tient) { if (c.tient) saisir(); else { tient = false; surMarque(c.vers); } }
      }
      ecarts.forEach((c) => c.o.position.copy(c.p).addScaledVector(c.d, f)); G.updateMatrixWorld(true);
      if (chute) tomber(Math.min(dt, .03)); else if (tient && f < .001) suivre(); else if (tient) { cube.position.y = Math.max(COTE / 2, cube.position.y - dt * 300); }
      cordons.m.visible = attache.visible = f < .02; if (cordons.m.visible) cabler();
      TRAIT.opacity = Math.max(0, f * 5 - 4) * .9; cotes.forEach((c) => { c.et.visible = f > .9; c.l.visible = f > .9 && a.L >= c.et.o.min; });
      const A = a.etroit ? PLAN_E : PLAN, B = a.etroit ? LOIN_E : LOIN; vue.dist = A.d + (B.d - A.d) * f; vue.cible.set(A.x + (B.x - A.x) * f, A.y + (B.y - A.y) * f, 0); vue.largeur = A.l + (B.l - A.l) * f;
      /* Axe par axe : la caméra recule quand le bras se déplie au-delà du cadre. */
      let h = 0, l = 0; if (mode === 'manuel' && f < .02) for (const o of [J5, centre]) { o.getWorldPosition(g0); h = Math.max(h, g0.y - 2.2); l = Math.max(l, Math.abs(g0.x - A.x) + .5 - A.l / 2); }
      if (Math.abs(h - recul.h) + Math.abs(l - recul.l) > .004) { recul.h = a.vers(recul.h, h, 4, dt); recul.l = a.vers(recul.l, l, 4, dt); a.demander(); } vue.dist += recul.h * 1.8; vue.cible.y += recul.h * .52; vue.largeur += recul.l * 2;
      centre.getWorldPosition(ici); const n = (x) => a.nombre(x * 100, 0); lirePos(e > .02 ? '\u2013' : n(ici.x) + '\u2002' + n(-ici.z) + '\u2002' + n(ici.y)); lire(e > .02 ? 'Pièces écartées' : mode === 'manuel' ? 'Manuel' : PHASES[consigne(temps).i][0]);
    }
    return { pas(dt) { if (mode === 'cycle' && melange >= 1 && e < .02 && !eBut) temps += dt; }, toujours, etat: () => ({ q: q.slice(), demi, temps, tient, prise: centre.getWorldPosition(v3()).multiplyScalar(100).toArray(), but: consigne(temps).o, cube: cube.position.toArray() }), consigne, inverse, articuler, J: [J1, J2, J3, J4, J5], roues, DUREE, M, PLAN, LOIN, vue, centre };
  });

  /* ================================================================== */
  /*  Modèle de Denavit-Hartenberg                                      */
  /* ================================================================== */
  /* Tableau du projet : d et a en mm, alpha en degrés. T(i-1, i) = Rz(theta) Tz(d) Tx(a) Rx(alpha). */
  const DH = [[94.78, 0, 90], [0, 120, 0], [0, 115, 90], [29.5, 0, 90], [0, 77, 90], [39.49 + 60.31, 0, 90]], DEPART = [-28, 78, -84, 180, 180, 0];
  const cosd = (x) => (x % 180 === 90 || x % 180 === -90 ? 0 : Math.cos(x * RAD)), sind = (x) => (x % 180 === 0 ? 0 : Math.sin(x * RAD));
  const ligne = (i, th) => { const [d, l, al] = DH[i], c = cosd(th), s = sind(th), ca = cosd(al), sa = sind(al); return [[c, -s * ca, s * sa, l * c], [s, c * ca, -c * sa, l * s], [0, sa, ca, d], [0, 0, 0, 1]]; };
  const produit = (A, B) => A.map((r) => B[0].map((_, j) => r.reduce((s, v, k) => s + v * B[k][j], 0)));
  const chaine = (th) => { const l = [[[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]]]; th.forEach((t, i) => l.push(produit(l[i], ligne(i, t)))); return l; };
  /* Une posture est admise si aucune articulation ni la pince ne passe sous la table. */
  const admise = (th) => { const l = chaine(th); return l.slice(2).every((m) => m[2][3] > 9) && Math.min(...[-14, 14].map((x) => l[6][2][3] + x * l[6][2][0])) > 3; };
  const modele = { th: DEPART.slice(), actif: 1, ecoute: null };
  const nb = (n, c) => (Math.abs(n) < .5 * Math.pow(10, -c) ? 0 : n).toLocaleString('fr-FR', { minimumFractionDigits: c, maximumFractionDigits: c }).replace('-', '\u2212');

  const vue = document.querySelector('[data-vue="bras-6-axes"]');
  const rangs = vue ? [...vue.querySelectorAll('[data-dh] tbody tr')] : [], cases = vue ? [...vue.querySelectorAll('[data-t06] td')] : [], pos = vue ? [...vue.querySelectorAll('[data-pos] b')] : [];
  function afficher() {
    const M = chaine(modele.th)[6];
    rangs.forEach((r, i) => { const e = r.querySelector('input'), o = r.querySelector('output'), t = nb(modele.th[i], 0) + '°'; if (o.textContent !== t) { o.textContent = t; e.setAttribute('aria-valuetext', t); } if (document.activeElement !== e || Math.abs(e.value - modele.th[i]) > .5) e.value = modele.th[i]; r.classList.toggle('actif', i === modele.actif); });
    cases.forEach((c, k) => { const i = k >> 2, j = k & 3, t = i === 3 ? String(M[3][j]) : nb(M[i][j], j === 3 ? 2 : 3); if (c.textContent !== t) c.textContent = t; }); pos.forEach((b, i) => { b.textContent = nb(M[i][3], 1); });
  }
  rangs.forEach((r, i) => {
    const e = r.querySelector('input'), prendre = () => { if (modele.actif !== i) { modele.actif = i; } if (modele.ecoute) modele.ecoute(true); afficher(); };
    e.addEventListener('pointerdown', prendre); e.addEventListener('focus', () => { if (e.matches(':focus-visible')) prendre(); });
    e.addEventListener('input', () => { const but = +e.value, de = modele.th[i], essai = modele.th.slice(); modele.actif = i; for (let k = 1; k <= 60; k++) { essai[i] = de + (but - de) * k / 60; if (!admise(essai)) break; modele.th[i] = essai[i]; } modele.th[i] = Math.abs(modele.th[i] - but) < 1e-9 ? but : Math.trunc(modele.th[i]); if (Math.abs(modele.th[i] - but) > .5) e.value = modele.th[i]; if (modele.ecoute) modele.ecoute(true); afficher(); });
  });
  if (rangs.length) afficher();

  /* ================================================================== */
  /*  SCÈNE 2 : le squelette cinématique                                */
  /* ================================================================== */
  Atelier.definir('bras-6-axes-reperes', function (a) {
    const ACCENT = 0xb5460b, sombre = a.mat.plastique(0x2f3633, { roughness: .5 }), clair = a.mat.plastique(0xe6e8e3, { roughness: .45 }), vif = a.mat.plastique(ACCENT, { roughness: .45 }), socle = a.mat.metal(0x8b9290, { roughness: .45, metalness: .6 });
    const W = new T.Group(); W.scale.setScalar(.01); W.rotation.x = -PI / 2; a.scene.add(W); /* z0 vers le haut */
    const barre = (r, l, x, y, z, axe) => { const g = tour([[0, 0], [r - .4, 0], [r, .4], [r, l - .4], [r - .4, l], [0, l]], 24); if (axe === 'z') g.rotateX(PI / 2); if (axe === 'x') g.rotateZ(-PI / 2); return g.translate(x, y, z); };
    const fleches = (() => { const L = 30, r = .85, c = [0xc3331f, 0x2a7f3c, 0x2456b8]; return fusion(['x', 'y', 'z'].flatMap((ax, i) => { const t = tour([[0, 0], [r, 0], [r, L], [0, L]], 12), p = tour([[0, L - 1], [2.5, L - 1], [0, L + 7]], 16); return [t, p].map((g) => { if (ax === 'x') g.rotateZ(-PI / 2); if (ax === 'z') g.rotateX(PI / 2); return teinte(g, c[i]); }); })); })(), fmat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .5 });
    const F = [W], J = [], segments = [], fins = [];
    F[0] = new T.Group(); W.add(F[0]);
    DH.forEach(([d, l, al], i) => {
      const j = new T.Group(); F[i].add(j); J.push(j);
      const art = new T.Mesh(barre(8.5, 27, 0, 0, -13.5, 'z'), clair), bague = new T.Mesh(fusion([barre(8.9, 2.2, 0, 0, -10.6, 'z'), barre(8.9, 2.2, 0, 0, 8.4, 'z')]), sombre), g = [];
      if (i === 5) { const p = 39.49, m = 13; g.push(barre(3.4, p, 0, 0, 0, 'z'), en(pave(2 * m + 5, 5, 5, 1), 0, 0, p), ...[-m, m].map((x) => en(pave(4, 5, 60.31, 1), x, 0, p + 60.31 / 2))); } else { if (d) g.push(barre(3.4, d, 0, 0, 0, 'z')); if (l) g.push(barre(3.4, l, 0, 0, d, 'x')); g.push(en(new T.SphereGeometry(3.4, 20, 12).toNonIndexed(), 0, 0, d)); g[g.length - 1].deleteAttribute('uv'); }
      if (!i) { art.position.z = 13.5; bague.position.z = 13.5; } const seg = new T.Mesh(fusion(g), sombre); j.add(art, bague, seg); segments.push({ art, seg });
      const f = new T.Group(); f.position.set(l, 0, d); f.rotation.x = al * RAD; j.add(f); F.push(f);
    });
    F.forEach((f) => { const m = new T.Mesh(fleches, fmat); f.add(m); });
    a.aj(W);
    const pied = new T.Mesh(tour([[0, 0], [43, 0], [44, 1], [44, 5], [43, 6], [0, 6]], 72), socle); pied.scale.setScalar(.01); a.aj(pied); a.aj((() => { const v = new T.Mesh(vis([0, 1, 2, 3].map((i) => [35 * Math.cos(i * PI / 2 + .78), 6, 35 * Math.sin(i * PI / 2 + .78), 4])), new T.MeshStandardMaterial({ vertexColors: true, roughness: .35, metalness: .8 })); v.scale.setScalar(.01); return v; })());
    /* Sol quadrillé au pas de 50 mm. */
    const pts = []; for (let k = -2; k <= 8; k++) pts.push(v3(k * .5, .002, -2.5), v3(k * .5, .002, 2.5)); for (let k = -5; k <= 5; k++) pts.push(v3(-1, .002, k * .5), v3(4, .002, k * .5)); const grille = new T.LineSegments(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: 0x171b18, transparent: true, opacity: .13 })); a.scene.add(grille); a.sol({ opacite: .3 });
    /* Coordonnées de la pince, projetées au sol puis sur les axes de la base. */
    const proj = new T.LineSegments(new T.BufferGeometry().setFromPoints(Array.from({ length: 6 }, () => v3())), new T.LineBasicMaterial({ color: ACCENT, transparent: true, opacity: .85 })); proj.frustumCulled = false; a.scene.add(proj);
    const NT = 260, trace = new T.Line(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(NT * 3), 3)), new T.LineBasicMaterial({ color: ACCENT, transparent: true, opacity: .9 })); trace.frustumCulled = false; a.scene.add(trace); let nt = 0;
    const secteurMat = new T.MeshBasicMaterial({ color: ACCENT, transparent: true, opacity: .24, side: T.DoubleSide, depthWrite: false }), arc = new T.Mesh(new T.BufferGeometry(), secteurMat); arc.userData.ombre = false; let cle = '';
    const L = (o, s) => a.etiquette('\u00a0', new T.Object3D(), { dx: 0, dy: 0, trait: false, classe: 'etiq--cote', ...o }), eD = L(), eA = L(), eZ = L(), eT = L(), eP = a.etiquette('Pince', F[6], { dx: 58, dy: 34 });

    const vueCam = a.orbite({ cible: [1.12, .98, .1], az: 24, el: 17, dist: 8.2, fov: 26, largeur: 3.9, amplitude: 150, elMin: 6, elMax: 72 });
    a.soleil({ pos: [-2.4, 6, 3.4], cible: [1.1, .8, .2], etendue: 3, force: 2.4 }); a.scene.environmentIntensity = .55;

    let demo = true, t0 = 0; const AMPL = [42, 20, 24, 48, 44, 70], TOUR = 3.4, bDemo = a.bouton('Démonstration', (v) => { demo = v; if (v) { modele.th = DEPART.slice(); modele.actif = 0; t0 = 0; nt = 0; } }, { actif: true });
    a.bouton('Posture de départ', () => { arreter(); modele.th = DEPART.slice(); nt = 0; maj(); });
    const arreter = () => { if (demo) { demo = false; bDemo.setAttribute('aria-pressed', 'false'); } };
    modele.ecoute = () => { arreter(); maj(); a.demander(); };
    const poseLocale = (o, parent, x, y, z) => { if (o.parent !== parent) parent.add(o); o.position.set(x, y, z); };
    function maj() {
      const i = modele.actif, [d, l] = DH[i], th = modele.th[i]; J.forEach((j, k) => { j.rotation.z = modele.th[k] * RAD; });
      segments.forEach((s, k) => { s.art.material = k === i ? vif : clair; s.seg.material = k === i ? vif : sombre; });
      const n = i + ':' + th.toFixed(2); if (n !== cle) { if (cle.split(':')[0] !== String(i)) nt = 0; cle = n; arc.geometry.dispose(); const t = Math.abs(th) < .5 ? .5 * RAD : th * RAD; arc.geometry = new T.RingGeometry(11, 27, 72, 1, Math.min(0, t), Math.abs(t)); if (arc.parent !== F[i]) F[i].add(arc); arc.position.z = i ? 0 : 6.6; }
      eD.visible = d > 0; eA.visible = l > 0; if (d) { poseLocale(eD.ancre, J[i], 0, 0, d / 2); eD.texte('d' + (i + 1) + ' = ' + nb(d, 2).replace(/,?0+$/, '')); } if (l) { poseLocale(eA.ancre, J[i], l * .5, 0, d); eA.texte('a' + (i + 1) + ' = ' + l); }
      poseLocale(eZ.ancre, F[i], 0, 0, 45); eZ.texte('z' + i); poseLocale(eT.ancre, F[i], 34, 0, 0); eT.texte('θ' + (i + 1));
      W.updateMatrixWorld(true); const p = F[6].getWorldPosition(v3()), q = proj.geometry.attributes.position; [[p.x, p.y, p.z], [p.x, .004, p.z], [p.x, .004, p.z], [p.x, .004, 0], [p.x, .004, p.z], [0, .004, p.z]].forEach((c, k) => q.setXYZ(k, ...c)); q.needsUpdate = true;
      const at = trace.geometry.attributes.position; if (nt < NT && (!nt || Math.hypot(at.getX(nt - 1) - p.x, at.getY(nt - 1) - p.y, at.getZ(nt - 1) - p.z) > .012)) { at.setXYZ(nt++, p.x, p.y, p.z); at.needsUpdate = true; } trace.geometry.setDrawRange(0, nt);
    }
    /* Étiquettes de l'axe actif : z, puis θ, puis la cote prennent la place la moins encombrée à l'écran.
       Obstacles : articulations, barres, flèches des repères et étiquettes déjà posées. Pendant la démonstration, la place est choisie une fois pour tout le balayage. */
    const p0 = v3(), p1 = v3(), choix = { z: 0, t: 0, c: 0, axe: -1, L: 0 }, ORDRE = ['z', 't', 'c'], ecran = (o, x, y, z, s) => a.projeter(o.localToWorld((s || p0).set(x, y, z)), s || p0), LARG = (e) => e.e.textContent.length * 7.8 + 14, petit = () => (a.etroit ? .7 : 1);
    function obstacles() {
      const k = petit(), pts = []; J.forEach((j, n) => { ecran(j, 0, 0, n ? 0 : 13.5); pts.push([p0.x, p0.y, 24 * k]); });
      F.forEach((f) => { for (const r of [16, 26, 36]) for (const c of [[r, 0, 0], [0, r, 0], [0, 0, r]]) { ecran(f, ...c); pts.push([p0.x, p0.y, 7]); } });
      DH.forEach(([e, g], n) => { for (let u = .2; u < .95; u += .15) { ecran(J[n], g * u, 0, g ? e : e * u); pts.push([p0.x, p0.y, 7]); } }); return pts;
    }
    function encombrement({ x, y, w, malus }, pts, pris) {
      let n = malus || 0; for (const [px, py, r] of pts) n += Math.max(0, r - Math.hypot(Math.max(0, Math.abs(px - x) - w / 2), Math.max(0, Math.abs(py - y) - 11)));
      for (const c of pris) { const ox = (w + c.w) / 2 + 4 - Math.abs(c.x - x), oy = 24 - Math.abs(c.y - y); if (ox > 0 && oy > 0) n += 60 + 6 * Math.min(ox, oy); } return n + 2 * (Math.max(0, w / 2 + 8 - x) + Math.max(0, x + w / 2 + 8 - a.L) + Math.max(0, 16 - y));
    }
    /* Places possibles : centre x, y et largeur w à l'écran, en pixels. */
    const LIEUX = {
      z() { const w = LARG(eZ), k = petit(); return [[45, 0], [45, 1], [45, -1], [60, 1], [60, -1], [60, 0]].map(([z, c], n) => { ecran(F[modele.actif], 0, 0, z); return { x: p0.x + c * (w / 2 + 14 * k), y: p0.y - 8 * k, w, malus: 5 * n, e: eZ }; }); },
      t() { const i = modele.actif, w = LARG(eT), th = Math.max(-200, Math.min(200, modele.th[i])) * RAD, z = i ? 0 : 6.6; return [.5, .3, .7, .1, .9, 0, 1].flatMap((u) => [34, 44].map((r) => { ecran(F[i], r * Math.cos(th * u), r * Math.sin(th * u), z); return { x: p0.x, y: p0.y, w, e: eT }; })); },
      c() {
        const i = modele.actif, [d, l] = DH[i], e = l ? eA : eD, A = l ? [0, 0, d] : [0, 0, 0], B = l ? [l, 0, d] : [0, 0, i === 5 ? 39.49 : d], w = LARG(e); ecran(J[i], ...A, p0); ecran(J[i], ...B, p1); const x0 = p0.x, y0 = p0.y, X = p1.x - x0, Y = p1.y - y0, n = Math.hypot(X, Y) || 1, nx = -Y / n, ny = X / n, m = Math.abs(nx) * w / 2 + Math.abs(ny) * 11 + 9;
        return [.5, .3, .7].flatMap((u) => [1, -1].map((c) => ({ x: x0 + X * u + c * nx * m, y: y0 + Y * u + c * ny * m, w, e })));
      }
    };
    function placer() {
      a.camera.updateMatrixWorld(); const i = modele.actif, vrai = modele.th[i], incliner = (t) => { modele.th[i] = t; J[i].rotation.z = t * RAD; W.updateMatrixWorld(true); }, mieux = (l) => l.indexOf(Math.min(...l));
      if (choix.axe !== i || choix.L !== a.L) {
        choix.axe = i; choix.L = a.L; const postures = demo ? [-1, -.5, 0, .5, 1].map((s) => DEPART[i] + AMPL[i] * s) : [vrai];
        ORDRE.forEach((q, r) => { const total = []; for (const t of postures) { incliner(t); const pts = obstacles(), pris = ORDRE.slice(0, r).map((k) => LIEUX[k]()[choix[k]]); LIEUX[q]().forEach((c, n) => { total[n] = (total[n] || 0) + encombrement(c, pts, pris); }); } choix[q] = mieux(total); }); incliner(vrai);
      }
      const pts = obstacles(), pris = []; for (const q of ORDRE) { const l = LIEUX[q](), n = l.map((c) => encombrement(c, pts, pris)), m = mieux(n); if (n[m] < n[choix[q]] - (demo ? 60 : 14)) choix[q] = m; const c = l[choix[q]]; pris.push(c); c.e.ancre.parent.worldToLocal(c.e.ancre.position.set(c.x / a.L * 2 - 1, 1 - c.y / a.H * 2, .5).unproject(a.camera)); }
    }
    maj();
    return {
      avantRendu: placer,
      /* Chaque ligne du tableau est jouée à son tour : l'axe part de sa position, balaie, revient. */
      pas(dt) { if (!demo) return; t0 += dt; const i = Math.floor(t0 / TOUR) % 6, x = (t0 % TOUR) / TOUR; modele.actif = i; modele.th = DEPART.slice(); modele.th[i] += AMPL[i] * (i === 3 || i === 4 ? -1 : 1) * Math.sin(2 * PI * a.doux(x)); maj(); afficher(); },
      toujours() {}, detruire() { modele.ecoute = null; },
      /* Contrôle : position de la pince par produit de matrices et position lue dans la scène, en mm. */
      controle() { W.updateMatrixWorld(true); const p = F[6].getWorldPosition(v3()).multiplyScalar(100), M = chaine(modele.th)[6], e = F[6].matrixWorld.elements; return { produit: [M[0][3], M[1][3], M[2][3]], scene: [p.x, -p.z, p.y], ecart: Math.hypot(p.x - M[0][3], -p.z - M[1][3], p.y - M[2][3]), rot: Math.max(...[0, 1, 2].map((j) => Math.max(Math.abs(e[j * 4] * 100 - M[0][j]), Math.abs(-e[j * 4 + 2] * 100 - M[1][j]), Math.abs(e[j * 4 + 1] * 100 - M[2][j])))) }; }, modele, maj, admise, vue: vueCam
    };
  });

  /* ================================================================== */
  /*  Plan de la pince                                                  */
  /* ================================================================== */
  const hotePlan = vue && vue.querySelector('[data-plan-pince]');
  if (hotePlan) {
    const NS = 'http://www.w3.org/2000/svg', el = (t, o, p) => { const e = document.createElementNS(NS, t); for (const k in o) e.setAttribute(k, o[k]); if (p) p.append(e); return e; }, svg = el('svg', { role: 'img', 'aria-label': 'Plan de la pince vue de dessus : deux roues dentées, deux bielles de 30,49 mm, deux biellettes de 31 mm et deux doigts de 60,31 mm' }); hotePlan.append(svg);
    const reglage = vue.querySelector('[data-ouverture]'), sortie = vue.querySelector('[data-ouverture-valeur]'), chemin = (pts) => 'M' + pts.map((p) => p[0].toFixed(3) + ' ' + p[1].toFixed(3)).join('L') + 'Z', courbe = (s, x, y) => chemin(s.getPoints(16).map((p) => [p.x, p.y]));
    /* Ici y descend à l'écran, comme +z dans la scène : mêmes contours, même décalage de denture. */
    const tracePlan = () => {
      const larg = hotePlan.clientWidth; if (!larg) return; const U0 = 16, U1 = 142, k = larg / (U1 - U0), H = 90, V0 = -45, tx = 13 / k, fin = 1.25 / k; svg.textContent = ''; svg.setAttribute('viewBox', `${U0} ${V0} ${U1 - U0} ${H}`); svg.style.fontSize = tx + 'px';
      const demi = +reglage.value / 2, phi = phiPour(Math.max(.05, demi)), g = pince(phi), trait = { stroke: 'var(--encre)', 'stroke-width': fin, 'stroke-linejoin': 'round' }, axe = { stroke: 'var(--encre3)', 'stroke-width': .8 / k, 'stroke-dasharray': `${10 / k} ${3 / k} ${2 / k} ${3 / k}`, fill: 'none' };
      el('path', { d: courbe(contour([[17, -18], [28, -21, 8], [50, -21, 9], [55, -11, 5], [62.9, -11, 4.5], [62.9, 11, 4.5], [55, 11, 5], [50, 21, 9], [28, 21, 8], [17, 18]])), fill: 'var(--fond2)', stroke: 'var(--filet)', 'stroke-width': fin }, svg);
      if (demi >= 11.9 && demi < 12.6) { el('rect', { x: g.contact[0] - 12, y: -12, width: 24, height: 24, fill: 'none', ...trait, 'stroke-dasharray': `${4 / k} ${3 / k}` }, svg); }
      [1, -1].forEach((s) => { const d = el('g', { transform: `translate(${g.A[0]} ${s * g.A[1]}) rotate(${s * g.w / RAD})` }, svg); const c = doigt.map((q) => [q[0], s * q[1], q[2]]); if (s < 0) c.reverse(); el('path', { d: courbe(contour(c)), fill: 'var(--fond)', ...trait }, d); });
      [1, -1].forEach((s) => { const r = el('g', { transform: `translate(${C.roue.u} ${s * C.roue.z}) rotate(${s * phi / RAD})` }, svg); el('path', { d: chemin((s > 0 ? dents.plus : dents.moins).map((p) => [p[0], -p[1]])), fill: s < 0 ? 'var(--accent)' : 'var(--fond)', ...trait }, r); (s < 0 ? [[0, 5], [0, -5], [0, 0]] : [[0, 0]]).forEach(([x, y]) => el('circle', { cx: x, cy: y, r: 1.4, fill: 'var(--fond)', ...trait }, r)); });
      [1, -1].forEach((s) => { const b = el('g', { transform: `translate(${g.P[0]} ${s * g.P[1]}) rotate(${s * g.bi / RAD})` }, svg); el('path', { d: courbe(contour([[-4.2, -4.2, 4.1], [4, -4.2, 3], [8, -2.7, 3], [23, -2.7, 3], [27, -4.2, 3], [35.2, -4.2, 4.1], [35.2, 4.2, 4.1], [27, 4.2, 3], [23, 2.7, 3], [8, 2.7, 3], [4, 4.2, 3], [-4.2, 4.2, 4.1]])), fill: 'var(--fond)', ...trait }, b); [0, C.biellette].forEach((x) => el('circle', { cx: x, cy: 0, r: 1.6, fill: 'none', ...trait }, b)); el('circle', { cx: g.A[0], cy: s * g.A[1], r: 1.6, fill: 'var(--fond)', ...trait }, svg); });
      el('path', { d: `M${U0} 0H${U1}`, ...axe }, svg);
      /* Cotes : ligne parallèle à la pièce, décalée vers l'extérieur. */
      const coter = (p, q, dec, t, cote) => { const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy), nx = -dy / l * dec, ny = dx / l * dec, A = [p[0] + nx, p[1] + ny], B = [q[0] + nx, q[1] + ny], f = 5 / k, ux = dx / l, uy = dy / l, sg = Math.sign(dec), n1 = [nx / Math.abs(dec), ny / Math.abs(dec)]; el('path', { d: `M${p[0] + n1[0] * 3} ${p[1] + n1[1] * 3}L${A[0] + n1[0] * 2} ${A[1] + n1[1] * 2}M${q[0] + n1[0] * 3} ${q[1] + n1[1] * 3}L${B[0] + n1[0] * 2} ${B[1] + n1[1] * 2}M${A[0]} ${A[1]}L${B[0]} ${B[1]}M${A[0] + ux * f + n1[0] * f * .5} ${A[1] + uy * f + n1[1] * f * .5}L${A[0]} ${A[1]}l${ux * f - n1[0] * f * .5} ${uy * f - n1[1] * f * .5}M${B[0] - ux * f + n1[0] * f * .5} ${B[1] - uy * f + n1[1] * f * .5}L${B[0]} ${B[1]}l${-ux * f - n1[0] * f * .5} ${-uy * f - n1[1] * f * .5}`, fill: 'none', stroke: 'var(--encre2)', 'stroke-width': 1 / k }, svg); const e = el('text', { transform: `translate(${(A[0] + B[0]) / 2 + n1[0] * 11 / k} ${(A[1] + B[1]) / 2 + n1[1] * 11 / k}) rotate(${Math.atan(dy / dx) / RAD})`, dy: '.34em', 'text-anchor': 'middle', stroke: 'var(--fond)', 'stroke-width': 4 / k, 'paint-order': 'stroke' }, svg); e.textContent = t; };
      const z = C.roue.z; coter([C.roue.u, -z], [g.A[0], -g.A[1]], -13, '30,49'); coter([g.A[0], g.A[1]], g.bout.length ? [g.pt(60.31, 0)[0], g.pt(60.31, 0)[1]] : g.B, 15, '60,31'); coter([g.P[0], -g.P[1]], [g.B[0], -g.B[1]], 6.5, '31');
      sortie.textContent = nb(+reglage.value, 0) + '\u00a0mm';
    };
    reglage.addEventListener('input', tracePlan); new ResizeObserver(tracePlan).observe(hotePlan); document.addEventListener('vue', tracePlan); tracePlan();
  }
})();
