/* Drone : la forêt de piliers (scène 1), les neuf actions et la récompense (scène 2), les graphiques de l'article.
   Repère 3D : x = Y d'Unreal (vers la droite sur la figure 3), z = -X d'Unreal, y = hauteur. Unité : le mètre. */
(function () {
  'use strict';
  const PI = Math.PI, RAD = PI / 180, G = 9.81;
  /* Piliers visibles sur la figure 3 de l'article. Leur position est retrouvée en recalant une caméra à 90° sur les
     33 piliers entiers, le départ et la piste (écart moyen : 1,1 px sur une image de 2 576 px). Même méthode pour la hauteur. */
  const RELEVES = [[38.8, 4.9], [58.5, 9], [76.1, 11.6], [100.2, 13.7], [81.2, -3.4], [100.2, .7], [120, 2], [125, -12.7], [143.1, -8.6], [143, 4.2], [131.9, 11.9], [17.3, 12.7], [17.5, 21.1], [17.5, 29], [17.5, 38.2], [17.6, 46], [33.6, 20.3], [58.6, 22.3], [88.7, 21.7], [126.2, 25.4], [46.7, 30.4], [82.8, 35.4], [105.9, 34.3], [137.2, 35.3], [40.7, 44.5], [64.7, 43.1], [94.4, 45.4], [112.9, 49.1], [132.2, 49.9], [52.7, 54.5], [72, 58.1], [89.3, 60.3], [112.8, 61.7], [163.8, -7.7], [158.9, 6.9], [148.5, 24.2], [155.2, 38.9], [144.2, 59.2], [101.7, 69.6], [138.5, 72.5], [47.6, 69.5], [72.1, 70.7]];
  const NB = 213, RP = 1.2, HP = 19, PISTE = [110.8, 41.9], MUR = -34, ASSIETTE = .215;
  const ACTIONS = ['Avancer', 'Aller à droite', 'Monter', 'Reculer', 'Aller à gauche', 'Descendre', 'Rester immobile', 'Pivoter à droite', 'Pivoter à gauche'];
  const ORANGE = 0xf0541e, VERT = 0x12b33a, MAGENTA = 0xb20ad8;

  /* Les 171 piliers hors du cadre de la figure 3 : même densité, tirage reproductible. */
  function foret(hasard) {
    const p = RELEVES.map((q) => q.slice()), vu = [[-65, -60], [178, -26], [144, 74], [-47, 56]], signe = (a, b, x, z) => (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]);
    const dans = (x, z) => vu.every((a, i) => signe(a, vu[(i + 1) % 4], x, z) > -3);
    let ecart = 19, essais = 0;
    while (p.length < NB) { const x = 16 + hasard() * 334, z = MUR + 6 + hasard() * 344; if (++essais % 4000 === 0) ecart -= .5; if (dans(x, z) || p.some((q) => Math.hypot(q[0] - x, q[1] - z) < ecart)) continue; p.push([x, z]); }
    return p;
  }

  /* Le vol. Dynamique : la commande incline le drone, l'inclinaison l'accélère, la traînée le freine.
     Décision : deux fois par seconde, une action parmi neuf. */
  function Vol(piliers) {
    const s = { x: 0, y: ASSIETTE, z: 0, vx: 0, vy: 0, vz: 0, ix: 0, iz: 0, psi: 0, w: 0, action: 2, etat: 'vol', t: 0, pas: 0, horloge: 0, dist: 0, essai: 0 };
    const V0 = 5, VZ = 1.5, WZ = 30 * RAD, HAUTEUR = 2.4, borne = Math.tan(18 * RAD), K = .28;
    const distance = (q) => Math.hypot(PISTE[0] - q.x, q.y, PISTE[1] - q.z);
    const avance = (q, action, dt) => {
      const c = Math.cos(q.psi), i = Math.sin(q.psi); let ux = 0, uz = 0, uy = 0, w = 0, tourne = false;
      if (action === 0) { ux = c; uz = i; } else if (action === 3) { ux = -c; uz = -i; } else if (action === 1) { ux = -i; uz = c; } else if (action === 4) { ux = i; uz = -c; }
      else if (action === 2) uy = VZ; else if (action === 5) uy = -VZ; else if (action === 7) { w = WZ; tourne = true; } else if (action === 8) { w = -WZ; tourne = true; }
      let ex = 0, ez = 0; if (!tourne) { ex = ((ux * V0 - q.vx) / .75 + K * ux * V0) / G; ez = ((uz * V0 - q.vz) / .75 + K * uz * V0) / G; const n = Math.hypot(ex, ez); if (n > borne) { ex *= borne / n; ez *= borne / n; } }
      const r = 1 - Math.exp(-dt * 6); q.ix += (ex - q.ix) * r; q.iz += (ez - q.iz) * r;
      q.vx += (G * q.ix - K * q.vx) * dt; q.vz += (G * q.iz - K * q.vz) * dt; q.vy += (uy - q.vy) * (1 - Math.exp(-dt * 4)); q.w += (w - q.w) * (1 - Math.exp(-dt * 7));
      q.x += q.vx * dt; q.y = Math.max(ASSIETTE, q.y + q.vy * dt); q.z += q.vz * dt; q.psi += q.w * dt;
    };
    const degage = (x, z, liste) => { let m = 99; for (const p of liste) m = Math.min(m, Math.hypot(p[0] - x, p[1] - z) - RP); return m; };
    /* La règle qui remplace le réseau : prévoir 2,2 s de vol pour chaque action, garder celle qui rapproche le plus
       de la piste sans frôler un pilier. */
    const decider = () => {
      const pres = piliers.filter((p) => Math.hypot(p[0] - s.x, p[1] - s.z) < 18), d0 = distance(s); let best = -1e9, choix = 0;
      for (let a = 0; a < 9; a++) {
        const q = { ...s }; let clair = 99, d1 = 1e9, moyen = 0; for (let k = 0; k < 22; k++) { avance(q, k < 5 ? a : 0, .1); clair = Math.min(clair, degage(q.x, q.z, pres)); const e = distance(q); d1 = Math.min(d1, e); moyen += e / 22; }
        const but = Math.atan2(PISTE[1] - s.z, PISTE[0] - s.x), th = Math.abs(Math.atan2(Math.sin(but - q.psi), Math.cos(but - q.psi)));
        let n = d0 - d1 + .6 * (d0 - moyen) - (d0 < 12 ? .3 * Math.abs(q.y - 1.8) + 8 * Math.max(0, 1.5 - q.y) : .9 * Math.abs(q.y - HAUTEUR) * (s.y < 1.8 ? 12 : 1)) - (d0 < 12 ? .4 : 1.2) * th; if (clair < 1.9) n -= (1.9 - clair) * 5; if (clair < .8) n -= 60; if (a === s.action) n += .15;
        if (n > best) { best = n; choix = a; }
      }
      return choix;
    };
    s.depart = () => { Object.assign(s, { x: 0, y: ASSIETTE + .03, z: 0, vx: 0, vy: 0, vz: 0, ix: 0, iz: 0, psi: [0, -.42, .7][s.essai % 3], w: 0, action: 2, etat: 'vol', t: 0, pas: 0, horloge: .5 }); s.essai++; s.dist = distance(s); };
    s.obstacle = () => degage(s.x, s.z, piliers);
    s.avancer = (dt) => {
      s.t += dt;
      if (s.etat === 'vol') {
        s.horloge += dt; if (s.horloge >= .5) { s.horloge -= .5; s.pas++; s.action = decider(); s.decision = true; }
        avance(s, s.action, dt); s.dist = distance(s); if (s.dist < 5) { s.etat = 'pose'; s.t = 0; }
      } else if (s.etat === 'pose') {
        /* L'épisode est fini à moins de 5 m. La descente sur la piste est jouée pour que l'œil comprenne. */
        const dx = PISTE[0] - s.x, dz = PISTE[1] - s.z, r = Math.hypot(dx, dz), k = 1 - Math.exp(-dt * 6), f = (e, v) => Math.max(-.3, Math.min(.3, (1.7 * e - 2.3 * v) / G));
        s.ix += (f(dx, s.vx) - s.ix) * k; s.iz += (f(dz, s.vz) - s.iz) * k; s.vx += G * s.ix * dt; s.vz += G * s.iz * dt; s.x += s.vx * dt; s.z += s.vz * dt; s.w *= Math.exp(-dt * 5); s.psi += s.w * dt;
        const but = r < .5 ? -Math.min(.9, .25 + (s.y - ASSIETTE) * 1.2) : 0; s.vy += (but - s.vy) * (1 - Math.exp(-dt * 4)); s.y = Math.max(ASSIETTE + .05, s.y + s.vy * dt); s.dist = distance(s);
        if (s.y <= ASSIETTE + .052) { s.etat = 'arret'; s.t = 0; s.vx = s.vy = s.vz = 0; }
      } else { const k = Math.exp(-dt * 6); s.ix *= k; s.iz *= k; s.dist = distance(s); }
    };
    s.depart(); return s;
  }

  /* LiDAR : 20 nappes, portée 20 m. Retourne le nuage et ses 20 distances les plus courtes. */
  const NAPPES = 20, AZ = 120, PORTEE = 20;
  function lidar(s, piliers, nuage) {
    const pres = piliers.filter((p) => Math.hypot(p[0] - s.x, p[1] - s.z) < PORTEE + RP), oy = s.y + .12, touches = []; let n = 0;
    for (let i = 0; i < AZ; i++) {
      const an = s.psi + (i + .5) / AZ * 2 * PI, c = Math.cos(an), d = Math.sin(an); let r = 1e9;
      for (const p of pres) { const x = p[0] - s.x, z = p[1] - s.z, t = x * c + z * d, e2 = x * x + z * z - t * t; if (t > 0 && e2 < RP * RP) r = Math.min(r, t - Math.sqrt(RP * RP - e2)); }
      for (let j = 0; j < NAPPES; j++) {
        const el = (-11 + 26 * j / (NAPPES - 1)) * RAD, ce = Math.cos(el), se = Math.sin(el); let l = r / ce, sol = false; if (se < 0 && oy / -se < l) { l = oy / -se; sol = true; }
        if (l > PORTEE || oy + l * se > HP) continue; const k = n * 3; if (!sol) l -= .04; nuage[k] = s.x + c * ce * l; nuage[k + 1] = Math.max(.015, oy + l * se); nuage[k + 2] = s.z + d * ce * l; touches.push([l, n]); n++;
      }
    }
    touches.sort((a, b) => a[0] - b[0]); return { n, vingt: touches.slice(0, 20) };
  }
  /* Modèle du drone d'AirSim, relevé sur les captures : coque à quatre anneaux, fuselage bombé, hélices avant rouges,
     hélices arrière blanches, pattes fines. Nez vers +x, envergure 1,05 m. */
  const RC = [.25, .275], RE = .247, RI = .214;
  function normalesDouces(T, g, angle) {
    g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, n = p.count, cle = new Map(), f = [], A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), lim = Math.cos(angle * RAD), out = new Float32Array(n * 3);
    for (let i = 0; i < n; i += 3) { A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1).sub(A); C.fromBufferAttribute(p, i + 2).sub(A); const q = B.cross(C).clone(), aire = q.length() || 1e-12; f.push([q.x, q.y, q.z, q.x / aire, q.y / aire, q.z / aire]); for (let k = 0; k < 3; k++) { const c = Math.round(p.getX(i + k) * 2e4) + ',' + Math.round(p.getY(i + k) * 2e4) + ',' + Math.round(p.getZ(i + k) * 2e4); (cle.get(c) || cle.set(c, []).get(c)).push(i + k); } }
    cle.forEach((l) => l.forEach((i) => { const u = f[(i / 3) | 0]; let x = 0, y = 0, z = 0; l.forEach((j) => { const v = f[(j / 3) | 0]; if (u[3] * v[3] + u[4] * v[4] + u[5] * v[5] > lim) { x += v[0]; y += v[1]; z += v[2]; } }); const m = Math.hypot(x, y, z) || 1; out[i * 3] = x / m; out[i * 3 + 1] = y / m; out[i * 3 + 2] = z / m; }));
    g.setAttribute('normal', new T.BufferAttribute(out, 3)); return g;
  }
  /* Contour de la coque : union adoucie des quatre anneaux, du nez et de la traverse arrière, suivie en « marching squares ». */
  function contours(champ, x0, x1, y0, y1, pas) {
    const nx = Math.round((x1 - x0) / pas), ny = Math.round((y1 - y0) / pas), v = [], seg = new Map(); for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) v.push(champ(x0 + i * pas, y0 + j * pas));
    const V = (i, j) => v[j * (nx + 1) + i], pts = {}, arete = (i, j, h) => { const k = (h ? 'h' : 'v') + i + '_' + j; if (!pts[k]) { const a = V(i, j), b = h ? V(i + 1, j) : V(i, j + 1), t = a / (a - b); pts[k] = [x0 + (i + (h ? t : 0)) * pas, y0 + (j + (h ? 0 : t)) * pas]; } return k; };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const c = (V(i, j) < 0 ? 1 : 0) | (V(i + 1, j) < 0 ? 2 : 0) | (V(i + 1, j + 1) < 0 ? 4 : 0) | (V(i, j + 1) < 0 ? 8 : 0); if (!c || c === 15) continue;
      const b = () => arete(i, j, true), h = () => arete(i, j + 1, true), g = () => arete(i, j, false), d = () => arete(i + 1, j, false);
      const t = { 1: [[g, b]], 2: [[b, d]], 3: [[g, d]], 4: [[d, h]], 5: [[g, h], [d, b]], 6: [[b, h]], 7: [[g, h]], 8: [[h, g]], 9: [[h, b]], 10: [[b, g], [h, d]], 11: [[h, d]], 12: [[d, g]], 13: [[d, b]], 14: [[b, g]] }[c]; t.forEach(([p, q]) => seg.set(p(), q()));
    }
    const r = []; while (seg.size) { const d = seg.keys().next().value, l = []; let k = d; while (seg.has(k)) { l.push(pts[k]); const s = seg.get(k); seg.delete(k); k = s; } r.push(l); } return r;
  }
  const lisse = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };
  function creerDrone(a) {
    const T = a.T, d = new T.Group(), corps = new T.Group(); d.add(corps);
    const coque = a.mat.peint(0x2c2f33, { roughness: .42, clearcoat: .5, clearcoatRoughness: .28, envMapIntensity: 1.5 }), noir = a.mat.plastique(0x17191b, { roughness: .5 }), gris = a.mat.plastique(0x8b8f90, { roughness: .45, metalness: .25 }), acier = a.mat.metal(0xaeb3b5), gomme = a.mat.caoutchouc();
    /* Camouflage en pavés orange et rouge, posé par endroits sur la bande extérieure, comme sur le modèle d'origine. */
    coque.userData.cle = 'coque'; coque.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;\nfloat alea(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}\nfloat tache(vec3 p,vec2 c,float r){return smoothstep(r,r*.25,distance(p.xz,c));}')
        .replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 q = floor(vObj*62.)/62.; vec3 g = floor(vObj*24.)/24.; float m = max(max(tache(vObj,vec2(.04,.46),.17),tache(vObj,vec2(.05,-.47),.17)),max(tache(vObj,vec2(-.36,.44),.15),tache(vObj,vec2(-.35,-.45),.16))); m = max(m, max(tache(vObj,vec2(.40,.42),.13),tache(vObj,vec2(.41,-.41),.12)));
          float n = alea(g)*.62 + alea(q)*.38; if (n > 1.04 - m*.62) diffuseColor.rgb = mix(vec3(.62,.045,.018), vec3(.9,.16,.02), step(.55,alea(q+3.1))); }`);
    };
    const champ = (x, y) => { let f = 9; [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([i, j]) => { f = lisse(f, Math.hypot(x - i * RC[0], y - j * RC[1]) - RE, .075); });
      const boite = (cx, l, h) => { const u = Math.abs(x - cx) - l, w = Math.abs(y) - h; return Math.hypot(Math.max(u, 0), Math.max(w, 0)) + Math.min(Math.max(u, w), 0); }; return lisse(lisse(f, boite(.02, .33, .055), .05), boite(-.335, .075, .16), .09); };
    const cs = contours(champ, -.6, .6, -.62, .62, .008), aire = (l) => l.reduce((s, p, i) => { const q = l[(i + 1) % l.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0); cs.sort((p, q) => Math.abs(aire(q)) - Math.abs(aire(p)));
    const forme = new T.Shape(cs[0].map((p) => new T.Vector2(p[0], p[1]))); cs.slice(1).forEach((l) => { if (Math.abs(aire(l)) > .0006) forme.holes.push(new T.Path(l.map((p) => new T.Vector2(p[0], p[1])))); });
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([i, j]) => { const h = new T.Path(); h.absarc(i * RC[0], j * RC[1], RI + .008, 0, 2 * PI, true); forme.holes.push(h); });
    let g = new T.ExtrudeGeometry(forme, { depth: .06, bevelEnabled: true, bevelThickness: .013, bevelSize: .008, bevelOffset: -.008, bevelSegments: 3, curveSegments: 72 }); g.rotateX(PI / 2); g.translate(0, .03, 0); g = normalesDouces(T, g, 38); corps.add(new T.Mesh(g, coque));
    /* Fuselage : sections superelliptiques le long de l'axe. */
    const nu = 44, nv = 36, pos = [], idx = []; for (let i = 0; i <= nu; i++) { const u = i / nu, x = .345 - .70 * u, l = .098 * Math.pow(Math.sin(PI * Math.min(1, .16 + u * .86)), .62) * (1 - .25 * u), h = .012 + .088 * Math.pow(Math.max(0, Math.sin(PI * Math.min(1, .06 + u * .93))), 1.15); for (let j = 0; j <= nv; j++) { const t = j / nv * 2 * PI, c = Math.cos(t), s = Math.sin(t), e = .82; pos.push(x, .034 + (s > 0 ? h : .066) * Math.sign(s) * Math.pow(Math.abs(s), e), l * Math.sign(c) * Math.pow(Math.abs(c), e)); } }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const p = i * (nv + 1) + j, q = p + nv + 1; idx.push(p, p + 1, q, p + 1, q + 1, q); }
    [0, nu].forEach((i) => { const b = i * (nv + 1), c = pos.length / 3; pos.push(pos[b * 3], .03, 0); for (let j = 0; j < nv; j++) i ? idx.push(b + j, b + j + 1, c) : idx.push(b + j + 1, b + j, c); });
    const gf = new T.BufferGeometry(); gf.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); gf.setIndex(idx); gf.computeVertexNormals(); corps.add(new T.Mesh(gf, a.mat.peint(0x282b2f, { roughness: .36, clearcoat: .6, clearcoatRoughness: .22, envMapIntensity: 1.5, side: T.DoubleSide })));
    /* Caméra avant, avec sa lentille bleu violet. */
    const nez = a.boite(.05, .05, .07, noir, .012); nez.position.set(.343, .03, 0); corps.add(nez); const optique = a.cyl(.017, .012, a.mat.peint(0x3b36b8, { roughness: .12, clearcoat: 1 }), 'x', 28); optique.position.set(.37, .032, 0); corps.add(optique); const bague = a.cyl(.021, .008, acier, 'x', 28); bague.position.set(.367, .032, 0); corps.add(bague);
    /* LiDAR posé sur le dos : embase, tête vitrée, capot. */
    const lx = -.03, ly = .128; const em = a.cyl(.043, .014, gris, 'y', 36); em.position.set(lx, ly, 0); const tete = a.cyl(.038, .034, a.mat.peint(0x0c0f12, { roughness: .1, clearcoat: 1 }), 'y', 36); tete.position.set(lx, ly + .024, 0); const capot = a.cyl(.041, .012, gris, 'y', 36); capot.position.set(lx, ly + .046, 0); corps.add(em, tete, capot);
    /* Bras, moteurs, pattes et hélices. */
    const helices = [], pale = new T.Shape(); pale.moveTo(.012, -.006); pale.bezierCurveTo(.05, -.03, .13, -.03, .196, -.012); pale.quadraticCurveTo(.2, 0, .194, .01); pale.bezierCurveTo(.12, .02, .06, .012, .012, .007);
    const gp = new T.ExtrudeGeometry(pale, { depth: .0025, bevelEnabled: false, curveSegments: 10 }); gp.rotateX(-PI / 2); const pp = gp.attributes.position; for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), z = pp.getZ(i), an = .5 * (1 - x / .24); pp.setY(i, pp.getY(i) + z * Math.tan(an)); } gp.computeVertexNormals();
    [[1, 1], [1, -1], [-1, -1], [-1, 1]].forEach(([i, j], k) => {
      const mx = i * RC[0], mz = j * RC[1], avant = i > 0, bras = a.cable([[i * .1, -.012, j * .07], [i * .17, -.018, j * .17], [mx, -.02, mz]], 0, .0085, gris); corps.add(bras);
      const pod = a.cyl(.022, .03, noir, 'y', 24), mot = a.cyl(.0165, .034, acier, 'y', 24); pod.position.set(mx, -.02, mz); mot.position.set(mx, .006, mz); const roue = a.cyl(.03, .006, a.mat.plastique(0xd9dcdb), 'y', 30); roue.position.set(mx, .026, mz); corps.add(pod, mot, roue);
      [[.075, .012], [-.012, .075]].forEach(([u, v]) => { const px = i * u, pz = j * v, pat = a.cable([[mx, -.03, mz], [mx + px * .7, -.045, mz + pz * .7], [mx + px * 1.05, -.1, mz + pz * 1.05], [mx + px * .92, -.165, mz + pz * .92], [mx + px * .7, -.205, mz + pz * .7]], 0, .0062, noir), pied = a.sphere(.0105, gomme, 12); pied.position.set(mx + px * .7, -.205, mz + pz * .7); corps.add(pat, pied); });
      const h = new T.Group(), couleur = avant ? 0xe8371c : 0xf4f5f3, mp = a.mat.plastique(couleur, { roughness: .4, side: T.DoubleSide, transparent: true, opacity: .8 }); for (let b = 0; b < 3; b++) { const m = new T.Mesh(gp, mp); m.rotation.y = b * 2 * PI / 3; m.castShadow = true; h.add(m); }
      const moyeu = a.cyl(.013, .016, a.mat.plastique(0xe9ebe9), 'y', 20); h.add(moyeu); const flou = new T.Mesh(new T.RingGeometry(.03, .198, 48), new T.MeshBasicMaterial({ color: couleur, transparent: true, opacity: .07, side: T.DoubleSide, depthWrite: false })); flou.rotation.x = -PI / 2; flou.position.y = .002; flou.userData.sansOmbre = true; h.add(flou);
      h.position.set(mx, .037, mz); h.rotation.y = k * .7; corps.add(h); helices.push({ h, flou, mp, sens: (i * j > 0 ? 1 : -1) });
    });
    d.traverse((m) => { if (m.isMesh) { m.castShadow = !m.userData.sansOmbre; m.receiveShadow = !m.userData.sansOmbre; m.userData.ombre = false; } });
    const hautX = new T.Vector3(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), Y = new T.Vector3(0, 1, 0);
    return {
      groupe: d, corps, helices, regime: 1, sommet: new T.Vector3(lx, ly + .025, 0),
      /* Pose : lacet puis inclinaison vers (ix, iz), exprimée dans le monde. */
      poser(x, y, z, psi, ix, iz) { d.position.set(x, y, z); hautX.set(ix, 1, iz).normalize(); q2.setFromUnitVectors(Y, hautX); q1.setFromAxisAngle(Y, -psi); d.quaternion.copy(q2).multiply(q1); },
      tourner(dt, regime) { this.regime += (regime - this.regime) * (1 - Math.exp(-dt * 2.5)); const r = this.regime; helices.forEach((q) => { q.h.rotation.y += q.sens * r * 55 * dt; q.flou.material.opacity = .075 * Math.min(1, r); q.mp.opacity = 1 - .35 * Math.min(1, r); }); }
    };
  }

  /* Ombres des piliers, calculées et non rendues : chaque point cherche si la droite qui le relie au soleil coupe un cylindre.
     Une grille de 10 m limite la recherche aux piliers voisins. L'ombre du drone, elle, passe par une carte d'ombre serrée et nette. */
  function ombresPiliers(a, piliers, soleil) {
    const T = a.T, C = 10, X0 = -90, Z0 = -60, NX = 46, NZ = 44, K = 4, s = new T.Vector2(soleil.x, soleil.z).normalize(), pente = soleil.y / Math.hypot(soleil.x, soleil.z), L = HP / pente, D = new Float32Array(NX * K * NZ * 4).fill(1e5), nb = new Uint8Array(NX * NZ);
    piliers.forEach((p) => { const vus = new Set(); for (let l = 0; l <= L + 1; l += .5) { const x = p[0] - s.x * l, z = p[1] - s.y * l, m = RP + 2; for (let i = Math.floor((x - m - X0) / C); i <= Math.floor((x + m - X0) / C); i++) for (let j = Math.floor((z - m - Z0) / C); j <= Math.floor((z + m - Z0) / C); j++) if (i >= 0 && j >= 0 && i < NX && j < NZ) vus.add(j * NX + i); } vus.forEach((c) => { const n = nb[c]++; if (n >= K * 2) return; const i = c % NX, j = (c / NX) | 0, o = (j * NX * K + i * K + (n >> 1)) * 4 + (n & 1) * 2; D[o] = p[0]; D[o + 1] = p[1]; }); });
    const t = new T.DataTexture(D, NX * K, NZ, T.RGBAFormat, T.FloatType); t.needsUpdate = true; const u = { uGrille: { value: t }, uSol: { value: new T.Vector3(s.x, s.y, pente) } };
    const glsl = `
      uniform sampler2D uGrille; uniform vec3 uSol; varying vec3 vMonde;
      float unPilier(vec3 p, vec2 c, inout float ao) {
        vec2 d = c - p.xz; float r = length(d); ao = min(ao, 1. - .5*exp(-max(0., r - ${RP.toFixed(2)})/.55 - p.y/.6)); float t = dot(d, uSol.xy); if (t < .02) return 1.;
        float e = abs(d.x*uSol.y - d.y*uSol.x), w = .025 + t*.014, h = p.y + (t - sqrt(max(0., ${(RP * RP).toFixed(3)} - e*e)))*uSol.z;
        return 1. - (1. - smoothstep(${RP.toFixed(2)} - w, ${RP.toFixed(2)} + w, e))*(1. - smoothstep(${HP.toFixed(1)} - w*2., ${HP.toFixed(1)} + w*2., h));
      }
      float ombrePiliers(vec3 p, out float ao) {
        ao = 1.; ivec2 c = ivec2(floor((p.xz - vec2(${X0.toFixed(1)}, ${Z0.toFixed(1)}))/${C.toFixed(1)})); if (c.x < 0 || c.y < 0 || c.x >= ${NX} || c.y >= ${NZ}) return 1.; float o = 1.;
        for (int k = 0; k < ${K}; k++) { vec4 q = texelFetch(uGrille, ivec2(c.x*${K} + k, c.y), 0); if (q.x > 9e4) break; o *= unPilier(p, q.xy, ao); if (q.z < 9e4) o *= unPilier(p, q.zw, ao); } return o;
      }`;
    const eclairage = T.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= ombreP;');
    return (m) => {
      const avant = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => {
        avant.call(m, sh, r); Object.assign(sh.uniforms, u);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMonde;').replace('#include <project_vertex>', `#include <project_vertex>
          { vec4 w = vec4(transformed, 1.);
          #ifdef USE_INSTANCING
            w = instanceMatrix*w;
          #endif
          vMonde = (modelMatrix*w).xyz; }`);
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + glsl).replace('#include <map_fragment>', '#include <map_fragment>\nfloat aoP; float ombreP = ombrePiliers(vMonde, aoP); diffuseColor.rgb *= aoP;').replace('#include <lights_fragment_begin>', eclairage);
      }; m.customProgramCacheKey = () => 'ombre-' + (m.userData.cle || 'simple'); return m;
    };
  }

  /* Trace du vol : un ruban toujours tourné vers la caméra, comme le trait violet d'AirSim. */
  function ruban(a, max, couleur, fond) {
    const T = a.T, g = new T.BufferGeometry(), P = new Float32Array(max * 6), D = new Float32Array(max * 6), S = new Float32Array(max * 2), I = []; for (let i = 0; i < max; i++) { S[i * 2] = -1; S[i * 2 + 1] = 1; if (i < max - 1) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    g.setAttribute('position', new T.BufferAttribute(P, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('sens', new T.BufferAttribute(D, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('cote', new T.BufferAttribute(S, 1)); g.setIndex(I); g.setDrawRange(0, 0);
    const u = { l: { value: .07 }, px: { value: .003 }, c: { value: new T.Color().setHex(couleur, T.LinearSRGBColorSpace) }, f: { value: new T.Color().setHex(fond, T.LinearSRGBColorSpace) }, b: { value: new T.Vector2(20, 200) } };
    const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, side: T.DoubleSide, toneMapped: false, vertexShader: 'attribute vec3 sens; attribute float cote; uniform float l, px; varying float z; void main(){ vec4 p = modelViewMatrix*vec4(position,1.); vec3 t = normalize((modelViewMatrix*vec4(sens,0.)).xyz); vec3 n = normalize(cross(t, normalize(p.xyz))); z = -p.z; p.xyz += n*cote*.5*clamp(l, -p.z*px, -p.z*px*3.2); gl_Position = projectionMatrix*p; }', fragmentShader: 'uniform vec3 c, f; uniform vec2 b; varying float z; void main(){ gl_FragColor = vec4(mix(c, f, smoothstep(b.x, b.y, z)*.8), 1.); }' })); m.frustumCulled = false; m.userData.ombre = false; a.scene.add(m);
    let n = 0, d = [0, 0, 0]; const mettre = (i, x, y, z) => { for (let k = 0; k < 2; k++) { P[i * 6 + k * 3] = x; P[i * 6 + k * 3 + 1] = y; P[i * 6 + k * 3 + 2] = z; } };
    const sens = (i) => { const p = Math.max(0, i - 1), q = Math.min(n - 1, i + 1), v = [P[q * 6] - P[p * 6], P[q * 6 + 1] - P[p * 6 + 1], P[q * 6 + 2] - P[p * 6 + 2]]; if (Math.hypot(...v) < 1e-5) v[0] = 1e-3; for (let k = 0; k < 2; k++) for (let c = 0; c < 3; c++) D[i * 6 + k * 3 + c] = v[c]; };
    return { mesh: m, u, vider() { n = 0; g.setDrawRange(0, 0); }, suivre(x, y, z) { if (n === 0) { mettre(0, x, y, z); n = 1; d = [x, y, z]; } if (n < max && Math.hypot(x - d[0], y - d[1], z - d[2]) > .22) { d = [x, y, z]; n++; } else if (n === 1) n = 2; mettre(n - 1, x, y, z); if (n > 2) sens(n - 2); sens(n - 1); if (n > 2) sens(n - 3 < 0 ? 0 : n - 3); g.attributes.position.needsUpdate = g.attributes.sens.needsUpdate = true; g.setDrawRange(0, Math.max(0, n - 1) * 6); } };
  }

  const FOND1 = 0xcbd6d9;
  /* Une couleur de brume qui, après le rendu de tons « neutre » de three.js, retombe exactement sur la couleur du plateau. */
  const brume = (T, hex) => { const c = new T.Color(hex); c.r += .04; c.g += .04; c.b += .04; return c; };
  Atelier.definir('drone-principale', function (a) {
    const T = a.T, scene = a.scene, piliers = foret(a.hasard(7)), soleilDir = new T.Vector3(-.74, .63, -.54).normalize(), ombrer = ombresPiliers(a, piliers, soleilDir);
    a.camera.near = 1; a.camera.far = 900; scene.fog = new T.Fog(brume(T, FOND1), 14, 175); scene.environmentIntensity = .55;
    const pose = (m, recoit) => { m.receiveShadow = recoit !== false; m.userData.ombre = false; scene.add(m); return m; };

    /* Sol : la grille d'un mètre d'Unreal, à peine visible, donne la vitesse. */
    const gr = a.texture(512, 512, (x, l) => { x.fillStyle = '#c3c7cb'; x.fillRect(0, 0, l, l); for (let i = 0; i < 10; i++) { const p = i * l / 10; x.fillStyle = i ? 'rgba(70,82,96,.10)' : 'rgba(70,82,96,.26)'; x.fillRect(p, 0, 1.6, l); x.fillRect(0, p, l, 1.6); } }); gr.wrapS = gr.wrapT = T.RepeatWrapping; gr.repeat.set(90, 90); gr.anisotropy = 16;
    const sol = new T.Mesh(new T.PlaneGeometry(900, 900), ombrer(a.mat.mat(0xb2b1aa, { map: gr, roughness: .95, envMapIntensity: .2 }))); sol.rotation.x = -PI / 2; sol.position.set(100, 0, 60); pose(sol);

    /* Piliers : anneaux d'un mètre et damier de 10 cm, comme la matière d'origine. */
    const bande = a.texture(256, 320, (x, l, h) => { for (let b = 0; b < 2; b++) { x.fillStyle = b ? '#5f646d' : '#7d828b'; x.fillRect(0, b * h / 2, l, h / 2); } const n = 16, c = l / n; for (let j = 0; j < h / c; j++) for (let i = 0; i < n; i++) { x.fillStyle = (i + j) % 2 ? 'rgba(255,255,255,.055)' : 'rgba(0,0,0,.05)'; x.fillRect(i * c, j * c, c, c); } }); bande.wrapS = bande.wrapT = T.RepeatWrapping; bande.repeat.set(5, HP / 2); bande.anisotropy = 16;
    const dessus = a.texture(128, 128, (x, l) => { for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { x.fillStyle = (i + j) % 2 ? '#7a7f88' : '#8f949c'; x.fillRect(i * l / 3, j * l / 3, l / 3 + 1, l / 3 + 1); } });
    const gc = new T.CylinderGeometry(RP, RP, HP, 48, 1); gc.translate(0, HP / 2, 0); const mc = ombrer(a.mat.mat(0xffffff, { map: bande, roughness: .85 })), md = ombrer(a.mat.mat(0xffffff, { map: dessus })), foretM = new T.InstancedMesh(gc, [mc, md, md], NB), M = new T.Matrix4(), R = a.hasard(3);
    piliers.forEach((p, i) => { M.makeRotationY(R() * 6.28); M.setPosition(p[0], 0, p[1]); foretM.setMatrixAt(i, M); }); foretM.frustumCulled = false; pose(foretM);
    /* Le mur qui ferme le terrain au nord. */
    const mur = new T.Mesh(new T.BoxGeometry(460, 15, 1.5), ombrer(a.mat.mat(0x5b616b))); mur.position.set(150, 7.5, MUR - .75); pose(mur);

    /* Départ en rouge, piste en deux pastilles, cercle jaune des 5 m : les repères de la figure 3. */
    const disque = (r, h, m, x, z) => { const d = a.cyl(r, h, ombrer(m), 'y', 56); d.position.set(x, h / 2, z); pose(d); return d; };
    disque(.62, .03, a.mat.mat(0xc3121f, { envMapIntensity: .3 }), 0, 0);
    const drapeau = a.texture(256, 256, (x, l) => { x.fillStyle = '#f39a2b'; x.fillRect(0, 0, l * .34, l); x.fillStyle = '#f7f7f4'; x.fillRect(l * .34, 0, l * .33, l); x.fillStyle = '#24a96b'; x.fillRect(l * .67, 0, l, l); }), rond = a.texture(256, 256, (x, l) => { const c = (r, k) => { x.fillStyle = k; x.beginPath(); x.arc(l / 2, l / 2, r * l / 2, 0, 7); x.fill(); }; x.fillStyle = '#2f7fd0'; x.fillRect(0, 0, l, l); c(.72, '#f4d431'); c(.34, '#1f9a5a'); });
    [[drapeau, -.56], [rond, .56]].forEach(([t, dx]) => { const b = disque(.54, .05, a.mat.mat(0xa3a5a4, { envMapIntensity: .3 }), PISTE[0] + dx, PISTE[1]), m = new T.Mesh(new T.CircleGeometry(.5, 48), ombrer(a.mat.mat(0x9a9a9a, { map: t, envMapIntensity: .3 }))); m.rotation.x = -PI / 2; m.position.set(b.position.x, .052, PISTE[1]); pose(m); });
    const anneau = new T.Mesh(new T.RingGeometry(4.8, 5, 96), ombrer(a.mat.mat(0xd59a00, { envMapIntensity: .25, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))); anneau.rotation.x = -PI / 2; anneau.position.set(PISTE[0], .012, PISTE[1]); pose(anneau);

    const drone = creerDrone(a), faits = new Set(); drone.groupe.traverse((m) => { if (m.isMesh && m.material.isMeshStandardMaterial && !faits.has(m.material)) { faits.add(m.material); ombrer(m.material); } }); scene.add(drone.groupe);
    const soleil = a.soleil({ pos: [0, 10, 0], cible: [0, 0, 0], etendue: 1.1, force: 2.7, carte: 1024 }); soleil.shadow.camera.near = 1; soleil.shadow.camera.far = 60; soleil.shadow.normalBias = .004; soleil.shadow.bias = -.0006;

    const trait = ruban(a, 900, MAGENTA, FOND1), vol = Vol(piliers);
    const bornes = { value: new T.Vector2(2, 5) };
    /* LiDAR : le nuage de points et les 20 distances les plus courtes. */
    const nuage = new Float32Array(NAPPES * AZ * 3), gn = new T.BufferGeometry(); gn.setAttribute('position', new T.BufferAttribute(nuage, 3).setUsage(T.DynamicDrawUsage)); const points = new T.Points(gn, new T.PointsMaterial({ color: VERT, size: .06, sizeAttenuation: true, toneMapped: false })); points.material.onBeforeCompile = (sh) => { sh.uniforms.bornes = bornes; sh.vertexShader = 'uniform vec2 bornes;\n' + sh.vertexShader.replace('#include <logdepthbuf_vertex>', 'gl_PointSize = clamp(gl_PointSize, bornes.x, bornes.y);\n#include <logdepthbuf_vertex>'); }; points.frustumCulled = false; scene.add(points);
    const lignes = new Float32Array(20 * 6), gl = new T.BufferGeometry(); gl.setAttribute('position', new T.BufferAttribute(lignes, 3).setUsage(T.DynamicDrawUsage)); const rayons = new T.LineSegments(gl, new T.LineBasicMaterial({ color: 0x0c9a2f, transparent: true, opacity: .62, toneMapped: false })); rayons.frustumCulled = false; scene.add(rayons);
    const portee = new T.Mesh(new T.RingGeometry(19.85, 20, 128), new T.MeshBasicMaterial({ color: 0x0c9a2f, transparent: true, opacity: 0, depthWrite: false })); portee.rotation.x = -PI / 2; portee.position.y = .03; scene.add(portee);

    const eDrone = a.etiquette('Monter', new T.Vector3(), { dx: 74, dy: -64, classe: 'etiq--action', detail: 'drone agrandi' }), agrandi = eDrone.e.querySelector('small'), ePiste = a.etiquette("Piste d’atterrissage", [PISTE[0], .1, PISTE[1]], { dx: 0, dy: -52 }), eDepart = a.etiquette('Départ', [0, .1, 0], { dx: 0, dy: 34 }), eDist = a.etiquette('0', new T.Vector3(), { dx: 0, dy: 30, trait: false, classe: 'etiq--cote' });
    eDepart.visible = false;

    /* Caméra. Suivre : derrière le drone, au niveau des piliers. Plan : la vue de la figure 3. */
    const o = a.orbite({ cible: [0, 1.5, 0], az: -118, el: 12, dist: 3.9, fov: 42, elMin: 10, elMax: 88 }); let plan = 0, versPlan = 0, cap = .3, groupe = false, ecart = -20, elSuivre = 12, elPlan = 86, azPlan = 0;
    const deg = (r) => r / RAD, cibleS = new T.Vector3(), cibleP = new T.Vector3(), melange = new T.Vector3(), tete = new T.Vector3();
    const cadrer = () => {
      const e = a.doux(plan), large = !(a.L && a.L / a.H < 1.1); azPlan = large ? 0 : -90;
      const df = Math.tan(o.fov * RAD / 2), rap = a.L ? a.L / a.H : 2, dPlan = large ? Math.max(66 / 2 / df, 150 / 2 / df / rap) : Math.max(140 / 2 / df, 66 / 2 / df / rap);
      cibleS.set(vol.x, vol.y + .44, vol.z); cibleP.set(56, 0, 23); melange.copy(cibleS).lerp(cibleP, e); o.cible.copy(melange);
      o.dist = Math.exp(Math.log(a.etroit ? 4.2 : 3) * (1 - e) + Math.log(dPlan) * e);
      scene.fog.near = 14 + e * dPlan * 1.05; scene.fog.far = 175 + e * dPlan * 3.4; trait.u.b.value.set(scene.fog.near, scene.fog.far); trait.u.px.value = 2 * df / (a.H || 500) * (2 + e * 1.6);
      const k = 1 + e * 5.5; drone.groupe.scale.setScalar(k); const ec = 1.1 * k, sc = soleil.shadow.camera; if (Math.abs(sc.right - ec) > .001) { sc.left = sc.bottom = -ec; sc.right = sc.top = ec; sc.updateProjectionMatrix(); }
      portee.material.opacity = e * .75; portee.position.set(vol.x, .03, vol.z); bornes.value.set(1.9, 4.6).multiplyScalar(a.dpr); eDepart.visible = plan > .8; eDist.visible = plan < .3 && groupe && vol.etat === 'vol' && vol.y > .8; ePiste.visible = plan > .5 || vol.dist > 7; points.visible = rayons.visible = vol.etat === 'vol' && vol.y > .8;
      if (a.L) a.camera.setViewOffset(a.L, a.H, 0, (a.etroit ? .01 : .07) * (1 - e) * a.H, a.L, a.H);
      eDrone.o.dx = a.etroit && plan > .5 ? -74 : 74; if (plan > .5 && vol.dist < 16) ePiste.visible = false;
      ecarter();
    };
    /* L'étiquette de l'action reste au-dessus de la coque, et celle de la piste au-dessus d'elle. */
    const coin = new T.Vector3(), ici = new T.Vector3(), la = new T.Vector3();
    const ecarter = () => {
      let dy = -64; ePiste.o.dy = plan > .5 ? -40 : -58; if (!a.L) return; const k = a.etroit ? .7 : 1, g = eDrone.o.dx > 0; a.projeter(eDrone.ancre, ici);
      for (let i = 0; i < 48; i++) { const an = i % 12 * PI / 6; coin.set((i & 16 ? 1 : -1) * RC[0] + (RE + .02) * Math.cos(an), .05, (i >= 24 ? 1 : -1) * RC[1] + (RE + .02) * Math.sin(an)); a.projeter(drone.groupe.localToWorld(coin), la); const d = (la.x - ici.x) * (g ? 1 : -1); if (d > 74 * k - 12 && d < 74 * k + 140) dy = Math.min(dy, (la.y - ici.y - 24) / k); }
      agrandi.hidden = plan < .5; eDrone.o.dy = Math.max(-150, dy);
      if (eDist.visible) { a.projeter(eDist.ancre, la); if (Math.abs(la.x - ici.x - (eDrone.o.dx + (g ? 60 : -60)) * k) < 100 && Math.abs(la.y - ici.y + (30 - eDrone.o.dy) * k) < 30) eDist.visible = false; }
      if (!ePiste.visible) return; a.projeter(ePiste.ancre, la); const x = la.x - ici.x - eDrone.o.dx * k - (g ? 60 : -60), y = la.y + ePiste.o.dy * k - ici.y - eDrone.o.dy * k; if (Math.abs(x) < 135 && Math.abs(y) < 32) ePiste.o.dy += (-32 - y) / k;
    };
    const dD = a.donnee('Distance à la piste', 7), dO = a.donnee('Obstacle le plus proche', 6), dA = a.donnee('Action en cours', 17);
    const vues = a.segment('Vue', [['suivre', 'Suivre'], ['plan', 'Plan']], 'suivre', (v) => { versPlan = v === 'plan' ? 1 : 0; o.az = ((o.az + 180) % 360 + 360) % 360 - 180; });
    let balaye = 0, entree = null, dernier = 0;

    const ecrire = () => {
      dD(a.nombre(vol.dist, 1) + '\u00a0m'); const m = vol.obstacle(); dO(a.nombre(m, 1) + '\u00a0m'); const t = vol.etat === 'vol' ? ACTIONS[vol.action] : 'Piste atteinte'; dA(t); eDrone.texte(t);
    };
    const scanner = () => {
      const r = lidar(vol, piliers, nuage); gn.setDrawRange(0, r.n); gn.attributes.position.needsUpdate = true; let bx = 0, by = 0, bz = 0; const n = r.vingt.length;
      for (let i = 0; i < 20; i++) { const q = r.vingt[i], k = i * 6; for (let c = 0; c < 3; c++) lignes[k + 3 + c] = q ? nuage[q[1] * 3 + c] : lignes[k + c]; if (q) { bx += lignes[k + 3]; by += lignes[k + 4]; bz += lignes[k + 5]; } }
      groupe = n > 0; for (let i = 0; i < n; i++) if (Math.hypot(lignes[i * 6 + 3] - bx / n, lignes[i * 6 + 5] - bz / n) > 2.5) groupe = false; if (n) { eDist.ancre.set(bx / n, by / n, bz / n); eDist.texte(a.nombre(r.vingt[0][0], 1) + '\u00a0m'); }
      if (vol.decision || !entree) { vol.decision = false; const d = r.vingt.map((q) => q[0] / PORTEE); while (d.length < 20) d.push(1); const dist = vol.dist || 1; entree = { vecteur: [...d, -vol.z / 50, vol.x / 50, vol.y / 50, -(PISTE[1] - vol.z) / 50, (PISTE[0] - vol.x) / 50, -vol.y / 50, Math.sin(vol.psi), Math.cos(vol.psi)], action: vol.etat === 'vol' ? vol.action : 6 }; document.dispatchEvent(new CustomEvent('drone-etat', { detail: entree })); }
    };
    const avancer = (dt) => {
      vol.avancer(dt); const v = Math.hypot(vol.vx, vol.vz); if (v > 1.2) { const c = Math.atan2(vol.vz, vol.vx), e = Math.atan2(Math.sin(c - cap), Math.cos(c - cap)); const p = e * (1 - Math.exp(-dt * .7)); cap += p; o.az -= deg(p) * (1 - a.doux(versPlan)); }
      drone.tourner(dt, vol.etat === 'arret' ? Math.max(0, 1 - vol.t * .8) : 1); trait.suivre(vol.x, vol.y + .03, vol.z); balaye += dt; if (balaye > .1) { balaye = 0; scanner(); }
      if ((vol.etat === 'arret' && vol.t > 4) || (vol.etat === 'vol' && vol.t > 70)) recommencer();
    };
    const recommencer = () => { vol.depart(); trait.vider(); cap = Math.atan2(PISTE[1], PISTE[0]); o.az = versPlan ? o.az : -90 - deg(cap) + ecart; };
    const poser = () => { drone.poser(vol.x, vol.y, vol.z, vol.psi, vol.ix, vol.iz); tete.copy(drone.sommet); drone.groupe.updateMatrixWorld(); drone.groupe.localToWorld(tete); for (let i = 0; i < 20; i++) { lignes[i * 6] = tete.x; lignes[i * 6 + 1] = tete.y; lignes[i * 6 + 2] = tete.z; } gl.attributes.position.needsUpdate = true; eDrone.ancre.copy(tete); soleil.target.position.set(vol.x, vol.y, vol.z); soleil.position.copy(soleil.target.position).addScaledVector(soleilDir, 12); a.toile.style.opacity = vol.etat === 'arret' ? 1 - a.doux((vol.t - 3.5) / .45) : vol.t < .5 && vol.pas < 2 && vol.essai > 1 ? a.doux(vol.t / .45) : 1; };

    /* La première image montre un vol déjà engagé. */
    recommencer(); for (let i = 0; i < 60 * 10.5; i++) avancer(1 / 60); scanner(); poser(); cadrer(); ecrire();
    return {
      pas(dt) { dernier = performance.now(); avancer(dt); poser(); ecrire(); }, dernier: () => dernier, horsEcran(dt) { avancer(dt); poser(); ecrire(); },
      toujours(dt) {
        if (plan !== versPlan) {
          const avant = a.doux(plan); plan = versPlan > plan ? Math.min(1, plan + dt / 1.5) : Math.max(0, plan - dt / 1.5); const e = a.doux(plan), reste = Math.max(.02, Math.abs(versPlan - avant)), f = Math.min(1, Math.abs(e - avant) / reste), azBut = versPlan ? azPlan : -90 - deg(cap) + ecart, da = ((azBut - o.az + 180) % 360 + 360) % 360 - 180;
          o.az += da * f; o.el += ((versPlan ? elPlan : elSuivre) - o.el) * f; if (plan === versPlan) { o.az = azBut; o.el = versPlan ? elPlan : elSuivre; } a.demander();
        }
        o.elMax = versPlan || plan > 0 ? 88 : 42; cadrer();
      },
      taille() { cadrer(); }, vol, vues
    };
  });
  /* Scène 2 : les neuf actions autour du drone, et la récompense de l'article calculée pour l'état choisi. */
  const COURTS = ['Avancer', 'Droite', 'Monter', 'Reculer', 'Gauche', 'Descendre', 'Immobile', 'Pivot droit', 'Pivot gauche'];
  function recompense(e) {
    const c = Math.cos(e.theta), s = Math.sin(e.theta), dirs = [[c, 0], [s, 0], [0, 1], [-c, 0], [-s, 0], [0, -1]], u = dirs[e.action], n = u ? e.v : 0, vd = u ? n * u[0] : 0, lat = u && !u[1] ? n * Math.sqrt(Math.max(0, 1 - u[0] * u[0])) : 0, vert = u ? n * u[1] : 0;
    const d1 = Math.hypot(e.d - vd * .5, lat * .5, vert * .5), t = [e.d - d1, 2 * Math.max(0, vd), e.theta > PI / 4 ? -10 * e.theta / PI : 0, -.005 * e.t, n < .5 ? -5 : 0, e.collision ? -130 : 0, d1 < 5 ? 130 : 0], somme = t.reduce((p, q) => p + q, 0);
    return { termes: t, somme, bornee: Math.max(-100, Math.min(100, somme)), d1 };
  }
  Atelier.definir('drone-actions', function (a) {
    const T = a.T, plateau = a.hote.closest('.plateau'), etat = { v: 4, theta: 30 * RAD, d: 60, t: 100, collision: false, action: 0 }; let auto = true, tAuto = 0, rang = 0;
    a.scene.environmentIntensity = .7; a.soleil({ pos: [-3.2, 6.5, 2.6], cible: [0, 0, 0], etendue: 2.1, force: 2.5 }); a.sol({ opacite: .34 });
    const H = 1, drone = creerDrone(a), monture = new T.Group(); a.scene.add(monture, drone.groupe);
    const repos = a.mat.mat(0x6f5813), actif = a.mat.plastique(0x141614, { roughness: .45 }), trace = a.mat.mat(0x6b540f), posee = (m) => { m.userData.ombre = false; m.receiveShadow = false; return m; };

    /* Flèches : droites pour les translations, courbes pour les pivots, anneau pour l'immobilité. */
    const plate = (r0, r1) => { const f = new T.Shape(), w = .034, t = .088, k = .15; f.moveTo(r0, -w); f.lineTo(r1 - k, -w); f.lineTo(r1 - k, -t); f.lineTo(r1, 0); f.lineTo(r1 - k, t); f.lineTo(r1 - k, w); f.lineTo(r0, w); f.closePath(); return f; };
    const courbe = (r, d0, d1) => { const f = new T.Shape(), w = .034, t = .088, s = Math.sign(d1 - d0), k = .15 / r * s, p = (q, an) => [q * Math.cos(an), q * Math.sin(an)], n = 18; for (let i = 0; i <= n; i++) { const q = p(r - w, d0 + (d1 - k - d0) * i / n); i ? f.lineTo(...q) : f.moveTo(...q); } f.lineTo(...p(r - t, d1 - k)); f.lineTo(...p(r, d1)); f.lineTo(...p(r + t, d1 - k)); for (let i = n; i >= 0; i--) f.lineTo(...p(r + w, d0 + (d1 - k - d0) * i / n)); f.closePath(); return f; };
    const solide = (f) => { const g = new T.ExtrudeGeometry(f, { depth: .018, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 2, curveSegments: 8 }); g.rotateX(PI / 2); g.translate(0, .009, 0); return g; };
    const fleches = []; const ajouter = (i, g, regler) => { const m = new T.Mesh(g, repos), b = new T.Group(); b.add(m); if (regler) regler(b); b.userData.i = i; monture.add(b); fleches[i] = { b, m, k: 0 }; };
    const droite = solide(plate(.78, 1.2)), haut = solide(plate(0, .4)), bas = solide(plate(0, .5));
    ajouter(0, droite); ajouter(1, droite, (b) => { b.rotation.y = -PI / 2; }); ajouter(3, droite, (b) => { b.rotation.y = PI; }); ajouter(4, droite, (b) => { b.rotation.y = PI / 2; });
    ajouter(2, haut, (b) => { b.position.y = .36; }); ajouter(5, bas, (b) => { b.position.y = -.34; });
    ajouter(7, solide(courbe(.98, 17 * RAD, 70 * RAD))); ajouter(8, solide(courbe(.98, -17 * RAD, -70 * RAD)));
    const tore = new T.TorusGeometry(.7, .012, 12, 96); tore.rotateX(PI / 2); ajouter(6, tore, (b) => { b.position.y = -.005; });

    /* Au sol : la rose des angles, la direction de la piste et celle du nez. */
    const plan = new T.Group(); a.scene.add(plan); const R = 1.3, lig = (g) => { const m = posee(new T.Mesh(g, trace)); m.rotation.x = -PI / 2; m.position.y = .004; plan.add(m); return m; };
    lig(new T.RingGeometry(R - .006, R + .006, 128)); for (let i = 0; i < 24; i++) { const g = new T.PlaneGeometry(i % 3 ? .05 : .1, .009); g.translate(R - (i % 3 ? .025 : .05), 0, 0); g.rotateZ(i * 15 * RAD); lig(g); }
    const vers = new T.PlaneGeometry(R - .2, .014); vers.translate((R - .2) / 2, 0, 0); lig(vers);
    const nezSol = new T.Group(); for (let i = 0; i < 12; i++) { const m = posee(new T.Mesh(new T.PlaneGeometry(.065, .012), trace)); m.rotation.x = -PI / 2; m.position.set(.06 + i * .11, .005, 0); nezSol.add(m); } plan.add(nezSol);
    const secteur = posee(new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ color: 0x141614, transparent: true, opacity: .16, depthWrite: false, side: T.DoubleSide }))); secteur.position.y = .006; plan.add(secteur);
    const socle = a.cyl(.17, .03, a.mat.mat(0xb9b9b2, { envMapIntensity: .4 }), 'y', 56); socle.position.set(R + .02, .015, 0); a.aj(socle); [[.14, 0x2f7fd0], [.095, 0xf4d431], [.045, 0x1f9a5a]].forEach(([r, c], i) => { const m = a.cyl(r, .004, a.mat.mat(new T.Color(c).multiplyScalar(.62), { envMapIntensity: .4 }), 'y', 48); m.position.set(R + .02, .031 + i * .002, 0); a.aj(m); });

    const eAct = a.etiquette(ACTIONS[0], new T.Vector3(), { dx: 0, dy: -40, classe: 'etiq--action' }), eAngle = a.etiquette('30°', new T.Vector3(), { dx: 0, dy: 0, trait: false, classe: 'etiq--cote' }), ePiste = a.etiquette('Piste à 60\u00a0m', [R + .02, .04, 0], { dx: 0, dy: 44 });
    const vue = a.orbite({ cible: [.04, .49, .02], az: 52, el: 33, dist: 5.05, fov: 30, largeur: 3.3, elMin: 8, elMax: 80 }); a.clic(fleches.filter(Boolean).map((f) => f.b), (o) => choisir(o.userData.i, true));

    /* Réglages et tableau des sept termes. */
    /* Dès qu'on touche un réglage, le défilé des actions s'arrête : le tableau ne bouge plus tout seul. */
    const seg = a.segment('Choisissez une action', [0, 3, 4, 1, 2, 5, 6, 8, 7].map((i) => [i, COURTS[i]]), 0, (i) => choisir(i, true));
    const CAS = { vol: { d: 60, t: 100, collision: false }, pres: { d: 6, t: 300, collision: false }, choc: { d: 60, t: 100, collision: true } };
    a.segment('Situation', [['vol', 'En vol'], ['pres', 'Près de la piste'], ['choc', 'Collision']], 'vol', (v) => { auto = false; Object.assign(etat, CAS[v]); calculer(); });
    a.curseur('Angle entre le nez et la piste', { min: 0, max: 180, pas: 1, valeur: 30, unite: '°' }, (v) => { auto = false; etat.theta = v * RAD; calculer(); });
    a.curseur('Vitesse', { min: 0, max: 5, pas: .1, valeur: etat.v, unite: 'm/s' }, (v) => { auto = false; etat.v = v; calculer(); });
    const cases = [...plateau.querySelectorAll('[data-terme]')].map((l) => ({ n: l.querySelector('.n'), b: l.querySelector('.barre i') })), som = plateau.querySelector('[data-somme]'), bor = plateau.querySelector('[data-bornee]'), pasT = plateau.querySelector('[data-pas]'), ECH = 12;
    const signe = (v, c) => { const t = a.nombre(v, c); return v > .5 * Math.pow(10, -c) ? '+' + t : t; };
    function calculer() {
      const r = recompense(etat); cases.forEach((c, i) => { const v = r.termes[i], p = Math.max(-1, Math.min(1, v / ECH)) * 50; c.n.textContent = signe(v, 2); c.b.style.left = (p < 0 ? 50 + p : 50) + '%'; c.b.style.width = Math.abs(p) + '%'; c.b.className = (v < 0 ? 'moins' : '') + (Math.abs(v) > ECH ? ' coupe' : ''); });
      if (pasT) pasT.textContent = etat.t; ePiste.texte('Piste à ' + etat.d + '\u00a0m'); if (som) som.textContent = signe(r.somme, 2); if (bor) bor.textContent = signe(r.bornee, 2);
      const th = etat.theta, s = new T.Shape(); s.moveTo(0, 0); s.lineTo(.8, 0); s.absarc(0, 0, .8, 0, Math.max(.001, th), false); s.closePath(); secteur.geometry.dispose(); secteur.geometry = new T.ShapeGeometry(s, 48); secteur.geometry.rotateX(-PI / 2);
      eAngle.texte(a.nombre(th / RAD, 0) + '°'); eAngle.ancre.set(.95 * Math.cos(th / 2), .01, -.95 * Math.sin(th / 2)); nezSol.rotation.y = th; monture.rotation.y = th; a.demander();
    }
    function choisir(i, main) { etat.action = i; if (main) { auto = false; } seg.choisir(i, true); eAct.texte(ACTIONS[i]); calculer(); }
    const p = { x: 0, y: 0, z: 0, ix: 0, iz: 0, psi: 0 }, bout = new T.Vector3(), LOC = { 0: [1.2, 0, 0], 1: [0, 0, 1.2], 3: [-1.2, 0, 0], 4: [0, 0, -1.2], 2: [0, .62, 0], 5: [0, -.86, 0], 6: [-.61, 0, .35], 7: [.76, 0, .7], 8: [.76, 0, -.7] }, centre = new T.Vector3(0, H, 0), c2 = new T.Vector3(), b2 = new T.Vector3();
    monture.position.y = H; choisir(0);
    return {
      pas(dt) {
        if (auto) { tAuto += dt; if (tAuto > 3) { tAuto = 0; rang = (rang + 1) % 9; choisir([0, 7, 1, 2, 6, 3, 4, 8, 5][rang]); } }
      },
      /* Toujours appelé, même en pause ou en mouvement réduit : la scène suit alors le réglage d'un coup. */
      toujours(reel) {
        const dt = a.enPause ? 10 : reel, t = a.t,  i = etat.action, th = etat.theta, u = [[1, 0], [0, 1], null, [-1, 0], [0, -1]][i], v = etat.v / 5, c = Math.cos(-th), s = Math.sin(-th), e = u ? [u[0] * c - u[1] * s, u[0] * s + u[1] * c] : [0, 0], vers = (k, but, w) => { p[k] = a.vers(p[k], but, w, dt); };
        vers('x', e[0] * .05 * v, 3); vers('z', e[1] * .05 * v, 3); vers('y', (i === 2 ? .1 : i === 5 ? -.1 : 0) * v, 3); vers('ix', e[0] * .3 * v, 5); vers('iz', e[1] * .3 * v, 5); vers('psi', i === 7 ? .3 : i === 8 ? -.3 : 0, 3);
        drone.poser(p.x, H + p.y + Math.sin(t * 1.7) * .006, p.z, -th + p.psi, p.ix, p.iz); drone.tourner(a.enPause ? 0 : dt, 1);
        fleches.forEach((f, j) => { f.k = a.vers(f.k, j === i ? 1 : 0, 12, dt); f.m.material = j === i ? actif : repos; const k = 1 + f.k * .1; f.b.scale.set(k, 1 + f.k * .6, k); });
        const az = vue.az * RAD - th; [2, 5].forEach((j) => { fleches[j].b.rotation.set(0, 0, 0); fleches[j].b.rotateY(az); fleches[j].b.rotateZ(j === 2 ? PI / 2 : -PI / 2); fleches[j].b.rotateX(PI / 2); });
        bout.set(...LOC[i]); monture.localToWorld(bout); eAct.ancre.copy(bout); if (!a.L) return;
        /* L'étiquette s'écarte du drone : elle part du bout de la flèche, vers l'extérieur. */
        a.projeter(centre, c2); a.projeter(bout, b2); const dx = b2.x - c2.x, dy = b2.y - c2.y, n = Math.hypot(dx, dy) || 1, droit = i === 2 || i === 5, cote = droit || (Math.abs(dx) > .6 * n && !(a.etroit && (i === 0 || i === 3 || i === 8))); eAct.o.dx = droit ? (i === 2 ? 44 : -44) : cote ? Math.sign(dx) * 24 : 0; eAct.o.dy = droit ? 0 : cote ? dy / n * 24 : dy < (a.etroit ? 40 : 0) ? (a.etroit && i === 8 ? -56 : -30) : 30;
      }, etat, choisir
    };
  });
  /* Entrée et sortie du réseau, en direct depuis la scène principale. */
  const SVG = 'http://www.w3.org/2000/svg';
  function reseau(racine) {
    const barres = racine.querySelector('[data-entrees]'), actions = racine.querySelector('[data-sorties]'); if (!barres || barres.firstChild) return;
    const groupes = [['20 distances LiDAR', 20], ['Position', 3], ['Vers la piste', 3], ['Cap', 2]], cellules = [];
    groupes.forEach(([nom, n]) => { const g = document.createElement('div'), r = document.createElement('div'), t = document.createElement('p'); g.style.flexGrow = n; r.className = 'rang'; for (let i = 0; i < n; i++) { const b = document.createElement('i'); r.append(b); cellules.push(b); } t.textContent = nom; g.append(r, t); barres.append(g); });
    const lignes = ACTIONS.map((n) => { const l = document.createElement('li'); l.textContent = n; actions.append(l); return l; });
    const maj = (e) => { e.vecteur.forEach((v, i) => { const w = Math.max(-1, Math.min(1, v)), b = cellules[i]; b.style.height = Math.max(1.5, Math.abs(w) * 50) + '%'; b.style.top = w >= 0 ? 50 - Math.abs(w) * 50 + '%' : '50%'; }); lignes.forEach((l, i) => l.classList.toggle('choisie', i === e.action)); };
    maj({ vecteur: Array(28).fill(.02), action: -1 }); document.addEventListener('drone-etat', (e) => maj(e.detail));
    /* Le schéma se lit plus bas que la scène, qui s'arrête en sortant de l'écran : le vol continue alors sans être dessiné. */
    let vu = false, avant = 0; const suivre = (t) => { if (!vu) return; requestAnimationFrame(suivre); const s = Atelier.actives.get('drone-principale'), dt = Math.min(.05, (t - avant) / 1000); avant = t; if (s && !s.enPause && s.api.pas && performance.now() - s.api.dernier() > 150) s.api.horsEcran(dt); };
    new IntersectionObserver((es) => { const v = es[es.length - 1].isIntersecting; if (v && !vu) { vu = true; avant = performance.now(); requestAnimationFrame(suivre); } vu = v; }).observe(barres.closest('.flux') || barres);
  }

  /* Données relevées sur les figures de l'article (images TensorBoard et matplotlib), au pixel. */
  const LONGUEUR = { a: [[[200900, 409.7], [207500, 422], [209200, 432.5], [213800, 444.6], [216300, 461.4], [221500, 486.2], [224800, 505.4], [226500, 510.1], [231700, 513.7], [232500, 519.3], [234400, 540.2], [240500, 546.7], [241600, 546.7], [242100, 545.7], [244900, 535.1], [246200, 533.8], [250400, 532.9], [251200, 531.5], [251700, 531.5], [252000, 532.4], [254800, 544.1], [260000, 549.9], [261100, 549.8], [262700, 546.3], [265500, 542], [267100, 533.4], [269000, 519.7], [270400, 500.2], [271200, 493.2], [274000, 487.3], [275100, 486.2], [276200, 483.9], [280800, 465.9], [284100, 450.7], [287200, 442.5], [288000, 442.6], [290200, 448.5], [295400, 457.3], [297300, 472.6], [298400, 487.6]]], b: [[[302800, 499.8], [304200, 480.4], [305000, 474.7], [308600, 461.1], [311000, 446.9], [311900, 444.5], [316000, 440.9], [318700, 442.6], [319800, 449.4], [323100, 452.2], [324000, 453.5], [326200, 457.7], [327800, 463.2], [328600, 464.8], [330000, 461.9], [333300, 462.5], [334900, 460.9], [335500, 461.2], [337700, 465], [339100, 465.1], [341000, 462.3], [344600, 441.7], [346500, 435.9], [347800, 433.9], [348900, 435], [352500, 448.2], [355300, 454.8], [355800, 455.2], [358300, 449.9], [360200, 449.8], [362400, 446.5], [365100, 446], [366000, 446.8], [371700, 458], [373400, 465.6], [373900, 466.7], [375900, 466.7], [377500, 473.5], [381300, 481.3], [384900, 492.6], [386600, 487.4], [389000, 482.8], [390700, 483.1], [392600, 485.1], [394800, 484.7], [395400, 483.3], [397600, 471.4], [400600, 465.2], [402500, 450.1], [403600, 444.5], [406600, 442.9], [408000, 437.4], [409600, 425], [411600, 415.3], [412900, 408.6], [415100, 401], [417900, 388.1], [419500, 375.3], [422500, 369], [423900, 364.4], [424500, 363.7], [425000, 364], [425600, 362.7], [428300, 348.1], [429400, 344.7], [431900, 344.7], [434100, 351.5], [437900, 354.4], [440400, 367.3], [442900, 377], [444000, 379.9], [445600, 379.6], [446700, 381.6], [447800, 379.2], [449500, 370.5], [452700, 360.9], [453300, 360], [454900, 360.6], [456300, 353.3], [457400, 351.5], [458000, 351.5], [459100, 353.3], [462100, 353.3], [462900, 354.2], [466200, 363.2], [467800, 370.6], [471700, 380.1], [474200, 384.7], [476100, 379.5], [478000, 371.3], [479100, 370.1], [479700, 370.4], [481300, 373.4], [483500, 378.7], [484600, 376.9], [486200, 376.6], [487100, 377.1], [488700, 380.1], [489500, 380.1], [490600, 377.9], [492800, 370.6], [493400, 370.3], [494800, 372.4], [496700, 377.5], [499400, 376]]] };
  const RECOMPENSE = { a: [[[200900, -23.7], [207500, -268.8], [209200, -475.3], [213600, -661.3], [217100, -999.9], [219300, -1164], [222600, -1368], [226500, -1763], [231700, -1830], [232500, -1879], [234200, -2058], [239900, -2160], [240800, -2211], [244600, -2564], [246200, -2622], [250400, -2696], [253700, -2971]], [[262200, -2975], [264900, -2844], [266000, -2764], [269000, -2459], [270100, -2241], [271200, -2119], [275900, -2002], [280800, -1837], [283900, -1643], [285800, -1490], [288000, -1383], [290200, -1326], [294600, -1284], [296200, -1284], [298100, -1308]]], b: [[[302800, -1280], [304500, -1244], [308600, -1223], [310200, -1198], [311600, -1162], [315400, -1159], [318700, -1191], [319800, -1256], [323100, -1289], [328600, -1419], [339900, -1475], [341300, -1464], [348100, -1260], [348900, -1248], [350600, -1244], [356600, -1287], [359900, -1246], [362400, -1200], [364300, -1184], [365700, -1175], [369800, -1199], [371700, -1215], [373900, -1254], [375900, -1265], [377500, -1329], [381900, -1417], [384400, -1513], [385200, -1633], [386000, -1681], [387100, -1715], [393200, -1821], [394500, -1935], [395600, -1958], [397600, -1919], [400300, -1885], [403000, -1739], [406600, -1715], [408300, -1665], [417000, -1132], [419800, -829.2], [424700, -469], [429400, 82], [430800, 136.8], [434300, 234.1], [437400, 254.6], [441500, 235.1], [443400, 238.4], [444500, 251.2], [448600, 340], [451400, 339], [454900, 291.1], [456300, 258.4], [459100, 225.6], [460700, 169.4], [464800, 102.9], [466800, 45.6], [468100, -26.7], [472500, -130.2], [477200, -102.3], [479400, -100.7], [486200, -143.8], [489300, -174], [493900, -138.3], [498900, -134.1]]] };
  const OPTUNA = [[1.28e-05, 7318], [1.613e-05, 7696], [1.687e-05, 3285], [2.152e-05, 3789], [2.478e-05, 4630], [2.526e-05, 6184], [3.76e-05, 2487], [5.891e-05, -1377], [0.0001053, 9838], [0.000124, 6184], [0.0002222, 5050], [0.0002385, 7822], [0.0002543, 8662], [0.0003062, 14459], [0.0003122, 16013], [0.0004193, -5158], [0.0005816, 12443], [0.0008383, 9334], [0.0008881, 14207], [0.0009716, 5806]];
  const nf = (v, c) => v.toLocaleString('fr-FR', { minimumFractionDigits: c || 0, maximumFractionDigits: c || 0 }).replace('-', '\u2212');
  function toile(hote, H, dessiner) {
    if (!hote || hote.__fait) return; hote.__fait = true; const s = document.createElementNS(SVG, 'svg'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', hote.dataset.texte || ''); hote.append(s);
    const el = (t, o, texte) => { const e = document.createElementNS(SVG, t); for (const k in o) e.setAttribute(k, o[k]); if (texte != null) e.textContent = texte; s.append(e); return e; };
    const refaire = () => { const L = hote.clientWidth; if (!L) return; const h = typeof H === 'function' ? H(L) : H; s.textContent = ''; s.setAttribute('viewBox', '0 0 ' + L + ' ' + h); s.setAttribute('height', h); dessiner(el, L, h); }; new ResizeObserver(refaire).observe(hote); refaire();
  }
  function courbes(el, L, H) {
    const g = 52, d = 8, etroit = L < 560, X = (v) => g + (v - 2e5) / 3e5 * (L - g - d), hp = (H - 30) / 2 - 34, encre = 'var(--encre)', vif = 'var(--accent)';
    const panneau = (y0, titre, D, ymin, ymax, pas, note) => {
      const Y = (v) => y0 + 26 + (1 - (v - ymin) / (ymax - ymin)) * hp; el('text', { x: 0, y: y0 + 10, style: 'fill:var(--encre);font-family:var(--texte);font-size:15px;font-weight:600' }, titre);
      for (let v = Math.ceil(ymin / pas) * pas; v <= ymax; v += pas) { el('line', { x1: g, x2: L - d, y1: Y(v), y2: Y(v), class: 'grille', 'stroke-width': 1, style: v === 0 ? 'stroke:var(--encre3)' : '' }); el('text', { x: g - 8, y: Y(v) + 4.5, 'text-anchor': 'end' }, nf(v)); }
      [['a', 'var(--encre3)'], ['b', vif]].forEach(([k, c]) => D[k].forEach((l) => el('path', { d: 'M' + l.map((p) => X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join('L'), fill: 'none', stroke: c, 'stroke-width': 2, 'stroke-linejoin': 'round' }))); note(Y); return Y;
    };
    const dire = (x, y, t, o) => el('text', { x, y, ...o }, t), fond = { 'paint-order': 'stroke', stroke: 'var(--fond)', 'stroke-width': 5, 'stroke-linejoin': 'round' };
    panneau(0, 'Récompense moyenne par épisode', RECOMPENSE, -3000, 500, 1000, (Y) => { const f = RECOMPENSE.b[0].slice(-1)[0]; dire(X(f[0]), Y(f[1]) + 22, nf(-132), { 'text-anchor': 'end', style: 'fill:var(--accent)', ...fond }); dire(X(274000), Y(-3000) - 8, etroit ? 'hors cadre' : "hors cadre sur la figure d’origine", fond); });
    panneau(hp + 60, "Longueur moyenne d’un épisode, en pas", LONGUEUR, 340, 560, 50, (Y) => { const f = LONGUEUR.b[0].slice(-1)[0]; dire(X(f[0]), Y(f[1]) - 14, nf(375), { 'text-anchor': 'end', style: 'fill:var(--accent)', ...fond }); });
    (L < 640 ? [2e5, 3e5, 4e5, 5e5] : [2e5, 2.5e5, 3e5, 3.5e5, 4e5, 4.5e5, 5e5]).forEach((v) => el('text', { x: Math.min(X(v), L - d), y: H - 4, 'text-anchor': v === 5e5 ? 'end' : v === 2e5 ? 'start' : 'middle' }, nf(v)));
  }
  function nuage(el, L, H) {
    const g = 62, d = 12, b = 52, h = 34, X = (v) => g + (Math.log10(v) + 5) / 2.06 * (L - g - d), Y = (v) => h + (1 - (v + 6000) / 23500) * (H - h - b), fond = { 'paint-order': 'stroke', stroke: 'var(--fond)', 'stroke-width': 5, 'stroke-linejoin': 'round' };
    [-5000, 0, 5000, 10000, 15000].forEach((v) => { el('line', { x1: g, x2: L - d, y1: Y(v), y2: Y(v), class: 'grille', style: v ? '' : 'stroke:var(--encre3)' }); el('text', { x: g - 8, y: Y(v) + 4.5, 'text-anchor': 'end' }, nf(v)); });
    [[1e-5, '0,00001'], [1e-4, '0,0001'], [1e-3, '0,001']].forEach(([v, t]) => { el('line', { x1: X(v), x2: X(v), y1: H - b, y2: H - b + 5, stroke: 'var(--encre3)' }); el('text', { x: X(v), y: H - b + 20, 'text-anchor': v === 1e-5 ? 'start' : v === 1e-3 ? 'end' : 'middle' }, t); });
    el('text', { x: L - d, y: H - 6, 'text-anchor': 'end' }, "taux d’apprentissage (échelle log)"); el('text', { x: 0, y: 12 }, "récompense moyenne d’évaluation");
    const v = .00031182; el('line', { x1: X(v), x2: X(v), y1: h - 6, y2: H - b, stroke: 'var(--accent)', 'stroke-width': 1.5 }); el('text', { x: X(v) - 8, y: Y(-3000) + 4, 'text-anchor': 'end', style: 'fill:var(--accent)', ...fond }, 'taux retenu : 0,000312');
    OPTUNA.forEach(([x, y]) => { const c = el('circle', { cx: X(x), cy: Y(y), r: 5, fill: Math.abs(x - v) < 1e-5 ? 'var(--accent)' : 'var(--encre)', stroke: 'var(--fond)', 'stroke-width': 1.5 }), t = document.createElementNS(SVG, 'title'); t.textContent = "taux d’apprentissage " + x.toLocaleString('fr-FR', { maximumSignificantDigits: 3 }) + ', récompense ' + nf(y); c.append(t); });
  }
  /* Dix évaluations, cinq pistes atteintes : les pastilles de la piste, pleines ou vides. */
  function dix(hote) { if (!hote || hote.firstChild) return; for (let i = 0; i < 10; i++) { const s = document.createElementNS(SVG, 'svg'); s.setAttribute('viewBox', '0 0 44 44'); s.innerHTML = i < 5 ? '<circle cx="22" cy="22" r="21" fill="#2f7fd0"/><circle cx="22" cy="22" r="15" fill="#f4d431"/><circle cx="22" cy="22" r="7" fill="#1f9a5a"/>' : '<circle cx="22" cy="22" r="20" fill="none" stroke="var(--encre3)" stroke-width="1.5" stroke-dasharray="4 4"/>'; hote.append(s); } }
  const tracer = () => { const v = document.querySelector('[data-vue="drone"]'); if (!v) return; reseau(v); dix(v.querySelector('[data-dix]')); toile(v.querySelector('#drone-courbes'), (L) => L < 560 ? 480 : 540, courbes); toile(v.querySelector('#drone-optuna'), (L) => L < 560 ? 360 : 440, nuage); };
  document.addEventListener('vue', tracer); tracer();
})();
