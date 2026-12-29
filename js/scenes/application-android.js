/* Application Android : un téléphone sur son support et, devant lui, les quatre couches de son écran,
   chacune portée par des tiges qui coulissent dans la base. L'interface est un exemple dessiné pour ce schéma. */
(function () {
  'use strict';
  const COUCHES = ['racine', 'barre', 'liste', 'element', 'bouton'];
  const page = document.querySelector('[data-vue="application-android"]'); if (!page) return;

  /* Panneau : arbre des vues et fragments XML. Il fonctionne même sans WebGL. */
  const touches = [...page.querySelectorAll('[data-couche]')], fragments = [...page.querySelectorAll('[data-fragment]')], panneau = { choix: 'racine', suivi: null };
  function afficher(id) {
    panneau.choix = id; touches.forEach((b) => b.setAttribute('aria-pressed', b.dataset.couche === id));
    fragments.forEach((f) => { f.classList.toggle('montre', f.dataset.fragment === id); });
  }
  touches.forEach((b) => b.addEventListener('click', () => { afficher(b.dataset.couche); if (panneau.suivi) panneau.suivi(b.dataset.couche); }));
  /* Retour à la ligne avec retrait suspendu, comme dans un éditeur, et trois valeurs d'encre. */
  page.querySelectorAll('.fragment pre').forEach((pre) => {
    const lignes = pre.textContent.replace(/\s+$/, '').split('\n'); pre.textContent = '';
    lignes.forEach((s) => {
      const l = document.createElement('span'), n = s.length - s.trimStart().length + 2; l.className = 'l'; l.style.cssText = 'padding-left:' + n + 'ch;text-indent:-' + n + 'ch';
      const mettre = (t, c) => { const e = document.createElement(c ? 'span' : 'i'); if (c) e.className = c; t.split(/(?<=[.:=/])/).forEach((m, i) => { if (i) e.append(document.createElement('wbr')); e.append(m); }); l.append(e); };
      s.split(/(<\/?[\w.]+|\/?>|"[^"]*")/).forEach((m) => { if (m[0] === '"') l.append(document.createElement('wbr')); if (m) mettre(m, /^[</]|^>/.test(m) ? 'balise' : m[0] === '"' ? 'valeur' : ''); }); pre.append(l);
    });
  });
  afficher('racine');

  Atelier.definir('application-android-principale', function (a) {
    const T = a.T, rad = Math.PI / 180, petit = a.hote.clientWidth < 640;

    /* Cotes en unités de 100 mm. Écran de 411 x 914 dp, soit 64,8 x 144,1 mm. */
    const BL = .71, BH = 1.502, BE = .086, DL = .648, k = DL / 411, DHdp = 914, DH = DHdp * k, INCL = 13 * rad;
    const px = (x) => (x - 205.5) * k, py = (y) => (DHdp / 2 - y) * k;
    const ENCRE = '#1d241f', POLICE = '"Hanken Grotesk",Arial,sans-serif', MONO = '"Chivo Mono",Consolas,monospace';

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
    const peintures = [];
    const peindre = (l, h, fn, e) => { e = e || 2.6; const t = a.texture(Math.round(l * e), Math.round(h * e), (x) => { x.save(); x.scale(e, e); fn(x, l, h); x.restore(); }); peintures.push(t); return t; };
    const rr = (x, X, Y, l, h, r) => { x.beginPath(); x.roundRect(X, Y, l, h, r); };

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

    /* ---- Dessin de l'interface, en dp ---- */
    const GEO = { racine: [0, 0, 411, 914], barre: [0, 0, 411, 108], liste: [0, 108, 411, 806], element: [12, 120, 387, 120], bouton: [339, 842, 56, 56] }, PAS = 132, NIV = { racine: 0, barre: 1, liste: 2, bouton: 3 };
    const texte = (x, s, X, Y, f, c, al) => { x.font = f; x.fillStyle = c; x.textAlign = al || 'left'; x.textBaseline = 'alphabetic'; x.fillText(s, X, Y); };
    /* Le plan de ConstraintLayout, imprimé sur le fond : la place de chaque vue et ce à quoi elle est accrochée. */
    const plan = (x, c) => {
      x.strokeStyle = x.fillStyle = c; x.lineWidth = 2.4; x.setLineDash([9, 7]);
      ['barre', 'liste', 'bouton'].forEach((i) => { const g = GEO[i], m = i === 'bouton' ? 0 : 14; rr(x, g[0] + m, g[1] + m, g[2] - 2 * m, g[3] - 2 * m, i === 'bouton' ? 16 : 6); x.stroke(); }); x.setLineDash([]);
      const point = (X, Y) => { x.beginPath(); x.arc(X, Y, 6, 0, 7); x.fill(); };
      const lien = (x0, Y0, x1, Y1) => { x.beginPath(); x.moveTo(x0, Y0); x.lineTo(x1, Y1); x.stroke(); point(x0, Y0); const d = Math.atan2(Y1 - Y0, x1 - x0); x.beginPath(); x.moveTo(x1, Y1); x.lineTo(x1 - 11 * Math.cos(d - .5), Y1 - 11 * Math.sin(d - .5)); x.lineTo(x1 - 11 * Math.cos(d + .5), Y1 - 11 * Math.sin(d + .5)); x.fill(); };
      lien(205.5, 122, 205.5, 96); lien(205.5, 14, 205.5, 1); lien(205.5, 900, 205.5, 913); lien(367, 898, 367, 913); lien(395, 870, 410, 870);
    };
    const texBarre = peindre(411, 108, (x) => {
      x.fillStyle = '#1f5247'; x.fillRect(0, 0, 411, 108); texte(x, 'Notes', 20, 86, '500 28px ' + POLICE, '#fff'); x.strokeStyle = x.fillStyle = '#fff'; x.lineWidth = 2.6; x.lineCap = 'round';
      x.beginPath(); x.arc(327, 73, 8, 0, 7); x.moveTo(333, 79.5); x.lineTo(341, 87); x.stroke(); [67, 77, 87].forEach((y) => { x.beginPath(); x.arc(381, y, 2.5, 0, 7); x.fill(); });
    }), texBouton = peindre(56, 56, (x) => { x.fillStyle = '#f2b632'; x.fillRect(0, 0, 56, 56); x.strokeStyle = '#1d241f'; x.lineWidth = 3.4; x.lineCap = 'round'; x.beginPath(); x.moveTo(28, 18); x.lineTo(28, 38); x.moveTo(18, 28); x.lineTo(38, 28); x.stroke(); }, 6);

    /* Éléments de la liste : sept cartes, six visibles et une en réserve. */
    const NOTES = [['Courses', 'Pain, café, citrons', 'lundi', '#b9502f'], ['Livres à lire', 'Trois titres notés', 'lundi', '#2f6272'], ['À réparer', 'Ampoule du couloir', 'dimanche', '#8a6a17'], ['Recettes', 'Tarte aux poireaux', 'samedi', '#47714a'], ['Films à voir', 'Deux séances ce mois-ci', 'vendredi', '#6b4a5e'], ['Jardin', 'Arroser mardi', 'jeudi', '#1f5247'], ['Valise', 'Chargeur, trousse, pull', 'mercredi', '#2f6272'], ['Cadeaux', 'Deux idées pour juin', 'mercredi', '#b9502f'], ['Musique', 'Morceaux à travailler', 'mardi', '#6b4a5e'], ['Maison', 'Mesurer la fenêtre', 'mardi', '#8a6a17'], ['Vélo', 'Regonfler les pneus', 'lundi', '#47714a']];
    const cartes = Array.from({ length: 7 }, (_, i) => {
      const c = { n: i, o: new T.Group() }; c.tex = peindre(387, 120, (x) => {
        const q = NOTES[c.n % NOTES.length]; x.fillStyle = '#fff'; x.fillRect(0, 0, 387, 120); rr(x, 1, 1, 385, 118, 15); x.strokeStyle = '#d9d5c8'; x.lineWidth = 2; x.stroke();
        x.beginPath(); x.arc(48, 60, 27, 0, 7); x.fillStyle = q[3]; x.fill(); texte(x, q[0][0], 48, 69, '600 25px ' + POLICE, '#fff', 'center');
        texte(x, q[0], 92, 54, '600 23px ' + POLICE, ENCRE); texte(x, q[1], 92, 84, '400 19.5px ' + POLICE, '#4d5751'); texte(x, q[2], 371, 32, '400 16px ' + POLICE, '#4d5751', 'right');
      }); return c;
    });

    /* L'écran du téléphone affiche l'interface complète, avec la même liste que les couches ouvertes. */
    const ecran = new T.Group(); ecran.position.z = BE; centre.add(ecran);
    const lumineux = (t, o) => new T.MeshBasicMaterial({ map: t, toneMapped: false, ...o }), sansOmbre = (m) => { m.userData.ombre = false; return m; };
    const pose = (id, r, m, zz) => { const g = GEO[id], f = sansOmbre(face(g[2] * k, g[3] * k, r, m)); f.position.set(px(g[0] + g[2] / 2), py(g[1] + g[3] / 2), zz); ecran.add(f); return f; };
    pose('racine', .085, new T.MeshBasicMaterial({ color: 0xf1ede1, toneMapped: false }), .0032);
    /* Les cartes de l'écran glissent sous la barre et sortent par le bas : deux plans de coupe suffisent. */
    a.rendu.localClippingEnabled = true; const normale = new T.Vector3(0, Math.cos(INCL), -Math.sin(INCL)), auPoint = (Y) => new T.Vector3(0, y0, z0).addScaledVector(normale, BH / 2 + py(Y)), coupes = [new T.Plane().setFromNormalAndCoplanarPoint(normale.clone().negate(), auPoint(107)), new T.Plane().setFromNormalAndCoplanarPoint(normale, auPoint(902))];
    cartes.forEach((c) => { c.vue = pose('element', 16 * k, lumineux(c.tex, { clippingPlanes: coupes }), .0037); });
    pose('barre', [.085, .085, 0, 0], lumineux(texBarre), .0044); pose('bouton', 16 * k, lumineux(texBouton), .0044);
    const etat = sansOmbre(face(DL, 44 * k, 0, lumineux(peindre(411, 44, (x) => {
      texte(x, '10:24', 34, 30, '600 15px ' + POLICE, '#fff'); x.fillStyle = '#fff';
      x.beginPath(); x.moveTo(318, 32); x.lineTo(332, 32); x.lineTo(332, 17); x.closePath(); x.fill();
      x.beginPath(); x.moveTo(304, 32); x.arc(304, 32, 16, -Math.PI * .75, -Math.PI * .25); x.closePath(); x.fill();
      rr(x, 345, 16.5, 25, 14, 3.5); x.globalAlpha = .45; x.fill(); x.globalAlpha = 1; rr(x, 345, 16.5, 19, 14, 3.5); x.fill(); x.fillRect(371, 21, 2, 5);
    }, 3.2), { transparent: true, depthWrite: false }))); etat.position.set(0, py(24), .0142); etat.renderOrder = 4; ecran.add(etat);
    const geste = sansOmbre(face(120 * k, 4.5 * k, 2.2 * k, new T.MeshBasicMaterial({ color: 0x23302a, toneMapped: false }))); geste.position.set(0, py(907), .0142); ecran.add(geste);
    const trou = sansOmbre(new T.Mesh(new T.CircleGeometry(11.5 * k, 40), new T.MeshBasicMaterial({ color: 0x020303 }))); trou.position.set(0, py(24), .0144); ecran.add(trou);
    const oeil = sansOmbre(new T.Mesh(new T.CircleGeometry(5 * k, 32), new T.MeshPhysicalMaterial({ color: 0x14232b, roughness: .05, clearcoat: 1 }))); oeil.position.set(0, py(24), .0147); ecran.add(oeil);
    const reflet = sansOmbre(face(DL + .02, DH + .02, .095, new T.MeshPhysicalMaterial({ color: 0, roughness: .04, clearcoat: 1, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: .5 }))); reflet.position.z = .016; reflet.renderOrder = 5; ecran.add(reflet);

    /* ---- Les quatre couches. Chacune a la taille exacte de sa vue ; les cartes sont dans la liste, comme dans le XML. ---- */
    const papier = (t, o) => new T.MeshStandardMaterial({ map: t, roughness: .62, metalness: 0, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .3, color: 0xd6d6d6, ...o });
    const ORANGE = 0xd9480f, bagueM = COUCHES.map(() => new T.MeshBasicMaterial({ color: ORANGE, toneMapped: false, transparent: true, opacity: 0 }));
    const contour = (l, h, r, m, w) => { w = w || .02; const plus = (d) => (Array.isArray(r) ? r : [r, r, r, r]).map((q) => q + d), s = arrondi(l + w, h + w, plus(w / 2)), t = arrondi(l + .003, h + .003, plus(.0015)); s.holes.push(new T.Path(t.getPoints(12))); const g = new T.ExtrudeGeometry(s, { depth: .016, bevelEnabled: false, curveSegments: 12 }); const q = sansOmbre(new T.Mesh(g, m)); q.position.z = -.002; return q; };
    const tr = (c, o) => a.mat.plastique(c, { roughness: .6, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4, ...o });
    const EP = .014, plaque = (id, r, tex, tranche, ep) => { const g = GEO[id], l = g[2] * k, h = g[3] * k, o = new T.Group(); o.add(bloc(l, h, r, ep || EP, tranche)); if (tex) { const f = face(l, h, r, papier(tex)); f.position.z = (ep || EP) + .0012; o.add(f); } return o; };
    const couche = {}; COUCHES.forEach((id) => { const o = couche[id] = new T.Group(), g = GEO[id]; o.userData.id = id; if (id === 'element') { couche.liste.add(o); return; } o.userData.y = py(g[1] + g[3] / 2); o.position.set(px(g[0] + g[2] / 2), o.userData.y, 0); ecran.add(o); });

    const fond = peindre(411, DHdp, (x) => { x.fillStyle = '#f6f3ea'; x.fillRect(0, 0, 411, 914); }, .5);
    couche.racine.add(plaque('racine', .085, fond, tr(0xe9e4d6)));
    const impression = (c, i) => { const f = sansOmbre(face(DL, DH, .085, new T.MeshBasicMaterial({ map: peindre(411, DHdp, (x) => plan(x, c), 2.2), toneMapped: false, transparent: true, depthWrite: false }))); f.position.z = EP + .003 + i * .001; f.renderOrder = 1 + i; couche.racine.add(f); return f.material; };
    const plan1 = impression('#9aa396', 0), plan2 = impression('#b93d08', 1);
    couche.barre.add(plaque('barre', [.085, .085, .012, .012], texBarre, tr(0x173e36)));
    couche.liste.add(plaque('liste', .012, null, tr(0xcfdcd1, { emissive: 0xcfdcd1, emissiveIntensity: .12 })));
    const carteM = tr(0xf2efe6, { emissive: 0xf2efe6, emissiveIntensity: .32 }); cartes.forEach((c) => { c.o.add(plaque('element', 16 * k, c.tex, carteM), contour(387 * k, 120 * k, 16 * k, bagueM[3], .013)); couche.element.add(c.o); });
    couche.bouton.add(plaque('bouton', 16 * k, texBouton, tr(0xc98f1d), .026));
    [['racine', 0, .085], ['barre', 1, [.085, .085, .012, .012]], ['liste', 2, .012], ['bouton', 4, 16 * k]].forEach(([id, i, r]) => { const g = GEO[id]; couche[id].add(contour(g[2] * k, g[3] * k, r, bagueM[i])); });

    /* Tiges : elles descendent dans le plan de la couche jusqu'à un coulisseau posé dans la rainure de la base. */
    const YB = (.05 - y0 - BE * Math.sin(INCL)) / Math.cos(INCL) - BH / 2, tiges = [];
    const tige = (id, X) => {
      const g = GEO[id], o = couche[id], b = -g[3] * k / 2, bas = YB - o.userData.y, h = b - bas, t = new T.Group(); t.position.set(X - o.position.x, bas, EP / 2);
      const m = a.cyl(.0065, h, inox, 'y', 20); m.position.y = h / 2; const p = a.boite(.024, .042, EP + .022, inox, .004); p.position.y = h + .004; const c = a.boite(.034, .026, .085, peinture, .005); c.position.y = .012; c.rotation.x = INCL; t.add(m, p, c); o.add(t); t.userData.id = id; tiges.push(t);
    };
    tige('racine', -XT); tige('racine', XT); tige('barre', -XT); tige('barre', XT); tige('liste', -XL); tige('liste', XL); tige('bouton', XT);
    a.aj(tel);

    /* ---- Lumière, sol, caméra ---- */
    /* Soleil très latéral : l'ombre d'une couche passe à côté de la suivante au lieu de la salir. */
    a.soleil({ pos: [-6.2, 5, 2.9], cible: [0, .5, .7], etendue: 1.9, force: 2.6 }); a.sol({ opacite: .3 });
    const contre = new T.DirectionalLight(0xffffff, 1.1); contre.position.set(5, 3.4, -3.2); a.scene.add(contre);
    const AZ = -50, DOS = -212;
    const vue = a.orbite({ cible: [0, 1, 1], az: AZ, el: petit ? 12 : 10, dist: 8, fov: 16, largeur: petit ? 2 : 2.6, elMin: 4, elMax: 62 });

    /* ---- État ---- */
    let e = 1, eBut = 1, choix = 'racine', n = 0, f = 0, pasDefile = 0, attente = 0, azBut = null, dosVu = false, versDos = 0, reserve = 0; const poids = COUCHES.map((_, i) => (i ? 0 : 1));
    const parcours = [['racine', 1, 5], ['barre', 1, 4], ['liste', 1, 8.5], ['element', 1, 4.5], ['bouton', 1, 4.5], ['racine', 0, 5]]; let etape = 0, depuis = 0;

    /* Étiquettes : toutes au pied de leur couche, le long du chant de la base. */
    const noms = [['Téléphone', null], ['Fond', 'racine'], ['Barre', 'barre'], ['Liste', 'liste'], ['Bouton', 'bouton']].map(([t, id]) => { const q = new T.Object3D(); q.position.set(-.39, .02, -.1); a.scene.add(q); const e = a.etiquette(t, q, { dx: 0, dy: petit ? 40 : 34 }); e.id = id; return e; });
    const pos = a.donnee('Position dans l’écran', 13), dim = a.donnee('Taille', 13), dp = (n) => Math.round(n);
    const ecrire = () => { const g = GEO[choix]; pos('x ' + dp(g[0]) + ', y ' + dp(g[1]) + ' dp'); dim(dp(g[2]) + ' × ' + dp(g[3]) + ' dp'); };

    /* Recyclage, le principe de RecyclerView : la carte qui sort par le haut passe derrière la liste, reçoit un
       nouveau contenu, puis revient par le bas. n : éléments déjà défilés, f : avance du pas en cours. */
    const HL = GEO.liste[3] * k / 2, yc = (j) => py(180 + PAS * j) - couche.liste.userData.y, RT = .085, ZC = EP + .004, demi = Math.PI * RT, m1 = HL - yc(0), m2 = yc(5) + HL;
    const sortir = (o, v) => { const s = (m1 + demi + HL) * v, th = Math.max(0, Math.min(Math.PI, (s - m1) / RT)); o.position.set(0, s < m1 ? yc(0) + s : HL + RT * Math.sin(th) - Math.max(0, s - m1 - demi), ZC - RT + RT * Math.cos(th)); o.rotation.x = -th; };
    const entrer = (o, v) => { const s = (HL + demi + m2) * v, th = Math.max(0, Math.min(Math.PI, (s - HL) / RT)); o.position.set(0, s < HL ? -s : -HL - RT * Math.sin(th) + Math.max(0, s - HL - demi), ZC - RT - RT * Math.cos(th)); o.rotation.x = -Math.PI - th; };
    const placerCartes = () => { const v = a.doux(f); cartes.forEach((c, i) => {
      const p = (5 - i + n + 700) % 7; if (p === 5) sortir(c.o, v); else if (p === 6) entrer(c.o, v); else { c.o.position.set(0, yc(5 - p) + v * PAS * k, ZC); c.o.rotation.x = 0; }
      c.o.visible = p < 6 || reserve > .02; c.o.scale.setScalar(p < 6 ? 1 : Math.max(.001, reserve)); c.vue.position.y = py(180 + PAS * ((p === 6 ? 6 : 5 - p) - v)); c.vue.visible = p < 6 || f > 0;
    }); };

    const SI = Math.sin(INCL), CI = Math.cos(INCL);
    const placer = () => {
      const sorti = {}, pied = z0 - (YB + BH / 2) * SI + BE * CI;
      for (const id in NIV) { const i = NIV[id], v = a.doux(Math.max(0, Math.min(1, e * 1.15 - (3 - i) * .05))), d = v * (DEBUT + i * ECART), o = couche[id]; sorti[id] = Math.min(1, d / .025); o.position.y = o.userData.y - d * SI; o.position.z = .0055 + i * .0015 + d * CI; o.scale.z = .12 + .88 * Math.min(1, v * 4); o.visible = e > .004; const q = noms[i + 1]; q.ancre.position.z = pied + d; }
      tiges.forEach((q) => { const t = sorti[q.userData.id]; q.visible = t > .02; q.scale.y = Math.max(.01, t); });
      COUCHES.forEach((id, i) => { bagueM[i].opacity = poids[i] * Math.min(1, e * 3); bagueM[i].visible = bagueM[i].opacity > .02; });
      plan1.opacity = 1 - poids[0]; plan2.opacity = poids[0];
      noms.forEach((q) => { q.visible = !dosVu && (e > .6 || !q.id); const s = q.id && (q.id === choix || (q.id === 'liste' && choix === 'element')); if (q.id === 'liste') q.texte(choix === 'element' ? 'Carte' : 'Liste'); q.e.style.color = s ? 'var(--plateau)' : ''; q.e.style.background = s ? 'var(--p-encre)' : ''; });
      const m = a.doux(e * 1.6); vue.cible.set(0, .82 - (petit ? .08 : .12) * m - .07 * versDos, .3 + ((AVANT + ARR) / 2 - .3) * m); vue.dist = 6.9 + 1.3 * m + .8 * versDos; vue.largeur = petit ? 1.36 + .9 * m : 1.8 + .92 * m; placerCartes();
    };
    const choisir = (id, parVisite) => { choix = id; afficher(id); ecrire(); pasDefile = id === 'liste' && !a.reduit ? 3 : 0; attente = 1.1; if (!parVisite) { a.pause(true); if (eBut < .3) { eBut = 1; reg.regler(100); } if (dosVu) retourner(false); } a.demander(); };
    const retourner = (v) => { dosVu = v; azBut = v ? DOS : AZ; if (v) { eBut = 0; reg.regler(0); a.pause(true); } else if (eBut < .3) { eBut = 1; reg.regler(100); } cote.choisir(v, true); a.demander(); };
    const reg = a.curseur('Écarter les couches', { min: 0, max: 100, pas: 1, valeur: 100, unite: '%' }, (v) => { eBut = v / 100; a.pause(true); if (dosVu && v > 5) { retourner(false); eBut = v / 100; reg.regler(v); } });
    const cote = a.segment('Téléphone', [[false, 'Écran'], [true, 'Dos']], false, retourner);
    panneau.suivi = (id) => choisir(id); afficher(choix); ecrire();
    a.clic([...Object.values(couche), tel], (o) => { const id = o.userData.id; if (id && eBut > .3) choisir(id); else if (!dosVu) { eBut = eBut > .3 ? 0 : 1; reg.regler(eBut * 100); a.pause(true); } });
    a.ecoute(a.hote, 'pointerdown', () => { azBut = null; });
    document.fonts.ready.then(() => { if (a.hote.__scene === a) peintures.forEach((t) => t.redessiner()); });
    placer();

    return {
      /* La visite guidée : une vue après l'autre, puis l'écran se referme. */
      pas(dt) {
        depuis += dt; if (depuis < parcours[etape][2]) return; depuis = 0; etape = (etape + 1) % parcours.length; const [id, ouv] = parcours[etape]; eBut = ouv; reg.regler(ouv * 100); if (dosVu) retourner(false); choisir(id, true);
      },
      toujours(dt) {
        let bouge = false; const vers = (x, b, v) => { const y = a.vers(x, b, v, dt); if (Math.abs(y - b) > 5e-4) { bouge = true; return y; } return b; };
        e = vers(e, eBut, 3.2); versDos = vers(versDos, dosVu ? 1 : 0, 4); reserve = vers(reserve, eBut > .3 && (choix === 'liste' || f > 0) ? 1 : 0, 8); COUCHES.forEach((id, i) => { poids[i] = vers(poids[i], id === choix ? 1 : 0, 9); });
        if (azBut != null) { vue.az = vers(vue.az, azBut, 4); if (vue.az === azBut) azBut = null; }
        if (pasDefile > 0 || f > 0) {
          bouge = true; if (attente > 0) attente -= dt;
          else if ((f += dt / 1.8) >= 1) { f = 0; n = (n + 1) % 77; pasDefile = Math.max(0, pasDefile - 1); attente = .5; const c = cartes.find((_, i) => (5 - i + n + 700) % 7 === 6); c.n = (n + 6) % NOTES.length; c.tex.redessiner(); }
        }
        placer(); if (bouge) a.demander();
      },
      detruire() { panneau.suivi = null; },
      etat: () => ({ e, choix, n, f, etape })
    };
  });
})();
