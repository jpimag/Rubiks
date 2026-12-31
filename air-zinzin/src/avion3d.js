// L'avion : cabine, cockpit, office, soute, ailes et queue. Repère de Plan : nez vers -z, plancher à y = 0.
(function () {
  'use strict';
  const T = window.THREE, { F, Lot, MAT, image, panneau, texte, hasard } = window.Atelier, Plan = window.Plan, C = Plan.COCKPIT;
  const COUL = { creme: '#f3e8d2', blanc: '#f8f4ea', corail: '#ef5236', orange: '#ff9d3d', turquoise: '#17a79f', petrole: '#0f3646', nuit: '#141b3a', nuit2: '#222c58', gris: '#8f8b93', sombre: '#4b4653', bois: '#8a4f2a', jaune: '#ffc83a', acier: '#b9bfca' };
  const W = 2.45, HM = 1.95, HV = 0.95, WE = 2.62, HVE = 1.1; // demi-largeur, haut du mur, voûte ; les mêmes dehors
  const FEN = { y: 1.27, w: 0.86, h: 0.92, r: 0.3 };

  const rectRond = (o, x0, y0, x1, y1, r) => { o.moveTo(x0 + r, y0); o.lineTo(x1 - r, y0); o.quadraticCurveTo(x1, y0, x1, y0 + r); o.lineTo(x1, y1 - r); o.quadraticCurveTo(x1, y1, x1 - r, y1); o.lineTo(x0 + r, y1); o.quadraticCurveTo(x0, y1, x0, y1 - r); o.lineTo(x0, y0 + r); o.quadraticCurveTo(x0, y0, x0 + r, y0); return o; };
  // Mur latéral entre z0 et z1, avec un trou (fenêtre, déchirure ou porte).
  function mur(x, z0, z1, y0, y1, trou, porte) {
    const s = new T.Shape(); s.moveTo(z0, y0); if (porte) { s.lineTo(porte[0], y0); s.lineTo(porte[0], porte[2] - 0.2); s.quadraticCurveTo(porte[0], porte[2], porte[0] + 0.2, porte[2]); s.lineTo(porte[1] - 0.2, porte[2]); s.quadraticCurveTo(porte[1], porte[2], porte[1], porte[2] - 0.2); s.lineTo(porte[1], y0); } s.lineTo(z1, y0); s.lineTo(z1, y1); s.lineTo(z0, y1); s.closePath();
    if (trou) s.holes.push(trou); const g = new T.ShapeGeometry(s, 8).toNonIndexed(), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const z = p.getX(i), y = p.getY(i); p.setXYZ(i, x, y, z); n.setXYZ(i, -Math.sign(x), 0, 0); } return g;
  }
  function surface(f, nu, nv) { const g = new T.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...f(p.getX(i) + 0.5, p.getY(i) + 0.5)); g.computeVertexNormals(); return g.toNonIndexed(); }
  const voute = (w, h, z0, z1) => surface((u, v) => [w * Math.cos(Math.PI * u), HM + h * Math.sin(Math.PI * u), z0 + (z1 - z0) * v], 20, 1);
  const contour = (s, w, h) => { s.moveTo(w, 0); s.lineTo(w, HM); for (let i = 1; i < 16; i++) { const t = Math.PI * i / 16; s.lineTo(w * Math.cos(t), HM + h * Math.sin(t)); } s.lineTo(-w, HM); s.lineTo(-w, 0); };
  const arche = (ep, larg) => F.extrude('arche' + ep + larg, () => { const s = new T.Shape(); contour(s, W + 0.02, HV + 0.02); const w = W - ep, h = HV - ep; s.lineTo(-w, 0); s.lineTo(-w, HM); for (let i = 15; i > 0; i--) { const t = Math.PI * i / 16; s.lineTo(w * Math.cos(t), HM + h * Math.sin(t)); } s.lineTo(w, HM); s.lineTo(w, 0); s.closePath(); return s; }, larg, 0.015);
  const cloison = (a, b, h) => F.extrude(`cloison${a},${b},${h}`, () => { const s = new T.Shape(); contour(s, WE - 0.02, HVE - 0.02); s.lineTo(a, 0); s.lineTo(a, h - 0.3); s.quadraticCurveTo(a, h, a + 0.3, h); s.lineTo(b - 0.3, h); s.quadraticCurveTo(b, h, b, h - 0.3); s.lineTo(b, 0); s.closePath(); return s; }, 0.1, 0.02);

  const cadreFenetre = () => F.extrude('cadre', () => { const s = rectRond(new T.Shape(), -FEN.w / 2 - 0.09, -FEN.h / 2 - 0.09, FEN.w / 2 + 0.09, FEN.h / 2 + 0.09, FEN.r + 0.06); s.holes.push(rectRond(new T.Path(), -FEN.w / 2, -FEN.h / 2, FEN.w / 2, FEN.h / 2, FEN.r)); return s; }, 0.2, 0.025);
  const trouFenetre = (z) => rectRond(new T.Path(), z - FEN.w / 2, FEN.y - FEN.h / 2, z + FEN.w / 2, FEN.y + FEN.h / 2, FEN.r);
  const trouDechire = (z, de) => { const p = new T.Path(), n = 15; for (let i = 0; i <= n; i++) { const a = -i / n * Math.PI * 2, r = i === n ? p.r0 : (i % 2 ? 0.88 : 0.58) * (0.85 + de() * 0.3); if (!i) p.r0 = r; const x = z + Math.cos(a) * r * 0.95, y = 1.15 + Math.sin(a) * r * 0.86; if (i) p.lineTo(x, y); else p.moveTo(x, y); } return p; };

  function valise(L, de, x, y, z, tourne) { const c = [COUL.corail, COUL.turquoise, COUL.orange, '#7a4fd0', '#2f7dd1', COUL.jaune, '#e86a9a', '#3b9e54'][Math.floor(de() * 8)], w = 0.42 + de() * 0.2, h = 0.26 + de() * 0.14, d = 0.2 + de() * 0.08; const m = new T.Matrix4().makeRotationY(tourne || 0).setPosition(x, y + h / 2, z); L.dans(m, () => { L.mettre(F.ronde(0.5, 0.34, 0.22, 0.05), c, { s: [w / 0.5, h / 0.34, d / 0.22] }); for (const k of [-0.3, 0, 0.3]) L.mettre(F.boite(0.02, 0.34, 0.235), '#00000055'.slice(0, 7), { p: [k * w, 0, 0], s: [1, h / 0.36, d / 0.23] }); L.mettre(F.tore(0.05, 0.012, Math.PI), COUL.sombre, { p: [0, h / 2, 0] }); }); return h; }

  function siegeCabine(L, x, z, c) {
    const d = Math.sign(x);
    L.mettre(F.ronde(0.56, 0.17, 0.56, 0.07), c, { p: [x, 0.45, z] }).mettre(F.ronde(0.54, 0.82, 0.16, 0.075), c, { p: [x, 0.92, z + 0.31], r: [-0.13, 0, 0] }).mettre(F.ronde(0.36, 0.2, 0.17, 0.07), COUL.blanc, { p: [x, 1.23, z + 0.335], r: [-0.13, 0, 0] });
    for (const k of [-1, 1]) L.mettre(F.ronde(0.08, 0.34, 0.52, 0.035), COUL.blanc, { p: [x + k * 0.32, 0.47, z + 0.02] }).mettre(F.ronde(0.1, 0.04, 0.42, 0.02), COUL.bois, { p: [x + k * 0.32, 0.66, z - 0.03] });
    L.mettre(F.boite(0.4, 0.3, 0.36), COUL.sombre, { p: [x, 0.2, z + 0.04] }).mettre(F.boite(0.06, 0.05, 0.62), '#2b2833', { p: [x - 0.18, 0.03, z] }).mettre(F.boite(0.06, 0.05, 0.62), '#2b2833', { p: [x + 0.18, 0.03, z] });
    L.mettre(F.ronde(0.34, 0.24, 0.03, 0.02), '#2b2833', { p: [x, 0.92, z + 0.405], r: [-0.13, 0, 0] }); return d;
  }

  function construire(leger) {
    const G = new T.Group(), P = new Lot(), Ma = new Lot(), Me = new Lot(), Lu = new Lot(), D = new Lot(), de = hasard(77), ext = new T.Group(); G.add(ext);
    // --- coque ---------------------------------------------------------------------------------
    const morceau = (z0, z1, cInt, cVoute, o) => { // murs pleins ou avec porte, voûte dedans et dehors
      for (const k of [-1, 1]) { D.mettre(mur(k * W, z0, z1, 0, HM, o && o.trou && o.trou(), o && o.porte), cInt); D.mettre(mur(k * WE, z0, z1, 0, HM, o && o.trou && o.trou(), o && o.porte), COUL.blanc); }
      D.mettre(voute(W, HV, z0, z1), cVoute); D.mettre(voute(WE, HVE, z0, z1), COUL.blanc);
    };
    morceau(-8.2, -5.4, '#e8dcc6', COUL.creme); morceau(-5.4, -3.25, '#e8dcc6', COUL.creme, { porte: [Plan.PORTE_Z - 0.5, Plan.PORTE_Z + 0.5, 2.02] });
    D.mettre(voute(W, HV, -3.25, 6.95), COUL.creme); D.mettre(voute(WE, HVE, -3.25, 6.95), COUL.blanc);
    morceau(6.95, 13.9, '#d9b9a6', '#e6cdbb');
    D.mettre(surface((u, v) => [WE * Math.cos(Math.PI * u), -1.45 * Math.sin(Math.PI * u), -8.2 + 22.1 * v], 18, 1), COUL.corail);
    for (const k of [-1, 1]) for (const [z0, z1] of [[-8.2, -4.87], [-3.83, 13.9]]) D.mettre(mur(k * (WE + 0.006), z0, z1, 0, 0.42, null), COUL.corail).mettre(mur(k * (WE + 0.006), z0, z1, 0.42, 0.55, null), COUL.orange);
    // baies de la cabine : entières, et déchirées
    const baies = [], de2 = hasard(5);
    for (let i = 0; i < Plan.RANGS * 2; i++) {
      const s = Plan.siege(i), k = Math.sign(s.x), z0 = s.z - 0.85, z1 = s.z + 0.85, fait = (trou) => { const L = new Lot(); L.mettre(mur(k * W, z0, z1, 0, HM, trou()), '#ece0ca').mettre(mur(k * WE, z0, z1, 0, HM, trou()), COUL.blanc); return L.mesh(MAT.double); };
      const g1 = hasard(i + 3), bon = fait(() => trouFenetre(s.z)), mauvais = fait(() => trouDechire(s.z, hasard(i + 3))); mauvais.visible = false; g1();
      const cadre = new T.Group(); { const L = new Lot(); L.mettre(cadreFenetre(), '#c9bfb4', { p: [k * (W + 0.07), FEN.y, s.z], r: [0, Math.PI / 2, 0] }); cadre.add(L.mesh()); const v = new T.Mesh(new T.ShapeGeometry(rectRond(new T.Shape(), -FEN.w / 2, -FEN.h / 2, FEN.w / 2, FEN.h / 2, FEN.r)), MAT.verre); v.position.set(k * (W + 0.1), FEN.y, s.z); v.rotation.y = Math.PI / 2; cadre.add(v); }
      const pl = new Lot(); for (const a of [0.55, -0.6, 0.05]) { pl.mettre(F.ronde(1.75, 0.2, 0.05, 0.015), a > 0.1 ? '#b9824c' : '#a06a39', { p: [k * (W - 0.05), 1.15 + a * 0.12, s.z], r: [0, Math.PI / 2, a] }); for (const b of [-0.75, 0.75]) pl.mettre(F.cyl(0.025, 0.025, 0.09, 8), COUL.acier, { p: [k * (W - 0.05), 1.15 + a * 0.12 + Math.sin(a) * b * k, s.z + Math.cos(a) * b], r: [0, 0, Math.PI / 2] }); }
      const rustine = pl.mesh(MAT.mat); rustine.visible = false; const metal = new Lot(); for (let j = 0; j < 9; j++) { const a = de2() * 6.28; metal.mettre(F.cone(0.07, 0.34, 3), j % 2 ? '#6d6a70' : '#3b3940', { p: [k * (W + 0.06), 1.15 + Math.sin(a) * 0.7, s.z + Math.cos(a) * 0.76], r: [0.6 * k, 0, a] }); } const eclats = metal.mesh(MAT.metal); eclats.visible = false;
      G.add(bon, mauvais, cadre, rustine, eclats); baies.push({ bon, mauvais, cadre, rustine, eclats, etat: 0 });
    }
    for (let i = 0; i <= 6; i++) Ma.mettre(arche(0.11, 0.16), '#b7a895', { p: [0, 0, -3.25 + i * 1.7] });
    for (const z of [8.7, 10.4, 12.1]) Ma.mettre(arche(0.11, 0.16), '#8d7a75', { p: [0, 0, z] });
    Ma.mettre(cloison(-0.45, 0.45, 2.06), '#e3d6bf', { p: [0, 0, -8.2] }).mettre(cloison(-0.62, 1.16, 2.16), '#e3d6bf', { p: [0, 0, -5.42] }).mettre(cloison(-1.35, 1.35, 2.3), '#c9a995', { p: [0, 0, 7.4] }).mettre(cloison(-1.6, 1.6, 2.32), '#8d7a75', { p: [0, 0, 13.88] });
    // sol
    const moquette = image(256, 256, (x) => { x.fillStyle = '#134252'; x.fillRect(0, 0, 256, 256); for (const [a, b] of [[64, 64], [192, 192]]) for (const [r, c] of [[58, '#0f3646'], [44, '#ef5236'], [32, '#134252'], [22, '#ff9d3d'], [11, '#0f3646']]) { x.fillStyle = c; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); } for (const [a, b] of [[192, 64], [64, 192]]) { x.fillStyle = '#17a79f'; x.beginPath(); x.arc(a, b, 16, 0, 7); x.fill(); x.fillStyle = '#134252'; x.beginPath(); x.arc(a, b, 8, 0, 7); x.fill(); } for (let i = 0; i < 2600; i++) { x.fillStyle = i % 2 ? '#ffffff0b' : '#00000014'; x.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); } }, { repete: [4, 13] });
    const sol = (w, l, x, z, mat) => { const m = new T.Mesh(new T.PlaneGeometry(w, l), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, 0, z); m.receiveShadow = true; G.add(m); return m; };
    sol(4.9, 15.6, 0, -0.4, new T.MeshStandardMaterial({ map: moquette, roughness: 0.95 }));
    const tole = image(256, 256, (x) => { x.fillStyle = '#7d7f8a'; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#9a9ca8'; x.lineWidth = 5; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.beginPath(); const a = i * 32 + 16, b = j * 32 + 16, s = (i + j) % 2 ? 1 : -1; x.moveTo(a - 7, b - 7 * s); x.lineTo(a + 7, b + 7 * s); x.stroke(); } x.fillStyle = '#ffc83a'; x.fillRect(0, 0, 256, 0); }, { repete: [5, 7] });
    sol(4.9, 6.5, 0, 10.65, new T.MeshStandardMaterial({ map: tole, roughness: 0.6, metalness: 0.25 }));
    for (const k of [-1, 1]) { Ma.mettre(F.boite(0.05, 0.02, 10.4), '#e7d8b8', { p: [k * 1.22, 0.008, 1.85] }); Lu.mettre(F.boite(0.03, 0.05, 10.2), '#ffe3a8', { p: [k * 2.42, 0.1, 1.85] }); Ma.mettre(F.boite(0.06, 0.18, 10.4), '#b7a895', { p: [k * 2.42, 0.09, 1.85] }); }
    // porte-bagages et lampes
    for (const k of [-1, 1]) {
      P.mettre(F.ronde(0.86, 0.07, 10.2, 0.03), '#d8ccb6', { p: [k * 2.02, 2.0, 1.85] }).mettre(F.ronde(0.05, 0.16, 10.2, 0.02), COUL.turquoise, { p: [k * 1.6, 2.06, 1.85] });
      for (let i = 0; i < 6; i++) { Lu.mettre(F.boite(0.34, 0.012, 0.5), '#fff3d6', { p: [k * 1.9, 1.958, -2.4 + i * 1.7] }); P.mettre(F.cyl(0.035, 0.035, 0.02, 10), '#2b2833', { p: [k * 1.72, 1.955, -1.95 + i * 1.7] }); }
      for (let z = -3; z < 6.7; z += 0.56 + de() * 0.3) if (de() < 0.86) valise(P, de, k * (1.98 + de() * 0.1), 2.035, z, de() * 0.5 + (de() < 0.4 ? 1.57 : 0));
    }
    for (const z of [-6.8, -4.35, -1.55, 1.85, 5.25, 9.55, 12.6]) { P.mettre(F.cyl(0.2, 0.24, 0.05, 24), '#c9bfb4', { p: [0, 2.86, z] }); Lu.mettre(F.cyl(0.16, 0.16, 0.05, 24), z > 8 ? '#ffd9bd' : '#fff3d6', { p: [0, 2.84, z] }); }
    // sièges
    for (let i = 0; i < Plan.RANGS * 2; i++) { const s = Plan.siege(i); siegeCabine(P, s.x, s.z, (Math.floor(i / 2) + i) % 2 ? COUL.corail : COUL.turquoise); }

    // --- entrée : portes, outils ----------------------------------------------------------------------
    const portes = [-1, 1].map((k) => {
      const g = new T.Group(), L = new Lot(); L.mettre(F.extrude('porte', () => { const s = rectRond(new T.Shape(), -0.5, 0.01, 0.5, 2.01, 0.2); const h = new T.Path(); h.absellipse(0, 1.35, 0.2, 0.2, 0, Math.PI * 2, true); s.holes.push(h); return s; }, 0.12, 0.02), '#ddd2bf');
      L.mettre(F.tore(0.22, 0.035), COUL.gris, { p: [0, 1.35, 0.07] }).mettre(F.tore(0.22, 0.035), COUL.gris, { p: [0, 1.35, -0.07] }).mettre(F.ronde(0.3, 0.07, 0.06, 0.02), COUL.corail, { p: [0.18, 0.95, -0.12 * 1] }).mettre(F.ronde(0.3, 0.07, 0.06, 0.02), COUL.corail, { p: [0.18, 0.95, 0.12] });
      const m = L.mesh(); g.add(m); m.position.z = 0; g.position.set(k * (W + 0.09), 0, Plan.PORTE_Z); g.rotation.y = k * Math.PI / 2 + (k < 0 ? 0 : 0); G.add(g);
      const p = panneau(texte('SORTIE', { fond: '#d92f22', coul: '#fff', police: '900 58px Rubik', l: 256, h: 84, rayon: 14 }), 0.5, 0.165); p.position.set(k * (W - 0.3), 2.24, Plan.PORTE_Z); p.rotation.set(0.5, -k * Math.PI / 2, 0, 'YXZ'); G.add(p); return { g, k, o: 0 };
    });
    for (const o of Plan.OUTILS) P.mettre(F.ronde(0.1, 0.5, 0.42, 0.03), COUL.nuit2, o.id === 'defib' ? { p: [o.x, o.y, -5.4], r: [0, Math.PI / 2, 0] } : { p: [Math.sign(o.x) * (W - 0.02), o.y, o.z] });

    // --- office et toilettes -----------------------------------------------------------------------------
    P.mettre(F.ronde(1.08, 0.94, 2.5, 0.03), COUL.turquoise, { p: [1.92, 0.47, -6.75] }).mettre(F.ronde(1.16, 0.05, 2.56, 0.02), COUL.creme, { p: [1.9, 0.95, -6.75] }).mettre(F.ronde(0.5, 0.05, 2.5, 0.02), COUL.creme, { p: [1.62, 1.49, -6.75] });
    for (let i = 0; i < 5; i++) P.mettre(F.boite(0.45, 0.52, 0.03), '#d3c4aa', { p: [1.62, 1.23, -7.98 + i * 0.62] }).mettre(F.boite(0.45, 0.5, 0.03), '#d3c4aa', { p: [1.62, 1.76, -7.98 + i * 0.62] });
    for (let i = 0; i < 4; i++) P.mettre(F.ronde(0.03, 0.62, 0.54, 0.02), i % 2 ? '#128f88' : '#1cb8af', { p: [1.37, 0.45, -7.67 + i * 0.62] }).mettre(F.ronde(0.03, 0.03, 0.2, 0.01), COUL.acier, { p: [1.34, 0.68, -7.67 + i * 0.62] });
    Ma.mettre(F.boite(0.02, 1.1, 2.5), '#c7b795', { p: [1.86, 1.5, -6.75] });
    const men = panneau(texte('CANTINE', { l: 512, h: 96, police: '400 74px Shrikhand', coul: '#fff3d6', fond: '#ef5236', rayon: 20 }), 1.1, 0.2, { eclaire: true }); men.position.set(1.34, 2.14, -6.75); men.rotation.y = -Math.PI / 2; G.add(men);
    P.mettre(F.boite(0.08, HM + 0.9, 2.7), '#e3d6bf', { p: [-0.72, 1.42, -6.8] }).mettre(F.boite(1.7, 2.8, 0.06), '#e3d6bf', { p: [-1.6, 1.4, -5.5] });
    P.mettre(F.ronde(0.05, 1.96, 0.86, 0.02), COUL.blanc, { p: [-0.67, 1.0, -6.6] }).mettre(F.ronde(0.03, 0.2, 0.5, 0.01), COUL.gris, { p: [-0.64, 0.35, -6.6] }); Me.mettre(F.cyl(0.03, 0.03, 0.12, 10), '#d8d8de', { p: [-0.62, 1.02, -6.27], r: [0, 0, 1.57] }).mettre(F.boule(0.045, 10), '#d8d8de', { p: [-0.57, 1.02, -6.27] });
    const wc = panneau(texte('WC', { l: 128, h: 96, police: '900 66px Rubik', coul: '#3a3440' }), 0.34, 0.25, { transparent: true }); wc.position.set(-0.635, 1.62, -6.6); wc.rotation.y = Math.PI / 2; G.add(wc);

    // --- cockpit ----------------------------------------------------------------------------------------------
    const BAS = [[-2.45, -8.2], [-2.35, -10.2], [-1.5, -12.0], [0, -12.55], [1.5, -12.0], [2.35, -10.2], [2.45, -8.2]], HAUT = [[-2.25, -8.2, 2.3], [-2.05, -10.1, 2.26], [-1.2, -11.45, 2.14], [0, -11.8, 2.1], [1.2, -11.45, 2.14], [2.05, -10.1, 2.26], [2.25, -8.2, 2.3]], FAITE = [[0, -8.2, 2.95], [0, -8.9, 2.85], [0, -10.2, 2.62], [0, -11, 2.4], [0, -10.2, 2.62], [0, -8.9, 2.85], [0, -8.2, 2.95]];
    const quad = (a, b, c, d) => { const g = new T.BufferGeometry(), v = [a, b, c, a, c, d].flat(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Array(12).fill(0), 2)); g.computeVertexNormals(); return g; };
    const b3 = BAS.map(([x, z]) => [x, 0.95, z]), h3 = HAUT.map(([x, z, y]) => [x, y, z]), f3 = FAITE.map(([x, z, y]) => [x, y, z]), s3 = BAS.map(([x, z]) => [x * 0.97, 0, z]);
    for (let i = 0; i < 6; i++) {
      D.mettre(quad(s3[i], s3[i + 1], b3[i + 1], b3[i]), '#dccfb8').mettre(quad(h3[i], h3[i + 1], f3[i + 1], f3[i]), '#efe4cd');
      const v = new T.Mesh(quad(b3[i], b3[i + 1], h3[i + 1], h3[i]), MAT.verre); G.add(v);
      P.mettre(F.tube([b3[i], b3[i + 1]], 0.06, 2), '#cabfae').mettre(F.tube([h3[i], h3[i + 1]], 0.06, 2), '#cabfae');
    }
    for (let i = 0; i < 7; i++) P.mettre(F.tube([b3[i], h3[i]], i === 0 || i === 6 ? 0.1 : 0.055, 2), '#cabfae');
    const vitre = quad(b3[2], b3[3], h3[3], h3[2]); void vitre;
    sol(4.8, 4.4, 0, -10.35, new T.MeshStandardMaterial({ map: (() => { const t = moquette.clone(); t.repeat.set(4, 3.6); t.needsUpdate = true; return t; })(), roughness: 0.95 }));
    // nez vu du dehors
    D.mettre(surface((u, v) => { const z = -8.2 - 3.6 * v, w = 2.6 - 0.75 * v * v, a = Math.PI * u; return [w * Math.cos(a), 0.95 - (2.4 - 0.4 * v * v) * Math.pow(Math.sin(a), 0.7), z]; }, 20, 8), COUL.blanc);
    D.mettre(surface((u, v) => { const k = Math.cos(v * Math.PI / 2), z = -11.8 - 3.1 * Math.sin(v * Math.PI / 2), a = Math.PI * 2 * u; return [1.85 * k * Math.cos(a), -0.12 + 1.02 * k * Math.sin(a) * (Math.sin(a) < 0 ? 0.95 : 1), z]; }, 24, 10), COUL.corail);
    // sièges de pilotage
    const sieges = new Lot(); for (const s of [C.pilote, C.copilote]) { const x = s.x, z = s.z; sieges.mettre(F.ronde(0.58, 0.16, 0.56, 0.06), '#26346b', { p: [x, 0.5, z] }).mettre(F.ronde(0.56, 0.95, 0.15, 0.07), '#26346b', { p: [x, 1.0, z + 0.34], r: [-0.1, 0, 0] }).mettre(F.ronde(0.4, 0.22, 0.17, 0.07), COUL.corail, { p: [x, 1.4, z + 0.38], r: [-0.1, 0, 0] }).mettre(F.boite(0.34, 0.42, 0.34), COUL.sombre, { p: [x, 0.21, z + 0.05] }); for (const k of [-1, 1]) sieges.mettre(F.ronde(0.08, 0.05, 0.4, 0.02), COUL.sombre, { p: [x + k * 0.33, 0.74, z + 0.06] }).mettre(F.boite(0.05, 0.24, 0.06), COUL.sombre, { p: [x + k * 0.33, 0.62, z + 0.2] }); } G.add(sieges.mesh());
    // tableau de bord
    const PEN = -0.42; P.mettre(F.extrude('dash', () => { const s = new T.Shape(); [[12.25, 0.45], [12.25, 1.04], [11.66, 1.13], [11.57, 1.115], [11.39, 0.7], [11.2, 0.64], [11.2, 0.45]].forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y))); s.closePath(); return s; }, 3.1, 0.02), COUL.nuit2, { p: [0, 0, 0], r: [0, Math.PI / 2, 0] });
    for (const k of [-1, 1]) P.mettre(F.ronde(0.7, 0.5, 0.8, 0.06), COUL.nuit2, { p: [k * 1.85, 0.6, -11.25], r: [0, k * 0.75, 0] }).mettre(F.ronde(0.3, 0.02, 0.4, 0.01), '#0c1024', { p: [k * 1.78, 0.855, -11.2], r: [0, k * 0.75, 0] });
    Ma.mettre(F.ronde(3.3, 0.05, 0.3, 0.02), '#0c1024', { p: [0, 1.135, -11.78], r: [-0.12, 0, 0] });
    const danger = image(256, 32, (x) => { x.fillStyle = '#141414'; x.fillRect(0, 0, 256, 32); x.fillStyle = '#e6c81f'; for (let i = -1; i < 9; i++) { x.beginPath(); x.moveTo(i * 32, 32); x.lineTo(i * 32 + 16, 32); x.lineTo(i * 32 + 32, 0); x.lineTo(i * 32 + 16, 0); x.fill(); } }, { repete: [3, 1] }); { const m = panneau(danger, 3.1, 0.06, { eclaire: true }); m.position.set(0, 0.67, -11.27); m.rotation.x = -1.25; G.add(m); }
    const ecrans = {}; const ecran = (nom, l, h, w, haut, xs, y, z, rx) => { const c = document.createElement('canvas'); c.width = l; c.height = h; const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; ecrans[nom] = { c, x: c.getContext('2d'), t, l, h }; for (const x of xs) { const m = panneau(t, w, haut); m.position.set(x, y, z); m.rotation.x = rx; G.add(m); P.mettre(F.ronde(w + 0.05, haut + 0.05, 0.05, 0.02), '#0b0e1d', { p: [x, y - 0.012, z - 0.03], r: [rx, 0, 0] }); } };
    ecran('pfd', 256, 256, 0.4, 0.4, [-1.12, 1.12], 0.915, -11.452, PEN); ecran('radar', 256, 256, 0.4, 0.4, [-0.64, 0.64], 0.915, -11.452, PEN); ecran('mot', 256, 192, 0.42, 0.33, [0], 0.94, -11.46, PEN); ecran('etat', 384, 224, 0.74, 0.43, [0], 1.93, -11.5, 0.28);
    ecran('infos', 288, 216, 0.4, 0.3, [], 0, 0, 0); for (const k of [-1, 1]) { const m = panneau(ecrans.infos.t, 0.4, 0.3), g = new T.Group(), L = new Lot(); L.mettre(F.ronde(0.45, 0.35, 0.06, 0.025), COUL.nuit2, { p: [0, 0, -0.035] }).mettre(F.boite(0.08, 0.3, 0.05), COUL.nuit2, { p: [0, -0.25, -0.05] }); g.add(L.mesh(), m); g.position.set(k * 1.56, 1.09, -11.42); g.rotation.set(-0.22, -k * 0.55, 0, 'YXZ'); G.add(g); } // essence, heure, météo
    for (const k of [-1, 1]) for (let i = 0; i < 5; i++) Lu.mettre(F.boule(0.014, 8), ['#ff4433', '#38ff66', '#ffc83a', '#38ff66', '#3aa0ff'][i], { p: [k * (0.33 + i * 0.035) + 0.0, 1.095, -11.545] });
    // pupitre des gaz
    P.mettre(F.ronde(0.52, 0.86, 1.05, 0.05), COUL.nuit2, { p: [0, 0.42, -10.68] }).mettre(F.ronde(0.12, 0.02, 0.46, 0.008), '#070913', { p: [-0.07, 0.858, -10.78] }).mettre(F.ronde(0.12, 0.02, 0.46, 0.008), '#070913', { p: [0.07, 0.858, -10.78] });
    for (let i = 0; i < 6; i++) P.mettre(F.ronde(0.022, 0.02, 0.03, 0.008), '#8d95d8', { p: [0.2 + ((i % 2) - 0.5) * 0.036, 0.858, -11.03 + Math.floor(i / 2) * 0.05] });
    ecran('gaz', 320, 128, 0.42, 0.168, [0], 0.858, -10.3, -Math.PI / 2 + 0.05);
    const manetteMat = new T.MeshStandardMaterial({ color: '#35e04a', emissive: '#35e04a', emissiveIntensity: 0.45, roughness: 0.4 }), manette = new T.Group(); { const L = new Lot(); for (const k of [-0.07, 0.07]) L.mettre(F.ronde(0.035, 0.2, 0.05, 0.012), COUL.gris, { p: [k, 0.08, 0] }); manette.add(L.mesh(MAT.metal)); for (const k of [-0.07, 0.07]) { const m = new T.Mesh(F.gelule(0.038, 0.075), manetteMat); m.rotation.z = Math.PI / 2; m.position.set(k, 0.19, 0); manette.add(m); } } manette.position.set(0, 0.86, -10.78); G.add(manette);
    // manches
    const robot = (c) => image(128, 128, (x) => { x.fillStyle = c; x.beginPath(); x.arc(64, 64, 63, 0, 7); x.fill(); x.fillStyle = '#0d1430'; x.beginPath(); x.arc(64, 64, 47, 0, 7); x.fill(); x.fillStyle = '#dff1ff'; x.beginPath(); x.roundRect(36, 46, 56, 42, 12); x.fill(); x.fillRect(61, 34, 6, 14); x.beginPath(); x.arc(64, 32, 6, 0, 7); x.fill(); x.fillRect(29, 58, 6, 16); x.fillRect(93, 58, 6, 16); x.fillStyle = '#0d1430'; for (const k of [52, 76]) { x.beginPath(); x.arc(k, 62, 6, 0, 7); x.fill(); } x.fillRect(50, 75, 28, 5); });
    const icones = [robot('#7c8092'), robot('#1dff2f'), robot('#ff2a1a')], manches = [C.pilote, C.copilote].map((s) => {
      const g = new T.Group(), r = new T.Group(), L = new Lot(); const c = '#aeb0c4'; L.mettre(F.ronde(0.13, 0.3, 0.06, 0.03), c, { p: [0, -0.06, 0] }).mettre(F.ronde(0.36, 0.085, 0.055, 0.03), c, { p: [0, 0.03, 0] }); for (const k of [-1, 1]) L.mettre(F.ronde(0.075, 0.2, 0.06, 0.03), c, { p: [k * 0.18, 0.1, 0] }).mettre(F.ronde(0.055, 0.12, 0.065, 0.02), '#24262f', { p: [k * 0.18, 0.09, 0.006] });
      r.add(L.mesh()); const b = new T.Mesh(F.disque(0.062, 28), new T.MeshBasicMaterial({ map: icones[0], toneMapped: false })); b.position.set(0, 0.03, 0.032); r.add(b); const led = new T.Mesh(F.boule(0.012, 10), new T.MeshBasicMaterial({ color: '#ff1f1f', toneMapped: false })); led.position.set(-0.18, 0.175, 0.035); r.add(led);
      const t = new Lot(); t.mettre(F.cyl(0.03, 0.04, 0.42, 14), COUL.sombre, { p: [0, -0.05, -0.2], r: [Math.PI / 2 - 0.25, 0, 0] }); g.add(t.mesh(MAT.metal)); g.add(r); g.position.set(s.x, 0.765, -11.0); g.rotation.x = -0.42; G.add(g); return { g, r, b, led };
    });
    // leviers et boutons
    const levier = (p, c, forme) => { const g = new T.Group(), L = new Lot(); L.mettre(F.cyl(0.01, 0.01, 0.13, 8), COUL.acier, { p: [0, 0.065, 0] }); if (forme === 'roue') L.mettre(F.tore(0.026, 0.014), '#1b1c22', { p: [0, 0.14, 0] }).mettre(F.cyl(0.014, 0.014, 0.03, 10), '#fff', { p: [0, 0.14, 0], r: [1.57, 0, 0] }); else L.mettre(F.ronde(0.06, 0.03, 0.03, 0.01), c, { p: [0, 0.14, 0] }); g.add(L.mesh()); g.position.set(p.x, p.y, p.z); G.add(g); return g; };
    const train = levier({ x: 0.36, y: 1.0, z: -11.5 }, '', 'roue'), volets = levier({ x: -0.36, y: 1.0, z: -11.5 }, COUL.jaune);
    const etiq = (t, x, y, z, rx, w, coul, fond) => { const m = panneau(texte(t, { l: 256, h: 64, police: '700 44px Rubik', coul: coul || '#cfd6ff', fond }), w || 0.14, (w || 0.14) / 4, { transparent: true }); m.position.set(x, y, z); m.rotation.x = rx; G.add(m); return m; };
    etiq('TRAIN', 0.36, 0.95, -11.42, PEN, 0.13); etiq('VOLETS', -0.36, 0.95, -11.42, PEN, 0.13);
    const bouton = (p, c, r) => { const m = new T.Mesh(F.cyl(r, r * 1.05, 0.03, 20), new T.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.4, roughness: 0.4 })); m.position.set(p.x, p.y, p.z); G.add(m); return m; };
    P.mettre(F.ronde(1.3, 0.07, 0.36, 0.03), COUL.nuit2, { p: [0.05, 2.13, -10.78], r: [0.12, 0, 0] });
    // masques de l'équipage, accrochés dans le cockpit
    const masqueGeo = (() => { const L = new Lot(); L.mettre(F.tour([[0.001, -0.07], [0.045, -0.065], [0.06, -0.03], [0.075, 0.04], [0.07, 0.045]], 18), '#ffcf2e', { r: [Math.PI / 2, 0, 0] }).mettre(F.cyl(0.02, 0.02, 0.05, 10), '#d9d9df', { p: [0, 0, -0.08], r: [Math.PI / 2, 0, 0] }); return L.geometrie(); })();
    for (const c of [C.casier, C.casier2]) { const k = Math.sign(c.x); P.mettre(F.ronde(0.12, 0.42, 0.62, 0.04), COUL.corail, { p: [k * 2.22, c.y + 0.02, c.z] }); for (const d of [-0.16, 0.16]) { const m = new T.Mesh(masqueGeo, MAT.double); m.position.set(k * 2.1, c.y, c.z + d); m.rotation.y = k * Math.PI / 2; G.add(m); Ma.mettre(F.tube([[k * 2.12, c.y - 0.05, c.z + d], [k * 2.08, c.y - 0.22, c.z + d + 0.05], [k * 2.16, c.y - 0.12, c.z + d + 0.1]], 0.012), '#e8e8ee'); } const e = panneau(texte('O₂', { l: 128, h: 96, police: '900 70px Rubik', coul: '#fff', fond: '#2f7dd1' }), 0.2, 0.15); e.position.set(k * 2.15, c.y + 0.32, c.z); e.rotation.y = -k * Math.PI / 2; G.add(e); }

    // --- soute ----------------------------------------------------------------------------------------------------
    for (const k of [-1, 1]) for (const y of [0.55, 1.15]) { const z0 = k < 0 ? 9.0 : 10.7, z1 = k < 0 ? 10.7 : 12.5; Ma.mettre(F.boite(0.7, 0.05, z1 - z0), '#6e4a38', { p: [k * 2.05, y, (z0 + z1) / 2] }); for (const z of [z0 + 0.05, z1 - 0.05]) Ma.mettre(F.cyl(0.03, 0.03, 1.9, 8), COUL.sombre, { p: [k * 1.72, 0.95, z] }); for (let z = z0 + 0.3; z < z1 - 0.2; z += 0.5) valise(P, de, k * 2.05, y + 0.025, z, 1.57 * (de() < 0.5 ? 1 : 0)); }
    for (let i = 0; i < 5; i++) Ma.mettre(F.ronde(0.5, 0.5, 0.5, 0.02), i % 2 ? '#a26a3b' : '#8d5a30', { p: [-1.98 + (i % 2) * 0.05, 0.25 + (i > 2 ? 0.5 : 0), 13.05 + (i % 3) * 0.35 - 0.2], r: [0, de() * 0.4, 0] });
    // piano
    { const m = new T.Matrix4().makeRotationY(-Math.PI / 2).setPosition(1.35, 0, 9.75); P.dans(m, () => { P.mettre(F.extrude('piano', () => { const s = new T.Shape(); s.moveTo(-0.7, 0.55); s.lineTo(0.7, 0.55); s.lineTo(0.7, -0.05); s.bezierCurveTo(0.7, -0.6, 0.15, -0.3, 0.0, -0.75); s.bezierCurveTo(-0.1, -1.0, -0.7, -1.0, -0.7, -0.7); s.closePath(); return s; }, 0.24, 0.02), '#15141b', { p: [0, 0.78, 0], r: [-Math.PI / 2, 0, Math.PI] }).mettre(F.boite(1.3, 0.04, 0.2), '#fbf7ee', { p: [0, 0.86, 0.62] }); for (let i = 0; i < 13; i++) if (i % 7 !== 2 && i % 7 !== 6) P.mettre(F.boite(0.05, 0.04, 0.11), '#111', { p: [-0.55 + i * 0.092, 0.885, 0.58] }); for (const [a, b] of [[-0.6, -0.4], [0.6, -0.4], [-0.45, 0.6]]) P.mettre(F.cyl(0.05, 0.035, 0.68, 10), '#15141b', { p: [a, 0.34, -b] }); }); }
    { const p = panneau(image(320, 224, (x, l, h) => { // la partition « Ma musique »
      x.fillStyle = '#fffdf4'; x.fillRect(0, 0, l, h); x.strokeStyle = '#8b8577'; x.lineWidth = 2; for (const y0 of [98, 164]) for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(18, y0 + i * 9); x.lineTo(l - 18, y0 + i * 9); x.stroke(); }
      x.fillStyle = '#ef5236'; x.font = '900 42px Rubik'; x.textAlign = 'center'; x.fillText('MA MUSIQUE', l / 2, 60, l - 24); x.fillStyle = x.strokeStyle = '#17262f'; x.lineWidth = 4; for (let i = 0; i < 14; i++) { const a = 36 + (i % 7) * 41, b = (i < 7 ? 102 : 168) + ((i * 5) % 7) * 4.5; x.beginPath(); x.ellipse(a, b, 8, 6, -0.4, 0, 7); x.fill(); x.beginPath(); x.moveTo(a + 7, b); x.lineTo(a + 7, b - 30); x.stroke(); } }), 0.46, 0.32, { eclaire: true }); p.position.set(Plan.PARTITION.x, Plan.PARTITION.y, Plan.PARTITION.z); p.rotation.set(0, -Math.PI / 2, 0); p.rotateX(-0.22); G.add(p); P.mettre(F.boite(0.05, 0.03, 0.56), '#15141b', { p: [Plan.PARTITION.x + 0.02, Plan.PARTITION.y - 0.165, Plan.PARTITION.z] }); }
    // cage du crocodile
    for (let i = 0; i <= 6; i++) for (const x of [-1.62, -0.7]) Me.mettre(F.cyl(0.018, 0.018, 0.9, 6), '#5a5963', { p: [x, 0.45, 10.95 + i * 0.25] }); for (let i = 0; i <= 4; i++) for (const z of [10.95, 12.45]) if (z < 11 ? i !== 9 : 1) Me.mettre(F.cyl(0.018, 0.018, 0.9, 6), '#5a5963', { p: [-1.62 + i * 0.23, 0.45, z] }); for (const y of [0.03, 0.9]) for (const x of [-1.62, -0.7]) Me.mettre(F.boite(0.05, 0.05, 1.55), '#5a5963', { p: [x, y, 11.7] }); for (const y of [0.03, 0.9]) for (const z of [10.95, 12.45]) Me.mettre(F.boite(0.95, 0.05, 0.05), '#5a5963', { p: [-1.16, y, z] });
    { const p = panneau(texte('NE PAS\nNOURRIR', { l: 256, h: 160, police: '900 54px Rubik', coul: '#1b1c22', fond: '#ffc83a', inter: 62 }), 0.44, 0.27, { eclaire: true }); p.position.set(-0.66, 0.6, 11.7); p.rotation.y = Math.PI / 2; G.add(p); }
    // disjoncteur, commande de rampe
    P.mettre(F.ronde(0.12, 0.56, 0.4, 0.03), '#4d525f', { p: [-2.3, 1.4, 8.6] }); Lu.mettre(F.boule(0.03, 10), '#38ff66', { p: [-2.22, 1.6, 8.7] }); const disj = levier({ x: -2.2, y: 1.3, z: 8.6 }, COUL.corail); disj.rotation.z = -1.2;
    { const e = panneau(texte('⚡ COURANT', { l: 256, h: 64, police: '900 40px Rubik', coul: '#1b1c22', fond: '#ffc83a' }), 0.36, 0.09); e.position.set(-2.22, 1.76, 8.6); e.rotation.y = Math.PI / 2; G.add(e); }
    P.mettre(F.ronde(0.12, 0.36, 0.3, 0.03), COUL.jaune, { p: [2.28, 1.3, 12.95] }); { const e = panneau(texte('RAMPE', { l: 256, h: 64, police: '900 46px Rubik', coul: '#fff', fond: '#ef5236' }), 0.36, 0.09); e.position.set(2.2, 1.56, 12.95); e.rotation.y = -Math.PI / 2; G.add(e); }
    const bRampe = bouton({ x: 2.2, y: 1.3, z: 12.95 }, '#38ff66', 0.06); bRampe.rotation.z = Math.PI / 2;
    // rampe
    const rampe = new T.Group(); { const L = new Lot(); L.mettre(F.ronde(3.14, 2.3, 0.12, 0.04), '#8a8d99', { p: [0, 1.15, 0] }); for (let i = 0; i < 6; i++) L.mettre(F.boite(2.9, 0.05, 0.04), '#62656f', { p: [0, 0.25 + i * 0.36, -0.07] }).mettre(F.boite(2.9, 0.05, 0.02), COUL.corail, { p: [0, 0.25 + i * 0.36, 0.07] }); rampe.add(L.mesh()); } rampe.position.set(0, 0, 13.92); G.add(rampe);
    // canon à valises
    const canon = new T.Group(), tube = new T.Group(); { const L = new Lot(); for (const a of [0, 2.1, 4.2]) L.mettre(F.cyl(0.03, 0.04, 0.95, 8), COUL.sombre, { p: [Math.sin(a) * 0.17, 0.42, Math.cos(a) * 0.17], r: [Math.cos(a) * 0.38, 0, -Math.sin(a) * 0.38] }); canon.add(L.mesh(MAT.metal)); const K = new Lot(); K.mettre(F.cyl(0.2, 0.16, 0.9, 24, true), COUL.turquoise, { p: [0, 0, 0.25], r: [Math.PI / 2, 0, 0] }).mettre(F.tore(0.2, 0.03), COUL.orange, { p: [0, 0, 0.7] }).mettre(F.demi(0.165), COUL.corail, { p: [0, 0, -0.2], r: [-Math.PI / 2, 0, 0] }).mettre(F.tore(0.18, 0.022), COUL.orange, { p: [0, 0, 0.05] }); for (const k of [-1, 1]) K.mettre(F.ronde(0.05, 0.05, 0.26, 0.02), COUL.bois, { p: [k * 0.14, -0.04, -0.36] }); tube.add(K.mesh(MAT.double)); } tube.position.y = 0.98; canon.add(tube); canon.position.set(0, 0, 13.0); G.add(canon);

    // --- ailes, moteurs, queue -----------------------------------------------------------------------------------------
    const A = new Lot(), moteurs = [], glaces = [];
    for (const k of [-1, 1]) {
      A.mettre(F.extrude('aile' + k, () => { const s = new T.Shape(); s.moveTo(2.3 * k, 5.75); s.lineTo(10.4 * k, 4.4); s.quadraticCurveTo(11.2 * k, 4.1, 11 * k, 3.3); s.lineTo(10.6 * k, 2.65); s.lineTo(2.3 * k, 1.65); s.closePath(); return s; }, 0.13, 0.06), '#d8d3c6', { r: [-Math.PI / 2, 0, 0], p: [0, -0.13, 0] });
      A.mettre(F.extrude('bout' + k, () => { const s = new T.Shape(); s.moveTo(9.5 * k, 4.6); s.lineTo(10.42 * k, 4.44); s.quadraticCurveTo(11.24 * k, 4.12, 11.04 * k, 3.28); s.lineTo(10.64 * k, 2.6); s.lineTo(9.5 * k, 2.42); s.closePath(); return s; }, 0.14, 0.065), COUL.corail, { r: [-Math.PI / 2, 0, 0], p: [0, -0.128, 0] });
      for (let i = 0; i < 5; i++) A.mettre(F.boite(0.02, 0.01, 3.2 - i * 0.3), '#b5ae9f', { p: [k * (3.4 + i * 1.35), 0.004, -3.75 + i * 0.03] });
      const x = k * Plan.MOTEUR.x; A.mettre(F.cyl(0.62, 0.5, 2.4, 28), COUL.turquoise, { p: [x, 0.05, -5.0], r: [Math.PI / 2, 0, 0] }).mettre(F.tore(0.6, 0.12, 0, 32), COUL.orange, { p: [x, 0.05, -6.2] }).mettre(F.cone(0.5, 1.3, 24), COUL.turquoise, { p: [x, 0.05, -3.2], r: [Math.PI / 2, 0, 0] }).mettre(F.disque(0.56), '#23242c', { p: [x, 0.05, -6.22], r: [0, Math.PI, 0] });
      const h = new T.Group(), L = new Lot(); L.mettre(F.demi(0.17), COUL.corail, { r: [-Math.PI / 2, 0, 0], s: [1, 1.7, 1] }); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; L.mettre(F.ronde(0.2, 1.25, 0.05, 0.02), '#2a2b33', { p: [-Math.sin(a) * 0.72, Math.cos(a) * 0.72, 0], r: [0, 0.35, a] }).mettre(F.ronde(0.21, 0.18, 0.055, 0.02), COUL.jaune, { p: [-Math.sin(a) * 1.28, Math.cos(a) * 1.28, 0], r: [0, 0.35, a] }); } const pales = L.mesh(); h.add(pales);
      const flou = new T.Mesh(F.disque(1.4, 40), new T.MeshBasicMaterial({ map: image(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 10, 64, 64, 64); g.addColorStop(0, '#ffffff00'); g.addColorStop(0.5, '#e8e8f044'); g.addColorStop(0.86, '#ffd36a66'); g.addColorStop(0.95, '#ffc83a88'); g.addColorStop(1, '#ffffff00'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }), transparent: true, depthWrite: false, side: T.DoubleSide })); h.add(flou); h.position.set(x, 0.05, -6.45); ext.add(h); moteurs.push({ h, pales, flou, x, v: 0 });
      const gl = new Lot(), dg = hasard(k + 40); for (let i = 0; i < 34; i++) { const gx = 3 + dg() * 7, gz = -5.3 + dg() * 3.4 + (gx - 3) * 0.12, t = 0.25 + dg() * 0.55; gl.mettre(new T.DodecahedronGeometry(1, 0), i % 3 ? '#bfeaff' : '#e9fbff', { p: [k * gx, 0.02, gz], s: [t, 0.1 + dg() * 0.24, t * 0.8], r: [0, dg() * 6, 0] }); } const glace = new T.Mesh(gl.geometrie(), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, transparent: true, opacity: 0.78, flatShading: true })); glace.visible = false; ext.add(glace); glaces.push(glace);
    }
    A.mettre(F.extrude('derive', () => { const s = new T.Shape(); s.moveTo(16.6, 2.9); s.lineTo(18.9, 6.6); s.quadraticCurveTo(19.2, 7, 19.7, 7); s.lineTo(20.9, 7); s.lineTo(21, 3); s.closePath(); return s; }, 0.16, 0.05), COUL.corail, { r: [0, -Math.PI / 2, 0] });
    A.mettre(F.extrude('derive2', () => { const s = new T.Shape(); s.moveTo(18.55, 6.0); s.lineTo(18.9, 6.6); s.quadraticCurveTo(19.2, 7, 19.7, 7); s.lineTo(20.92, 7); s.lineTo(20.94, 6); s.closePath(); return s; }, 0.17, 0.055), COUL.orange, { r: [0, -Math.PI / 2, 0] });
    for (const k of [-1, 1]) A.mettre(F.extrude('stab' + k, () => { const s = new T.Shape(); s.moveTo(0, -18.4); s.lineTo(4.2 * k, -19.7); s.lineTo(4.2 * k, -20.8); s.lineTo(0, -20.9); s.closePath(); return s; }, 0.12, 0.04), COUL.turquoise, { r: [-Math.PI / 2, 0, 0], p: [0, 3.05, 0] });
    D.mettre(surface((u, v) => { const z = 13.9 + 7.2 * v, w = 2.62 * (1 - v) + 0.2 * v, haut = 3.07 + 0.2 * v, bas = 2.2 + 0.85 * v, a = Math.PI * 2 * u, cy = (haut + bas) / 2, r = (haut - bas) / 2; return [w * Math.cos(a), cy + r * Math.sin(a), z]; }, 24, 6), COUL.blanc);
    const zin = panneau(texte('Z', { l: 256, h: 256, police: '400 230px Shrikhand', coul: '#fff3d6' }), 1.7, 1.7, { transparent: true, eclaire: true }); for (const k of [-1, 1]) { const m = zin.clone(); m.position.set(k * 0.14, 5.0, 19.6); m.rotation.y = k * Math.PI / 2; ext.add(m); }
    { const m = panneau(texte('Air Zinzin', { l: 1024, h: 200, police: '400 170px Shrikhand', coul: '#ef5236' }), 6, 1.17, { transparent: true, eclaire: true }); for (const k of [-1, 1]) { const n = m.clone(); n.position.set(k * (WE + 0.012), 1.25, 10.4); n.rotation.y = k * Math.PI / 2; ext.add(n); } }
    ext.add(A.mesh());

    // --- masques de la cabine, trappes au-dessus des sièges --------------------------------------------------------------
    const masques = []; for (let i = 0; i < Plan.RANGS * 2; i++) { const s = Plan.siege(i), g = new T.Group(), m = new T.Mesh(masqueGeo, MAT.double); m.rotation.y = 0; g.add(m); const L = new Lot(); L.mettre(F.cyl(0.006, 0.006, 0.62, 5), '#f4f4f8', { p: [0, 0.35, 0.0] }); g.add(L.mesh(MAT.mat, false)); g.position.set(s.x, 1.34, s.z - 0.42); g.visible = false; G.add(g); masques.push(g); }
    const cMasque = (() => { const g = new T.Mesh(masqueGeo, MAT.double); return g; })();

    G.add(P.mesh(), Ma.mesh(MAT.mat), Me.mesh(MAT.metal), Lu.mesh(MAT.lum, false), D.mesh(MAT.double));
    // lumières de bord
    const lampes = [[0, 2.5, -1.2, '#ffe2b0', 9, 9], [0, 2.5, 4.4, '#ffe2b0', 9, 9], [0, 2.3, 10.6, '#ffb48a', 8, 8], [0.4, 2.4, -6.4, '#fff0d2', 5, 6], [0, 1.9, -9.6, '#9fb6ff', 2.4, 6]].slice(0, leger ? 3 : 5).map(([x, y, z, c, i, d]) => { const l = new T.PointLight(c, i, d, 1.6); l.position.set(x, y, z); l.i0 = i; G.add(l); return l; });
    const A3 = { G, ext }; Object.assign(A3, window.Cockpit.equiper(A3));
    return { ...A3, baies, portes, ecrans, manette, manetteMat, manches, icones, train, volets, bRampe, disj, rampe, canon, tube, moteurs, glaces, masques, masqueGeo, cMasque, lampes };
  }
  window.Avion3D = { construire, COUL, valise };
})();
