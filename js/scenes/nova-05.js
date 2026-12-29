/* NOVA_05 : commande d'un bras KUKA iiwa sous l'eau.
   1. le cœur de commande, écrit pour cette page à partir des équations du rapport ;
   2. la scène du fond marin et le vecteur d'état en direct ;
   3. la scène de l'espace nul ;
   4. les graphiques. */
(function () {
  'use strict';
  const PI = Math.PI, RAD = PI / 180, borne = (x, a, b) => (x < a ? a : x > b ? b : x), doux = (x) => { x = borne(x, 0, 1); return x * x * (3 - 2 * x); };
  const plus = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], moins = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], sc = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norme = (a) => Math.hypot(a[0], a[1], a[2]);
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unite = (a) => { const n = norme(a) || 1; return [a[0] / n, a[1] / n, a[2] / n]; };

  /* ---------- 1. Commande ---------- */
  const LAMBDA = .05, DT = 1 / 40, EPS = .05, SEUIL = .5;
  const org = (M) => [M[9], M[10], M[11]], axeZ = (M) => [M[6], M[7], M[8]];
  /* Jacobienne 6 x 7 au point p : une colonne (vitesse linéaire, vitesse angulaire) par axe, nulle au-delà de l'axe n. */
  const jacobien = (T, p, n) => { const J = []; for (let i = 1; i < 8; i++) { if (i > (n || 7)) { J.push([0, 0, 0, 0, 0, 0]); continue; } const z = axeZ(T[i]), v = croix(z, moins(p, org(T[i]))); J.push([v[0], v[1], v[2], z[0], z[1], z[2]]); } return J; };
  /* Factorisation de Cholesky de J J^T + l2 I. */
  const cholesky = (J, l2) => { const L = []; for (let i = 0; i < 6; i++) { L.push([0, 0, 0, 0, 0, 0]); for (let j = 0; j <= i; j++) { let s = i === j ? l2 : 0; for (let k = 0; k < 7; k++) s += J[k][i] * J[k][j]; for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k]; L[i][j] = i === j ? Math.sqrt(Math.max(s, 1e-14)) : s / L[j][j]; } } return L; };
  const resoudre = (L, b) => { const y = b.slice(); for (let i = 0; i < 6; i++) { for (let k = 0; k < i; k++) y[i] -= L[i][k] * y[k]; y[i] /= L[i][i]; } for (let i = 5; i >= 0; i--) { for (let k = i + 1; k < 6; k++) y[i] -= L[k][i] * y[k]; y[i] /= L[i][i]; } return y; };
  /* Équation maîtresse du rapport : dq = J#(e) + (I - J#J) g, avec J# = J^T (J J^T + lambda^2 I)^-1. */
  const commander = (J, e, g) => { const L = cholesky(J, LAMBDA * LAMBDA), r = e.slice(); if (g) for (let i = 0; i < 6; i++) for (let k = 0; k < 7; k++) r[i] -= J[k][i] * g[k]; const y = resoudre(L, r); return J.map((c, k) => (g ? g[k] : 0) + c[0] * y[0] + c[1] * y[1] + c[2] * y[2] + c[3] * y[3] + c[4] * y[4] + c[5] * y[5]); };
  const manipulabilite = (J) => { const L = cholesky(J, 0); return L.reduce((s, l, i) => s * l[i], 1); };
  /* Écart d'orientation entre la pose et une pince verticale tournée de lacet. */
  const ecartRot = (M, lacet) => { const c = Math.cos(lacet), s = Math.sin(lacet), D = [[c, s, 0], [s, -c, 0], [0, 0, -1]], e = [0, 0, 0]; for (let i = 0; i < 3; i++) { const v = croix([M[i * 3], M[i * 3 + 1], M[i * 3 + 2]], D[i]); e[0] += v[0] / 2; e[1] += v[1] / 2; e[2] += v[2] / 2; } return e; };
  /* Barrière d'obstacle du rapport (équation 3.15). */
  const barriere = (d) => (d < SEUIL ? borne(1 / (Math.max(d, 0) + EPS) - 2, 0, 10) : 0);
  const versSegment = (p, a, b) => { const u = moins(b, a), t = borne(sc(moins(p, a), u) / (sc(u, u) || 1), 0, 1); return plus(a, u, t); };


  /* Simulation du plan de travail, dans le repère du robot (x vers l'avant, z vers le haut, mètres).
     decors : objets fixes { pts: nuage de points de leur surface } ou mobiles { centre(t, courant), r }.
     cibles : { p: point de saisie, lacet: orientation de la pince par rapport au rayon }. */
  const OUTIL = .185, SEGMENTS = [[0, 2, .085], [2, 4, .082], [4, 6, .078], [6, 7, .06]];
  function Simulation(bras, decors, cibles, sol) {
    const h = (() => { let s = 7; return () => { s = (s + 0x6D2B79F5) >>> 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; })();
    const gauss = () => Math.sqrt(-2 * Math.log(h() + 1e-9)) * Math.cos(2 * PI * h());
    const s = { q: [-.35, .25, 0, -1.55, 0, 1.25, 0], qp: null, t: 0, n: 0, decision: 0, dx: [0, 0, 0], dxp: [0, 0, 0], obs: new Float64Array(47), courant: .2, espaceNul: true, cible: 0, suivante: null, phase: 'approche', attente: 0, pince: 1, depart: null, echos: [[], []], xref: null, dMin: 1, trace: [], dq: [0, 0, 0, 0, 0, 0, 0], dqn: [0, 0, 0, 0, 0, 0, 0], delta: 0, sens: 1 };
    s.qp = s.q.slice(); s.T = bras.fk(s.q); s.E = bras.bout(s.T); s.depart = s.E.slice(); s.w = .1;
    const posture = [0, .45, 0, -1.55, 0, 1.1, 0];
    s.position = (d) => (d.r ? d.c : null);
    /* Point le plus proche de p sur la surface d'un objet. */
    const proche = (d, p) => { if (d.r) { const u = moins(p, d.c), n = norme(u) || 1; return { d: n - d.r, p: plus(d.c, u, d.r / n) }; } let m = 1e9, k = 0; const P = d.pts; for (let i = 0; i < P.length; i += 3) { const x = P[i] - p[0], y = P[i + 1] - p[1], z = P[i + 2] - p[2], v = x * x + y * y + z * z; if (v < m) { m = v; k = i; } } return { d: Math.sqrt(m), p: [P[k], P[k + 1], P[k + 2]] }; };
    s.capsules = (T, E) => SEGMENTS.map(([a, b, r]) => [a ? org(T[a]) : [0, 0, 0], org(T[b]), r]).concat([[org(T[7]), E, .05]]);
    /* Un flotteur touché par le bras est repoussé : il est au bout d'une corde. */
    const flotteurs = (T, E) => { const C = s.capsules(T, E); decors.forEach((d) => { if (!d.r) return; const v = d.centre(s.t, s.courant); d.pousse = d.pousse || [0, 0, 0]; let c = plus(v, d.pousse, 1), touche = false; for (let k = 0; k < 2; k++) C.forEach(([a, b, r]) => { const q = versSegment(c, a, b), u = moins(c, q), n = norme(u) || 1, m = r + d.r + .004 - n; if (m > 0) { c = plus(c, u, m / n); touche = true; } }); const e = moins(c, v); d.pousse = touche ? e : [e[0] * .9, e[1] * .9, e[2] * .9]; d.c = c; }); };
    s.sonars = (T) => [plus(plus(org(T[7]), axeZ(T[7]), .01), [T[7][3], T[7][4], T[7][5]], .075), plus(org(T[4]), axeZ(T[4]), .0)];
    s.viser = (i) => { if (i !== s.cible) { s.suivante = i; if (s.phase !== 'atteinte') partir(); } };
    const partir = () => { if (s.suivante == null) { if (s.cible + s.sens < 0 || s.cible + s.sens >= cibles.length) s.sens = -s.sens; s.cible += s.sens; } else s.cible = s.suivante; s.suivante = null; s.phase = 'degagement'; s.depart = s.E.slice(); s.haut = [s.E[0], s.E[1], Math.max(s.E[2], cibles[s.cible].p[2]) + .13]; if (s.E[2] - sol > .24) s.phase = 'approche'; s.trace.length = 0; };
    const but = () => { const c = cibles[s.cible].p; if (s.phase === 'degagement') return s.haut; const r = Math.hypot(c[0] - s.E[0], c[1] - s.E[1]), th = Math.atan2(s.E[1], s.E[0]), rc = Math.hypot(c[0], c[1]), dt = Math.atan2(c[1], c[0]) - th, z = c[2] + .2 * doux((r - .012) / .16); if (Math.abs(dt) < .6) return [c[0], c[1], z]; const a = th + borne(dt, -.6, .6); return [rc * Math.cos(a), rc * Math.sin(a), z]; };

    /* 10 Hz : ce que ferait l'agent. Ici un champ répulsif borné à +-0,1 m, de même forme que la barrière du rapport. */
    const decider = (T) => {
      const c = cibles[s.cible], cap = s.sonars(T), e = moins(c.p, s.E), D = norme(e), b = but(), ALL = [];
      s.echos = cap.map((o) => decors.map((d, k) => ({ k, ...proche(d, o) })).sort((x, y) => x.d - y.d).slice(0, 5));
      s.C = s.capsules(T, s.E); let m = 9; decors.forEach((d) => s.C.slice(1).forEach(([a, z, r]) => { for (let k = 0; k <= 2; k++) { const v = proche(d, plus(a, moins(z, a), k / 2)).d - r; if (v < m) { m = v; s.qui = decors.indexOf(d); } } })); s.dMin = Math.max(0, m);
      let v = [0, 0, 0]; const u = unite(moins(b, s.E)), aile = plus(s.E, axeZ(T[7]), -.09), avant = plus(org(T[6]), moins(org(T[4]), org(T[6])), .4), pres = doux(D / .22);
      decors.forEach((d) => [[s.E, .05], [aile, .06], [org(T[6]), .08], [avant, .08]].forEach(([p, r]) => { const x = proche(d, p), n = unite(moins(p, x.p)), f = barriere(x.d - r) * .042 * (s.phase === 'degagement' ? 1 : pres); if (!f) return; v = plus(v, n, f); const a = sc(u, n); if (a < .3) { let g = plus(u, n, -a); g = plus(g, [0, 0, 1], .35); v = plus(v, unite(g), f * .9); } }));
      const recul = sc(v, u); if (recul < -.045) v = plus(v, u, -.045 - recul);
      const nv = norme(v), mv = s.phase === 'degagement' ? .1 : .5 * D; if (nv > mv) v = v.map((x) => x * mv / nv);
      const B = v.map((x) => borne(x, -.1, .1)); s.dxp = s.dx; s.dx = s.dx.map((x, i) => x + (B[i] - x) * .55);
      const O = s.obs, sp = () => 1 + .02 * gauss(); let i = 0; e.forEach((x) => { O[i++] = borne(x, -1, 1); });
      s.echos.forEach((l, j) => l.forEach((x) => { const n = unite(moins(x.p, cap[j])); O[i++] = borne(x.d * sp(), 0, 1); O[i++] = n[0]; O[i++] = n[1]; O[i++] = n[2]; })); O[i++] = borne(s.w / .21, 0, 1); s.dxp.forEach((x) => { O[i++] = x * 10; });
      s.but = b; s.D = D; s.decision++;
    };
    /* 40 Hz : cinématique inverse amortie et espace nul. */
    s.pas = () => {
      s.t += DT; s.qp = s.q; let T = s.T = bras.fk(s.q); s.E = bras.bout(T); flotteurs(T, s.E);
      if (s.n++ % 4 === 0) decider(T);
      const c = cibles[s.cible], K = 3.6, v = moins(but(), s.E), n = norme(v), a = unite(v), L = Math.min(n, .1); s.xref = plus(plus(s.E, a, L), s.dx, 1);
      const az = Math.atan2(s.E[1], s.E[0]); s.delta += (c.lacet - s.delta) * .04;
      let r = moins(s.xref, s.E); const nr = norme(r); if (nr > .13) r = r.map((x) => x * .13 / nr);
      const e = r.map((x) => K * x).concat(ecartRot(T[7], az + PI + s.delta).map((x) => K * x)), J = jacobien(T, s.E); s.w = manipulabilite(J);
      let g = null; const el = org(T[4]);
      if (s.espaceNul) {
        const Je = jacobien(T, el, 3); let f = [0, 0, 0];
        g = s.q.map((x, i) => -.35 * Math.pow(x / bras.limites[i], 5) + [.5, .12, .7, .12, .5, .1, 0][i] * ((i ? posture[i] : az) - x));
        decors.forEach((d) => { const x = proche(d, el), p = barriere(x.d - .1); if (p) f = plus(f, unite(moins(el, x.p)), p * .45); }); const m = norme(f); if (m > 1.2) f = f.map((x) => x * 1.2 / m); s.fe = (s.fe || [0, 0, 0]).map((x, i) => x + (f[i] - x) * .12);
        const r = Je.map((c) => 16 * sc(c, s.fe)), nr = Math.hypot(...r), kr = nr > 3 ? 3 / nr : 1; g = g.map((x, i) => x + r[i] * kr);
      }
      let dq = commander(J, e, g); const pur = commander(J, e, null), der = .072 * s.courant * (1 + .45 * Math.sin(s.t * 1.7) + .25 * Math.sin(s.t * 4.1 + 1)), dc = commander(J, [.15 * der, der, 0, 0, 0, 0], null);
      const max = Math.max(...dq.map(Math.abs)), k = max > 1.9 ? 1.9 / max : 1; s.dqn = dq.map((x, i) => (x - pur[i]) * k); s.dq = s.dq.map((x, i) => x + (dq[i] * k + dc[i] - x) * .5);
      s.q = s.q.map((x, i) => borne(x + s.dq[i] * DT, -bras.limites[i], bras.limites[i]));
      const err = norme(moins(c.p, s.E));
      if (s.phase === 'degagement' && s.haut[2] - s.E[2] < .05) s.phase = 'approche';
      else if (s.phase === 'approche' && err < .02) { s.phase = 'atteinte'; s.attente = 0; }
      else if (s.phase === 'atteinte') { s.attente += DT; s.pince += ((s.attente < 1 ? 0 : 1) - s.pince) * .18; if (s.attente > 1.5) partir(); }
      if (s.phase !== 'atteinte') s.pince += (1 - s.pince) * .2;
      if (s.n % 2 === 0) { s.trace.push(s.E.slice()); if (s.trace.length > 160) s.trace.shift(); }
      s.err = err;
    };
    return s;
  }

  /* ---------- 2. Le fond marin ---------- */
  const BRUIT = `
float hz(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float bz(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hz(i),hz(i+vec2(1,0)),f.x),mix(hz(i+vec2(0,1)),hz(i+vec2(1,1)),f.x),f.y);}
float fz(vec2 p){return bz(p)*.55+bz(p*2.03+7.1)*.28+bz(p*4.1+3.7)*.17;}`;
  /* Bruit 3D pour les roches et les déchets froissés. */
  const hz3 = (x, y, z) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const bruit3 = (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = doux(x - X), v = doux(y - Y), w = doux(z - Z), m = (a, b, t) => a + (b - a) * t; return m(m(m(hz3(X, Y, Z), hz3(X + 1, Y, Z), u), m(hz3(X, Y + 1, Z), hz3(X + 1, Y + 1, Z), u), v), m(m(hz3(X, Y, Z + 1), hz3(X + 1, Y, Z + 1), u), m(hz3(X, Y + 1, Z + 1), hz3(X + 1, Y + 1, Z + 1), u), v), w) * 2 - 1; };

  /* Vis à tête hexagonale et sa rondelle, posées en (x, y, z). */
  function vis(a, parent, x, y, z, r) { const v = a.cyl(r, r * 1.1, a.mat.metal(0x8b9292, { roughness: .4 }), 'y', 6); v.position.set(x, y + r * .8, z); const o = a.cyl(r * 1.45, r * .28, a.mat.metal(0xb4babb, { roughness: .45 })); o.position.set(x, y + r * .14, z); parent.add(v, o); }
  /* Pince à deux mors et tête de sonar, montées sur la bride de l'axe 7. */
  function outiller(a, bras, avecSonar) {
    const T = a.T, noir = a.mat.plastique(0x1c2022, { roughness: .45, metalness: .3 }), acier = a.mat.metal(0xaab2b4, { roughness: .38 }), g = new T.Group(), m7 = bras.maillons[7];
    const bride = a.cyl(.036, .012, acier, 'z', 40); bride.position.z = .051; const corps = a.cyl(.033, .044, noir, 'z', 40); corps.position.z = .079; const rail = a.boite(.118, .03, .018, noir, .003); rail.position.z = .107; g.add(bride, corps, rail);
    for (let i = 0; i < 6; i++) { const v = a.cyl(.003, .003, acier, 'z', 6); v.position.set(.029 * Math.cos(i * PI / 3), .029 * Math.sin(i * PI / 3), .0585); g.add(v); }
    const mors = [-1, 1].map((c) => { const f = new T.Shape(), d = new T.Group(); f.moveTo(0, 0); f.lineTo(.013, 0); f.lineTo(.013, .03); f.quadraticCurveTo(.018, .058, .005, .086); f.lineTo(-.001, .086); f.quadraticCurveTo(.009, .055, 0, .032); f.closePath(); const e = a.extrusion(f, .022, acier, { bevelSize: .0012, bevelThickness: .0012 }); e.rotation.x = PI / 2; e.position.set(0, .011, 0); const p = a.boite(.004, .02, .03, a.mat.caoutchouc(), .001); p.position.set(.0025, 0, .058); p.rotation.y = -.2; d.add(e, p); d.scale.x = c; d.position.z = .113; g.add(d); return d; });
    const tetes = [];
    if (avecSonar) {
      const tete = () => { const s = new T.Group(), b = a.boite(.05, .03, .056, noir, .005), v = a.boite(.042, .004, .046, a.mat.plastique(0x4a565a, { roughness: .2 }), .002), p = a.boite(.022, .03, .03, acier, .002); v.position.y = .0155; p.position.y = -.022; const c = a.cyl(.006, .014, noir, 'x', 16); c.position.set(.031, 0, .012); s.add(b, v, p, c); return s; };
      const s7 = tete(); s7.position.set(0, .078, -.002); m7.add(s7); const s4 = tete(); s4.position.set(0, 0, .108); s4.rotation.x = PI / 2; bras.maillons[4].add(s4); tetes.push(s7, s4);
    }
    m7.add(g); [g, ...tetes].forEach((o) => o.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }));
    return { ouvrir(k) { mors.forEach((d, i) => { d.position.x = (i ? 1 : -1) * (.032 + .017 * k); }); }, tetes };
  }

  Atelier.definir('nova-05-principale', function (a) {
    const T = a.T, H0 = .15, nettoyer = [], fond = new T.Color(getComputedStyle(a.hote).getPropertyValue('--plateau').trim() || '#0d2b33'), uT = { value: 0 }, uC = { value: .2 }, h = a.hasard(11);
    const W = (p, v) => (v || new T.Vector3()).set(p[1], p[2] + H0, p[0]), R = (x, y, z) => [z, x, y - H0];
    a.scene.fog = new T.FogExp2(fond, .235);

    /* Lumière : un faisceau qui tombe de la surface, modulé par les caustiques, et une ambiance bleu-vert. */
    const caustique = new T.WebGLRenderTarget(512, 512, { depthBuffer: false }), ecran = new T.Scene(), cadreur = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const mc = new T.ShaderMaterial({ uniforms: { t: uT }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 v;uniform float t;
vec2 g(vec2 i){i=fract(i*vec2(.1031,.103)+.11);i+=dot(i,i.yx+33.33);return fract(vec2((i.x+i.y)*i.x,(i.x+i.y)*i.y)*17.3);}
float c(vec2 p,float s){vec2 i=floor(p),f=p-i;float a=9.,b=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 o=vec2(x,y),r=g(i+o+s);r=.5+.42*sin(t*.9+6.2831*r);r+=o-f;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(b)-sqrt(a);}
void main(){vec2 p=v*17.;p+=.35*vec2(sin(p.y*.9+t*.35),cos(p.x*.8-t*.3));float k=exp(-c(p,0.)*7.)*.62+exp(-c(p*.62+4.,3.)*8.)*.55;gl_FragColor=vec4(vec3(.5+2.1*k*k+.45*k)*vec3(.92,1.,1.),1.);}` });
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2), mc); ecran.add(quad);
    const spot = new T.SpotLight(0xeefaf6, 8.6, 0, .5, 1, 0); spot.position.set(-1.5, 5.4, 2.1); spot.target.position.set(.05, .1, .1); spot.castShadow = true; spot.map = caustique.texture; spot.shadow.mapSize.set(2048, 2048); spot.shadow.bias = -.0004; spot.shadow.normalBias = .012; spot.shadow.radius = 5; spot.shadow.camera.near = 2; spot.shadow.camera.far = 10; a.scene.add(spot, spot.target);
    a.scene.add(new T.HemisphereLight(0x7fb3b8, 0x4a5f56, 1.1)); const contre = new T.DirectionalLight(0x9fd6da, .9); contre.position.set(3, 2.4, -4); a.scene.add(contre);
    const amb = new T.Scene(), pan = (c, x, y, z, l, k, p, s) => { const m = new T.Mesh(new T.BoxGeometry(l, k, p), new T.MeshBasicMaterial({ color: c, side: s || T.FrontSide })); m.position.set(x, y, z); amb.add(m); }; pan(0x2c5a62, 0, 0, 0, 20, 12, 20, T.BackSide); pan(new T.Color(2.6, 3.4, 3.4), -2, 5.8, 1, 9, .1, 7); pan(new T.Color(.9, 1.25, 1.25), 9.7, 1.5, -2, .1, 5, 6); pan(0x3d5650, 0, -5.8, 0, 20, .1, 20);
    const pm = new T.PMREMGenerator(a.rendu), env = pm.fromScene(amb, .04); pm.dispose(); amb.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); a.scene.environment = env.texture; a.scene.environmentIntensity = .62;

    /* Sable : rides asymétriques, calculées dans le nuanceur, assombries au pied des objets. */
    const pieds = []; const uP = { value: [] }, pied = (x, z, r, f) => pieds.push(new T.Vector4(x, z, r, f));
    const sable = new T.MeshStandardMaterial({ color: 0x867e69, roughness: .96, metalness: 0, envMapIntensity: .7 });
    const NP = 16; sable.onBeforeCompile = (s) => {
      s.uniforms.uP = uP; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=vec2(position.x,-position.y);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vS;uniform vec4 uP[${NP}];float hR;${BRUIT}
float phase(vec2 p){return dot(p,vec2(.93,.37))*66.+(fz(p*1.9)-.5)*13.+(bz(p*6.3)-.5)*1.7;}
float ride(vec2 p){float f=phase(p);float s=sin(f+.55*sin(f));float k=smoothstep(.12,.6,fz(p*.8+20.));return pow(.5+.5*s,1.35)*mix(.35,1.,k);}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
float larg=fwidth(phase(vS));float net=1.-smoothstep(.7,2.4,larg);hR=mix(.45,ride(vS),net);
float grain=bz(vS*520.)*.6+bz(vS*1300.)*.4;float gn=1.-smoothstep(.3,1.4,fwidth(vS.x)*520.);
diffuseColor.rgb*=mix(.6,1.14,hR)*(1.+(grain-.5)*.34*gn);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.72,.8,.74),smoothstep(.45,.8,fz(vS*1.1+3.))*.6);
float occ=1.;for(int i=0;i<${NP};i++){if(uP[i].z>0.){float d=length(vS-uP[i].xy)/uP[i].z;occ*=1.-uP[i].w*exp(-pow(max(d-.72,0.)*3.4,1.25));}}diffuseColor.rgb*=occ;`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{float e=.0035;float n2=net*.0145;float h0=ride(vS);vec2 gr=vec2(ride(vS+vec2(e,0.))-h0,ride(vS+vec2(0.,e))-h0)/e*n2;gr+=(vec2(bz(vS*430.+9.),bz(vS*430.+31.))-.5)*.28*gn;vec3 nM=normalize(vec3(-gr.x,1.,-gr.y));normal=normalize((viewMatrix*vec4(nM,0.)).xyz);}`);
    };
    const gs = new T.PlaneGeometry(22, 22, 150, 150), ps = gs.attributes.position; for (let i = 0; i < ps.count; i++) { let x = ps.getX(i) / 11, y = ps.getY(i) / 11; const k = Math.max(Math.abs(x), Math.abs(y)), f = k ? (.25 * k + .75 * k * k * k) / k : 1; x *= f * 11; y *= f * 11; const r = Math.hypot(x, y); ps.setXYZ(i, x, y, Math.max(0, r - 1.7) * .07 * (1 + bruit3(x * .5, y * .5, 1.3)) * Math.min(1, (r - 1.7) * .6 > 0 ? (r - 1.7) * .6 : 0)); } gs.computeVertexNormals();
    const fondM = new T.Mesh(gs, sable); fondM.rotation.x = -PI / 2; fondM.receiveShadow = true; fondM.userData.ombre = false; a.scene.add(fondM);

    /* Embase lestée : massif de béton, platine d'acier, anneaux de levage, ombilical. */
    const beton = a.texture(256, 256, (x, l) => { x.fillStyle = '#9aa29d'; x.fillRect(0, 0, l, l); for (let i = 0; i < 2600; i++) { const g = 110 + h() * 90; x.fillStyle = 'rgba(' + g + ',' + (g + 5) + ',' + g + ',.35)'; const r = h() * h() * 5; x.beginPath(); x.arc(h() * l, h() * l, r, 0, 7); x.fill(); } for (let i = 0; i < 60; i++) { x.fillStyle = 'rgba(40,48,46,.5)'; x.beginPath(); x.arc(h() * l, h() * l, .6 + h() * 1.8, 0, 7); x.fill(); } });
    const acier = a.mat.metal(0xb4babb, { roughness: .42, metalness: .75 }), socle = new T.Group(), massif = a.boite(.6, .15, .6, new T.MeshStandardMaterial({ map: beton, roughness: .95 }), .014); massif.position.y = .055; const platine = a.boite(.31, .02, .31, acier, .003); platine.position.y = H0 - .01; socle.add(massif, platine);
    [-1, 1].forEach((x) => [-1, 1].forEach((z) => { vis(a, socle, x * .127, H0, z * .127, .011); const an = new T.Mesh(new T.TorusGeometry(.026, .0065, 12, 28, PI), a.mat.metal(0x7f8a8a, { roughness: .5 })); an.position.set(x * .245, .129, z * .245); an.rotation.y = x * z * PI / 4; socle.add(an); [-1, 1].forEach((k) => { const p = a.cyl(.01, .006, acier); p.position.set(x * .245 + k * .026 * Math.cos(x * z * PI / 4), .133, z * .245 - k * .026 * Math.sin(x * z * PI / 4)); socle.add(p); }); }));
    socle.rotation.y = -.22; a.aj(socle); pied(0, 0, .42, .5);
    const gaine = a.cable([[-.1, H0 + .03, -.1], [-.2, H0 + .035, -.16], [-.31, .13, -.24], [-.38, .03, -.3], [-.55, .012, -.42], [-.95, .012, -.36], [-1.5, .012, -.62], [-2.4, .012, -.95], [-4, .08, -1.7]], 0x15191a, .0115, a.mat.caoutchouc()); a.aj(gaine);
    const bras = Iiwa.creer(T, { outil: OUTIL }); bras.groupe.position.y = H0; bras.groupe.rotation.y = -PI / 2; a.aj(bras.groupe); const pince = outiller(a, bras, true);

    /* Roches : sphère taillée par des plans, puis bruitée. Chaque sommet sert aussi de point d'écho. */
    const roche = new T.MeshStandardMaterial({ vertexColors: true, roughness: .97, metalness: 0, envMapIntensity: .8 });
    roche.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=position+modelMatrix[3].xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vR;${BRUIT}
float b3(vec3 p){vec2 o=vec2(floor(p.z)*37.,floor(p.z)*17.);float f=fract(p.z);f=f*f*(3.-2.*f);return mix(bz(p.xy+o),bz(p.xy+o+vec2(37.,17.)),f);}
float hr(vec3 p){float w=b3(p*9.);float s=abs(fract(p.y*13.+w*1.6+p.x*1.5)-.5)*2.;return b3(p*24.)*.5+(1.-abs(b3(p*46.)*2.-1.))*.34+b3(p*105.)*.2+smoothstep(.0,.35,s)*.5;}`)
        .replace('#include <color_fragment>', '#include <color_fragment>\nfloat hh=hr(vR);diffuseColor.rgb*=mix(.55,1.2,smoothstep(.45,1.35,hh));')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{vec3 sX=dFdx(-vViewPosition),sY=dFdy(-vViewPosition);float am=.011*(1.-smoothstep(.004,.03,length(sX)));vec2 dH=vec2(dFdx(hh),dFdy(hh))*am;vec3 r1=cross(sY,normal),r2=cross(normal,sX);float fD=dot(sX,r1);vec3 gr=sign(fD)*(dH.x*r1+dH.y*r2);normal=normalize(abs(fD)*normal-gr);}`);
    };
    const roc = (x, z, l, H, p, g, plat) => {
      const r = a.hasard(g), plans = []; for (let i = 0; i < 20; i++) { const n = new T.Vector3(r() * 2 - 1, r() * 1.7 - .55, r() * 2 - 1).normalize(); plans.push([n, .56 + r() * .3]); }
      const geo = T.mergeVertices(new T.IcosahedronGeometry(1, 20).deleteAttribute('normal').deleteAttribute('uv')), P = geo.attributes.position, v = new T.Vector3(), cl = new Float32Array(P.count * 3), c1 = new T.Color(0x7d8580), c2 = new T.Color(0x434f48), c3 = new T.Color(0xaeb09c), c = new T.Color();
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); plans.forEach(([n, d]) => { const e = v.dot(n) - d; if (e > 0) v.addScaledVector(n, -e * .97); }); v.multiplyScalar(1.18 * (1 + .07 * bruit3(v.x * 2.4 + g, v.y * 2.4, v.z * 2.4) + .035 * bruit3(v.x * 7 + g, v.y * 11, v.z * 7) + .016 * bruit3(v.x * 19, v.y * 24 + g, v.z * 19))); let y = v.y * H + H * .28; if (plat && y > plat) y = plat + (y - plat) * .03 + .0025 * bruit3(v.x * 30, g, v.z * 30); P.setXYZ(i, v.x * l, y, v.z * p); }
      geo.computeVertexNormals(); const N = geo.attributes.normal; for (let i = 0; i < P.count; i++) { const n = bruit3(P.getX(i) * 14 + g, P.getY(i) * 14, P.getZ(i) * 14); c.copy(c1).lerp(c2, borne(.4 + .6 * n - N.getY(i) * .3, 0, 1)).lerp(c3, borne((N.getY(i) - .5) * 1.7 + n * .3, 0, .85)); c.toArray(cl, i * 3); }
      geo.setAttribute('color', new T.BufferAttribute(cl, 3)); const m = new T.Mesh(geo, roche); m.position.set(x, 0, z); a.aj(m); pied(x, z, Math.max(l, p) * 1.02, .55);
      const pts = []; for (let i = 0; i < P.count; i++) if (P.getY(i) > .01) pts.push(...R(P.getX(i) + x, P.getY(i), P.getZ(i) + z)); return { pts, m };
    };
    /* Flotteurs de mouillage : coque moulée, corde, corps-mort. Ils oscillent, comme les obstacles de l'entraînement. */
    const coque = a.mat.plastique(0xe2a01c, { roughness: .5 }), corde = a.mat.mat(0x2e3a37);
    const flotteur = (x, y, z, r, ux, uz, amp, per, ph) => {
      const g = new T.Group(), s = a.sphere(r, coque, 40), j = new T.Mesh(new T.TorusGeometry(r * 1.004, r * .05, 10, 56), coque); j.rotation.x = PI / 2; g.add(s, j); [-1, 1].forEach((k) => { const o = new T.Mesh(new T.TorusGeometry(r * .2, r * .07, 10, 20), coque); o.position.y = k * r * 1.1; g.add(o); }); a.aj(g);
      const c = new T.Mesh(new T.CylinderGeometry(.0042, .0042, 1, 8), corde); a.aj(c); const m = a.boite(.13, .07, .13, new T.MeshStandardMaterial({ map: beton, roughness: .95 }), .008); m.position.set(x, .028, z); m.rotation.y = x * 3; a.aj(m); const o = new T.Mesh(new T.TorusGeometry(.014, .004, 8, 16), acier); o.position.set(x, .068, z); a.aj(o); pied(x, z, .1, .5);
      const A = new T.Vector3(x, .078, z), B = new T.Vector3(), Y = new T.Vector3(0, 1, 0), D = new T.Vector3(), L = y - .078;
      return { r: r * 1.03, c: R(x, y, z), centre(t, k) { const d = amp * Math.sin(2 * PI * t / per + ph), X = ux * d + k * .16, Z = uz * d + k * .03; return R(x + X, .078 + Math.sqrt(L * L - X * X - Z * Z), z + Z); }, placer(p) { W(p, B); g.position.copy(B); D.copy(B).sub(A); g.quaternion.setFromUnitVectors(Y, D.clone().normalize()); const l = D.length() - r * 1.25; D.normalize(); c.position.copy(A).addScaledVector(D, l / 2); c.scale.y = l; c.quaternion.setFromUnitVectors(Y, D); } };
    };
    const decors = [
      roc(.02, .55, .085, .17, .075, 5),
      flotteur(.42, .7, .34, .08, 1, 0, .15, 5, 0),
      flotteur(.62, .33, .5, .06, .76, .65, .08, 6.5, 2),
      flotteur(-.6, .42, .5, .06, -.7, .7, .08, 7.5, 1),
      roc(-.82, -.32, .3, .3, .24, 23), roc(1.02, -.5, .36, .46, .3, 31)
    ];
    roc(-1.45, .55, .17, .13, .14, 41); roc(1.55, .32, .2, .12, .15, 47); roc(-1.7, -1.5, .5, .55, .4, 53); roc(2.3, -1.9, .7, .8, .5, 59);
    const DALLE = .125; roc(-.52, .2, .2, .16, .17, 67, DALLE);

    /* Déchets : bouteilles et canette, tournées par révolution puis froissées. */
    const revolution = (pf, seg, mat, froisse, g) => { const geo = new T.LatheGeometry(pf.map((q) => new T.Vector2(q[0], q[1])), seg); if (froisse) { const P = geo.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), r = Math.hypot(x, z), an = Math.atan2(z, x), k = 1 + froisse * bruit3(Math.cos(an) * 1.6 + g, y * 26, Math.sin(an) * 1.6) * doux((r - .013) / .012); P.setX(i, x * k); P.setZ(i, z * k); } geo.computeVertexNormals(); } return new T.Mesh(geo, mat); };
    const bouteille = (teinte, bouchon, etiq, g) => {
      const b = new T.Group(), pf = [[0, .006], [.012, .004], [.022, 0], [.0295, .003], [.0325, .012]]; for (let i = 0; i <= 40; i++) { const y = .02 + i * .003, c = y > .058 && y < .105; pf.push([.0325 - (c ? .0012 : .0014 + .0014 * Math.cos((y - .02) / .0125 * 2 * PI)), y]); } for (let i = 0; i <= 14; i++) { const k = i / 14; pf.push([.0315 - .0185 * doux(k), .142 + .05 * k]); } pf.push([.0128, .196], [.0165, .1975], [.0165, .2], [.0125, .2015], [.0125, .214]);
      const pl = new T.MeshPhysicalMaterial({ color: teinte, roughness: .12, metalness: 0, transparent: true, opacity: .5, side: T.DoubleSide, clearcoat: 1, clearcoatRoughness: .1, envMapIntensity: 2.4 }); b.add(revolution(pf, 48, pl, .07, g));
      const cap = a.cyl(.0152, .017, a.mat.plastique(bouchon, { roughness: .4 }), 'y', 28); cap.position.y = .2105; b.add(cap); const jup = a.cyl(.0158, .003, a.mat.plastique(bouchon)); jup.position.y = .2; b.add(jup);
      const tx = a.texture(256, 96, (x, l, k) => { x.fillStyle = '#eceae2'; x.fillRect(0, 0, l, k); x.fillStyle = etiq; x.fillRect(0, 0, l, 22); x.fillRect(0, k - 12, l, 12); x.beginPath(); x.moveTo(20, k); x.bezierCurveTo(70, 20, 120, 80, 180, 34); x.lineTo(200, k); x.fill(); }); const et = revolution([[.0318, .06], [.0323, .062], [.0323, .102], [.0318, .104]], 48, new T.MeshStandardMaterial({ map: tx, roughness: .6, side: T.DoubleSide }), .07, g); b.add(et);
      const e = new T.Group(); b.position.y = -.1; e.add(b); return e;
    };
    const canette = () => { const b = new T.Group(), al = a.mat.metal(0xc9ced0, { roughness: .35 }); b.add(revolution([[0, .008], [.02, .005], [.0245, 0], [.0265, .002], [.033, .011]], 48, al, 0, 1), revolution([[.033, .011], ...Array.from({ length: 24 }, (_, i) => [.033, .012 + i * .0036]), [.0325, .098]], 48, a.mat.metal(0xb03a26, { roughness: .4, metalness: .55 }), .1, 9), revolution([[.0325, .098], [.0275, .109], [.0275, .112], [.0258, .112], [.025, .109], [0, .109]], 48, al, 0, 1)); const o = new T.Mesh(new T.TorusGeometry(.007, .0018, 8, 20), al); o.rotation.x = PI / 2; o.position.set(.006, .1105, 0); b.add(o); const e = new T.Group(); b.position.y = -.056; e.add(b); return e; };
    const poser = (o, x, y, z, cap) => { o.rotation.set(0, cap, 0); o.children[0].rotation.z = PI / 2; o.children[0].position.set(o.children[0].position.y * -1, 0, 0); o.position.set(x, y, z); a.aj(o); if (y < .05) pied(x, z, .07, .5); return o; };
    /* cap : direction de l'axe de la bouteille dans le plan du sol. La pince se tourne en travers. */
    const dechets = [
      [bouteille(0xbfe3e0, 0x2563a8, '#2563a8', 3), -.5, DALLE + .031, .2, .5], [bouteille(0xa8d9b8, 0xc8412b, '#c8412b', 8), -.22, .031, .47, 1.2],
      [canette(), .24, .031, .46, .35], [bouteille(0xcfe6ea, 0xe9e6dc, '#3f7d4e', 5), .5, .031, .17, -.3]
    ].map(([o, x, y, z, cap]) => { poser(o, x, y, z, cap); const p = R(x, y, z), th = Math.atan2(p[1], p[0]); let l = -cap + PI / 2 - th + PI / 2; l = ((l + PI / 2) % PI + PI) % PI - PI / 2; return { o, p, lacet: l }; });
    const S = Simulation(bras, decors, dechets, -H0);

    /* Herbiers : ils se couchent avec le courant. */
    const brin = new T.PlaneGeometry(.0085, 1, 1, 10); brin.translate(0, .5, 0); { const P = brin.attributes.position, C = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const y = P.getY(i); P.setX(i, P.getX(i) * (1 - .8 * Math.pow(y, 3))); C.fill(.35 + .85 * y, i * 3, i * 3 + 3); } brin.setAttribute('color', new T.BufferAttribute(C, 3)); }
    const herbe = new T.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: T.DoubleSide }); herbe.onBeforeCompile = (s) => { s.uniforms.uT = uT; s.uniforms.uC = uC; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT,uC;').replace('#include <project_vertex>', 'vec4 mvPosition=vec4(transformed,1.);mvPosition=instanceMatrix*mvPosition;{float k=position.y*position.y;float ph=instanceMatrix[3].x*7.+instanceMatrix[3].z*5.;float b=.12*sin(ph*31.)+uC*1.15+.05*sin(uT*1.3+ph)+uC*.22*sin(uT*2.1+ph-position.y*2.);float H=length(instanceMatrix[1].xyz);mvPosition.x+=b*k*H;mvPosition.z+=k*H*(.05*sin(uT*.9+ph*1.7)+.2*sin(ph*47.));mvPosition.y-=b*b*k*H*.42;}mvPosition=modelViewMatrix*mvPosition;gl_Position=projectionMatrix*mvPosition;'); };
    const touffes = [[-1.05, .32, 34], [-1.2, .1, 26], [1.22, .04, 34], [1.4, -.16, 26], [-.42, -.74, 28], [.62, -1.0, 30], [-1.95, -.5, 30], [1.95, -.7, 30]], nb = touffes.reduce((s, t) => s + t[2], 0), her = new T.InstancedMesh(brin, herbe, nb), M4 = new T.Matrix4(), Q = new T.Quaternion(), HY = new T.Vector3(0, 1, 0), V1 = new T.Vector3(), V2 = new T.Vector3(); let k = 0;
    touffes.forEach(([x, z, n]) => { pied(x, z, .13, .4); for (let i = 0; i < n; i++) { const r = .1 * Math.sqrt(h()), an = h() * 7; M4.compose(V1.set(x + r * Math.cos(an), 0, z + r * Math.sin(an)), Q.setFromAxisAngle(HY, h() * 6.3), V2.set(1, .16 + .22 * h(), 1)); her.setMatrixAt(k, M4); her.setColorAt(k++, new T.Color().setHSL(.19 + .06 * h(), .2 + .14 * h(), .3 + .16 * h())); } }); her.receiveShadow = true; her.frustumCulled = false; a.scene.add(her);
    /* Galets. */
    const gal = new T.InstancedMesh(new T.IcosahedronGeometry(1, 2), a.mat.mat(0xffffff), 130); for (let i = 0; i < 130; i++) { const r = .38 + 2.2 * Math.pow(h(), .8), an = h() * 6.3, t = .006 + .016 * h() * h(); M4.compose(V1.set(r * Math.cos(an), t * .25, r * Math.sin(an)), Q.setFromAxisAngle(HY, h() * 6), V2.set(t * (1 + h()), t * .6, t)); gal.setMatrixAt(i, M4); gal.setColorAt(i, new T.Color().setHSL(.12 + .06 * h(), .1, .32 + .4 * h())); } gal.castShadow = gal.receiveShadow = true; a.scene.add(gal);
    /* Neige marine, très discrète. */
    const NN = 190, pn = new Float32Array(NN * 3), vn = []; for (let i = 0; i < NN; i++) { pn[i * 3] = h() * 4.4 - 2.2; pn[i * 3 + 1] = h() * 1.7; pn[i * 3 + 2] = h() * 3.2 - 1.7; vn.push(.006 + .012 * h()); } const gn = new T.BufferGeometry(); gn.setAttribute('position', new T.BufferAttribute(pn, 3)); const neige = new T.Points(gn, new T.PointsMaterial({ color: 0xcfe2df, size: .0075, transparent: true, opacity: .42, depthWrite: false })); neige.userData.ombre = false; a.scene.add(neige);
    while (pieds.length < NP) pieds.push(new T.Vector4(0, 0, 0, 0)); uP.value = pieds.slice(0, NP);

    /* Sonar : cinq échos depuis la pince, cinq depuis le coude. */
    const CP = new T.Color(0xeaf6f4), CC = new T.Color(0xf0a25c), gl = new T.BufferGeometry(), pl = new Float32Array(60), cl = new Float32Array(80); for (let j = 0; j < 2; j++) for (let i = 0; i < 5; i++) { const c = j ? CC : CP, n = (j * 5 + i) * 8; [0, 1].forEach((b) => { cl.set([c.r, c.g, c.b, b ? .95 - i * .11 : .3], n + b * 4); }); } gl.setAttribute('position', new T.BufferAttribute(pl, 3)); gl.setAttribute('color', new T.BufferAttribute(cl, 4)); const traits = new T.LineSegments(gl, new T.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false, toneMapped: false })); traits.frustumCulled = false; a.scene.add(traits);
    const points = [CP, CC].map((c) => { const m = new T.InstancedMesh(new T.SphereGeometry(.0075, 12, 8), a.mat.lueur(c, { fog: false }), 5); m.frustumCulled = false; a.scene.add(m); return m; });
    /* Trajet : le chemin direct en pointillés, le chemin suivi en trait plein. */
    const gt = new T.BufferGeometry(), pt = new Float32Array(480), ct = new Float32Array(640); gt.setAttribute('position', new T.BufferAttribute(pt, 3)); gt.setAttribute('color', new T.BufferAttribute(ct, 4)); const trace = new T.Line(gt, new T.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false, toneMapped: false })); trace.frustumCulled = false; a.scene.add(trace);

    const cible = new T.Vector3(), nCible = a.etiquette('Cible', cible, { dx: 46, dy: 40 }), nP = a.etiquette('Sonar, axe 7', new T.Vector3(), { dx: 60, dy: 40, min: 640 }), nC = a.etiquette('Sonar, axe 4', new T.Vector3(), { dx: -60, dy: -52, min: 640 });
    const oeil = [new T.Vector3(), new T.Vector3()]; nP.ancre = oeil[0]; nC.ancre = oeil[1];
    const vue = a.orbite({ cible: [.02, .4, .08], az: 16, el: 13, dist: 2.62, largeur: 1.62, elMin: 5, elMax: 55, amplitude: 180 });

    let sonar = true, acc = 0, vu = -1;
    const dD = a.donnee('Distance à la cible', 6), dO = a.donnee('Obstacle le plus proche', 6), dW = a.donnee('Manipulabilité', 5);
    /* À l'arrêt (pause ou mouvement réduit), un réglage montre directement son résultat. */
    const avancer = (n, fini) => { if (!a.enPause) return; for (let i = 0; i < n && !(fini && fini()); i++) S.pas(); acc = 0; montrer(1); };
    const viser = (i) => { S.viser(i); avancer(480, () => S.cible === i && S.phase === 'atteinte' && S.attente > .8); };
    a.bouton('Sonar', (v) => { sonar = v; if (a.enPause) montrer(0); }, { actif: true }); a.bouton('Espace nul', (v) => { S.espaceNul = v; avancer(100); }, { actif: true });
    a.bouton('Cible suivante', () => viser(((S.suivante == null ? S.cible : S.suivante) + 1) % dechets.length));
    a.curseur('Courant', { min: 0, max: .5, pas: .05, valeur: .2, unite: 'm/s' }, (v) => { S.courant = v; if (a.enPause) uC.value = v; avancer(12); });
    a.clic(dechets.map((d) => d.o), (o) => viser(dechets.findIndex((d) => d.o === o)));
    /* L'étiquette passe du côté libre : à gauche quand la pince est à gauche de l'embase, à droite sinon. */
    const pivot = new T.Vector3(0, H0, 0), ecarter = (n, p, l, seuil) => { const x = a.projeter(p, V1).x - a.projeter(pivot, V2).x; if (x < -seuil) n.o.dx = -l; else if (x > seuil) n.o.dx = l; };

    const montrer = (dt) => {
      const f = borne(acc / DT, 0, 1); bras.poser(S.qp.map((x, i) => x + (S.q[i] - x) * f)); pince.ouvrir(S.pince);
      decors.forEach((d) => { if (d.placer) { d.v = d.v || d.c.slice(); d.v = d.v.map((x, i) => x + (d.c[i] - x) * Math.min(1, dt * 22)); d.placer(d.v); } });
      a.scene.updateMatrixWorld(true); pince.tetes.forEach((t, j) => t.localToWorld(oeil[j].set(0, .017, 0)));
      traits.visible = points[0].visible = points[1].visible = nP.visible = nC.visible = sonar;
      S.echos.forEach((l, j) => l.forEach((e, i) => { const n = (j * 5 + i) * 6; e.v = W(e.p, e.v); pl.set([oeil[j].x, oeil[j].y, oeil[j].z, e.v.x, e.v.y, e.v.z], n); points[j].setMatrixAt(i, M4.makeTranslation(e.v.x, e.v.y, e.v.z)); })); gl.attributes.position.needsUpdate = true; points.forEach((p) => { p.instanceMatrix.needsUpdate = true; });
      const L = S.trace.length; for (let i = 0; i < 160; i++) { const p = L ? S.trace[Math.min(i, L - 1)] : S.E; W(p, V1).toArray(pt, i * 3); ct.set([.92, .96, .95, i < L ? .75 * Math.pow((i + 1) / L, 1.4) : 0], i * 4); } gt.setDrawRange(0, Math.max(0, L)); gt.attributes.position.needsUpdate = gt.attributes.color.needsUpdate = true;
      const c = dechets[S.cible]; cible.copy(c.o.position); if (a.L) { ecarter(nP, oeil[0], 60, 50); ecarter(nCible, cible, 46, 10); if (oeil[0].y > .46) nP.o.dy = nP.o.dx < 0 ? -46 : 40; else if (oeil[0].y < .4) nP.o.dy = 40; } nCible.texte(S.phase === 'atteinte' ? 'Cible atteinte' : 'Cible');
      if (vu !== S.decision) { vu = S.decision; dD(a.nombre(S.err || 0, 2) + '\u00a0m'); dO(S.dMin < .006 ? 'contact' : a.nombre(S.dMin, 2) + '\u00a0m'); dW(a.nombre(S.w, 3)); document.dispatchEvent(new CustomEvent('nova-etat', { detail: S })); }
    };
    for (let i = 0; i < 40 * 4.4; i++) S.pas(); montrer(1);
    return {
      pas(dt) { acc += dt; while (acc >= DT) { S.pas(); acc -= DT; } uT.value += dt; uC.value += (S.courant - uC.value) * Math.min(1, dt * 2); for (let i = 0; i < NN; i++) { let x = pn[i * 3] + S.courant * dt * (.8 + vn[i] * 20), y = pn[i * 3 + 1] - vn[i] * dt; if (x > 2.2) x -= 4.4; if (y < 0) y += 1.7; pn[i * 3] = x; pn[i * 3 + 1] = y; } gn.attributes.position.needsUpdate = true; montrer(dt); },
      /* Sur un écran étroit la caméra recule : la brume est réglée sur sa distance. */
      taille(l, h) { vue.largeur = l < 640 ? 1.4 : 1.62; vue.cible.y = l < 640 ? .44 : .4; vue.placer(); a.scene.fog.density = .235 * 2.62 / a.camera.position.distanceTo(vue.cible); },
      avantRendu(r) { const v = r.getRenderTarget(); r.setRenderTarget(caustique); r.render(ecran, cadreur); r.setRenderTarget(v); },
      detruire() { caustique.dispose(); env.dispose(); mc.dispose(); quad.geometry.dispose(); }, S, decors
    };
  });

  /* ---------- 3. L'espace nul : la pointe ne bouge pas, le coude tourne ---------- */
  Atelier.definir('nova-05-espace-nul', function (a) {
    const T = a.T, H = .3, OUT = .175, but = [.55, 0, .1], AMP = 80, W = (p, v) => (v || new T.Vector3()).set(p[1], p[2] + H, p[0]);
    const bras = Iiwa.creer(T, { outil: OUT }), lim = bras.limites;
    /* Table des postures qui gardent la pointe au même endroit : on avance le long du noyau de la jacobienne, dans les deux sens. */
    const S0 = [0, 0, .34], corriger = (q, n, k) => { for (let i = 0; i < n; i++) { const F = bras.fk(q), e = bras.bout(F), J = jacobien(F, e), d = commander(J, moins(but, e).concat(ecartRot(F[7], PI)).map((x) => x * k), null); q = q.map((x, j) => x + d[j]); } return q; };
    const noyau = (q, d) => { const F = bras.fk(q), J = jacobien(F, bras.bout(F)), z = [0, 0, 0, 0, 0, 0], v = commander(J, z, commander(J, z, d)), n = Math.hypot(...v); return v.map((x) => x / n); };
    const angle = (q) => { const F = bras.fk(q), u = unite(moins(org(F[6]), S0)), e = moins(org(F[4]), S0), p = plus(e, u, -sc(e, u)), v = unite(plus([0, 0, 1], u, -u[2])); return Math.atan2(-sc(croix(v, p), u), sc(p, v)) / RAD; };
    const q0 = corriger([0, .75, 0, -1.6, 0, .8, 0], 260, .6), table = [[0, q0]];
    [-1, 1].forEach((s) => { let q = q0, d = [s, 0, -s, 0, 0, 0, 0]; for (let i = 0; i < 400; i++) { d = noyau(q, d); q = corriger(q.map((x, k) => x + d[k] * .025), 5, .8); const f = angle(q); s < 0 ? table.unshift([f, q]) : table.push([f, q]); if (Math.abs(f) > AMP + 4) break; } });
    const posture = (f) => { let i = 1; while (i < table.length - 1 && table[i][0] < f) i++; const [a0, qa] = table[i - 1], [b0, qb] = table[i], k = borne((f - a0) / (b0 - a0), 0, 1); return qa.map((x, j) => x + (qb[j] - x) * k); };

    /* Banc : table percée, colonne boulonnée, pointe de référence. */
    a.soleil({ pos: [-2.4, 4.6, 2.6], cible: [0, .3, .2], etendue: 1.25, force: 2.5 }); a.scene.add(new T.HemisphereLight(0xf3f8f9, 0x8f9a98, .55)); a.sol({ opacite: .3, taille: 12 });
    const alu = a.mat.metal(0xb9c0c2, { roughness: .46, metalness: .7 }), fonce = a.mat.metal(0x7d878a, { roughness: .42, metalness: .8 }), peint = a.mat.peint(0x3b4447), banc = new T.Group(), pl = a.boite(.7, .05, .99, alu, .006); pl.position.set(0, .025, .23); banc.add(pl); a.aj(banc);
    const trous = new T.InstancedMesh(new T.CircleGeometry(.0052, 16), a.mat.mat(0x23292b), 13 * 19), M4 = new T.Matrix4(), rot = new T.Matrix4().makeRotationX(-PI / 2); let n = 0; for (let i = 0; i < 13; i++) for (let j = 0; j < 19; j++) trous.setMatrixAt(n++, M4.makeTranslation(-.3 + i * .05, .0503, -.22 + j * .05).multiply(rot)); trous.userData.ombre = false; trous.receiveShadow = true; a.scene.add(trous);
    const col = new T.Group(), pied = a.boite(.34, .018, .34, fonce, .003), fut = a.cyl(.095, H - .086, peint, 'y', 64), haut = a.cyl(.13, .018, fonce, 'y', 64); pied.position.y = .059; fut.position.y = .068 + (H - .086) / 2; haut.position.y = H - .009; col.add(pied, fut, haut);
    [-1, 1].forEach((x) => [-1, 1].forEach((z) => vis(a, col, x * .145, .068, z * .145, .0105))); for (let i = 0; i < 4; i++) { const g = new T.Shape(); g.moveTo(.09, 0); g.lineTo(.15, 0); g.lineTo(.15, .012); g.lineTo(.09, .13); g.closePath(); const m = a.extrusion(g, .01, peint, { bevelSize: .0012, bevelThickness: .0012 }), r = new T.Group(); m.position.set(0, .068, -.005); r.add(m); r.rotation.y = i * PI / 2; col.add(r); }
    for (let i = 0; i < 8; i++) vis(a, col, .115 * Math.cos((i + .5) * PI / 4), H - .002, .115 * Math.sin((i + .5) * PI / 4), .006); a.aj(col);
    const P0 = W(but), mire = new T.Group(), hp = P0.y - .05, b0 = a.cyl(.05, .012, fonce, 'y', 48), b1 = a.cyl(.017, hp - .072, alu, 'y', 40), b2 = a.cyl(.024, .012, fonce, 'y', 40), pr = [[0, 0], [.013, 0], [.013, .012], [.0012, .058], [0, .06]].map((q) => new T.Vector2(q[0], q[1])), ct = new T.Mesh(new T.LatheGeometry(pr, 40), a.mat.metal(0xd3d8da, { roughness: .24 })); b0.position.y = .056; b1.position.y = .062 + (hp - .072) / 2; b2.position.y = P0.y - .066; ct.position.y = P0.y - .06; mire.add(b0, b1, b2, ct); for (let i = 0; i < 4; i++) vis(a, mire, .037 * Math.cos(i * PI / 2 + .78), .062, .037 * Math.sin(i * PI / 2 + .78), .005); mire.position.set(P0.x, 0, P0.z); a.aj(mire);

    bras.groupe.position.y = H; bras.groupe.rotation.y = -PI / 2; a.aj(bras.groupe);
    { const g = new T.Group(), noir = a.mat.plastique(0x1c2022, { roughness: .45, metalness: .3 }), br = a.cyl(.036, .012, alu, 'z', 40), co = a.cyl(.028, .05, noir, 'z', 40), ba = a.cyl(.015, .012, alu, 'z', 32), po = new T.Mesh(new T.LatheGeometry([[0, 0], [.012, 0], [.012, .012], [.0012, OUT - .1145], [0, OUT - .1125]].map((q) => new T.Vector2(q[0], q[1])), 40), a.mat.metal(0xd3d8da, { roughness: .24 })); br.position.z = .051; co.position.z = .082; ba.position.z = .112; po.rotation.x = PI / 2; po.position.z = .1125; g.add(br, co, ba, po); bras.maillons[7].add(a.aj(g, bras.maillons[7])); }

    /* Tracés : l'arc du coude, l'éventail des postures, la droite épaule-poignet et le plan du bras. */
    const accent = 0xc4500d, coudes = [], G = new T.Group(); for (let f = -AMP; f <= AMP; f += 4) coudes.push(W(org(bras.fk(posture(f))[4])).clone());
    const arc = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(coudes), 120, .0042, 10), a.mat.lueur(accent)); arc.userData.ombre = false; G.add(arc); const PO = W(org(bras.fk(q0)[6])).clone(), EP = W(S0).clone();
    const seg = []; for (let f = -AMP; f <= AMP; f += 20) { const e = W(org(bras.fk(posture(f))[4])).clone(); seg.push(EP, e, e, PO); const b = new T.Mesh(new T.SphereGeometry(.0095, 16, 12), a.mat.lueur(accent)); b.position.copy(e); G.add(b); }
    const ev = new T.LineSegments(new T.BufferGeometry().setFromPoints(seg), new T.LineBasicMaterial({ color: 0x23302f, transparent: true, opacity: .2, depthWrite: false })); G.add(ev);
    const axe = new T.Line(new T.BufferGeometry().setFromPoints([EP, PO]), new T.LineDashedMaterial({ color: 0x23302f, dashSize: .022, gapSize: .014, transparent: true, opacity: .7 })); axe.computeLineDistances(); G.add(axe);
    const gp = new T.BufferGeometry(), vp = new Float32Array(9); EP.toArray(vp, 0); PO.toArray(vp, 6); gp.setAttribute('position', new T.BufferAttribute(vp, 3)); const plan = new T.Mesh(gp, new T.MeshBasicMaterial({ color: accent, transparent: true, opacity: .15, side: T.DoubleSide, depthWrite: false, toneMapped: false })); plan.frustumCulled = false; G.add(plan); a.scene.add(G);

    const coude = new T.Vector3(); const nCo = a.etiquette('Coude, axe 4', coude, { dx: 62, dy: -34 }), nAr = a.etiquette('Arc du coude', new T.Vector3(), { dx: -30, dy: -46, min: 520 }); let cote = 0; const etiqueter = (f) => { const c = f > 12 ? 1 : f < -12 ? -1 : cote || 1; if (c === cote) return; cote = c; nCo.o.dx = 62 * c; nAr.o.dx = -30 * c; nAr.ancre.copy(coudes[c > 0 ? 4 : 36]); }; a.etiquette('Pointe fixe', P0.clone(), { dx: -54, dy: 30 });
    a.orbite({ cible: [.0, .405, .2], az: 34, el: 15, dist: 2.6, largeur: 1.12, elMin: 5, elMax: 60 });

    let consigne = 58, balayage = true, tb = .32, q = posture(consigne), qp = q, acc = 0, n10 = 0, pic = 0; const dE = a.donnee('Écart de la pointe', 8), dC = a.donnee('Trajet du coude', 8);
    const cur = a.curseur('Coude', { min: -AMP, max: AMP, pas: 1, valeur: consigne, unite: 'degrés' }, (v) => { consigne = v; if (balayage) { balayage = false; bt.setAttribute('aria-pressed', 'false'); } if (a.enPause) { for (let i = 0; i < 120; i++) pas(); qp = q; montrer(); } });
    const bt = a.bouton('Balayage', (v) => { balayage = v; if (v) tb = Math.asin(borne(consigne / 72, -1, 1)) / (2 * PI); if (v && a.enPause) a.pause(false); }, { actif: true });
    /* 40 Hz : tenir la pointe, et tirer le coude vers sa consigne dans l'espace nul. */
    const pas = () => { qp = q; const F = bras.fk(q), e = bras.bout(F), J = jacobien(F, e), r = posture(consigne); let g = r.map((x, i) => 5 * (x - q[i])); const m = Math.hypot(...g); if (m > 1.6) g = g.map((x) => x * 1.6 / m); const d = commander(J, moins(but, e).concat(ecartRot(F[7], PI)).map((x) => 8 * x), g); q = q.map((x, i) => borne(x + d[i] * DT, -lim[i], lim[i])); };
    const montrer = () => {
      const k = borne(acc / DT, 0, 1), v = qp.map((x, i) => x + (q[i] - x) * k); bras.poser(v); W(org(bras.T[4]), coude); coude.toArray(vp, 3); gp.attributes.position.needsUpdate = true;
      if (n10++ % 6 === 0) { const e = 1000 * norme(moins(but, bras.E)), f = angle(v), R = coudes[20], d = coude.distanceTo(R); dE(a.nombre(e, 2) + '\u00a0mm'); dC(a.nombre(d * 100, 0) + '\u00a0cm'); etiqueter(f); if (balayage) cur.regler(Math.round(f)); document.dispatchEvent(new CustomEvent('nova-axes', { detail: { q: v, lim } })); }
    };
    montrer();
    return { pas(dt) { if (balayage) { tb += dt / 13; consigne = 72 * Math.sin(2 * PI * tb); } acc += dt; while (acc >= DT) { pas(); acc -= DT; } montrer(); }, get etat() { return { q, consigne, ecart: 1000 * norme(moins(but, bras.bout(bras.fk(q)))), angle: angle(q), table: table.map((x) => x[0]) }; } };
  });

  /* ---------- 4. Ce que voit l'agent, en direct ---------- */
  const el = (n, c, t) => { const e = document.createElement(n); if (c) e.className = c; if (t != null) e.textContent = t; return e; }, nb = (x, c) => x.toLocaleString('fr-FR', { minimumFractionDigits: c, maximumFractionDigits: c }).replace('-', '\u2212');
  let barres = null, lus = null;
  const batir = (h) => {
    h.textContent = ''; barres = []; lus = [];
    [['Écart à la cible', 3, 'ecart', ['x', 'y', 'z']], ['Échos vus de la pince', 20, 'pince'], ['Échos vus du coude', 20, 'coude'], ['Manipulabilité', 1, 'manip', ['']], ['Dernière action', 3, 'action', ['x', 'y', 'z']]].forEach(([nom, n, cl, noms]) => {
      const g = el('div', 'gr gr--' + cl), t = el('p', 'gr-nom', nom + ' '); t.append(el('span', '', n)); const r = el('div', 'gr-barres'), l = el('div', 'gr-lus');
      for (let i = 0; i < n; i++) { const b = el('i', n === 20 && i % 4 ? 'dir' : ''); r.append(b); barres.push(b); if (n === 20 && i % 4 === 0) { const s = el('span'); l.append(s); lus.push(s); } else if (noms) { const s = el('span', '', noms[i]); l.append(s); if (cl === 'manip') lus.push(s); } }
      g.append(t, r, l); h.append(g);
    });
  };
  document.addEventListener('nova-etat', (ev) => {
    const h = document.getElementById('nova-etat'); if (!h) return; if (!barres || !h.contains(barres[0])) batir(h); const S = ev.detail;
    for (let i = 0; i < 47; i++) { const v = S.obs[i]; barres[i].style.transform = 'scaleY(' + (Math.abs(v) < .012 ? .012 : v).toFixed(3) + ')'; }
    for (let j = 0; j < 2; j++) for (let i = 0; i < 5; i++) { const e = S.echos[j][i], s = nb(e.d, 2) + '\u00a0m', c = lus[j * 5 + i]; if (c.textContent !== s) c.textContent = s; } lus[10].textContent = nb(S.obs[43], 2);
  });
  document.addEventListener('nova-axes', (ev) => {
    const h = document.getElementById('nova-axes'); if (!h) return; const { q, lim } = ev.detail; if (!h.firstChild) q.forEach((_, i) => { const l = el('li'), p = el('span', 'piste'); p.append(el('i')); l.append(el('span', '', 'A' + (i + 1)), p, el('b')); h.append(l); });
    q.forEach((x, i) => { const l = h.children[i]; l.children[1].firstChild.style.left = (50 + 50 * x / lim[i]).toFixed(1) + '%'; l.children[2].textContent = nb(x / RAD, 0) + '°'; });
  });

  /* ---------- 5. Graphiques ---------- */
  /* Courbes relevées sur les figures 4.2 et 4.3 du rapport : 151 points de 0 à 3 millions de pas. */
  const COURBES = {
    sacS: [3.1,55.9,69.7,75.5,75,76.3,80.1,75.3,72.1,70.9,68.6,65.7,70,77,81.2,80.8,81.6,82.9,81.4,81.1,79,81.6,81.9,81.7,81.9,79.7,80.5,83.4,82.8,80.8,79.6,81.4,80.4,81.4,80.9,80.4,80.7,81.5,80.8,82.5,84,81.4,82.6,82.3,83.5,85.8,85.1,82.8,83,84.4,82.4,84.6,83.6,82.9,84.3,82.7,86.8,87.1,83.4,86,86,83.1,83.5,80.6,82.6,83.2,81.8,86.2,82.2,83.5,83.3,84.1,84.2,84,82,82,84,83.5,86.4,83.1,82.2,84.5,85.2,86.4,84.8,88.9,86.2,84.4,83.6,85.4,85.7,86.4,83.8,86.7,84,87.1,84.9,87,84,86.1,85.2,84.2,88.6,87.1,86.2,86.6,87.1,86.4,86.4,87.1,87.5,90.1,85,87.9,84.4,88.4,86.8,86.7,86.1,85.2,85.5,90,87.2,89.3,87.6,86.1,89.5,85.3,86.3,87.4,87.4,88.1,86,90.3,89.8,85.7,90.5,88.9,87.1,87.9,88.1,85.7,87.1,87.2,85.9,89.2,87.8,89,87.3,87.3,90.1],
    td3S: [3.1,30,58.7,68.6,73.4,75.7,77.9,79,84.5,83.5,83.9,83.2,82.9,80.5,79.9,77.3,76.6,77.8,80.5,83.9,82.4,83.1,82.4,81.8,81.9,83,77.7,76.8,78.7,80.2,81,79.8,82,82.3,84.9,84,84.8,83.5,82.2,86,86,84.4,82.5,83.3,82.4,85,81.5,84.3,82.3,83.4,82.6,83.4,82.5,83,83.3,82.1,84.6,85.6,84.7,84.8,84.8,84.1,84.4,86,83.4,86,86.1,84.1,83.5,82.1,82.6,85.8,86.8,85,83.7,86.1,84.4,82.9,80.6,85,84.6,86.4,85.7,85.2,85.2,85.2,84.9,83.7,85,85.7,86.4,87.4,88.1,87,85.8,88.5,85.3,87.1,86.5,84.3,86.4,85,85.2,85.5,86.2,84.7,85.4,86.4,85.2,87.1,85.9,87.5,87.8,87.7,84.5,84.7,88.3,87.1,86.7,85.8,86,86.5,86.4,86.8,86.3,87.8,86,87.1,90.8,86.3,86.8,89.8,87.3,87.4,87.2,86.9,88.9,89.7,86.2,86.9,86.1,89.6,85.6,88.9,88,87.1,88.2,89.5,88.2,89.1,87.7],
    sacL: [1,25.3,4.7,5.3,5.7,10,31.7,77.2,86,79.6,74.2,88.1,71.6,72.6,45.8,46.4,29.3,43.9,46.5,46.8,50,46.6,61.7,58.2,73.9,69.3,69.4,57.2,69.1,72.4,73,72.2,79.6,85.8,85.1,69.7,69.6,55.2,59.4,55.2,42,65.6,61.4,54,48.7,45.7,46.5,45.5,52.6,43.5,44.6,34.7,42.1,48.8,44.4,44.6,26.1,31,40.1,32.4,36,45.2,39.7,46,32,39.1,35,46.1,42.7,40.1,48.3,45.3,36.6,33.7,48.4,49.6,36.6,26.9,27.8,39.5,33.4,25.9,28.7,23.4,35.8,22.4,21.2,34.4,24.6,36.4,21.1,22.5,27.5,27,28.4,15.2,19,12.6,17.2,17.4,17.5,10.2,13.7,14.1,17.6,22.7,11.3,20.5,16.9,15.9,18.6,10.4,15.4,11,13.9,14.4,11.6,10.5,17.9,14.7,21.9,16.7,13.6,9.4,17.4,13,10.3,9.6,10.2,8.7,14.8,9.4,7.7,10,6.9,5.9,6.9,7.7,12.2,6.5,9.2,9.1,15.4,5.1,5.3,5.1,6.1,6.4,5.9,8.5,10],
    td3L: [1,13.9,36.6,13.5,7,8.2,11,43.9,19.5,13.5,25.8,22.6,32,60.4,45.3,34.8,33.2,34.6,18.1,27.3,18.7,21.9,15.7,20.2,30,29.8,44.5,53.5,47.1,37.3,30.6,39.3,33,38.2,26.3,33.8,27.6,26.9,27.8,21.5,24,20.6,30.4,35.6,24.6,26.8,34,34,22.4,21,35.2,24,15.4,19.9,18.9,23.5,21,14.3,16.7,15.6,25,26.3,19.1,24.6,27.9,12.9,19.2,16.9,27.3,33.9,24,14.2,12.5,15.2,21.8,17.5,21.6,17.8,23.8,16.9,14.3,23.6,19.8,11.8,17.4,15.7,14.9,19.2,16.1,13.8,18.1,10,8.1,5.7,11.7,13.7,7.4,6.9,8.5,4.9,5.5,9.8,6.2,5.5,5,9.3,12.6,5.5,12.2,8.5,11.6,9,7.8,9.8,10.8,10.1,6.9,6.5,10.1,8.1,8.6,6.7,5.3,5.3,9.6,4.1,9.9,6.4,4.7,4.8,4,3.7,4.4,6.4,5.3,3.7,4.4,4,3.5,4.1,7.5,3.6,6.2,4.5,5.4,5.9,3.9,3.3,3.6,3.7,4.6] };
  const NS = 'http://www.w3.org/2000/svg', sv = (p, n, at, t) => { const e = document.createElementNS(NS, n); for (const k in at) e.setAttribute(k, at[k]); if (t != null) e.textContent = t; p.append(e); return e; };
  const coul = (h, n) => getComputedStyle(h).getPropertyValue(n).trim();
  const tracer = (id, fn) => { const h = document.getElementById(id); if (!h || h.__trace) return; h.__trace = true; let l0 = 0; new ResizeObserver(() => { const l = h.clientWidth; if (l && l !== l0) { l0 = l; h.textContent = ''; fn(h, l); } }).observe(h); };
  /* Repère commun : axes discrets, repère vertical au survol avec les valeurs. */
  const repere = (h, l, o) => {
    const m = { h: 28, d: 16, b: 48, g: 44, ...o.marges }, H = o.haut, s = sv(h, 'svg', { width: l, height: H, viewBox: '0 0 ' + l + ' ' + H, role: 'img', 'aria-label': o.titre }), X = (v) => m.g + (v - o.x[0]) / (o.x[1] - o.x[0]) * (l - m.g - m.d), Y = (v) => H - m.b - (v - o.y[0]) / (o.y[1] - o.y[0]) * (H - m.h - m.b);
    o.gy.forEach((v) => { sv(s, 'line', { x1: m.g, x2: l - m.d, y1: Y(v), y2: Y(v), class: v === o.y[0] ? 'axe' : 'grille' }); sv(s, 'text', { x: m.g - 8, y: Y(v) + 4.5, 'text-anchor': 'end' }, nb(v, 0)); });
    o.gx.forEach((v) => sv(s, 'text', { x: X(v), y: H - m.b + 20, 'text-anchor': 'middle' }, o.fx ? o.fx(v) : nb(v, 0))); sv(s, 'text', { x: l - m.d, y: H - 6, 'text-anchor': 'end' }, o.tx); sv(s, 'text', { x: 0, y: 13 }, o.ty); return { s, X, Y, m, H };
  };
  const survol = (h, r, l, o) => {
    const g = sv(r.s, 'g', { style: 'display:none' }), v = sv(g, 'line', { y1: r.m.h, y2: r.H - r.m.b, class: 'viseur' }), pts = o.series.map((s) => sv(g, 'circle', { r: 4.5, fill: s.c, stroke: coul(h, '--fond'), 'stroke-width': 2 })), b = el('div', 'bulle'); b.hidden = true; h.append(b);
    const bouger = (e) => { const x0 = e.clientX - h.getBoundingClientRect().left, i = o.indice(x0); if (i == null) return cacher(); const x = r.X(o.abs(i)); g.style.display = ''; v.setAttribute('x1', x); v.setAttribute('x2', x); b.textContent = ''; b.append(el('span', '', o.entete(i))); o.series.forEach((s, k) => { pts[k].setAttribute('cx', x); pts[k].setAttribute('cy', r.Y(s.v(i))); const p = el('span', 'bulle-l', (s.n ? s.n + ' ' : '')); p.append(el('b', '', s.t(i))); b.append(p); }); b.hidden = false; const w = b.offsetWidth; b.style.left = (x + 12 + w > l ? x - 12 - w : x + 12) + 'px'; b.style.top = r.m.h + 'px'; }, cacher = () => { g.style.display = 'none'; b.hidden = true; };
    r.s.style.touchAction = 'pan-y'; r.s.addEventListener('pointermove', bouger); r.s.addEventListener('pointerdown', bouger); r.s.addEventListener('pointerleave', cacher);
  };
  const chemin = (t, X, Y) => t.map((v, i) => (i ? 'L' : 'M') + X(i / 50).toFixed(1) + ' ' + Y(v).toFixed(1)).join('');
  const courbes = (h, l, o) => {
    const ac = coul(h, '--accent'), gr = coul(h, '--encre3'), en = coul(h, '--encre'), r = repere(h, l, { x: [0, 3], gx: l < 480 ? [0, 1, 2, 3] : [0, .5, 1, 1.5, 2, 2.5, 3], fx: (v) => nb(v, v % 1 ? 1 : 0), tx: "millions de pas d’entraînement", ...o }), { s, X, Y } = r;
    if (o.avant) o.avant(r, ac, gr); sv(s, 'path', { d: chemin(o.t, X, Y), fill: 'none', stroke: gr, 'stroke-width': 1.75, 'stroke-linejoin': 'round' }); sv(s, 'path', { d: chemin(o.s, X, Y), fill: 'none', stroke: ac, 'stroke-width': 2.25, 'stroke-linejoin': 'round' });
    const nom = (x, y, c, t, f) => { sv(s, 'circle', { cx: x + 10, cy: y, r: 4, fill: c }); sv(s, 'text', { x: x + 19, y: y + 4.5, class: f ? 'fort' : '' }, t); }; nom(X(3), o.ys(Y), ac, 'SAC', 1); nom(X(3), o.yt(Y), gr, 'TD3');
    survol(h, r, l, { indice: (x) => { const i = Math.round((x - r.m.g) / (l - r.m.g - r.m.d) * 150); return i < 0 || i > 150 ? null : i; }, abs: (i) => i / 50, entete: (i) => nb(i / 50, 2) + ' million' + (i >= 100 ? 's' : '') + ' de pas', series: [{ n: 'SAC', c: ac, v: (i) => o.s[i], t: (i) => nb(o.s[i], o.dec) + o.unite }, { n: 'TD3', c: gr, v: (i) => o.t[i], t: (i) => nb(o.t[i], o.dec) + o.unite }] }); return r;
  };
  const graphiques = () => {
    tracer('nova-reussite', (h, l) => courbes(h, l, { titre: "Taux de réussite lissé de SAC et de TD3 pendant l’entraînement en simulation, de 0 à 3 millions de pas. Les deux courbes montent vite puis se stabilisent autour de 88 %.", haut: l < 480 ? 320 : 500, marges: { d: 62 }, y: [0, 100], gy: [0, 25, 50, 75, 100], ty: "% d’essais réussis, courbe lissée", s: COURBES.sacS, t: COURBES.td3S, dec: 0, unite: '\u00a0%', ys: (Y) => Y(90.5), yt: (Y) => Y(90.5) + 18, avant(r, ac, gr) {
      const { s, X, Y } = r; sv(s, 'line', { x1: X(0), x2: X(3), y1: Y(99), y2: Y(99), class: 'pic' }); sv(s, 'text', { x: X(3) + 6, y: Y(99) + 1, class: 'fort' }, 'pic\u00a099'); sv(s, 'line', { x1: X(.5), x2: X(3), y1: Y(60), y2: Y(60), class: 'pic' }); sv(s, 'text', { x: X(.5), y: Y(60) - 8 }, 'PPO au pic\u00a0: 60');
      sv(s, 'rect', { x: X(.5) - 4.5, y: Y(38) - 4.5, width: 9, height: 9, transform: 'rotate(45 ' + X(.5) + ' ' + Y(38) + ')', fill: gr }); sv(s, 'text', { x: X(.5) + 12, y: Y(38) + 4.5 }, 'PPO à 500\u00a0000 pas\u00a0: 38'); } }));
    tracer('nova-duree', (h, l) => courbes(h, l, { titre: "Nombre moyen d’actions par essai pour SAC et TD3 pendant l’entraînement.", haut: l < 480 ? 230 : 240, marges: { d: 52 }, y: [0, 100], gy: [0, 25, 50, 75, 100], ty: 'actions par essai', gx: [0, 1, 2, 3], s: COURBES.sacL, t: COURBES.td3L, dec: 0, unite: ' actions', ys: (Y) => Y(11.5), yt: (Y) => Y(11.5) + 17 }));
    tracer('nova-barriere', (h, l) => {
      const ac = coul(h, '--accent'), en = coul(h, '--encre'), r = repere(h, l, { titre: "Pénalité d’obstacle en fonction de la distance : nulle au-delà de 45 centimètres, elle monte jusqu’à 10 au contact.", haut: 270, x: [0, .6], y: [0, 10], gy: [0, 5, 10], gx: [0, .1, .2, .3, .4, .5, .6], fx: (v) => nb(v, v ? 1 : 0), tx: "distance à l’obstacle, en mètres", ty: 'pénalité', marges: { d: 14, g: 28 } }), { s, X, Y } = r;
      const z = document.createElementNS(NS, 'rect'); for (const [k, v] of Object.entries({ x: X(0), y: Y(10), width: X(.05) - X(0), height: Y(0) - Y(10), fill: en, opacity: .14 })) z.setAttribute(k, v); s.prepend(z);
      const d = Array.from({ length: 241 }, (_, i) => i * .0025); sv(s, 'path', { d: d.map((v, i) => (i ? 'L' : 'M') + X(v).toFixed(1) + ' ' + Y(barriere(v)).toFixed(1)).join(''), fill: 'none', stroke: ac, 'stroke-width': 2.25, 'stroke-linejoin': 'round' });
      sv(s, 'text', { x: X(.05) + 10, y: Y(9.2), class: 'fort' }, 'collision sous 0,05\u00a0m'); sv(s, 'text', { x: X(.05) + 10, y: Y(9.2) + 18 }, "l’essai s’arrête");
      survol(h, r, l, { indice: (x) => { const v = (x - r.m.g) / (l - r.m.g - r.m.d) * .6; return v < 0 || v > .6 ? null : Math.round(v * 100) / 100; }, abs: (v) => v, entete: (v) => nb(v, 2) + '\u00a0m', series: [{ n: 'pénalité', c: ac, v: barriere, t: (v) => nb(barriere(v), 1) }] });
    });
    /* Une demi-seconde de la scène, enregistrée : 5 décisions de l'agent, 20 pas de commande. */
    const bande = (id, dessin, haut) => tracer(id, (h, l) => { const s = sv(h, 'svg', { width: l, height: haut, viewBox: '0 0 ' + l + ' ' + haut, 'aria-hidden': 'true' }), X = (t) => 1 + t / .5 * (l - 2); for (let i = 0; i <= 5; i++) sv(s, 'line', { x1: X(i * .1), x2: X(i * .1), y1: 0, y2: Math.min(haut, 80), class: 'grille' }); dessin(s, X, coul(h, '--accent'), coul(h, '--encre'), l); });
    const barres40 = (cle) => (s, X, ac, en) => { const v = DEMI[cle], m = Math.max(...v), H = 72; sv(s, 'line', { x1: X(0), x2: X(.5), y1: H + 4, y2: H + 4, class: 'axe' }); v.forEach((x, i) => { const w = X(.025) - X(0), k = Math.max(2, x / m * (H - 6)); sv(s, 'rect', { x: X(i * .025) + 1.5, y: H + 4 - k, width: Math.max(2, w - 3), height: k, fill: en, opacity: i % 4 ? .5 : .85 }); }); };
    bande('nova-s1', (s, X, ac, en, l) => { const v = DEMI.dx, m = Math.max(...v), H = 72; sv(s, 'line', { x1: X(0), x2: X(.5), y1: H + 4, y2: H + 4, class: 'axe' }); v.forEach((x, i) => { const k = x / m * (H - 26); sv(s, 'rect', { x: X(i * .1) + 1.5, y: H + 4 - k, width: X(.1) - X(0) - 3, height: k, fill: ac }); sv(s, 'text', { x: X(i * .1 + .05), y: H - 3 - k, 'text-anchor': 'middle' }, nb(x * 100, 1) + '\u00a0cm'); }); }, 80);
    bande('nova-s2', barres40('dq'), 80);
    bande('nova-s3', (s, X, ac, en, l) => { barres40('dqn')(s, X, ac, en); for (let i = 0; i <= 5; i++) sv(s, 'text', { x: borne(X(i * .1), 0, l), y: 98, 'text-anchor': i === 0 ? 'start' : i === 5 ? 'end' : 'middle' }, i ? nb(i * .1, 1) + (i === 5 ? '\u00a0s' : '') : '0'); }, 102);
  };
  const DEMI = { dx: [.107, .115, .123, .109, .015], dq: [1.007, 1.03, 1.047, 1.064, 1.101, 1.13, 1.154, 1.176, 1.222, 1.259, 1.294, 1.332, 1.436, 1.515, 1.571, 1.609, 1.525, 1.564, 1.592, 1.596], dqn: [.375, .412, .447, .481, .513, .543, .572, .599, .625, .648, .67, .69, .709, .726, .742, .758, .774, .783, .789, .794] };
  graphiques(); document.addEventListener('vue', graphiques); document.addEventListener('DOMContentLoaded', graphiques);

})();
