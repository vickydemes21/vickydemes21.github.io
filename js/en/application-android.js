/* PDF Slice & Share : un téléphone sur son support affiche les écrans de l'application. Chaque écran se sépare
   en couches, portées par des tiges qui coulissent dans la base. Sur l'écran des pages, on peut choisir des pages. */
(function () {
  'use strict';
  const page = document.querySelector('[data-vue="application-android"]'); if (!page) return;
  const LANGUE = document.documentElement.lang === 'en' ? 'en' : 'fr';

  /* Panneau : l'écran choisi, ses composants et l'explication du composant. Il fonctionne même sans WebGL. */
  const onglets = [...page.querySelectorAll('[data-ecran]')], volets = [...page.querySelectorAll('[data-volet]')], panneau = { ecran: 'accueil', choix: 'racine', suivi: null };
  function afficher(ecran, choix) {
    panneau.ecran = ecran; panneau.choix = choix; onglets.forEach((b) => b.setAttribute('aria-pressed', b.dataset.ecran === ecran));
    volets.forEach((v) => {
      const la = v.dataset.volet === ecran; v.classList.toggle('montre', la); if (!la) return;
      v.querySelectorAll('[data-couche]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.couche === choix));
      v.querySelectorAll('[data-fragment]').forEach((f) => f.classList.toggle('montre', f.dataset.fragment === choix));
    });
  }
  const choisirIci = (e, c) => { afficher(e, c); if (panneau.suivi) panneau.suivi(e, c); };
  onglets.forEach((b) => b.addEventListener('click', () => choisirIci(b.dataset.ecran, b.dataset.ecran === 'pages' ? 'page' : b.dataset.ecran === 'masque' ? 'zone' : 'action')));
  volets.forEach((v) => v.querySelectorAll('[data-couche]').forEach((b) => b.addEventListener('click', () => choisirIci(v.dataset.volet, b.dataset.couche))));
  afficher('accueil', 'action');

  /* Les captures pèsent 300 Ko : elles ne sont chargées qu'avec la scène. */
  let captures = null;
  const charger = () => captures = captures || new Promise((ok, non) => { const s = document.createElement('script'); s.src = 'js/ecrans-' + LANGUE + '.js'; s.onload = ok; s.onerror = () => { captures = null; non(); }; document.head.append(s); }).then(async () => {
    const E = window.ECRANS_APPLICATION, image = async (u) => { const i = new Image(); i.src = u; await i.decode(); return i; }, r = { zone: E.zone };
    await Promise.all(['accueil', 'pages', 'masque', 'export', 'document'].map(async (n) => { r[n] = await image(E[n]); }).concat(['barres', 'extraire'].map(async (n) => { r[n] = await Promise.all(E[n].map(image)); }))); return r;
  });

  Atelier.definir('application-android-principale', function (a) {
    const T = a.T, rad = Math.PI / 180, petit = a.hote.clientWidth < 640;

    /* Cotes en unités de 100 mm. Écran de 411 x 914 dp, soit 64,8 x 144,1 mm. */
    const BL = .71, BH = 1.502, BE = .086, DL = .648, k = DL / 411, DHdp = 914, DH = DHdp * k, INCL = 13 * rad;
    const px = (x) => (x - 205.5) * k, py = (y) => (DHdp / 2 - y) * k;
    
    /* ---- Formes ---- */
    const arrondi = (l, h, r) => {
      r = Array.isArray(r) ? r : [r, r, r, r]; const s = new T.Shape(), x = l / 2, y = h / 2;
      s.moveTo(-x + r[0], y); s.lineTo(x - r[1], y); if (r[1]) s.absarc(x - r[1], y - r[1], r[1], Math.PI / 2, 0, true);
      s.lineTo(x, -y + r[2]); if (r[2]) s.absarc(x - r[2], -y + r[2], r[2], 0, -Math.PI / 2, true);
      s.lineTo(-x + r[3], -y); if (r[3]) s.absarc(-x + r[3], -y + r[3], r[3], -Math.PI / 2, -Math.PI, true);
      s.lineTo(-x, y - r[0]); if (r[0]) s.absarc(-x + r[0], y - r[0], r[0], Math.PI, Math.PI / 2, true); return s;
    };
    const face = (l, h, r, m) => { const g = new T.ShapeGeometry(arrondi(l, h, r), 14), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / l + .5, p.getY(i) / h + .5); return new T.Mesh(g, m); };
    const bloc = (l, h, r, e, m, b, seg) => { b = b || 0; const g = new T.ExtrudeGeometry(arrondi(l - 2 * b, h - 2 * b, Array.isArray(r) ? r.map((q) => Math.max(0, q - b)) : Math.max(.001, r - b)), { depth: e - 2 * b, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: seg || 4, curveSegments: 16 }); g.translate(0, 0, b); return new T.Mesh(g, m); };
    const peindre = (l, h, fn, e) => { e = e || 2; return a.texture(Math.round(l * e), Math.round(h * e), (x) => { x.save(); x.scale(e, e); fn(x, l, h); x.restore(); }); };

    /* ---- Base à rainures et support en tôle épaisse ---- */
    const y0 = .19, z0 = -.02, ECART = petit ? .34 : .4, DEBUT = petit ? .46 : .58, AVANT = .22 + DEBUT + 3 * ECART, ARR = -.46, XT = .2546, XL = .318;
    const peinture = a.mat.peint(0x2b322e, { roughness: .58, clearcoat: .12 }), inox = a.mat.metal(0xc9cdcc, { roughness: .28 }), creux = a.mat.mat(0x3a423d);
    const semelle = bloc(.78, AVANT - ARR, .05, .05, a.mat.peint(0xbdc5bb, { roughness: .6, clearcoat: .1 }), .007); semelle.rotation.x = -Math.PI / 2; semelle.position.set(0, 0, (AVANT + ARR) / 2); a.aj(semelle);
    [-XL, -XT, XT, XL].forEach((x) => { const r = bloc(.016, AVANT - .13, .008, .0012, creux); r.rotation.x = -Math.PI / 2; r.position.set(x, .0497, (AVANT + .01) / 2); r.receiveShadow = true; a.scene.add(r); });
    const u = [Math.cos(INCL), -Math.sin(INCL)], w = [Math.sin(INCL), Math.cos(INCL)], P = (du, dn) => [z0 + du * u[1] + dn * w[1], y0 + du * u[0] + dn * w[0]];
    const profil = (pts) => { /* polygone à coins adoucis : [z, y, rayon] */
      const s = new T.Shape(), N = pts.length; pts.forEach((p, i) => { const q = pts[(i + N - 1) % N], r = pts[(i + 1) % N], c = (v, d) => { const l = Math.hypot(v[0] - p[0], v[1] - p[1]); const t = Math.min(d, l / 2) / l; return [p[0] + (v[0] - p[0]) * t, p[1] + (v[1] - p[1]) * t]; }, A = c(q, p[2] || .001), B = c(r, p[2] || .001); if (i) s.lineTo(A[0], A[1]); else s.moveTo(A[0], A[1]); s.quadraticCurveTo(p[0], p[1], B[0], B[1]); }); s.closePath(); return s;
    };
    const R = (p, r) => [p[0], p[1], r], J = .012;
    const zAr = P((.05 - y0) / u[0], 0)[0];
    const tole = (pts, l, x) => { const g = new T.ExtrudeGeometry(profil(pts), { depth: l - .016, bevelEnabled: true, bevelSize: .008, bevelThickness: .008, bevelSegments: 3, curveSegments: 10 }); g.translate(0, 0, -(l - .016) / 2); g.rotateY(-Math.PI / 2); const m = new T.Mesh(g, peinture); m.position.x = x; a.aj(m); };
    /* Deux pattes pliées portent le téléphone par le bas, deux montants le tiennent par le dos. */
    [-1, 1].forEach((c) => {
      tole([[.3, .05, .001], [.3, .085, .02], [.2, .085, .05], R(P(-.075, BE + J + .035), .03), R(P(.02, BE + J + .035), .012), R(P(.02, BE + J), .008), R(P(-J, BE + J), .004), R(P(-J, -J), .004), R(P(-J, -J - .055), .02), [zAr - .085, .098, .05], [-.4, .098, .02], [-.4, .05, .001]], .13, c * .17);
      tole([R(P(-.06, -J), .001), R(P(.82, -J), .02), R(P(.82, -J - .05), .02), [zAr - .1, .098, .09], [-.3, .096, .001], [-.3, .07, .001]], .128, c * .17);
    });
    const gomme = a.mat.caoutchouc();
    [[-1, .255, -.013], [1, .255, -.013], [-1, -.33, 0], [1, -.33, 0]].forEach(([sx, z, dy]) => {
      const v = a.cyl(.028, .02, inox, 'y', 32); v.position.set(sx * .17, .108 + dy, z); a.aj(v);
      const c = a.cyl(.014, .004, a.mat.mat(0x1c1f1e), 'y', 6); c.position.set(sx * .17, .1172 + dy, z); a.aj(c);
    });

    /* ---- Téléphone. Origine : arête arrière basse, z vers l'écran ---- */
    const tel = new T.Group(); tel.position.set(0, y0, z0); tel.rotation.x = -INCL;
    const alu = a.mat.metal(0xd3d7d3, { roughness: .36, metalness: .92 }), aluMat = a.mat.metal(0x8f9691, { roughness: .5, metalness: .8 }), dosMat = a.mat.peint(0x63796e, { roughness: .5, clearcoat: .35, clearcoatRoughness: .35 });
    const noir = new T.MeshPhysicalMaterial({ color: 0x060807, roughness: .12, clearcoat: 1, clearcoatRoughness: .04 });
    const centre = new T.Group(); centre.position.y = BH / 2; tel.add(centre);
    const cadre = bloc(BL, BH, .115, BE, alu, .02, 6); centre.add(cadre);
    const dos = bloc(BL - .028, BH - .028, .102, .012, dosMat, .005, 4); dos.position.z = -.004; centre.add(dos);
    const vitre = bloc(BL - .026, BH - .026, .103, .01, noir, .004, 4); vitre.position.z = BE - .0075; centre.add(vitre);
    /* Patins en caoutchouc du support : le téléphone porte dessus, jamais sur le métal. */
    const patin = (l, h, p, x, y, z) => { const m = a.boite(l, h, p, gomme, .003); m.position.set(x, y, z); tel.add(m); };
    [-1, 1].forEach((c) => { patin(.11, J + .003, BE + J, c * .17, -J / 2, BE / 2 + J / 2); patin(.11, .028, J + .002, c * .17, .003, BE + J / 2); patin(.1, .62, J - .002, c * .17, .45, -.004 - J / 2 + .002); });
    /* Bandes d'antenne, touches, tiroir SIM, prise et grilles. */
    const bande = a.mat.plastique(0x6f7672);
    [-1, 1].forEach((s) => [-1, 1].forEach((v) => { const b = a.boite(.0035, .012, BE - .034, bande, .0005); b.position.set(s * (BL / 2 - .0005), v * (BH / 2 - .17), BE / 2); centre.add(b); const c = a.boite(.012, .0035, BE - .034, bande, .0005); c.position.set(s * (BL / 2 - .17), v * (BH / 2 - .0005), BE / 2); centre.add(c); }));
    const touche = (y, h) => { const l = a.boite(.004, h + .008, .034, a.mat.mat(0x2a2e2c), .001); l.position.set(BL / 2 - .001, y, BE / 2); centre.add(l); const t = a.boite(.018, h, .027, alu, .006); t.position.set(BL / 2 + .003, y, BE / 2); centre.add(t); };
    touche(.2, .1); touche(.42, .2);
    const sim = a.boite(.003, .15, .026, aluMat, .001); sim.position.set(-BL / 2 - .0002, .42, BE / 2); centre.add(sim);
    const trouSim = a.cyl(.005, .004, a.mat.mat(0x111312), 'x', 16); trouSim.position.set(-BL / 2 - .0008, .325, BE / 2); centre.add(trouSim);
    const usb = bloc(.09, .032, .016, .004, a.mat.mat(0x111312)); usb.rotation.x = Math.PI / 2; usb.position.set(0, -BH / 2 + .003, BE / 2); centre.add(usb);
    const micro = a.cyl(.005, .003, a.mat.mat(0x111312), 'y', 16); micro.position.set(.1, BH / 2 + .0004, BE / 2); centre.add(micro);

    /* Module photo, au dos : un îlot, deux objectifs, un flash. */
    const ilot = new T.Group(); ilot.position.set(.185, .5, -.004); ilot.rotation.y = Math.PI; centre.add(ilot);
    ilot.add(bloc(.22, .38, .11, .024, a.mat.peint(0x4d6158, { roughness: .35, clearcoat: .6 }), .007, 5));
    [.085, -.085].forEach((y) => {
      const bague = a.cyl(.078, .012, alu, 'z', 64); bague.position.set(0, y, .028); ilot.add(bague);
      const verre = a.cyl(.066, .004, noir, 'z', 64); verre.position.set(0, y, .0345); ilot.add(verre);
      const iris = new T.Mesh(new T.RingGeometry(.03, .047, 48), a.mat.metal(0x1e2524, { roughness: .35 })); iris.position.set(0, y, .0368); ilot.add(iris);
      const len = new T.Mesh(new T.SphereGeometry(.03, 32, 12, 0, 7, 0, .6), new T.MeshPhysicalMaterial({ color: 0x10242c, roughness: .05, clearcoat: 1 })); len.rotation.x = Math.PI / 2; len.position.set(0, y, .0368 - .024); ilot.add(len);
    });
    const flash = a.cyl(.02, .004, a.mat.plastique(0xf3efe0, { roughness: .3 }), 'z', 32); flash.position.set(.165, .085, .003); ilot.add(flash);

    /* ---- Écrans. Chaque pièce : niveau (0 fond, 1 barre, 2 contenu, 3 action), rectangle en dp, rayon des coins. ---- */
    const EN = LANGUE === 'en', yF = EN ? 319.6 : 311.6, yR = EN ? 387.8 : 379.8, yB = EN ? 615.6 : 623.6;
    const zone = EN ? [145.1, 478.1, 157, 37.3] : [140.2, 477.7, 161.9, 37.7], FAB = [0, EN ? [214.5, 181] : [203.8, 191.7], EN ? [227, 168.4] : [223.2, 172.2], EN ? [227, 168.4] : [223.2, 172.2]];
    const carte = (i) => { const c = i % 2, l = Math.floor(i / 2), y = 100 + l * 276; return [12 + c * 197.7, y, 189.7, Math.min(268.3, 864 - y)]; };
    const COIN = [.085, .085, 0, 0], dpR = (r) => r * k;
    const ECRANS = {
      accueil: { racine: [0, [0, 0, 411.4, 914], .085], barre: [1, [0, 0, 411.4, 88], COIN], contenu: [2, [16, 256, 379.4, 462], dpR(12)], action: [3, [24, 547.4, 363.4, 56], dpR(12)] },
      pages: { racine: [0, [0, 0, 411.4, 914], .085], barre: [1, [0, 0, 411.4, 88], COIN], grille: [2, [0, 88, 411.4, 776], dpR(3)], action: [3, [223, 792.4, 172.4, 56], dpR(16)] },
      masque: { racine: [0, [0, 0, 411.4, 914], .085], barre: [1, [0, 0, 411.4, 88], COIN], document: [2, [0, 178.3, 411.4, 582], dpR(3)], action: [3, EN ? [290.7, 746.3, 104.7, 56] : [266.7, 746.3, 128.7, 56], dpR(16)] },
      export: { racine: [0, [0, 0, 411.4, 914], .085], barre: [1, [0, 0, 411.4, 88], COIN], format: [2, [24, yF, 363.4, 48], dpR(12)], resume: [2, [24, yR, 363.4, 173.4], dpR(14)], action: [3, [24, yB, 363.4, 56], dpR(28)] }
    };
    const NOMS_ECRANS = ['accueil', 'pages', 'masque', 'export'], FOND = '#f5f5f5', BLEU = '#1565c0';
    let img = null, ecran = panneau.ecran, choix = panneau.choix; const selection = new Set([0, 3, 4]);
    const rr = (x, r, c) => { x.beginPath(); x.roundRect(r[0], r[1], r[2], r[3], c); };

    /* L'écran complet, tel que le téléphone l'affiche. */
    const cocher = (x, r, coupe) => {
      const e = .96, X = r[0] + r[2] * (1 - e) / 2, Y = r[1] + 268.3 * (1 - e) / 2, L = r[2] * e, H = 268.3 * e; x.save(); x.beginPath(); x.rect(r[0] - 8, r[1] - 4, r[2] + 16, r[3] + (coupe ? 4 : 8)); x.clip();
      x.fillStyle = FOND; x.fillRect(r[0] - 3, r[1] - 3, r[2] + 6, 276); x.save(); rr(x, [X, Y, L, H], 12); x.clip(); x.drawImage(img.pages, r[0] * 2, r[1] * 2, r[2] * 2, r[3] * 2, X, Y, L, r[3] * e); if (coupe) { x.fillStyle = '#fff'; x.fillRect(X, Y + r[3] * e - .5, L, 40); } x.fillStyle = 'rgba(21,101,192,.09)'; x.fillRect(X, Y, L, H); x.restore();
      x.strokeStyle = BLEU; x.lineWidth = 3; rr(x, [X + 1.5, Y + 1.5, L - 3, H - 3], 10.5); x.stroke(); const cx = X + L - 20, cy = Y + 20; x.fillStyle = BLEU; x.beginPath(); x.arc(cx, cy, 11.7, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2.4; x.beginPath(); x.moveTo(cx - 5.4, cy + .4); x.lineTo(cx - 1.6, cy + 4.2); x.lineTo(cx + 5.6, cy - 3.8); x.stroke(); x.restore();
    };
    const rectFab = () => { const f = FAB[selection.size]; return f ? [f[0], 792.4, f[1], 56] : null; };
    const complet = (x, e, action) => {
      x.fillStyle = FOND; x.fillRect(0, 0, 411.4, 914); if (!img) return; x.drawImage(img[e], 0, 0, 411.4, 914.3);
      if (e === 'pages') { selection.forEach((i) => cocher(x, carte(i), i > 3)); const n = selection.size; if (n) { x.drawImage(img.barres[n - 1], 0, 0, 411.4, 88); if (action) { const f = rectFab(); x.save(); x.shadowColor = 'rgba(0,0,0,.28)'; x.shadowBlur = 14; x.shadowOffsetY = 5; x.fillStyle = BLEU; rr(x, f, 16); x.fill(); x.restore(); x.save(); rr(x, f, 16); x.clip(); x.drawImage(img.extraire[n - 1], f[0], f[1], f[2], f[3]); x.restore(); } } }
    };
    /* Une pièce : la même image, cadrée sur son rectangle. Ce qui est monté plus haut est effacé dessous. */
    const effacer = (x, r, m) => { x.fillStyle = FOND; x.fillRect(r[0] - m, r[1] - m, r[2] + 2 * m, r[3] + 2 * m); };
    const cadrer = (x, e, id) => {
      const P = ECRANS[e], r = P[id][1]; x.save(); x.translate(-r[0], -r[1]);
      if (id === 'grille') { x.fillStyle = '#e9edf3'; x.fillRect(r[0], r[1], r[2], r[3]); }
      else if (id === 'document' && img) x.drawImage(img.document, r[0], r[1], r[2], r[3]);
      else {
        complet(x, e, id === 'action');
        if (id === 'racine') { if (e === 'pages') effacer(x, [0, 88, 412, 790], 0); effacer(x, P.barre[1], 1); for (const q in P) if (P[q][0] > 1) effacer(x, P[q][1], e === 'masque' && q === 'action' ? 10 : 6); if (e === 'masque') { x.fillStyle = FOND; x.fillRect(0, 170, 412, 645); } }
        if (id === 'contenu') effacer(x, P.action[1], 2);
      }
      x.restore();
    };

    /* L'écran du téléphone : la capture entière, sous la vitre. */
    const verre = new T.Group(); verre.position.z = BE; centre.add(verre); const sansOmbre = (m) => { m.userData.ombre = false; return m; };
    const plat = NOMS_ECRANS.reduce((o, e) => { o[e] = peindre(411.4, DHdp, (x) => complet(x, e, true)); return o; }, {});
    const dalle = sansOmbre(face(DL, DH, .085, new T.MeshBasicMaterial({ map: plat[ecran], toneMapped: false }))); dalle.position.z = .0032; verre.add(dalle);
    const trou = sansOmbre(new T.Mesh(new T.CircleGeometry(10.5 * k, 40), new T.MeshBasicMaterial({ color: 0x020303 }))); trou.position.set(0, py(20), .0144); verre.add(trou);
    const oeil = sansOmbre(new T.Mesh(new T.CircleGeometry(4.6 * k, 32), new T.MeshPhysicalMaterial({ color: 0x14232b, roughness: .05, clearcoat: 1 }))); oeil.position.set(0, py(20), .0147); verre.add(oeil);
    const reflet = sansOmbre(face(DL + .02, DH + .02, .095, new T.MeshPhysicalMaterial({ color: 0, roughness: .04, clearcoat: 1, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: .4 }))); reflet.position.z = .016; reflet.renderOrder = 5; verre.add(reflet);

    /* ---- Les couches. Chacune a la taille exacte de sa pièce ; les pages sont posées sur la grille, la zone noire sur le document. ---- */
    const papier = (t) => new T.MeshStandardMaterial({ map: t, roughness: .62, metalness: 0, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .34, color: 0xcfcfcf });
    const ORANGE = 0xd9480f, anneau = () => new T.MeshBasicMaterial({ color: ORANGE, toneMapped: false, transparent: true, opacity: 0 }), anneaux = [];
    const contour = (l, h, r, id, e, w) => { w = w || .02; const m = anneau(), plus = (d) => (Array.isArray(r) ? r : [r, r, r, r]).map((q) => q + d), s = arrondi(l + w, h + w, plus(w / 2)), t = arrondi(l + .003, h + .003, plus(.0015)); s.holes.push(new T.Path(t.getPoints(12))); const q = sansOmbre(new T.Mesh(new T.ExtrudeGeometry(s, { depth: .016, bevelEnabled: false, curveSegments: 12 }), m)); q.position.z = -.002; anneaux.push({ m, id, e, v: 0 }); return q; };
    const tranche = (c) => a.mat.plastique(c, { roughness: .6, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4 });
    const EP = .014, clair = tranche(0xe6e8ea), bleu = tranche(0x0f4a8f), blanc = tranche(0xf4f5f6), gris = tranche(0xdfe3ea), encre = tranche(0x0b0d0f), textures = [];
    const plaque = (r, c, tex, m, ep) => { const l = r[2] * k, h = r[3] * k, o = new T.Group(); o.add(bloc(l, h, c, ep || EP, m)); if (tex) { const f = face(l, h, c, papier(tex)); f.position.z = (ep || EP) + .0012; o.add(f); } return o; };
    const YB = (.05 - y0 - BE * Math.sin(INCL)) / Math.cos(INCL) - BH / 2;
    const tige = (o, r, X) => {
      const cy = py(r[1] + r[3] / 2), b = -r[3] * k / 2, bas = YB - cy, h = b - bas, t = new T.Group(); t.position.set(X - o.position.x, bas, EP / 2);
      const m = a.cyl(.0065, h, inox, 'y', 20); m.position.y = h / 2; const p = a.boite(.024, .042, EP + .022, inox, .004); p.position.y = h + .004; const c = a.boite(.034, .026, .085, peinture, .005); c.position.y = .012; c.rotation.x = INCL; t.add(m, p, c); o.add(t); return t;
    };
    const jeux = {}, cartes = [];
    NOMS_ECRANS.forEach((e) => {
      const jeu = jeux[e] = { g: new T.Group(), pieces: [], tiges: [] }; verre.add(jeu.g);
      for (const id in ECRANS[e]) {
        const [n, r, c] = ECRANS[e][id], tex = peindre(r[2], r[3], (x) => cadrer(x, e, id), 2), o = new T.Group(); textures.push([tex, e, id]);
        o.position.set(px(r[0] + r[2] / 2), py(r[1] + r[3] / 2), 0); o.userData = { id, e, n, y: o.position.y };
        o.add(plaque(r, c, tex, n === 3 ? bleu : id === 'grille' ? gris : id === 'document' ? blanc : clair, n === 3 ? .026 : EP), contour(r[2] * k, r[3] * k, c, id, e)); jeu.g.add(o); jeu.pieces.push(o);
        if (id !== 'resume') { const x1 = Math.max(r[0] + 14, 205.7 - XT / k), x2 = Math.min(r[0] + r[2] - 14, 205.7 + XT / k); (n === 3 && r[2] < 200 ? [px((r[0] + r[2] - 22))] : n === 2 ? [-XL, XL] : [px(x1), px(x2)]).forEach((X) => jeu.tiges.push([tige(o, r, X), o])); }
      }
    });
    const grille = jeux.pages.pieces.find((o) => o.userData.id === 'grille'), doc = jeux.masque.pieces.find((o) => o.userData.id === 'document');
    /* Le contenu est tenu par une traverse, plus large que lui, posée sur les deux tiges extérieures. */
    ['accueil', 'export'].forEach((e) => jeux[e].pieces.filter((o) => o.userData.n === 2 && o.userData.id !== 'resume').forEach((o) => { const r = ECRANS[e][o.userData.id][1], q = a.boite(XL * 2 + .03, .022, .012, inox, .004); q.position.set(-o.position.x, -r[3] * k / 2 + .006, -.004); o.add(q); }));
    { const r = ECRANS.export, o = jeux.export.pieces.find((q) => q.userData.id === 'resume'), q = a.boite(XL * 2 + .03, .022, .012, inox, .004); q.position.set(-o.position.x, -r.resume[1][3] * k / 2 + .006, -.004); o.add(q); }
    for (let i = 0; i < 6; i++) {
      const r = carte(i), coupe = i > 3, c = coupe ? [dpR(12), dpR(12), dpR(2), dpR(2)] : dpR(12), o = new T.Group(), tex = [0, 1].map((v) => peindre(r[2], r[3], (x) => { x.translate(-r[0], -r[1]); x.fillStyle = '#fff'; x.fillRect(r[0], r[1], r[2], r[3]); if (!img) return; x.drawImage(img.pages, r[0] * 2, r[1] * 2, r[2] * 2, r[3] * 2, r[0], r[1], r[2], r[3]); if (v) { x.fillStyle = 'rgba(21,101,192,.09)'; x.fillRect(r[0], r[1], r[2], r[3]); x.strokeStyle = BLEU; x.lineWidth = 3; rr(x, [r[0] + 1.5, r[1] + 1.5, r[2] - 3, 265.3], 10.5); x.stroke(); const cx = r[0] + r[2] - 20, cy = r[1] + 20; x.fillStyle = BLEU; x.beginPath(); x.arc(cx, cy, 12, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2.6; x.beginPath(); x.moveTo(cx - 5.6, cy + .4); x.lineTo(cx - 1.6, cy + 4.4); x.lineTo(cx + 5.8, cy - 4); x.stroke(); } }, 2));
      const m = papier(tex[0]), b = bloc(r[2] * k, r[3] * k, c, .012, blanc), f = face(r[2] * k, r[3] * k, c, m); f.position.z = .0132; o.add(b, f, contour(r[2] * k, r[3] * k, c, 'page', 'pages', .012)); o.position.set(px(r[0] + r[2] / 2), py(r[1] + r[3] / 2) - grille.userData.y, EP + .003); o.userData = { id: 'page', i, tex, m, v: selection.has(i) ? 1 : 0, f }; grille.add(o); cartes.push(o); textures.push([tex[0], 'pages', 'page'], [tex[1], 'pages', 'page']);
    }
    const noire = new T.Group(); noire.add(bloc(zone[2] * k, zone[3] * k, .006, .012, encre), contour(zone[2] * k, zone[3] * k, .006, 'zone', 'masque', .016)); noire.userData.id = 'zone'; doc.add(noire);
    { const f = face(zone[2] * k, zone[3] * k, .006, new T.MeshBasicMaterial({ color: 0x050607, toneMapped: false })); f.position.z = .0132; noire.add(sansOmbre(f)); }
    noire.position.set(px(zone[0] + zone[2] / 2) - doc.position.x, py(zone[1] + zone[3] / 2) - doc.userData.y, EP + .002);
    /* Le bouton « Extraire » change de largeur avec le nombre de pages. */
    const fab = jeux.pages.pieces.find((o) => o.userData.id === 'action');
    a.aj(tel);

    /* ---- Lumière, sol, caméra ---- */
    a.soleil({ pos: [-6.2, 5, 2.9], cible: [0, .5, .7], etendue: 1.9, force: 2.6 }); a.sol({ opacite: .3 });
    const contre = new T.DirectionalLight(0xffffff, 1.1); contre.position.set(5, 3.4, -3.2); a.scene.add(contre);
    const vue = a.orbite({ cible: [0, 1, 1], az: -50, el: petit ? 12 : 10, dist: 8, fov: 16, largeur: petit ? 2 : 2.6, elMin: 4, elMax: 62 });

    /* ---- État ---- */
    let e = 1, but = 1, attendu = null, etape = 0, depuis = 0; const SI = Math.sin(INCL), CI = Math.cos(INCL);
    const parcours = [['accueil', 'action', 1, 5], ['pages', 'page', 1, 3], ['pages', 'action', 1, 4], ['masque', 'zone', 1, 5.5], ['export', 'action', 1, 5]];
    const niveaux = ['Background', 'Top bar', 'Content', 'Action'].map((t, i) => { const q = new T.Object3D(); q.position.set(-.39, .02, -.1); a.scene.add(q); return a.etiquette(t, q, { dx: 0, dy: petit ? 34 + 9 * i : 34 }); });
    const taille = a.donnee('Component size', 15), place = a.donnee('Position', 15);
    const rectDe = () => choix === 'page' ? carte(0) : choix === 'zone' ? zone : ecran === 'pages' && choix === 'action' && rectFab() || ECRANS[ecran][choix][1];
    const ecrire = () => { const r = rectDe().map(Math.round); taille(r[2] + ' × ' + (choix === 'page' ? 268 : r[3]) + ' dp'); place('x ' + r[0] + ', y ' + r[1] + ' dp'); };
    const montrerEcran = () => { NOMS_ECRANS.forEach((n) => { jeux[n].g.visible = n === ecran; }); dalle.material.map = plat[ecran]; fab.userData.vide = !selection.size; };
    const repeindre = () => { textures.forEach(([t, n, id]) => { if (n === 'pages' && id !== 'page') t.redessiner(); }); plat.pages.redessiner(); };
    const basculer = (i, muet) => { if (selection.has(i)) selection.delete(i); else if (selection.size < 3) selection.add(i); else return; const f = rectFab(); if (f) { ECRANS.pages.action[1] = f; refaireFab(f); } repeindre(); montrerEcran(); if (!muet) ecrire(); a.demander(); };
    const refaireFab = (r) => { const s = r[2] / 172.4; fab.children[0].scale.x = fab.children[1].scale.x = s; fab.position.x = px(r[0] + r[2] / 2); jeux.pages.tiges.filter((t) => t[1] === fab).forEach((t) => { t[0].position.x = px(r[0] + r[2] - 22) - fab.position.x; }); };
    { const f = rectFab(); ECRANS.pages.action[1] = f; const t = textures.find((q) => q[1] === 'pages' && q[2] === 'action'); t[0].redessiner(); refaireFab(f); }

    const placer = () => {
      const jeu = jeux[ecran], pied = z0 - (YB + BH / 2) * SI + BE * CI;
      for (let n = 0; n < 4; n++) {
        const v = a.doux(Math.max(0, Math.min(1, e * 1.15 - (3 - n) * .05))), d = v * (DEBUT + n * ECART), sorti = Math.min(1, d / .025);
        jeu.pieces.forEach((o) => { if (o.userData.n !== n) return; o.position.y = o.userData.y - d * SI; o.position.z = .0055 + n * .0015 + d * CI; o.scale.z = .12 + .88 * Math.min(1, v * 4); o.visible = e > .004 && !o.userData.vide; });
        jeu.tiges.forEach(([t, o]) => { if (o.userData.n !== n) return; t.visible = sorti > .02; t.scale.y = Math.max(.01, sorti); }); niveaux[n].ancre.position.z = pied + d;
      }
      const ouvert = a.doux(e); noire.position.z = EP + .002 + .13 * ouvert * (1 - .75 * a.doux(Math.max(0, 1 - e)));
      cartes.forEach((o) => { const q = o.userData, s = 1 - .05 * q.v; o.scale.set(s, s, 1); o.position.z = EP + .003 + (.02 + .035 * q.v) * ouvert; const t = q.tex[q.v > .5 ? 1 : 0]; if (q.m.map !== t) q.m.map = q.m.emissiveMap = t; });
      anneaux.forEach((q) => { q.m.opacity = q.v * Math.min(1, e * 3); q.m.visible = q.m.opacity > .02; });
      niveaux.forEach((q, n) => { q.visible = e > .6; const s = (choix === 'page' || choix === 'zone' ? 2 : ECRANS[ecran][choix][0]) === n; q.e.style.color = s ? 'var(--plateau)' : ''; q.e.style.background = s ? 'var(--p-encre)' : ''; });
      const m = a.doux(e * 1.6); vue.cible.set(0, .82 - (petit ? .08 : .12) * m, .3 + ((AVANT + ARR) / 2 - .3) * m); vue.dist = 6.9 + 1.3 * m; vue.largeur = petit ? 1.36 + .9 * m : 1.8 + .92 * m;
    };
    /* Changer d'écran : les couches rentrent dans le téléphone, l'écran change, elles ressortent. */
    const aller = (n, c, auto) => { choix = c; if (n !== ecran) { attendu = n; } else { afficher(n, c); ecrire(); } if (!auto) { a.pause(true); if (but < .3) { but = 1; reg.regler(100); } } a.demander(); };
    const reg = a.curseur('Spread the layers', { min: 0, max: 100, pas: 1, valeur: 100, unite: '%' }, (v) => { but = v / 100; a.pause(true); });
    panneau.suivi = (n, c) => aller(n, c);
    a.clic([...cartes, noire, ...NOMS_ECRANS.flatMap((n) => jeux[n].pieces), tel], (o) => {
      const q = o.userData; if (q.id === 'page' && ecran === 'pages' && but > .3) { choix = 'page'; afficher(ecran, choix); a.pause(true); basculer(q.i); return; }
      if (q.id && but > .3) aller(ecran, q.id); else { but = but > .3 ? 0 : 1; reg.regler(but * 100); a.pause(true); }
    });
    afficher(ecran, choix); ecrire(); montrerEcran(); placer();

    return {
      precompiler: () => charger().then((r) => { img = r; if (a.hote.__scene !== a) return; Object.values(plat).forEach((t) => t.redessiner()); textures.forEach(([t]) => t.redessiner()); }),
      /* La visite guidée : ouvrir, choisir les pages, masquer, exporter. */
      pas(dt) {
        depuis += dt; const p = parcours[etape];
        if (p[0] === 'pages' && p[1] === 'page' && depuis > 1.2 && selection.size === 2) basculer(4, true);
        if (depuis < p[3]) return; depuis = 0; etape = (etape + 1) % parcours.length; const s = parcours[etape]; but = 1; reg.regler(100);
        if (s[0] === 'pages' && s[1] === 'page' && ecran !== 'pages') { [...selection].forEach((i) => basculer(i, true)); basculer(0, true); basculer(3, true); cartes.forEach((o) => { o.userData.v = selection.has(o.userData.i) ? 1 : 0; }); } aller(s[0], s[1], true);
      },
      toujours(dt) {
        let bouge = false; const vers = (x, b, v) => { const y = a.vers(x, b, v, dt); if (Math.abs(y - b) > 5e-4) { bouge = true; return y; } return b; };
        if (attendu) { e = a.reduit ? 0 : Math.max(0, e - dt * 2.6); bouge = true; if (e <= 0) { ecran = attendu; attendu = null; afficher(ecran, choix); ecrire(); montrerEcran(); if (a.reduit) e = but; } } else e = vers(e, but, 3.4);
        cartes.forEach((o) => { o.userData.v = vers(o.userData.v, selection.has(o.userData.i) ? 1 : 0, 14); }); anneaux.forEach((q) => { if (q.e === ecran) q.v = vers(q.v, q.id === choix && !attendu ? 1 : 0, 9); });
        placer(); if (bouge) a.demander();
      },
      detruire() { panneau.suivi = null; },
      etat: () => ({ e, ecran, choix, etape, pages: [...selection] })
    };
  });
})();
