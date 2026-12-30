// La quincaillerie : pièces d'atelier taillées au millimètre, avec leurs chanfreins,
// leurs filets et l'usure de leurs arêtes. Les mesures sont en mètres.
//
// Toutes les pièces portent un attribut « usure » lu par Nuances.patine :
//   +1 sur une arête saillante (métal poli par les mains), -1 dans un creux (crasse),
//   et, en plus, 4 × un numéro de pièce, pour que deux pièces jumelles ne rouillent pas pareil.
(function () {
  'use strict';
  const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);

  // leger : pour les téléphones et la qualité basse, mêmes pièces avec bien moins de triangles.
  // À régler avant de construire les décors.
  const R0 = { leger: false };

  // --- un tas de triangles que l'on fond en une seule pièce --------------------------
  function tas() {
    const P = [], N = [], U = [], S = [], X = [], a = V(), b = V(), c = V(), n = V(), nm = new THREE.Matrix3();
    const o = {
      P, N, U, S, X,
      som(x, y, z, nx, ny, nz, u, v, s) { P.push(x, y, z); N.push(nx, ny, nz); U.push(u, v); S.push(s || 0); return P.length / 3 - 1; },
      // un triangle, retourné au besoin pour regarder du même côté que ses normales
      tri(i, j, k) {
        a.fromArray(P, i * 3); b.fromArray(P, j * 3).sub(a); c.fromArray(P, k * 3).sub(a); b.cross(c); if (b.lengthSq() < 1e-16) return;
        n.set(N[i * 3] + N[j * 3] + N[k * 3], N[i * 3 + 1] + N[j * 3 + 1] + N[k * 3 + 1], N[i * 3 + 2] + N[j * 3 + 2] + N[k * 3 + 2]);
        if (b.dot(n) < 0) X.push(i, k, j); else X.push(i, j, k);
      },
      quad(i, j, k, l) { o.tri(i, j, k); o.tri(i, k, l); },
      // ajoute un autre tas, déplacé par la matrice m
      mettre(t, m) {
        const d = P.length / 3; nm.getNormalMatrix(m);
        for (let i = 0; i < t.P.length; i += 3) { a.fromArray(t.P, i).applyMatrix4(m); P.push(a.x, a.y, a.z); a.fromArray(t.N, i).applyMatrix3(nm).normalize(); N.push(a.x, a.y, a.z); }
        for (const u of t.U) U.push(u); for (const s of t.S) S.push(s);
        const miroir = m.determinant() < 0; for (let i = 0; i < t.X.length; i += 3) X.push(d + t.X[i], d + t.X[i + (miroir ? 2 : 1)], d + t.X[i + (miroir ? 1 : 2)]);
        return o;
      },
      // k : numéro de pièce ; du, dv : mètres de matière par unité de texture
      geo(k, du, dv) {
        const g = new THREE.BufferGeometry(), q = 4 * ((k || 0) % 60);
        g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(du ? U.map((u, i) => u * (i % 2 ? dv || du : du) + (k || 0) * (i % 2 ? 0.618 : 0.382)) : U, 2)); g.setAttribute('usure', new THREE.Float32BufferAttribute(q ? S.map((s) => s + q) : S, 1));
        g.setIndex(X); return g;
      },
    };
    return o;
  }

  // --- une boîte aux arêtes cassées ---------------------------------------------------
  // fil : la matière (le bois surtout) suit la plus grande longueur.
  function pave(w, h, d, c, fil) {
    const t = tas(), D = [w / 2, h / 2, d / 2], m = Math.min(w, h, d), ch = Math.min(c === undefined ? 0.009 : c, m * 0.22), coin = {}, ax = [[2, 1], [0, 2], [0, 1]];
    const grand = w >= h && w >= d ? 0 : h >= d ? 1 : 2;
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
      const [j, k] = ax[i], J = D[j] - ch, K = D[k] - ch, r = Math.min(0.03, J * 0.45, K * 0.45), n = [0, 0, 0]; n[i] = s;
      const leger = R0.leger, pt = (a, b, us) => { const p = [0, 0, 0]; p[i] = s * D[i]; p[j] = a; p[k] = b; let u = i === 0 ? -s * a : a, v = i === 1 ? -s * b : b; if (fil && k === grand) { const q = u; u = v; v = q; } return t.som(p[0], p[1], p[2], n[0], n[1], n[2], u, v, us); };
      const e = [], q = []; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { e.push(pt(a * J, b * K, leger ? 0 : 1)); if (!leger) q.push(pt(a * (J - r), b * (K - r), 0)); coin[[i, s, a, b]] = e[e.length - 1]; }
      if (leger) { t.quad(e[0], e[1], e[2], e[3]); continue; } t.quad(q[0], q[1], q[2], q[3]); for (let z = 0; z < 4; z++) t.quad(e[z], e[(z + 1) % 4], q[(z + 1) % 4], q[z]);
    }
    // sommet de la face i (côté s) situé au coin donné par les trois signes
    const so = (i, sg) => coin[[i, sg[i], sg[ax[i][0]], sg[ax[i][1]]]];
    for (const [i, j, k] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) for (const a of [-1, 1]) for (const b of [-1, 1]) { const g = (z) => { const q = [0, 0, 0]; q[i] = a; q[j] = b; q[k] = z; return q; }; t.quad(so(i, g(-1)), so(i, g(1)), so(j, g(1)), so(j, g(-1))); }
    for (const a of [-1, 1]) for (const b of [-1, 1]) for (const z of [-1, 1]) t.tri(so(0, [a, b, z]), so(1, [a, b, z]), so(2, [a, b, z]));
    return t;
  }

  // --- une pièce tournée --------------------------------------------------------------
  // profil : [rayon, z] en remontant l'extérieur puis en revenant vers l'axe. Les angles
  // francs sont chanfreinés (c), les angles doux lissés. Axe z ; o.y : axe vertical.
  function tour(profil, n, o) {
    const t = tas(), { c = 0.006, a0 = 0, a1 = 2 * PI, y = false, sec = R0.leger } = o || {}, L = [], pts = profil.filter((p, i) => !i || Math.hypot(p[0] - profil[i - 1][0], p[1] - profil[i - 1][1]) > 1e-6);
    const seg = []; for (let i = 0; i + 1 < pts.length; i++) { const dr = pts[i + 1][0] - pts[i][0], dz = pts[i + 1][1] - pts[i][1], l = Math.hypot(dr, dz); seg.push({ l, dr: dr / l, dz: dz / l, n: [dz / l, -dr / l] }); }
    const pose = (r, z, nr, nz, u) => { const p = L[L.length - 1]; L.push({ r, z, nr, nz, u, v: p ? p.v + Math.hypot(r - p.r, z - p.z) : 0 }); };
    pts.forEach((p, i) => {
      const A = seg[i - 1], B = seg[i]; if (!A) { pose(p[0], p[1], B.n[0], B.n[1], 0); return; } if (!B) { pose(p[0], p[1], A.n[0], A.n[1], 0); return; }
      const cos = A.dr * B.dr + A.dz * B.dz, sens = A.dr * B.dz - A.dz * B.dr;
      if (cos > 0.8) { const a = A.n[0] + B.n[0], b = A.n[1] + B.n[1], l = Math.hypot(a, b); pose(p[0], p[1], a / l, b / l, 0); return; }
      const k = Math.min(c, A.l * 0.32, B.l * 0.32), u = sec ? 0 : sens > 0 ? 1 : -1, dA = sec ? 0 : Math.min(0.02, A.l * 0.3), dB = sec ? 0 : Math.min(0.02, B.l * 0.3); // sec : sans usure, deux fois moins de triangles
      if (dA > k * 1.2) pose(p[0] - A.dr * dA, p[1] - A.dz * dA, A.n[0], A.n[1], 0);
      pose(p[0] - A.dr * k, p[1] - A.dz * k, A.n[0], A.n[1], u); pose(p[0] + B.dr * k, p[1] + B.dz * k, B.n[0], B.n[1], u);
      if (dB > k * 1.2) pose(p[0] + B.dr * dB, p[1] + B.dz * dB, B.n[0], B.n[1], 0);
    });
    const R = Math.max(...pts.map((p) => p[0])), N = R0.leger ? Math.max(6, Math.round((n || 40) * 0.6)) : n || 40, I = [];
    for (const q of L) { const l = []; for (let i = 0; i <= N; i++) { const a = a0 + ((a1 - a0) * i) / N, C = Math.cos(a), S = Math.sin(a); const plat = Math.abs(q.nz) > 0.7, u = plat ? q.r * C : (a - a0) * R, v = plat ? q.r * S : q.v; l.push(y ? t.som(q.r * C, q.z, -q.r * S, q.nr * C, q.nz, -q.nr * S, u, v, q.u) : t.som(q.r * C, q.r * S, q.z, q.nr * C, q.nr * S, q.nz, u, v, q.u)); } I.push(l); }
    for (let k = 0; k + 1 < I.length; k++) for (let i = 0; i < N; i++) t.quad(I[k][i], I[k][i + 1], I[k + 1][i + 1], I[k + 1][i]);
    return t;
  }

  // --- écrou à six pans : flancs droits, coins rabattus par le chanfrein ---------------
  // s : largeur sur plats ; h : hauteur ; r : trou
  function ecrou(s, h, r, fin, pans) {
    const t = tas(), K = pans || (fin ? 5 : 2), rc = s * 0.474, z = (ro) => h - Math.max(0, ro - rc) * 0.62, haut = [];
    for (let f = 0; f < 6; f++) {
      const am = (f + 0.5) * PI / 3, nx = Math.cos(am), ny = Math.sin(am), B = [], T = [], C = [], D = [];
      for (let i = 0; i <= K; i++) {
        const a = (f + i / K) * PI / 3, ro = s / 2 / Math.cos(a - am), x = Math.cos(a) * ro, y = Math.sin(a) * ro, u = i === 0 || i === K ? 1 : 0;
        B.push(t.som(x, y, 0, nx, ny, 0, a * s / 2, 0, -0.6)); T.push(t.som(x, y, z(ro), nx * 0.92, ny * 0.92, 0.3, a * s / 2, h, 0.55 + 0.45 * u));
        const X = Math.cos(a), Y = Math.sin(a); C.push(t.som(x, y, z(ro), X * 0.5, Y * 0.5, 0.866, a * s / 2, h, 0.7)); D.push(t.som(X * rc, Y * rc, h, X * 0.12, Y * 0.12, 0.99, a * s / 2, h, 0.6)); haut.push([X, Y]);
      }
      for (let i = 0; i < K; i++) { t.quad(B[i], B[i + 1], T[i + 1], T[i]); t.quad(C[i], C[i + 1], D[i + 1], D[i]); const [X, Y] = haut[f * (K + 1) + i], [X2, Y2] = haut[f * (K + 1) + i + 1], e = t.som(X * r, Y * r, h, 0, 0, 1, 0, 0, -0.5), g = t.som(X2 * r, Y2 * r, h, 0, 0, 1, 0, 0, -0.5), i0 = t.som(X * rc, Y * rc, h, 0, 0, 1, 0, 0, 0.3), i1 = t.som(X2 * rc, Y2 * rc, h, 0, 0, 1, 0, 0, 0.3); t.quad(i0, i1, g, e); }
    }
    return t;
  }
  const M = new THREE.Matrix4(), Z = V(0, 0, 1), QT = new THREE.Quaternion(), QS = new THREE.Quaternion(), PO = V(), EC = V(), DI = V();
  const lieu = (x, y, z) => M.makeTranslation(x, y, z);

  // Le boulon complet, pour un écrou de 1 sur plats : rondelle, écrou, bout de tige fileté.
  function boulon(niveau) {
    if (R0.leger) niveau = Math.max(0, niveau - 1);
    const t = tas(), n = niveau === 2 ? 26 : 14;
    if (!niveau) { t.mettre(ecrou(1, 0.7, 0.31, false, 1), lieu(0, 0, 0)); t.mettre(tour([[0.3, 0.7], [0.27, 1.08], [0, 1.12]], 6, { c: 0, sec: true }), lieu(0, 0, 0)); return t; }
    t.mettre(tour([[0.71, 0], [0.71, 0.1], [0.3, 0.12]], n, { c: 0.03, sec: true }), lieu(0, 0, 0));
    t.mettre(ecrou(1, 0.66, 0.31, niveau === 2), lieu(0, 0, 0.1));
    if (niveau === 2) { const p = [[0.262, 0.6]]; for (let i = 0; i < 6; i++) p.push([0.3, 0.63 + i * 0.075], [0.262, 0.667 + i * 0.075]); p.push([0.29, 1.09], [0.23, 1.16], [0, 1.17]); t.mettre(tour(p, 14, { c: 0, sec: true }), lieu(0, 0, 0)); }
    else t.mettre(tour([[0.29, 0.7], [0.29, 1.08], [0.22, 1.15], [0, 1.16]], 8, { c: 0, sec: true }), lieu(0, 0, 0));
    return t;
  }
  // Un rivet posé à chaud, rayon 1 : une collerette écrasée puis la bouterolle.
  const rivet = (fin) => { if (!fin) { const t = tas(), n = R0.leger ? 5 : 8, B = [], H = []; for (let i = 0; i <= n; i++) { const a = (i / n) * 2 * PI, C = Math.cos(a), S = Math.sin(a); B.push(t.som(C * 1.06, S * 1.06, 0, C * 0.93, S * 0.93, 0.36, 0, 0, 0)); H.push(t.som(C * 0.74, S * 0.74, 0.5, C * 0.55, S * 0.55, 0.83, 0, 0, 0.5)); } const h = t.som(0, 0, 0.76, 0, 0, 1, 0, 0, 0.6); for (let i = 0; i < n; i++) { t.quad(B[i], B[i + 1], H[i + 1], H[i]); t.tri(H[i], H[i + 1], h); } return t; } const p = [[1.12, 0], [1.1, 0.07], [1.0, 0.12]], k = 6; for (let i = 0; i <= k; i++) { const a = (i / k) * PI / 2; p.push([Math.cos(a) * 0.94, 0.12 + Math.sin(a) * 0.6]); } return tour(p, 18, { c: 0.02 }); };
  // Une vis à tête bombée et fendue, rayon 1.
  function vis() {
    const t = tas(), f = 0.15, pr = 0.24, n = 7, z = (x, y) => 0.14 + 0.42 * Math.sqrt(Math.max(0, 1 - (x * x + y * y) * 0.92));
    t.mettre(tour([[1.02, 0], [1.02, 0.12], [0.985, 0.2]], 16, { c: 0.03, sec: true }), lieu(0, 0, 0));
    for (const s of [-1, 1]) { // deux demi-calottes de part et d'autre de la fente
      const G = []; for (let i = 0; i <= n; i++) { const l = []; for (let j = 0; j <= 3; j++) { const y0 = f, x = Math.cos((i / n) * PI) * Math.sqrt(1 - f * f) * 0.985, ym = Math.sqrt(Math.max(0, 0.97 - x * x)), y = y0 + (Math.max(ym, y0) - y0) * (j / 3), zz = z(x, y), d = V(x * 0.75, y * 0.75, zz + 0.2).normalize(); l.push(t.som(x, s * y, zz, d.x, s * d.y, d.z, x, y, j ? 0 : 1)); } G.push(l); }
      for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) t.quad(G[i][j], G[i + 1][j], G[i + 1][j + 1], G[i][j + 1]); const q = (k, h) => { const x = Math.cos((k / n) * PI) * Math.sqrt(1 - f * f) * 0.985; return t.som(x, s * f, h ? z(x, f) : z(0, 0) - pr, 0, -s, 0, 0, 0, h ? 1 : -1); }; t.quad(q(i, 1), q(i + 1, 1), q(i + 1, 0), q(i, 0)); }
    }
    { const w = 0.97, h = z(0, 0) - pr, q = [[-w, -f], [w, -f], [w, f], [-w, f]].map(([x, y]) => t.som(x, y, h, 0, 0, 1, x, y, -1)); t.quad(q[0], q[1], q[2], q[3]); }
    return t;
  }
  // Écrou papillon : le moyeu et ses deux ailes, pour un moyeu de 1 de diamètre.
  function papillon() {
    const t = tas(); t.mettre(tour([[0.5, 0], [0.42, 0.75], [0.2, 0.78]], 16, { c: 0.05 }), lieu(0, 0, 0)); t.mettre(tour([[0.2, 0.7], [0.2, 1.2], [0.13, 1.28], [0, 1.29]], 12, { c: 0.02 }), lieu(0, 0, 0));
    for (const s of [-1, 1]) { const a = pave(0.95, 0.24, 0.62, 0.09); M.makeRotationY(-s * 0.55).setPosition(s * 0.78, 0, 0.78); t.mettre(a, M); }
    return t;
  }

  // --- conduites ---------------------------------------------------------------------
  // Des longueurs droites, de vrais coudes, des manchons aux raccords et des brides boulonnées.
  function conduite(pts, r, o) {
    const { brides = r > 0.045, n = (r > 0.05 ? 18 : 12) - (R0.leger ? 5 : 0), pas = 1.9 } = o || {}, t = tas(), P = pts.map((p) => (p.isVector3 ? p.clone() : V(p[0], p[1], p[2]))).filter((p, i, l) => !i || p.distanceTo(l[i - 1]) > 0.004), axe = [], raccords = [];
    // l'axe, avec des arcs de cercle à la place des angles
    axe.push({ p: P[0], d: P[1].clone().sub(P[0]).normalize() });
    for (let i = 1; i + 1 < P.length; i++) {
      const A = P[i].clone().sub(P[i - 1]), B = P[i + 1].clone().sub(P[i]), la = A.length(), lb = B.length(); A.divideScalar(la); B.divideScalar(lb);
      const ang = Math.acos(Math.max(-1, Math.min(1, A.dot(B)))); if (ang < 0.03) continue;
      const tg = Math.tan(ang / 2), R = Math.min(r * 2.6, (0.46 * Math.min(la, lb)) / tg), k = R * tg, e = P[i].clone().addScaledVector(A, -k), nb = Math.max(2, Math.ceil(ang / 0.2)), ax = A.clone().cross(B).normalize(), no = ax.clone().cross(A).normalize(), ce = e.clone().addScaledVector(no, R);
      for (let j = 0; j <= nb; j++) { QT.setFromAxisAngle(ax, (ang * j) / nb); axe.push({ p: ce.clone().addScaledVector(no.clone().applyQuaternion(QT), -R), d: A.clone().applyQuaternion(QT) }); }
      if (ang > 0.5 && r > 0.02) raccords.push([axe[axe.length - nb - 1], -1], [axe[axe.length - 1], 1]);
    }
    { const f = P[P.length - 1]; axe.push({ p: f, d: f.clone().sub(P[P.length - 2]).normalize() }); }
    // le tuyau suit l'axe sans se vriller
    let no = Math.abs(axe[0].d.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0), v = 0; no.addScaledVector(axe[0].d, -no.dot(axe[0].d)).normalize(); const I = [];
    axe.forEach((q, i) => {
      if (i) { v += q.p.distanceTo(axe[i - 1].p); no.addScaledVector(q.d, -no.dot(q.d)).normalize(); } const bi = q.d.clone().cross(no), l = [];
      for (let j = 0; j <= n; j++) { const a = (j / n) * 2 * PI, C = Math.cos(a), S = Math.sin(a), x = no.x * C + bi.x * S, y = no.y * C + bi.y * S, z = no.z * C + bi.z * S; l.push(t.som(q.p.x + x * r, q.p.y + y * r, q.p.z + z * r, x, y, z, v, a * r, 0)); } I.push(l);
    });
    for (let i = 0; i + 1 < I.length; i++) for (let j = 0; j < n; j++) t.quad(I[i][j], I[i][j + 1], I[i + 1][j + 1], I[i + 1][j]);
    const oriente = (p, d, e) => M.compose(p, QT.setFromUnitVectors(Z, d), EC.setScalar(e || 1));
    // manchons soudés au départ et à l'arrivée de chaque coude
    const man = tour([[1.0, -0.3], [1.1, -0.24], [1.2, -0.12], [1.2, 0.42], [1.08, 0.56], [1.0, 0.6]], n, { c: 0.05, sec: true });
    for (const [q, s] of raccords) t.mettre(man, oriente(q.p, q.d.clone().multiplyScalar(s), r));
    // brides sur les longueurs droites
    if (brides) {
      const nb = R0.leger ? 4 : r > 0.075 ? 8 : 6, br = tour([[1.0, -0.62], [1.14, -0.5], [1.18, -0.24], [1.86, -0.22], [1.86, -0.02], [1.5, -0.02], [1.5, 0.02], [1.86, 0.02], [1.86, 0.22], [1.18, 0.24], [1.14, 0.5], [1.0, 0.62]], Math.max(18, n), { c: 0.05, sec: true }), bo = boulon(0), co = tour([[1.0, -0.36], [1.07, -0.34], [1.07, 0.34], [1.0, 0.36]], n, { c: 0.03, sec: true });
      for (let i = 1; i < P.length; i++) { const L = P[i].distanceTo(P[i - 1]); if (L < pas * 0.75) continue; const nbB = Math.max(1, Math.round(L / pas)); DI.copy(P[i]).sub(P[i - 1]).normalize(); for (let j = 1; j < nbB; j++) { PO.copy(P[i - 1]).lerp(P[i], j / nbB); t.mettre(co, oriente(PO, DI, r)); } for (let j = 0; j < nbB; j++) { PO.copy(P[i - 1]).lerp(P[i], (j + 0.5) / nbB); const m = oriente(PO, DI, r).clone(); t.mettre(br, m); for (let k = 0; k < nb; k++) for (const s of [-1, 1]) { const a = ((k + 0.5) / nb) * 2 * PI, q = new THREE.Matrix4().makeRotationX(s > 0 ? 0 : PI); q.setPosition(Math.cos(a) * 1.52, Math.sin(a) * 1.52, s * 0.22).scale(EC.setScalar(0.36)); t.mettre(bo, q.premultiply(m)); } } }
    }
    return t;
  }

  // --- une membrure de coque : un fer en T, sa semelle rivetée contre la paroi ------------
  // debout le long de y, la paroi en z = 0, la pièce en z = e. l : largeur, h : longueur
  function membrure(l, h, e, o) {
    const { rivets = 0.17, goussets = false } = o || {}, t = tas(), r = rivet(0);
    t.mettre(pave(l * 1.5, h, 0.012, 0.004), lieu(0, 0, 0.006)); t.mettre(pave(0.02, h, e, 0.004), lieu(0, 0, e / 2)); t.mettre(pave(l, h, 0.018, 0.005), lieu(0, 0, e));
    // les deux cordons de soudure, entre l'âme et les ailes
    for (const c of [-1, 1]) for (const z of [0.014, e - 0.012]) { const a = t.som(c * 0.009, -h / 2, z + (z < e / 2 ? 0.012 : -0.012), c * 0.7, 0, z < e / 2 ? 0.7 : -0.7, 0, 0, -0.7), b = t.som(c * 0.024, -h / 2, z, c * 0.7, 0, z < e / 2 ? 0.7 : -0.7, 0.02, 0, -0.7), d = t.som(c * 0.024, h / 2, z, c * 0.7, 0, z < e / 2 ? 0.7 : -0.7, 0.02, h, -0.7), f = t.som(c * 0.009, h / 2, z + (z < e / 2 ? 0.012 : -0.012), c * 0.7, 0, z < e / 2 ? 0.7 : -0.7, 0, h, -0.7); t.quad(a, b, d, f); }
    if (rivets) { const n = Math.max(2, Math.round(h / rivets)); for (let i = 0; i < n; i++) for (const c of [-1, 1]) { M.makeScale(0.0115, 0.0115, 0.0115).setPosition(c * l * 0.6, -h / 2 + ((i + 0.5) / n) * h, 0.012); t.mettre(r, M); } }
    if (goussets) for (const s of [-1, 1]) for (const c of [-1, 1]) { const g = pave(l * 0.42, 0.014, e * 0.96, 0.003); t.mettre(g, lieu(c * l * 0.25, s * (h / 2 - 0.12), e / 2)); }
    return t;
  }
  // Un couvre-joint : un plat de métal et ses rivets, le long de x.
  function couvrejoint(L, l, o) {
    const { pas = 0.15, rangs = 2, e = 0.008, r = 0.011 } = o || {}, t = tas(), rv = rivet(0), n = Math.max(1, Math.round(L / pas)); t.mettre(pave(L, l, e, 0.003), lieu(0, 0, e / 2));
    for (let i = 0; i < n; i++) for (let k = 0; k < rangs; k++) { M.makeScale(r, r, r).setPosition(-L / 2 + ((i + 0.5 + (k % 2) * 0.0) / n) * L, rangs > 1 ? (k - 0.5) * l * 0.55 : 0, e); t.mettre(rv, M); }
    return t;
  }

  // Un membre galbé le long d'une courbe : os, corde, racine. ra(t) : rayon, plat : épaisseur / largeur
  function membre(pts, ra, N, K, plat) {
    const t = tas(), c = new THREE.CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : V(p[0], p[1], p[2])))), I = [], no = V(0, 0, 0), bi = V(0, 0, 0), L = c.getLength(); let d = c.getTangent(0); no.set(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0);
    for (let i = 0; i <= N; i++) { const u = i / N, p = c.getPoint(u); d = c.getTangent(u); no.addScaledVector(d, -no.dot(d)).normalize(); bi.copy(d).cross(no); const l = [], r = ra(u); for (let j = 0; j <= K; j++) { const a = (j / K) * 2 * PI, C = Math.cos(a), S = Math.sin(a), q = plat || 1, x = no.x * C + bi.x * S * q, y = no.y * C + bi.y * S * q, z = no.z * C + bi.z * S * q, nx = no.x * C * q + bi.x * S, ny = no.y * C * q + bi.y * S, nz = no.z * C * q + bi.z * S, k = 1 / Math.hypot(nx, ny, nz); l.push(t.som(p.x + x * r, p.y + y * r, p.z + z * r, nx * k, ny * k, nz * k, u * L, a * r, 0)); } I.push(l); }
    for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) t.quad(I[i][j], I[i][j + 1], I[i + 1][j + 1], I[i + 1][j]);
    for (const [k, s] of [[0, -1], [N, 1]]) { const p = c.getPoint(k / N), q = c.getTangent(k / N).multiplyScalar(s), m = t.som(p.x + q.x * ra(k / N) * 0.6, p.y + q.y * ra(k / N) * 0.6, p.z + q.z * ra(k / N) * 0.6, q.x, q.y, q.z, 0, 0, 0); for (let j = 0; j < K; j++) t.tri(I[k][j], I[k][j + 1], m); }
    return t;
  }

  // --- outils d'établi, pendus par le haut (origine au crochet, la pièce descend) : [fer, manche] ---
  const outils = {
    cle(l) { // clé plate : deux têtes à mâchoires et un corps aminci
      const f = tas(); f.mettre(pave(0.022, l - 0.07, 0.006, 0.002), lieu(0, -l / 2, 0)); f.mettre(pave(0.009, l - 0.09, 0.009, 0.002), lieu(0, -l / 2, 0));
      for (const [y, s, e] of [[-0.03, 1, 1], [-l + 0.03, -1, 0.82]]) { f.mettre(tour([[0, -0.0055], [0.021, -0.0055], [0.021, 0.0055], [0, 0.0055]], 24, { c: 0.002 }), M.makeScale(e, e, 1).setPosition(0, y, 0)); for (const c of [-1, 1]) { M.makeRotationZ(-s * c * 0.22).setPosition(c * 0.0165 * e, y + s * 0.022 * e, 0); f.mettre(pave(0.0125 * e, 0.034 * e, 0.0105, 0.002), M); } } return [f, null];
    },
    marteau(l) { const f = tas(), b = tas(); f.mettre(tour([[0, -0.052], [0.013, -0.052], [0.0145, -0.046], [0.0145, -0.03], [0.0105, -0.024], [0.0125, 0.012], [0.0105, 0.02], [0.004, 0.058], [0, 0.058]], 20, { c: 0.002 }), M.makeRotationY(PI / 2).setPosition(0, -0.022, 0)); f.mettre(pave(0.03, 0.03, 0.026, 0.003), lieu(0, -0.022, 0)); b.mettre(membre([[0, 0.002, 0], [0, -l * 0.35, 0], [0.002, -l * 0.7, 0], [0, -l, 0]], (u) => 0.0095 + 0.0045 * Math.sin(Math.min(1, u * 1.1) * 2.9), 16, 12, 0.72), lieu(0, 0, 0)); return [f, b]; },
    tournevis(l) { const f = tas(), b = tas(), h = l * 0.42; b.mettre(tour([[0, 0], [0.011, -0.002], [0.0155, -0.012], [0.0165, -h * 0.4], [0.012, -h * 0.82], [0.0145, -h * 0.92], [0.0085, -h], [0, -h]].map(([r, z]) => [r, -z]), 16, { y: true, c: 0.002 }), M.makeRotationX(PI)); f.mettre(tour([[0.0042, h - 0.004], [0.0042, l - 0.03], [0.0062, l - 0.014], [0.005, l], [0, l]], 12, { y: true, c: 0.001 }), M.makeRotationX(PI)); f.mettre(tour([[0.0095, h - 0.008], [0.0095, h + 0.006], [0.004, h + 0.01]], 14, { y: true, c: 0.001 }), M.makeRotationX(PI)); return [f, b]; },
    pince(l) { const f = tas(), b = tas(), y = -l * 0.3; f.mettre(tour([[0, -0.009], [0.0125, -0.009], [0.0125, 0.009], [0, 0.009]], 18, { c: 0.002 }), lieu(0, y, 0)); for (const c of [-1, 1]) { f.mettre(membre([[0, y, 0], [c * 0.013, y + 0.03, 0], [c * 0.004, 0, 0]], (u) => 0.0095 - 0.0045 * u, 8, 8, 0.8), lieu(0, 0, c * 0.001)); b.mettre(membre([[-c * 0.004, y - 0.012, 0], [-c * 0.026, y - l * 0.2, 0], [-c * 0.03, y - l * 0.45, 0], [-c * 0.021, -l, 0]], (u) => 0.0075, 12, 9), lieu(0, 0, 0)); } return [f, b]; },
    scie(l) { const f = tas(), b = tas(); b.mettre(membre([[0, 0, 0], [0.03, -0.025, 0], [0.034, -0.075, 0], [0.004, -0.105, 0], [-0.03, -0.08, 0], [-0.026, -0.03, 0], [0, 0, 0]], () => 0.0105, 26, 9, 0.75), lieu(0, 0, 0)); const n = 30, a = [], d = []; for (let i = 0; i <= n; i++) { const u = i / n, y = -0.1 - u * (l - 0.1), w = 0.04 - 0.022 * u; for (const s of [-1, 1]) a.push(f.som(-w, y, s * 0.001, 0, 0, s, y, 0, 0), f.som(w - (i % 2) * 0.006, y, s * 0.001, 0, 0, s, y, 0.05, 1)); } for (let i = 0; i < n; i++) for (const s of [0, 2]) { const k = i * 4 + s; f.quad(a[k], a[k + 1], a[k + 5], a[k + 4]); } return [f, b]; },
  };

  // --- pièces semées en nombre : un seul dessin pour toutes -----------------------------
  // liste : [x, y, z, nx, ny, nz, taille, tour sur soi]
  function semer(geo, mat, liste) {
    const im = new THREE.InstancedMesh(geo, mat, Math.max(1, liste.length)); im.count = liste.length;
    liste.forEach((l, i) => { DI.set(l[3], l[4], l[5]).normalize(); QT.setFromUnitVectors(Z, DI).multiply(QS.setFromAxisAngle(Z, l[7] || 0)); im.setMatrixAt(i, M.compose(PO.set(l[0], l[1], l[2]), QT, EC.setScalar(l[6]))); });
    im.receiveShadow = true; im.castShadow = false; return im;
  }
  // les vis et les rivets fins disparaissent tout à fait en version légère
  const cache = {}, commune = (nom, f) => { const c = nom + (R0.leger ? '-' : ''); return cache[c] || (cache[c] = f().geo(0)); };
  const geos = { boulon: (n) => commune('b' + n, () => boulon(n)), rivet: (n) => commune('r' + n, () => rivet(n)), vis: () => commune('v', vis), papillon: () => commune('p', papillon) };

  window.Pieces = { reglage: R0, tas, lieu, membre, outils, membrure, couvrejoint, pave, tour, ecrou, boulon, rivet, vis, papillon, conduite, semer, geos };
})();
