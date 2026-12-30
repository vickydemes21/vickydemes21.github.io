/* Atelier : le socle commun de toutes les scènes 3D du site.
   Une scène se déclare avec Atelier.definir('nom', function (a) { ... return { pas(dt, t) {} } })
   et se place dans la page avec <div class="scene" data-scene="nom"></div>.
   Repère : y vers le haut. Tout est calculé, aucune image n'est utilisée pour la 3D. */
(function () {
  'use strict';
  const T = window.THREE, V = (p) => (p && p.isVector3 ? p : new T.Vector3(p[0], p[1], p[2]));
  const fabriques = {}, actives = new Map();
  const mouvementReduit = matchMedia('(prefers-reduced-motion: reduce)');
  const ICONES = { pause: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 2h4v12H3zM9 2h4v12H9z"/></svg>', lecture: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2l10 6-10 6z"/></svg>' };
  const EN = document.documentElement.lang === 'en';
  const el = (tag, classe, texte) => { const e = document.createElement(tag); if (classe) e.className = classe; if (texte != null) e.textContent = texte; return e; };
  let numero = 0;

  /* Lumière d'ambiance : un studio photo fait de panneaux lumineux, calculé une fois par scène. */
  function studio(rendu) {
    const s = new T.Scene(), g = new T.BoxGeometry(1, 1, 1);
    const piece = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0x8d938f, side: T.BackSide })); piece.scale.set(20, 12, 20); s.add(piece);
    const panneau = (x, y, z, l, h, p, f) => { const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: new T.Color(f, f, f) })); m.position.set(x, y, z); m.scale.set(l, h, p); s.add(m); };
    panneau(0, 5.9, 0, 12, .1, 8, 5.5); panneau(-9.8, 1.5, 2, .1, 6, 9, 3.2); panneau(9.8, 1, -3, .1, 5, 6, 1.6); panneau(2, 1, 9.8, 8, 4, .1, 1.5); panneau(0, -5.9, 0, 20, .1, 20, .55);
    const p = new T.PMREMGenerator(rendu), c = p.fromScene(s, .03); p.dispose(); s.traverse((o) => o.material && o.material.dispose()); g.dispose();
    return c;
  }

  function creer(hote, nom) {
    const fabrique = fabriques[nom]; if (!fabrique || hote.__scene) return null;
    let rendu;
    try { rendu = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch (e) { return sans3D(hote); }
    rendu.debug.checkShaderErrors = false; rendu.setClearColor(0, 0); rendu.toneMapping = T.NeutralToneMapping; rendu.toneMappingExposure = 1; rendu.shadowMap.type = T.PCFSoftShadowMap;
    /* Sans carte graphique, WebGL est calculé par le processeur : image fixe, réduite et sans ombres, pour que la page reste fluide. */
    const gl = rendu.getContext(), inf = gl.getExtension('WEBGL_debug_renderer_info'), logiciel = /swiftshader|llvmpipe|softpipe|basic render|warp/i.test(inf ? gl.getParameter(inf.UNMASKED_RENDERER_WEBGL) : ''); rendu.shadowMap.enabled = !logiciel;
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, .05, 400);
    const env = studio(rendu); scene.environment = env.texture; scene.environmentIntensity = .62;
    const toile = rendu.domElement; toile.setAttribute('aria-hidden', 'true'); hote.prepend(toile); if (hote.getAttribute('role') === 'img') hote.setAttribute('role', 'group');
    const calque = el('div', 'calque'), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); calque.append(svg); hote.append(calque);
    const plateau = hote.closest('.plateau') || hote.parentElement; let barre = plateau.querySelector('[data-reglages="' + nom + '"]') || hote.nextElementSibling;
    if (!barre || !barre.classList.contains('reglages')) { barre = el('div', 'reglages'); hote.after(barre); }
    barre.textContent = ''; let boite = null;

    const etiquettes = [], nettoyer = [], textures = [];
    const a = {
      T, nom, hote, toile, scene, camera, rendu, calque, reglages: barre, reduit: mouvementReduit.matches, L: 0, H: 0, etroit: false, dpr: 1, t: 0,

      /* Ajoute un objet à la scène, ombres activées. */
      aj(o, parent) { o.traverse((m) => { if (m.isMesh && m.userData.ombre !== false) { m.castShadow = true; m.receiveShadow = true; } }); (parent || scene).add(o); return o; },
      groupe(...enfants) { const g = new T.Group(); enfants.forEach((e) => g.add(e)); return g; },

      /* Matières. Couleurs mates et franches : l'éclairage fait le reste. */
      mat: {
        plastique: (c, o) => new T.MeshStandardMaterial({ color: c, roughness: .52, metalness: 0, ...o }),
        mat: (c, o) => new T.MeshStandardMaterial({ color: c, roughness: .9, metalness: 0, ...o }),
        metal: (c, o) => new T.MeshStandardMaterial({ color: c == null ? 0xc3c8ca : c, roughness: .32, metalness: .9, ...o }),
        peint: (c, o) => new T.MeshPhysicalMaterial({ color: c, roughness: .42, metalness: .05, clearcoat: .5, clearcoatRoughness: .3, ...o }),
        caoutchouc: (o) => new T.MeshStandardMaterial({ color: 0x1b1d1c, roughness: .88, metalness: 0, ...o }),
        verre: (c, o) => new T.MeshPhysicalMaterial({ color: c == null ? 0xffffff : c, roughness: .06, metalness: 0, transparent: true, opacity: .28, clearcoat: 1, depthWrite: false, ...o }),
        lueur: (c, o) => new T.MeshBasicMaterial({ color: c, toneMapped: false, ...o })
      },

      /* Formes de base. Les arêtes sont toujours adoucies : c'est ce qui accroche la lumière. */
      boite(l, h, p, m, r) { const g = r === 0 ? new T.BoxGeometry(l, h, p) : new T.RoundedBoxGeometry(l, h, p, 3, Math.min(r == null ? Math.min(l, h, p) * .08 : r, Math.min(l, h, p) / 2.01)); return new T.Mesh(g, m); },
      /* Cylindre d'axe 'x', 'y' ou 'z', avec chanfrein. */
      cyl(r, h, m, axe, seg) {
        const c = Math.min(r, h) * .08, p = [[0, -h / 2], [r - c, -h / 2], [r, -h / 2 + c], [r, h / 2 - c], [r - c, h / 2], [0, h / 2]].map((q) => new T.Vector2(q[0], q[1]));
        const pts = []; p.forEach((q, i) => { pts.push(q); if (i > 0 && i < p.length - 1) pts.push(q.clone()); });
        const g = new T.LatheGeometry(pts, seg || 48); g.computeVertexNormals(); const nn = g.attributes.normal, np = pts.length, n1 = new T.Vector3(), n2 = new T.Vector3(); for (let j = 0; j < np; j++) { const k = (seg || 48) * np + j; n1.fromBufferAttribute(nn, j); n2.fromBufferAttribute(nn, k); n1.add(n2).normalize(); nn.setXYZ(j, n1.x, n1.y, n1.z); nn.setXYZ(k, n1.x, n1.y, n1.z); } if (axe === 'x') g.rotateZ(Math.PI / 2); else if (axe === 'z') g.rotateX(Math.PI / 2);
        return new T.Mesh(g, m);
      },
      sphere(r, m, seg) { return new T.Mesh(new T.SphereGeometry(r, seg || 40, Math.round((seg || 40) / 2)), m); },
      extrusion(forme, h, m, o) { const g = new T.ExtrudeGeometry(forme, { depth: h, bevelEnabled: true, bevelSize: h * .06, bevelThickness: h * .06, bevelSegments: 2, curveSegments: 24, ...o }); return new T.Mesh(g, m); },
      /* Câble souple passant par des points. */
      cable(points, c, r, m) { const g = new T.TubeGeometry(new T.CatmullRomCurve3(points.map(V), false, 'centripetal'), Math.max(24, points.length * 12), r || .02, 8); return new T.Mesh(g, m || a.mat.plastique(c, { roughness: .6 })); },
      /* Texture dessinée au canvas 2D. dessin(ctx, l, h) ; rappeler .redessiner() pour la mettre à jour. */
      texture(l, h, dessin) {
        const c = el('canvas'); c.width = l; c.height = h; const x = c.getContext('2d'), t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
        t.redessiner = (...p) => { x.clearRect(0, 0, l, h); dessin(x, l, h, ...p); t.needsUpdate = true; a.demander(); }; dessin(x, l, h); textures.push(t); return t;
      },

      /* Lumière principale. etendue : demi-largeur de la zone éclairée avec ombres. */
      soleil(o) {
        o = { pos: [-4, 8, 5], cible: [0, 0, 0], etendue: 6, force: 2.4, couleur: 0xffffff, carte: 2048, ...o };
        const l = new T.DirectionalLight(o.couleur, o.force); l.position.set(...o.pos); l.target.position.set(...o.cible); l.castShadow = true;
        const c = l.shadow.camera, d = l.position.distanceTo(l.target.position); c.left = c.bottom = -o.etendue; c.right = c.top = o.etendue; c.near = Math.max(.01, d - o.etendue * 2.5); c.far = d + o.etendue * 2.5;
        l.shadow.mapSize.set(o.carte, o.carte); l.shadow.normalBias = o.etendue / o.carte * 3; l.shadow.bias = -.0004; l.shadow.radius = 3; scene.add(l, l.target); return l;
      },
      /* Sol transparent qui ne reçoit que les ombres : l'objet repose sur la couleur de la page. */
      sol(o) { o = { y: 0, taille: 60, opacite: .26, ...o }; const m = new T.Mesh(new T.PlaneGeometry(o.taille, o.taille), new T.ShadowMaterial({ opacity: o.opacite, color: 0x10201c })); m.rotation.x = -Math.PI / 2; m.position.y = o.y; m.receiveShadow = true; m.userData.ombre = false; scene.add(m); return m; },
      /* Sol opaque. */
      dalle(c, o) { o = { y: 0, taille: 60, ...o }; const m = new T.Mesh(new T.PlaneGeometry(o.taille, o.taille), a.mat.mat(c, o.mat)); m.rotation.x = -Math.PI / 2; m.position.y = o.y; m.receiveShadow = true; m.userData.ombre = false; scene.add(m); return m; },

      /* Caméra tournante. Angles en degrés. el ne descend jamais sous elMin (2° au minimum) : on ne voit jamais le dessous.
         largeur : largeur de la scène qui doit rester visible, quel que soit l'écran. */
      orbite(o) {
        const c = Object.assign({ cible: [0, 0, 0], az: 30, el: 18, dist: 10, fov: 30, largeur: 0, amplitude: 180, elMin: 4, elMax: 70, auto: 0, libre: true }, o); c.cible = V(c.cible).clone(); c.elMin = Math.max(2, c.elMin);
        const az0 = c.az; let va = 0, ve = 0; a.vue = c; camera.fov = c.fov;
        c.placer = () => {
          c.el = Math.max(c.elMin, Math.min(c.elMax, c.el)); if (c.amplitude < 180) c.az = Math.max(az0 - c.amplitude, Math.min(az0 + c.amplitude, c.az));
          let d = c.dist; if (c.largeur && a.L) d = Math.max(d, c.largeur / 2 / Math.tan(T.MathUtils.degToRad(c.fov / 2)) / (a.L / a.H));
          const z = T.MathUtils.degToRad(c.az), e = T.MathUtils.degToRad(c.el); camera.position.set(c.cible.x + d * Math.sin(z) * Math.cos(e), c.cible.y + d * Math.sin(e), c.cible.z + d * Math.cos(z) * Math.cos(e)); camera.lookAt(c.cible);
        };
        c.pas = (dt) => { if (saisie) return; if (c.auto && !a.enPause) c.az += c.auto * dt; if (Math.abs(va) + Math.abs(ve) > .02) { c.az += va * dt * 60; c.el += ve * dt * 60; va *= Math.pow(.9, dt * 60); ve *= Math.pow(.9, dt * 60); a.demander(); } c.placer(); };
        let saisie = null;
        if (c.libre) {
          hote.classList.add('saisissable');
          const bas = (e) => { if (e.button || e.target.closest('button,input,a')) return; saisie = [e.clientX, e.clientY, e.pointerId, 0]; };
          const bouge = (e) => { if (!saisie || e.pointerId !== saisie[2]) return; const dx = e.clientX - saisie[0], dy = e.clientY - saisie[1]; saisie[3] += Math.abs(dx) + Math.abs(dy); if (saisie[3] > 4) { hote.classList.add('saisie'); if (!hote.hasPointerCapture(e.pointerId)) hote.setPointerCapture(e.pointerId); a.aGlisse = true; } va = -dx * .3; ve = e.pointerType === 'touch' ? 0 : dy * .2; c.az += va; c.el += ve; saisie[0] = e.clientX; saisie[1] = e.clientY; c.placer(); a.demander(); };
          const haut = () => { saisie = null; hote.classList.remove('saisie'); setTimeout(() => { a.aGlisse = false; }, 0); };
          a.ecoute(hote, 'pointerdown', bas); a.ecoute(hote, 'pointermove', bouge); a.ecoute(hote, 'pointerup', haut); a.ecoute(hote, 'pointercancel', haut);
          /* Au clavier : les flèches tournent la caméra quand la scène a le focus. */
          const FLECHES = { ArrowLeft: [-2.4, 0], ArrowRight: [2.4, 0], ArrowUp: [0, 1.4], ArrowDown: [0, -1.4] };
          a.ecoute(hote, 'keydown', (e) => { const f = e.target === hote && FLECHES[e.key]; if (!f) return; e.preventDefault(); va = f[0]; ve = f[1]; a.demander(); });
        }
        c.placer(); return c;
      },

      /* Étiquette HTML reliée à un point 3D. ancre : Vector3 (suivi en direct), Object3D ou [x,y,z]. dx, dy : décalage à l'écran en px.
         min : largeur de scène sous laquelle l'étiquette disparaît. */
      etiquette(texte, ancre, o) {
        o = { dx: 0, dy: -40, min: 0, trait: true, classe: '', ...o }; const e = el('span', 'etiq ' + o.classe), l = document.createElementNS('http://www.w3.org/2000/svg', 'line'); e.append(document.createTextNode(texte)); if (o.detail) e.append(el('small', '', o.detail)); calque.append(e); if (o.trait) svg.append(l);
        const q = { e, l, o, ancre: Array.isArray(ancre) ? V(ancre) : ancre, visible: true, texte(s) { if (e.firstChild.nodeValue !== s) e.firstChild.nodeValue = s; }, retirer() { e.remove(); l.remove(); etiquettes.splice(etiquettes.indexOf(q), 1); } }; etiquettes.push(q); return q;
      },
      /* Cote technique entre deux points 3D. decal : décalage [x,y,z] de la ligne de cote. */
      cote(p, q, texte, o) {
        o = { decal: [0, 0, 0], couleur: null, ...o }; const d = V(o.decal), A = V(p).clone().add(d), B = V(q).clone().add(d), n = d.lengthSq() ? d.clone().normalize() : new T.Vector3(0, 1, 0), k = A.distanceTo(B) * .03 + .01;
        const pts = [A, B, A.clone().addScaledVector(n, -k), A.clone().addScaledVector(n, k), B.clone().addScaledVector(n, -k), B.clone().addScaledVector(n, k)], g = new T.BufferGeometry().setFromPoints(pts), ligne = new T.LineSegments(g, new T.LineBasicMaterial({ color: o.couleur || getComputedStyle(plateau).color, transparent: true, opacity: .7 })); ligne.userData.ombre = false; ligne.raycast = () => {}; scene.add(ligne);
        const e = a.etiquette(texte, A.clone().lerp(B, .5), { dx: 0, dy: 0, trait: false, classe: 'etiq--cote', ...o }); return { ligne, etiquette: e, montrer(v) { ligne.visible = e.visible = v; } };
      },
      ligne(points, c, o) { const g = new T.BufferGeometry().setFromPoints(points.map(V)), m = new T.Line(g, new T.LineBasicMaterial({ color: c, transparent: true, ...o })); m.userData.ombre = false; m.raycast = () => {}; scene.add(m); return m; },

      /* Clic et survol d'objets 3D. fn(objet, impact). */
      clic(objets, fn, survol) { cibles.push({ objets: [].concat(objets), fn, survol }); },

      /* Réglages affichés sous la scène. */
      bouton(texte, fn, o) { const b = el('button', 'touche', texte); b.type = 'button'; b.id = nom + '-' + (++numero); if (o && 'actif' in o) b.setAttribute('aria-pressed', !!o.actif); b.addEventListener('click', () => { if (b.hasAttribute('aria-pressed')) b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); fn(b.getAttribute('aria-pressed') === 'true', b); a.demander(); }); barre.insertBefore(b, boite); return b; },
      segment(titre, choix, valeur, fn) {
        const r = el('div', 'reglage'), s = el('div', 'segment'), i = nom + '-' + (++numero), t = el('span', '', titre); t.id = i; s.setAttribute('role', 'group'); s.setAttribute('aria-labelledby', i); r.append(t, s);
        const bs = choix.map(([v, n]) => { const b = el('button', '', n); b.type = 'button'; b.setAttribute('aria-pressed', v === valeur); b.addEventListener('click', () => choisir(v)); s.append(b); return [v, b]; });
        const choisir = (v, muet) => { bs.forEach(([w, b]) => b.setAttribute('aria-pressed', w === v)); if (!muet) fn(v); a.demander(); }; barre.insertBefore(r, boite); return { choisir };
      },
      curseur(titre, o, fn) {
        o = { min: 0, max: 1, pas: .01, valeur: 0, unite: '', chiffres: null, ...o }; const r = el('label', 'reglage'), i = el('input'), s = el('output'), l = el('span'); i.type = 'range'; i.id = nom + '-' + (++numero); i.min = o.min; i.max = o.max; i.step = o.pas; i.value = o.valeur; r.htmlFor = i.id; i.setAttribute('aria-label', titre); l.append(titre + ' ', s); r.append(l, i);
        const ecrire = () => { s.textContent = a.nombre(+i.value, o.chiffres == null ? (String(o.pas).split('.')[1] || '').length : o.chiffres) + (o.unite ? (o.unite === '°' || (EN && o.unite === '%') ? '' : '\u00a0') + o.unite : ''); i.setAttribute('aria-valuetext', s.textContent); };
        i.addEventListener('input', () => { ecrire(); fn(+i.value); a.demander(); }); ecrire(); barre.insertBefore(r, boite); return { regler(v) { i.value = v; ecrire(); }, get valeur() { return +i.value; } };
      },
      /* Valeur affichée en direct. Retourne une fonction d'écriture. */
      donnee(titre, largeur) { if (!boite) { boite = el('div', 'donnees'); barre.append(boite); } const d = el('div', 'donnee'), b = el('b', '', '\u2013'); d.append(titre, b); if (largeur) b.style.minWidth = largeur + 'ch'; boite.append(d); let v; return (s) => { if (s !== v) { v = s; b.textContent = s; } }; },
      nombre: (n, c) => (Math.abs(n) < .5 * Math.pow(10, -(c || 0)) ? 0 : n).toLocaleString(EN ? 'en-US' : 'fr-FR', { minimumFractionDigits: c || 0, maximumFractionDigits: c || 0 }).replace('-', '\u2212'),

      ecoute(cible, type, fn, o) { cible.addEventListener(type, fn, o); nettoyer.push(() => cible.removeEventListener(type, fn, o)); },
      projeter(p, s) { s = s || new T.Vector3(); s.copy(p).project(camera); return s.set((s.x + 1) / 2 * a.L, (1 - s.y) / 2 * a.H, s.z); },
      doux: (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); },
      vers: (x, but, vitesse, dt) => but + (x - but) * Math.exp(-vitesse * dt),
      /* Suite pseudo-aléatoire reproductible. */
      hasard(graine) { let s = graine >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; },
      demander() { besoin = true; if (!raf && !enBoucle && visible) raf = requestAnimationFrame(boucle); },
      enPause: false, pret: false
    };

    const cibles = [], rayon = new T.Raycaster(), souris = new T.Vector2(); let besoin = true, raf = 0, enBoucle = false, visible = false, t0 = 0, api = {}, cadence = 16, mesures = 0, lent = 0;
    const viser = (e) => { const r = toile.getBoundingClientRect(); souris.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); rayon.setFromCamera(souris, camera); for (const c of cibles) { const i = rayon.intersectObjects(c.objets, true)[0]; if (i) { let o = i.object; while (o && !c.objets.includes(o)) o = o.parent; return [c, o, i]; } } return null; };
    a.ecoute(hote, 'click', (e) => { if (a.aGlisse || !cibles.length || e.target.closest('button,input,a')) return; const v = viser(e); if (v) { v[0].fn(v[1], v[2]); a.demander(); } });
    a.ecoute(hote, 'pointermove', (e) => { if (!cibles.length || e.pointerType === 'touch') return; const v = viser(e); hote.classList.toggle('cliquable', !!v); for (const c of cibles) if (c.survol) c.survol(v && v[0] === c ? v[1] : null); });

    function taille() {
      const l = hote.clientWidth, h = hote.clientHeight; if (!l || !h) return; a.L = l; a.H = h; a.etroit = l < 640; a.dpr = logiciel ? .6 : lent ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      rendu.setPixelRatio(a.dpr); rendu.setSize(l, h, false); if (camera.isPerspectiveCamera) camera.aspect = l / h; if (api.taille) api.taille(l, h); if (a.vue) a.vue.placer(); camera.updateProjectionMatrix(); dessiner();
    }
    const P = new T.Vector3(), W = new T.Vector3();
    function placerEtiquettes() {
      for (const q of etiquettes) {
        if (q.ancre.isObject3D) q.ancre.getWorldPosition(W); else W.copy(q.ancre); a.projeter(W, P); const v = q.visible && a.L >= q.o.min && P.z < 1 && P.x > -60 && P.x < a.L + 60;
        q.e.style.display = q.l.style.display = v ? '' : 'none'; if (!v) continue;
        const k = a.etroit ? .7 : 1, m = a.etroit ? 8 : 16, l = q.e.offsetWidth, h = q.e.offsetHeight; let x = P.x + q.o.dx * k, y = P.y + q.o.dy * k; const dx = q.o.dx;
        let gx = Math.abs(dx) < 12 ? x - l / 2 : dx > 0 ? x : x - l; gx = Math.max(m, Math.min(a.L - l - m, gx)); const gy = Math.max(m / 2, Math.min(a.H - h - m / 2, y - h / 2));
        q.e.style.transform = 'translate(' + gx.toFixed(1) + 'px,' + gy.toFixed(1) + 'px)';
        const bx = Math.abs(dx) < 12 ? Math.max(gx + 4, Math.min(gx + l - 4, P.x)) : dx > 0 ? gx : gx + l, by = Math.abs(dx) < 12 ? (q.o.dy < 0 ? gy + h : gy) : gy + h / 2;
        q.l.setAttribute('x1', P.x.toFixed(1)); q.l.setAttribute('y1', P.y.toFixed(1)); q.l.setAttribute('x2', bx.toFixed(1)); q.l.setAttribute('y2', by.toFixed(1));
      }
    }
    function dessiner() { if (!a.L || !a.pret) return; scene.updateMatrixWorld(); if (api.avantRendu) api.avantRendu(rendu); rendu.render(scene, camera); placerEtiquettes(); }
    function avancer(dt) { if (!a.enPause && api.pas) { a.t += dt; api.pas(dt, a.t); } if (api.toujours) api.toujours(dt); if (a.vue) a.vue.pas(dt); }
    function boucle(maintenant) {
      raf = 0; if (!visible || !a.pret) return; const brut = t0 ? maintenant - t0 : 16; t0 = maintenant; const anime = api.pas && !a.enPause;
      if (anime && brut < 2000) { cadence += (brut - cadence) * .05; if (++mesures > 90 && cadence > 30 && !lent) { lent = 1; mesures = 0; taille(); } }
      /* Une demande d'image faite pendant le calcul vaut pour la suivante : jamais deux boucles en parallèle. */
      besoin = false; enBoucle = true; try { avancer(Math.min(brut, 50) / 1000); dessiner(); } finally { enBoucle = false; }
      if (visible && !raf && ((api.pas && !a.enPause) || besoin)) raf = requestAnimationFrame(boucle); else if (!raf) t0 = 0;
    }
    a.montrer = (v) => { visible = v; t0 = 0; if (v) a.demander(); else if (raf) { cancelAnimationFrame(raf); raf = 0; } };

    try { api = fabrique(a) || {}; } catch (e) { console.error('Scène ' + nom, e); }
    if (api.pas) {
      const b = el('button', 'lecture'); b.type = 'button'; hote.append(b); a.enPause = a.reduit || logiciel;
      const etat = () => { b.innerHTML = a.enPause ? ICONES.lecture : ICONES.pause; b.setAttribute('aria-label', a.enPause ? (EN ? "Play the animation" : "Lancer l’animation") : (EN ? "Pause the animation" : "Mettre l’animation en pause")); }; etat();
      a.pause = (v) => { a.enPause = v == null ? !a.enPause : v; etat(); a.demander(); }; b.addEventListener('click', () => a.pause());
    } else a.pause = () => {};
    const obs = new ResizeObserver(taille); obs.observe(hote); taille();
    /* Les shaders se compilent en arrière-plan : la page défile et répond pendant ce temps, puis la scène apparaît. */
    hote.classList.add('prepare'); let compile = Promise.all([rendu.compileAsync(scene, camera), api.precompiler && api.precompiler()]).catch(() => {}).then(() => {
      compile = null; if (hote.__scene !== a) return; a.pret = true; hote.classList.remove('prepare'); if (a.enPause && api.pas) api.pas(1 / 60, 1 / 60); dessiner(); a.demander();
    });

    a.detruire = () => {
      a.montrer(false); obs.disconnect(); nettoyer.forEach((f) => f()); if (api.detruire) api.detruire(compile);
      const liberer = () => {
      scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach((m) => { for (const k in m) if (m[k] && m[k].isTexture) m[k].dispose(); m.dispose(); }); });
      textures.forEach((t) => t.dispose()); env.dispose(); rendu.dispose(); rendu.forceContextLoss(); };
      if (compile) compile.then(liberer); else liberer();
      toile.remove(); calque.remove(); const b = hote.querySelector('.lecture'); if (b) b.remove(); barre.textContent = ''; hote.classList.remove('saisissable', 'cliquable', 'prepare'); delete hote.__scene; actives.delete(nom);
    };
    /* Pour les tests : avance la simulation sans attendre. */
    a.sauter = (s) => { const p = a.enPause; a.enPause = false; for (let i = 0; i < s * 60; i++) avancer(1 / 60); a.enPause = p; dessiner(); };
    if (!(a.vue && a.vue.libre)) hote.removeAttribute('tabindex');
    a.api = api; hote.__scene = a; actives.set(nom, a); return a;
  }

  function sans3D(hote) { hote.removeAttribute('tabindex'); document.documentElement.classList.add('sans-webgl'); if (hote.querySelector('.sans3d')) return null; const d = el('div', 'sans3d'), p = el('p', '', EN ? "3D is not available in this browser." : "La 3D n’est pas disponible dans ce navigateur."); if (hote.dataset.affiche) { const i = el('img'); i.src = hote.dataset.affiche; i.alt = hote.getAttribute('aria-label') || ''; d.append(i); } else d.append(p); hote.append(d); return null; }

  /* Monte les scènes quand elles approchent de l'écran et les arrête quand elles en sortent. */
  let veille = null;
  document.addEventListener('focusin', (e) => { const h = e.target; if (h.dataset && h.dataset.scene && !h.__scene && creer(h, h.dataset.scene)) h.__scene.montrer(true); });
  function observer(racine) {
    if (veille) veille.disconnect();
    veille = new IntersectionObserver((es) => es.forEach((e) => { const h = e.target; if (e.isIntersecting && !h.__scene) creer(h, h.dataset.scene); if (h.__scene) h.__scene.montrer(e.isIntersecting); }), { rootMargin: '160px 0px' });
    racine.querySelectorAll('[data-scene]').forEach((h) => { veille.observe(h); h.tabIndex = 0; });
  }
  function vider(racine) { racine.querySelectorAll('[data-scene]').forEach((h) => { if (h.__scene) h.__scene.detruire(); }); }

  window.Atelier = { definir(nom, f) { fabriques[nom] = f; }, observer, vider, actives, creer, V };
})();
