/* Coffre-fort à badge et mot de passe.
   Scène 1 : le coffre de la photo. Le programme du rapport y tourne pour de bon, écrit comme une coroutine : chaque delay() de l'Arduino devient une attente.
   Scène 2 : le montage à plat, câblé selon les broches du programme.
   Unité : 1 = 100 mm. L'identifiant du badge et le vrai mot de passe ne figurent nulle part. */
(function () {
  'use strict';
  const CODE = '2580', SVG = 'http://www.w3.org/2000/svg', $ = (s) => document.querySelector('[data-vue="coffre-fort"] ' + s);
  const svg = (tag, attrs, parent, texte) => { const e = document.createElementNS(SVG, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (texte != null) e.textContent = texte; if (parent) parent.append(e); return e; };

  /* Lignes du programme, recopiées des captures du rapport. */
  const EXTRAITS = {
    veille: [[62, 'if (rfid.PICC_IsNewCardPresent())'], [64, 'if (rfid.PICC_ReadCardSerial())'], [68, 'if (rfid.uid.uidByte[i] != bonUID[i])'], [72, 'if (refus == 0) // UID accepté'], [95, 'if(Hack == false){']],
    lecture: [[74, 'rfid.PICC_HaltA();'], [75, 'rfid.PCD_StopCrypto1();'], [76, 'Hack = false;'], [77, 'lcd.display();'], [78, 'lcd.backlight();']],
    alarme: [[84, 'tone(A0,3000);'], [85, 'digitalWrite(A3,HIGH);'], [86, 'delay(5000);'], [87, 'noTone(A0);'], [88, 'digitalWrite(A3,LOW);']],
    saisie: [[95, 'if(Hack == false){'], [96, 'char customKey = keypad.getKey();'], [146, "if (customKey == '*') {"], [163, 'mpc += "*";'], [164, 'lcd.print(mpc);']],
    ouvert: [[177, 'if (motPasseConcatener == motPasse) {'], [179, 'myservo.write(110);'], [180, 'digitalWrite(A2,HIGH);'], [183, 'lcd.print("     BIENVENUE");'], [186, 'estMotPasseTrouver = true;']],
    refus: [[196, 'digitalWrite(A3,HIGH);'], [197, 'tone(A0,3000);'], [199, 'lcd.print("  Mot de passe");'], [201, 'lcd.print("   incorrect");'], [206, 'motPasseConcatener = "";']],
    efface: [[136, 'lcd.print("  Mot de passe ");'], [138, 'lcd.print("     efface ");'], [139, 'delay(1000);'], [141, 'motPasseConcatener = "";'], [142, 'mpc="";']],
    fermeture: [[108, 'myservo.write(0);'], [111, 'lcd.print("   Fermeture ");'], [113, 'lcd.print("     en cours ");'], [117, 'delay(500);'], [130, 'estMotPasseTrouver = false;']]
  };
  /* Lignes absentes dans chacune des versions d'avant correction. */
  const RETIREES = { finale: [], fige: [74, 75], sansbadge: [76, 95], clair: [163, 164] };

  /* ---------- Machine à états, dessinée à côté du coffre ---------- */
  function machine() {
    const hote = $('#coffre-machine'), liste = $('#coffre-code'), vars = {}; document.querySelectorAll('[data-vue="coffre-fort"] [data-var]').forEach((e) => { vars[e.dataset.var] = e; });
    const N = {}; let etat = '', extrait = '', version = 'finale', ligne = 0;
    if (hote) {
      hote.textContent = ''; const s = svg('svg', { viewBox: '0 0 368 322', role: 'img', 'aria-label': 'Machine à états du programme. Écran éteint, puis saisie du code, puis coffre ouvert, puis fermeture et retour à la saisie. Trois écarts : badge refusé, code refusé, code effacé.' }, hote);
      const d = svg('defs', {}, s), m = svg('marker', { id: 'coffre-fleche', viewBox: '0 0 8 8', refX: 7, refY: 4, markerWidth: 8, markerHeight: 8, orient: 'auto-start-reverse' }, d); svg('path', { d: 'M1 1l6 3-6 3', class: 'pointe' }, m);
      const fil = (c, x, y, t, a, retour) => { svg('path', { d: c, class: 'fil', 'marker-end': 'url(#coffre-fleche)', ...(retour ? { 'marker-start': 'url(#coffre-fleche)' } : {}) }, s); if (t) svg('text', { x, y, class: 'cond', 'text-anchor': a || 'start' }, s, t); };
      const boite = (id, x, y, l, t) => { const g = svg('g', { class: 'etat' }, s); svg('rect', { x, y, width: l, height: 38, rx: 3 }, g); svg('text', { x: x + l / 2, y: y + 24, 'text-anchor': 'middle' }, g, t); N[id] = g; };
      fil('M100 39V93', 108, 71, 'bon badge'); fil('M100 133V187', 108, 165, '* et bon code'); fil('M100 227V281', 108, 259, '#');
      fil('M28 300H12V113H26', 0, 0); fil('M172 12H236', 204, 0); fil('M238 28H174', 0, 0);
      fil('M174 106C200 106 200 82 236 82', 0, 0, '', '', true); fil('M174 122C200 122 200 146 236 146', 0, 0, '', '', true);
      svg('text', { x: 205, y: 48, class: 'cond', 'text-anchor': 'middle' }, s, 'autre');
      boite('veille', 28, 1, 144, 'Écran éteint'); boite('saisie', 28, 95, 144, 'Saisie du code'); boite('ouvert', 28, 189, 144, 'Coffre ouvert'); boite('fermeture', 28, 283, 144, 'Fermeture');
      boite('alarme', 238, 1, 128, 'Badge refusé'); boite('refus', 238, 64, 128, 'Code refusé'); boite('efface', 238, 128, 128, 'Code effacé');
    }
    const poser = () => { if (!liste) return; liste.textContent = ''; EXTRAITS[extrait].forEach(([n, t]) => { const li = document.createElement('li'), b = document.createElement('b'), c = document.createElement('code'); b.textContent = n; c.textContent = t; li.append(b, c); li.dataset.n = n; if (RETIREES[version].includes(n)) li.className = 'retiree'; liste.append(li); }); };
    return {
      montrer(e, x, n) {
        if (e !== etat) { etat = e; for (const k in N) N[k].classList.toggle('actif', k === e); }
        if (x !== extrait) { extrait = x; ligne = 0; poser(); }
        if (RETIREES[version].includes(n)) n = 0;
        if (n !== ligne && liste) { ligne = n; [...liste.children].forEach((li) => { +li.dataset.n === n ? li.setAttribute('aria-current', 'true') : li.removeAttribute('aria-current'); }); }
      },
      version(v) { version = v; if (extrait) { poser(); ligne = 0; } },
      ecrire(k, v) { if (vars[k] && vars[k].textContent !== v) vars[k].textContent = v; }
    };
  }

  /* ---------- Scène 1 : le coffre ---------- */
  Atelier.definir('coffre-fort-principale', function (a) {
    const T = a.T, P = window.Pieces, rad = Math.PI / 180, L = 3.5, H = 1.5, D = 2.3, zF = D / 2, hP = 1.42;
    const V3 = (x, y, z) => new T.Vector3(x, y, z);

    /* Matières : papier noir mat sur carton, tranche claire, intérieur en carton clair. */
    const alea = a.hasard(7), grain = a.texture(512, 512, (x, l, h) => { x.fillStyle = '#808080'; x.fillRect(0, 0, l, h); for (let i = 0; i < 5200; i++) { const v = 108 + alea() * 40 | 0; x.strokeStyle = `rgba(${v},${v},${v},.5)`; x.lineWidth = .8; const u = alea() * l, w = alea() * h, t = alea() * 6.3, r = 3 + alea() * 9; x.beginPath(); x.moveTo(u, w); x.lineTo(u + Math.cos(t) * r, w + Math.sin(t) * r); x.stroke(); } });
    grain.colorSpace = T.NoColorSpace; grain.wrapS = grain.wrapT = T.RepeatWrapping;
    const onde = a.texture(512, 512, (x, l, h) => { x.fillStyle = '#b3ae9f'; x.fillRect(0, 0, l, h); for (let i = 0; i < 64; i++) { x.fillStyle = `rgba(92,84,66,${.03 + alea() * .03})`; x.fillRect(0, i * 8, l, 3); } for (let i = 0; i < 1600; i++) { x.fillStyle = `rgba(${alea() > .5 ? '96,86,66' : '240,236,224'},.14)`; x.fillRect(alea() * l, alea() * h, 1 + alea() * 5, 1); } });
    /* Papier : très légères nuances, sans quoi l'aplat noir paraît irréel */
    const papier = a.texture(512, 512, (x, l, h) => { x.fillStyle = '#e4e4e4'; x.fillRect(0, 0, l, h); x.filter = 'blur(26px)'; for (let i = 0; i < 46; i++) { const v = alea() > .5 ? 255 : 190; x.fillStyle = `rgba(${v},${v},${v},.34)`; x.beginPath(); x.ellipse(alea() * l, alea() * h, 20 + alea() * 70, 14 + alea() * 40, alea() * 3, 0, 7); x.fill(); } x.filter = 'none'; for (let i = 0; i < 2600; i++) { x.fillStyle = alea() > .5 ? 'rgba(255,255,255,.12)' : 'rgba(120,120,120,.12)'; x.fillRect(alea() * l, alea() * h, 1 + alea() * 2, 1); } });
    const noir = a.mat.mat(0x34353a, { map: papier, roughness: .82, bumpMap: grain, bumpScale: .6 }), kraft = a.mat.mat(0xffffff, { map: onde, roughness: .95 }), noirUni = a.mat.mat(0x2e2f34, { roughness: .82 }), tranche = a.mat.mat(0xd9d2c0), acier = a.mat.metal(0xaeb4b6, { roughness: .34 }), bois = a.mat.mat(0xd0a96c, { roughness: .7 });

    /* Panneau : âme claire prise entre une peau noire dehors et une peau claire dedans. axe : sens de l'épaisseur, dehors : +1 ou -1. */
    const panneau = (g, l, h, p, x, y, z, axe, dehors) => {
      const e = { x: l, y: h, z: p }[axe], pose = (t, k, m, r) => { const s = { l, h, p }, n = { x: 'l', y: 'h', z: 'p' }[axe]; s[n] = t; if (r) ['l', 'h', 'p'].forEach((q) => { if (q !== n) s[q] -= r; }); const b = a.boite(s.l, s.h, s.p, m, r ? 0 : Math.min(.006, t * .4)); b.position.set(x, y, z); b.position[axe] += k * dehors; g.add(b); };
      pose(e * .34, e * .33, noir); pose(e * .4, -.0 * e, tranche, .008); pose(e * .34, -e * .33, kraft);
    };
    const coffre = new T.Group(), ep = .06;
    panneau(coffre, L - 2 * ep, ep, D - .1, 0, ep / 2, 0, 'y', -1);
    panneau(coffre, ep, H, D, -L / 2 + ep / 2, H / 2, 0, 'x', -1); panneau(coffre, ep, H, D, L / 2 - ep / 2, H / 2, 0, 'x', 1);
    panneau(coffre, L - 2 * ep, H, ep, 0, H / 2, -zF + ep / 2, 'z', -1);
    /* Feuillure : la porte vient buter dessous le couvercle */
    const linteau = a.boite(L - .1, .14, .05, noir, .006); linteau.position.set(0, H - .07, zF - .07); coffre.add(linteau);
    [-1, 1].forEach((s) => panneau(coffre, .25, hP, ep, s * (L / 2 - .125), .012 + hP / 2, zF + .001, 'z', 1));
    /* Butée du verrou, derrière le montant gauche */
    const butee = a.boite(.14, .3, .16, bois, .006); butee.position.set(-L / 2 + .18, .72, zF - .12); coffre.add(butee);
    /* Couvercle débordant et sa retombée */
    const cv = new T.Group(); coffre.add(cv); panneau(cv, L + .13, .055, D + .13, 0, H + .0275, .02, 'y', 1);
    [[L + .14, .115, .045, 0, H, zF + .078], [.03, .1, D + .1, -L / 2 - .056, H + .003, .015], [.03, .1, D + .1, L / 2 + .056, H + .003, .015]].forEach(([l, h, p, x, y, z]) => { const b = a.boite(l, h, p, noir, .008); b.position.set(x, y, z); cv.add(b); });
    const yC = H + .055, xR = .78, zR = -.12; const fente = a.boite(.5, .004, .085, a.mat.mat(0x060606), 0); fente.position.set(xR, yC, zR); cv.add(fente);
    const bord = a.boite(.5, .006, .008, tranche, 0); bord.position.set(xR, yC, zR + .044); cv.add(bord);
    a.aj(coffre);

    /* Porte : pivote autour de la charnière de droite. Repère local : x de -2.985 (libre) à 0 (charnière), z = 0 sur la face avant. */
    const porte = new T.Group(); porte.position.set(L / 2 - .25, 0, zF + ep / 2 + .001); const lP = L - .5; panneau(porte, lP - .02, hP, ep, -lP / 2, .012 + hP / 2, -ep / 2, 'z', 1);
    const px = (f) => -lP + f * lP, py = (f) => .012 + hP * (1 - f);
    const lcd = P.lcd1602(a, { allume: false }); lcd.rotation.x = Math.PI / 2; lcd.position.set(px(.713), py(.166), -.071); porte.add(lcd);
    const cadre = a.boite(.735, .265, .006, a.mat.mat(0x0a0a0b), .002); cadre.position.set(px(.713), py(.166) + .006, .001); porte.add(cadre);
    const clavier = P.clavier4x4(a); clavier.rotation.x = Math.PI / 2; clavier.position.set(px(.722), py(.665), .0); porte.add(clavier);
    /* Trois carrés translucides, une LED derrière chacun : verte, rouge, jaune */
    const LEDS = [[.651, 0x19c354, 'A2'], [.713, 0xff2a1c, 'A3'], [.775, 0xffb400, 'A1']].map(([f, c]) => { const m = a.mat.plastique(0xd6d6cd, { roughness: .6, emissive: c, emissiveIntensity: 0 }), b = a.boite(.068, .068, .014, m, .006); b.position.set(px(f), py(.3), .004); porte.add(b); const l = P.led(a, c, { pattes: 8 }); l.rotation.x = Math.PI / 2; l.position.set(px(f), py(.3), -.225); porte.add(l); return { m, l, c: new T.Color(c), v: -1 }; });
    /* Volant : disque noir, chant clair, huit chevilles de bois aux angles de la photo */
    const volant = new T.Group(); volant.position.set(px(.256), py(.53), 0); porte.add(volant);
    const moyeu = a.cyl(.11, .04, noirUni, 'z'); moyeu.position.z = .02; const chant = a.cyl(.212, .08, tranche, 'z', 64); chant.position.z = .078; const disque = a.cyl(.216, .012, noirUni, 'z', 64); disque.position.z = .122; const bande = new T.Mesh(new T.CylinderGeometry(.215, .215, .05, 64, 1, true), noirUni); bande.rotation.x = Math.PI / 2; bande.position.z = .066; volant.add(moyeu, chant, disque, bande);
    const chevilles = [117, 74, 29, -13, -61, -104, -156, 157].map((d, i) => { const g = new T.RoundedBoxGeometry(.17, .034, .034, 2, .005); g.rotateX((i % 3 - 1) * .2); g.translate(.275, 0, .078); g.rotateZ(d * rad); return g; }); volant.add(new T.Mesh(T.mergeGeometries(chevilles), bois));
    /* Charnière : axe et trois nœuds en acier */
    const axeC = a.cyl(.011, 1.36, acier); axeC.position.set(L / 2 - .25, .71, zF + ep + .008); coffre.add(axeC); [[1.3, .2], [1.085, .19], [.88, .18], [.3, .2]].forEach(([y, h]) => { const c = a.cyl(.024, h, acier); c.position.set(L / 2 - .25, y, zF + ep + .008); coffre.add(c); a.aj(c, coffre); });

    /* Dos de la porte : module I2C de l'écran, servomoteur du verrou, nappe du clavier */
    const pcb = a.mat.plastique(0x14304f, { roughness: .45 }), puce = a.mat.plastique(0x17191b), dore = a.mat.metal(0xc9a75a);
    const moduleI2C = (g, x, y, z, s) => { const m = new T.Group(); const c = a.boite(.415, .19, .016, pcb, .004); m.add(c); const u = a.boite(.1, .075, .02, puce, .003); u.position.set(.02, 0, .016); m.add(u); const t = a.boite(.065, .065, .045, a.mat.plastique(0x2a62c9), .004); t.position.set(-.12, .02, .028); m.add(t); const v = a.cyl(.02, .012, dore, 'z', 20); v.position.set(-.12, .02, .053); m.add(v); const b = a.boite(.025, .104, .025, puce, .002); b.position.set(.2, 0, .02); m.add(b); for (let i = 0; i < 4; i++) { const p = a.boite(.085, .007, .007, dore, 0); p.position.set(.24, (i - 1.5) * .0254, .02); m.add(p); } m.position.set(x, y, z); m.rotation.y = s; g.add(m); return m; };
    moduleI2C(porte, px(.713) - .08, py(.166) + .05, -.1, Math.PI);
    const servo = P.sg90(a, { palonnier: 'simple', cable: false }); servo.rotation.set(-Math.PI / 2, 0, 0); servo.position.set(-lP + .14, .72, -ep); porte.add(servo); const palonnier = servo.userData.palonnier;
    const patte = a.boite(.1, .5, .012, a.mat.metal(0x8d9496), .003); patte.position.set(-lP + .14, .72, -.066); porte.add(patte);
    const kr = (p) => V3(p[0], p[1], p[2]);
    const fils = P.faisceau(a, [
      [[V3(px(.713) - .31, py(.166) + .012, -.12), V3(-1.35, 1.02, -.14), V3(-.75, .82, -.11), V3(-.1, .74, -.09)], 0x2f7bd0], [[V3(px(.713) - .31, py(.166) + .037, -.12), V3(-1.38, 1.0, -.13), V3(-.75, .8, -.1), V3(-.1, .725, -.09)], 0x3aa35c],
      [[V3(px(.713) - .31, py(.166) + .062, -.12), V3(-1.41, .99, -.12), V3(-.75, .78, -.1), V3(-.1, .71, -.09)], 0xc93a33], [[V3(px(.713) - .31, py(.166) + .087, -.12), V3(-1.44, .97, -.12), V3(-.75, .76, -.1), V3(-.1, .695, -.09)], 0x1c1d1f],
      ...LEDS.map((q, i) => [[V3(px([.651, .713, .775][i]), py(.3), -.225), V3(px([.651, .713, .775][i]) + .05, .9, -.14), V3(-.4, .7 - i * .012, -.1), V3(-.1, .68 - i * .012, -.09)], [0x3aa35c, 0xd4562a, 0xe3d9c8][i], { sortie: [0, 0, -1] }]),
      [[V3(-lP + .14, .56, -.12), V3(-lP + .3, .4, -.09), V3(-1.9, .3, -.075), V3(-.9, .42, -.08), V3(-.1, .66, -.09)], 0xe08a1e], [[V3(-lP + .15, .56, -.13), V3(-lP + .32, .38, -.09), V3(-1.9, .28, -.075), V3(-.9, .4, -.08), V3(-.1, .645, -.09)], 0xc43328], [[V3(-lP + .16, .56, -.14), V3(-lP + .34, .36, -.09), V3(-1.9, .26, -.075), V3(-.9, .38, -.08), V3(-.1, .63, -.09)], 0x6a3b22]
    ], { bouts: 'nu', r: .75 }); porte.add(fils);
    const fenteC = a.boite(.03, .25, .004, a.mat.mat(0x0b0b0c), 0); fenteC.position.set(px(.722) + .015, .3, -ep - .001); porte.add(fenteC);
    const nap = P.nappe(a, [V3(px(.722) + .015, .3, -.035), V3(px(.722) + .04, .3, -.078), V3(-.62, .3, -.09), V3(-.36, .42, -.1), V3(-.1, .58, -.09)], { largeur: 20, couleur: 0x2b2d31, axe: [0, 1, 0] }); porte.add(nap);
    const serre = a.boite(.05, .24, .05, a.mat.plastique(0x1b1c1e), .008); serre.position.set(-.1, .67, -.08); porte.add(serre);
    a.aj(porte);

    /* Intérieur : la carte Uno et la plaque d'essai au fond à droite, le reste du volume est libre */
    const uno = P.arduinoUno(a, { entretoises: 6 }); uno.position.set(.98, ep, -.5); uno.rotation.y = Math.PI / 2; a.aj(uno);
    const plaque = P.breadboard(a); plaque.position.set(.2, ep, -.62); plaque.rotation.y = Math.PI / 2; a.aj(plaque);
    const bz = P.buzzer(a, { pattes: 2 }); bz.position.copy(P.prise(plaque, plaque.userData.trou(9, 'c'))); bz.position.y -= .02; a.aj(bz);
    const lecteur = P.rc522(a); { const m = new T.Matrix4().makeBasis(V3(0, 1, 0), V3(0, 0, 1), V3(1, 0, 0)); lecteur.quaternion.setFromRotationMatrix(m); lecteur.position.set(xR, yC + .06, zR - .02); } a.aj(lecteur);
    const pr = (o, n) => P.prise(o, n), tr = (c, r) => P.prise(plaque, plaque.userData.trou(c, r));
    a.aj(P.faisceau(a, [[[pr(lecteur, 'SDA'), pr(uno, 'D10')], 0x46b06a], [[pr(lecteur, 'SCK'), pr(uno, 'D13')], 0x8c9296], [[pr(lecteur, 'MOSI'), pr(uno, 'D11')], 0x6a48c8], [[pr(lecteur, 'MISO'), pr(uno, 'D12')], 0x8a5a34], [[pr(lecteur, 'RST'), pr(uno, 'D9')], 0xe79a1f], [[pr(lecteur, 'GND'), tr(3, '-2')], 0x1c1d1f]], { bouts: ['femelle', 'male'], tension: .55 }));
    a.aj(P.faisceau(a, [[[pr(uno, '5V'), tr(1, '+2')], 0xc93a33], [[pr(uno, 'GND1'), tr(2, '-2')], 0x1c1d1f], [[pr(uno, 'A0'), tr(10, 'a')], 0xe8c22a], [[pr(uno, 'A2'), tr(17, 'a')], 0x3aa35c], [[pr(uno, 'A3'), tr(20, 'a')], 0xd4562a], [[pr(uno, 'A1'), tr(23, 'a')], 0xe3d9c8]], { bouts: 'male', tension: .5 }));

    /* Gaine entre la porte et le fond : suit la porte */
    const gA = V3(), gB = V3(1.36, .13, .1), mGaine = a.mat.caoutchouc(); let gaine = null;
    const tendre = () => { porte.updateMatrixWorld(); porte.localToWorld(gA.set(-.08, .67, -.1)); const b = V3(-.02, .6, -.16); porte.localToWorld(b); const c = new T.CubicBezierCurve3(gA, b, V3(1.44, .2, .62), gB), g = new T.TubeGeometry(c, 28, .034, 8); if (gaine) { gaine.geometry.dispose(); gaine.geometry = g; } else { gaine = new T.Mesh(g, mGaine); a.aj(gaine); } };
    tendre();
    a.aj(P.faisceau(a, [['D2', 0x3f86d8], ['D3', 0xe0e0da], ['D4', 0x7a50b8], ['D5', 0x3aa35c], ['D6', 0xe08a1e], ['D7', 0xe8c22a]].map(([n, c], i) => [[pr(uno, n), V3(1.32, .34 + i * .012, -.28 + i * .02), V3(1.36, .16, .02), gB.clone().add(V3((i - 2.5) * .008, 0, -.02))], c]), { bouts: ['male', 'nu'] }));

    /* Badges posés sur le couvercle */
    const badge = P.badgeRfid(a), jeton = P.jetonRfid(a), poses = [[badge, V3(-.38, yC + .001, .42), -.32], [jeton, V3(-1.13, yC + .001, .56), .5]].map(([o, p, ry]) => { o.position.copy(p); o.rotation.set(0, ry, 0); a.aj(o); return { o, p: p.clone(), q: o.quaternion.clone(), k: 0, but: 0 }; });
    const face = new T.Quaternion().setFromEuler(new T.Euler(Math.PI / 2 - .1, 0, 0)), devant = V3(xR + .02, yC + .31, zR + .13), haut = V3(0, 0, 0);

    /* Lumières */
    a.soleil({ pos: [-2.7, 6.8, 6.2], cible: [.3, .6, .5], etendue: 3.7, force: 3.5 }); a.scene.environmentIntensity = .5; a.sol({ opacite: .2 });
    /* Ombre de contact, floue, au pied des parois */
    const pied = a.texture(256, 192, (x, l, h) => { x.filter = 'blur(9px)'; x.fillStyle = 'rgba(16,14,10,.62)'; x.fillRect(l * .13, h * .15, l * .74, h * .7); }), tapis = new T.Mesh(new T.PlaneGeometry(L / .74, D / .7), new T.MeshBasicMaterial({ map: pied, transparent: true, depthWrite: false, toneMapped: false })); tapis.rotation.x = -Math.PI / 2; tapis.position.y = .002; tapis.userData.ombre = false; a.scene.add(tapis);
    const tapisP = new T.Mesh(new T.PlaneGeometry(lP / .74, .34), tapis.material); tapisP.rotation.x = -Math.PI / 2; tapisP.position.set(-lP / 2, .003, -ep / 2); tapisP.userData.ombre = false; tapisP.renderOrder = 1; porte.add(tapisP);
    const lampe = new T.PointLight(0xfff1dc, 0, 5, 1.4); lampe.position.set(-.3, 1.15, .55); a.scene.add(lampe);

    /* ---------- Le programme du rapport ---------- */
    const m = machine(); let version = 'finale', hack, trouve, concat, mpc, carte = null, allume = false, l1 = '', l2 = '', servoBut = 0, servoA = 0, freq = 0, porteBut = 0, porteP = 0, etat = 'veille', ex = 'veille', touchesLues = [], attente = 0, prog, eclair = 0;
    const ecran = (p, q) => { l1 = p; l2 = q; lcd.userData.ecrire(allume ? p : '', allume ? q : ''); }, eclairer = (v) => { allume = v; lcd.userData.allumer(v); ecran(l1, l2); };
    const leds = (v, r, j) => [v, r, j].forEach((x, i) => { const l = LEDS[i]; if (l.v === x) return; l.v = x; l.m.emissiveIntensity = x ? 1.25 : 0; l.m.color.set(x ? 0x2a2a28 : 0xd6d6cd); l.l.userData.allumer(!!x); });
    const ligne = (n, e, x) => { etat = e || etat; ex = x || ex; m.montrer(etat, ex, n); };
    const vider = () => { touchesLues.length = 0; };
    function* programme() {
      servoBut = 0; hack = version !== 'sansbadge'; trouve = false; concat = ''; mpc = ''; carte = null; vider(); leds(0, 0, 0); freq = 0; l1 = l2 = ''; eclairer(false); ligne(62, 'veille', 'veille');
      for (;;) {
        if (carte) {
          const bon = carte === 'bon'; carte = null; const avant = etat; for (const n of [62, 64, 68, 72]) { ligne(n, null, 'veille'); yield 130; }
          if (bon) {
            for (const n of [74, 75, 76, 77, 78]) { ligne(n, null, 'lecture'); if (n === 76) hack = false; if (n === 78) eclairer(true); if (!(RETIREES[version].includes(n))) yield 130; }
            if (version === 'fige') { ecran('  Entrer votre  ', '  mot de passe  '); ligne(0, 'saisie', 'lecture'); for (;;) { vider(); yield 60; } }
            if (avant === 'ouvert') { etat = 'ouvert'; ex = 'ouvert'; }
          } else {
            leds(0, 1, 0); freq = 3000; ligne(84, 'alarme', 'alarme'); yield 160; ligne(85); yield 160; ligne(86); yield 5000; freq = 0; ligne(87); yield 120; leds(0, 0, 0); ligne(88); yield 120; vider(); etat = avant; ex = avant; if (avant === 'veille') ligne(62, 'veille', 'veille');
          }
        }
        if (hack) { if (touchesLues.length) { vider(); ligne(95, 'veille', 'veille'); yield 700; ligne(62); } yield 16; continue; }
        if (!concat.length && !trouve) { ecran('  Entrer votre  ', '  mot de passe  '); ligne(96, 'saisie', 'saisie'); }
        const t = touchesLues.shift(); if (!t) { yield 16; continue; }
        if (t === '#') {
          if (concat === CODE) {
            servoBut = 0; ecran('   Fermeture ', '     en cours '); ligne(108, 'fermeture', 'fermeture'); leds(1, 1, 1); yield 250; ligne(111); yield 250; leds(0, 0, 0); ligne(113); yield 500; leds(1, 1, 1); ligne(117); yield 500; leds(0, 0, 0); trouve = false; ligne(130); yield 1000;
          } else { ecran('  Mot de passe ', '     efface '); ligne(136, 'efface', 'efface'); yield 200; ligne(138); yield 200; ligne(139); yield 600; }
          concat = mpc = ''; vider();
        } else if (!trouve) {
          if (t === '*') {
            ligne(146, 'saisie', 'saisie'); yield 160;
            if (concat === CODE) {
              ligne(177, 'ouvert', 'ouvert'); yield 160; servoBut = 110; ligne(179); yield 220; leds(1, 0, 0); ligne(180); yield 120; ecran('     BIENVENUE', '     MONSIEUR'); trouve = true; freq = 500; ligne(183); yield 1000; freq = 0; ligne(186); porteBut = 1; yield 1500; leds(0, 0, 0); vider();
            } else { leds(0, 1, 0); freq = 3000; ecran('  Mot de passe', '   incorrect'); ligne(196, 'refus', 'refus'); yield 250; ligne(199); yield 250; ligne(201); yield 200; leds(0, 0, 0); freq = 0; ligne(206); yield 100; concat = mpc = ''; vider(); }
          } else {
            concat += t;
            if (concat.length > 15) { concat = mpc = ''; leds(0, 1, 0); yield 700; leds(0, 0, 0); } else { mpc += '*'; ligne(163, 'saisie', 'saisie'); ecran('Mot de passe : ', version === 'clair' ? concat : mpc); freq = 4000; yield 100; freq = 0; ligne(164); yield 60; }
          }
        }
      }
    }
    const redemarrer = () => { prog = programme(); attente = 0; porteBut = 0; };
    redemarrer();

    /* ---------- Son : le signal carré de tone(), coupé par défaut ---------- */
    let son = false, ctx = null, osc = null, gain = null, jouee = 0;
    const sonner = () => { const f = son && !a.enPause ? freq : 0; if (f === jouee || !ctx) return; jouee = f; gain.gain.setTargetAtTime(f ? .025 : 0, ctx.currentTime, .004); if (f) osc.frequency.setValueAtTime(f, ctx.currentTime); };

    /* ---------- Gestes ---------- */
    let geste = -99, demo = null, demoAttente = 1, libre = false, figer = false, file = null;
    const vivant = () => { if (a.enPause) a.pause(false); };
    const presenter = (i) => { if (poses.some((p) => p.but || p.k > .01) || carte) return; poses[i].but = 1; };
    const frapper = (t) => { if (porteP > .02 || porteBut) { if (t === '#') { porteBut = 0; file = '#'; } return; } clavier.userData.enfoncer(t); if (touchesLues.length < 2) touchesLues.push(t); };
    /* On reprend la main pendant la démonstration : les chiffres qu'elle avait tapés sont oubliés. */
    const main = (f) => { vivant(); figer = false; geste = a.t; if (demo && etat === 'saisie' && !trouve) { concat = mpc = ''; vider(); } demo = null; f(); };
    function* ouverture() { yield 700; presenter(0); while (hack) yield 50; yield 1100; for (const t of CODE) { frapper(t); yield 480; } yield 350; frapper('*'); while (!porteBut) yield 50; yield 5200; frapper('#'); while (etat !== 'saisie') yield 50; }
    function* vitrine() { for (;;) { yield 1700; yield* ouverture(); yield 1500; for (const t of '147') { frapper(t); yield 460; } yield 300; frapper('*'); yield 2600; redemarrer(); yield 900; } }
    /* Une démonstration par version d'avant correction */
    const DEMOS = {
      finale: function* () { yield* ouverture(); },
      fige: function* () { yield 500; presenter(0); while (hack) yield 50; yield 1400; for (;;) { for (const t of CODE + '*') { frapper(t); yield 520; } yield 1600; } },
      sansbadge: function* () { yield 900; for (const t of CODE) { frapper(t); yield 520; } yield 350; frapper('*'); },
      clair: function* () { yield 500; presenter(0); while (hack) yield 50; yield 1100; for (const t of CODE) { frapper(t); yield 620; } }
    };
    const jouer = (g) => { vivant(); figer = false; redemarrer(); demo = g; demoAttente = 0; geste = a.t; };

    const bBadge = a.bouton('Présenter le badge', () => main(() => { if (porteP > .5) frapper('#'); else presenter(0); }));
    a.bouton('Badge inconnu', () => main(() => presenter(1)));
    a.bouton('Voir une ouverture', () => { if (version !== 'finale') { version = 'finale'; choixV.choisir('finale', true); m.version(version); } jouer(ouverture()); });
    a.bouton('Son', (v) => { son = v; if (v && !ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ctx = new C(); osc = ctx.createOscillator(); gain = ctx.createGain(); osc.type = 'square'; gain.gain.value = 0; osc.connect(gain).connect(ctx.destination); osc.start(); } if (ctx) v ? ctx.resume() : ctx.suspend(); }, { actif: false });
    const choixV = a.segment('Version du programme', [['finale', 'Corrigée'], ['fige', 'Figée'], ['sansbadge', 'Sans badge'], ['clair', 'En clair']], version, (v) => { version = v; m.version(v); jouer(DEMOS[v]()); });

    /* Clavier 3D : on vise la touche la plus proche, toute la surface répond. */
    const zone = new T.Mesh(new T.PlaneGeometry(.6, .6), new T.MeshBasicMaterial()); zone.visible = false; zone.rotation.x = -Math.PI / 2; zone.position.set(0, .03, -.015); clavier.add(zone);
    const quelle = new T.Vector3(); a.clic([zone], (o, i) => { zone.worldToLocal(quelle.copy(i.point)); const c = Math.max(0, Math.min(3, Math.floor((quelle.x + .288) / .144))), r = Math.max(0, Math.min(3, Math.floor((.292 - quelle.y) / .146))); main(() => frapper('123A456B789C*0#D'[r * 4 + c])); });
    a.clic([badge], () => main(() => presenter(0))); a.clic([jeton], () => main(() => presenter(1)));
    a.ecoute(document, 'keydown', (e) => {
      const r = a.hote.getBoundingClientRect(), vu = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0); if (vu < r.height * .4 || (document.activeElement && document.activeElement.matches('input,textarea,select')) || e.metaKey) return;
      const k = e.key.toUpperCase(), surLien = document.activeElement && document.activeElement.matches('a,button'), t = /^[0-9A-D*#]$/.test(k) && !(e.ctrlKey && !e.altKey) ? k : !surLien && k === 'ENTER' ? '*' : k === 'BACKSPACE' ? '#' : null; if (!t) return; e.preventDefault(); main(() => frapper(t));
    });

    /* ---------- Étiquettes ---------- */
    const E = [
      ['veille', a.etiquette('Lecteur RC522', V3(xR + .1, yC + .32, zR), { dx: 70, dy: -34, min: 640 })], ['veille', a.etiquette('Bon badge', badge, { dx: -30, dy: -94, min: 640 })], ['veille', a.etiquette('Badge inconnu', jeton, { dx: -84, dy: -90, min: 640 })],
      ['ouvert', a.etiquette('Arduino Uno', V3(.98, .28, -.5), { dx: 40, dy: -196, min: 700 })], ['ouvert', a.etiquette('Verrou\u00a0: servomoteur', servo, { dx: -90, dy: 104, min: 700 })], ['ouvert', a.etiquette("Dos de l’écran", lcd, { dx: 40, dy: -104, min: 700 })]
    ];

    /* ---------- Caméra : elle s'approche pour la saisie, recule pour l'ouverture ---------- */
    const vueDe = () => {
      const e = a.etroit;
      if (servoBut || porteP > .5) return a.L < 900 ? { c: [1.05, .55, 1.1], az: -4, el: 22, d: 9, l: 6.6 } : { c: [.98, .52, .9], az: -15, el: 21, d: 9.1, l: 6.2 };
      if (!figer && (!hack && allume || version === 'sansbadge')) return e ? { c: [.655, .735, zF], az: 0, el: 6, d: 2.5, l: 1.02 } : { c: [.06, .8, .6], az: -14, el: 14, d: 6, l: 4.1 };
      return e ? { c: [0, .8, .3], az: -20, el: 19, d: 6, l: 4.65 } : { c: [.02, .86, 0], az: -24, el: 19, d: 7.6, l: 5 };
    };
    { const v = vueDe(); a.orbite({ cible: v.c, az: v.az, el: v.el, dist: v.d, largeur: v.l, amplitude: 62, elMin: 8, elMax: 55 }); a.vue.az = v.az; }
    let phase = '', camK = 1; const cib = V3();
    const cadrer = (dt) => {
      const v = vueDe(), id = v.az + '/' + v.d; if (id !== phase) { phase = id; libre = false; camK = 0; } if (a.aGlisse) libre = true; camK = Math.min(1, camK + dt / .9); const k = 1 - Math.exp(-dt * 3.4 * a.doux(camK));
      a.vue.cible.lerp(cib.set(...v.c), k); a.vue.dist += (v.d - a.vue.dist) * k; a.vue.largeur += (v.l - a.vue.largeur) * k; if (!libre) { a.vue.az += (v.az - a.vue.az) * k; a.vue.el += (v.el - a.vue.el) * k; }
    };

    const poserBadge = (p, dt) => {
      const vit = p.but ? 1.15 : .95; p.k = Math.max(0, Math.min(1, p.k + (p.but ? 1 : -1) * dt * vit)); if (p.but && p.k >= 1) { p.tenu = (p.tenu || 0) + dt; if (p.tenu > .12 && !p.lu) { p.lu = true; carte = p === poses[0] ? 'bon' : 'inconnu'; } if (p.tenu > 1) { p.but = 0; p.tenu = 0; p.lu = false; } }
      const s = a.doux(p.k), h = Math.sin(Math.PI * Math.min(1, s)) * .28; p.o.position.lerpVectors(p.p, devant, s); p.o.position.y += h; p.o.quaternion.slerpQuaternions(p.q, face, a.doux(Math.max(0, (s - .15) / .85)));
    };
    const appliquer = (dt) => {
      poses.forEach((p) => { if (p.but || p.k > 0) poserBadge(p, dt); });
      servoA += Math.max(-dt * 520, Math.min(dt * 520, servoBut - servoA)); palonnier.rotation.y = Math.PI - servoA * rad;
      const vP = porteBut ? 1 / 1.7 : 1 / 1.1, av = porteP; porteP = Math.max(0, Math.min(1, porteP + (porteBut ? 1 : -1) * dt * vP)); if (av !== porteP) { porte.rotation.y = a.doux(porteP) * 128 * rad; lampe.intensity = a.doux(porteP) * 2.6; tendre(); }
      if (file && porteP === 0) { const t = file; file = null; clavier.userData.enfoncer(t); touchesLues.push(t); }
      E.forEach(([q, e]) => { e.visible = q === 'ouvert' ? porteP > .97 : porteP === 0 && !allume && version !== 'sansbadge' && poses.every((p) => p.k === 0); });
      const t = porteP > .5 ? 'Refermer le coffre' : 'Présenter le badge'; if (bBadge.textContent !== t) bBadge.textContent = t;
      m.ecrire('hack', version === 'sansbadge' ? 'absent' : String(!!hack)); m.ecrire('mpc', version === 'clair' ? 'absent' : '"' + mpc + '"'); m.ecrire('servo', Math.round(servoA) + '°'); m.ecrire('buzzer', freq ? a.nombre(freq) + ' Hz' : 'muet'); sonner();
    };
    const executer = (dt) => { attente -= dt * 1000; let n = 0; while (attente <= 0 && n++ < 40) attente += prog.next().value || 16; };

    /* Sans mouvement, ou pour une image fixe : l'état de la photo, coffre entier et écran allumé. */
    const poserPhoto = () => { demo = null; figer = true; redemarrer(); prog.next(); hack = false; eclairer(true); };
    if (a.reduit) poserPhoto();
    else demo = vitrine();
    return {
      pas(dt, t) {
        if (demo) { demoAttente -= dt * 1000; let n = 0; while (demo && demoAttente <= 0 && n++ < 20) { const r = demo.next(); if (r.done) { demo = null; geste = t; } else demoAttente += r.value; } }
        else if (!figer && t - geste > 28) { if (version !== 'finale') { version = 'finale'; choixV.choisir('finale', true); m.version(version); } if (porteP > 0) porteBut = 0; else { redemarrer(); demo = vitrine(); demoAttente = 2500; } }
        executer(dt); appliquer(dt); cadrer(dt);
      },
      detruire() { if (ctx) ctx.close(); },
      etat: () => ({ etat, l1, l2, allume, hack, concat, mpc, servo: servoA, porte: porteP, version, geste, t: a.t, demo: !!demo }), frapper: (t) => main(() => frapper(t)), presenter: (i) => main(() => presenter(i)), jouer: () => jouer(ouverture()), photo() { poserPhoto(); a.sauter(3); a.pause(true); }, rejouer(v) { choixV.choisir(v); }
    };
  });

  /* ---------- Scène 2 : le montage à plat ---------- */
  Atelier.definir('coffre-fort-montage', function (a) {
    const T = a.T, P = window.Pieces, V3 = (x, y, z) => new T.Vector3(x, y, z), PI = Math.PI;
    const poser = (o, x, y, z, ry) => { o.position.set(x, y, z); o.rotation.y = ry || 0; return a.aj(o); }, sens = (v, x, y, z) => { v.sens = V3(x, y, z); return v; };
    const noir = a.mat.plastique(0x1a1c1e), dore = a.mat.metal(0xc9a75a), laiton = a.mat.metal(0xcaa85c, { roughness: .4 });

    const uno = poser(P.arduinoUno(a, { entretoises: 5 }), 0, 0, .1), plaque = poser(P.breadboard(a), -.42, 0, 1.16);
    const lecteur = poser(P.rc522(a, { entretoises: 4 }), -1.16, 0, -.72, PI);
    const clavier = poser(P.clavier4x4(a, { nappe: [[0, .4 / 100, .375], [0, .05, .43], [0, .055, .5], [0, .013, .57]] }), .24, 0, -1.72);
    /* Écran sur quatre colonnettes, module I2C soudé dessous */
    const lcd = new T.Group(), dalle = P.lcd1602(a, { l1: '  Entrer votre  ', l2: '  mot de passe  ' }); dalle.position.y = .13; lcd.add(dalle); dalle.userData.trous.forEach((t) => { const c = a.cyl(.026, .13, laiton, 'y', 6); c.position.set(t.x, .065, t.z); const v = a.cyl(.03, .018, a.mat.metal(0xb4babc), 'y', 20); v.position.set(t.x, .155, t.z); lcd.add(c, v); });
    { const c = a.boite(.415, .016, .19, a.mat.plastique(0x14304f), .003); c.position.set(-.13, .09, -.065); const b = a.boite(.026, .026, .104, noir, .002); b.position.set(-.33, .07, -.065); lcd.add(c, b); for (let i = 0; i < 4; i++) { const q = a.boite(.09, .007, .007, dore, 0); q.position.set(-.38, .07, -.065 + (i - 1.5) * .0254); lcd.add(q); } }
    const brI2C = (i) => P.prise(lcd, sens(V3(-.4, .07, -.065 + (i - 1.5) * .0254), -1, 0, 0)); poser(lcd, 1.42, 0, -.42);
    const servo = poser(P.sg90(a, { palonnier: 'croix', cable: [[-.114, .03, 0], [-.22, .022, .03], [-.34, .016, .02], [-.46, .016, 0]] }), 1.42, 0, 1.12); const brServo = (i) => { const f = servo.userData.ancres.fin; return P.prise(servo, sens(V3(f.x, f.y, f.z + (i - 1) * .0254), -1, 0, 0)); };

    /* Sur la plaque : buzzer, trois LED et leurs résistances */
    const tr = (c, r) => P.prise(plaque, plaque.userData.trou(c, r)), entre = (p, q) => p.clone().lerp(q, .5), dedans = (o, p, dy) => { o.position.copy(p); o.position.y += dy; return a.aj(o); };
    const buzzer = dedans(P.buzzer(a, { pattes: 3 }), entre(tr(4, 'b'), tr(7, 'b')), -.025);
    const ambre = a.mat.plastique(0xd8bf94), bague = a.mat.plastique(0x8a6a48), fil = a.mat.metal(0xc6cacb);
    const leds = [[13, 0xffb400], [18, 0x19c354], [23, 0xff2a1c]].map(([c, k]) => {
      const l = dedans(P.led(a, k, { pattes: 7 }), entre(tr(c, 'b'), tr(c + 1, 'b')), -.03), p = tr(c + 1, 'd'), q = tr(c + 1, 'g'), r = new T.Group(), n = entre(p, q); const corps = a.cyl(.0115, .063, ambre, 'z', 20); r.add(corps); [-.02, -.007, .006, .02].forEach((z) => { const b = a.cyl(.0121, .005, bague, 'z', 20); b.position.z = z; r.add(b); }); [-1, 1].forEach((s) => { const h = a.cyl(.003, .034, fil, 'z', 8), v = a.cyl(.003, .03, fil, 'y', 8); h.position.z = s * .047; v.position.set(0, -.014, s * .0635); r.add(h, v); }); r.position.copy(n); r.position.y += .026; a.aj(r); return l;
    });

    const C = { rouge: 0xcf3a30, noir: 0x232527, vert: 0x35a362, gris: 0x868d91, violet: 0x6d4ac6, brun: 0x8a5a34, orange: 0xe58f1a, bleu: 0x2f7bd0, jaune: 0xe2bb1f, rose: 0xd0628e, cyan: 0x2aa6b0, sable: 0xb9a888 }, u = (n) => P.prise(uno, n);
    /* Broche au bout de la nappe du clavier */
    const brClavier = (i) => P.prise(clavier, sens(V3((i - 3.5) * .0254, .014, .7), 0, 0, 1));
    /* fil : couleur, départ, arrivée, bouts, tension */
    const FILS = {
      rfid: [[C.vert, P.prise(lecteur, 'SDA'), u('D10')], [C.gris, P.prise(lecteur, 'SCK'), u('D13')], [C.violet, P.prise(lecteur, 'MOSI'), u('D11')], [C.brun, P.prise(lecteur, 'MISO'), u('D12')], [C.orange, P.prise(lecteur, 'RST'), u('D9')], [C.noir, P.prise(lecteur, 'GND'), tr(3, '-2')]].map(([c, p, q]) => [[p, q], c, { bouts: ['femelle', 'male'], tension: .8 }]),
      clavier: [[C.jaune, 'D7'], [C.bleu, 'SDA'], [C.orange, 'D8'], [C.rose, 'SCL'], [C.vert, 'D5'], [C.cyan, 'D4'], [C.violet, 'D3'], [C.gris, 'D2']].map(([c, n], i) => [[brClavier(i), u(n)], c, { bouts: 'male', tension: .72 }]),
      ecran: [[[brI2C(2), u('A4')], C.bleu, { bouts: ['femelle', 'male'], tension: .85 }], [[brI2C(3), u('A5')], C.vert, { bouts: ['femelle', 'male'], tension: .75 }], [[brI2C(1), tr(25, '+2')], C.rouge, { bouts: ['femelle', 'male'], tension: .8 }], [[brI2C(0), tr(24, '-2')], C.noir, { bouts: ['femelle', 'male'], tension: .9 }]],
      servo: [[[brServo(0), u('D6')], C.orange, { bouts: 'male', tension: .9 }], [[brServo(1), tr(25, '+')], C.rouge, { bouts: 'male', tension: .7 }], [[brServo(2), tr(25, '-')], C.noir, { bouts: 'male', tension: .7 }]],
      buzzer: [[[tr(7, 'e'), u('A0')], C.jaune, { bouts: 'male', tension: .55 }], [[tr(4, 'e'), tr(4, '-2')], C.noir, { bouts: 'male', tension: .5 }]],
      led: [[14, 'A1', C.jaune], [19, 'A2', C.vert], [24, 'A3', C.rouge]].flatMap(([c, n, k], i) => [[[tr(c, 'j'), u(n)], k, { bouts: 'male', tension: .55 }], [[tr(c - 1, 'a'), tr([10, 15, 20][i], '-')], C.noir, { bouts: 'nu', tension: .9 }]]),
      masse: [[[u('5V'), tr(17, '+2')], C.rouge, { bouts: 'male', tension: .6 }], [[u('GND1'), tr(18, '-2')], C.noir, { bouts: 'male', tension: .6 }], [[tr(1, '+2'), tr(1, '+')], C.rouge, { bouts: 'male', tension: .75 }], [[tr(2, '-2'), tr(2, '-')], C.noir, { bouts: 'male', tension: .62 }]]
    };
    const groupes = {}; for (const k in FILS) { const g = P.isoler(P.faisceau(a, FILS[k])); g.userData.matieres.forEach((m) => { m.transparent = true; }); a.aj(g); groupes[k] = { g, op: 1, but: 1 }; }

    a.soleil({ pos: [-3.2, 7, 2.4], cible: [.1, 0, -.2], etendue: 2.9, force: 2.5 }); a.scene.environmentIntensity = .62; a.sol({ opacite: .3 });
    const vue = () => a.etroit ? { az: 4, el: 52, l: 3.55 } : { az: 9, el: 47, l: 4 }, v0 = vue(); a.orbite({ cible: [.12, .05, -.22], az: v0.az, el: v0.el, dist: 6.3, largeur: v0.l, amplitude: 70, elMin: 14, elMax: 78 });

    const NOMS = {
      rfid: [lecteur, 'Lecteur RC522', 'D9 à D13', 'D11', -96, -62], clavier: [clavier, 'Clavier 4x4', 'D2 à D5, D7, D8, A4, A5', 'D4', 86, -64], ecran: [lcd, 'Écran LCD', 'A4 et A5', 'A5', 60, -70],
      servo: [servo, 'Servomoteur', 'D6', 'D6', 60, 58], buzzer: [buzzer, 'Buzzer', 'A0', 'A0', -120, 62], led: [leds[1], 'Trois LED', 'A1, A2, A3', 'A2', 20, 96]
    }, etiq = {}; for (const k in NOMS) { const [o, n, , , dx, dy] = NOMS[k]; etiq[k] = a.etiquette(n, o, { dx, dy, min: 640 }); }
    const brochesE = a.etiquette('\u00a0', V3(0, 0, 0), { dx: -70, dy: 74, classe: 'mono choisi', min: 0 }); brochesE.visible = false;

    const boutons = [...document.querySelectorAll('[data-vue="coffre-fort"] [data-comp]')], ordre = Object.keys(NOMS); let choix = null, survole = null, auto = !a.reduit, compte = 0;
    const montrer = (k) => {
      for (const g in groupes) groupes[g].but = !k || g === k ? 1 : .07; if (k && ['ecran', 'servo', 'buzzer', 'led', 'rfid'].includes(k)) groupes.masse.but = .4;
      if (!(auto && matchMedia('(max-width:1100px)').matches)) boutons.forEach((b) => { const o = b.dataset.comp === k; b.setAttribute('aria-expanded', o); const d = document.getElementById(b.getAttribute('aria-controls')); if (d) d.hidden = !o; });
      ordre.forEach((n) => etiq[n].e.classList.toggle('choisi', n === k)); leds.forEach((l) => l.userData.allumer(k === 'led'));
      brochesE.visible = !!k; if (k) { brochesE.texte(NOMS[k][2]); brochesE.ancre.copy(u(NOMS[k][3])); [brochesE.o.dx, brochesE.o.dy] = { rfid: [-46, -112], clavier: a.etroit ? [60, 76] : [90, -80], servo: [84, -44] }[k] || [0, 70]; } a.demander();
    };
    const choisir = (k) => { auto = false; choix = k; montrer(k); };
    boutons.forEach((b) => a.ecoute(b, 'click', () => choisir(choix === b.dataset.comp ? null : b.dataset.comp)));
    const zones = [[lecteur, 'rfid'], [clavier, 'clavier'], [lcd, 'ecran'], [servo, 'servo'], [buzzer, 'buzzer'], ...leds.map((l) => [l, 'led'])], cle = (o) => (zones.find((z) => z[0] === o) || [])[1];
    a.clic(zones.map((z) => z[0]), (o) => choisir(cle(o)), (o) => { const k = o ? cle(o) : null; if (k === survole) return; survole = k; if (k) { auto = false; montrer(k); } else montrer(choix); });
    montrer(null);
    const fondre = (dt) => { let bouge = false; for (const k in groupes) { const g = groupes[k]; if (Math.abs(g.op - g.but) < .004) continue; bouge = true; g.op = a.vers(g.op, g.but, 9, dt); if (Math.abs(g.op - g.but) < .01) g.op = g.but; g.g.userData.matieres.forEach((m) => { m.opacity = g.op; m.depthWrite = g.op > .5; }); g.g.traverse((m) => { if (m.isMesh) m.castShadow = g.op > .5; }); } return bouge; };
    return {
      /* Sans intervention, chaque composant est présenté tour à tour. */
      pas(dt) { if (auto) { compte += dt; const i = Math.floor((compte - 2.5) / 5), k = i < 0 ? null : ordre[i % ordre.length]; if (k !== choix) { choix = k; montrer(k); } } },
      toujours(dt) { if (fondre(dt)) a.demander(); },
      choisir, etat: () => ({ choix, auto })
    };
  });

  /* ---------- Carte du programme : 212 lignes, retrait et longueur relevés dans le rapport ('m' : ligne masquée) ---------- */
  const LIGNES = '0.19 0.19 0.30 0.18 0.18 0.22 0.20 0.18 m 0.35 0.11 0.14 0.28 0.31 0.48 0.49 0.29 0.50 0.25 2.18 2.18 2.18 2.17 0.2 0.92 0.80 - 0.73 - 0.35 0.29 - 0.62 0.17 0.12 0.32 0.17 0.31 0.15 - m - 0.14 2.25 2.17 2.12 2.16 2.19 2.12 2.16 2.18 2.19 2.19 2.19 2.19 0.1 - - 0.13 2.20 0.84 0.56 0.1 0.66 0.1 0.71 0.1 0.39 0.8 0.1 0.1 0.30 0.1 2.37 2.63 2.13 2.14 2.16 2.7 0.1 - 0.20 0.55 0.14 0.22 0.12 0.11 0.21 0.39 0.65 - 0.1 0.1 0.1 0.18 0.33 2.39 4.20 4.30 4.20 4.30 4.24 2.1 - 2.16 4.23 6.37 8.17 8.12 8.20 8.27 8.20 8.28 8.22 8.22 8.22 8.11 8.21 8.21 8.21 8.11 - - - - 8.21 8.21 8.21 - 8.27 8.12 8.12 6.8 8.12 8.20 8.29 8.20 8.26 8.12 8.12 8.24 8.7 6.1 6.24 4.33 6.23 8.19 6.8 8.52 - 8.39 10.12 10.24 10.22 10.13 10.21 10.24 8.33 10.12 10.20 10.29 10.20 10.11 10.20 10.14 10.11 10.11 8.1 6.1 4.1 2.1 0.1 0.1 - 0.23 0.1 2.37 4.11 4.19 4.24 4.12 4.20 4.28 4.20 4.27 4.26 4.13 4.12 4.11 4.12 4.21 - 0.1 1.6 4.12 4.24 4.14 4.20 4.28 4.20 4.26 4.13 4.21 4.11 4.11 5.24 5.8 4.12 4.24 2.1 2.1 -'.split(' ');
  const carte = $('#coffre-carte');
  if (carte) {
    /* début, fin, nom, ligne où l'écrire */
    const PARTIES = [[1, 41, 'variables et broches', 8], [43, 56, 'setup()', 50], [59, 94, 'loop(), badge', 63], [95, 173, 'loop(), clavier', 126], [175, 211, 'verifierMotPasse()', 194]], FORTES = [37, 74, 75, 76, 95, 163, 164];
    const dessiner = () => {
      const l = carte.clientWidth; if (!l) return; const p = innerWidth < 900 ? 2.6 : 3.7, x0 = 20, xT = l - 158, k = Math.min(2.2, (xT - x0 - 28) / 92), h = Math.ceil(212 * p + 8); carte.textContent = ''; const s = svg('svg', { viewBox: `0 0 ${l} ${h}`, width: l, height: h, role: 'img', 'aria-label': "Les 212 lignes du programme. Lignes 74 et 75 : fermeture de la liaison RFID. Lignes 37, 76 et 95 : la variable Hack. Lignes 163 et 164 : la chaîne d’étoiles." }, carte);
      LIGNES.forEach((q, i) => { if (q === '-') return; const y = 4 + i * p; if (q === 'm') { svg('rect', { x: x0 + .5, y: y - .2, width: 40 * k, height: p - .6, class: 'masquee' }, s); return; } const [r, w] = q.split('.').map(Number); svg('rect', { x: x0 + r * k, y, width: Math.max(1.5, w * k), height: p - 1.2, class: FORTES.includes(i + 1) ? 'forte' : '' }, s); });
      PARTIES.forEach(([d, f, nom, n]) => { svg('path', { d: `M8 ${4 + (d - 1) * p}H3V${2 + f * p}H8`, class: 'accolade' }, s); svg('text', { x: xT, y: 8 + n * p, class: 'nom-partie' }, s, nom); });
      [[37, 'ligne 37'], [75, 'lignes 74 à 76'], [95, 'ligne 95'], [163.5, 'lignes 163, 164']].forEach(([n, t]) => { const y = 4 + (n - .5) * p; svg('path', { d: `M${xT - 6} ${y}h-14`, class: 'accolade' }, s); svg('text', { x: xT, y: y + 4.5 }, s, t); });
    };
    new ResizeObserver(dessiner).observe(carte);
  }

  /* ---------- Petits écrans à cristaux liquides, avant et après correction ---------- */
  const POLICE = { ' ': '0000000000', 'E': '7F49494941', 'N': '7F0408107F', 't': '043F444020', 'r': '7C08040408', 'e': '3854545418', 'v': '1C2040201C', 'o': '3844444438', 'm': '7C04180478', 'd': '384444487F', 'p': '7C14141408', 'a': '2054545478', 's': '4854545420', 'n': '7C08040478', 'M': '7F020C027F', ':': '0036360000', '*': '14083E0814', '2': '4261514946', '5': '2745454539', '8': '3649494936', '0': '3E5149453E', 'i': '00447D4000', 'u': '3C4040207C', 'c': '3844444420' };
  document.querySelectorAll('[data-vue="coffre-fort"] [data-lcd]').forEach((h) => {
    const lignes = h.dataset.lcd.split('|'), eteint = !h.dataset.lcd, s = svg('svg', { viewBox: '0 0 71 25', role: 'img', 'aria-label': eteint ? 'Écran éteint' : 'Écran : ' + lignes.map((t) => t.trim()).join(' ') }, null); svg('rect', { width: 71, height: 25, rx: .8, fill: '#050505' }, s); svg('rect', { x: 3, y: 4.7, width: 65, height: 15.6, rx: .4, fill: eteint ? '#0b1233' : '#1a4fe8' }, s);
    let d = ''; if (!eteint) lignes.forEach((t, r) => [...t.padEnd(16)].slice(0, 16).forEach((c, i) => { const g = POLICE[c] || POLICE[' ']; for (let u = 0; u < 5; u++) { const b = parseInt(g.substr(u * 2, 2), 16); for (let v = 0; v < 7; v++) if (b >> v & 1) d += `M${(7 + (i * 6 + u) * .6).toFixed(2)} ${(6.7 + (r * 9.4 + v) * .66).toFixed(2)}h.52v.58h-.52z`; } }));
    if (d) svg('path', { d, fill: '#f2f8ff' }, s); h.prepend(s);
  });

  /* Rejouer un défaut dans la scène du haut */
  document.querySelectorAll('[data-vue="coffre-fort"] [data-rejouer]').forEach((b) => b.addEventListener('click', () => {
    const h = $('[data-scene="coffre-fort-principale"]'); h.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); if (!h.__scene) Atelier.creer(h, h.dataset.scene); if (h.__scene) h.__scene.api.rejouer(b.dataset.rejouer);
  }));
})();
