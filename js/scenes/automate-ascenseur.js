/* Ascenseur commandé par automate : une maquette à quatre niveaux et l'armoire qui la commande.
   Le programme Ladder ci-dessous est exécuté pour de vrai, cycle après cycle. La maquette, le grafcet, les réseaux et le chronogramme lisent la même mémoire. */
(function () {
  'use strict';
  const NIV = [0, 1, 2, 3], ETAPES = ['Attendre', 'Monter', 'Descendre', 'Ouvrir', 'Porte ouverte', 'Fermer'];

  /* ---------- 1. L'automate ----------
     Un réseau : des branches en parallèle, chacune faite de contacts en série, puis des bobines.
     '/X' : contact fermé au repos. Bobines : '=' suit le réseau, 'S' met à 1, 'R' met à 0, 'T' lance la temporisation. */
  const ou = (f) => NIV.map(f);
  const RESEAUX = [
    ...NIV.map((n) => ({ si: [['B' + n]], alors: [['S', 'D' + n]] })),
    ...NIV.map((n) => ({ si: [['S' + n]], alors: NIV.map((k) => [k === n ? 'S' : 'R', 'N' + k]) })),
    { si: ou((n) => ['S' + n, 'D' + n]), alors: [['=', 'ICI']] },
    { si: [['N0', 'D1'], ['N0', 'D2'], ['N0', 'D3'], ['N1', 'D2'], ['N1', 'D3'], ['N2', 'D3']], alors: [['=', 'HAUT']] },
    { si: [['N3', 'D2'], ['N3', 'D1'], ['N3', 'D0'], ['N2', 'D1'], ['N2', 'D0'], ['N1', 'D0']], alors: [['=', 'BAS']] },
    { e: 0, si: [['X0', 'ICI']], alors: [['S', 'X3'], ['R', 'X0']] },
    { e: 0, si: [['X0', '/ICI', 'HAUT', 'SENS'], ['X0', '/ICI', 'HAUT', '/BAS']], alors: [['S', 'X1'], ['R', 'X0']] },
    { e: 0, si: [['X0', '/ICI', 'BAS', '/SENS'], ['X0', '/ICI', 'BAS', '/HAUT']], alors: [['S', 'X2'], ['R', 'X0']] },
    { e: 1, si: [['X1', 'PF', '/KD']], alors: [['=', 'KM']] },
    { e: 1, si: [['X1', 'ICI']], alors: [['S', 'X3'], ['R', 'X1']] },
    { e: 2, si: [['X2', 'PF', '/KM']], alors: [['=', 'KD']] },
    { e: 2, si: [['X2', 'ICI']], alors: [['S', 'X3'], ['R', 'X2']] },
    { e: 3, si: [['X3', '/MF']], alors: [['=', 'MO']] },
    { e: 3, si: [['X3', 'PO']], alors: [['S', 'X4'], ['R', 'X3']] },
    { e: 4, si: [['X4', '/OB']], alors: [['T', 'T1']] },
    ...NIV.map((n) => ({ si: [['X4', 'S' + n]], alors: [['R', 'D' + n]] })),
    { e: 4, si: [['X4', 'T1']], alors: [['S', 'X5'], ['R', 'X4']] },
    { e: 5, si: [['X5', '/MO']], alors: [['=', 'MF']] },
    { e: 5, si: [['X5', 'OB'], ['X5', 'ICI']], alors: [['S', 'X3'], ['R', 'X5']] },
    { e: 5, si: [['X5', 'PF', '/OB', '/ICI']], alors: [['S', 'X0'], ['R', 'X5']] },
    { si: [['X1']], alors: [['S', 'SENS']] }, { si: [['X2']], alors: [['R', 'SENS']] }
  ];
  const PRESET = 3;
  function automate() {
    const m = { X0: true, SENS: true }, avant = {}; let tempo = 0;
    /* Les transitions sont jugées sur les étapes du début du cycle : une étape reste donc active au moins un cycle. */
    const vaut = (c) => { const n = c[0] === '/', v = n ? c.slice(1) : c, x = /^X\d/.test(v) ? avant[v] : m[v]; return n ? !x : !!x; };
    return {
      m, vaut: (c) => (c[0] === '/' ? !m[c.slice(1)] : !!m[c]), get tempo() { return tempo; }, get etape() { return NIV.concat(4, 5).find((i) => m['X' + i]) || 0; },
      cycle(entrees, dt) {
        Object.assign(m, entrees); for (let i = 0; i < 6; i++) avant['X' + i] = !!m['X' + i];
        for (const r of RESEAUX) {
          const v = r.si.some((b) => b.every(vaut));
          for (const [t, n] of r.alors) { if (t === '=') m[n] = v; else if (t === 'T') { tempo = v ? Math.min(PRESET, tempo + dt) : 0; m[n] = tempo >= PRESET; } else if (v) m[n] = t === 'S'; }
        }
      }
    };
  }

  /* ---------- 2. La partie mécanique : ce que les sorties mettent en mouvement ---------- */
  function mecanique() {
    const p = automate(), S = { p, z: 0, v: 0, porte: 0, obstacle: false, appels: new Set(), t: 0, reste: 0, sens: 0 };
    const TS = .02, VMAX = .62;
    S.appeler = (n) => S.appels.add(n);
    S.pas = (dt, note) => {
      S.reste += dt;
      while (S.reste >= TS) {
        S.reste -= TS; S.t += TS; const e = {}; NIV.forEach((n) => { e['S' + n] = Math.abs(S.z - n) < .012; e['B' + n] = S.appels.has(n); }); S.appels.clear();
        e.PO = S.porte > .995; e.PF = S.porte < .005; e.OB = S.obstacle && S.porte > .3; p.cycle(e, TS);
        const m = p.m, but = m.KM ? 1 : m.KD ? -1 : 0;
        if (but) {
          /* Variateur : départ progressif, ralentissement à l'approche du prochain niveau demandé. */
          let d = 9; NIV.forEach((n) => { const q = (n - S.z) * but; if (m['D' + n] && q > -.005) d = Math.min(d, Math.max(0, q)); }); const lim = Math.min(VMAX, .05 + 1.25 * Math.sqrt(d)); S.v += Math.max(-1.6 * TS, Math.min(.8 * TS, but * lim - S.v)); if (Math.abs(S.v) > lim) S.v = but * lim;
        } else S.v = 0;
        S.z = Math.max(0, Math.min(3, S.z + S.v * TS)); if (!but && Math.abs(S.z - Math.round(S.z)) < .013) S.z = Math.round(S.z);
        S.porte = Math.max(0, Math.min(1, S.porte + (m.MO ? 1 : m.MF ? -1 : 0) * TS / 1.1)); if (note) note(S);
      }
    };
    return S;
  }

  /* ---------- 3. Schémas : grafcet, réseaux, chronogramme ---------- */
  const NS = 'http://www.w3.org/2000/svg';
  const el = (t, at, parent, texte) => { const e = document.createElementNS(NS, t); for (const k in at) e.setAttribute(k, at[k]); if (texte != null) e.textContent = texte; if (parent) parent.append(e); return e; };
  const allume = (e, v) => { if (e.__v !== v) { e.__v = v; e.classList.toggle('actif', v); } };

  function grafcet(hote) {
    const L = 560, H = 372, s = el('svg', { viewBox: `0 0 ${L} ${H}`, 'aria-hidden': 'true' }), P = [[250, 28], [110, 118], [390, 118], [250, 208], [250, 276], [250, 344]], C = 17, etapes = [], trans = [];
    const fil = (d) => el('path', { d, class: 'fil' }, s), tr = (x, y, texte, cote, f) => { const g = el('g', { class: 'transition' }, s); el('path', { d: `M${x - 9} ${y}h18` }, g); el('text', { x: x + (cote < 0 ? -15 : 15), y: y + 5, 'text-anchor': cote < 0 ? 'end' : 'start' }, g, texte); trans.push([g, f]); };
    fil(`M250 ${28 + C}V${208 - C}M250 58H110V${118 - C}M250 58H390V${118 - C}M110 ${118 + C}V168H250M390 ${118 + C}V168H250M250 ${208 + C}V${276 - C}M250 ${276 + C}V${344 - C}`);
    fil(`M${250 - C} 344H24V28H${250 - C - 3}`); fil(`M${250 - C - 9} 24l8 4-8 4`); fil(`M374 344H470V208H378`); fil(`M385 204l-8 4 8 4`);
    P.forEach(([x, y], i) => {
      const g = el('g', { class: 'etape' }, s); el('rect', { x: x - C, y: y - C, width: 2 * C, height: 2 * C }, g); if (!i) el('rect', { x: x - C + 4, y: y - C + 4, width: 2 * C - 8, height: 2 * C - 8, class: 'initiale' }, g);
      el('text', { x, y: y + 6, 'text-anchor': 'middle', class: 'numero' }, g, i); el('path', { d: `M${x + C} ${y}h9`, class: 'fil' }, g); el('rect', { x: x + C + 9, y: y - 14, width: 98, height: 28, class: 'action' }, g); el('text', { x: x + C + 17, y: y + 5, class: 'nom' }, g, ['Attendre', 'Monter', 'Descendre', 'Ouvrir', 'Temporiser', 'Fermer'][i]); etapes.push(g);
    });
    tr(110, 82, 'plus haut', 1, (m) => m.X0 && m.HAUT); tr(390, 82, 'plus bas', 1, (m) => m.X0 && m.BAS); tr(250, 146, 'appel ici', 1, (m) => m.X0 && m.ICI); tr(110, 152, 'arrivé', -1, (m) => m.X1 && m.ICI); tr(390, 152, 'arrivé', 1, (m) => m.X2 && m.ICI);
    tr(250, 242, 'porte ouverte', -1, (m) => m.X3 && m.PO); tr(250, 310, '3 s écoulées', -1, (m) => m.X4 && m.T1); tr(110, 344, '', 1, (m) => m.X5 && m.PF); tr(470, 276, '', 1, (m) => m.X5 && m.OB);
    el('text', { x: 110, y: 334, 'text-anchor': 'middle', class: 'note' }, s, 'porte fermée'); el('text', { x: 480, y: 272, class: 'note' }, s, 'passage'); el('text', { x: 480, y: 289, class: 'note' }, s, 'occupé');
    hote.textContent = ''; hote.append(s);
    return (m) => { etapes.forEach((g, i) => allume(g, !!m['X' + i])); trans.forEach(([g, f]) => allume(g, !!f(m))); };
  }

  const NOMS = { X0: 'étape 0', X1: 'étape 1', X2: 'étape 2', X3: 'étape 3', X4: 'étape 4', X5: 'étape 5', ICI: 'appel ici', HAUT: 'au-dessus', BAS: 'au-dessous', SENS: 'on montait', PF: 'fermée', PO: 'ouverte', OB: 'passage', KM: 'montée', KD: 'descente', MO: 'ouverture', MF: 'fermeture', T1: 'tempo' };
  const HAUT_R = 8 + Math.max(...ETAPES.map((_, e) => RESEAUX.filter((r) => r.e === e).reduce((n, r) => n + r.si.length * 60 + 8, 0)));
  function ladder(hote, titre, p) {
    let vu = -1, liens = [], barre = null;
    const dessiner = (e) => {
      const rs = RESEAUX.filter((r) => r.e === e), L = 560; liens = []; barre = null; hote.textContent = ''; const s = el('svg', { 'aria-hidden': 'true' }); let y = 8;
      rs.forEach((r) => {
        const nb = r.si.length, y0 = y + 32, xf = 412; const bs = r.si.map((b, j) => {
          const yy = y0 + j * 60, pas = Math.min(100, (xf - 20) / Math.max(...r.si.map((q) => q.length))), g = el('g', {}, s), morceaux = []; let x = 12;
          b.forEach((c, i) => {
            const cx = 12 + pas * (i + .5), f = el('path', { d: `M${x} ${yy}H${cx - 7}`, class: 'fil' }, g), k = el('g', { class: 'contact' }, g), n = c.replace('/', ''); el('path', { d: `M${cx - 7} ${yy - 11}v22M${cx + 7} ${yy - 11}v22` + (c[0] === '/' ? `M${cx - 11} ${yy + 12}L${cx + 11} ${yy - 12}` : '') }, k);
            el('text', { x: cx, y: yy - 17, 'text-anchor': 'middle', class: 'mnemo' }, k, n); el('text', { x: cx, y: yy + 25, 'text-anchor': 'middle', class: 'note' }, k, NOMS[n] || ''); morceaux.push([f, k, c]); x = cx + 7;
          });
          const fin = el('path', { d: `M${x} ${yy}H${xf}`, class: 'fil' }, g); return { morceaux, fin };
        });
        /* La bobine S met l'étape suivante à 1. La remise à 0 de l'étape quittée est notée dessous. */
        const joint = el('path', { d: `M${xf} ${y0}V${y0 + (nb - 1) * 60}`, class: 'fil' }, s), [t, n] = r.alors[0], quitte = r.alors[1], g = el('g', { class: 'bobine' }, s); el('path', { d: `M${xf} ${y0}H452M488 ${y0}H548`, class: 'fil' }, g);
        if (t === 'T') { el('rect', { x: 446, y: y0 - 15, width: 48, height: 30, class: 'cadre-t' }, g); el('text', { x: 470, y: y0 + 5, 'text-anchor': 'middle', class: 'mnemo' }, g, 'TON'); barre = [el('rect', { x: 446, y: y0 + 19, width: 0, height: 4, class: 'jauge' }, g), 48]; el('text', { x: 500, y: y0 + 25, class: 'note' }, g, '3 s'); }
        else { el('path', { d: `M460 ${y0 - 13}q-10 13 0 26M480 ${y0 - 13}q10 13 0 26` }, g); if (t !== '=') el('text', { x: 470, y: y0 + 5, 'text-anchor': 'middle', class: 'mnemo' }, g, t); el('text', { x: 470, y: y0 + 28, 'text-anchor': 'middle', class: 'note' }, g, quitte ? quitte[1] + ' à 0' : NOMS[n] || ''); }
        el('text', { x: 470, y: y0 - 19, 'text-anchor': 'middle', class: 'mnemo' }, g, n); const bob = [g];
        liens.push({ bs, joint, bob }); y += nb * 60 + 8;
      });
      const h = y; s.setAttribute('viewBox', `0 0 ${L} ${HAUT_R}`); el('path', { d: `M12 4V${h - 6}M548 4V${h - 6}`, class: 'rail' }, s); hote.append(s); titre.textContent = 'Étape ' + e + ' : ' + ETAPES[e].toLowerCase();
    };
    return () => {
      const e = p.etape; if (e !== vu) { vu = e; dessiner(e); }
      liens.forEach(({ bs, joint, bob }) => { let tout = false; bs.forEach(({ morceaux, fin }) => { let v = true; morceaux.forEach(([f, k, c]) => { allume(f, v); const o = p.vaut(c); allume(k, o); v = v && o; }); allume(fin, v); tout = tout || v; }); allume(joint, tout); bob.forEach((b) => allume(b, tout)); });
      if (barre) barre[0].setAttribute('width', (barre[1] * p.tempo / PRESET).toFixed(1));
    };
  }

  /* Chronogramme : trente secondes d'histoire, une ligne par signal. */
  function chronogramme(hote) {
    const LIGNES = [['Montée', 'KM'], ['Descente', 'KD'], ['Ouverture', 'MO'], ['Tempo', 'X4'], ['Fermeture', 'MF']], D = 30, hist = [], s = el('svg', { 'aria-hidden': 'true' }); hote.textContent = ''; hote.append(s); let L = 0, tr = [], pos, dernier = 0;
    const plan = () => {
      const l = Math.round(hote.clientWidth); if (!l || l === L) return; L = l; s.textContent = ''; const g = l < 640 ? 84 : 104, H = 66 + LIGNES.length * 26 + 22; s.setAttribute('viewBox', `0 0 ${L} ${H}`); s.__g = g;
      for (let t = 0; t <= D; t += 10) { const x = g + (L - g - 12) * (1 - t / D); el('path', { d: `M${x} 4V${H - 22}`, class: 'grille-c' }, s); el('text', { x, y: H - 4, 'text-anchor': t ? 'middle' : 'end' }, s, t === 10 && l < 640 ? '' : t ? '−' + t + ' s' : 'maintenant'); }
      el('text', { x: 0, y: 34 }, s, 'Niveau'); pos = el('path', { class: 'trace' }, s); tr = LIGNES.map(([n], i) => { el('text', { x: 0, y: 66 + i * 26 + 18 }, s, n); return el('path', { class: 'creneau' }, s); });
    };
    return {
      note(S) { if (S.t - dernier < .1) return; dernier = S.t; const m = S.p.m; hist.push([S.t, S.z, ...LIGNES.map((l) => !!m[l[1]])]); while (hist.length && hist[0][0] < S.t - D - .2) hist.shift(); },
      dessiner(S) {
        plan(); if (!L || !hist.length) return; const g = s.__g, X = (t) => (g + (L - g - 12) * Math.max(0, 1 - (S.t - t) / D)).toFixed(1); pos.setAttribute('d', 'M' + hist.map((h) => X(h[0]) + ' ' + (50 - h[1] * 14).toFixed(1)).join('L'));
        tr.forEach((e, i) => { const b = 66 + i * 26 + 22; let d = '', v = null; hist.forEach((h) => { const w = h[2 + i]; if (v === null) d = `M${X(h[0])} ${w ? b - 15 : b}`; else if (w !== v) d += `H${X(h[0])}V${w ? b - 15 : b}`; v = w; }); e.setAttribute('d', d + 'H' + (L - 12)); });
      }
    };
  }

  /* ---------- 4. La maquette. 1 = 10 cm ---------- */
  Atelier.definir('automate-ascenseur-principale', function (a) {
    const T = a.T, S = mecanique(), petit = a.hote.clientWidth < 640, PAS = 1.42, Y0 = .52, TX = -1.42, LA = 1.62, PR = 1.5, HT = Y0 + 4 * PAS + .28;
    const alu = a.mat.metal(0xe4e7e7, { roughness: .46, metalness: .7 }), acier = a.mat.metal(0x9da3a6, { roughness: .26 }), noir = a.mat.plastique(0x232625), blanc = a.mat.plastique(0xeceeea), orange = a.mat.peint(0xd4551a), gris = a.mat.plastique(0x8f9793), planche = a.mat.mat(0xf2efe7), chant = a.mat.mat(0xb98d5a);
    const poser = (m, x, y, z, parent) => { m.position.set(x, y, z); a.aj(m, parent); return m; };
    a.soleil({ pos: [-5.5, 10, 8], cible: [0, 2.4, 0], etendue: 5.4, force: 2.2 }); a.sol({ y: -.34, opacite: .24 });

    /* Socle en contreplaqué stratifié, sur quatre patins. */
    poser(a.boite(6.9, .17, 3, chant, .02), 0, -.095, 0); poser(a.boite(6.9, .03, 3, planche, .012), 0, 0, 0); [[-3.1, 1.2], [3.1, 1.2], [-3.1, -1.2], [3.1, -1.2]].forEach(([x, z]) => poser(a.cyl(.15, .16, a.mat.caoutchouc(), 'y', 28), x, -.26, z));

    /* Profilé aluminium rainuré, dessiné en coupe puis extrudé. */
    const coupe = (() => { const c = .1, r = .032, f = .045, s = new T.Shape(), q = []; for (let i = 0; i < 4; i++) { const w = i * Math.PI / 2, R = (x, y) => [x * Math.cos(w) - y * Math.sin(w), x * Math.sin(w) + y * Math.cos(w)]; q.push(R(c, -c), R(c, -r), R(c - f, -r), R(c - f, r), R(c, r)); } q.forEach((p, i) => (i ? s.lineTo(...p) : s.moveTo(...p))); s.closePath(); return s; })();
    const profile = (l, axe) => { const g = new T.ExtrudeGeometry(coupe, { depth: l, bevelEnabled: false }); g.translate(0, 0, -l / 2); if (axe === 'y') g.rotateX(Math.PI / 2); else if (axe === 'x') g.rotateY(Math.PI / 2); return new T.Mesh(g, alu); };
    for (const x of [-1, 1]) for (const z of [-1, 1]) poser(profile(HT, 'y'), TX + x * LA / 2, HT / 2, z * PR / 2);
    for (const y of [.12, HT - .1]) { for (const z of [-1, 1]) poser(profile(LA - .2, 'x'), TX, y, z * PR / 2); for (const x of [-1, 1]) poser(profile(PR - .2, 'z'), TX + x * LA / 2, y, 0); }

    /* Fond de gaine, imprimé avec les numéros de niveau. */
    const fond = a.texture(512, 2048, (c, l, h) => { c.fillStyle = '#f0eee6'; c.fillRect(0, 0, l, h); const e = h / (HT - .4); c.textAlign = 'left'; NIV.forEach((n) => { const y = h - (Y0 + n * PAS - .2) * e; c.fillStyle = '#cfccc1'; c.fillRect(0, y - 3, l, 6); c.fillStyle = '#2a2f2c'; c.font = '500 150px "Hanken Grotesk"'; c.fillText(n, 34, y - 230); }); });
    const mf = new T.Mesh(new T.PlaneGeometry(LA - .16, HT - .4), new T.MeshStandardMaterial({ map: fond, roughness: .85 })); poser(mf, TX, HT / 2, -PR / 2 + .06); poser(a.boite(LA - .14, HT - .38, .04, planche, .01), TX, HT / 2, -PR / 2 + .035);

    /* Seuils de palier et encadrements. */
    const LP = .92, HP = 1.02;
    NIV.forEach((n) => { const y = Y0 + n * PAS; poser(a.boite(LA - .22, .07, .24, gris, .012), TX, y - .05, PR / 2 - .02); poser(a.boite(LA + .16, .055, .5, planche, .012), TX, y - .045, PR / 2 + .34); poser(a.boite(LA + .16, .03, .03, alu, .006), TX, y - .045, PR / 2 + .6); });

    /* Guides, treuil et poulies. */
    for (const x of [-1, 1]) poser(a.cyl(.032, HT - .5, acier, 'y', 20), TX + x * .66, HT / 2, -.38);
    const TOIT = HT + .02; poser(a.boite(LA + .1, .08, PR + .1, alu, .015), TX, TOIT + .04, 0);
    const poulie = a.groupe(), jante = a.cyl(.36, .1, noir, 'x', 56); poulie.add(jante, a.cyl(.29, .13, orange, 'x', 48)); for (let i = 0; i < 5; i++) { const b = a.cyl(.05, .15, noir, 'x', 18), w = i * 2 * Math.PI / 5; b.position.set(0, .18 * Math.cos(w), .18 * Math.sin(w)); poulie.add(b); } a.aj(poulie); poulie.position.set(TX, TOIT + .5, -.1);
    for (const x of [-.17, .17]) poser(a.boite(.06, .62, .34, alu, .012), TX + x, TOIT + .38, 0); poser(a.cyl(.045, .5, acier, 'x', 20), TX + .05, TOIT + .5, 0);
    poser(a.boite(.34, .42, .42, a.mat.peint(0x3c4a52), .04), TX + .42, TOIT + .5, 0); poser(a.cyl(.2, .52, a.mat.peint(0x56666f), 'x', 40), TX + .84, TOIT + .5, 0); poser(a.cyl(.205, .06, noir, 'x', 40), TX + 1.12, TOIT + .5, 0);

    /* Cabine : caisse ouverte vers l'avant, deux vantaux coulissants. */
    const cab = a.groupe(), CL = 1.08, CP = .9, CH = 1.12, zc = .1; a.aj(cab); cab.position.set(TX, 0, 0);
    const pc = (m, x, y, z) => { m.position.set(x, y, z + zc); cab.add(m); return m; };
    pc(a.boite(CL, .06, CP, noir, .012), 0, .01, 0); pc(a.boite(CL, .07, CP, orange, .015), 0, CH, 0); pc(a.boite(.045, CH - .04, CP, orange, .012), -CL / 2 + .022, CH / 2, 0); pc(a.boite(.045, CH - .04, CP, orange, .012), CL / 2 - .022, CH / 2, 0); pc(a.boite(CL - .06, CH - .06, .035, a.mat.plastique(0xf4e3cf), .008), 0, CH / 2, -CP / 2 + .03);
    const plafond = pc(a.boite(CL - .3, .02, CP - .34, a.mat.lueur(0xfff1d6), .005), 0, CH - .045, 0); plafond.userData.ombre = false; const lampe = new T.PointLight(0xffe4bd, 1.1, 2.2, 1.6); lampe.position.set(0, CH - .22, zc + .1); cab.add(lampe);
    pc(a.boite(.3, .1, .2, acier, .02), 0, CH + .08, .26 - zc); for (const x of [-1, 1]) pc(a.boite(.2, .1, .16, noir, .02), x * .6, CH * .8, -.38 - zc), pc(a.boite(.2, .1, .16, noir, .02), x * .6, .14, -.38 - zc);
    pc(a.boite(CL, .09, .07, alu, .01), 0, CH - .05, CP / 2 + .03); pc(a.boite(CL, .035, .09, alu, .01), 0, .02, CP / 2 + .03);
    const vantaux = [-1, 1].map((c) => { const g = a.groupe(a.boite(CL / 2 - .015, CH - .16, .03, a.mat.metal(0xb4babb, { roughness: .42, metalness: .75 }), .006)), v = a.boite(.17, .56, .034, a.mat.verre(0x31444a, { opacity: .82 }), .01); v.position.set(-c * .1, .08, 0); g.add(v); g.position.set(c * CL / 4, CH / 2 - .03, zc + CP / 2 + .035); cab.add(g); return [g, c]; });
    a.aj(cab);
    const colis = a.groupe(a.boite(.34, .3, .34, a.mat.mat(0xc79a63), .015)), ruban = a.boite(.345, .305, .07, a.mat.plastique(0xe6cf9f), .012); colis.add(ruban); colis.position.set(.02, .19, zc + CP / 2 + .06); cab.add(colis); a.aj(colis, cab);

    /* Câble de traction et contrepoids, de l'autre côté de la poulie. */
    const corde = a.mat.metal(0x55595b, { roughness: .5 }), brin = () => a.aj(new T.Mesh(new T.CylinderGeometry(.018, .018, 1, 10), corde)), b1 = brin(), b2 = brin(), cp = a.aj(a.groupe(a.boite(.62, .82, .13, a.mat.peint(0x3c4a52), .02), a.boite(.66, .05, .16, orange, .01)));

    /* Capteurs de niveau : une tête inductive par palier, avec son voyant. */
    const voyant = (c) => { const eteint = new T.Color(c).multiplyScalar(.22), vif = new T.Color(c), m = new T.MeshBasicMaterial({ color: eteint.clone(), toneMapped: false }); return { m, etat(v) { m.color.copy(v ? vif : eteint); } }; };
    const capt = NIV.map((n) => { const y = Y0 + n * PAS + .56, x = TX - LA / 2 - .02, k = voyant(0xff8a1f); poser(a.boite(.1, .26, .16, alu, .012), x - .1, y, .32); const c = poser(a.cyl(.075, .34, a.mat.metal(0xc2a15a), 'x', 28), x - .04, y, .32); poser(a.cyl(.077, .07, a.mat.plastique(0x2b5fa8), 'x', 28), x + .15, y, .32); const l = poser(a.cyl(.03, .02, k.m, 'z', 16), x - .1, y + .07, .41); l.userData.ombre = false; return { k, c }; });

    /* Boîtes d'appel, sur le montant de droite. */
    const appels = NIV.map((n) => { const g = a.groupe(), k = voyant(0xffb02e), anneau = a.cyl(.12, .05, acier, 'z', 36), b = a.cyl(.088, .09, k.m, 'z', 32); g.add(a.boite(.34, .46, .13, noir, .025)); anneau.position.set(0, -.05, .075); b.position.set(0, -.05, .1); const t = a.texture(96, 64, (c, l, h) => { c.fillStyle = '#eef0ec'; c.font = '500 50px "Hanken Grotesk"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, l / 2, h / 2 + 2); }), e = new T.Mesh(new T.PlaneGeometry(.18, .12), new T.MeshBasicMaterial({ map: t, transparent: true })); e.position.set(0, .14, .068); e.userData.ombre = false; g.add(anneau, b, e); g.position.set(TX + LA / 2 + .02, Y0 + n * PAS + .52, PR / 2 + .17); a.aj(g); g.userData.n = n; return { g, b, k }; });

    /* ---------- L'armoire ---------- */
    const AX = 1.86, AZ = -.35, arm = a.groupe(); arm.position.set(AX, 0, AZ); a.aj(arm); const pa = (m, x, y, z) => { m.position.set(x, y, z); arm.add(m); return m; }, LP2 = 2.72, HP2 = 4.62, yb = .42;
    pa(a.boite(LP2, HP2, .07, a.mat.peint(0xe3e5e0), .02), 0, yb + HP2 / 2, 0); for (const x of [-1.18, 1.18]) { const m = profile(yb + HP2 - .1, 'y'); m.position.set(x, (yb + HP2 - .1) / 2, -.14); arm.add(m); const q = profile(1.1, 'z'); q.position.set(x, .12, -.05); arm.add(q); }
    const goulotte = (x, y, l, h) => { const v = h > l, g = a.boite(v ? .26 : l, v ? h : .26, .3, a.mat.plastique(0xb9bfbb), .01); pa(g, x, y, .19); const n = Math.floor((v ? h : l) / .13), im = new T.InstancedMesh(new T.BoxGeometry(v ? .045 : .035, v ? .035 : .045, .2), a.mat.plastique(0x757d79), n * 2), q = new T.Object3D(); for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) { const u = -(v ? h : l) / 2 + .09 + i * .13; q.position.set(v ? (c ? .125 : -.125) : u, v ? u : (c ? .125 : -.125), .02); q.updateMatrix(); im.setMatrixAt(i * 2 + c, q.matrix); } im.position.copy(g.position); im.userData.ombre = false; arm.add(im); };
    goulotte(0, 4.76, 2.5, .26); goulotte(0, 2.86, 2.5, .26); goulotte(0, .98, 2.5, .26);
    const rail = (y) => { pa(a.boite(2.44, .3, .05, acier, .006), 0, y, .06); pa(a.boite(2.44, .2, .05, a.mat.metal(0x8b9194), .006), 0, y, .085); }; rail(3.8); rail(1.92);

    /* Alimentation. */
    pa(a.boite(.5, 1.1, .82, a.mat.plastique(0xd9dcd7), .03), -.95, 3.8, .5); pa(a.boite(.44, .2, .6, a.mat.plastique(0x3a403d), .02), -.95, 4.27, .52); pa(a.boite(.44, .2, .6, a.mat.plastique(0x3a403d), .02), -.95, 3.33, .52); const va = voyant(0x35c46a); va.etat(true); const la = pa(a.cyl(.03, .02, va.m, 'z', 14), -.83, 4.05, .915); la.userData.ombre = false;

    /* Automate : corps, borniers, et un voyant par entrée et par sortie. */
    const E = ['S0', 'S1', 'S2', 'S3', 'B0', 'B1', 'B2', 'B3', 'PO', 'PF', 'OB'], O = ['KM', 'KD', 'MO', 'MF', 'D0', 'D1', 'D2', 'D3'], PX = .3, PL = 1.72;
    pa(a.boite(PL, 1.16, .56, a.mat.plastique(0xf1f2ee), .03), PX, 3.8, .37); pa(a.boite(PL - .1, .62, .16, a.mat.plastique(0x2e3432), .03), PX, 3.8, .66); for (const y of [-1, 1]) { pa(a.boite(PL - .16, .19, .34, a.mat.plastique(0x2f8f5b), .015), PX, 3.8 + y * .47, .55); }
    const vis = new T.InstancedMesh(new T.CylinderGeometry(.034, .034, .02, 12), acier, 36), q0 = new T.Object3D(); for (let i = 0; i < 36; i++) { q0.position.set(PX - .72 + (i % 18) * .0847, 3.8 + (i < 18 ? .47 : -.47), .725); q0.rotation.set(Math.PI / 2, 0, 0); q0.updateMatrix(); vis.setMatrixAt(i, q0.matrix); } vis.userData.ombre = false; arm.add(vis);
    const face = a.texture(1024, 380, (c, l) => { c.clearRect(0, 0, 1024, 380); c.fillStyle = '#cfd6d1'; c.font = '500 34px "Hanken Grotesk"'; c.textBaseline = 'middle'; c.fillText('ENTRÉES', 26, 44); c.fillText('SORTIES', 26, 226); c.font = '400 32px "Chivo Mono"'; c.textAlign = 'center'; E.forEach((n, i) => c.fillText(n, 60 + i * 84, 158)); O.forEach((n, i) => c.fillText(n[0] === 'D' ? 'L' + n[1] : n, 60 + i * 84, 340)); });
    const fa = pa(new T.Mesh(new T.PlaneGeometry(PL - .16, (PL - .16) * 380 / 1024), new T.MeshBasicMaterial({ map: face, transparent: true })), PX, 3.8, .745); fa.userData.ombre = false;
    const ech = (PL - .16) / 1024, led = (i, y, c) => { const k = voyant(c), m = pa(a.boite(.055, .042, .02, k.m, .004), PX - (PL - .16) / 2 + (60 + i * 84) * ech, 3.8 + (190 - y) * ech, .752); m.userData.ombre = false; return k; }, le = E.map((_, i) => led(i, 104, 0x5fe08a)), lo = O.map((_, i) => led(i, 286, 0xffb02e));

    /* Deux contacteurs, dont le noyau s'enfonce quand la bobine est alimentée. */
    const contacteurs = ['KM', 'KD'].map((n, i) => { const x = -.88 + i * .62; pa(a.boite(.54, .94, .6, a.mat.plastique(0xe9ebe6), .025), x, 1.92, .4); pa(a.boite(.5, .5, .22, a.mat.plastique(0x39413d), .02), x, 1.92, .78); const noyau = pa(a.boite(.2, .16, .12, orange, .015), x, 1.98, .92); const t = a.texture(128, 64, (c) => { c.fillStyle = '#eef0ec'; c.font = '500 44px "Chivo Mono"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, 64, 34); }), e = pa(new T.Mesh(new T.PlaneGeometry(.26, .13), new T.MeshBasicMaterial({ map: t, transparent: true })), x, 1.77, .893); e.userData.ombre = false; for (const y of [-.36, .36]) for (const d of [-.16, 0, .16]) pa(a.cyl(.045, .03, acier, 'z', 16), x + d, 1.92 + y, .705); return { noyau, n }; });
    /* Bornier : une borne par fil venu de la maquette. */
    const BC = [0x9aa29d, 0x9aa29d, 0x9aa29d, 0x9aa29d, 0x9aa29d, 0x9aa29d, 0x2b5fa8, 0x2b5fa8, 0x4b9b46]; BC.forEach((c, i) => { pa(a.boite(.105, .62, .5, a.mat.plastique(c), .012), .3 + i * .112, 1.92, .35); });

    /* Fils : descendants de l'automate, montants du bornier et des contacteurs. */
    const fils = [], coul = [0x2c62c9, 0xc7382f, 0x2b2e2d, 0x2c62c9, 0xd9a21b, 0x2c62c9], W = (x, y, z, m) => { fils.push([m, new T.CatmullRomCurve3([[x, y, z], [x, y - .06, z + .07], [x, y - .19, z - .06], [x, y - .33, .3]].map((p) => new T.Vector3(...p)))]); }, WH = (x, y, z, m) => { fils.push([m, new T.CatmullRomCurve3([[x, y, z], [x, y + .06, z + .07], [x, y + .19, z - .06], [x, y + .33, .3]].map((p) => new T.Vector3(...p)))]); };
    for (let i = 0; i < 16; i++) { if (i < 13) WH(PX - .72 + i * .0847, 4.36, .6, i % 4); if (i < 12) W(PX - .72 + i * .0847, 3.24, .6, (i + 1) % 4); } BC.forEach((_, i) => { WH(.3 + i * .112, 2.24, .4, i % 6); W(.3 + i * .112, 1.6, .4, i % 6); }); [-.88, -.26].forEach((x) => [-.16, 0, .16].forEach((d, i) => { WH(x + d, 2.36, .6, 2); W(x + d, 1.48, .6, i ? 2 : 1); }));
    coul.forEach((c, k) => { const g = fils.filter((f) => f[0] === k).map((f) => new T.TubeGeometry(f[1], 14, .021, 7)); if (g.length) arm.add(new T.Mesh(T.mergeGeometries(g), a.mat.plastique(c, { roughness: .6 }))); });
    a.aj(arm);
    /* Gaine souple, de l'armoire au pied de la maquette. */
    a.aj(a.cable([[AX - 1.1, .84, AZ + .2], [AX - 1.42, .74, AZ + .24], [AX - 1.62, .3, AZ + .3], [AX - 1.9, .1, AZ + .32], [TX + LA / 2 + .3, .1, .02], [TX + LA / 2 + .06, .3, 0]], 0x2b2e2d, .075));
    a.aj(a.cable([[TX + LA / 2 + .13, .14, .3], [TX + LA / 2 + .16, 1.4, .45], [TX + LA / 2 + .13, HT - .5, .4], [TX + LA / 2 + .14, TOIT + .2, .1], [TX + .95, TOIT + .34, .05]], 0x2b2e2d, .035));

    /* Afficheur de niveau, au-dessus de la porte du haut. */
    const aff = a.texture(128, 160, (c, l, h, n) => { c.fillStyle = '#17100c'; c.fillRect(0, 0, l, h); const s = [0x77, 0x24, 0x5d, 0x6d][n || 0], k = [[34, 18, 60, 12], [22, 28, 12, 46], [94, 28, 12, 46], [34, 74, 60, 12], [22, 86, 12, 46], [94, 86, 12, 46], [34, 130, 60, 12]]; k.forEach((r, i) => { c.fillStyle = s >> i & 1 ? '#ff7a2b' : '#33201a'; c.fillRect(...r); }); });
    poser(a.boite(.46, .5, .14, noir, .03), TX, TOIT - .3, PR / 2 + .06); const ea = poser(new T.Mesh(new T.PlaneGeometry(.29, .36), new T.MeshBasicMaterial({ map: aff, toneMapped: false })), TX, TOIT - .3, PR / 2 + .135); ea.userData.ombre = false; ea.castShadow = false;

    /* ---------- Commandes ---------- */
    const h = a.hasard(11); let prochain = 1.2, invite = 0, affiche = -1;
    const appeler = (n) => { S.appeler(n); invite = 14; if (a.enPause) a.pause(false); };
    NIV.forEach((n) => a.bouton('Niveau ' + n, () => appeler(n))); a.bouton('Bloquer la porte', (v) => { S.obstacle = v; invite = 14; if (a.enPause) a.pause(false); }, { actif: false });
    a.clic(appels.map((b) => b.g), (g) => appeler(g.userData.n));

    a.orbite({ cible: [petit ? -.1 : 0, 3.42, 0], az: petit ? 12 : 17, el: 9, dist: 19.4, fov: 27, largeur: petit ? 7.5 : 8.1, amplitude: 58, elMin: 3, elMax: 48 });
    a.etiquette('Automate', [AX + PX, 4.3, AZ + .7], { dx: 34, dy: -84, min: 560 }); a.etiquette('Contacteurs', [AX - .88, 1.5, AZ + .7], { dx: 0, dy: 92, min: 560, detail: 'montée et descente' }); a.etiquette('Capteur de niveau', capt[2].c.position.clone(), { dx: -26, dy: -40, min: 560 }); a.etiquette('Bouton d’appel', [TX + LA / 2 + .1, Y0 + PAS + .47, PR / 2 + .26], { dx: 26, dy: 62, min: 560 });

    const D = (id) => document.getElementById(id), gf = D('ascenseur-grafcet'), ld = D('ascenseur-ladder'), ch = D('ascenseur-chrono'), majG = gf && grafcet(gf), majL = ld && ladder(ld, D('ascenseur-etape'), S.p), chr = ch && chronogramme(ch);
    const rendre = () => {
      const m = S.p.m, y = Y0 + S.z * PAS, o = a.doux(S.porte), yc = TOIT + .5; cab.position.y = y; vantaux.forEach(([g, c]) => { g.position.x = c * (CL / 4 + o * .43); g.scale.x = 1; }); poulie.rotation.x = S.z * PAS / .36; colis.visible = S.obstacle && S.porte > .55;
      const yh = y + CH + .12; b1.position.set(TX, (yh + yc) / 2, .26); b1.scale.y = yc - yh; const ycp = Y0 + .5 + (3 - S.z) * PAS; b2.position.set(TX, (ycp + .4 + yc) / 2, -.46); b2.scale.y = yc - ycp - .4; cp.position.set(TX, ycp, -.5);
      capt.forEach((c, n) => c.k.etat(m['S' + n])); appels.forEach((b, n) => { b.k.etat(m['D' + n]); }); le.forEach((k, i) => k.etat(m[E[i]])); lo.forEach((k, i) => k.etat(m[O[i]])); contacteurs.forEach((c) => { c.noyau.position.z = m[c.n] ? .885 : .925; });
      const n = Math.round(S.z); if (n !== affiche) { affiche = n; aff.redessiner(n); }
      if (majG) majG(m); if (majL) majL(); if (chr) chr.dessiner(S);
    };
    /* Sans visiteur aux commandes, les appels arrivent tout seuls. Trente secondes sont jouées d'avance pour remplir le chronogramme. */
    const vivre = (dt) => {
      invite -= dt; prochain -= dt; if (invite < 0 && prochain < 0) { const libre = !NIV.some((n) => S.p.m['D' + n]); if (libre || h() < .35) { let n; do n = Math.floor(h() * 4); while (Math.abs(n - S.z) < .3); S.appeler(n); if (h() < .45) S.appeler(Math.floor(h() * 4)); } prochain = 3 + h() * 4; }
      S.pas(dt, chr && chr.note);
    };
    for (let i = 0; i < 640; i++) vivre(.05); rendre();
    return {
      pas(dt) { vivre(dt); rendre();
      }, get etat() { return S; }, taille() { if (chr) chr.dessiner(S); }
    };
  });
  window.AscenseurTest = { mecanique, RESEAUX };
})();
