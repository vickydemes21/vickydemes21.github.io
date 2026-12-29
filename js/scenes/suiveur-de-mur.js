/* Suiveur de mur : le robot des photos, simulé.
   1. Simulation : arène, ultrasons par lancer de rayons, moteurs, et les deux lois de commande.
   2. Robot : modélisé d'après les photos, avec un câblage dont chaque fil suit les pièces qu'il relie.
   3. Scènes : suiveur-de-mur-principale (l'arène) et suiveur-de-mur-eclate (le robot en étages). */
(function () {
  'use strict';

  /* ---------- Simulation. Unité : 1 = 10 cm. Le robot avance selon (sin c, cos c), son côté droit est (-cos c, sin c). ---------- */
  const MONDE = (() => {
    const boite = (x, z, l, p) => ({ x, z, l, p, s: [[x - l / 2, z - p / 2, x + l / 2, z - p / 2, 0, -1], [x + l / 2, z - p / 2, x + l / 2, z + p / 2, 1, 0], [x + l / 2, z + p / 2, x - l / 2, z + p / 2, 0, 1], [x - l / 2, z + p / 2, x - l / 2, z - p / 2, -1, 0]] });
    const murs = [boite(0, 4, 21, .36), boite(10.32, -1.7, .36, 11.04)], carton = boite(5.2, 5.68, 2.7, 3), chaussures = boite(-3, 2.12, 1.9, 3.4);
    return { murs, carton, chaussures, segments: [...murs, carton, chaussures].flatMap((b) => b.s) };
  })();
  const K = { v: 2.3, voie: 1.38, tau: .14, pres: 1.8, loin: 2.2, consigne: 2, avant: 2.1, delai: .28, gauche: 1.3, droite: 1, pivot: .72, cone: 15 * Math.PI / 180, portee: 40, cote: [-.83, .8], tete: [0, 1.95] };
  function hasard(s) { return () => { s = (s + 0x6D2B79F5) >>> 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
  
  /* Un tir d'ultrasons : 15 rayons dans un cône de ±15°, on garde l'écho le plus proche. Au-delà de 60° d'incidence, le son repart ailleurs. */
  function tirer(x, z, cap) {
    let d = K.portee;
    for (let i = -7; i <= 7; i++) {
      const w = cap + i / 7 * K.cone, ux = Math.sin(w), uz = Math.cos(w);
      for (const s of MONDE.segments) { const n = ux * s[4] + uz * s[5]; if (n > -.5) continue; const t = ((s[0] - x) * s[4] + (s[1] - z) * s[5]) / n; if (t <= 0 || t >= d) continue; const px = x + ux * t, pz = z + uz * t, m = Math.abs(s[4]) > .5 ? pz : px, a = Math.abs(s[4]) > .5 ? 1 : 0; if (m >= Math.min(s[a], s[a + 2]) && m <= Math.max(s[a], s[a + 2])) d = t; }
    }
    return d;
  }
  function creerSimu(graine) {
    const al = hasard(graine || 7), gauss = () => (al() + al() + al() + al() - 2) * 1.73;
    const S = { x: 1, z: 7.3, cap: -Math.PI / 2 - .1, vg: 0, vd: 0, cg: 0, cd: 0, t: 0, mode: 'seuils', etat: 'Tout droit', mesure: 2.2, filtre: 2.2, avant: K.portee, sourd: false, fantome: false, tirs: 0, chemin: 0, rg: 0, rd: 0, chocs: 0, brutA: K.portee, alerte: -9 };
    let attente = .05, file = [], hc = [], hf = [], integ = 0, ancien = null, dfil = 0, tour = 0;
    const cmd = (v, w) => { S.cg = v + w * K.voie / 2; S.cd = v - w * K.voie / 2; }; /* w > 0 : vers la droite */
    const pos = (p) => { const s = Math.sin(S.cap), c = Math.cos(S.cap); return [S.x + p[0] * c + p[1] * s, S.z - p[0] * s + p[1] * c]; };
    const lire = (p, cap, taux) => { const [x, z] = pos(p); let d = tirer(x, z, cap); const f = al() < taux; if (f) d = Math.min(d, .5 + al() * 1.4); else if (d < K.portee) d = Math.max(.2, d + gauss() * .03 + (al() < .02 ? gauss() * .1 : 0)); return [d, f]; };
    const mediane = (h, v, n) => { h.push(v); if (h.length > n) h.shift(); return h.slice().sort((p, q) => p - q)[h.length >> 1]; };
    /* Boucle du prototype : lire, comparer à deux seuils, attendre. Rien n'est filtré et la manœuvre bloque tout. */
    function seuils() {
      if (file.length) { const [d, v, w, e] = file.shift(); cmd(v, w); S.etat = e; S.sourd = file.length > 0 || v === 0; return d; }
      const [a, fa] = lire(K.tete, S.cap, .002), [m] = lire(K.cote, S.cap - Math.PI / 2, .012); S.avant = a; S.mesure = S.filtre = m; S.sourd = false; S.fantome = fa; S.tirs++;
      if (a < K.avant) { cmd(0, 0); S.alerte = S.t; S.etat = fa ? 'Esquive, écho parasite' : 'Esquive'; S.sourd = true; const e = S.etat; file = [[K.pivot, 0, -2.3, e], [.02, 0, 0, e]]; return .2; }
      if (m < K.pres) { cmd(K.v, -K.gauche); S.etat = 'Trop près'; } else if (m > K.loin) { cmd(K.v, K.droite); S.etat = 'Trop loin'; } else { cmd(K.v, 0); S.etat = 'Tout droit'; }
      return K.delai;
    }
    /* La suite : mesures filtrées par médiane, correcteur PID, machine à états sans attente. */
    function pid() {
      const h = .05, [a, fa] = lire(K.tete, S.cap, .002), [m] = lire(K.cote, S.cap - Math.PI / 2, .012); S.mesure = m; S.fantome = fa; S.sourd = false; S.tirs++;
      S.brutA = a; S.avant = mediane(hf, a, 3); const d = S.filtre = mediane(hc, m, 3); if (ancien == null || Math.abs(d - ancien) > .8) { ancien = d; dfil = 0; } dfil += ((d - ancien) / h - dfil) * .45; ancien = d;
      /* Esquive minutée : on tourne le temps de faire un quart de tour, puis on avance, mais les capteurs continuent d'être lus. */
      if (tour > 0) { tour -= h; if (tour > 0 || S.avant < 2.4) { cmd(K.v * .3, -2); S.etat = 'Esquive'; return h; } ancien = null; }
      if (S.avant < 2.5) { tour = .72; integ = 0; cmd(K.v * .3, -2); S.etat = 'Esquive'; return h; }
      if (d > 4.2) { integ = 0; cmd(K.v, .85); S.etat = 'Cherche le mur'; return h; }
      const e = d - K.consigne; integ = Math.max(-1, Math.min(1, integ + e * h)); cmd(K.v, Math.max(-1.2, Math.min(1.2, 2.4 * e + 1.7 * dfil + .25 * integ))); S.etat = 'Correction PID'; return h;
    }
    /* Contact : si un coin dépasse dans un mur ou un carton, le robot est arrêté net et glisse le long. */
    const GAB = [[-.83, -.52], [-.83, .1], [-.83, 1.03], [-.5, 1.5], [-.48, 2.1], [0, 2.1], [.48, 2.1], [.5, 1.5], [.83, .33], [.83, -.52], [0, -.52]], PAVES = [...MONDE.murs, MONDE.carton, MONDE.chaussures];
    function buter() {
      for (const b of PAVES) {
        for (const g of GAB) { const [x, z] = pos(g), ex = b.l / 2 - Math.abs(x - b.x), ez = b.p / 2 - Math.abs(z - b.z); if (ex > 0 && ez > 0) { if (ex < ez) S.x += Math.sign(x - b.x) * ex; else S.z += Math.sign(z - b.z) * ez; S.chocs++; } }
        for (const i of [-1, 1]) for (const j of [-1, 1]) { const dx = b.x + i * b.l / 2 - S.x, dz = b.z + j * b.p / 2 - S.z, s = Math.sin(S.cap), c = Math.cos(S.cap), u = dx * c - dz * s, w = dx * s + dz * c, lu = w < 1.05 ? .83 : .5; if (Math.abs(u) < lu && w > -.52 && w < 2.1) { const e = Math.sign(u) * (Math.abs(u) - lu); S.x += e * c; S.z -= e * s; S.chocs++; } }
      }
    }
    S.regler = (m) => { S.mode = m; file = []; hc = []; hf = []; integ = 0; ancien = null; dfil = 0; tour = 0; S.sourd = false; };
    S.capteur = pos; S.reel = () => { const [x, z] = pos(K.cote); return tirer(x, z, S.cap - Math.PI / 2); };
    S.pas = (h) => {
      S.t += h; attente -= h; if (attente <= 0) attente += S.mode === 'pid' ? pid() : seuils();
      /* Moteurs : premier ordre, et un moteur gauche 2 % plus vif que le droit. */
      const f = 1 - Math.exp(-h / K.tau); S.vg += (S.cg * 1.02 - S.vg) * f; S.vd += (S.cd - S.vd) * f; const v = (S.vg + S.vd) / 2, w = (S.vg - S.vd) / K.voie;
      S.cap -= w * h; S.x += v * Math.sin(S.cap) * h; S.z += v * Math.cos(S.cap) * h; S.v = v; S.w = w; buter(); S.chemin += Math.abs(v) * h; S.rg += S.vg * h / .325; S.rd += S.vd * h / .325;
    };
    return S;
  }
  /* ---------- 2. Robot. 1 = 100 mm, avant vers +z, droite vers -x, essieu à z = 0, sol à y = 0. ---------- */
  const T = window.THREE, V = (x, y, z) => new T.Vector3(x, y, z), VIOLET = 0x6d3fa3, NOIR = 0x222426, BLANC = 0xefeee8, GRIS = 0x8d9296, BLEU = 0x2459c4, VERT = 0x1d8a4e, JAUNE = 0xe9b81d, ROUGE = 0xc9261f, ORANGE = 0xe2741c, MARRON = 0x6b3f24;

  function construire(a) {
    const racine = new T.Group(), P = {}, ecart = new Map(), carton = a.mat.mat(0xd2d0c7), tranche = a.mat.mat(0xbdb9ab), laiton = a.mat.metal(0xc9a14e, { roughness: .35 });
    /* Une pièce du robot : son groupe, sa place, et de combien elle s'éloigne dans la vue éclatée. */
    const poser = (nom, g, p, e, r) => { g.position.set(...p); if (r) g.rotation.set(...r); a.aj(g, racine); P[nom] = g; ecart.set(g, { base: g.position.clone(), e: V(...e) }); return g; };
    const boite = (g, l, h, p, m, x, y, z, r) => { const b = a.boite(l, h, p, m, r); b.position.set(x, y, z); g.add(b); return b; };

    /* Roulement : deux roues jaunes à cinq branches, leurs motoréducteurs, la roulette. */
    const rd = Pieces.roueTT(a), rg = Pieces.roueTT(a); poser('roueD', rd, [-.69, 0, 0], [-.42, 0, 0], [0, Math.PI, 0]); poser('roueG', rg, [.69, 0, 0], [.42, 0, 0]);
    poser('moteurD', Pieces.moteurTT(a), [-.44, .2125, .192], [-.06, 0, 0], [0, Math.PI, 0]); poser('moteurG', Pieces.moteurTT(a), [.44, .2125, .192], [.06, 0, 0], [0, Math.PI, 0]);
    const folle = Pieces.roueFolle(a, { hauteur: 33 }), gf = new T.Group(); gf.add(folle); [-1, 1].forEach((i) => [-1, 1].forEach((j) => { const c = a.cyl(.026, .11, laiton, 'y', 6); c.position.set(i * .135, .385, j * .11); gf.add(c); })); poser('folle', gf, [0, 0, 1.2], [0, 0, 0]);

    /* Plaque d'acrylique, percée de ses lumières de fixation. */
    const s = new T.Shape(), L = .5, z0 = -.5, z1 = 1.44, r = .08; s.moveTo(-L + r, z0); s.lineTo(L - r, z0); s.quadraticCurveTo(L, z0, L, z0 + r); s.lineTo(L, z1 - .25); s.quadraticCurveTo(L, z1, L - .25, z1); s.lineTo(-L + .25, z1); s.quadraticCurveTo(-L, z1, -L, z1 - .25); s.lineTo(-L, z0 + r); s.quadraticCurveTo(-L, z0, -L + r, z0);
    const fente = (x, z, l, p) => { const h = new T.Path(), q = Math.min(l, p) / 2; h.moveTo(x - l / 2 + q, z - p / 2); h.lineTo(x + l / 2 - q, z - p / 2); h.absarc(x + l / 2 - q, z - p / 2 + q, q, -Math.PI / 2, 0); h.lineTo(x + l / 2, z + p / 2 - q); h.absarc(x + l / 2 - q, z + p / 2 - q, q, 0, Math.PI / 2); h.lineTo(x - l / 2 + q, z + p / 2); h.absarc(x - l / 2 + q, z + p / 2 - q, q, Math.PI / 2, Math.PI); h.lineTo(x - l / 2, z - p / 2 + q); h.absarc(x - l / 2 + q, z - p / 2 + q, q, Math.PI, 1.5 * Math.PI); s.holes.push(h); };
    [-1, 1].forEach((i) => { fente(i * .36, .62, .05, .2); fente(i * .43, .15, .035, .22); fente(i * .43, -.28, .035, .18); fente(i * .15, .68, .16, .04); }); fente(0, -.02, .3, .04); fente(0, -.46, .3, .035);
    const acry = new T.ExtrudeGeometry(s, { depth: .026, bevelEnabled: true, bevelSize: .003, bevelThickness: .002, bevelSegments: 1, curveSegments: 8 }); acry.rotateX(Math.PI / 2); acry.translate(0, .03, 0);
    const plaque = new T.Mesh(acry, [new T.MeshPhysicalMaterial({ color: 0xd3e4de, roughness: .08, transparent: true, opacity: .5, clearcoat: 1, depthWrite: false }), new T.MeshPhysicalMaterial({ color: 0x8fb5aa, roughness: .2, transparent: true, opacity: .9 })]); plaque.userData.ombre = false; plaque.renderOrder = 1;
    const gp = new T.Group(); gp.add(plaque); const vis = []; [-1, 1].forEach((i) => { vis.push([i * .44, .03, .07], [i * .44, .03, .32]); [-1, 1].forEach((j) => vis.push([i * .135, .03, 1.2 + j * .11])); }); gp.add(Pieces.vis(a, { d: 3, l: 6, positions: vis })); poser('plaque', gp, [0, .44, 0], [0, .62, 0]);

    /* Carton plume blanc : la plateforme avant, dont le bout plonge. */
    const cp = new T.Group(), haut = new T.Shape(); haut.moveTo(-.5, 0); haut.lineTo(.5, 0); haut.lineTo(.5, .9); haut.lineTo(-.5, .9); haut.closePath();
    const f1 = new T.ExtrudeGeometry(haut, { depth: .046, bevelEnabled: true, bevelSize: .002, bevelThickness: .002, bevelSegments: 1 }); f1.rotateX(Math.PI / 2); f1.translate(0, .048, 0); cp.add(new T.Mesh(f1, [carton, tranche]));
    const nez = new T.Shape(); nez.moveTo(-.5, 0); nez.lineTo(.5, 0); nez.lineTo(.485, .3); nez.quadraticCurveTo(.47, .4, .36, .405); nez.lineTo(-.37, .395); nez.quadraticCurveTo(-.47, .39, -.485, .29); nez.closePath();
    const f2 = new T.ExtrudeGeometry(nez, { depth: .046, bevelEnabled: true, bevelSize: .002, bevelThickness: .002, bevelSegments: 1 }); f2.rotateX(Math.PI / 2); f2.translate(0, .048, 0); const n2 = new T.Mesh(f2, [carton, tranche]); n2.position.set(0, 0, .899); n2.rotation.x = .16; cp.add(n2); poser('carton', cp, [0, .47, .72], [0, 1, .12]);

    /* Cerveau, puissance, piles, interrupteur. */
    poser('mega', Pieces.arduinoMega(a, { entretoises: 8 }), [-.02, .47, -.24], [0, 1.5, -.25], [0, Math.PI, 0]);
    poser('l298n', Pieces.l298n(a, { entretoises: 5, cavaliers: false }), [0, .47, .31], [0, 1.18, 0]);
    poser('piles', Pieces.coupleurPiles(a, 4), [0, .52, 1.17], [0, 1.42, .16], [0, Math.PI, 0]);
    const it = new T.Group(), noir = a.mat.plastique(0x26292a), corps = boite(it, .15, .13, .19, noir, .02, .075, 0, .01); corps.name = 'corps'; boite(it, .02, .15, .21, noir, -.062, .075, 0, .008);
    const bs = new T.Shape(); bs.moveTo(-.082, 0); bs.lineTo(.082, 0); bs.lineTo(.078, .026); bs.quadraticCurveTo(0, .004, -.078, .012); bs.closePath(); const bg = new T.ExtrudeGeometry(bs, { depth: .1, bevelEnabled: true, bevelSize: .003, bevelThickness: .003, bevelSegments: 1 }); bg.translate(0, 0, -.05); bg.rotateX(Math.PI / 2); bg.rotateY(-Math.PI / 2); bg.rotateX(Math.PI / 2); const bas = new T.Mesh(bg, a.mat.plastique(0x1b1d1e, { roughness: .35 })); bas.rotation.set(0, 0, 0); bas.position.set(-.07, .075, 0); it.add(bas);
    [-1, 1].forEach((j) => boite(it, .06, .035, .008, a.mat.metal(0xc99a4c), .105, .075, j * .05, 0)); boite(it, .16, .05, .22, carton, .02, -.025, 0, .004); poser('inter', it, [-.375, .52, .465], [-.12, 1.02, 0]);

    /* Capteur de droite, sur son étagère de carton plume, broches vers le bas. */
    const cote = new T.Group(), us = Pieces.hcsr04(a, { broches: 'bas' }); us.rotation.y = -Math.PI / 2; us.position.set(-.2, -.036, 0); cote.add(us); boite(cote, .27, .05, .52, carton, -.145, .015, 0, .006); boite(cote, .42, .045, .26, tranche, .06, -.034, 0, .006); poser('cote', cote, [-.5, .44, .8], [-.62, .3, .1]); P.usCote = us;

    /* Servomoteur et capteur avant. */
    const tete = new T.Group(), sg = Pieces.sg90(a, { cable: false, palonnier: 'double' }); sg.position.x = -.055; tete.add(sg); const mat = new T.Group(); mat.position.set(.055, .041, 0); boite(mat, .56, .045, .25, carton, 0, .0245, .01, .006); [-1, 1].forEach((i) => boite(mat, .16, .03, .12, carton, i * .16, .06, .045, .006)); const ua = Pieces.hcsr04(a, { broches: 'haut' }); ua.position.set(0, .05, -.01); ua.rotation.x = -.12; mat.add(ua); sg.userData.palonnier.add(mat); mat.position.x = 0; poser('tete', tete, [0, .472, 1.83], [0, 1.72, .42], [.16, 0, 0]); P.usAvant = ua; P.servo = sg;

    /* ---------- Fils. Chaque point suit la pièce à laquelle il tient, un fil reste donc branché quand le robot s'ouvre. ---------- */
    racine.updateMatrixWorld(true); const inv = racine.matrixWorld.clone().invert(), fils = [], broches = new Map(), noeuds = [];
    const groupeDe = (o) => { while (o && !ecart.has(o)) o = o.parent; return o; };
    const bout = (nom, ancre, prise) => { const o = P[nom], A = ancre.isVector3 ? ancre : o.userData.ancres[ancre]; if (!A) { console.warn('ancre absente', nom, ancre); return null; } const p = A.clone().applyMatrix4(o.matrixWorld).applyMatrix4(inv), d = (ancre.isVector3 ? ancre.sens : o.userData.sens[ancre]).clone().transformDirection(o.matrixWorld).transformDirection(inv), g = groupeDe(o); if (prise) { if (!broches.has(g)) broches.set(g, []); broches.get(g).push([p.clone(), d.clone()]); p.addScaledVector(d, .136); } return { p, d, g }; };
    const fil = (de, vers, via, c, o) => { o = { r: .0068, prises: [1, 1], circuit: 'signal', ...o }; const A = bout(de[0], de[1], o.prises[0]), B = bout(vers[0], vers[1], o.prises[1]); if (A && B) fils.push({ A, B, via: via.map((v) => ({ p: V(v[0], v[1], v[2]), w: v[3] })), c: new T.Color(c), ...o }); };
    /* Place de chaque fil dans un toron. */
    const rang = (i, k) => { const q = i === 0 ? [0, 0] : [Math.cos((i - 1) * Math.PI / 3), Math.sin((i - 1) * Math.PI / 3)]; return [q[0] * .0165 * (k || 1), q[1] * .0165 * (k || 1)]; };

    /* Commandes du pont en H : le grand toron en arche des photos. */
    [['ENA', 'D2', GRIS], ['IN1', 'D3', BLEU], ['IN2', 'D4', VIOLET], ['IN3', 'D5', BLANC], ['IN4', 'D6', VERT], ['ENB', 'D7', JAUNE]].forEach(([m, d, c], i) => { const q = rang(i), e = (i - 2.5) * .03; fil(['l298n', m], ['mega', d], [[.06 + e * 1.6, 1.0 + (i % 3) * .05, .52 - i * .012, .15], [.05 + q[0], 1.29 + q[1], .3, .45], [.02 + q[0], 1.31 + q[1], .2, .55], [-.02 + e * 1.8, 1.08 + (i % 2) * .08, .02 - (i % 3) * .03, .85]], c); });
    noeuds.push({ p: V(.035, 1.302, .25), d: V(-.03, .02, -.1), g: [P.l298n, P.mega], w: .5, r: .037 });
    fil(['l298n', 'GND'], ['mega', 'GND3'], [[-.06, .66, .66, .1], [.24, .92, .5, .3], [.32, 1.02, .2, .6], [.2, .9, .04, .9]], NOIR, { prises: [0, 1], circuit: 'masse' });

    /* Capteur avant : violet, noir, blanc, gris, comme sur la photo de face. */
    [['GND', 'GND4', VIOLET, 'commande'], ['ECHO', 'D24', NOIR], ['TRIG', 'D22', BLANC], ['VCC', '5V2', GRIS, 'commande']].forEach(([m, d, c, z], i) => { const q = rang(i + 1), e = (i - 1.5) * .035; fil(['usAvant', m], ['mega', d], [[.05 - e * .5, 1.44 + (i % 2) * .05, 1.66, .06], [-.06 + e, 1.27 + (i % 3) * .03, 1.28, .3], [-.2 + q[0], 1.03 + q[1], .84, .5], [-.21 + q[0], 1.02 + q[1], .76, .52], [-.36 - i * .02, 1.03 - i * .03, .42, .75], [-.45 - i * .02, .99 - i * .04, .02, .92]], c, { circuit: z || 'signal' }); });
    noeuds.push({ p: V(-.205, 1.025, .8), d: V(-.01, -.01, -.1), g: [P.tete, P.mega], w: .51, r: .041 });

    /* Capteur de droite : les fils repassent sous l'étagère, puis remontent. */
    [['VCC', '5V3', BLANC, 'commande'], ['TRIG', 'D26', VIOLET], ['ECHO', 'D28', GRIS]].forEach(([m, d, c, z], i) => { const q = rang(i + 1); fil(['usCote', m], ['mega', d], [[-.69 - i * .012, .2 + i * .012, .66 - i * .02, .03], [-.62 - i * .02, .36, .47 - i * .015, .12], [-.52 + q[0], .74 + q[1], .36, .45], [-.51 + q[0], .82 + q[1], .3, .55], [-.5 - i * .015, .97 - i * .03, .06 - i * .03, .85]], c, { circuit: z || 'signal' }); });
    noeuds.push({ p: V(-.515, .78, .33), d: V(.01, .08, -.06), g: [P.cote, P.mega], w: .5, r: .035 });
    fil(['usCote', 'GND'], ['mega', 'GND5'], [[-.68, .2, .93, .02], [-.72, .27, 1.09, .06], [-.7, .55, 1.17, .15], [-.58, .86, 1.08, .35], [-.36, 1.02, .88, .5], [-.35, 1.07, .5, .7], [-.5, 1.0, -.04, .92]], NOIR, { circuit: 'commande' });

    /* Servomoteur : trois fils côte à côte. */
    [[MARRON, 'GND2', -1, 'commande'], [ROUGE, '5V', 0, 'commande'], [ORANGE, 'D9', 1]].forEach(([c, d, i, z]) => { const h = i * .0145, S = P.servo.userData.ancres.cable.clone(); S.y += h * .6; S.sens = P.servo.userData.sens.cable; P.servo.userData.ancres['s' + i] = S; P.servo.userData.sens['s' + i] = S.sens; fil(['servo', 's' + i], ['mega', d], [[.3, .53 + h, 1.82, .02], [.47 - Math.abs(h), .7 + h, 1.66, .1], [.44, .93 + h, 1.38, .25], [.22 + h * .4, 1.03 + h, 1.12, .4], [.1 + h, .99 + h * .5, .78, .55], [.2 + h * 3, .97, .36, .75], [i > 0 ? .16 : .3 + h * 3, i > 0 ? .95 : 1.0, i > 0 ? .1 : -.2, .92]], c, { prises: [0, 1], circuit: z || 'signal', r: .0076 }); });

    /* Puissance : piles, interrupteur, pont en H, moteurs. Section plus forte. */
    const cosse = (j) => { const v = V(.12, .075, j * .05); v.sens = V(1, 0, 0); return v; }, G = { r: .0095, prises: [0, 0], circuit: 'puissance' };
    fil(['piles', '+'], ['inter', cosse(1)], [[-.45, .62, 1.38, .02], [-.45, .55, 1.15, .1], [-.42, .53, .82, .3], [-.3, .53, .7, .6], [-.225, .56, .58, .9]], ROUGE, G);
    fil(['piles', '-'], ['l298n', 'GND'], [[-.44, .68, .84, .05], [-.3, .74, .74, .3], [-.13, .62, .68, .8]], NOIR, { ...G, circuit: 'masse' });
    fil(['inter', cosse(-1)], ['l298n', '12V'], [[-.225, .64, .47, .2], [-.19, .66, .56, .6], [-.14, .58, .575, .9]], ROUGE, G);
    [[-1, 'moteurD', 'OUT1', 'OUT2'], [1, 'moteurG', 'OUT4', 'OUT3']].forEach(([i, m, o1, o2]) => { [['+', o1, ORANGE, 0], ['-', o2, BLANC, 1]].forEach(([p, o, c, j]) => fil([m, p], ['l298n', o], [[i * (.39 - j * .04), .4, .62 + j * .03, .04], [i * (.36 - j * .012), .46, .66 - j * .03, .3], [i * (.265 - j * .012), .555, .56 - j * .05, .7]], c, G)); });

    /* Un seul maillage pour tous les fils : on n'en déplace que les sommets. */
    const N = 72, M = 7, nf = fils.length, pos = new Float32Array(nf * (N + 1) * M * 3), nor = new Float32Array(pos.length), cou = new Float32Array(pos.length), idx = []; fils.forEach((f, k) => { for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const o = k * (N + 1) * M, p = o + i * M + j, q = o + i * M + (j + 1) % M; idx.push(p, q, p + M, q, q + M, p + M); } });
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(nor, 3)); geo.setAttribute('color', new T.BufferAttribute(cou, 3)); geo.setIndex(idx);
    const maille = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, color: 0xd8d8d8 })); maille.frustumCulled = false; a.aj(maille, racine);
    /* Connecteurs Dupont, solidaires de leur pièce, et rubans de masquage autour des torons. */
    const gaine = new T.RoundedBoxGeometry(.025, .14, .025, 2, .0025), mg = a.mat.plastique(0x232627, { roughness: .6 }), m4 = new T.Matrix4(), qt = new T.Quaternion(), Y = V(0, 1, 0), I1 = V(1, 1, 1);
    broches.forEach((l, g) => { const gs = l.map(([p, d]) => gaine.clone().applyMatrix4(m4.compose(p.clone().addScaledVector(d, .07), qt.setFromUnitVectors(Y, d), I1))), u = T.mergeGeometries(gs); u.applyMatrix4(g.matrixWorld.clone().premultiply(inv).invert()); a.aj(new T.Mesh(u, mg), g); });
    const ruban = a.mat.mat(0xe6dcc0, { side: T.DoubleSide }); noeuds.forEach((n) => { const g = new T.Group(), c = new T.Mesh(new T.CylinderGeometry(n.r, n.r * .94, .085, 12), ruban), b = a.boite(.006, .08, .045, ruban, .002); c.scale.z = .8; b.position.x = n.r + .014; b.rotation.y = 1.3; g.add(c, b); n.o = g; n.d.normalize(); g.quaternion.setFromUnitVectors(Y, n.d); a.aj(g, racine); });

    const cp3 = [], t3 = V(), t4 = V(), nn = V(), bb = V(), e0 = V(), e1 = V(), ZERO = V(0, 0, 0); let ouverture = 0;
    const dec = (g, but) => but.copy(ecart.get(g).e).multiplyScalar(ouverture);
    function tendre() {
      fils.forEach((f, k) => {
        dec(f.A.g, e0); dec(f.B.g, e1); cp3.length = 0; const a0 = f.A.p.clone().add(e0), b0 = f.B.p.clone().add(e1); cp3.push(a0, a0.clone().addScaledVector(f.A.d, .035)); f.via.forEach((v) => cp3.push(v.p.clone().add(e0.clone().lerp(e1, v.w)))); cp3.push(b0.clone().addScaledVector(f.B.d, .035), b0);
        const c = new T.CatmullRomCurve3(cp3, false, 'centripetal'), P3 = c.getPoints(N); let o = k * (N + 1) * M * 3; nn.set(.3, .2, .9);
        for (let i = 0; i <= N; i++) { t3.copy(P3[Math.min(N, i + 1)]).sub(P3[Math.max(0, i - 1)]).normalize(); nn.addScaledVector(t3, -nn.dot(t3)).normalize(); bb.crossVectors(t3, nn); for (let j = 0; j < M; j++) { const w = j / M * 2 * Math.PI, x = Math.cos(w), y = Math.sin(w); t4.set(0, 0, 0).addScaledVector(nn, x).addScaledVector(bb, y); nor[o] = t4.x; nor[o + 1] = t4.y; nor[o + 2] = t4.z; pos[o] = P3[i].x + t4.x * f.r; pos[o + 1] = P3[i].y + t4.y * f.r; pos[o + 2] = P3[i].z + t4.z * f.r; o += 3; } }
      });
      geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true;
    }
    const CIRCUIT = { puissance: new T.Color(0xd2410e), commande: new T.Color(0x1d63d8), masse: new T.Color(0x2b2e2f), signal: new T.Color(0xb9beb9) };
    const peindre = (parCircuit) => { fils.forEach((f, k) => { const c = parCircuit ? CIRCUIT[f.circuit] : f.c; for (let i = k * (N + 1) * M * 3, n = i + (N + 1) * M * 3; i < n; i += 3) { cou[i] = c.r; cou[i + 1] = c.g; cou[i + 2] = c.b; } }); geo.attributes.color.needsUpdate = true; };
    const ouvrir = (k) => { ouverture = k; ecart.forEach((q, g) => g.position.copy(q.base).addScaledVector(q.e, k)); noeuds.forEach((n) => n.o.position.copy(n.p).add(dec(n.g[0], e0).clone().lerp(dec(n.g[1], e1), n.w))); tendre(); };
    peindre(false); ouvrir(0);
    return { racine, P, ouvrir, peindre, roueD: rd.userData.roue, roueG: rg.userData.roue, pivot: folle.userData.pivot, galet: folle.userData.roue, palonnier: sg.userData.palonnier, fils, ecart, CIRCUIT };
  }

  /* ---------- 3 a. Le robot en étages ---------- */
  Atelier.definir('suiveur-de-mur-eclate', function (a) {
    const R = construire(a), P = R.P, monde = a.groupe(R.racine); a.scene.add(monde); R.racine.position.z = -.7;
    a.sol({ opacite: .24 }); a.soleil({ pos: [2.2, 9, 3.4], cible: [0, 1.2, 0], etendue: 3.1, force: 2.1 }); a.scene.environmentIntensity = .66; a.scene.add(new T.HemisphereLight(0xffffff, 0xcfd2cc, .5));
    a.orbite({ cible: [0, 1.5, 0], az: -40, el: 15, dist: 7.6, largeur: a.hote.clientWidth < 640 ? 3.55 : 4.5, elMin: 5, elMax: 62 });

    /* Traits d'assemblage : ils relient chaque pièce à l'endroit où elle se pose. */
    const liens = [['roueD', [.12, .325, 0], [.42, 0, 0]], ['roueG', [-.12, .325, 0], [-.42, 0, 0]], ['plaque', [-.135, 0, 1.31], 'folle'], ['plaque', [.135, 0, 1.31], 'folle'], ['plaque', [-.44, 0, .19], 'moteurD'], ['plaque', [.44, 0, .19], 'moteurG'],
      ['carton', [-.42, 0, .3], 'plaque'], ['carton', [.42, 0, .3], 'plaque'], ['piles', [-.36, 0, .36], 'carton'], ['piles', [.36, 0, .36], 'carton'], ['mega', [.46, 0, .23], 'plaque'], ['mega', [-.46, 0, .23], 'plaque'], ['l298n', [.185, 0, -.185], 'plaque'], ['l298n', [-.185, 0, .185], 'plaque'], ['tete', [-.055, 0, 0], 'carton'], ['inter', [.02, -.05, 0], 'plaque'], ['cote', [.2, -.05, 0], 'plaque']], tp = new Float32Array(liens.length * 6);
    const traits = new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(tp, 3)), new T.LineBasicMaterial({ color: 0x171b18, transparent: true, opacity: .4 })); traits.frustumCulled = false; R.racine.add(traits);
    const relier = (k) => { liens.forEach(([p, l, vers], i) => { const g = P[p].isObject3D ? groupe(P[p]) : null, A = new T.Vector3(...l).applyEuler(g.rotation).add(g.position), B = A.clone(), q = R.ecart.get(g).e; if (typeof vers === 'string') { const e = R.ecart.get(groupe(P[vers])).e; B.x -= (q.x - e.x) * k; B.y -= (q.y - e.y) * k; B.z -= (q.z - e.z) * k; } else B.x -= q.x * k; tp.set([A.x, A.y, A.z, B.x, B.y, B.z], i * 6); }); traits.geometry.attributes.position.needsUpdate = true; traits.visible = k > .04; };
    const groupe = (o) => { while (o && !R.ecart.has(o)) o = o.parent; return o; };

    /* Noms des pièces et rôle de chacune, tels que dans le tableau du projet. */
    const ancre = (p, l) => { const o = new T.Object3D(); o.position.set(...l); P[p].add(o); return o; };
    const noms = [
      ['Capteur avant HC-SR04', 'Repère les obstacles', 'usAvant', [.225, .12, .02], 60, -40], ['Arduino Mega 2560', 'Exécute la boucle principale', 'mega', [.51, .1, .1], -40, -66],
      ['4 cellules LiPo en série', '3,7\u00a0V chacune, 14,8\u00a0V en tout', 'piles', [-.38, .06, -.36], 44, 44, .5], ['Pont en H L298N', 'Pilote les deux moteurs', 'l298n', [-.215, .1, -.1], -80, 0, .5],
      ['Capteur droit HC-SR04', 'Mesure la distance au mur', 'usCote', [0, -.02, 0], 44, 100], ['2 roues motrices', 'Entraînement différentiel', 'roueD', [.1, .05, 0], 0, 40], ['Roue folle', '', 'folle', [.09, .1, 0], 80, 20]
    ].map(([n, d, p, l, dx, dy, seuil]) => Object.assign(a.etiquette(n, ancre(p, l), { dx, dy, detail: d, min: 640 }), { seuil: seuil || 0, dx0: dx }));
    /* Les étiquettes de gauche s'alignent au plus près sur la marge de la page, et le robot se centre dans la largeur qui reste. */
    const pt = new T.Vector3(), vueP = a.hote.closest('.vue'), page = vueP && vueP.querySelector('.fiche'); let marge = 16; const bord = () => !page ? 26 : page.getBoundingClientRect().left + parseFloat(getComputedStyle(page).paddingLeft);

    const cle = document.createElement('ul'); cle.className = 'cle'; [['puissance', 'Puissance, 14,8\u00a0V'], ['commande', 'Alimentation de la commande'], ['signal', 'Signaux'], ['masse', 'Masse']].forEach(([c, t]) => { const l = document.createElement('li'), s = document.createElement('span'); s.style.background = '#' + R.CIRCUIT[c].getHexString(); l.append(s, t); cle.append(l); });
    let but = a.reduit ? 1 : 0, k = but, lance = a.reduit, attente = .7; const mettre = (v) => { k = v; R.ouvrir(v); relier(v); }; mettre(k);
    const c = a.curseur('Éclater', { min: 0, max: 100, pas: 1, valeur: 100, unite: '%' }, (v) => { lance = true; but = v / 100; if (a.reduit) mettre(but); });
    const s = a.segment('Câbles', [['reel', 'Couleurs réelles'], ['circuit', 'Par circuit']], 'reel', (v) => { R.peindre(v === 'circuit'); cle.classList.toggle('montre', v === 'circuit'); }); a.reglages.append(cle);
    return {
      /* À l'arrivée, le robot est entier, puis il s'ouvre une fois. */
      toujours(dt) { if (!lance) { attente -= dt; if (attente < 0) { lance = true; but = 1; } a.demander(); return; } if (Math.abs(but - k) > .0008) { mettre(a.vers(k, but, 4, dt)); a.demander(); } },
      avantRendu() { a.vue.cible.y = .62 + .98 * k; a.vue.placer(); a.scene.updateMatrixWorld(); a.camera.updateMatrixWorld(); noms.forEach((n) => { n.visible = k >= n.seuil; if (n.dx0 < 0 && a.L >= 640) { n.ancre.getWorldPosition(pt); a.projeter(pt, pt); n.o.dx = Math.min(-12, Math.max(n.dx0, marge + n.e.offsetWidth - pt.x)); } }); },
      taille(l, h) { marge = bord(); const d = Math.max(0, marge - 26) / 2; a.camera.setViewOffset(l, h, -d, 0, l, h); }, robot: R, cables: s, regler(v) { lance = true; but = v; c.regler(v * 100); mettre(v); a.demander(); }
    };
  });

  /* ---------- 3 b. L'arène ---------- */
  Atelier.definir('suiveur-de-mur-principale', function (a) {
    const enc = 0x171b18, rouille = 0xa63c08;
    a.sol({ opacite: .3, taille: 160 }); a.scene.environmentIntensity = .6; a.scene.add(new T.HemisphereLight(0xffffff, 0xf0b52c, 1.05));

    /* Repères au sol tous les 10 cm. */
    const cr = []; for (let i = -34; i <= 34; i++) for (let j = -22; j <= 22; j++) { const g = i % 5 || j % 5 ? .05 : .16; cr.push(i - g, .002, j, i + g, .002, j, i, .002, j - g, i, .002, j + g); }
    const gr = new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(cr, 3)), new T.LineBasicMaterial({ color: enc, transparent: true, opacity: .24 })); a.scene.add(gr);

    /* Murs : deux panneaux blancs en L, sur des pieds. */
    const blanc = a.mat.mat(0xd9d8d0), chant = a.mat.mat(0xb9b5a6), pied = a.mat.plastique(0x34393a), H = 1.15;
    MONDE.murs.forEach((m, k) => { const long = m.l > m.p, L = Math.max(m.l, m.p), n = 3, g = new T.Group(); for (let i = 0; i < n; i++) { const l = L / n - .012, b = a.boite(l, H, .3, blanc, .015); b.position.set(-L / 2 + (i + .5) * L / n, .05 + H / 2, 0); const c = a.boite(l - .03, .006, .27, chant, .002); c.position.set(b.position.x, .05 + H, 0); g.add(b, c); } for (let i = 0; i <= n; i++) { const p = a.boite(.34, .22, .62, pied, .03); p.position.set(Math.max(-L / 2 + .17, Math.min(L / 2 - .17, -L / 2 + i * L / n)), .11, 0); if (!(k && i === n)) g.add(p); } if (!long) g.rotation.y = -Math.PI / 2; g.position.set(m.x, 0, m.z); a.aj(g); });

    /* Obstacles : un carton fermé au ruban et une boîte à chaussures. */
    const papier = (fond, dessin) => a.texture(256, 256, (c, l, h) => { c.fillStyle = fond; c.fillRect(0, 0, l, h); const al = a.hasard(5); for (let i = 0; i < 420; i++) { c.fillStyle = 'rgba(70,40,10,' + (al() * .06) + ')'; c.fillRect(al() * l, al() * h, 1 + al() * 22, 1); } dessin(c, l, h); });
    const K1 = '#8f7550', face = papier(K1, (c, l) => { c.fillStyle = 'rgba(226,205,160,.75)'; c.fillRect(l * .43, 0, l * .14, 60); }), dessus = papier(K1, (c, l, h) => { c.fillStyle = 'rgba(60,35,10,.55)'; c.fillRect(0, h / 2 - 1, l, 2); c.fillStyle = 'rgba(226,205,160,.75)'; c.fillRect(0, h * .43, l, h * .14); }), flanc = papier(K1, () => {});
    const mk = (t) => a.mat.mat(0xe6e0d6, { map: t }), carton = new T.Mesh(new T.BoxGeometry(2.7, 1.7, 3), [mk(face), mk(face), mk(dessus), mk(flanc), mk(flanc), mk(flanc)]); carton.position.set(MONDE.carton.x, .85, MONDE.carton.z); a.aj(carton);
    const bc = new T.Group(), b1 = a.boite(1.84, .95, 3.34, a.mat.mat(0xd0cabb), .02), b2 = a.boite(1.9, .34, 3.4, a.mat.mat(0x1d3c3b), .025); b1.position.y = .475; b2.position.y = .98; bc.add(b1, b2); bc.position.set(MONDE.chaussures.x, 0, MONDE.chaussures.z); a.aj(bc);

    /* Le robot et sa simulation. */
    const S = creerSimu(4), R = construire(a); a.scene.add(R.racine);

    /* Cônes d'ultrasons : un secteur gradué tous les 5 cm, coupé à la distance mesurée. */
    const eventail = () => {
      const g = new T.CircleGeometry(9, 40, Math.PI / 2 - K.cone, 2 * K.cone); g.rotateX(Math.PI / 2);
      const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, extensions: { derivatives: true }, uniforms: { d: { value: 2 }, o: { value: 1 }, t: { value: 0 }, c: { value: new T.Color(enc) } }, vertexShader: 'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: 'uniform float d,o,t;uniform vec3 c;varying vec2 p;float trait(float x,float w){float f=fwidth(x);return 1.-smoothstep(w*f,(w+1.)*f,abs(x));}void main(){float r=length(p);if(r>d)discard;float w=abs(atan(p.x,p.y))-' + K.cone.toFixed(5) + ';float a=.13;float q=abs(fract(r/.5+.5)-.5)*.5,f=fwidth(r);a=max(a,.36*(1.-smoothstep(.4*f,1.4*f,q))*step(.3,r));a=max(a,.75*trait(r-d+fwidth(r)*1.5,1.6)*step(d,6.9));a=max(a,.5*trait(w*r,.8));a=max(a,.7*(1.-smoothstep(1.*f,2.*f,abs(r-t))));a*=smoothstep(.1,.3,r)*(d>6.9?1.-smoothstep(3.,7.,r):1.);gl_FragColor=vec4(c,a*o);\n#include <colorspace_fragment>\n}' });
      const e = new T.Mesh(g, m); e.userData.ombre = false; e.renderOrder = 3; R.racine.add(e); return { e, u: m.uniforms, d: 2, o: 1 };
    };
    const fa = eventail(), fc = eventail(); fa.e.position.set(0, .93, K.tete[1]); fc.e.position.set(K.cote[0], .56, K.cote[1]); fc.e.rotation.y = -Math.PI / 2;

    /* Trace au sol, une par loi de commande : on peut comparer les deux passages. */
    const NT = 1500, trace = (c) => { const g = new T.BufferGeometry(), p = new Float32Array(NT * 6), q = new Float32Array(NT * 2), ix = []; for (let i = 0; i < NT - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('q', new T.BufferAttribute(q, 1)); g.setIndex(ix); const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { c: { value: new T.Color(c) }, o: { value: 1 } }, vertexShader: 'attribute float q;varying float v;void main(){v=q;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 c;uniform float o;varying float v;void main(){gl_FragColor=vec4(c,v*o);\n#include <colorspace_fragment>\n}' }), o = new T.Mesh(g, m); o.frustumCulled = false; o.userData.ombre = false; o.renderOrder = 2; a.scene.add(o); return { g, p, q, m, pts: [], sale: false }; };
    const traces = { seuils: trace(rouille), pid: trace(enc) };
    const tracer = () => { const t = traces[S.mode], P = t.pts, d = P[P.length - 1]; if (d && Math.hypot(S.x - d[0], S.z - d[1]) < .07) return; P.push([S.x, S.z]); if (P.length > NT) P.shift(); t.sale = true; };
    let largeurT = .055;
    const poserTraces = () => { for (const k in traces) { const t = traces[k], P = t.pts, n = P.length; if (!t.sale || n < 2) continue; t.sale = false; for (let i = 0; i < NT; i++) { const j = Math.min(i, n - 1), A = P[Math.max(0, j - 1)], B = P[Math.min(n - 1, j + 1)], dx = B[0] - A[0], dz = B[1] - A[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l * largeurT, nz = dx / l * largeurT; t.p.set([P[j][0] + nx, .006, P[j][1] + nz, P[j][0] - nx, .006, P[j][1] - nz], i * 6); const v = i < n ? Math.min(1, (i + 1) / 260) : 0; t.q[i * 2] = t.q[i * 2 + 1] = v; } t.g.attributes.position.needsUpdate = t.g.attributes.q.needsUpdate = true; } };

    /* Soleil qui suit le robot, calé sur la grille de la carte d'ombre pour que les bords ne tremblent pas. */
    const soleil = a.soleil({ pos: [-3.4, 8, 4.6], cible: [0, 0, 0], etendue: 4, force: 1.9 }), dir = soleil.position.clone(), D = dir.clone().normalize(), Ux = new T.Vector3(0, 1, 0).cross(D).normalize(), Uy = D.clone().cross(Ux), but = V(0, 0, 0);
    const eclairer = (x, z, e) => { const c = soleil.shadow.camera; if (c.right !== e || c.far !== 60) { c.left = c.bottom = -e; c.right = c.top = e; c.near = .1; c.far = 60; soleil.shadow.normalBias = e / 2048 * 3; c.updateProjectionMatrix(); } const p = 2 * e / 2048; but.set(x, 0, z); const u = Math.round(but.dot(Ux) / p) * p, v = Math.round(but.dot(Uy) / p) * p, w = but.dot(D); but.set(0, 0, 0).addScaledVector(Ux, u).addScaledVector(Uy, v).addScaledVector(D, w); soleil.target.position.copy(but); soleil.position.copy(but).addScaledVector(D, 24); };

    /* Caméra : elle précède le robot, un peu sur sa gauche. Elle vise entre le robot et le mur, assez bas pour que le haut du mur reste dans l'image. */
    const SERRE = a.hote.clientWidth < 640, EL = SERRE ? 33 : 23, DIST = 6.6, LARG = SERRE ? 4.15 : 4.6, VISEE = SERRE ? .75 : .72;
    const vue = a.orbite({ cible: [0, VISEE, 0], az: 0, el: EL, dist: DIST, largeur: LARG, elMin: 10, elMax: 87 }); let plan = 0, butPlan = 0, capL = null, azL = 0, elL = EL; const suivi = V(0, VISEE, 0);
    const AVANCE = 52, cadrer = (dt, sec) => {
      const av = SERRE ? .75 : 1.2, dr = SERRE ? .8 : .45, vx = (c) => S.x + Math.sin(c) * av - Math.cos(c) * dr, vz = (c) => S.z + Math.cos(c) * av + Math.sin(c) * dr;
      if (capL == null) { capL = S.cap; suivi.set(vx(capL), VISEE, vz(capL)); vue.az = capL * 180 / Math.PI + AVANCE; }
      const avant = capL; capL = a.vers(capL, S.cap, .9, dt); suivi.x = a.vers(suivi.x, vx(capL), 4, dt); suivi.z = a.vers(suivi.z, vz(capL), 4, dt);
      if (plan !== butPlan || sec) { const p0 = plan; plan = sec ? butPlan : Math.max(0, Math.min(1, plan + Math.sign(butPlan - plan) * dt / 1.1)); const e = a.doux(plan), e0 = a.doux(p0); if (e0 === 0 && e > 0) { azL = vue.az; elL = vue.el; } if (e === 0) capL = S.cap; const az1 = a.etroit ? 90 : 0, cible = az1 + 360 * Math.round((azL - az1) / 360); if (butPlan === 1) { vue.az = azL + (cible - azL) * e; vue.el = elL + (86 - elL) * e; } else { const az2 = capL * 180 / Math.PI + AVANCE, q = az2 + 360 * Math.round((vue.az - az2) / 360); vue.az = q + (vue.az - q) * (e0 ? e / e0 : 0); vue.el = EL + (vue.el - EL) * (e0 ? e / e0 : 0); } vue.dist = DIST + (45 - DIST) * e; vue.largeur = LARG + ((a.etroit ? 26 : 31) - LARG) * e; largeurT = .055 + .05 * e; traces.seuils.sale = traces.pid.sale = true; vue.elMin = 10 + 40 * e; }
      else if (!plan) vue.az += (capL - avant) * 180 / Math.PI;
      const e = a.doux(plan); vue.cible.set(suivi.x * (1 - e), VISEE * (1 - e), suivi.z * (1 - e) - .7 * e); eclairer(vue.cible.x, vue.cible.z, plan > .02 ? 17 : 6); vue.placer();
    };

    /* Réglages et mesures. */
    const loi = a.segment('Suivi du mur', [['seuils', 'Seuils (mon prototype)'], ['pid', 'PID (la suite)']], 'seuils', (v) => { S.regler(v); graphe.changer(v); eclaircir(); });
    a.segment('Vue', [['suivre', 'Suivre'], ['plan', 'Plan']], 'suivre', (v) => { butPlan = v === 'plan' ? 1 : 0; if (a.enPause) { cadrer(1 / 60, true); poserTraces(); cote.visible = !butPlan && !S.sourd && S.mesure < 6; } });
    const dDist = a.donnee('Distance à droite', 7), dZig = a.donnee('Amplitude sur 6 s', 7), dEtat = a.donnee('Décision', 15);
    const eclaircir = () => { for (const k in traces) traces[k].m.uniforms.o.value = k === S.mode ? .95 : .42; }; eclaircir();
    const cote = a.etiquette('0', V(0, 0, 0), { dx: 0, dy: 0, trait: false, classe: 'etiq--cote' });

    const graphe = tracerGraphe(a, S), hist = []; let dernierG = 0, dernierT = -1, reste = 0;
    const NOMS = { 'Tout droit': 'Tout droit', 'Trop près': "S’écarte", 'Trop loin': 'Se rapproche', 'Esquive': 'Esquive', 'Esquive, écho parasite': 'Fausse alerte', 'Cherche le mur': 'Se rapproche', 'Correction PID': 'Correction PID' };
    const simuler = (dt) => { reste += dt; const h = 1 / 120; while (reste >= h) { S.pas(h); reste -= h; if (S.tirs !== dernierT) { dernierT = S.tirs; hist.push([S.t, S.reel(), S.mesure, S.filtre, S.sourd, S.mode]); if (hist.length > 700) hist.shift(); graphe.mesure(S); } } tracer(); };
    for (let i = 0; i < 60 * 89; i++) simuler(1 / 60);

    const placer = (dt) => {
      R.racine.position.set(S.x, 0, S.z); R.racine.rotation.y = S.cap; R.roueG.rotation.x = S.rg; R.roueD.rotation.x = -S.rd;
      /* La roulette s'aligne sur la vitesse de son point d'attache. */
      const vx = -S.w * 1.2, vz = S.v || .001; if (Math.hypot(vx, vz) > .15) { const w = Math.atan2(vx, vz), d = Math.atan2(Math.sin(w - R.pivot.rotation.y), Math.cos(w - R.pivot.rotation.y)); R.pivot.rotation.y += d * Math.min(1, dt * 9); } R.galet.rotation.x += Math.hypot(vx, vz) / .125 * dt;
      const vis = S.sourd ? 0 : 1, alerte = S.t - S.alerte < .4, ph = (S.t * 1.9) % 1; [[fa, Math.min(S.mode === 'pid' ? S.brutA : S.avant, tirer(...S.capteur(K.tete), S.cap)), alerte ? 1 : vis], [fc, Math.min(S.mesure, S.reel()), vis]].forEach(([f, d, vis]) => { f.d = Math.min(d, a.vers(f.d, Math.min(d, 7), 26, dt)); f.o = a.vers(f.o, vis, 16, dt); f.u.d.value = f.d; f.u.o.value = f.o; f.u.t.value = ph * f.d; f.e.visible = f.o > .02; });
      fa.u.c.value.set(S.fantome || S.etat.startsWith('Esquive') ? 0xb02a08 : enc);
      const [x, z] = S.capteur([K.cote[0] - fc.d * .5, K.cote[1]]); cote.ancre.set(x, .56, z); cote.visible = !S.sourd && S.mesure < 6 && plan < .5; if (cote.visible) cote.texte(a.nombre(S.mesure * 10, 0) + '\u00a0cm');
      cadrer(dt); poserTraces();
    };
    const lire = () => {
      dDist(S.sourd ? '\u2013' : S.mesure > 20 ? 'hors portée' : a.nombre(S.mesure * 10, 1) + '\u00a0cm'); dEtat(NOMS[S.etat] || S.etat); let mi = 1e9, ma = -1e9, n = 0; for (let i = hist.length - 1; i >= 0 && S.t - hist[i][0] < 6; i--) { const h = hist[i]; if (h[5] !== S.mode || h[1] > 3.4) break; mi = Math.min(mi, h[1]); ma = Math.max(ma, h[1]); n = S.t - h[0]; } dZig(n > 2.5 ? a.nombre((ma - mi) * 10, 1) + '\u00a0cm' : '\u2013'); graphe.dessiner(S);
    };
    placer(1 / 60); lire(); dernierG = 0;
    return { pas(dt) { simuler(dt); placer(dt); dernierG += dt; if (dernierG > .06) { dernierG = 0; lire(); } }, detruire() { graphe.detruire(); }, S, R, loi, vue };
  });

  /* Graphique en direct : distance au mur sur les 20 dernières secondes, avec les deux seuils ou la consigne. */
  function tracerGraphe(a, S) {
    const NS = 'http://www.w3.org/2000/svg', hote = document.getElementById('suiveur-graphe'), M = [], DUREE = 20, MAX = 4.5, vide = { mesure() {}, dessiner() {}, changer() {}, detruire() {} }; if (!hote) return vide;
    hote.textContent = ''; const svg = document.createElementNS(NS, 'svg'), el = (t, o, p) => { const e = document.createElementNS(NS, t); for (const k in o) e.setAttribute(k, o[k]); (p || svg).append(e); return e; }; hote.append(svg);
    const fond = el('g', {}), bande = el('rect', { fill: 'currentColor', opacity: .1 }), lignes = el('g', {}), sourds = el('g', {}), cadre = el('clipPath', { id: 'suiveur-cadre' }), rect = el('rect', {}, cadre), courbes = el('g', { 'clip-path': 'url(#suiveur-cadre)', fill: 'none', 'stroke-linejoin': 'round' }), brut = el('path', { stroke: 'currentColor', 'stroke-width': 1, opacity: .4 }, courbes), trait = el('path', { 'stroke-width': 2.25 }, courbes), point = el('circle', { r: 4 }), textes = el('g', {}); let L = 0, H = 190, g = 46, d = 118, h = 12, b = 26;
    const X = (t) => g + (L - g - d) * (1 - (S.t - t) / DUREE), Y = (v) => h + (H - h - b) * (1 - Math.min(v, MAX) / MAX), txt = (s, x, y, o) => { const t = el('text', { x, y, ...o }, textes); t.textContent = s; return t; };
    const habiller = () => {
      L = hote.clientWidth; if (!L) return; const petit = L < 560; d = petit ? 104 : 124; g = petit ? 52 : 46; svg.setAttribute('viewBox', `0 0 ${L} ${H}`); svg.style.height = H + 'px'; fond.textContent = lignes.textContent = textes.textContent = ''; for (const [k, v] of [['x', g], ['y', 0], ['width', L - g - d], ['height', H - b]]) rect.setAttribute(k, v);
      [0, 2, 4].forEach((v) => { el('line', { x1: g, x2: L - d, y1: Y(v), y2: Y(v), stroke: 'currentColor', opacity: v ? .16 : .6 }, fond); txt(v * 10 + (v === 4 ? '\u00a0cm' : ''), g - 8, Y(v) + 4.5, { 'text-anchor': 'end' }); });
      [20, 10, 0].forEach((s) => txt(s ? '\u2212' + s + '\u00a0s' : petit ? '0\u00a0s' : 'maintenant', X(S.t - s), H - 6, { 'text-anchor': s === 20 ? 'start' : s ? 'middle' : 'end' }));
      const pid = S.mode === 'pid', bornes = pid ? [K.consigne] : [K.pres, K.loin]; bande.setAttribute('opacity', pid ? 0 : .1); if (!pid) { bande.setAttribute('x', g); bande.setAttribute('width', L - g - d); bande.setAttribute('y', Y(K.loin)); bande.setAttribute('height', Y(K.pres) - Y(K.loin)); }
      bornes.forEach((v, i) => { el('line', { x1: g, x2: L - d, y1: Y(v), y2: Y(v), stroke: 'currentColor', 'stroke-dasharray': '5 4', opacity: .8 }, lignes); txt((pid ? 'consigne ' : i ? 'trop loin ' : 'trop près ') + a.nombre(v * 10, 0), L - d + 10, Y(v) + (pid ? 4.5 : i ? -1 : 11)); });
      const c = pid ? '#171b18' : '#a63c08'; trait.setAttribute('stroke', c); point.setAttribute('fill', c);
    };
    const obs = new ResizeObserver(() => { habiller(); api.dessiner(S); }); obs.observe(hote); let dernier = null;
    const api = {
      mesure(s) { M.push([s.t, s.mesure, s.filtre, s.sourd, s.mode]); while (M.length && s.t - M[0][0] > DUREE + 1) M.shift(); dernier = M[M.length - 1]; },
      dessiner() { if (!L) return; let p = '', q = '', leve = true, haut = true, s0 = null; sourds.textContent = ''; const sourd = (t1) => { const x0 = Math.max(g, X(s0)), x1 = Math.min(L - d, X(t1)); s0 = null; if (x1 - x0 < 3) return; el('rect', { x: x0, y: h, width: x1 - x0, height: H - h - b, fill: 'currentColor', opacity: .09 }, sourds); if (x1 - x0 > 52) { const t = el('text', { x: (x0 + x1) / 2, y: H - b - 9, 'text-anchor': 'middle' }, sourds); t.textContent = 'esquive'; } }; for (const m of M) { if (m[3] && s0 == null) s0 = m[0]; else if (!m[3] && s0 != null) sourd(m[0]); const v = m[2], ok = v < MAX; if (!ok) { leve = true; } else { p += (leve ? 'M' : 'L') + X(m[0]).toFixed(1) + ' ' + Y(v).toFixed(1); leve = false; } if (m[4] === 'pid' && m[1] < MAX) { q += (haut ? 'M' : 'L') + X(m[0]).toFixed(1) + ' ' + Y(m[1]).toFixed(1); haut = false; } else haut = true; if (m[3]) leve = true; } if (s0 != null) sourd(S.t); trait.setAttribute('d', p); brut.setAttribute('d', q); const v = dernier && dernier[2]; if (v < MAX && !S.sourd) { point.setAttribute('cx', X(S.t)); point.setAttribute('cy', Y(v)); point.style.display = ''; } else point.style.display = 'none'; },
      changer() { habiller(); api.dessiner(); }, detruire() { obs.disconnect(); hote.textContent = ''; }
    };
    habiller(); return api;
  }

  /* ---------- 4. Les quatre cas, vus de dessus. Le mur et les seuils se prolongent d'un dessin à l'autre. ---------- */
  function dessinerCas() {
    const zone = document.getElementById('suiveur-cas'); if (!zone || zone.dataset.fait) return; zone.dataset.fait = 1;
    const robot = (x, y, r) => `<g transform="translate(${x} ${y}) rotate(${r})"><rect class="plein" x="-24" y="-31" width="36" height="13" rx="3"/><rect class="plein" x="-24" y="18" width="36" height="13" rx="3"/><path class="corps" d="M-30-19H20L62-15Q70-14 70-7V7Q70 14 62 15L20 19H-30z"/><path class="corps" d="M18-14H48V14H18z"/><path class="plein" d="M60-12h9v9h-9zM60 3h9v9h-9zM22 19h9v9h-9zM34 19h9v9h-9z"/></g>`;
    const fleche = (d, x, y, r) => `<path class="va" d="${d}"/><path class="pointe" d="M0 0l-15-8v16z" transform="translate(${x} ${y}) rotate(${r})"/>`;
    const mesure = (x, y) => `<path class="mesure" d="M${x} ${y}V210M${x - 6} 210h12"/>`;
    const cas = {
      obstacle: '<path class="mesure" d="M146 92H238"/>' + robot(76, 92, 0) + '<rect class="corps" x="238" y="58" width="52" height="136"/><path class="corps" d="M264 58v136"/>' + fleche('M150 78C178 74 190 58 191 36', 191, 22, -88),
      pres: mesure(121, 158) + robot(92, 133, -9) + fleche('M174 117C206 110 232 97 254 77', 266, 65, -44),
      droit: mesure(124, 122) + robot(92, 94, 0) + fleche('M174 94H252', 268, 94, 0),
      loin: mesure(121, 80) + robot(92, 50, 9) + fleche('M174 66C206 73 232 86 254 106', 266, 118, 44)
    };
    zone.querySelectorAll('[data-cas]').forEach((c, i) => { const h = document.createElement('div'); h.innerHTML = `<svg viewBox="0 0 320 224" aria-hidden="true"><path class="seuil" d="M0 108H320M0 134H320"/><rect class="mur" x="0" y="210" width="320" height="14"/>${cas[c.dataset.cas]}</svg>`; c.prepend(h.firstChild); });
  }
  dessinerCas(); document.addEventListener('vue', dessinerCas);
})();
