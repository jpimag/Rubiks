// La scène : rendu, avion qui vit, passagers, équipage, crocodile, pirates, effets des événements.
(function () {
  'use strict';
  const T = window.THREE, { F, Lot, MAT, image, texte } = window.Atelier, { borner, RAD, PHASE, ETAT, MENU } = window.Regles, Plan = window.Plan, Pe = window.Personnages, E = window.Equipe, Son = window.Son;
  const PIE = Math.PI, C = Plan.COCKPIT, V3 = () => new T.Vector3();
  let rd, cam, loin, avion, monde = null, mondeDe = null, fx, leger = false, ratio = 1, ratioMax = 1, H = 700, moy = 16, tq = 0;
  const scene = new T.Scene(), av = { x: 0, z: 0, alt: 0, pit: 0, rol: 0, cap: 0, v: 0, vs: 0, turb: 0 }, choc = { f: 0, x: 0, y: 0 }, grav = V3(), haut = V3(), qi = new T.Quaternion(), qa = new T.Quaternion(), eu = new T.Euler(0, 0, 0, 'YXZ');
  const S = { cam: null, av, icones: [], get leger() { return leger; }, get avion() { return avion; }, get fx() { return fx; }, get moteur() { return rd; }, grav, tremble: 1 };

  // --- mise en route -------------------------------------------------------------------------------
  S.ouvrir = (toile, qualite) => {
    leger = qualite === 'legere' || (qualite !== 'belle' && (matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency || 8) < 4));
    rd = new T.WebGLRenderer({ canvas: toile, antialias: !leger || devicePixelRatio < 2, powerPreference: 'high-performance' });
    rd.outputColorSpace = T.SRGBColorSpace; rd.toneMapping = T.ACESFilmicToneMapping; rd.toneMappingExposure = 1.02; rd.shadowMap.enabled = true; rd.shadowMap.type = T.PCFSoftShadowMap; rd.shadowMap.autoUpdate = false; rd.autoClear = false;
    ratioMax = Math.min(devicePixelRatio || 1, leger ? 1.5 : 2); ratio = Math.min(ratioMax, leger ? 1.1 : 1.5);
    cam = S.cam = new T.PerspectiveCamera(72, 1, 0.04, 260); cam.rotation.order = 'YXZ'; loin = new T.PerspectiveCamera(72, 1, 1.1, 70000); loin.layers.set(1); scene.add(cam);
    { // reflets doux : un petit ciel suffit
      const e = new T.Scene(); e.add(new T.Mesh(new T.SphereGeometry(20, 24, 16), new T.ShaderMaterial({ side: T.BackSide, vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 v; void main(){ vec3 c = mix(vec3(.5,.42,.36), vec3(.62,.78,.95), smoothstep(-.3,.5,v.y)); c += vec3(2.2,2.,1.7)*smoothstep(.93,.97,dot(normalize(v),normalize(vec3(.5,.8,-.3)))); c += vec3(.7)*step(.9,fract(v.y*3.))*step(0.,v.y); gl_FragColor = vec4(c*.62,1.); }' })));
      const p = new T.PMREMGenerator(rd); scene.environment = p.fromScene(e, 0.03).texture; p.dispose();
    }
    avion = window.Avion3D.construire(leger); Pe.masqueGeo = avion.masqueGeo; scene.add(avion.G); fx = window.Effets.construire(scene, leger); completer(); S.icones = icones(); S.taille();
    pirate = window.Monde.pirate(); scene.add(pirate);
  };
  S.taille = () => {
    const l = innerWidth, h = innerHeight; rd.setPixelRatio(ratio); rd.setSize(l, h, false); H = h * ratio; const a = l / h; cam.aspect = loin.aspect = a;
    const base = a >= 1.25 ? 70 : borner(2 * Math.atan(Math.tan(33 * RAD) / a) / RAD, 70, 96); cam.fov = loin.fov = base; S.fov = base; cam.updateProjectionMatrix(); loin.updateProjectionMatrix();
  };
  S.qualite = (q) => { leger = q === 'legere' || (q === 'auto' && matchMedia('(pointer: coarse)').matches); ratioMax = Math.min(devicePixelRatio || 1, leger ? 1.5 : 2); ratio = Math.min(ratioMax, leger ? 1.1 : 1.5); S.taille(); };
  function adapter(ms) { moy += (Math.min(ms, 100) - moy) * 0.04; if (++tq < 90) return; tq = 0; const r0 = ratio; if (moy > 25) ratio = Math.max(0.62, ratio * 0.86); else if (moy < 13.5) ratio = Math.min(ratioMax, ratio * 1.08); if (Math.abs(r0 - ratio) > 0.02) S.taille(); }

  // Petites images des plats et des outils, prises sur les vrais modèles.
  function icones() {
    const n = 112, rt = new T.WebGLRenderTarget(n * 2, n * 2, { colorSpace: T.SRGBColorSpace, samples: 4 }), sc = new T.Scene(), c = new T.PerspectiveCamera(22, 1, 0.1, 10), buf = new Uint8Array(n * n * 16), res = {}; sc.environment = scene.environment; const l = new T.DirectionalLight('#fff', 2.6); l.position.set(-1, 2, 1.6); sc.add(l, new T.HemisphereLight('#fff', '#c9b79a', 1));
    const tm = rd.toneMapping; rd.toneMapping = T.NoToneMapping;
    for (const nom of [...MENU, 'extincteur', 'defib', 'piolet', 'marteau']) {
      const m = Pe.objet(nom), b = new T.Box3().setFromObject(m), k = b.getCenter(V3()), t = b.getSize(V3()).length(); sc.add(m); c.position.set(k.x + t * 1.2, k.y + t * 1.35, k.z + t * 2.1); c.lookAt(k); rd.setRenderTarget(rt); rd.setClearColor(0, 0); rd.clear(); rd.render(sc, c); rd.readRenderTargetPixels(rt, 0, 0, n * 2, n * 2, buf); sc.remove(m);
      const a = document.createElement('canvas'); a.width = a.height = n * 2; const x = a.getContext('2d'), d = x.createImageData(n * 2, n * 2); for (let y = 0; y < n * 2; y++) for (let i = 0; i < n * 2; i++) { const s = ((n * 2 - 1 - y) * n * 2 + i) * 4, o = (y * n * 2 + i) * 4, al = buf[s + 3]; for (let q = 0; q < 3; q++) { const u = al ? Math.min(1, buf[s + q] / al) : 0; d.data[o + q] = 255 * (u <= 0.0031308 ? u * 12.92 : 1.055 * Math.pow(u, 1 / 2.4) - 0.055); } d.data[o + 3] = al; } x.putImageData(d, 0, 0); res[nom] = { c: a, url: a.toDataURL() };
    }
    rd.setRenderTarget(null); rd.toneMapping = tm; rt.dispose(); return res;
  }

  // --- pièces ajoutées à l'avion : roues, vitre sale, crocodile ----------------------------------------
  let roues, sale, croco, pirate, mains = [], paxCh = [], paxDe = null, outils = [], equipe = new Map(), scenette = [], scCle = '', peaux = [], bulles = new Map(), pianoT = 0;
  function completer() {
    const a = avion; roues = new T.Group(); const L = new Lot(), roue = (x, y, z, r) => L.mettre(F.cyl(r, r, 0.3, 20), '#1f2027', { p: [x, y, z], r: [0, 0, PIE / 2] }).mettre(F.cyl(r * 0.5, r * 0.5, 0.32, 14), '#ffb03d', { p: [x, y, z], r: [0, 0, PIE / 2] });
    for (const k of [-1, 1]) { L.mettre(F.cyl(0.1, 0.12, 1.6, 10), '#8b8f9c', { p: [k * 2.7, -1.0, 0.2] }); for (const d of [-0.42, 0.42]) roue(k * 2.7, -1.65, 0.2 + d, 0.5); } L.mettre(F.cyl(0.08, 0.1, 1.4, 10), '#8b8f9c', { p: [0, -1.2, -9.4] }); for (const d of [-0.2, 0.2]) roue(d, -1.75, -9.4, 0.4); roues.add(L.mesh()); a.ext.add(roues);
    const tx = image(512, 256, (x) => { const d = window.Atelier.hasard(5); for (let i = 0; i < 7; i++) { const X = 50 + d() * 412, Y = 40 + d() * 170, r = 18 + d() * 26; x.fillStyle = i % 2 ? '#f6f2e4' : '#e8e2c8'; x.beginPath(); for (let k = 0; k < 14; k++) { const q = k / 14 * PIE * 2, u = r * (0.7 + d() * 0.8); x.lineTo(X + Math.cos(q) * u, Y + Math.sin(q) * u); } x.fill(); x.fillRect(X - 4, Y, 8, 50 + d() * 50); x.fillStyle = '#6b6f7a'; x.beginPath(); x.ellipse(X + 6, Y, r * 0.3, r * 0.2, 0, 0, 7); x.fill(); } for (let i = 0; i < 26; i++) { x.save(); x.translate(d() * 512, d() * 256); x.rotate(d() * 6); x.fillStyle = i % 3 ? '#3d3f4d' : '#ffffff'; x.beginPath(); x.ellipse(0, 0, 26, 7, 0, 0, 7); x.fill(); x.restore(); } });
    sale = new T.Group(); for (const [x, z, r] of [[-0.75, -12.2, 0.5], [0.75, -12.2, -0.5], [-1.92, -11.1, 1.05], [1.92, -11.1, -1.05]]) { const m = new T.Mesh(new T.PlaneGeometry(1.5, 1.1), new T.MeshBasicMaterial({ map: tx, transparent: true, side: T.DoubleSide, depthWrite: false })); m.position.set(x, 1.55, z + 0.12); m.rotation.set(0.32, r, 0, 'YXZ'); sale.add(m); } a.G.add(sale);
    croco = new T.Group(); { const K = new Lot(), v = '#5a9c3a', w = '#e8dfa8'; K.mettre(F.ronde(0.42, 0.24, 1.1, 0.1), v, { p: [0, 0.24, 0.1] }).mettre(F.ronde(0.36, 0.1, 1.0, 0.05), w, { p: [0, 0.14, 0.1] }).mettre(F.ronde(0.34, 0.2, 0.36, 0.09), v, { p: [0, 0.3, -0.58] }).mettre(F.ronde(0.26, 0.09, 0.56, 0.04), v, { p: [0, 0.32, -0.95] }); for (let i = 0; i < 4; i++) K.mettre(F.ronde(0.3 - i * 0.07, 0.17 - i * 0.035, 0.36, 0.05), v, { p: [Math.sin(i * 0.7) * 0.06, 0.21 - i * 0.02, 0.78 + i * 0.28], r: [0, i * 0.12, 0] }); for (let i = 0; i < 9; i++) for (const k of [-1, 1]) K.mettre(F.cone(0.05, 0.09, 5), '#3f7a2a', { p: [k * 0.09, 0.39 - Math.max(0, i - 5) * 0.045, -0.35 + i * 0.2] }); for (const k of [-1, 1]) { for (const z of [-0.25, 0.45]) K.mettre(F.ronde(0.2, 0.12, 0.13, 0.05), v, { p: [k * 0.28, 0.1, z] }); K.mettre(F.boule(0.075, 14), '#ffffff', { p: [k * 0.1, 0.43, -0.6] }).mettre(F.boule(0.035, 10), '#15131a', { p: [k * 0.1, 0.44, -0.665] }); for (let i = 0; i < 6; i++) K.mettre(F.cone(0.018, 0.05, 5), '#ffffff', { p: [k * 0.11, 0.265, -0.75 - i * 0.085], r: [PIE, 0, 0] }); }
      const m = K.mesh(), J = new Lot(); J.mettre(F.ronde(0.24, 0.06, 0.56, 0.03), w, { p: [0, 0, -0.28] }); for (const k of [-1, 1]) for (let i = 0; i < 5; i++) J.mettre(F.cone(0.016, 0.045, 5), '#ffffff', { p: [k * 0.095, 0.045, -0.12 - i * 0.09] }); const j = J.mesh(); j.position.set(0, 0.22, -0.68); croco.add(m, j); croco.machoire = j; } a.G.add(croco);
    // la cantine garnie, les outils à leur place
    const eti = (t, x, y, z) => { const m = window.Atelier.panneau(texte(t, { l: 256, h: 64, police: '700 44px Rubik', coul: '#fff3d6', fond: '#12303b', rayon: 14 }), 0.36, 0.09); m.position.set(x, y, z); m.rotation.y = -PIE / 2; a.G.add(m); };
    Plan.OFFICE.forEach((o, i) => { const y = i < 4 ? 0.977 : 1.517; for (let k = 0; k < 3; k++) { const m = Pe.objet(o.m); m.scale.setScalar(1.45); m.position.set(1.52 + (k === 2 ? 0.02 : k * 0.17), y, o.z + [-0.09, 0.02, 0.14][k]); m.rotation.y = -PIE / 2 + k * 0.5; m.castShadow = false; a.G.add(m); } eti(window.Textes.PLATS[o.m].toUpperCase(), i < 4 ? 1.31 : 1.36, i < 4 ? 0.9 : 1.44, o.z); });
    outils = Plan.OUTILS.map((o) => { const m = Pe.objet(o.id), s = Math.sign(o.x); if (o.id === 'defib') { m.position.set(o.x, o.y - 0.14, -5.24); m.rotation.y = PIE / 2; } else { m.position.set(o.x + s * 0.13, o.y - 0.25, o.z); m.rotation.y = o.id === 'extincteur' ? PIE / 2 : 0; } a.G.add(m); return { m, id: o.id }; });
    for (const g of a.portes) g.g.userData = { x: g.g.position.x, z: g.g.position.z };
    for (const m of a.manches) { const g = new T.Group(); m.r.add(g); g.visible = false; m.mains = g; m.y0 = m.g.position.y; m.z0 = m.g.position.z; m.rx = m.g.rotation.x; }
  }
  // Les bras vus de l'intérieur, aux couleurs du joueur.
  let bras = null, tenu = null, tenuCle = '', mainsCle = ''; const poing = (L, x, y, z, coul, k) => L.mettre(F.gelule(0.052, 0.34, 14), coul, { p: [x + k * 0.066, y - 0.075, z + 0.25], r: [PIE / 2 + 0.3, 0, -k * 0.26] }).mettre(F.boule(0.062, 16), '#fff8ea', { p: [x, y, z] }).mettre(F.cyl(0.058, 0.058, 0.04, 14), '#ffc83a', { p: [x + k * 0.02, y - 0.024, z + 0.08], r: [PIE / 2 + 0.3, 0, -k * 0.26] });
  S.habiller = (skin) => {
    if (mainsCle === String(skin)) return; mainsCle = String(skin); const coul = Pe.COULEURS[skin[1] % Pe.COULEURS.length]; if (bras) cam.remove(bras.g); const g = new T.Group(), u = [-1, 1].map((k) => { const L = new Lot(); poing(L, 0, 0, 0, coul, k); const m = L.mesh(MAT.plastique, false); g.add(m); return m; }); bras = { g, u }; cam.add(g); tenuCle = '?';
    for (const m of avion.manches) { m.mains.clear(); const L = new Lot(); for (const k of [-1, 1]) poing(L, k * 0.18, 0.09, 0.05, coul, k); m.mains.add(L.mesh(MAT.plastique, false)); }
  };
  function majBras(j, o, dt, t) {
    const vu = o.pov && !o.assis && !j.ev && j.po < 0, cle = j.main + '|' + j.pl.join(); bras.g.visible = vu; if (!vu) return;
    if (cle !== tenuCle) { tenuCle = cle; if (tenu) { bras.g.remove(tenu); if (tenu.isGroup && tenu.children[0]) tenu.children[0].geometry.dispose(); } tenu = null; if (j.main === 'plateau') { tenu = Pe.plateau(j.pl.map((i) => MENU[i])); tenu.position.set(0, -0.33, -0.56); tenu.scale.setScalar(0.62); } else if (j.main) { tenu = Pe.objet(j.main); tenu.position.set(0.25, -0.33, -0.5); tenu.rotation.set(j.main === 'extincteur' ? 0.1 : -0.25, j.main === 'defib' ? 1.4 : 0.1, 0); if (j.main === 'defib') tenu.position.set(0.24, -0.36, -0.55); } if (tenu) { tenu.traverse((m) => { m.castShadow = false; }); bras.g.add(tenu); } }
    const p = j.main === 'plateau', b = Math.sin(o.pas * 7) * 0.012 * o.marche, coup = o.coup || 0, [g, d] = bras.u; g.visible = p || coup === 0 || true;
    bras.g.position.set(b, Math.abs(b) * 0.8 - 0.01 + Math.sin(t * 1.6) * 0.003, 0); bras.g.rotation.x = o.geste ? Math.sin(t * 16) * 0.07 : 0;
    if (p) { g.position.set(-0.165, -0.335, -0.54); d.position.set(0.165, -0.335, -0.54); } else if (j.main) { g.position.set(-0.3, -0.44, -0.42); d.position.set(0.25, -0.28, -0.5); } else if (o.geste) { g.position.set(-0.12, -0.2, -0.5); d.position.set(0.12, -0.2, -0.5); } else { g.position.set(-0.3, -0.36, -0.46); d.position.set(0.3, -0.36, -0.46); }
    if (coup) { const s = Math.sin(coup * PIE); d.position.set(0.34 - s * 0.55, -0.2 + s * 0.08, -0.52); d.rotation.set(0, s * 0.8, s * 1.2); } else d.rotation.set(0, 0, 0);
  }

  // --- décor ---------------------------------------------------------------------------------------------
  S.changer = (vol) => {
    if (monde) { scene.remove(monde.G); monde.detruire(); } monde = window.Monde.construire(vol, leger); mondeDe = vol; scene.add(monde.G); monde.monde.traverse((m) => m.layers.set(1)); monde.soleil.layers.enable(1); monde.ambiance.layers.enable(1);
    for (const k in MAT) if (MAT[k].envMapIntensity !== undefined) MAT[k].envMapIntensity = monde.dec.nuit ? 0.22 : 0.5; for (const l of avion.lampes) l.i1 = l.i0 * (monde.dec.nuit ? 0.85 : 0.5);
    caler(vol.av); for (const [, g] of equipe) scene.remove(g.c.g); equipe.clear(); fx.ranger(); avion.portes.forEach((p) => { p.o = 0; }); avion.baies.forEach((b) => { b.etat = 0; });
  };
  S.mondeDe = () => mondeDe;
  const caler = (a) => { for (const k in av) av[k] = a[k]; };
  function suivre(a, dt, fixe) { // l'image reste fluide entre deux calculs
    if (Math.hypot(a.x - av.x, a.z - av.z) > 500) { caler(a); return; } const v = av.v * 0.44704;
    if (!fixe) { av.x += Math.sin(av.cap * RAD) * v * dt; av.z += Math.cos(av.cap * RAD) * v * dt; av.alt += av.vs * dt; }
    const k = 1 - Math.exp(-dt * 5), r = 1 - Math.exp(-dt * 9); av.x += (a.x - av.x) * k; av.z += (a.z - av.z) * k; av.alt += (a.alt - av.alt) * k; for (const c of ['v', 'vs', 'turb', 'pit']) av[c] += (a[c] - av[c]) * r;
    for (const c of ['rol', 'cap']) { let d = a[c] - av[c]; if (d > 180) d -= 360; if (d < -180) d += 360; av[c] += d * r; if (av[c] > 180) av[c] -= 360; if (av[c] < -180) av[c] += 360; }
  }

  // --- l'avion ---------------------------------------------------------------------------------------------
  const vers = (o, k, c, dt, v) => { o[k] += (c - o[k]) * Math.min(1, dt * v); };
  function majAvion(v, dt, t, moi) {
    const a = v.av, A = avion, coul = window.Instruments.GAZ[a.gaz][1];
    vers(A.manette.position, 'z', -10.78 - (a.gaz - 1) * 0.16, dt, 10); vers(A.manette.rotation, 'x', -(a.gaz - 1) * 0.35, dt, 10); A.manetteMat.color.set(coul); A.manetteMat.emissive.set(coul);
    const m = moi.manche || [0, 0], au = a.pa === 2 ? Math.sin(t * 9) : 0; A.manches.forEach((q, i) => { vers(q.r.rotation, 'z', -(m[0] + au) * 0.75, dt, 10); vers(q.g.position, 'z', q.z0 + m[1] * 0.09, dt, 10); q.b.material.map = A.icones[a.pa]; q.led.material.color.set(a.pa === 1 ? '#38ff66' : a.pa === 2 && Math.sin(t * 20) > 0 ? '#ffc83a' : '#ff1f1f'); q.mains.visible = !!(moi.pov && moi.assis && moi.st === i + 1); });
    vers(A.train.rotation, 'x', a.train ? 0.5 : -0.5, dt, 8); vers(A.volets.rotation, 'x', a.volets ? 0.5 : -0.5, dt, 8); vers(roues.position, 'y', a.train ? 0 : 2.2, dt, 2.4); roues.visible = roues.position.y < 1.9;
    const bat = Math.sin(t * 9) > 0; A.bMasques.material.emissiveIntensity = a.masques ? 1.4 : a.air < 0.75 && bat ? 1.6 : 0.25; A.bCeint.material.emissiveIntensity = a.ceint ? 1.4 : 0.25; A.bFeu.forEach((b, i) => { b.material.color.set(a.mot[i].coupe ? '#3a3a40' : '#ff2a1a'); b.material.emissive.set(a.mot[i].coupe ? '#000' : '#ff2a1a'); b.material.emissiveIntensity = a.mot[i].feu ? (bat ? 2 : 0.4) : 0.12; }); A.bRampe.material.color.set(a.portes[2] ? '#ff5540' : '#38ff66'); A.disj.rotation.z = a.elec ? -1.2 : -2.4;
    A.portes.forEach((p, i) => { vers(p, 'o', a.portes[i], dt, 4); const u = p.g.userData; p.g.position.x = u.x + p.k * Math.min(1, p.o * 3) * 0.24; p.g.position.z = u.z + Math.max(0, p.o - 0.25) * 1.4; }); vers(A.rampe.rotation, 'x', a.portes[2] ? PIE / 2 - 0.03 : 0, dt, 2.5);
    A.moteurs.forEach((o, i) => { const q = a.mot[i]; vers(o, 'v', q.ok ? 1 - q.gel * 0.4 : 0.02, dt, 0.8); o.pales.rotation.z += o.v * 34 * dt; o.flou.material.opacity = borner(o.v * 1.4 - 0.3, 0, 1); o.pales.visible = o.v < 0.8 || !leger; if (q.feu) fx.flamme(o.x, 0.6, -4.6, 0.35 + q.feu * 0.7, 3 + av.v * 0.02); else if (!q.ok && Math.random() < dt * 14) fx.nuage(o.x, 0.6, -4.2, '#2a2628', 1, 2.2, 4 + av.v * 0.02); const g = A.glaces[i]; g.visible = q.gel > 0.04; g.scale.y = 0.2 + q.gel * 1.6; g.material.opacity = 0.35 + q.gel * 0.5; });
    A.baies.forEach((b, i) => { const trou = v.trous.includes(i); if (trou) b.etat = 1; else if (b.etat === 1) b.etat = 2; b.bon.visible = !trou; b.mauvais.visible = trou; b.cadre.visible = !b.etat; b.rustine.visible = b.etat === 2; b.eclats.visible = trou; if (trou && Math.random() < dt * 26) { const s = Plan.siege(i); fx.aspire(s.x, 1, s.z); } });
    const n = a.elec ? 1 : 0.06 + (Math.random() < 0.03 ? 0.5 : 0); for (const l of A.lampes) vers(l, 'intensity', l.i1 * n, dt, a.elec ? 6 : 14); const alarme = a.air < 0.7 ? 1 : 0; for (const l of A.lampes) l.color.lerp(alarme && bat ? rouge : l.c0 || (l.c0 = l.color.clone()), Math.min(1, dt * 7));
    const tj = v.jou[E.K]; for (const o of outils) o.m.visible = !(tj && tj.main === o.id);
    sale.visible = a.pare > 0.01; for (const q of sale.children) q.material.opacity = Math.min(0.95, a.pare * 1.3);
    if (a.wc && Math.random() < dt * 12) fx.eclats(-0.6, 0.25, -6.6, ['#4fb3e8', '#8a6a3a'], 2, 2.2);
    const c = v.croco; if (c) { const x = croco.position.x, z = croco.position.z; if (Math.abs(z - c.z) > 3) { croco.position.set(c.x, 0, c.z); } vers(croco.position, 'x', c.x, dt, 6); vers(croco.position, 'z', c.z, dt, 6); const dx = croco.position.x - x, dz = croco.position.z - z; if (Math.hypot(dx, dz) > 0.002) { let d = Math.atan2(-dx, -dz) - croco.rotation.y; while (d > PIE) d -= 2 * PIE; while (d < -PIE) d += 2 * PIE; croco.rotation.y += d * Math.min(1, dt * 5); } croco.rotation.z = Math.sin(t * 9) * 0.05; croco.machoire.rotation.x = -0.25 - Math.max(0, Math.sin(t * 6)) * 0.5; } else { croco.position.set(-1.15, 0.05, 11.9); croco.rotation.set(0, 0.12, 0); croco.machoire.rotation.x = -0.04 - Math.max(0, Math.sin(t * 0.9)) * 0.12; }
    while (peaux.length < v.peaux.length) { const m = Pe.objet('banane'); m.scale.set(1, 0.45, 1.5); scene.add(m); peaux.push(m); } peaux.forEach((m, i) => { const p = v.peaux[i]; m.visible = !!p; if (p) { m.position.set(p[0], 0.01, p[1]); m.rotation.y = i * 1.7; } });
    if (v.pir) { pt += dt; const p = window.Monde.placePirate({ t: Math.abs(pt - v.pir.t) > 0.6 ? (pt = v.pir.t) : pt, fuite: v.pir.fuite }); S.pirate = p; pirate.visible = true; pirate.position.set(...p); pirate.rotation.z = Math.cos(pt * 0.55) * 0.25; for (const h of pirate.helices) h.rotation.z += dt * 30; if (v.pir.hp < 4 && Math.random() < dt * 10) fx.nuage(p[0] + 3, p[1], p[2], '#2a2628', 1, 2, 5); } else { S.pirate = null; pirate.visible = false; }
    if (A.canon.userData.t) { A.canon.userData.t = Math.max(0, A.canon.userData.t - dt); } let vise = moi.st === 3 ? [moi.yaw, moi.pitch] : null; for (const g of E.gens) if (!vise && !g.moi && g.pos && v.jou[g.k] && v.jou[g.k].st === 3) vise = [g.pos[3], g.pos[4]]; A.tube.rotation.y = vise ? vise[0] - PIE : 0; A.tube.rotation.x = vise ? -vise[1] : -0.12; A.tube.position.z = -(A.canon.userData.t || 0) * 0.5;
  }
  const rouge = new T.Color('#ff2a1a'); let pt = 0;

  // --- bulles au-dessus des têtes -------------------------------------------------------------------------------
  function bulle(cle) {
    let m = bulles.get(cle); if (m) return m; const [t, a, b] = cle.split(':');
    const tex = image(160, 176, (x) => {
      const fond = t === 'envie' ? '#ffffff' : t === 'coma' ? '#ef3b32' : '#ffc83a', bord = t === 'envie' ? ['#3fcf3a', '#ffb03d', '#ef3b32'][b] : '#12222b'; x.fillStyle = fond; x.strokeStyle = bord; x.lineWidth = 11; x.beginPath(); x.moveTo(62, 134); x.lineTo(80, 168); x.lineTo(98, 134); x.closePath(); x.stroke(); x.fill(); x.beginPath(); x.arc(80, 78, 68, 0, 7); x.stroke(); x.fill();
      if (t === 'envie') x.drawImage(S.icones[MENU[a]].c, 14, 10, 132, 132);
      else if (t === 'coma') { x.fillStyle = '#fff'; x.beginPath(); x.moveTo(80, 122); x.bezierCurveTo(10, 78, 34, 28, 80, 58); x.bezierCurveTo(126, 28, 150, 78, 80, 122); x.fill(); x.strokeStyle = '#ef3b32'; x.lineWidth = 7; x.beginPath(); x.moveTo(34, 80); x.lineTo(62, 80); x.lineTo(74, 58); x.lineTo(88, 102); x.lineTo(98, 80); x.lineTo(126, 80); x.stroke(); }
      else if (t === 'masque') { x.fillStyle = '#12222b'; x.font = '900 72px Rubik'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('O₂', 80, 82); }
      else { x.fillStyle = '#12222b'; x.font = '900 118px Rubik'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('!', 80, 84); }
    });
    m = new T.SpriteMaterial({ map: tex, toneMapped: false, depthWrite: false }); bulles.set(cle, m); return m;
  }
  const fant = new T.MeshStandardMaterial({ color: '#cfe8ff', transparent: true, opacity: 0.38, roughness: 0.4, emissive: '#7fb8ff', emissiveIntensity: 0.35, depthWrite: false }), pt3 = V3();
  function nettoyer(l) { for (const q of l) { scene.remove(q.c.g); if (q.b) scene.remove(q.b); if (q.n) scene.remove(q.n); Pe.jeter(q.c); } }
  function majPax(v, dt, t, moi) {
    if (paxDe !== v || paxCh.length !== v.pax.length) { nettoyer(paxCh); paxDe = v; paxCh = v.pax.map((p) => { const c = Pe.passager(p), b = new T.Sprite(bulle('panique')); b.scale.set(0.34, 0.374, 1); b.visible = false; scene.add(c.g, b); return { c, b, neuf: 1, ry: 0 }; }); }
    const a = v.av;
    v.pax.forEach((p, i) => {
      const q = paxCh[i], c = q.c, g = c.g, s = Plan.siege(p.s); g.visible = p.e !== ETAT.PARTI; q.b.visible = false; if (!g.visible) return;
      let x = s.x, y = 0, z = s.z, ry = 0, pose = 'assis', o = {}, vite = 14; c.ceinture.visible = !!p.be && !p.l; c.masque.visible = !!p.m;
      if (p.l === 1) { x = p.x; z = p.z; if (p.e) { pose = 'couche'; } else { pose = p.pa || v.av.turb > 0.3 ? 'panique' : 'hurle'; y = -0.36; ry = i; } }
      else if (p.l === 2) { pose = 'porte'; vite = 30; if (p.par === E.K) { const sy = Math.sin(moi.yaw), cy = Math.cos(moi.yaw); x = moi.x - sy * 0.95 + cy * 0.46; z = moi.z - cy * 0.95 - sy * 0.46; y = moi.y - Plan.YEUX - 0.22; ry = moi.yaw + 0.9; } else { const w = E.gens.find((k) => k.k === p.par), e = equipe.get(p.par), u = e ? e.c.g.position : null; if (u && w) { x = u.x - Math.sin(e.c.g.rotation.y) * 0.62; z = u.z - Math.cos(e.c.g.rotation.y) * 0.62; y = u.y + 0.12; ry = e.c.g.rotation.y; } else { x = p.x; z = p.z; } } }
      else if (p.e === ETAT.COMA) pose = 'coma';
      else if (p.act === 1) pose = 'tambour';
      else if (p.act === 2) { const u = (t * 3 + i) % 19, w = u < 9.5 ? u : 19 - u; x = 0; z = -2.9 + w; ry = u < 9.5 ? PIE : 0; pose = 'course'; vite = 9; }
      else if (p.act === 3) { x = 0; pose = 'danse'; ry = t * 2.2; vite = 6; } else if (p.act === 8) o.coup = (t * 1.6) % 1;
      else if (p.pa) pose = 'panique'; else if (p.b < 26) pose = 'hurle';
      if (a.turb > 0.3) o.serre = 1; if (q.miam > 0) { q.miam -= dt; o.miam = 1; }
      if (p.e === ETAT.MORT) { if (!q.mort) { q.mort = 1; g.traverse((m) => { if (m.isMesh) { m.material = fant; m.castShadow = false; } }); q.t0 = t; } pose = 'assis'; y = 0.22 + Math.sin(t * 1.3 + i) * 0.1; x = p.l === 1 ? p.x : s.x; ry = Math.sin(t * 0.4 + i) * 0.4; }
      const k = q.neuf || Math.abs(g.position.z - z) > 7 ? 1 : Math.min(1, dt * vite); q.neuf = 0; g.position.x += (x - g.position.x) * k; g.position.y += (y - g.position.y) * k; g.position.z += (z - g.position.z) * k; let d = ry - g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); g.rotation.y += d * k;
      Pe.humeur(c, p.e === ETAT.COMA ? Pe.HUM.COMA : p.e === ETAT.MORT ? Pe.HUM.CONTENT : p.pa || p.b < 26 ? Pe.HUM.FURIEUX : p.b < 56 ? Pe.HUM.TRISTE : Pe.HUM.CONTENT);
      if (p.e === ETAT.OK && p.l === 0 && !p.act) o.regard = p.b > 55 ? 0 : 0.12; Pe.poser(c, pose, t, dt, o);
      if (p.e < 2 && p.l < 2) { const cle = p.e === 1 ? 'coma' : a.masques && !p.m && a.air < 0.8 ? 'masque' : p.pa ? 'panique' : p.v >= 0 ? `envie:${p.v}:${p.a < 16 ? 0 : p.a < 34 ? 1 : 2}` : ''; if (cle) { q.b.visible = true; q.b.material = bulle(cle); c.tete.getWorldPosition(pt3); const w = 0.33 * (cle === 'coma' ? 1 + Math.sin(t * 8) * 0.12 : 1); q.b.scale.set(w, w * 1.1, 1); q.b.position.set(pt3.x, Math.min(pt3.y + (pose === 'couche' ? 0.75 : 0.58), 2.35) + Math.sin(t * 2.4 + i) * 0.02, pt3.z); } }
    });
    avion.masques.forEach((m, i) => { const w = v.pax.find((p) => p.s === i && !p.l && p.m); m.visible = !!a.masques && !w; m.rotation.x = Math.sin(t * 2.2 + i) * (0.1 + a.turb * 0.4); m.rotation.z = av.rol * RAD * 0.8; });
  }

  // --- l'équipage ----------------------------------------------------------------------------------------------------
  const etiquette = (nom) => { const m = new T.Sprite(new T.SpriteMaterial({ map: texte(nom, { l: 512, h: 96, police: '700 62px Rubik', bord: '#12222b', ep: 12 }), toneMapped: false, depthWrite: false })); m.scale.set(0.85, 0.16, 1); return m; };
  function perso(g, map) { const cle = g.skin + '|' + g.nom; let q = map.get(g.k); if (q && q.cle !== cle) { nettoyer([q]); map.delete(g.k); q = null; } if (!q) { q = { cle, c: Pe.equipier(g.skin), n: etiquette(g.nom), neuf: 1, ob: null, oc: '' }; scene.add(q.c.g, q.n); map.set(g.k, q); } return q; }
  function majEquipe(v, dt, t) {
    const la = {};
    for (const g of E.gens) {
      if (g.moi || !v.jou[g.k]) continue; la[g.k] = 1; const j = v.jou[g.k], q = perso(g, equipe), c = q.c, p = g.pos; c.g.visible = !!p && !(j.t > 0 && j.st === 0 && p[5] === 5); q.n.visible = c.g.visible; if (!c.g.visible) continue;
      let [x, y, z, yaw] = p, pose = p[5] === 1 ? 'marche' : 'debout', o = { regard: -(p[4] || 0) * 0.6 };
      if (j.st === 1 || j.st === 2) { const s = j.st === 1 ? C.pilote : C.copilote; x = s.x; z = s.z; y = 0; yaw = 0; pose = 'pilote'; } else if (j.st === 4) { x = Plan.PIANO.x; z = Plan.PIANO.z; y = 0; yaw = -PIE / 2; pose = 'tambour'; } else if (j.st === 3) { x = 0; z = 12.1; y = 0; yaw = PIE; pose = 'pilote'; }
      if (j.main) o.tenir = j.main === 'plateau' ? 2 : 1; if (j.po >= 0) o.tenir = 2; if (p[5] === 2) o.tenir = 2; if (p[5] === 3) o.coup = (t * 2.4) % 1; if (j.ev) { pose = 'couche'; o = {}; }
      const k = q.neuf || Math.hypot(c.g.position.x - x, c.g.position.z - z) > 4 ? 1 : Math.min(1, dt * 11); q.neuf = 0; c.g.position.x += (x - c.g.position.x) * k; c.g.position.y += (y - c.g.position.y) * k; c.g.position.z += (z - c.g.position.z) * k; const d = yaw - c.g.rotation.y; c.g.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * k;
      c.masque.visible = !!j.mq; c.ceinture.visible = false; Pe.humeur(c, j.ev ? 3 : j.o2 < 0.5 ? 2 : 0); Pe.poser(c, pose, t, dt, o); q.n.position.set(c.g.position.x, c.g.position.y + (pose === 'couche' ? 0.8 : 1.95), c.g.position.z);
      const oc = j.main + j.pl.join(); if (oc !== q.oc) { q.oc = oc; if (q.ob) c.g.remove(q.ob); q.ob = j.main === 'plateau' ? Pe.plateau(j.pl.map((i) => MENU[i])) : j.main ? Pe.objet(j.main) : null; if (q.ob) { q.ob.position.set(j.main === 'plateau' ? 0 : 0.24, j.main === 'plateau' ? 0.93 : 0.72, j.main === 'plateau' ? -0.48 : -0.42); c.g.add(q.ob); } }
    }
    for (const [k, q] of equipe) if (!la[k]) { nettoyer([q]); equipe.delete(k); }
    if (Object.values(v.jou).some((j) => j.st === 4)) { if (t - pianoT > 3.3) { pianoT = t; Son.jouer('piano'); } }
  }

  // --- accueil : l'équipage pose sur l'aile -----------------------------------------------------------------------------
  function majAccueil(dt, t, fin) {
    const l = E.gens.length ? E.gens : [{ k: E.K, nom: E.nom, skin: E.skin }], cle = l.map((g) => g.k + g.skin + g.nom).join('/'); if (cle !== scCle) { nettoyer(scenette); scCle = cle; scenette = l.map((g) => ({ c: Pe.equipier(g.skin), n: etiquette(g.nom) })); for (const q of scenette) scene.add(q.c.g, q.n); }
    scenette.forEach((q, i) => { const n = scenette.length, x = -3.35 - (i - (n > 1 ? 0.5 : 0)) * 0.72, z = -2.7 + (i % 2) * 0.55; q.c.g.visible = true; q.n.visible = n > 1; q.c.g.position.set(x, Plan.hautAile(x) + 0.02, z); q.c.g.rotation.y = 0.1 - (i % 2) * 0.1; q.c.masque.visible = q.c.ceinture.visible = false; Pe.humeur(q.c, 0); Pe.poser(q.c, fin || (t * 0.13 + i * 0.4) % 1 > 0.6 ? 'danse' : 'debout', t, dt, {}); q.n.position.set(x, 2.0, z); });
  }
  const cacherAccueil = () => { if (scenette.length) { nettoyer(scenette); scenette = []; scCle = ''; } };

  // --- une image -----------------------------------------------------------------------------------------------------------
  // moi : { pov, x, y, z, yaw, pitch, roulis, st, assis, manche, geste, coup, marche, pas, mode }
  S.image = (dt, t, vol, moi) => {
    const jeu = moi.mode === 'jeu' || moi.mode === 'fin'; suivre(vol.av, dt, moi.pause); if (moi.pause) dt = 0; eu.set(av.pit * RAD, -av.cap * RAD, -av.rol * RAD); qi.setFromEuler(eu).invert(); haut.set(0, 1, 0).applyQuaternion(qi);
    grav.set(0, -9.81, 0).applyQuaternion(qi); if (av.rol && Math.abs(av.rol) < 60) grav.x *= 0.5;
    majAvion(vol, dt, t, moi); majPax(vol, dt, t, moi); if (jeu && moi.mode !== 'fin') { majEquipe(vol, dt, t); cacherAccueil(); } else { for (const [, q] of equipe) nettoyer([q]); equipe.clear(); majAccueil(dt, t, moi.mode === 'fin'); }
    choc.f = Math.max(0, choc.f - dt * 1.9); const tr = (av.turb * 0.55 + choc.f * 1.3) * S.tremble, nx = Math.sin(t * 23) * 0.6 + Math.sin(t * 37 + 1) * 0.4, ny = Math.sin(t * 29 + 2) * 0.6 + Math.sin(t * 41) * 0.4;
    cam.position.set(moi.x + nx * tr * 0.022, moi.y + ny * tr * 0.032, moi.z); cam.rotation.set(moi.pitch + ny * tr * 0.012, moi.yaw + nx * tr * 0.009, (moi.roulis || 0) + nx * tr * 0.014, 'YXZ');
    if (moi.pov) { const f = moi.assis ? 0.1 : 0.24; pt3.set(0, 1, 0).lerp(haut, f).normalize(); if (pt3.y > 0.05) { qa.setFromUnitVectors(Y, pt3); cam.quaternion.premultiply(qa); } }
    const fv = S.fov + (moi.zoom || 0); if (Math.abs(cam.fov - fv) > 0.05) { cam.fov = loin.fov = fv; cam.updateProjectionMatrix(); loin.updateProjectionMatrix(); }
    if (vol.jou[E.K]) majBras(vol.jou[E.K], moi, dt, t); else if (bras) bras.g.visible = false;
    monde.animer(av, dt, t, vol); fx.pas(dt, grav, H / (2 * Math.tan(cam.fov * RAD / 2)));
    loin.position.copy(cam.position); loin.quaternion.copy(cam.quaternion); rd.clear(); rd.render(scene, loin); rd.clearDepth(); rd.shadowMap.needsUpdate = true; rd.render(scene, cam);
  };
  const Y = new T.Vector3(0, 1, 0);
  S.mesurer = adapter;
  S.ecrans = (vol, t) => window.Instruments.dessiner(avion.ecrans, vol, t);
  S.tetePax = (i, o) => { const q = paxCh[i]; if (!q || !q.c.g.visible) return null; return q.c.torse.getWorldPosition(o); };
  S.tirer = (yaw, pitch) => { const d = pt3.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)).clone(), L = new Lot(); window.Avion3D.valise(L, Math.random, 0, 0, 0, 0); const m = L.mesh(); avion.canon.userData.t = 0.4; fx.nuage(d.x * 0.9, 1 + d.y * 0.9, 13 + d.z * 0.9, '#ffffff', 7, 0.9, 6); return { m, x: d.x, y: 1 + d.y, z: 13 + d.z, vx: d.x * 62, vy: d.y * 62, vz: d.z * 62, g: 3, duree: 2.4, tourne: 9 }; };

  // --- ce qu'on voit et entend quand il se passe quelque chose ---------------------------------------------------------------
  const tete = (i) => { const q = paxCh[i]; if (!q) return null; q.c.tete.getWorldPosition(pt3); return q.c.g.visible || q.c.g.position.z ? pt3 : null; };
  function parachute(perso, x, y, z, coul) { const g = new T.Group(); if (perso) { perso.g.position.set(0, -1.9, 0); g.add(perso.g); } const L = new Lot(); L.mettre(F.demi(1.5, 18), coul || '#ef5236', { p: [0, 0.6, 0], s: [1, 0.62, 1] }); for (let i = 0; i < 6; i++) { const a = i * PIE / 3; L.mettre(F.tube([[Math.cos(a) * 1.45, 0.62, Math.sin(a) * 1.45], [0, -0.75, 0]], 0.012, 2), '#ffffff'); } const v = L.mesh(MAT.double, false); v.scale.setScalar(0.1); g.add(v); fx.lancer({ m: g, x, y, z, vx: Math.sign(x) * 2.4, vy: 1, vz: 9, g: 4, duree: 5, chaque: (o, dt) => { const k = borner((o.t - 0.6) * 2, 0.1, 1); v.scale.setScalar(k); if (k > 0.5) { o.vy += (-1.6 - o.vy) * Math.min(1, dt * 3); o.vz += (16 - o.vz) * dt; } g.rotation.z = Math.sin(o.t * 2.6) * 0.25; if (perso) Pe.poser(perso, 'panique', o.t, dt, {}); }, fin: () => { if (perso) Pe.jeter(perso); } }); }
  S.chute = (skin, x, z) => parachute(Pe.equipier(skin), x, 0.4, z, '#17a79f');
  S.surEvt = (n, a, b, c, v) => {
    const s = { ouvrir: 0 }, son = (x, y) => Son.jouer(x, y), P = (i) => tete(i); void s;
    switch (n) {
      case 'secousse': choc.f = Math.min(1.4, choc.f + a); fx.secouer(a); if (a > 0.3) son('choc', a); if (a > 0.7) son('cri'); break;
      case 'eclair': monde.foudre(); son('tonnerre'); break; case 'feu': son('alarme'); son('boum'); fx.flamme(a ? 5.6 : -5.6, 0.6, -4.6, 1, 6); break; case 'moteurHS': son('boum'); break;
      case 'eteint': case 'coupefeu': son('jet'); son('bravo'); break; case 'trou': { son('trou'); son('cri'); const q = Plan.siege(a); fx.eclats(q.x * 1.3, 1.3, q.z, ['#ece0ca', '#ffffff', '#c9bfb4'], 40, 6); break; }
      case 'canonnade': son('canon'); choc.f += 0.35; if (S.pirate) fx.nuage(S.pirate[0], S.pirate[1], S.pirate[2] - 5, '#ffffff', 10, 4, -20); break;
      case 'valise': case 'piratesPartis': son('boum'); if (S.pirate) { fx.eclats(...S.pirate, ['#ef5236', '#17a79f', '#ffc83a', '#ffffff'], 60, 14); fx.nuage(...S.pirate, '#ffd36a', 14, 5, 4); } break;
      case 'miam': case 'cadeau': { son('miam'); if (paxCh[a]) paxCh[a].miam = 1.6; const p = P(a); if (p) fx.eclats(p.x, p.y + 0.2, p.z, ['#ffd36a', '#3fcf3a', '#ff7ab8'], 14, 1.6); break; }
      case 'beurk': { son('beurk'); const p = P(a); if (p) fx.nuage(p.x, p.y, p.z, '#8fc23a', 6, 0.6); break; }
      case 'baffe': { son('baffe'); const p = P(a); if (p) fx.etincelles(p.x, p.y, p.z, 14); if (paxCh[a]) paxCh[a].c.tete.rotation.y = 1.5; break; }
      case 'baffeJ': son('baffe'); break; case 'coma': son('coma'); break; case 'mort': { son('mort'); const p = P(a); if (p) fx.nuage(p.x, p.y, p.z, '#ffffff', 16, 0.9); break; }
      case 'vivant': { son('defib'); son('vivant'); const p = P(a); if (p) { fx.etincelles(p.x, p.y - 0.3, p.z, 30); } break; } case 'panique': son('cri'); break; case 'ejecte': son('cri'); son('tombe'); break;
      case 'masquePax': son('prend'); break; case 'calme': son('coin'); break; case 'clic': son('clic'); break; case 'prend': son('prend'); break; case 'souleve': case 'assis': son('pose'); break;
      case 'parachute': { son('chute'); const q = v.pax[a], x = q.x || 2; parachute(Pe.passager(q), Math.abs(x) < 1.5 && q.z > 10 ? x : Math.sign(x || 1) * 3.4, 0.5, q.z || Plan.PORTE_Z); break; }
      case 'pouvoir': { const p = P(a); if (b === 1) son('tambour'); else if (b === 3) son('danse'); else if (b === 4) { son('atchoum'); if (p) fx.nuage(p.x, p.y, p.z - 0.4, '#cfe86a', 14, 1, -3); } else if (b === 6) { son('frisson'); if (p) fx.nuage(p.x, p.y, p.z, '#bfeaff', 14, 1); } else if (b === 7) son('temps'); else if (b === 8) son('baffe'); else if (b === 2) son('croco'); break; }
      case 'porte': son('porte'); break; case 'bouche': case 'moteurOK': son('marteau'); break; case 'gel': case 'degel': son('glace'); break; case 'wc': son('chasse'); son('beurk'); break; case 'wcOK': son('chasse'); break; case 'croco': case 'mord': son('croco'); break; case 'crocoOK': son('miam'); break;
      case 'oiseaux': son('oiseaux'); son('choc', 0.4); break; case 'poche': son('cri'); break; case 'ascendant': son('chute'); break; case 'pirates': son('canon'); break; case 'panne': son('levier'); son('alarme'); break; case 'elecOK': son('levier'); break; case 'air': son('alarme'); break;
      case 'gaz': case 'train': case 'volets': son('levier'); break; case 'paOn': son('ding'); break; case 'paOff': case 'paCoupe': case 'pafou': son('alarme'); break; case 'ceint': son('ding1'); break; case 'masques': son('porte'); son('ding1'); break; case 'masqueMoi': son('prend'); break; case 'micro': son('ding'); son('radio'); break;
      case 'decroche': son('decroche'); break; case 'terrain': son('terrain'); break; case 'touche': son(c === 'eau' ? 'plouf' : 'touche'); choc.f += borner(a / 900, 0.12, 1); for (const k of [-2.7, 2.7]) fx.nuage(k, -1.8, 1, c === 'eau' ? '#ffffff' : '#e8e4da', 18, 3, 14); break;
      case 'crash': son('boum'); son('canon'); fx.explosion(); choc.f = 1.6; break; case 'fini': if (a !== 'crash' && a !== 'vide') son('bravo'); break; case 'glisse': son('glisse'); break; case 'tombe': son('chute'); break; case 'piano': pianoT = -9; break; case 'evanoui': son('coma'); break; case 'reveil': son('vivant'); break; case 'aide': son('prend'); break; case 'annonce': son('radio'); break; case 'decolle': son('ding'); break; default:
    }
  };
  S.icone = (n) => (S.icones[n] ? S.icones[n].url : '');
  window.Scene = S;
})();
