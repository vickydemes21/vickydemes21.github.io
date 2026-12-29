/* KUKA LBR iiwa 7 R800 : géométrie, cinématique directe, jacobienne et cinématique inverse amortie (DLS).
   Repère du robot : z vers le haut, mètres, radians. Le groupe three.js est tourné pour un monde y vers le haut.
   Modèle 3D et cotes : projet iiwa_stack, Technische Universität München, licence BSD 2 clauses (texte dans iiwa-donnees.js). */
(function () {
  'use strict';
  const h = Math.PI / 2, d = Math.PI / 180, C = Math.cos, S = Math.sin;
  const rt = ([x, y, z, r, p, w]) => [C(w) * C(p), S(w) * C(p), -S(p), C(w) * S(p) * S(r) - S(w) * C(r), S(w) * S(p) * S(r) + C(w) * C(r), C(p) * S(r), C(w) * S(p) * C(r) + S(w) * S(r), S(w) * S(p) * C(r) - C(w) * S(r), C(p) * C(r), x, y, z];
  const mul = (a, b) => { const o = []; for (let k = 0; k < 4; k++) for (let i = 0; i < 3; i++) o.push(a[i] * b[k * 3] + a[3 + i] * b[k * 3 + 1] + a[6 + i] * b[k * 3 + 2] + (k === 3 ? a[9 + i] : 0)); return o; };
  const REPERES = [[0, 0, .15, 0, 0, 0], [0, 0, .19, h, 0, 2 * h], [0, .21, 0, h, 0, 2 * h], [0, 0, .19, h, 0, 0], [0, .21, 0, -h, 2 * h, 0], [0, .0607, .19, h, 0, 0], [0, .081, .0607, -h, 2 * h, 0]].map(rt);
  const LIMITES = [170, 120, 170, 120, 170, 120, 175].map((v) => v * d), DZ = [0, .0075, 0, -.026, 0, -.026, 0, -.0005];
  const inv3 = (A) => { const [a, b, c] = A, X = [b[1] * c[2] - b[2] * c[1], a[2] * c[1] - a[1] * c[2], a[1] * b[2] - a[2] * b[1], b[2] * c[0] - b[0] * c[2], a[0] * c[2] - a[2] * c[0], a[2] * b[0] - a[0] * b[2], b[0] * c[1] - b[1] * c[0], a[1] * c[0] - a[0] * c[1], a[0] * b[1] - a[1] * b[0]], D = a[0] * X[0] + a[1] * X[3] + a[2] * X[6]; return (v) => [0, 1, 2].map((i) => (X[i * 3] * v[0] + X[i * 3 + 1] * v[1] + X[i * 3 + 2] * v[2]) / D); };
  let geometries = null;

  function creer(T, o) {
    o = { outil: .045, ...o };
    const r = { T: null, E: null, q: [0, 0, 0, 0, 0, 0, 0], limites: LIMITES, groupe: new T.Group() };
    if (!geometries) {
      const lire = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;
      geometries = window.IIWA_DONNEES.links.map((l) => ({ v: new Int16Array(lire(l.v)), i: new Uint16Array(lire(l.i)) }));
    }
    const base = new T.Group(); base.rotation.x = -h; r.groupe.add(base);
    const matiere = (k) => {
      const m = new T.MeshPhysicalMaterial({ color: o.couleur || 0xdfe3e4, roughness: .4, metalness: .22, clearcoat: .35, clearcoatRoughness: .35 });
      if (k > 1 && k % 2 === 0) m.onBeforeCompile = (s) => {
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLoc;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLoc=position*.5;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLoc;').replace('#include <color_fragment>', '#include <color_fragment>\nfloat tt=(vLoc.z-vLoc.y)*.7071;float oo=smoothstep(.0595,.0605,tt);float gg=smoothstep(.0572,.0595,tt)*(1.-smoothstep(.0605,.0628,tt));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.165,.008),oo)*(1.-.55*gg);');
      };
      return m;
    };
    r.maillons = geometries.map((l, k) => {
      const g = new T.BufferGeometry(), b = new T.InterleavedBuffer(l.v, 6); g.setAttribute('position', new T.InterleavedBufferAttribute(b, 3, 0, true)); g.setAttribute('normal', new T.InterleavedBufferAttribute(b, 3, 3, true)); g.setIndex(new T.BufferAttribute(l.i, 1));
      const e = new T.Group(), m = new T.Mesh(g, matiere(k)); m.scale.setScalar(.5); m.position.z = DZ[k]; m.castShadow = m.receiveShadow = true; e.matrixAutoUpdate = false; e.add(m); base.add(e); return e;
    });
    r.fk = (q) => { let M = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]; const L = [M]; REPERES.forEach((f, i) => { const c = C(q[i]), s = S(q[i]); M = mul(mul(M, f), [c, s, 0, -s, c, 0, 0, 0, 1, 0, 0, 0]); L.push(M); }); return L; };
    r.bout = (L) => [0, 1, 2].map((i) => L[7][9 + i] + L[7][6 + i] * o.outil);
    r.poser = (q) => { r.q = q.slice(); r.T = r.fk(q); r.E = r.bout(r.T); r.T.forEach((M, i) => r.maillons[i].matrix.set(M[0], M[3], M[6], M[9], M[1], M[4], M[7], M[10], M[2], M[5], M[8], M[11], 0, 0, 0, 1)); base.matrixWorldNeedsUpdate = true; r.maillons.forEach((m) => { m.matrixWorldNeedsUpdate = true; }); return r; };
    /* Jacobienne de position au point p, pour les n premiers axes. Colonnes = axes. */
    r.jacobien = (p, n) => { const J = []; for (let i = 1; i < 8; i++) { const M = r.T[i], z = [M[6], M[7], M[8]], v = [p[0] - M[9], p[1] - M[10], p[2] - M[11]]; J.push(i > (n || 7) ? [0, 0, 0] : [z[1] * v[2] - z[2] * v[1], z[2] * v[0] - z[0] * v[2], z[0] * v[1] - z[1] * v[0]]); } return J; };
    /* Un pas de cinématique inverse : dq = J#(e) + (I - J#J) n. n : consigne secondaire, projetée dans l'espace nul. */
    r.ik = (cible, n, p) => {
      p = { lambda: .05, max: .16, ...p }; const J = r.jacobien(r.E), A = [0, 1, 2].map((i) => [0, 1, 2].map((j) => J.reduce((s, c) => s + c[i] * c[j], i === j ? p.lambda * p.lambda : 0))), res = inv3(A);
      const e = res([0, 1, 2].map((i) => cible[i] - r.E[i])), jn = res([0, 1, 2].map((i) => J.reduce((s, c, k) => s + c[i] * n[k], 0)));
      return r.poser(r.q.map((q, i) => { const c = J[i], v = c[0] * (e[0] - jn[0]) + c[1] * (e[1] - jn[1]) + c[2] * (e[2] - jn[2]) + n[i]; return Math.max(-LIMITES[i], Math.min(LIMITES[i], q + Math.max(-p.max, Math.min(p.max, v)))); }));
    };
    /* Indice de manipulabilité de Yoshikawa, réduit à la position. */
    r.manipulabilite = () => { const J = r.jacobien(r.E), A = [0, 1, 2].map((i) => [0, 1, 2].map((j) => J.reduce((s, c) => s + c[i] * c[j], 0))); return Math.sqrt(Math.max(0, A[0][0] * (A[1][1] * A[2][2] - A[1][2] * A[2][1]) - A[0][1] * (A[1][0] * A[2][2] - A[1][2] * A[2][0]) + A[0][2] * (A[1][0] * A[2][1] - A[1][1] * A[2][0]))); };
    r.versMonde = (p, v) => (v || new T.Vector3()).set(p[0], p[2], -p[1]);
    r.versRobot = (v) => [v.x, -v.z, v.y];
    r.liberer = () => {};
    return r.poser(r.q);
  }
  window.Iiwa = { creer, LIMITES };
})();
