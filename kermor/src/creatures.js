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
    ebloui: { t: [0.3, 0.42, 0.22], b: [[-1.3, -0.22, 1.75], [-1.0, -0.12, 1.95]], c: [-0.2, 0.12], j: [-0.3, 0.3, 0.22, 0.12] },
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

  // --- Octave : le poulpe de l'orgue -----------------------------------------
  // Le manteau et la tête sont numérisés. Les huit bras sont des courbes, recalculées à
  // chaque image, que suit une chaîne d'os ; leur face à ventouses regarde ce qu'ils touchent.
  function pieuvre() {
    const NB = 8, NO = 13, LO = 0.2, G = new THREE.Group(), corps = new THREE.Group(), m = Modeles.creer('poulpe', { roughness: 0.4, side: THREE.DoubleSide }), os = m.os, rnd = hasard(57); G.add(corps); corps.add(m.objet);
    const rayon = (u) => 0.074 * Math.pow(1 - u, 0.9) + 0.007, doux = (a, b, x) => { const q = Math.max(0, Math.min(1, (x - a) / (b - a))); return q * q * (3 - 2 * q); };
    // la peau : brune et tachetée dessus, pâle dessous ; la bande du bas sert aux ventouses
    const peau = Tex.dessin(512, 256, (c, w, h) => {
      const im = c.createImageData(w, h), d = im.data, brun = [118, 74, 45], pale = [205, 168, 146], rose = [226, 178, 160], fond = [58, 30, 26];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const v = 1 - y / h, i = (y * w + x) * 4; let r;
        if (v < 0.2) { const k = v < 0.09 ? doux(0.02, 0.09, v) : 1; r = fond.map((q, j) => q + (rose[j] - q) * k); if (v > 0.12) { const k2 = doux(0.12, 0.2, v); r = r.map((q, j) => q + (pale[j] - q) * k2); } }
        else { const a = (v - 0.2) / 0.8, dos = doux(0.16, 0.34, a) * (1 - doux(0.66, 0.84, a)), t = Tex.champ('a', x * 1.3, y * 1.3), g = Tex.champ('a', x * 5 + 90, y * 5 + 40), h2 = Tex.champ('a', x * 2.3 + 300, y * 3.1 + 70), k = 0.42 + t * 1.05 - (g > 0.58 ? 0.34 * dos : 0), cl = doux(0.6, 0.7, h2) * dos * 0.55; r = pale.map((q, j) => { const w = q + (brun[j] - q) * dos; return (w + (q - w) * cl) * k; }); if (g < 0.3) r[0] += 22 * dos; }
        d[i] = r[0]; d[i + 1] = r[1]; d[i + 2] = r[2]; d[i + 3] = 255;
      }
      c.putImageData(im, 0, 0);
    }, { roughness: 0.36, metalness: 0, side: THREE.DoubleSide }); peau.map.wrapS = THREE.RepeatWrapping; { const n = Tex.mat('peau', 6, 1).normalMap; if (n) { peau.normalMap = n; peau.normalScale = new THREE.Vector2(0.5, 0.5); } }
    // les huit bras d'un seul tenant
    const P = [], N = [], U = [], J = [], W = [], X = [], X2 = [], seg = 3, R = (NO - 1) * seg, C = 10;
    const som = (a, x, y, z, nx, ny, nz, u, v) => { const f = Math.min(NO - 1.001, Math.max(0, y / LO)), b = Math.floor(f); P.push(x, y, z); N.push(nx, ny, nz); U.push(u, v); J.push(a * NO + b, a * NO + b + 1, 0, 0); W.push(1 - (f - b), f - b, 0, 0); return P.length / 3 - 1; };
    for (let a = 0; a < NB; a++) {
      const b0 = P.length / 3, lng = (NO - 1) * LO;
      for (let i = 0; i <= R; i++) for (let c = 0; c <= C; c++) { const u = i / R, r = rayon(u) * (i === R ? 0.2 : 1), th = (c / C) * 6.2832, co = Math.cos(th), si = Math.sin(th); som(a, si * r, u * lng, co * r * (co > 0 ? 0.7 : 1), si, 0.03, co, u * 3 + a * 0.37, 0.2 + (0.8 * c) / C); }
      for (let i = 0; i < R; i++) for (let c = 0; c < C; c++) { const q = b0 + i * (C + 1) + c; X.push(q, q + 1, q + C + 1, q + 1, q + C + 2, q + C + 1); }
      for (let k = 0; k < 44; k++) { // deux rangs de ventouses en quinconce
        const u = 0.03 + 0.93 * Math.pow(k / 44, 0.86), r = rayon(u), s = k % 2 ? 1 : -1, rs = r * 0.42, cx = s * r * 0.44, cy = u * lng, cz = r * 0.6, n = 12, q = P.length / 3;
        for (const [ra, z, nr, nz, v] of [[0.66, 0, 1, 0.1, 0.17], [1, 0.52, 0.8, 0.6, 0.13], [0.8, 0.66, -0.2, 0.98, 0.1], [0.45, 0.4, -0.75, 0.66, 0.05]]) for (let c = 0; c < n; c++) { const th = (c / n) * 6.2832, co = Math.cos(th), si = Math.sin(th); som(a, cx + co * rs * ra, cy + si * rs * ra, cz + rs * z, co * nr, si * nr, nz, u * 3, v); }
        const o = som(a, cx, cy, cz + rs * 0.22, 0, 0, 1, u * 3, 0.012);
        for (let c = 0; c < n; c++) { const e = (c + 1) % n; for (let l = 0; l < 3; l++) { const w = q + l * n; X2.push(w + c, w + e, w + n + c, w + e, w + n + e, w + n + c); } X2.push(q + 3 * n + c, q + 3 * n + e, o); }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(J, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W, 4)); g.setIndex(X.concat(X2)); g.addGroup(0, X.length, 0); g.addGroup(X.length, X2.length, 1);
    const ventouse = new THREE.MeshStandardMaterial({ map: peau.map, roughness: 0.28, side: THREE.DoubleSide }), bras = new THREE.SkinnedMesh(g, [peau, ventouse]), chaine = [], inv = []; bras.castShadow = bras.receiveShadow = true; bras.frustumCulled = false;
    for (let a = 0; a < NB; a++) for (let j = 0; j < NO; j++) { const b = new THREE.Bone(); G.add(b); chaine.push(b); inv.push(new THREE.Matrix4().makeTranslation(0, -j * LO, 0)); }
    G.add(bras); bras.bind(new THREE.Skeleton(chaine, inv), new THREE.Matrix4());
    // sous la couronne : la bouche et son bec
    const chair = new THREE.MeshStandardMaterial({ color: 0x6e3a31, roughness: 0.34, side: THREE.DoubleSide }), corne = new THREE.MeshStandardMaterial({ color: 0x120c0a, roughness: 0.22 });
    const bouche = new THREE.Group(); bouche.position.y = 0.05; corps.add(bouche);
    const lev = maille(deforme(new THREE.SphereGeometry(0.17, 64, 26, 0, 6.2832, 0, 1.5), (v) => { const a = Math.atan2(v.z, v.x), l = Math.hypot(v.x, v.z), pli = Math.sin(a * 13 + Math.sin(a * 3) * 0.8); v.y = -0.02 - 0.062 * Math.exp(-Math.pow((l - 0.062) / 0.021, 2)) - 0.02 * Math.exp(-Math.pow((l - 0.115) / 0.02, 2)) + pli * 0.007 * Math.min(1, l * 12) + (l < 0.04 ? 0.05 * (1 - l / 0.04) : 0); }), chair, 0, 0, 0, bouche); lev.castShadow = false;
    const gorge = maille(new THREE.CircleGeometry(0.052, 28), new THREE.MeshBasicMaterial({ color: 0x050202, side: THREE.DoubleSide }), 0, -0.035, 0, bouche); gorge.rotation.x = Math.PI / 2; gorge.castShadow = false;
    const voile = maille(new THREE.LatheGeometry([[0.26, -0.03], [0.24, 0.035], [0.19, 0.1], [0.14, 0.2], [0.09, 0.32], [0.05, 0.36], [0.0, 0.33]].map((q) => new THREE.Vector2(q[0], q[1])), 40), peau, 0, 0, 0, G); voile.geometry.attributes.position.setUsage(THREE.DynamicDrawUsage); { const q = voile.geometry.attributes.position, uv = voile.geometry.attributes.uv; for (let i = 0; i < q.count; i++) { const an = Math.atan2(q.getX(i), q.getZ(i)), k = 1 - 0.16 * Math.pow(Math.abs(Math.sin(an * 4)), 0.7); q.setX(i, q.getX(i) * k); q.setZ(i, q.getZ(i) * k); uv.setXY(i, uv.getX(i) * 4, 0.5 + 0.12 * Math.sin(an * 3)); } voile.geometry.computeVertexNormals(); }
    // deux demi-becs crochus, comme ceux d'un perroquet
    const becs = [-1, 1].map((s) => { const q = s < 0 ? 1 : 0.8, b = maille(deforme(new THREE.SphereGeometry(0.036, 22, 16, 0, Math.PI), (v) => { const x = v.x / 0.036, y = v.y / 0.036, z = v.z / 0.036, k = Math.max(0, (1 - y) / 2); v.set(x * 0.03 * q * (1.05 - 0.75 * k * k), y * 0.045 * q - 0.012 * k, s * (z * 0.034 * q * (1.1 - 0.7 * k)) - s * 0.02 * k * k); }), corne, 0, -0.058, s * 0.004, bouche); b.castShadow = false; return b; });
    // des yeux d'or à la pupille couchée
    const iris = Tex.dessin(128, 64, (c, w, h) => { c.fillStyle = '#b8862c'; c.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(${90 + rnd() * 120 | 0},${50 + rnd() * 70 | 0},10,.35)`; c.fillRect(rnd() * w, rnd() * h, 3 + rnd() * 6, 1.4); } c.fillStyle = '#050302'; c.beginPath(); c.ellipse(w / 4, h / 2, 13, 4.6, 0, 0, 7); c.fill(); }, { roughness: 0.08, emissive: 0xffffff, emissiveIntensity: 0.1 }); iris.emissiveMap = iris.map;
    const yeux = [-1, 1].map((s) => { const y = maille(new THREE.SphereGeometry(0.031, 22, 16), iris, s * 0.121, 0.425, 0.082, corps); y.rotation.y = s > 0 ? 0 : Math.PI; y.castShadow = false; return y; });

    // la membrane qui relie les bras près de la bouche
    const MA = 6, MR = 7, toile = new THREE.Mesh(new THREE.BufferGeometry(), peau), tp = new Float32Array(NB * (MA + 1) * (MR + 1) * 3), tu = [], ti = []; toile.castShadow = toile.receiveShadow = true; toile.frustumCulled = false; G.add(toile);
    for (let a = 0; a < NB; a++) for (let i = 0; i <= MA; i++) for (let j = 0; j <= MR; j++) { tu.push((a + i / MA) * 0.4, 0.27 + 0.05 * Math.sin(i * 2 + j)); if (i < MA && j < MR) { const q = (a * (MA + 1) + i) * (MR + 1) + j; ti.push(q, q + 1, q + MR + 1, q + 1, q + MR + 2, q + MR + 1); } }
    toile.geometry.setAttribute('position', new THREE.BufferAttribute(tp, 3).setUsage(THREE.DynamicDrawUsage)); toile.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(tu, 2)); toile.geometry.setIndex(ti);
    const PA = V(), PB = V(), sur = (a, s, v) => { const f = s * (NO - 1), j = Math.min(NO - 2, Math.floor(f)); return v.lerpVectors(cur[a * NO + j], cur[a * NO + j + 1], f - j); };
    function tendre() { let q = 0; for (let a = 0; a < NB; a++) for (let i = 0; i <= MA; i++) for (let j = 0; j <= MR; j++) { const u = i / MA, s = (j / MR) * (0.25 - 0.13 * Math.pow(Math.max(0, Math.sin(u * 3.1416)), 0.7)); sur(a, s, PA); sur((a + 1) % NB, s, PB); PA.lerp(PB, u); tp[q++] = PA.x; tp[q++] = PA.y; tp[q++] = PA.z; } toile.geometry.attributes.position.needsUpdate = true; toile.geometry.computeVertexNormals(); }

    let nom = 'dort', opt = {}, vu = -9, humeur = 0; const cur = [], cib = V(), nv = V(), b0 = V(), d0 = V(), tg = V(), xx = V(), zz = V(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), T1 = V(); for (let i = 0; i < NB * NO; i++) cur.push(V());
    const COULEUR = [new THREE.Color(1, 1, 1), new THREE.Color(0.7, 0.37, 0.31)], teinte = new THREE.Color();
    // Où passe le bras a, à la fraction s de sa longueur : écrit le point (cib) et le côté des ventouses (nv).
    const POSE = {
      dort(a, s, t) {
        const th = ((a + 0.5) / NB) * 6.2832, cote = Math.sin(th) > 0 ? 1 : -1, avant = a === 0 || a === 7;
        if (avant) { // deux bras pendent devant le buffet, le bout enroulé
          const l = s * 2.1, z0 = 0.34 + 0.05 * Math.sin(a * 3), bas = Math.max(0, l - z0 - 0.14); cib.set(cote * (0.16 + 0.24 * s + 0.05 * Math.sin(s * 7 + a)), 0.05 - bas * 0.62, Math.min(z0, l * 0.9 + 0.1) + 0.06 * Math.sin(bas * 5));
          if (s > 0.72) { const q = (s - 0.72) / 0.28, r = 0.13 * (1 - q * 0.72), f = q * 7.4; cib.x += cote * (0.13 - Math.cos(f) * r); cib.y += -Math.sin(f) * r + q * 0.34; nv.set(cote * Math.cos(f), Math.sin(f), 0); } else nv.set(0, -0.3, -1); cib.z += Math.sin(t * 0.5 + a + s * 3) * 0.012; return;
        }
        const p = opt.tuyaux[a - 1], s0 = 0.27; // [x, z, rayon, bas, montée, tours]
        const r = p[2] + rayon(s) * 0.86, f0 = Math.atan2(-p[0], -p[1]) + cote * 0.5;
        if (s < s0) { const q = s / s0, ex = p[0] + Math.sin(f0) * r, ez = p[1] + Math.cos(f0) * r; cib.set(ex * q, 0.04 + (p[3] - 0.04) * q + 0.12 * Math.sin(q * 3.1416), ez * q); nv.set(-ex * 0.2, -1, -ez * 0.2); }
        else { const q = (s - s0) / (1 - s0), f = f0 + cote * p[5] * 6.2832 * q; cib.set(p[0] + Math.sin(f) * r, p[3] + p[4] * q + Math.sin(t * 0.45 + a * 1.7) * 0.012 * q, p[1] + Math.cos(f) * r); nv.set(-Math.sin(f), 0, -Math.cos(f)); }
      },
      nage(a, s, t) {
        const th = ((a + 0.5) / NB) * 6.2832, puls = 0.5 + 0.5 * Math.sin(t * 2.3 - s * 2.4), e = 0.15 + (0.1 + 0.36 * puls) * Math.sin(Math.min(1, s * 1.15) * 2.6); cib.set(Math.sin(th) * e + Math.sin(t * 1.7 + a - s * 5) * 0.06 * s, -s * (2.3 - 0.35 * puls), Math.cos(th) * e + Math.cos(t * 1.4 + a * 2 - s * 5) * 0.06 * s); nv.set(-Math.sin(th), 0, -Math.cos(th));
      },
      // plaqué contre une vitre (plan z = opt.z), la bouche tournée vers celui qui regarde
      vitre(a, s, t) {
        const w = Math.sin(t * 0.55 + a * 1.9), th = ((a + 0.5) / NB) * 6.2832 + (opt.tour || 0) + 0.5 * s * w + 1.7 * Math.pow(s, 2.4) * (a % 2 ? 1 : -1), r = 0.13 + (1.0 + 0.1 * Math.sin(t * 0.8 + a * 2.3)) * Math.pow(s, 0.9) * (1 - 0.28 * s); cib.set(Math.sin(th) * r, Math.cos(th) * r - 0.05 * s, opt.z * doux(0, 0.2, s) - rayon(s) * 0.7); nv.set(0, 0, 1);
      },
      // des bras qui sortent d'un trou du sol, retombent et tâtonnent ; opt.k : jusqu'où ils sont sortis
      bonde(a, s, t) {
        const l = s * 2.4 - 2.45 * (1 - opt.k), th = ((a + 0.5) / NB) * 6.2832 + 0.45 * Math.sin(t * 0.6 + a * 2.1) * Math.max(0, l), A = 0.3 + 0.17 * ((a * 5) % 4) + 0.05 * Math.sin(t * 0.9 + a), f = Math.max(0, l) / A, r = rayon(s); let e = 0.13, y = l;
        if (l > 0) { if (f < 2.75) { e = 0.13 + A * (1 - Math.cos(f)); y = A * Math.sin(f) + r; } else { e = 0.13 + A * 1.924 + (l - 2.75 * A) * 0.9; y = Math.max(r, A * 0.38 - (l - 2.75 * A) * 0.8); } y += Math.max(0, Math.sin(t * 1.6 + a * 2.4 - s * 4)) * 0.16 * s * s; }
        { const q = Math.max(0, (s - 0.7) / 0.3), c = q * q * 0.34 * (a % 3 ? 1 : 1.6), v = th + 1.57; e -= q * 0.1; y += c * (0.5 + 0.5 * Math.sin(t * 1.1 + a)); cib.set(Math.sin(th) * e + Math.sin(v) * c * (a % 2 ? 1 : -1), y, Math.cos(th) * e + Math.cos(v) * c * (a % 2 ? 1 : -1)); } nv.set(Math.sin(th) * Math.max(0.1, Math.sin(f)), -Math.max(0.2, -Math.cos(f)), Math.cos(th) * Math.max(0.1, Math.sin(f)));
      },
      attaque(a, s, t) {
        const q = opt.k, v = ((a * 5) % 8) / 8, th = ((a + 0.5) / NB) * 6.2832 + (0.5 + 0.9 * v) * s * s * (a % 2 ? 1 : -1) + 0.3 * s * Math.sin(t * (6 + v * 4) + a * 2), bou = Math.max(0, (s - 0.62) / 0.38), en = 2.9 * bou * bou, r = 0.13 + (0.72 + 0.34 * v - 0.2 * q) * Math.sin(Math.min(1, s * 1.3) * 1.75) * (1 - (0.35 + 0.3 * v) * q * s * s) - 0.16 * bou * (1 - Math.cos(en));
        cib.set(Math.sin(th) * r * 1.3, Math.cos(th) * r + Math.sin(t * 11 + a * 2) * 0.03 * s, 0.06 + s * (0.25 + (0.7 + 0.55 * v) * q) + 0.12 * Math.sin(s * 5 + a * 1.7) * s + 0.16 * Math.sin(en) * bou); nv.set(-Math.sin(th) * 0.55, -Math.cos(th) * 0.55, 0.85);
      },
    };
    const api = {
      objet: G, pose(n, o) { if (o) opt = Object.assign({ k: 0 }, o); else if (n !== nom) opt = { k: 0 }; nom = n; }, avance() { return false; },
      anime(t, dt) {
        const neuf = dt === undefined || t - vu > 0.3 || t < vu, k = neuf ? 1 : 1 - Math.exp(-dt * 3.2), eveil = nom === 'dort' ? 0 : 1; vu = t; humeur += (eveil - humeur) * (neuf ? 1 : Math.min(1, dt * 0.9)); teinte.copy(COULEUR[0]).lerp(COULEUR[1], humeur); m.mat.color.copy(teinte); peau.color.copy(teinte); ventouse.color.copy(teinte).lerp(COULEUR[0], 0.35);
        const face = nom === 'vitre' || nom === 'attaque'; corps.visible = nom !== 'bonde'; voile.visible = !corps.visible; toile.visible = corps.visible; if (voile.visible) { const q = Math.min(1, opt.k * 1.6), b = 1 + 0.05 * Math.sin(t * 2.6); voile.scale.set(q * b, q * (1.08 - 0.08 * b), q * b); }
        Q.setFromEuler(E.set(face ? -Math.PI / 2 : nom === 'dort' ? -0.12 : 0, 0, nom === 'dort' ? 0.16 + Math.sin(t * 0.4) * 0.015 : 0)); if (neuf) corps.quaternion.copy(Q); else corps.quaternion.slerp(Q, k); corps.position.set(0, nom === 'dort' ? 0.03 : 0, 0);
        const sou = Math.sin(t * (eveil ? 2.6 : 0.9)), gon = 1 + sou * (eveil ? 0.075 : 0.05); os.manteau.scale.set(gon, 1, gon); os.manteau.rotation.set(nom === 'dort' ? -0.16 : 0, 0, nom === 'dort' ? 0.42 : Math.sin(t * 1.1) * 0.08); os.pointe.rotation.set(0, 0, nom === 'dort' ? 0.4 + sou * 0.03 : Math.sin(t * 1.1 - 0.7) * 0.12);
        const ouv = eveil ? 1 : 0.16; yeux.forEach((y) => (y.scale.y += (ouv - y.scale.y) * (neuf ? 1 : Math.min(1, dt * 2)))); iris.emissiveIntensity = 0.05 + 0.5 * humeur;
        becs.forEach((b, i) => { b.position.z = (i ? -1 : 1) * (0.02 + (eveil ? 0.012 * (1 + Math.sin(t * 5)) : 0)); });
        for (let a = 0; a < NB; a++) {
          const th = ((a + 0.5) / NB) * 6.2832; b0.set(Math.sin(th) * 0.13, 0.045, Math.cos(th) * 0.15).applyQuaternion(corps.quaternion).add(corps.position); d0.set(Math.sin(th) * 0.8, -0.6, Math.cos(th) * 0.8).applyQuaternion(corps.quaternion);
          for (let j = 0; j < NO; j++) { const s = j / (NO - 1), c = cur[a * NO + j]; POSE[nom](a, s, t); if (nom !== 'bonde' && s < 0.3) { const q = doux(0, 0.3, s); T1.copy(b0).addScaledVector(d0, s * 1.5); cib.lerpVectors(T1, cib, q); } c.lerp(cib, neuf ? 1 : 1 - Math.exp(-dt * (nom === 'attaque' ? 30 : 7.5 - 4.4 * s))); }
          for (let j = 0; j < NO; j++) {
            const i = a * NO + j, c = cur[i], b = chaine[i]; tg.copy(cur[a * NO + Math.min(NO - 1, j + 1)]).sub(cur[a * NO + Math.max(0, j - 1)]); if (tg.lengthSq() < 1e-8) tg.set(0, 1, 0); tg.normalize();
            POSE[nom](a, j / (NO - 1), t); zz.copy(nv).addScaledVector(tg, -nv.dot(tg)); if (zz.lengthSq() < 1e-4) zz.set(tg.z, 0, -tg.x).addScaledVector(tg, 0.001); zz.normalize(); xx.crossVectors(tg, zz); b.position.copy(c); b.quaternion.setFromRotationMatrix(M.makeBasis(xx, tg, zz));
          }
        }
        if (toile.visible) tendre();
      },
      peur(k, t) { opt.k = k; becs.forEach((b, i) => { b.position.z = (i ? -1 : 1) * (0.022 + 0.03 * Math.max(0, Math.sin(t * 26))); }); },
    };
    opt = { tuyaux: [[0.8, -0.3, 0.07, 0.3, 0.8, 1.6], [0.5, -0.3, 0.07, 0.3, 0.7, 1.6], [0.25, -0.3, 0.06, 0.3, 0.6, 1.6], [-0.25, -0.3, 0.06, 0.3, 0.6, 1.6], [-0.5, -0.3, 0.07, 0.3, 0.7, 1.6], [-0.8, -0.3, 0.07, 0.3, 0.8, 1.6]] }; api.anime(0);
    return api;
  }

  // --- étoiles de mer ---------------------------------------------------------
  // On les voit de dessous, collées à l'objectif : la bouche, cinq gouttières et des
  // centaines de petits pieds à ventouse. Rayon 1, à plat dans le plan xy, face à +z.
  const etoiles = { u: { value: 0 }, geo: null, os: null, mats: [] };
  function geoEtoile() {
    const NB = 6, Y0 = 0.24, PASY = 0.14, P = [], N = [], U = [], J = [], W = [], X = [], F = [], rnd = hasard(4177), T36 = Math.tan(Math.PI / 5);
    const large = (y) => 0.175 * Math.pow(Math.max(0, 1 - y), 0.62) + 0.028 + 0.11 * Math.exp(-y / 0.17), haut = (y) => 0.115 * Math.pow(Math.max(0, 1 - y), 0.7) + 0.022;
    const som = (a, x, y, z, nx, ny, nz, u, v, h, ph) => {
      const t = a * 1.2566, c = Math.cos(t), s = Math.sin(t), f = (y - Y0) / PASY, b = Math.max(0, Math.min(NB - 1, Math.floor(f))), k = Math.max(0, Math.min(1, f - b));
      P.push(x * c - y * s, x * s + y * c, z); N.push(nx * c - ny * s, nx * s + ny * c, nz); U.push(u, v); F.push(h || 0, ph || 0);
      if (f < 0) { J.push(0, 0, 0, 0); W.push(1, 0, 0, 0); } else { J.push(1 + a * NB + b, 1 + a * NB + Math.min(NB - 1, b + 1), 0, 0); W.push(1 - k, k, 0, 0); }
      return P.length / 3 - 1;
    };
    // la peau du dessous : bombée au bord, creusée au milieu
    const dessous = (y, q) => { const h = haut(y), g = Math.exp(-Math.pow(q / 0.2, 2)); return h * (0.34 * Math.sqrt(Math.max(0, 1 - q * q)) - 0.42 * g * Math.min(1, y / 0.1)); };
    const L = 30, C = 22;
    for (let a = 0; a < 5; a++) {
      const o = P.length / 3;
      for (let i = 0; i <= L; i++) {
        const y = Math.pow(i / L, 0.9), w = Math.min(large(y), y * T36 + 0.0005) * (i === L ? 0.25 : 1), h = haut(y), cop = y * T36 < large(y);
        for (let j = 0; j <= C; j++) { // j : 0..C/2 dessous, puis le dos
          const f = j / C, bas = f <= 0.5, q = bas ? -1 + 4 * f : 1 - 4 * (f - 0.5), z = bas ? dessous(y, q) + (cop ? h * 0.12 : 0) : -h * Math.sqrt(Math.max(0, 1 - q * q)) * 1.1, e = 0.02, dz = bas ? (dessous(y, Math.min(1, q + e)) - dessous(y, Math.max(-1, q - e))) / (2 * e * w + 1e-4) : 0;
          const nx = bas ? -dz * 0.8 : q, nz = bas ? 1 : -Math.sqrt(Math.max(0.05, 1 - q * q)), l = Math.hypot(nx, nz); som(a, q * w, y, z, nx / l, 0, nz / l, y, bas ? 0.02 + 0.46 * (q + 1) / 2 : 0.52 + 0.46 * (1 - q) / 2);
        }
      }
      for (let i = 0; i < L; i++) for (let j = 0; j < C; j++) { const q = o + i * (C + 1) + j; X.push(q, q + 1, q + C + 1, q + 1, q + C + 2, q + C + 1); }
    }
    const nPeau = X.length;
    // piquants du bord et du bras
    const cone = (a, x, y, z, dx, dy, dz, r, h) => { const l = Math.hypot(dx, dy, dz), d = [dx / l, dy / l, dz / l], u = Math.abs(d[2]) < 0.9 ? [d[1], -d[0], 0] : [1, 0, 0], ul = Math.hypot(...u), e = u.map((q) => q / ul), g = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]], b = P.length / 3, n = 5; for (const [k, s] of [[0, 1], [0.72, 0.8]]) for (let i = 0; i < n; i++) { const t = (i / n) * 6.2832, c = Math.cos(t), si = Math.sin(t), v = [0, 1, 2].map((m) => e[m] * c + g[m] * si); som(a, x + d[0] * h * k + v[0] * r * s, y + d[1] * h * k + v[1] * r * s, z + d[2] * h * k + v[2] * r * s, v[0], v[1], v[2], y, 0.485 + k * 0.02); } const p = som(a, x + d[0] * h, y + d[1] * h, z + d[2] * h, d[0], d[1], d[2], y, 0.505); for (let i = 0; i < n; i++) { const m = (i + 1) % n; X.push(b + i, b + m, b + n + i, b + m, b + n + m, b + n + i, b + n + i, b + n + m, p); } };
    for (let a = 0; a < 5; a++) for (const c of [-1, 1]) { for (let i = 0; i < 26; i++) { const y = 0.23 + 0.76 * (i / 25), w = large(y), r = 0.011 + 0.006 * (1 - y); cone(a, c * w * 0.94, y, 0.004, c, 0.18 + (rnd() - 0.5) * 0.5, 0.35 + (rnd() - 0.5) * 0.4, r, 0.055 * (1 - 0.45 * y) * (0.8 + rnd() * 0.4)); if (i % 2) cone(a, c * w * 0.74, y, haut(y) * 0.2, c * 0.5, 0.1, 1, r * 0.8, 0.036 * (1 - 0.4 * y)); } for (let i = 0; i < 40; i++) { const y = 0.1 + 0.87 * (i / 39), w = Math.min(large(y), y * T36); cone(a, c * w * 0.33, y, haut(y) * 0.2, -c * 0.45, 0, 1, 0.0065, 0.034 * (1 - 0.4 * y)); } }
    // les pieds : quatre rangs par bras, une ventouse au bout, à plat contre le verre
    const nPics = X.length, VERRE = 0.125;
    for (let a = 0; a < 5; a++) for (let i = 0; i < 17; i++) for (const [k, c] of [[0.1, -1], [0.1, 1], [0.24, -1], [0.24, 1]]) {
      const y = 0.09 + 0.87 * ((i + (k > 0.2 ? 0.5 : 0)) / 17.5), w = Math.min(large(y), y * T36), x0 = c * w * k, z0 = -0.012, x1 = c * (w * k * 1.7 + 0.012 + rnd() * 0.03), y1 = y + (rnd() - 0.5) * 0.06, r = 0.0125 * (1 - 0.35 * y), n = 7, ph = rnd() * 6.28, b = P.length / 3, col = [[0, 1.25, 0], [0.8, 0.8, 0.75], [0.95, 1.9, 0.95], [1, 1.75, 1]];
      for (const [q, e, h] of col) for (let j = 0; j < n; j++) { const t = (j / n) * 6.2832, cs = Math.cos(t), sn = Math.sin(t); som(a, x0 + (x1 - x0) * q + cs * r * e, y + (y1 - y) * q + sn * r * e, z0 + (VERRE - z0) * q, q > 0.98 ? 0 : cs, q > 0.98 ? 0 : sn, q > 0.98 ? 1 : 0.15, 0.1 + 0.8 * q, 0.9, h, ph); }
      const m = som(a, x1, y1, VERRE - 0.006, 0, 0, 1, 0.98, 0.9, 1, ph); for (let l = 0; l < col.length - 1; l++) for (let j = 0; j < n; j++) { const e = (j + 1) % n, q = b + l * n; X.push(q + j, q + e, q + n + j, q + e, q + n + e, q + n + j); } for (let j = 0; j < n; j++) X.push(b + 3 * n + j, b + 3 * n + ((j + 1) % n), m);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('pied', new THREE.Float32BufferAttribute(F, 2)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(J, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W, 4)); g.setIndex(X); g.addGroup(0, nPics, 0); g.addGroup(nPics, X.length - nPics, 1);
    etoiles.geo = g; etoiles.os = { NB, Y0, PASY };
    // les trois robes : l'orangée, la violette, l'épineuse verte
    const vagues = (m) => { m.onBeforeCompile = (s) => { s.uniforms.uE = etoiles.u; s.vertexShader = 'attribute vec2 pied; uniform float uE;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nif (pied.y > 0.) { float q = pied.x * pied.x; transformed.xy += vec2(sin(uE * 1.9 + pied.y), cos(uE * 1.5 + pied.y * 1.7)) * .02 * q; transformed.z -= .035 * q * smoothstep(.72, 1., sin(uE * 1.1 + pied.y * 3.)); }'); }; return m; };
    const lu = (d) => { d.emissive = new THREE.Color(0xffffff); d.emissiveMap = d.map; d.emissiveIntensity = 0.2; return d; };
    for (const [dos, ventre, creux] of [[[176, 74, 30], [236, 178, 116], [150, 72, 58]], [[104, 44, 84], [214, 158, 170], [112, 48, 78]], [[84, 92, 62], [206, 194, 150], [120, 86, 74]]]) {
      const m = Tex.dessin(512, 512, (c, w, h) => {
        const im = c.createImageData(w, h), d = im.data;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const v = 1 - y / h, u = x / w, i = (y * w + x) * 4, t = Tex.champ('a', x * 1.6, y * 1.6), g = Tex.champ('a', x * 6 + 70, y * 6 + 20); let r;
          if (v < 0.5) { const q = Math.abs((v - 0.02) / 0.46 * 2 - 1), k = Math.exp(-Math.pow(q / 0.24, 2)), pl = 0.86 + 0.14 * Math.cos(u * 170) * (1 - k), b = Math.pow(Math.max(0, q - 0.72) / 0.28, 1.5) * 0.55; r = ventre.map((s, j) => ((s + (creux[j] - s) * k) * (1 - b) + dos[j] * b) * pl * (0.72 + t * 0.5)); }
          else if (v > 0.86) r = [232 + 20 * u, 196 + 44 * u, 158 + 70 * u].map((s) => s * (u > 0.95 ? 0.78 : 0.94));
          else { const cl = g > 0.6 ? 0.55 : 0; r = dos.map((s, j) => (s + (ventre[j] - s) * cl) * (0.62 + t * 0.7)); }
          d[i] = r[0]; d[i + 1] = r[1]; d[i + 2] = r[2]; d[i + 3] = 255;
        }
        c.putImageData(im, 0, 0);
      }, { roughness: 0.46, metalness: 0, side: THREE.DoubleSide });
      const nm = Tex.mat('peau', 5, 5).normalMap; if (nm) { m.normalMap = nm; m.normalScale = new THREE.Vector2(0.7, 0.7); }
      const pd = new THREE.MeshStandardMaterial({ map: m.map, roughness: 0.2 }); etoiles.mats.push([lu(m), vagues(lu(pd))]);
    }
  }
  function etoile() {
    if (!etoiles.geo) geoEtoile(); const { NB, Y0, PASY } = etoiles.os, G = new THREE.Group(), tronc = new THREE.Bone(), os = [tronc], bras = [];
    for (let a = 0; a < 5; a++) { const l = []; let p = tronc; for (let j = 0; j < NB; j++) { const b = new THREE.Bone(); if (j) b.position.y = PASY; else { const t = a * 1.2566; b.position.set(-Math.sin(t) * Y0, Math.cos(t) * Y0, 0); b.rotation.z = t; } p.add(b); p = b; os.push(b); l.push(b); } bras.push(l); }
    const m = new THREE.SkinnedMesh(etoiles.geo, etoiles.mats[0]); m.add(tronc); m.updateMatrixWorld(true); m.bind(new THREE.Skeleton(os), new THREE.Matrix4()); m.frustumCulled = false; G.add(m); const lev = [0, 0, 0, 0, 0];
    return {
      objet: G, robe(i) { m.material = etoiles.mats[((i % 3) + 3) % 3]; },
      // marche : elle rampe ; leves : combien de bras ont lâché ; chute : elle tombe, tous bras recroquevillés
      anime(t, dt, o) {
        etoiles.u.value = t; for (let a = 0; a < 5; a++) {
          const but = o.chute ? 1 : a * 2 % 5 < o.leves ? 0.62 + 0.12 * Math.sin(t * 2.3 + a) : 0; lev[a] += (but - lev[a]) * Math.min(1, dt * (o.chute ? 14 : 8)); const ph = a * 1.9 + o.graine;
          for (let j = 0; j < NB; j++) { const k = (j + 1) / NB, z = (Math.sin(t * (o.marche ? 2.1 : 0.5) - j * 0.75 + ph) * (o.marche ? 0.11 : 0.075) + Math.sin(t * 0.23 + ph * 2) * 0.06) * k, b = bras[a][j]; b.rotation.z = (j ? 0 : a * 1.2566) + z; b.rotation.x = -lev[a] * (0.22 + 0.42 * k) - (j === NB - 1 ? 0.22 + 0.2 * Math.sin(t * 0.8 + ph) : 0) - (o.coup || 0) * 0.16 * Math.sin(t * 38 + a); }
        }
      },
    };
  }

  // Un rai de lumière vers +z : un cône creux, plus clair de face que de profil. « f » règle sa force.
  function faisceau(r, l) {
    const g = new THREE.ConeGeometry(r, l, 26, 1, true); g.translate(0, -l / 2, 0); g.rotateX(-Math.PI / 2);
    return new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { f: { value: 0.16 }, l: { value: l } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'uniform float l; varying float d; varying vec3 n, v; void main(){ d = position.z / l; vec4 m = modelViewMatrix * vec4(position, 1.); v = -m.xyz; n = normalMatrix * normal; gl_Position = projectionMatrix * m; }', fragmentShader: 'uniform float f; varying float d; varying vec3 n, v; void main(){ float k = abs(dot(normalize(n), normalize(v))); gl_FragColor = vec4(vec3(1., .93, .78) * f * k * k * (1. - d) * (1. - d), 1.); }' }));
  }

  window.Creatures = { faisceau, scaphandre, TENUES, POSES, articuler, vive, baudroie, crabe, meduse, pieuvre, etoile, visage, maille, tube, segment, deforme, hasard, V };
})();
