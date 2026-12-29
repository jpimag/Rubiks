// Les pensionnaires de Kermor : des corps numérisés (voir modeles.js), animés pas à pas.
// Chaque créature expose .objet, .pose(nom), .avance(distance), .anime(t, dt, allure,
// regard) et .peur(k, t) pour l'attaque.
(function () {
  'use strict';
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const hasard = (g) => {
    let a = g;
    return () => ((a = (a * 48271) % 2147483647) / 2147483647);
  };

  function maille(geo, mat, x, y, z, parent) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = m.receiveShadow = true;
    if (parent) parent.add(m);
    return m;
  }

  // Tube le long de points.
  function tube(pts, r, mat, parent, seg, cotes) {
    const c = new THREE.CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : V(p[0], p[1], p[2]))));
    return maille(new THREE.TubeGeometry(c, seg || pts.length * 6, r, cotes || 8), mat, 0, 0, 0, parent);
  }

  // Cylindre entre deux points, éventuellement conique.
  function segment(a, b, ra, rb, mat, parent, cotes) {
    const d = new THREE.Vector3().subVectors(b, a), l = d.length();
    const m = maille(new THREE.CylinderGeometry(rb, ra, l, cotes || 10), mat, 0, 0, 0, parent);
    m.position.copy(a).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    return m;
  }

  function deforme(geo, f) {
    const p = geo.attributes.position, v = V();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      f(v, i);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    return geo;
  }

  // --- marche et poses d'un corps humain ----------------------------------------
  // Une pose : t tête [x, y, z], b bras [[avant, écart, coude] × 2], c buste [x, z],
  // j jambes [hanche, genou] × 2, y abaissement du bassin.
  const POSES = {
    debout: { t: [0.02, 0, 0], b: [[0.05, 0.1, 0.18], [0.05, 0.1, 0.18]], c: [0, 0], j: [0, 0, 0, 0] },
    penche: { t: [0.35, -0.3, 0.28], b: [[-0.45, 0.25, 0.5], [-0.2, 0.2, 0.35]], c: [0.42, 0.14], j: [-0.18, 0.3, -0.1, 0.25] },
    guette: { t: [-0.22, 0, -0.32], b: [[0.1, 0.16, 0.12], [0.05, 0.14, 0.12]], c: [0.05, -0.05], j: [0.02, 0, -0.04, 0.05] },
    frappe: { t: [0.1, 0, 0.18], b: [[-1.6, 0.2, 0.9], [-0.2, 0.2, 0.4]], c: [0.14, 0], j: [-0.15, 0.2, 0.1, 0.1] },
    attaque: { t: [0.05, 0, 0.1], b: [[-1.75, 0.35, 0.45], [-1.6, 0.35, 0.5]], c: [0.4, 0], j: [-0.5, 0.4, 0.3, 0.3] },
    // gardiens
    tient: { t: [0.05, 0, 0], b: [[-0.2, 0.1, 0.5], [-1.25, 0.1, 0.35]], c: [0.1, 0], j: [0, 0, 0, 0] },
    assis: { t: [0.05, 0, 0], b: [[-0.75, 0.05, 0.8], [-0.85, 0.05, 0.75]], c: [0.1, 0], j: [-1.45, 1.4, -1.38, 1.35], y: 0.42 },
    secourt: { t: [0.5, 0, 0], b: [[-1.0, 0.15, 0.35], [-0.95, 0.15, 0.4]], c: [0.6, 0], j: [-1.3, 2.0, 0.1, 1.35], y: 0.42 },
  };
  const tend = (a, b, k) => a + (b - a) * k;
  function articuler(h, o) {
    const c = Object.assign({ ecart: 0.06, amplitude: 0.42, pas: 4.6, penche: 0.13, souffle: 0.006 }, o), L = h.l1 + h.l2, A = {};
    let nom = 'debout', phase = 0;
    for (const n of ['bx', 'by', 'bz', 'tx', 'ty', 'tz', 'h0', 'h1', 'g0', 'g1', 'e0', 'e1', 'o0', 'o1', 'c0', 'c1', 'y']) A[n] = 0;
    return {
      pose(n) { nom = n; }, get nom() { return nom; }, get phase() { return phase; }, A,
      // La phase suit la distance parcourue : les semelles ne glissent pas.
      avance(d) { const p = phase; phase += (d * c.pas * 0.86) / L; return Math.floor(phase / Math.PI) !== Math.floor(p / Math.PI); },
      anime(t, dt, allure, regard, hauteur) {
        const p = POSES[nom], a = allure || 0, i = 1 - a, k = dt === undefined ? 1 : 1 - Math.exp(-dt * 9), v = (n, x) => (A[n] += (x - A[n]) * k), s = Math.sin(phase), m = c.amplitude;
        const pas = (q) => { const f = phase + q; return [-m * Math.sin(f) - 0.06, 0.12 + (0.4 + m) * Math.max(0, Math.cos(f + 0.35))]; }, [ha, ga] = pas(0), [hb, gb] = pas(Math.PI), assis = p.y || 0, marche = assis ? 0 : a, fixe = 1 - marche;
        v('h0', p.j[0] * fixe + ha * marche); v('g0', p.j[1] * fixe + ga * marche); v('h1', p.j[2] * fixe + hb * marche); v('g1', p.j[3] * fixe + gb * marche);
        const coup = nom === 'frappe' ? Math.pow(Math.max(0, Math.sin(t * 3.7)), 6) : 0, f = c.course ? 1.7 : 1, ba = nom === 'tient' ? 0 : a, bi = 1 - ba;
        v('e0', p.b[0][0] * bi + (0.4 * s * f - 0.1) * ba + coup * 0.8); v('e1', p.b[1][0] * bi + (-0.4 * s * f - 0.1) * ba); v('o0', p.b[0][1]); v('o1', p.b[1][1]);
        v('c0', p.b[0][2] * bi + (c.course ? 1.2 : 0.42 - 0.2 * s) * ba - coup * 0.5); v('c1', p.b[1][2] * bi + (c.course ? 1.2 : 0.42 + 0.2 * s) * ba);
        v('bx', p.c[0] * i + c.penche * a); v('by', 0.11 * s * a); v('bz', p.c[1] * i + 0.05 * Math.sin(phase + 0.5) * a); v('y', assis);
        v('tx', (hauteur === undefined ? p.t[0] : -hauteur * 0.7) * (hauteur === undefined ? i : 1) - A.bx * 0.5 * a); v('ty', regard === undefined ? p.t[1] : Math.max(-1.1, Math.min(1.1, regard))); v('tz', p.t[2] * i - 0.09 * s * a);
        h.bras.forEach((b, j) => { b.ep.rotation.set(A['e' + j], 0, b.s * (A['o' + j] + c.ecart)); b.co.rotation.x = -A['c' + j]; });
        h.jambes.forEach((q, j) => { q.ha.rotation.x = A['h' + j]; q.ge.rotation.x = A['g' + j]; q.pi.rotation.x = -(A['h' + j] + A['g' + j]) * (assis ? 1 : 0.75); });
        h.buste.rotation.set(A.bx * 0.55, A.by, A.bz); h.haut.rotation.set(A.bx * 0.45 + Math.sin(t * 1.3) * c.souffle, 0, 0);
        // le bassin descend quand les jambes s'écartent, chaque pas retombe lourdement
        h.corps.position.y = h.h - A.y - L * (1 - Math.cos(m * s)) * marche - 0.02 * Math.pow(Math.abs(s), 8) * marche;
        h.tete.rotation.set(A.tx, A.ty, A.tz + Math.sin(t * 0.7) * 0.02);
      },
    };
  }

  // --- Les scaphandriers de la galerie ----------------------------------------
  //   anselme  derrière sa vitre, des yeux de coquille Saint-Jacques
  //   odile    combinaison pâlie, casque vert-de-gris, une anémone dedans
  //   firmin   l'armure de bronze de 1882, un œil à chacun de ses hublots
  const TENUES = {
    anselme: { corps: 'scaphandre', taille: [1, 1, 1], teinte: 0xb9b2a2 },
    odile: { corps: 'scaphandre', taille: [0.92, 0.95, 0.92], teinte: 0x8fb3b0 },
    firmin: { corps: 'carmagnole', taille: [1.04, 1.02, 1.04], teinte: new THREE.Color(2.6, 2.3, 1.9) },
  };
  const oeil = (r, yeux, parent, x, y, z, rnd) => {
    const e = new THREE.Group(), s = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), oeil.blanc), p = new THREE.Mesh(new THREE.SphereGeometry(r * 0.5, 10, 8), oeil.pup), c = new THREE.Mesh(new THREE.TorusGeometry(r * 0.5, r * 0.07, 6, 18), oeil.iris);
    e.position.set(x, y, z); s.scale.z = 0.6; p.position.z = r * 0.42; c.position.z = r * 0.06; p.add(c); e.add(s, p); e.userData = { p, r, cl: rnd() * 6, v: 2.5 + rnd() * 4 }; parent.add(e); yeux.push(e); return e;
  };
  function lambeaux(parent, n, rnd, y, rx, rz) {
    const algue = new THREE.MeshStandardMaterial({ color: 0x141f10, roughness: 0.3, side: THREE.DoubleSide }), l = [];
    for (let i = 0; i < n; i++) {
      const h = 0.3 + rnd() * 0.55, g = new THREE.PlaneGeometry(0.03 + rnd() * 0.035, h, 2, 12); g.translate(0, -h / 2, 0);
      deforme(g, (v) => { v.z += Math.sin(v.y * 14 + i) * 0.018; v.x += Math.sin(v.y * 7 + i * 2) * 0.02; });
      const a = rnd() * Math.PI * 2, m = maille(g, algue, Math.cos(a) * rx, y - rnd() * 0.1, Math.sin(a) * rz, parent); m.rotation.y = -a + Math.PI / 2; l.push(m);
    }
    return l;
  }
  function scaphandre(opt) {
    const qui = (opt && opt.qui) || 'anselme', tenue = TENUES[qui], h = Modeles.humain(tenue.corps, { color: tenue.teinte, ...(qui === 'firmin' ? { metalness: 0.35, roughness: 0.55 } : { roughness: 1.15 }) }), G = h.objet, art = articuler(h, { ecart: qui === 'firmin' ? 0.12 : 0.07 }), rnd = hasard({ anselme: 91, odile: 57, firmin: 33 }[qui]);
    if (!oeil.blanc) {
      oeil.blanc = new THREE.MeshStandardMaterial({ color: 0x0b2a3a, emissive: 0x2f8fc4, emissiveIntensity: 0.8, roughness: 0.12 });
      oeil.iris = new THREE.MeshStandardMaterial({ color: 0x2f6f86, emissive: 0x3fb0cc, emissiveIntensity: 0.55, roughness: 0.2 }); oeil.pup = new THREE.MeshBasicMaterial({ color: 0x010304 });
    }
    const noir = new THREE.MeshStandardMaterial({ color: 0x020606, roughness: 0.06, metalness: 0.2 }), yeux = [], face = { h: new THREE.Group(), d: 0.148 }, habitant = { anime() {}, peur() {} };
    h.tete.add(face.h);
    if (qui === 'anselme') {
      face.h.position.set(0, 0.132, 0.002); const v = maille(new THREE.CircleGeometry(0.066, 30), noir, 0, 0, face.d, face.h); v.castShadow = false;
      for (let i = 0; i < 15; i++) { const a = i * 2.4, rr = Math.sqrt(i / 15) * 0.054; oeil(0.0075 + rnd() * 0.0085, yeux, face.h, Math.cos(a) * rr, Math.sin(a) * rr, face.d + 0.004, rnd); }
    } else if (qui === 'odile') {
      h.os = h.tete.children.find((q) => q.isBone); h.os.scale.setScalar(0.001); // le casque d'origine s'efface
      const c = Modeles.creer('casque', { side: THREE.DoubleSide, color: 0xdfeae4 }).objet; c.position.set(0, -0.14, -0.035); h.tete.add(c);
      maille(new THREE.SphereGeometry(0.15, 26, 18), new THREE.MeshStandardMaterial({ color: 0x050a0a, roughness: 0.8 }), 0, 0.17, -0.03, h.tete).castShadow = false;
      face.h.position.set(0, 0.2, -0.03); face.d = 0.15; face.h.scale.setScalar(0.86); Object.assign(habitant, anemone(face));
    } else {
      face.h.position.set(0, 0.19, 0.04);
      for (const [x, y] of [[0.055, 0.115], [0.15, 0.1], [0.055, 0.012], [0.165, 0.008], [0.08, -0.1], [0.17, -0.09]]) for (const c of [-1, 1]) { const R = 0.262, z = Math.sqrt(Math.max(0.004, R * R - x * x - y * y * 0.8)), e = oeil(0.012 + rnd() * 0.009, yeux, face.h, c * x, y, z, rnd); e.lookAt(e.position.clone().multiplyScalar(2)); }
    }
    const alg = lambeaux(h.haut, qui === 'odile' ? 7 : 3, rnd, 0.2, 0.2, 0.17), cible = { x: 0, y: 0 };
    const api = {
      objet: G, tete: h.tete, face, taille: tenue.taille, haut: (qui === 'firmin' ? 1.62 : 1.78) * tenue.taille[1], pose: art.pose, avance: art.avance,
      anime(t, dt, allure, regard) {
        art.anime(t, dt, allure, regard); if (Math.sin(t * 0.31) > 0.985) h.tete.rotation.z += Math.sin(t * 60) * 0.06;
        alg.forEach((l, j) => (l.rotation.x = Math.sin(t * 1.1 + j) * 0.05 + Math.sin(art.phase * 2 + j) * 0.16 * (allure || 0)));
        cible.x = Math.sin(t * 0.6) * 0.4; cible.y = Math.sin(t * 0.43 + 1) * 0.3;
        for (const e of yeux) { const u = e.userData, f = (t + u.cl) % u.v; e.scale.set(1, f < 0.14 ? 0.12 : 1, 1); u.p.position.x = cible.x * u.r * 0.5; u.p.position.y = cible.y * u.r * 0.5; }
        habitant.anime(t, cible);
      },
      peur(k, t) { h.bras.forEach((b) => { b.co.rotation.x = -0.4 - Math.sin(t * 38 + b.s) * 0.25; }); h.tete.rotation.z = Math.sin(t * 52) * 0.2; for (const e of yeux) e.scale.setScalar(1 + k * 0.7); habitant.peur(k, t); },
    };
    api.anime(0);
    return api;
  }
  // Ce qui vit derrière la vitre d'Odile.
  function anemone(face) {
    const g = new THREE.Group(); g.position.z = face.d + 0.016; face.h.add(g);
    // une couronne de tentacules qui ondulent
      const chair = new THREE.MeshStandardMaterial({ color: 0xb8557e, emissive: 0x8a2f66, emissiveIntensity: 0.5, roughness: 0.35 }), bout = new THREE.MeshStandardMaterial({ color: 0xf6d9ea, emissive: 0xff9ad0, emissiveIntensity: 1.1, roughness: 0.3 });
      maille(new THREE.SphereGeometry(0.03, 16, 12), new THREE.MeshStandardMaterial({ color: 0x1a0510, roughness: 0.15 }), 0, 0, 0, g).scale.set(1, 0.72, 0.5);
      const l = [];
      for (let i = 0; i < 34; i++) {
        const a = i * 2.4, q = i / 34, b = new THREE.Group(); b.position.set(Math.cos(a) * (0.036 + q * 0.062), Math.sin(a) * (0.036 + q * 0.062), 0); b.rotation.z = a; g.add(b);
        const h = 0.05 + (1 - q) * 0.03; segment(V(0, 0, 0), V(0.012 + q * 0.012, 0, h), 0.0062, 0.0035, chair, b, 7); maille(new THREE.SphereGeometry(0.0062, 8, 6), bout, 0.012 + q * 0.012, 0, h, b).castShadow = false; l.push(b);
      }
      return { anime(t) { l.forEach((b, i) => { b.rotation.y = 0.28 + Math.sin(t * 1.5 + i * 0.55) * 0.3; b.rotation.x = Math.cos(t * 1.1 + i * 0.8) * 0.22; }); }, peur(k) { g.scale.set(1 + k * 0.25, 1 + k * 0.25, 1 + k * 2.2); } };
  }

  // --- La Vive : elle a pris la combinaison de Barnabé -------------------------
  function vive() {
    const h = Modeles.humain('scaphandre', { color: 0x6f7f78, roughness: 0.75 }), G = h.objet, art = articuler(h, { ecart: 0.05, amplitude: 0.78, pas: 2.9, penche: 0.62, course: true }), rnd = hasard(12);
    h.tete.children.find((q) => q.isBone).scale.setScalar(0.001);
    const p = Modeles.creer('vive', { roughness: 0.22, metalness: 0.12, color: 0xcfd8cf }), socle = new THREE.Group(); socle.position.set(-0.0166, -0.2, -0.02); h.tete.add(socle); socle.add(p.objet); p.mesh.material.side = THREE.DoubleSide;
    const alg = lambeaux(h.haut, 8, rnd, 0.2, 0.2, 0.17), os = p.os, yeux = [];
    // un reflet dans l'œil, comme celui des chats
    for (const c of [-1, 1]) { const e = maille(new THREE.SphereGeometry(0.019, 16, 12), new THREE.MeshStandardMaterial({ color: 0x3a4a40, roughness: 0.04, emissive: 0xc8ffb0, emissiveIntensity: 0.9 }), 0.0166 + c * 0.081, 0.079, 0.273, os.crane); e.scale.set(0.7, 1, 1); e.castShadow = false; yeux.push(e); }
    let gueule = 0.1, force = 0;
    const api = {
      objet: G, taille: [1, 1.03, 1], haut: 1.93, pose: art.pose, avance: art.avance,
      anime(t, dt, allure, regard) {
        const a = allure || 0; art.anime(t, dt, a, regard === undefined ? undefined : regard * 0.6);
        h.tete.rotation.x += -0.3 * a; force += ((a > 0.4 ? 1 : 0) - force) * (dt === undefined ? 1 : Math.min(1, dt * 5));
        const claque = 0.12 + 0.1 * Math.sin(t * 1.1) + force * (0.25 + 0.3 * Math.max(0, Math.sin(t * 17)));
        gueule += (claque - gueule) * (dt === undefined ? 1 : Math.min(1, dt * 20));
        os.machoire.rotation.x = gueule; os.cou.rotation.set(Math.sin(t * 0.8) * 0.05 * (1 - a), Math.sin(t * 0.5) * 0.12 * (1 - a), Math.sin(art.phase) * 0.1 * a); os.crane.rotation.set(Math.sin(t * 0.63 + 1) * 0.08 + Math.sin(art.phase * 2) * 0.1 * a, Math.sin(t * 0.4) * 0.25 * (1 - a), Math.sin(t * 13) * 0.05 * a);
        alg.forEach((l, j) => (l.rotation.x = Math.sin(t * 1.1 + j) * 0.05 + (0.45 + Math.sin(art.phase * 2 + j) * 0.3) * a));
      },
      peur(k, t) { os.machoire.rotation.x = 0.25 + k * 0.5 + Math.sin(t * 44) * 0.16; os.crane.rotation.set(-0.12, Math.sin(t * 31) * 0.12, Math.sin(t * 47) * 0.2); h.bras.forEach((b) => { b.co.rotation.x = -0.35 - Math.sin(t * 38 + b.s) * 0.25; }); },
    };
    api.anime(0);
    return api;
  }

  // --- Lison : la baudroie du manège ----------------------------------------
  function baudroie() {
    const T = Tex.mat, laiton = new THREE.MeshStandardMaterial({ color: 0xb08a45, metalness: 0.85, roughness: 0.35 }), fer = T('rouille', 1, 2, { metalness: 0.45 }), G = new THREE.Group(), corps = new THREE.Group();
    G.add(corps); corps.position.y = 1.18;
    const m = Modeles.creer('baudroie', { roughness: 0.42, metalness: 0.05, emissiveIntensity: 1.6, color: 0xe8dcd0 }), os = m.os, R0 = {}; for (const n in os) R0[n] = os[n].position.clone();
    m.objet.position.set(0, 0.06, -0.02); corps.add(m.objet);
    const verre = new THREE.MeshStandardMaterial({ color: 0xffe9b8, emissive: 0xffd487, emissiveIntensity: 5, roughness: 0.2 }), ampoule = maille(new THREE.SphereGeometry(0.058, 18, 14), verre, 0, -0.03, 0, os.bulbe); ampoule.castShadow = false; ampoule.scale.y = 1.25;
    // yeux laiteux et pupilles minuscules, tournées vers celui qui regarde
    // barre torsadée du manège et selle
    const barre = []; for (let i = 0; i <= 60; i++) { const a = i * 0.7; barre.push(V(Math.cos(a) * 0.013, i * 0.02 - 0.1, Math.sin(a) * 0.013 - 0.24)); }
    tube(barre, 0.021, laiton, corps, 240, 8);
    const selle = maille(new THREE.SphereGeometry(0.24, 26, 14, 0, Math.PI * 2, 0, 1.1), new THREE.MeshStandardMaterial({ color: 0x7c1f24, roughness: 0.55 }), 0, 0.26, -0.24, corps); selle.scale.set(1.25, 0.95, 1);
    // six pattes de laiton rouillé, boulonnées dans la chair
    const pattes = [];
    for (let i = 0; i < 6; i++) {
      const s = i < 3 ? -1 : 1, k = i % 3, hanche = new THREE.Group(); hanche.position.set(s * 0.3, -0.16, 0.18 - k * 0.3); corps.add(hanche);
      const gen = V(s * (0.42 + (k === 1 ? 0.1 : 0)), 0.3 - k * 0.04, (1 - k) * 0.26), pied = V(s * 0.62, -1.02, (1 - k) * 0.52);
      segment(V(0, 0, 0), gen, 0.036, 0.026, fer, hanche); segment(gen, pied, 0.028, 0.008, fer, hanche);
      maille(new THREE.SphereGeometry(0.044, 14, 10), laiton, gen.x, gen.y, gen.z, hanche); maille(new THREE.SphereGeometry(0.055, 14, 10), fer, 0, 0, 0, hanche);
      maille(new THREE.CylinderGeometry(0.07, 0.08, 0.03, 12), fer, 0, 0, 0, hanche).rotation.z = Math.PI / 2; pattes.push(hanche);
    }
    let nom = 'debout', phase = 0; const B = { ouv: 0, y: 1.18, incl: 0, plie: 0, tour: 0 };
    const api = {
      objet: G, ampoule, lumiere: new THREE.Vector3(), pose(n) { nom = n; },
      avance(d) { const p = phase; phase += d * 7.6; return Math.floor(phase / Math.PI) !== Math.floor(p / Math.PI); },
      anime(t, dt, allure, regard) {
        const a = allure || 0, k = dt === undefined ? 1 : 1 - Math.exp(-dt * 7), repos = nom === 'repos' && a < 0.05, v = (n, x) => (B[n] += (x - B[n]) * k);
        v('ouv', { repos: -0.1, debout: 0, seuil: 0.16, attaque: 0.5 }[nom] || 0); v('y', repos ? 0.78 : 1.18); v('plie', repos ? 0.42 : 0); v('incl', repos ? 0.1 : 0); v('tour', regard === undefined ? 0 : Math.max(-0.45, Math.min(0.45, regard)));
        // trépied alterné : trois pattes portent, trois avancent
        pattes.forEach((p, i) => { const s = i < 3 ? -1 : 1, q = phase + ((i % 3) + (i < 3 ? 0 : 1)) % 2 * Math.PI, leve = Math.max(0, Math.cos(q)); p.rotation.y = Math.sin(t * 0.5 + i * 1.9) * 0.02 * (1 - a) - s * 0.27 * Math.sin(q) * a; p.rotation.z = s * (B.plie + 0.26 * leve * a); });
        const rebond = Math.abs(Math.sin(phase)) * a; corps.position.y = B.y + rebond * 0.045 + Math.sin(t * 0.9) * 0.01;
        corps.rotation.set(B.incl + Math.sin(phase * 2) * 0.05 * a, B.tour + Math.sin(phase) * 0.05 * a, (nom === 'seuil' ? 0.12 : 0) + Math.sin(phase) * 0.06 * a);
        os.machoire.rotation.x = B.ouv + Math.sin(t * 0.8) * 0.05 + rebond * 0.13;
        os.tige.rotation.set(Math.sin(t * 0.9) * 0.06 + Math.sin(phase * 2 - 0.8) * 0.16 * a, 0, Math.sin(t * 0.63) * 0.14 + Math.sin(phase - 0.6) * 0.2 * a); os.tige2.rotation.set(Math.sin(t * 0.9 - 0.6) * 0.08, 0, Math.sin(t * 0.63 - 0.7) * 0.16);
        os.nagG.rotation.set(0, 0, Math.sin(t * (1.4 + a * 3)) * 0.22); os.nagD.rotation.set(0, 0, -Math.sin(t * (1.4 + a * 3) + 0.4) * 0.22);
        os.queue.rotation.y = Math.sin(t * 1.1) * 0.12 + Math.sin(phase) * 0.25 * a; os.queue2.rotation.y = Math.sin(t * 1.1 - 0.8) * 0.2 + Math.sin(phase - 0.7) * 0.35 * a; os.dorsale.rotation.y = Math.sin(t * 0.8) * 0.06;
        verre.emissiveIntensity = 4.2 + Math.sin(t * 2.1) * 0.9 + (Math.sin(t * 13) > 0.97 ? -3 : 0); G.updateMatrixWorld(); ampoule.getWorldPosition(api.lumiere);
      },
      peur(k, t) { os.machoire.rotation.x = 0.25 + k * 0.4 + Math.sin(t * 45) * 0.12; corps.rotation.z = Math.sin(t * 40) * 0.08; corps.rotation.x = -0.12 * k; },
    };
    api.anime(0);
    return api;
  }

  // Masque de porcelaine de la boutique, en trois teintes.
  let rang = 0;
  function visage() { return Modeles.creer('masque', { color: [0xffffff, 0xd9cdb4, 0xb8c4b4][rang++ % 3], side: THREE.DoubleSide, roughness: 0.32 }).objet; }

  // --- Coquette : le crabe qui collectionne les visages -----------------------
  function crabe() {
    const G = new THREE.Group(), corps = new THREE.Group(), m = Modeles.creer('crabe', { roughness: 0.6 }), os = m.os, rnd = hasard(33); G.add(corps); corps.add(m.objet);
    // les masques sont posés là où un rayon touche vraiment la roche de sa carapace
    const forme = new THREE.Mesh(Modeles.geometrie('crabe'), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray = new THREE.Raycaster(), masques = [];
    for (let i = 0; i < 12; i++) {
      const a = i === 0 ? 1.57 : i < 9 ? 1.57 + (i * 6.283) / 9 + (rnd() - 0.5) * 0.25 : (i * 6.283) / 6 + 0.3, e = i === 0 ? 0.62 : i < 9 ? 0.34 + rnd() * 0.3 : 0.86 + rnd() * 0.3, d = V(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)), c = V(0, 0.5, -0.12);
      ray.set(c.clone().addScaledVector(d, 1.6), d.clone().negate()); const q = ray.intersectObject(forme)[0]; if (!q || q.distance > 1.55) continue;
      const v = visage(); v.position.copy(q.point).addScaledVector(d, 0.05).sub(V(0, 0.5, 0)); v.lookAt(v.position.clone().addScaledVector(d.y > 0.9 ? V(0, 0.6, 0.8) : V(d.x, d.y * 0.45, d.z), 2)); v.rotateZ((rnd() - 0.5) * 0.7); v.scale.setScalar(i === 0 ? 1.15 : 0.72 + rnd() * 0.3); v.userData.z = v.rotation.z; os.corps.add(v); masques.push(v);
    }
    let phase = 0; const pat = []; for (const c of ['G', 'D']) for (let k = 1; k <= 3; k++) pat.push({ r: os['pat' + k + c], g: os['pat' + k + c + '2'], s: c === 'G' ? -1 : 1, k });
    const pinces = ['G', 'D'].map((c) => ({ r: os['pince' + c], g: os['pince' + c + '2'], s: c === 'G' ? -1 : 1 }));
    return {
      objet: G, pose() {}, avance(d) { const p = phase; phase += d * 9; return Math.floor(phase / Math.PI) !== Math.floor(p / Math.PI); },
      // `agite` : secoue la grille ou se débat dans la vapeur
      anime(t, dt, allure, regard, agite) {
        const a = allure || 0, ag = agite || 0;
        os.corps.position.y = 0.5 + Math.sin(t * 1.3) * 0.012 + Math.abs(Math.sin(phase * 2)) * 0.03 * a; corps.rotation.set(Math.sin(t * 31) * 0.05 * ag, Math.sin(phase) * 0.05 * a, Math.sin(phase * 2) * 0.045 * a + Math.sin(t * 23) * 0.09 * ag);
        pinces.forEach((p, i) => { const o = 0.12 * Math.max(0, Math.sin(t * (1.1 + ag * 7) + i * 2)); p.r.rotation.set(-0.12 * a - o + Math.sin(t * 17 + i * 2.4) * 0.3 * ag, p.s * (0.1 + 0.08 * Math.sin(t * 0.7 + i)), 0); p.g.rotation.set(-o * 1.6 - 0.15 * a, p.s * 0.15 * Math.sin(t * 0.9 + i), 0); });
        // marche de côté : les pattes tirent et poussent en vague, de l'avant vers l'arrière
        pat.forEach((p, i) => { const q = phase + p.k * 1.57 + (p.s > 0 ? Math.PI : 0), leve = Math.max(0, Math.cos(q)); p.r.rotation.z = Math.sin(t * 0.8 + i * 1.3) * 0.02 + (p.s * 0.2 * leve + 0.1 * Math.sin(q)) * a + Math.sin(t * 27 + i * 2) * 0.14 * ag; p.g.rotation.z = (-p.s * 0.22 * leve + 0.16 * Math.sin(q)) * a + Math.sin(t * 25 + i) * 0.1 * ag; });
      },
      peur(k, t) { corps.rotation.x = 0.75 * k; pinces.forEach((p, i) => { p.r.rotation.x = -0.9 * k; p.g.rotation.x = -0.4 - Math.sin(t * 34 + i * 2) * 0.3; }); pat.forEach((p, i) => (p.r.rotation.z = Math.sin(t * 40 + i) * 0.25)); masques.forEach((v, i) => { v.rotation.z = v.userData.z + Math.sin(t * 25 + i * 3) * 0.2 * k; }); },
    };
  }

  // --- Dame Gelée : méduse et silhouette endormie ------------------------------
  function meduse() {
    const G = new THREE.Group(), u = { t: { value: 0 }, k: { value: 0 }, eclat: { value: 1 } };
    const voile = (teinte, alpha, ecume) => new THREE.ShaderMaterial({
      uniforms: { t: u.t, k: u.k, eclat: u.eclat, c: { value: new THREE.Color(teinte) }, a: { value: alpha } },
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float t; uniform float k; varying vec3 n; varying vec3 v; varying vec2 w; varying float h;
        void main(){ vec3 p = position; w = uv;
          ${ecume ? `float d = clamp(-p.y, 0., 6.);
            p.x += sin(p.y*2.2 + t*1.5 + uv.x*30.) * .055 * d + sin(p.y*.9 - t*.7 + position.z*9.) * .10 * d;
            p.z += cos(p.y*1.9 + t*1.2 + position.x*11.) * .06 * d;`
          : `float pulse = sin(t*1.7 - p.y*1.4) * .5 + .5; float b = smoothstep(.75, -.25, p.y);
            p.xz *= 1. + (pulse * .16 - .05) * b; p.y += pulse * .07 * (1. - b);`}
          h = position.y; vec4 m = modelViewMatrix * vec4(p, 1.); v = -m.xyz; n = normalMatrix * normal; gl_Position = projectionMatrix * m; }`,
      fragmentShader: `uniform vec3 c; uniform float a; uniform float t; uniform float k; uniform float eclat;
        varying vec3 n; varying vec3 v; varying vec2 w; varying float h;
        void main(){ float f = 1. - abs(dot(normalize(n), normalize(v)));
          ${ecume ? `float e = a * (.35 + .65 * f) * smoothstep(-5.2, -.2, h) * (.7 + .3 * sin(h*9. - t*4.));
            vec3 col = c * e;`
          : `float vein = pow(abs(sin(w.x * 50.26)), 24.) * smoothstep(0., .5, 1.-w.y) ;
            float tache = smoothstep(.6, 1., sin(w.x*100.5) * sin(w.y*22.));
            float e = a * (pow(f, 2.2) * 1.5 + .10 + vein * .45 + tache * .25);
            vec3 col = mix(c, vec3(1.,.36,.30), vein*.7 + tache*.5) * e;`}
          gl_FragColor = vec4(col * eclat * (1. + k * 1.6), 1.); }`,
    });
    // cloche festonnée
    const prof = [];
    for (let i = 0; i <= 30; i++) { const a = (i / 30) * 1.75; prof.push(new THREE.Vector2(Math.sin(a) * 0.8 + 0.001, Math.cos(a) * 0.72)); }
    const cloche = new THREE.LatheGeometry(prof, 72);
    deforme(cloche, (v) => {
      const a = Math.atan2(v.z, v.x), b = Math.max(0, 0.25 - v.y);
      v.y -= Math.abs(Math.sin(a * 8)) * b * 0.35;
    });
    G.add(new THREE.Mesh(cloche, voile(0x7fd8d0, 0.62)));
    const interieur = new THREE.Mesh(cloche, voile(0xffa08a, 0.3));
    interieur.scale.set(0.78, 0.8, 0.78);
    G.add(interieur);
    // la nageuse recroquevillée sous la cloche
    const ombre = new THREE.MeshStandardMaterial({ color: 0x0a1a1c, roughness: 0.6, emissive: 0x09282c, emissiveIntensity: 1 });
    const nag = new THREE.Group();
    const boule = (r, x, y, z, sx, sy, sz) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 16), ombre); m.position.set(x, y, z); m.scale.set(sx || 1, sy || 1, sz || 1); nag.add(m); };
    boule(0.13, 0, 0.18, 0.1, 0.92, 1.1, 1); boule(0.15, 0, -0.06, -0.04, 1, 1.35, 0.8);
    boule(0.13, 0, -0.26, 0, 1.15, 0.9, 1);
    for (const s of [-1, 1]) {
      segment(V(s * 0.13, 0.04, 0), V(s * 0.16, -0.14, 0.2), 0.042, 0.034, ombre, nag);
      segment(V(s * 0.16, -0.14, 0.2), V(-s * 0.05, -0.05, 0.27), 0.034, 0.026, ombre, nag);
      segment(V(s * 0.08, -0.28, 0.04), V(s * 0.1, -0.1, 0.24), 0.065, 0.05, ombre, nag);
      segment(V(s * 0.1, -0.1, 0.24), V(s * 0.06, -0.42, 0.12), 0.048, 0.032, ombre, nag);
    }
    const masque = visage();
    masque.scale.setScalar(1.12); masque.position.set(0, 0.17, 0.155);
    nag.add(masque);
    nag.position.y = 0.12;
    G.add(nag);
    // tentacules et bras oraux
    const fil = voile(0x9be6dc, 0.5, true), dentelle = voile(0xff8c74, 0.42, true), rnd = hasard(19);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * 6.283, l = 2.2 + rnd() * 2.4, g = new THREE.CylinderGeometry(0.011, 0.003, l, 5, 34, true);
      g.translate(Math.cos(a) * 0.76, -l / 2 - 0.12, Math.sin(a) * 0.76);
      G.add(new THREE.Mesh(g, fil));
    }
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * 6.283 + 0.4, l = 1.9 + rnd(), g = new THREE.PlaneGeometry(0.3, l, 10, 40);
      g.translate(0, -l / 2 - 0.2, 0);
      deforme(g, (v) => { v.z += Math.sin(v.x * 40 + v.y * 9) * 0.05; v.x *= 1 + Math.sin(v.y * 6 + i) * 0.35; });
      g.rotateY(a); g.translate(Math.cos(a) * 0.17, 0, Math.sin(a) * 0.17);
      G.add(new THREE.Mesh(g, dentelle));
    }
    G.traverse((m) => { m.frustumCulled = false; });
    let temps = 0;
    return {
      objet: G, u,
      pose() {},
      avance() { return false; },
      anime(t, dt, allure) {
        temps = dt === undefined ? t : temps + dt * (1 + (allure || 0) * 1.5);
        u.t.value = temps;
        nag.rotation.y = Math.sin(t * 0.3) * 0.25;
        nag.position.y = 0.12 + Math.sin(t * 1.7) * 0.03;
      },
      peur(k, t) { u.k.value = k; nag.rotation.y = 0; masque.position.z = 0.155 + k * 0.1; masque.scale.setScalar(1.12 + k * 1.1 + Math.sin(t * 40) * 0.06); },
    };
  }

  window.Creatures = { scaphandre, TENUES, POSES, articuler, vive, baudroie, crabe, meduse, visage, maille, tube, segment, deforme, hasard, V };
})();
