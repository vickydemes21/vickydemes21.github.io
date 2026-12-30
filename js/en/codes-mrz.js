/* Codes MRZ : une carte fictive, une tête de lecture et un tambour qui compte modulo 10.
   Le code affiché suit le format TD2 de la norme OACI 9303 : deux lignes de 36 caractères. Tout est recalculé à chaque frappe. */
(function () {
  'use strict';
  const POIDS = [7, 3, 1], suite = (d, f) => Array.from({ length: f - d + 1 }, (_, i) => d + i);
  const valeur = (c) => (c === '<' ? 0 : c >= '0' && c <= '9' ? +c : c.charCodeAt(0) - 55), somme = (s) => [...s].reduce((t, c, i) => t + valeur(c) * POIDS[i % 3], 0), controle = (s) => somme(s) % 10;
  const net = (s) => s.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/Œ/g, 'OE').replace(/Æ/g, 'AE').replace(/['’.]/g, '').replace(/[^A-Z0-9]+/g, '<').replace(/^<+|<+$/g, '');
  /* Champs contrôlés : positions lues sur la deuxième ligne, puis position du chiffre de contrôle. */
  const CHAMPS = { numero: ['Number', suite(0, 8), 9], naissance: ['Birth', suite(13, 18), 19], expiration: ['Expiration', suite(21, 26), 27], ensemble: ['Composite', [...suite(0, 9), ...suite(13, 19), ...suite(21, 34)], 35] };
  function mrz(d) {
    const date = (s) => (/^\d{4}-\d\d-\d\d$/.test(s) ? s.slice(2).replace(/-/g, '') : '<<<<<<'), num = net(d.numero).slice(0, 9).padEnd(9, '<'), n = date(d.naissance), x = date(d.expiration);
    const l1 = ('I<UTO' + (net(d.nom).replace(/\d/g, '') || 'X') + '<<' + net(d.prenoms).replace(/\d/g, '')).slice(0, 36).padEnd(36, '<'), a = num + controle(num), b = n + controle(n), c = x + controle(x), o = '<'.repeat(7);
    return [l1, a + 'UTO' + b + '<' + c + o + controle(a + b + c + o)];
  }
  window.CodesMRZ = { mrz, controle, somme };

  const M = { champ: 'numero', faux: false, lignes: ['', ''], abonnes: [], donnees: null };
  const $ = (id) => document.getElementById(id), nb = (n) => n.toLocaleString('en-US');
  function calculer() {
    const d = {}; document.querySelectorAll('[data-mrz-champ]').forEach((i) => { d[i.dataset.mrzChamp] = i.value; }); M.donnees = d; const l = mrz(d);
    if (M.faux) { const s = l[1], i = [...suite(0, 8)].reverse().find((k) => s[k] !== '<'), c = i == null ? 0 : i, v = s[c]; l[1] = s.slice(0, c) + (/\d/.test(v) ? (+v + 1) % 10 : v === 'Z' ? 'A' : v === '<' ? '1' : String.fromCharCode(v.charCodeAt(0) + 1)) + s.slice(c + 1); M.touche = c; } else M.touche = -1;
    M.lignes = l; ecrire(); M.abonnes.forEach((f) => f());
  }
  const lecture = () => { const [nom, pos, ctl] = CHAMPS[M.champ], s = pos.map((i) => M.lignes[1][i]).join(''), t = somme(s); return { nom, pos, ctl, s, total: t, calcule: t % 10, imprime: +M.lignes[1][ctl] }; };
  /* Les deux lignes et la table de calcul, sous la scène. */
  function ecrire() {
    const h = $('mrz-lignes'), t = $('mrz-calcul'), v = $('mrz-verdict'); if (!h) return; const L = lecture(), dedans = new Set(L.pos); h.textContent = '';
    M.lignes.forEach((l, k) => { const p = document.createElement('div'); [...l].forEach((c, i) => { const e = document.createElement('span'); e.textContent = c; if (k && i === L.ctl) e.className = 'ctl'; else if (k && dedans.has(i)) e.className = 'lu'; if (k && i === M.touche) e.className += ' faux'; p.append(e); }); h.append(p); });
    const rang = (titre, f, c) => '<tr' + (c ? ' class="' + c + '"' : '') + '><th scope="row">' + titre + '</th>' + [...L.s].map((q, i) => '<td>' + f(q, i).replace('<', '&lt;') + '</td>').join('') + '</tr>';
    t.innerHTML = '<tbody>' + rang('Character', (q) => q) + rang('Value', (q) => '' + valeur(q)) + rang('Weight', (q, i) => '' + POIDS[i % 3]) + rang('Product', (q, i) => '' + valeur(q) * POIDS[i % 3], 'produit') + '</tbody>';
    const ok = L.calcule === L.imprime; v.innerHTML = 'Sum ' + nb(L.total) + ', remainder after dividing by 10: <b>' + L.calcule + '</b>. Printed digit: <b>' + L.imprime + '</b>. <strong>' + (ok ? 'The field is consistent.' : 'Error detected.') + '</strong>'; v.classList.toggle('refus', !ok);
  }
  /* Un carré pour mille entrées : le jeu de données avant et après nettoyage. */
  function grille(h) {
    let vu = 0; new ResizeObserver(() => { const l = Math.floor(h.clientWidth); if (!l || l === vu) return; vu = l; const p = l < 640 ? 9 : 12, c = Math.floor(l / p), n = 1049, r = Math.ceil(n / c), k = 283; let a = '', b = ''; for (let i = 0; i < n; i++) { const q = `M${Math.floor(i / r) * p} ${i % r * p}h${p - 3}v${p - 3}h-${p - 3}z`; if (i < k) a += q; else b += q; } h.innerHTML = `<svg viewBox="0 0 ${l} ${r * p}" width="${l}" height="${r * p}" aria-hidden="true"><path class="retire" d="${b}"/><path class="garde" d="${a}"/></svg>`; }).observe(h);
  }
  document.addEventListener('vue', (e) => { if (e.detail.dataset.vue !== 'codes-mrz' || e.detail.__mrz) return; e.detail.__mrz = true; document.querySelectorAll('[data-mrz-champ]').forEach((i) => i.addEventListener('input', calculer)); calculer(); if ($('mrz-donnees')) grille($('mrz-donnees')); });

  /* ---------- La scène. 1 = 1 cm ---------- */
  Atelier.definir('codes-mrz-principale', function (a) {
    const T = a.T, petit = a.hote.clientWidth < 640, CX = petit ? 0 : -1.9, LC = 10.5, HC = 7.4, KX = 1680, KY = 1184, PX = 160, PASC = 41, X0 = 102, LY = [1010, 1098], EP = .09, Y = .62;
    const fonte = a.mat.peint(0x2b2f31, { roughness: .5 }), clair = a.mat.plastique(0xdfe2dd), acier = a.mat.metal(0xc4c9cb, { roughness: .3 }), poser = (m, x, y, z, p) => { m.position.set(x, y, z); a.aj(m, p); return m; };
    a.soleil({ pos: [-9, 15, 8], cible: [0, 0, 0], etendue: 12, force: 2.3 }); a.sol({ y: 0, opacite: .42, taille: 120 });
    const xc = (i) => CX - LC / 2 + (X0 + (i + .5) * PASC) / PX, zl = (k) => (LY[k] - 22) / PX - HC / 2 - .3;

    /* Plateau du lecteur, avec son logement et ses deux équerres. */
    poser(a.boite(12.4, .5, 10.3, fonte, .14), CX, .25, .25); poser(a.boite(11.2, .06, 8.1, a.mat.mat(0x15181a), .02), CX, .51, -.3); for (const [x, z, l, p] of [[-5.55, -.3, .3, 7.8], [0, -4.35, 11.1, .3]]) poser(a.boite(l, .26, p, clair, .04), CX + x, .62, z);
    [[-5.7, -4.4], [5.7, -4.4], [-5.7, 4.9], [5.7, 4.9]].forEach(([x, z]) => poser(a.cyl(.2, .05, acier, 'y', 24), CX + x, .51, z));

    /* La carte : fond guilloché calculé, identité fictive, zone de lecture. */
    const dessin = (c) => {
      const d = M.donnees || { nom: '', prenoms: '', numero: '', naissance: '', expiration: '' }, L = lecture(); c.fillStyle = '#f4efe2'; c.fillRect(0, 0, KX, KY); c.lineWidth = 1.5;
      for (let k = 0; k < 34; k++) { c.beginPath(); c.strokeStyle = k % 2 ? 'rgba(122,36,52,.17)' : 'rgba(38,92,84,.17)'; for (let x = 0; x <= KX; x += 12) { const u = x / KX * Math.PI * 2, y = 470 + (k - 17) * 21 + 58 * Math.sin(3 * u + k * .21) + 34 * Math.sin(7 * u - k * .33); x ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }
      c.fillStyle = '#6d1f2f'; c.fillRect(0, 0, KX, 150); c.fillStyle = '#fbf6ea'; c.textBaseline = 'middle'; c.textAlign = 'left'; c.font = '600 62px "Hanken Grotesk"'; c.fillText('Utopia', 70, 78); c.font = '500 48px "Hanken Grotesk"'; c.textAlign = 'right'; c.fillText('Professional ID card, specimen', KX - 70, 80);
      c.fillStyle = '#d8d3c4'; c.fillRect(70, 210, 430, 550); c.fillStyle = '#8f8a7c'; c.beginPath(); c.arc(285, 425, 104, 0, 7); c.fill(); c.beginPath(); c.ellipse(285, 770, 190, 205, 0, Math.PI, 0); c.fill();
      const fr = (s) => (/^\d{4}-/.test(s) ? new Date(s).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '–'), ch = [['Surname', d.nom.toUpperCase(), 570, 250], ['Given names', d.prenoms, 570, 400], ['Number', d.numero.toUpperCase().slice(0, 9), 570, 550], ['Date of birth', fr(d.naissance), 570, 700], ['Expiration', fr(d.expiration), 1090, 700]]; c.textAlign = 'left'; ch.forEach(([t, v, x, y]) => { c.fillStyle = '#57534a'; c.font = '500 38px "Hanken Grotesk"'; c.fillText(t, x, y); c.fillStyle = '#1b1a17'; c.font = '600 62px "Hanken Grotesk"'; c.fillText(v.slice(0, 26), x, y + 56, KX - x - 70); });
      c.fillStyle = '#fffdf6'; c.fillRect(0, 900, KX, KY - 900); c.fillStyle = '#efd9a4'; let i0 = null; const dedans = new Set(L.pos); for (let i = 0; i <= 36; i++) { if (dedans.has(i) && i0 == null) i0 = i; else if (!dedans.has(i) && i0 != null) { c.fillRect(X0 + i0 * PASC, LY[1] - 38, (i - i0) * PASC, 72); i0 = null; } }
      c.fillStyle = '#7a2434'; c.fillRect(X0 + L.ctl * PASC, LY[1] - 38, PASC, 72); c.font = '600 62px "Chivo Mono"'; c.textAlign = 'center'; M.lignes.forEach((l, k) => [...l].forEach((q, i) => { c.fillStyle = k && i === L.ctl ? '#fff' : k && i === M.touche ? '#c0261c' : '#181715'; c.fillText(q, X0 + (i + .5) * PASC, LY[k]); }));
    };
    const tex = a.texture(KX, KY, dessin), tranche = a.mat.plastique(0xf4efe2), carte = a.groupe(); carte.position.set(CX, Y - EP / 2 + .02, -.3); a.aj(carte);
    const forme = (() => { const s = new T.Shape(), x = LC / 2, y = HC / 2, r = .32; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, 1.5 * Math.PI); return s; })();
    const corps = new T.Mesh(new T.ExtrudeGeometry(forme, { depth: EP, bevelEnabled: false, curveSegments: 12 }), tranche); corps.rotation.x = -Math.PI / 2; corps.position.y = -EP / 2; const gf = new T.ShapeGeometry(forme, 12), uv = gf.attributes.uv, po = gf.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, po.getX(i) / LC + .5, po.getY(i) / HC + .5);
    const face = new T.Mesh(gf, new T.MeshStandardMaterial({ map: tex, color: 0xcfcfcf, roughness: .6, envMapIntensity: .7 })); face.rotation.x = -Math.PI / 2; face.position.y = EP / 2 + .004; carte.add(corps, face); a.aj(carte);

    /* Une colonne par caractère lu : sa hauteur est la valeur du caractère multipliée par son poids. */
    const tons = [a.mat.peint(0xd4551a), a.mat.peint(0xe3a02f), a.mat.peint(0x2f7f76)], geo = new T.RoundedBoxGeometry(1, 1, 1, 2, .04); geo.translate(0, .5, 0);
    const cols = suite(0, 35).map((i) => { const m = new T.Mesh(geo, tons[0]); m.scale.set(.2, .001, .34); m.position.set(xc(i), Y + .03, zl(1)); m.visible = false; a.aj(m); return { m, h: 0, but: 0 }; });

    /* Tête de lecture sur son rail. */
    const zr = 4.55; poser(a.boite(11.6, .34, .36, acier, .05), CX, .72, zr); for (const x of [-5.75, 5.75]) poser(a.boite(.34, .7, .7, clair, .06), CX + x, .78, zr);
    const tete = a.groupe(), chariot = a.boite(1.15, .62, .8, fonte, .09), bras = a.boite(.7, .3, 2.1, fonte, .07), nez = a.boite(.9, .62, .66, clair, .08), fente = a.boite(.1, .03, .5, a.mat.lueur(0xff4a2e), .008); chariot.position.set(0, .72, zr); bras.position.set(0, 1.13, zr - .75); nez.position.set(0, 1.08, zl(1)); fente.position.set(0, .76, zl(1)); fente.userData.ombre = false; tete.add(chariot, bras, nez, fente); a.aj(tete);
    const rai = new T.Mesh(new T.PlaneGeometry(.12, .5), a.mat.lueur(0xff5a3a, { transparent: true, opacity: .85 })); rai.rotation.x = -Math.PI / 2; rai.position.set(0, Y + .035, zl(1)); rai.userData.ombre = false; tete.add(rai);

    /* Tambour à dix chiffres : il avance du produit, et ne garde donc que le reste de la division par 10. */
    const TX = petit ? 2.6 : 7.6, TZ = petit ? -7.6 : 1.6, R = 1.75, TY = 2.35, VISEE = .52, bande = a.texture(2048, 256, (c, l, h) => { c.fillStyle = '#f7f2e4'; c.fillRect(0, 0, l, h); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '600 176px "Hanken Grotesk"'; for (let i = 0; i < 10; i++) { c.save(); c.translate((i + .5) * l / 10, h / 2); c.rotate(Math.PI / 2); c.fillStyle = '#1b1a17'; c.fillText(i, 0, 8); c.restore(); c.fillStyle = 'rgba(27,26,23,.3)'; c.fillRect(i * l / 10 - 1.5, 0, 3, h); } });
    const bloc = a.groupe(), tambour = a.groupe(), jante = new T.Mesh(new T.CylinderGeometry(R, R, 1.5, 80, 1, true), new T.MeshStandardMaterial({ map: bande, roughness: .55 })); jante.rotation.z = Math.PI / 2; tambour.add(jante); for (const s of [-1, 1]) { const f = a.cyl(R + .06, .12, acier, 'x', 80); f.position.x = s * .8; tambour.add(f); } tambour.position.y = TY; bloc.add(tambour);
    for (const s of [-1, 1]) { const f = a.boite(.22, 3.1, 2.5, fonte, .1); f.position.set(s * 1.08, 1.62, 0); bloc.add(f); const v = a.cyl(.3, .16, acier, 'x', 32); v.position.set(s * 1.23, TY, 0); bloc.add(v); } const semelle = a.boite(3.1, .5, 4.4, fonte, .14); semelle.position.set(0, .25, 0); bloc.add(semelle);
    const cadre = a.groupe(); for (const s of [-1, 1]) { const b = a.boite(1.94, .09, .12, a.mat.peint(0xd4551a), .03), w = VISEE + s * .315; b.position.set(0, TY + (R + .1) * Math.sin(w), (R + .1) * Math.cos(w)); b.rotation.x = -w; cadre.add(b); } bloc.add(cadre);
    const eteint = new T.Color(0x2c2a28), vert = new T.Color(0x4fd07c), rouge = new T.Color(0xff4a2e), mv = new T.MeshBasicMaterial({ color: eteint.clone(), toneMapped: false }), voyant = a.cyl(.2, .12, mv, 'z', 28), bague = a.cyl(.28, .1, acier, 'z', 32); voyant.userData.ombre = false; bague.position.set(0, .9, 1.3); voyant.position.set(0, .9, 1.36); const support = a.boite(1.94, .7, .2, fonte, .05); support.position.set(0, .82, 1.18); bloc.add(support, bague, voyant); bloc.position.set(TX, 0, TZ); a.aj(bloc);
    a.aj(a.cable(petit ? [[CX + 3.6, .3, -4.8], [TX, .2, -5.2], [TX, .2, TZ + 2]] : [[CX + 6.1, .3, 3.2], [CX + 6.8, .16, 3.5], [TX - 1.4, .16, TZ + .9]], 0x1b1d1c, .12));

    /* ---------- Déroulé d'une lecture ---------- */
    let L = lecture(), phase = 'retour', k = 0, x = xc(0) - 1.1, attente = 0, angle = 0, but = 0, auto = true; const ORDRE = Object.keys(CHAMPS), seg = a.segment('Field checked', ORDRE.map((c) => [c, CHAMPS[c][0]]), M.champ, (c) => { auto = false; choisir(c); });
    const relire = () => { L = lecture(); phase = 'retour'; k = 0; tex.redessiner(); mv.color.copy(eteint); if (a.enPause && !a.reduit) a.pause(false); if (a.enPause) finir(); }, choisir = (c) => { M.champ = c; ecrire(); relire(); };
    a.bouton('Corrupt a character', (v) => { M.faux = v; auto = false; if (v && M.champ !== 'ensemble') { M.champ = 'numero'; seg.choisir('numero', true); } calculer(); }, { actif: M.faux });
    const produit = (i) => valeur(L.s[i]) * POIDS[i % 3], monter = (i) => { const c = cols[L.pos[i]]; c.but = Math.max(.04, produit(i) * .017); c.m.material = tons[i % 3]; c.m.visible = true; but += produit(i) % 10; };
    const verdict = () => mv.color.copy(L.calcule === L.imprime ? vert : rouge), placer = () => { tete.position.x = x; cols.forEach((c) => { c.m.scale.y = Math.max(.001, c.h); if (c.h < .004 && !c.but) c.m.visible = false; }); tambour.rotation.x = angle * Math.PI / 5 + DEPART; };
    const DEPART = Math.PI / 10 - VISEE;
    /* Sans animation, le résultat final est affiché directement. */
    function finir() { cols.forEach((c) => { c.h = c.but = 0; }); but = 0; for (let i = 0; i < L.pos.length; i++) monter(i); cols.forEach((c) => { c.h = c.but; }); angle = but; x = xc(L.ctl) + 1.2; k = L.pos.length; phase = 'verdict'; attente = 4; verdict(); placer(); a.demander(); }
    M.abonnes = [relire];
    a.orbite({ cible: petit ? [0, .4, -1.7] : [.95, .2, .35], az: petit ? 7 : -11, el: petit ? 46 : 44, dist: petit ? 36 : 27.5, fov: 26, largeur: petit ? 16.4 : 19.4, amplitude: 62, elMin: 12, elMax: 78 });
    a.etiquette('Read head', chariot, { dx: 0, dy: 74, min: 700 }); a.etiquette('Ten-digit drum', [TX + .9, TY + 1.2, TZ + .9], { dx: 40, dy: -56, min: 700 }); if (!petit) a.etiquette('Machine-readable zone', [CX - LC / 2 + .2, Y + .05, (zl(0) + zl(1)) / 2], { dx: -56, dy: -30, min: 900 });
    placer();
    return {
      pas(dt) {
        if (phase === 'retour') { cols.forEach((c) => { c.but = 0; }); x = a.vers(x, xc(L.pos[0]) - .7, 7, dt); but = Math.ceil(angle / 10 - .02) * 10; if (Math.abs(x - xc(L.pos[0]) + .7) < .03 && Math.abs(angle - but) < .06 && cols.every((c) => c.h < .02)) { angle = but = 0; cols.forEach((c) => { c.h = 0; }); phase = 'lecture'; k = 0; } }
        else if (phase === 'lecture') { x += dt * (L.pos.length > 12 ? 3.4 : 1.35); while (k < L.pos.length && x > xc(L.pos[k]) + .32) monter(k++); if (k >= L.pos.length && x > xc(L.ctl) + 1) { phase = 'verdict'; attente = 3.4; } }
        else { attente -= dt; if (Math.abs(angle - but) < .05) verdict(); if (attente < 0 && auto) { const c = ORDRE[(ORDRE.indexOf(M.champ) + 1) % 4]; seg.choisir(c, true); choisir(c); } }
        angle = a.vers(angle, but, 9, dt); cols.forEach((c) => { c.h = a.vers(c.h, c.but, c.but ? 11 : 14, dt); }); placer();
      }, get etat() { return { phase, champ: M.champ, L, angle, but }; }, finir
    };
  });
})();
