// Les pensionnaires de Kermor, modélisés en code. Chaque créature expose
// .objet (THREE.Group), .pose(nom), .anime(t, dt, cible) et .peur(k) pour l'attaque.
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

  // Membre en toile plissée, de y=0 vers y=-l.
  function membre(l, r0, r1, plis, mat, parent, g) {
    const rnd = hasard(g || 7), pts = [];
    for (let i = 0; i <= 28; i++) {
      const t = i / 28, r = r0 + (r1 - r0) * t;
      pts.push(new THREE.Vector2(r * (1 + Math.sin(t * Math.PI * 2 * plis * 0.6 + rnd() * 0.5) * 0.026 + (t < 0.08 || t > 0.92 ? 0.03 : 0)), -l * t));
    }
    const geo = new THREE.LatheGeometry(pts.reverse(), 18), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x);
      const k = 1 + Math.sin(a * 2 + y * 23 + (g || 7)) * 0.035 + Math.sin(a * 5 - y * 17) * 0.022 + (Tex.champ('b', a * 80 + 300, y * 420 + 900) - 0.5) * 0.16;
      p.setX(i, x * k); p.setZ(i, z * k);
    }
    geo.computeVertexNormals();
    return maille(geo, mat, 0, 0, 0, parent);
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

  // --- Les scaphandriers de la galerie ----------------------------------------
  // Quatre combinaisons, et dans chaque casque un locataire différent :
  //   anselme  des yeux de coquille Saint-Jacques, tient le volant de la vanne
  //   odile    une anémone, casque émaillé à large vitre, tient une masse
  //   firmin   une murène, trapu, casque à cage, tient une gaffe
  //   barnabe  un seul œil de poulpe, grand, casque de fonte, tient une lanterne
  const TENUES = {
    anselme: { graine: 91, taille: [1, 1, 1], casque: 'rond' },
    odile: { graine: 57, taille: [0.9, 0.97, 0.9], casque: 'email', toile: 0x8fa596, metal: 0xb7c3b6 },
    firmin: { graine: 33, taille: [1.13, 0.87, 1.13], casque: 'cage', toile: 0xb06a3c, metal: 0x7d5236 },
    barnabe: { graine: 74, taille: [0.95, 1.1, 0.95], casque: 'fonte', toile: 0x59697c, metal: 0x4b5557 },
  };
  function scaphandre(opt) {
    const o = Object.assign({ qui: 'anselme' }, opt), tenue = TENUES[o.qui], T = Tex.mat, qui = o.qui; o.graine = o.graine || tenue.graine;
    const toile = T('toile', 2, 2, tenue.toile ? { color: tenue.toile } : undefined);
    const cuivre = qui === 'anselme' ? T('cuivre', 1, 1, { metalness: 0.75 }) : qui === 'odile' ? T('porcelaine', 1, 1, { color: tenue.metal, metalness: 0.15 }) : T('rouille', 1, 1, { color: tenue.metal, metalness: 0.6 });
    const plomb = new THREE.MeshStandardMaterial({ color: 0x4a4d50, metalness: 0.7, roughness: 0.62 });
    const laiton = new THREE.MeshStandardMaterial({ color: 0xa8813f, metalness: 0.85, roughness: 0.38 });
    const noir = new THREE.MeshStandardMaterial({ color: 0x030807, roughness: 0.06, metalness: 0.2 });
    const algue = new THREE.MeshStandardMaterial({ color: 0x1d3a1e, roughness: 0.45, side: THREE.DoubleSide });
    const nacre = new THREE.MeshStandardMaterial({ color: 0xb9b39c, roughness: 0.75 });
    const G = new THREE.Group(), corps = new THREE.Group();
    G.add(corps);
    corps.position.y = 0.98;

    // torse et corselet
    const torse = membre(0.66, 0.27, 0.235, 5, toile, corps, 5);
    torse.position.y = 0.55; torse.scale.set(1, 1, 0.78);
    const cors = maille(new THREE.LatheGeometry([[0.31, -0.05], [0.325, 0], [0.3, 0.06], [0.235, 0.12], [0.18, 0.15], [0.175, 0.2]]
      .map((p) => new THREE.Vector2(p[0], p[1])), 32), cuivre, 0, 0.5, 0, corps);
    cors.scale.z = 0.84;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      maille(new THREE.CylinderGeometry(0.018, 0.018, 0.03, 6), laiton, Math.cos(a) * 0.305, 0.535, Math.sin(a) * 0.255, corps);
    }
    // ceinture de plombs
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.2, b = maille(new THREE.BoxGeometry(0.1, 0.12, 0.05), plomb, Math.cos(a) * 0.255, -0.03, Math.sin(a) * 0.205, corps);
      b.rotation.y = -a + Math.PI / 2;
    }
    const plaque = maille(new THREE.BoxGeometry(0.17, 0.2, 0.035), plomb, 0, 0.29, 0.21, corps);
    plaque.rotation.x = -0.06;

    // casque
    const tete = new THREE.Group();
    tete.position.y = 0.72;
    corps.add(tete);
    maille(new THREE.TorusGeometry(0.185, 0.026, 10, 32), laiton, 0, 0, 0, tete).rotation.x = Math.PI / 2;
    const cas = maille(new THREE.SphereGeometry(0.235, 40, 28), cuivre, 0, 0.17, 0, tete);
    cas.scale.set(1, 1.04, 1.02);
    const hublots = [];
    const hublot = (yaw, pitch, r, grille) => {
      const h = new THREE.Group();
      h.position.y = 0.17;
      h.rotation.set(-pitch, yaw, 0, 'YXZ');
      tete.add(h);
      const d = 0.218;
      const bague = maille(new THREE.CylinderGeometry(r * 1.18, r * 1.32, 0.07, 28, 1, true), laiton, 0, 0, d, h);
      bague.rotation.x = Math.PI / 2;
      maille(new THREE.TorusGeometry(r * 1.14, 0.014, 8, 28), laiton, 0, 0, d + 0.035, h);
      const vit = maille(new THREE.CircleGeometry(r * 1.14, 28), noir, 0, 0, d + 0.012, h);
      if (grille) for (let k = -1; k <= 1; k++) {
        segment(V(k * r * 0.5, -r, d + 0.045), V(k * r * 0.5, r, d + 0.045), 0.006, 0.006, laiton, h, 6);
        segment(V(-r, k * r * 0.5, d + 0.045), V(r, k * r * 0.5, d + 0.045), 0.006, 0.006, laiton, h, 6);
      }
      hublots.push(h);
      return { h, vit, d };
    };
    const face = hublot(0, -0.03, { anselme: 0.112, odile: 0.142, firmin: 0.118, barnabe: 0.098 }[qui], false);
    if (qui !== 'barnabe') { hublot(1.45, 0, 0.075, true); hublot(-1.45, 0, 0.075, true); }
    if (qui !== 'odile') hublot(0, 1.05, 0.06, true);
    if (qui === 'odile') { // casque émaillé : crête et bandeau rouge
      const em = new THREE.MeshStandardMaterial({ color: 0x9c2f25, roughness: 0.35, metalness: 0.1 });
      cas.scale.set(1.02, 1.0, 1.0);
      const cr = maille(new THREE.TorusGeometry(0.245, 0.022, 10, 40, Math.PI), em, 0, 0.17, 0, tete); cr.rotation.y = Math.PI / 2; cr.scale.z = 1.6;
      maille(new THREE.TorusGeometry(0.236, 0.013, 8, 40), em, 0, 0.07, 0, tete).rotation.x = Math.PI / 2;
    } else if (qui === 'firmin') { // cage d'acier autour du casque
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8, q = maille(new THREE.TorusGeometry(0.285, 0.011, 8, 22, Math.PI * 0.62), plomb, 0, 0.17, 0, tete); q.rotation.set(0, a, 0.25); }
      for (const [y, ra] of [[0.1, 0.285], [0.31, 0.25]]) maille(new THREE.TorusGeometry(ra, 0.011, 8, 40), plomb, 0, y, 0, tete).rotation.x = Math.PI / 2;
    } else if (qui === 'barnabe') { // cloche de fonte rivetée, visière basse
      const cl = maille(new THREE.LatheGeometry([[0.262, -0.02], [0.268, 0.06], [0.262, 0.22], [0.235, 0.36], [0.15, 0.46], [0.05, 0.5], [0, 0.5]].map((q) => new THREE.Vector2(q[0], q[1])), 32), cuivre, 0, 0, -0.012, tete); cl.scale.z = 0.94;
      face.h.position.z = 0.036;
      for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; if (Math.cos(a) > 0.86) continue; maille(new THREE.SphereGeometry(0.011, 8, 6), laiton, Math.sin(a) * 0.268, 0.05, Math.cos(a) * 0.252 - 0.012, tete); }
      const vi = maille(new THREE.CylinderGeometry(0.15, 0.16, 0.13, 26, 1, true, -1.1, 2.2), plomb, 0, 0.262, 0.115, tete); vi.rotation.x = 0.38; vi.material = plomb.clone(); vi.material.side = THREE.DoubleSide;
    }
    const sou = maille(new THREE.CylinderGeometry(0.03, 0.03, 0.06, 12), laiton, 0.2, 0.07, 0.11, tete);
    sou.rotation.z = Math.PI / 2;

    // yeux de coquille Saint-Jacques collés à la vitre
    const yeux = [], habitant = { anime() {}, peur() {} };
    if (!o.vide && qui !== 'anselme') Object.assign(habitant, locataire(qui, face));
    if (!o.vide && qui === 'anselme') {
      const rnd = hasard(o.graine || 91);
      const blanc = new THREE.MeshStandardMaterial({ color: 0x0b2a3a, emissive: 0x2f8fc4, emissiveIntensity: 0.8, roughness: 0.12 });
      const iris = new THREE.MeshStandardMaterial({ color: 0x2f6f86, emissive: 0x3fb0cc, emissiveIntensity: 0.55, roughness: 0.2 });
      const pup = new THREE.MeshBasicMaterial({ color: 0x010304 });
      for (let i = 0; i < 17; i++) {
        const a = i * 2.4, rr = Math.sqrt(i / 17) * 0.098, r = 0.011 + rnd() * 0.012;
        const e = new THREE.Group();
        e.position.set(Math.cos(a) * rr, Math.sin(a) * rr, face.d + 0.014);
        const s = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), blanc);
        s.scale.z = 0.6;
        const p = new THREE.Mesh(new THREE.SphereGeometry(r * 0.5, 10, 8), pup);
        p.position.z = r * 0.42;
        const c = new THREE.Mesh(new THREE.TorusGeometry(r * 0.5, r * 0.07, 6, 18), iris);
        c.position.z = r * 0.46;
        p.add(c); c.position.z = r * 0.06;
        e.add(s, p);
        e.userData = { p, r, cl: rnd() * 6, v: 2.5 + rnd() * 4 };
        face.h.add(e);
        yeux.push(e);
      }
    }

    // tuyaux qui traînent derrière lui
    const caout = new THREE.MeshStandardMaterial({ color: 0x15181a, roughness: 0.6 });
    tube([[0.09, 0.85, -0.2], [0.16, 0.8, -0.42], [0.22, 0.35, -0.48], [0.3, -0.5, -0.4], [0.45, -0.94, -0.6], [0.7, -0.95, -1.2]], 0.024, caout, corps, 48);
    tube([[-0.09, 0.85, -0.2], [-0.14, 0.72, -0.4], [-0.16, 0.1, -0.42], [-0.3, -0.6, -0.35], [-0.35, -0.94, -0.8]], 0.02, caout, corps, 40);

    // bras articulés
    const bras = [];
    for (const s of [-1, 1]) {
      const ep = new THREE.Group();
      ep.position.set(s * 0.285, 0.47, 0);
      corps.add(ep);
      maille(new THREE.SphereGeometry(0.115, 18, 14), toile, 0, 0, 0, ep);
      membre(0.34, 0.112, 0.092, 4, toile, ep, 11 + s);
      const co = new THREE.Group();
      co.position.y = -0.33;
      ep.add(co);
      maille(new THREE.SphereGeometry(0.095, 16, 12), toile, 0, 0, 0, co);
      membre(0.29, 0.092, 0.072, 4, toile, co, 23 + s);
      const po = new THREE.Group();
      po.position.y = -0.3;
      co.add(po);
      maille(new THREE.TorusGeometry(0.066, 0.016, 8, 20), laiton, 0, 0, 0, po).rotation.x = Math.PI / 2;
      const main = maille(new THREE.SphereGeometry(0.07, 16, 12), caout, 0, -0.07, 0, po);
      main.scale.set(0.95, 1.15, 0.62);
      for (let k = 0; k < 3; k++) {
        const x = (k - 1) * 0.044;
        segment(V(x, -0.12, 0), V(x * 1.25, -0.2, 0.03), 0.024, 0.021, caout, po);
        segment(V(x * 1.25, -0.2, 0.03), V(x * 1.2, -0.25, 0.085), 0.021, 0.015, caout, po);
        maille(new THREE.SphereGeometry(0.022, 8, 8), caout, x * 1.25, -0.2, 0.03, po);
      }
      segment(V(-s * 0.05, -0.05, 0.02), V(-s * 0.1, -0.14, 0.07), 0.026, 0.018, caout, po);
      bras.push({ ep, co, po, s });
    }
    // ce que chacun n'a jamais lâché : volant, masse, gaffe, lanterne
    if (!o.vide && qui !== 'anselme') outil(qui, bras[1].po, { fer: T('rouille', 1, 1, { metalness: 0.4 }), bois: T('bois', 0.4, 1.5), laiton, plomb });
    if (!o.vide && qui === 'anselme') {
      const vol = new THREE.Group();
      vol.position.set(0, -0.2, 0.06);
      vol.rotation.set(0.2, 0.5, 0);
      const fer = T('rouille', 1, 1, { metalness: 0.4 });
      maille(new THREE.TorusGeometry(0.17, 0.016, 10, 32), fer, 0, -0.14, 0, vol);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        segment(V(0, -0.14, 0), V(Math.cos(a) * 0.17, -0.14 + Math.sin(a) * 0.17, 0), 0.012, 0.01, fer, vol, 8);
      }
      maille(new THREE.CylinderGeometry(0.035, 0.035, 0.06, 12), fer, 0, -0.14, 0, vol).rotation.x = Math.PI / 2;
      bras[1].po.add(vol);
    }

    // jambes et semelles de plomb
    const jambes = [];
    for (const s of [-1, 1]) {
      const ha = new THREE.Group();
      ha.position.set(s * 0.13, -0.06, 0);
      corps.add(ha);
      membre(0.44, 0.15, 0.115, 4, toile, ha, 31 + s);
      const ge = new THREE.Group();
      ge.position.y = -0.43;
      ha.add(ge);
      maille(new THREE.SphereGeometry(0.118, 16, 12), toile, 0, 0, 0, ge);
      membre(0.38, 0.115, 0.1, 4, toile, ge, 41 + s);
      const pied = maille(new THREE.SphereGeometry(0.13, 20, 14), caout, 0, -0.4, 0.06, ge);
      pied.scale.set(0.8, 0.62, 1.35);
      maille(new THREE.BoxGeometry(0.22, 0.05, 0.38), plomb, 0, -0.465, 0.06, ge);
      const bout = maille(new THREE.SphereGeometry(0.105, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), laiton, 0, -0.44, 0.14, ge);
      bout.scale.set(1, 0.95, 1.05);
      jambes.push({ ha, ge, s });
    }

    // balanes et lambeaux d'algues
    const rnd = hasard((o.graine || 91) + 5), ny = o.vide ? 10 : 46;
    for (let i = 0; i < ny; i++) {
      const a = rnd() * Math.PI * 2, y = rnd() * 0.55, r = 0.01 + rnd() * 0.018;
      const b = maille(new THREE.CylinderGeometry(r * 0.45, r, r * 1.3, 7, 1, true), nacre, Math.cos(a) * 0.262, y - 0.05, Math.sin(a) * 0.205, corps);
      b.quaternion.setFromUnitVectors(V(0, 1, 0), V(Math.cos(a), 0, Math.sin(a)));
    }
    const lambeaux = [];
    if (!o.vide) for (let i = 0; i < 11; i++) {
      const l = 0.35 + rnd() * 0.6, g = new THREE.PlaneGeometry(0.035 + rnd() * 0.04, l, 2, 12);
      g.translate(0, -l / 2, 0);
      deforme(g, (v) => { v.z += Math.sin(v.y * 14 + i) * 0.018; v.x += Math.sin(v.y * 7 + i * 2) * 0.02; });
      const a = rnd() * Math.PI * 2, m = maille(g, algue, Math.cos(a) * 0.3, 0.56 - rnd() * 0.12, Math.sin(a) * 0.24, corps);
      m.rotation.y = -a + Math.PI / 2;
      lambeaux.push(m);
    }

    const poses = {
      debout: { t: [0.02, 0, 0], b: [[0.05, 0.12, 0.15], [0.05, -0.12, 0.15]], c: [0, 0], j: [0, 0, 0, 0] },
      marche: { t: [0.12, 0.25, 0.1], b: [[-0.5, 0.15, 0.5], [0.35, -0.15, 0.4]], c: [0.06, 0], j: [-0.45, 0.35, 0.3, 0.25] },
      penche: { t: [0.35, -0.3, 0.28], b: [[-0.25, 0.25, 0.4], [-0.1, -0.2, 0.3]], c: [0.24, 0.12], j: [-0.18, 0.3, -0.1, 0.25] },
      guette: { t: [-0.22, 0, -0.32], b: [[0.1, 0.18, 0.1], [0.05, -0.16, 0.1]], c: [0.02, -0.04], j: [0.02, 0, -0.04, 0.05] },
      frappe: { t: [0.1, 0, 0.18], b: [[-1.5, 0.25, 0.9], [-0.2, -0.2, 0.4]], c: [0.1, 0], j: [-0.15, 0.2, 0.1, 0.1] },
      attaque: { t: [0.05, 0, 0.1], b: [[-1.75, 0.4, 0.5], [-1.6, -0.4, 0.55]], c: [0.3, 0], j: [-0.5, 0.4, 0.3, 0.3] },
    };
    let nom = 'debout', phase = 0;
    const cible = { x: 0, y: 0 };
    // angles courants, amortis vers la pose ou vers le cycle de marche
    const A = { corpsX: 0, corpsY: 0, corpsZ: 0, teteX: 0, teteY: 0, teteZ: 0, h0: 0, h1: 0, g0: 0, g1: 0, e0: 0, e1: 0, c0: 0, c1: 0 };
    const api = {
      objet: G, tete, hublots, face, taille: tenue.taille, haut: 1.87 * tenue.taille[1],
      pose(n) { nom = n; },
      // La phase suit la distance parcourue : les semelles ne glissent pas.
      avance(d) { const p = phase; phase += d * 4.6; return Math.floor(phase / Math.PI) !== Math.floor(p / Math.PI); },
      anime(t, dt, allure, regard) {
        const p = poses[nom], a = allure || 0, i = 1 - a, k = dt === undefined ? 1 : 1 - Math.exp(-dt * 9);
        const v = (n, x) => (A[n] += (x - A[n]) * k);
        const s = Math.sin(phase), pas = (o) => { const q = phase + o; return [-0.42 * Math.sin(q) - 0.06, 0.14 + 0.8 * Math.max(0, Math.cos(q + 0.35))]; };
        const [ha, ga] = pas(0), [hb, gb] = pas(Math.PI);
        v('h0', p.j[0] * i + ha * a); v('g0', p.j[1] * i + ga * a);
        v('h1', p.j[2] * i + hb * a); v('g1', p.j[3] * i + gb * a);
        // la frappe : l'avant-bras s'abat sur l'écoutille
        const coup = nom === 'frappe' ? Math.pow(Math.max(0, Math.sin(t * 3.7)), 6) : 0;
        v('e0', p.b[0][0] * i + (0.4 * s - 0.1) * a + coup * 0.8); v('e1', p.b[1][0] * i + (-0.4 * s - 0.1) * a);
        v('c0', p.b[0][2] * i + (0.42 - 0.2 * s) * a - coup * 0.5); v('c1', p.b[1][2] * i + (0.42 + 0.2 * s) * a);
        v('corpsX', p.c[0] * i + 0.13 * a); v('corpsY', 0.11 * s * a); v('corpsZ', p.c[1] * i + 0.065 * Math.sin(phase + 0.5) * a);
        v('teteX', p.t[0] * i + 0.06 * a); v('teteY', regard === undefined ? p.t[1] : Math.max(-1.1, Math.min(1.1, regard))); v('teteZ', p.t[2] * i - 0.09 * s * a);
        bras.forEach((b, j) => { b.ep.rotation.set(A['e' + j], 0, b.s * (Math.abs(p.b[j][1]) + 0.05)); b.co.rotation.x = -A['c' + j]; });
        jambes.forEach((q, j) => { q.ha.rotation.x = A['h' + j]; q.ge.rotation.x = A['g' + j]; });
        corps.rotation.set(A.corpsX, A.corpsY, A.corpsZ);
        // le bassin descend quand les jambes s'écartent, chaque pas retombe lourdement
        corps.position.y = 0.98 + Math.sin(t * 0.9) * 0.006 * i - 0.86 * (1 - Math.cos(0.42 * s)) * a - 0.02 * Math.pow(Math.abs(s), 8) * a;
        const tic = Math.sin(t * 0.31) > 0.985 ? Math.sin(t * 60) * 0.06 : 0;
        tete.rotation.set(A.teteX, A.teteY, A.teteZ + Math.sin(t * 0.7) * 0.02 + tic);
        lambeaux.forEach((l, j) => (l.rotation.x = Math.sin(t * 1.1 + j) * 0.05 + Math.sin(phase * 2 + j) * 0.16 * a));
        cible.x = Math.sin(t * 0.6) * 0.4; cible.y = Math.sin(t * 0.43 + 1) * 0.3;
        for (const e of yeux) {
          const u = e.userData, f = (t + u.cl) % u.v;
          e.scale.set(1, f < 0.14 ? 0.12 : 1, 1);
          u.p.position.x = cible.x * u.r * 0.5;
          u.p.position.y = cible.y * u.r * 0.5;
        }
        habitant.anime(t, cible);
      },
      peur(k, t) {
        bras.forEach((b) => { b.co.rotation.x = -0.4 - Math.sin(t * 38 + b.s) * 0.25; });
        tete.rotation.z = Math.sin(t * 52) * 0.2;
        for (const e of yeux) { e.scale.setScalar(1 + k * 0.55); }
        habitant.peur(k, t);
      },
    };
    api.pose('debout');
    api.anime(0);
    return api;
  }

  // Peau de murène : brun-vert taché, ventre clair.
  const marbre = () => Tex.dessin(256, 256, (c, w) => {
    const r = hasard(21); c.fillStyle = '#4a4526'; c.fillRect(0, 0, w, w);
    for (let i = 0; i < 900; i++) { const x = r() * w, y = r() * w, d = 2 + r() * 9; c.fillStyle = r() < 0.55 ? 'rgba(24,20,10,.5)' : 'rgba(148,134,78,.32)'; c.beginPath(); c.ellipse(x, y, d, d * (0.5 + r() * 0.6), r() * 3, 0, 7); c.fill(); }
  }).map;

  // Ce qui vit derrière la vitre du casque.
  function locataire(qui, face) {
    const g = new THREE.Group(); g.position.z = face.d + 0.016; face.h.add(g);
    if (qui === 'odile') { // anémone : une couronne de tentacules qui ondulent
      const chair = new THREE.MeshStandardMaterial({ color: 0xb8557e, emissive: 0x8a2f66, emissiveIntensity: 0.5, roughness: 0.35 }), bout = new THREE.MeshStandardMaterial({ color: 0xf6d9ea, emissive: 0xff9ad0, emissiveIntensity: 1.1, roughness: 0.3 });
      maille(new THREE.SphereGeometry(0.03, 16, 12), new THREE.MeshStandardMaterial({ color: 0x1a0510, roughness: 0.15 }), 0, 0, 0, g).scale.set(1, 0.72, 0.5);
      const l = [];
      for (let i = 0; i < 34; i++) {
        const a = i * 2.4, q = i / 34, b = new THREE.Group(); b.position.set(Math.cos(a) * (0.036 + q * 0.062), Math.sin(a) * (0.036 + q * 0.062), 0); b.rotation.z = a; g.add(b);
        const h = 0.05 + (1 - q) * 0.03; segment(V(0, 0, 0), V(0.012 + q * 0.012, 0, h), 0.0062, 0.0035, chair, b, 7); maille(new THREE.SphereGeometry(0.0062, 8, 6), bout, 0.012 + q * 0.012, 0, h, b).castShadow = false; l.push(b);
      }
      return { anime(t) { l.forEach((b, i) => { b.rotation.y = 0.28 + Math.sin(t * 1.5 + i * 0.55) * 0.3; b.rotation.x = Math.cos(t * 1.1 + i * 0.8) * 0.22; }); }, peur(k) { g.scale.set(1 + k * 0.25, 1 + k * 0.25, 1 + k * 2.2); } };
    }
    if (qui === 'firmin') { // murène : la tête sort du hublot, puis recule
      const peau = new THREE.MeshStandardMaterial({ map: marbre(), roughness: 0.46, bumpScale: 1 }), dedans = new THREE.MeshStandardMaterial({ color: 0x5a1a22, roughness: 0.4 }), dent = new THREE.MeshStandardMaterial({ color: 0xe8e4cc, roughness: 0.2 }), or = new THREE.MeshStandardMaterial({ color: 0x6b5a22, emissive: 0xc89a30, emissiveIntensity: 0.22, roughness: 0.08 }), nuit = new THREE.MeshBasicMaterial({ color: 0x020202 });
      const corps = new THREE.Group(); g.add(corps); const cou = maille(new THREE.CylinderGeometry(0.05, 0.062, 0.2, 18), peau, 0, 0, -0.06, corps); cou.rotation.x = Math.PI / 2;
      const haut = new THREE.Group(), bas = new THREE.Group(); haut.position.z = bas.position.z = 0.03; corps.add(haut, bas);
      const cr = maille(deforme(new THREE.SphereGeometry(0.056, 22, 16), (v) => { const k = Math.max(0, v.z) / 0.056; v.z = v.z * (1 + k * 1.05); v.x *= 1 - k * 0.42; v.y = Math.max(v.y, -0.006) * (1 - k * 0.3) + 0.006; }), peau, 0, 0.004, 0, haut); cr.castShadow = false;
      const ma = maille(deforme(new THREE.SphereGeometry(0.05, 22, 14), (v) => { const k = Math.max(0, v.z) / 0.05; v.z = v.z * (1 + k * 1.1); v.x *= 1 - k * 0.45; v.y = Math.min(v.y, 0.004) * (0.62 - k * 0.2); }), peau, 0, -0.012, 0, bas); ma.castShadow = false;
      maille(new THREE.SphereGeometry(0.036, 14, 10), dedans, 0, -0.004, 0.012, corps).scale.set(0.9, 0.5, 1.4);
      for (const c of [-1, 1]) {
        const e = maille(new THREE.SphereGeometry(0.0098, 14, 10), or, c * 0.031, 0.031, 0.05, haut); maille(new THREE.SphereGeometry(0.0062, 12, 10), nuit, c * 0.0032, 0.0004, 0.0052, e);
        for (let i = 0; i < 6; i++) { const z = 0.045 + i * 0.012, x = c * (0.034 - i * 0.0042); segment(V(x, 0.006, z), V(x * 0.96, -0.012, z + 0.004), 0.0028, 0.0004, dent, haut, 5); segment(V(x * 0.9, -0.01, z - 0.006), V(x * 0.86, 0.006, z - 0.003), 0.0024, 0.0004, dent, bas, 5); }
      }
      return { anime(t, c) { const s = 0.5 + 0.5 * Math.sin(t * 0.55); corps.position.z = -0.045 + 0.085 * s * s; corps.rotation.set(-c.y * 0.5, c.x * 0.9, Math.sin(t * 0.8) * 0.12); const b = 0.16 + 0.12 * Math.sin(t * 1.9); haut.rotation.x = -b * 0.5; bas.rotation.x = b; }, peur(k, t) { corps.position.z = 0.02 + k * 0.17; corps.rotation.set(0, Math.sin(t * 23) * 0.12, 0); haut.rotation.x = -0.55 * k; bas.rotation.x = 0.75 * k; } };
    }
    // Barnabé : un œil de poulpe unique, à pupille barrée
    const iris = Tex.dessin(256, 256, (c, w) => {
      const h = w / 2, r = hasard(8), q = c.createRadialGradient(h, h, 6, h, h, h); q.addColorStop(0, '#2a1206'); q.addColorStop(0.28, '#8a4a14'); q.addColorStop(0.55, '#a86a20'); q.addColorStop(0.72, '#4a2410'); q.addColorStop(0.8, '#b8a890'); q.addColorStop(1, '#8a7466'); c.fillStyle = q; c.fillRect(0, 0, w, w);
      for (let i = 0; i < 260; i++) { const a = r() * 6.283, d0 = h * (0.16 + r() * 0.2), d1 = h * (0.5 + r() * 0.24); c.strokeStyle = r() < 0.5 ? 'rgba(230,170,80,.28)' : 'rgba(30,10,4,.38)'; c.lineWidth = 1 + r() * 1.6; c.beginPath(); c.moveTo(h + Math.cos(a) * d0, h + Math.sin(a) * d0); c.lineTo(h + Math.cos(a + 0.05) * d1, h + Math.sin(a + 0.05) * d1); c.stroke(); }
      for (let i = 0; i < 22; i++) { let a = r() * 6.283, d = h; c.strokeStyle = 'rgba(130,20,18,.65)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(h + Math.cos(a) * d, h + Math.sin(a) * d); while (d > h * 0.78) { d -= 5; a += (r() - 0.5) * 0.1; c.lineTo(h + Math.cos(a) * d, h + Math.sin(a) * d); } c.stroke(); }
    }, { roughness: 0.08, emissive: 0xffc070, emissiveIntensity: 0.28 }); iris.emissiveMap = iris.map; const pau = new THREE.MeshStandardMaterial({ color: 0x5b3040, roughness: 0.35 });
    const oe = new THREE.Group(); g.add(oe); const bo = new THREE.SphereGeometry(0.076, 34, 26), uv = bo.attributes.uv, bp = bo.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + bp.getX(i) / 0.152, 0.5 + bp.getY(i) / 0.152); // l'iris se projette de face
    const gl = maille(bo, iris, 0, 0, -0.02, oe); gl.scale.z = 0.62; gl.castShadow = false;
    const pu = maille(new THREE.SphereGeometry(0.05, 20, 14), new THREE.MeshBasicMaterial({ color: 0x010101 }), 0, 0, 0.004, oe); pu.scale.set(0.95, 0.3, 0.52); pu.castShadow = false;
    const pa = [1, -1].map((c) => { const q = maille(new THREE.SphereGeometry(0.092, 26, 12, 0, Math.PI * 2, 0, Math.PI / 2), pau, 0, 0, -0.026, g); q.scale.z = 0.72; q.userData.c = c; q.castShadow = false; return q; });
    return { anime(t, c) { oe.rotation.set(-c.y * 0.6, c.x * 0.8, 0); const f = t % 5.3, o = f < 0.26 ? Math.abs(f - 0.13) / 0.13 : 1; pa.forEach((q) => { q.rotation.x = q.userData.c > 0 ? -0.62 * o + 0.0 : Math.PI + 0.62 * o; }); pu.scale.y = 0.26 + 0.07 * Math.sin(t * 0.9); }, peur(k) { pu.scale.y = 0.3 + 0.18 * k; g.scale.setScalar(1 + k * 0.22); pa.forEach((q) => { q.rotation.x = q.userData.c > 0 ? -1.05 : Math.PI + 1.05; }); } };
  }

  // L'outil tenu dans la main gauche.
  function outil(qui, po, m) {
    const g = new THREE.Group(); g.position.set(0, -0.17, 0.05); po.add(g);
    if (qui === 'odile') { // masse à river
      g.rotation.set(1.25, 0, 0.1); segment(V(0, -0.2, 0), V(0, 0.52, 0), 0.018, 0.016, m.bois, g, 10); maille(new THREE.BoxGeometry(0.1, 0.11, 0.24), m.plomb, 0, 0.52, 0, g); maille(new THREE.CylinderGeometry(0.03, 0.03, 0.13, 10), m.laiton, 0, 0.52, 0, g);
    } else if (qui === 'firmin') { // gaffe à crochet
      g.rotation.set(0.2, 0, 0.06); segment(V(0, -0.52, 0), V(0, 1.05, 0), 0.016, 0.013, m.bois, g, 10); segment(V(0, 1.0, 0), V(0, 1.26, 0), 0.016, 0.003, m.fer, g, 8); const c = maille(new THREE.TorusGeometry(0.07, 0.011, 8, 20, 4), m.fer, 0.065, 1.06, 0, g); c.rotation.z = -0.4;
    } else { // lanterne sourde, une braise verte au fond
      const br = new THREE.MeshStandardMaterial({ color: 0x0a1408, emissive: 0x9fe070, emissiveIntensity: 1.6 }); maille(new THREE.TorusGeometry(0.05, 0.006, 8, 20), m.fer, 0, -0.03, 0, g);
      maille(new THREE.CylinderGeometry(0.03, 0.075, 0.05, 14), m.fer, 0, -0.1, 0, g); maille(new THREE.CylinderGeometry(0.075, 0.08, 0.035, 14), m.fer, 0, -0.29, 0, g); maille(new THREE.SphereGeometry(0.026, 12, 10), br, 0, -0.22, 0, g).castShadow = false;
      for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; segment(V(Math.cos(a) * 0.068, -0.12, Math.sin(a) * 0.068), V(Math.cos(a) * 0.072, -0.28, Math.sin(a) * 0.072), 0.005, 0.005, m.fer, g, 6); }
    }
  }

  // --- Lison : la baudroie du manège ----------------------------------------
  function baudroie() {
    const T = Tex.mat;
    const peau = T('peau', 2, 2), laiton = new THREE.MeshStandardMaterial({ color: 0xb08a45, metalness: 0.85, roughness: 0.35 });
    const fer = T('rouille', 1, 2, { metalness: 0.45 });
    const gueule = new THREE.MeshStandardMaterial({ color: 0x4a0c12, roughness: 0.25, side: THREE.DoubleSide });
    const dent = new THREE.MeshPhysicalMaterial({ color: 0xcfd6c0, roughness: 0.12, transparent: true, opacity: 0.86 });
    const G = new THREE.Group(), corps = new THREE.Group();
    G.add(corps);
    corps.position.y = 1.18;
    const rnd = hasard(77);
    const bosse = (v, k) => {
      const n = Tex.champ('b', (v.x + 2) * 190, (v.y + v.z * 0.7 + 2) * 190) - 0.5;
      v.multiplyScalar(1 + n * k);
    };
    // crâne et corps : une masse qui s'affine vers la queue, bouche ouverte vers +z
    const haut = deforme(new THREE.SphereGeometry(0.46, 56, 40, 0, Math.PI * 2, 0, Math.PI * 0.56), (v) => {
      v.z *= v.z < 0 ? 1.75 : 1.0; v.y *= 0.86;
      if (v.z < 0) { const q = 1 + v.z * 0.62; v.x *= q; v.y *= 0.55 + q * 0.45; }
      bosse(v, 0.34);
    });
    maille(haut, peau, 0, 0, 0, corps);
    const ventre = deforme(new THREE.SphereGeometry(0.45, 48, 24, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), (v) => {
      v.z *= v.z < 0 ? 1.72 : 0.45; v.y *= 0.72;
      if (v.z < 0) { const q = 1 + v.z * 0.62; v.x *= q; v.y *= q; }
      bosse(v, 0.3);
    });
    maille(ventre, peau, 0, 0.02, 0, corps);
    maille(deforme(new THREE.SphereGeometry(0.41, 32, 20), (v) => { v.z *= 0.96; v.y *= 0.7; }), new THREE.MeshStandardMaterial({ color: 0x160406, roughness: 0.4 }), 0, 0, -0.02, corps);

    // mâchoire
    const mach = new THREE.Group();
    mach.position.set(0, -0.06, -0.12);
    corps.add(mach);
    const bas = deforme(new THREE.SphereGeometry(0.49, 56, 24, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.42), (v) => {
      v.y *= 0.6; v.z = v.z * 1.02 + 0.14; bosse(v, 0.26);
    });
    maille(bas, peau, 0, 0, 0, mach);
    const inter = maille(new THREE.SphereGeometry(0.455, 40, 18, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.42), gueule, 0, 0.004, 0.14, mach);
    inter.scale.set(1, 0.55, 1);
    const langue = maille(deforme(new THREE.SphereGeometry(0.2, 24, 16), (v) => { v.y *= 0.28; v.z *= 1.5; }), gueule, 0, -0.13, 0.2, mach);
    langue.rotation.x = 0.1;

    const croc = (x, y, z, l, sens, parent) => {
      const g = new THREE.ConeGeometry(l * 0.085, l, 7, 6);
      g.translate(0, l / 2, 0);
      deforme(g, (v) => { v.z -= v.y * v.y * 1.5; });
      const m = maille(g, dent, x, y, z, parent);
      m.rotation.set(sens > 0 ? (rnd() - 0.5) * 0.3 : Math.PI + (rnd() - 0.5) * 0.3, sens > 0 ? Math.atan2(x, z) : -Math.atan2(x, z), (rnd() - 0.5) * 0.35);
      m.castShadow = false;
    };
    for (let i = 0; i < 26; i++) {
      const a = -1.45 + (i / 25) * 2.9;
      croc(Math.sin(a) * 0.455, -0.01, Math.cos(a) * 0.455 + 0.14, 0.09 + rnd() * 0.17, 1, mach);
      if (i % 5 !== 2) croc(Math.sin(a) * 0.4, -0.02, Math.cos(a) * 0.42, 0.07 + rnd() * 0.13, -1, corps);
    }
    // yeux laiteux
    const oeil = new THREE.MeshStandardMaterial({ color: 0x98a494, roughness: 0.06, emissive: 0x2c3c34, emissiveIntensity: 0.4 });
    const pup = new THREE.MeshBasicMaterial({ color: 0x050505 });
    const yeux = [];
    for (const s of [-1, 1]) {
      const e = new THREE.Group();
      e.position.set(s * 0.25, 0.21, 0.27);
      e.rotation.set(-0.2, s * 0.65, 0);
      maille(new THREE.TorusGeometry(0.066, 0.032, 10, 22), peau, 0, 0, 0.004, e);
      maille(new THREE.SphereGeometry(0.062, 22, 16), oeil, 0, 0, 0, e);
      const lid = maille(new THREE.SphereGeometry(0.075, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), peau, 0, 0.008, 0.002, e);
      lid.rotation.set(0.42, 0, -s * 0.38);
      const p = maille(new THREE.SphereGeometry(0.011, 12, 10), pup, -s * 0.008, -0.016, 0.056, e);
      p.scale.z = 0.4;
      corps.add(e);
      yeux.push(p);
    }
    // leurre
    const tige = new THREE.Group();
    tige.position.set(0, 0.36, 0.06);
    corps.add(tige);
    tube([[0, 0, 0], [0, 0.3, 0.02], [0, 0.52, 0.2], [0, 0.5, 0.48], [0, 0.34, 0.66]], 0.016, peau, tige, 40, 8);
    const verre = new THREE.MeshStandardMaterial({ color: 0xffe9b8, emissive: 0xffd487, emissiveIntensity: 5, roughness: 0.2 });
    const ampoule = maille(new THREE.SphereGeometry(0.05, 18, 14), verre, 0, 0.27, 0.68, tige);
    ampoule.castShadow = false; ampoule.scale.y = 1.25;
    maille(new THREE.CylinderGeometry(0.026, 0.03, 0.05, 12), laiton, 0, 0.335, 0.67, tige);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.28;
      tube([[Math.cos(a) * 0.03, 0.24, 0.68 + Math.sin(a) * 0.03], [Math.cos(a) * 0.06, 0.14, 0.68 + Math.sin(a) * 0.06], [Math.cos(a) * 0.04, 0.05, 0.7 + Math.sin(a) * 0.05]], 0.004, peau, tige, 10, 5);
    }

    // nageoires en lambeaux
    const voile = new THREE.MeshStandardMaterial({ color: 0x4a3a3a, roughness: 0.4, side: THREE.DoubleSide, transparent: true, opacity: 0.82 });
    const nageoire = (n, l, larg) => {
      const g = new THREE.PlaneGeometry(larg, l, 14, 8);
      g.translate(0, l / 2, 0);
      return deforme(g, (v) => {
        const u = v.x / larg + 0.5, h = v.y / l;
        v.x *= 0.35 + h * 0.75;
        v.y *= 0.75 + 0.35 * Math.abs(Math.sin(u * 9 * 1.7)) - (h > 0.95 && Math.sin(u * 31) > 0.3 ? 0.2 : 0);
        v.z += Math.sin(u * 28) * 0.012 * h;
      });
    };
    const nag = [];
    for (const s of [-1, 1]) {
      const m = maille(nageoire(9, 0.36, 0.36), voile, s * 0.36, -0.05, -0.18, corps);
      m.rotation.set(-0.5, 0, -s * 1.7);
      nag.push(m);
    }
    const queue = maille(nageoire(9, 0.42, 0.5), voile, 0, 0.02, -0.74, corps);
    queue.rotation.set(-Math.PI / 2, 0, 0); queue.rotation.order = 'YXZ'; queue.rotation.y = 0; queue.rotation.z = Math.PI / 2;
    const dos = maille(nageoire(9, 0.24, 0.5), voile, 0, 0.3, -0.35, corps);
    dos.rotation.y = Math.PI / 2; dos.rotation.x = 0;

    // barre torsadée du manège et selle
    const barre = [];
    for (let i = 0; i <= 60; i++) { const a = i * 0.7; barre.push(V(Math.cos(a) * 0.013, i * 0.02 - 0.1, Math.sin(a) * 0.013 - 0.24)); }
    tube(barre, 0.021, laiton, corps, 240, 8);
    const selle = maille(new THREE.SphereGeometry(0.24, 26, 14, 0, Math.PI * 2, 0, 1.1), new THREE.MeshStandardMaterial({ color: 0x7c1f24, roughness: 0.55 }), 0, 0.17, -0.24, corps);
    selle.scale.set(1.25, 0.95, 1);

    // six pattes de laiton
    const pattes = [];
    for (let i = 0; i < 6; i++) {
      const s = i < 3 ? -1 : 1, k = i % 3, z = 0.18 - k * 0.3;
      const hanche = new THREE.Group();
      hanche.position.set(s * 0.3, -0.16, z);
      corps.add(hanche);
      const gen = V(s * (0.42 + (k === 1 ? 0.1 : 0)), 0.3 - k * 0.04, (1 - k) * 0.26), pied = V(s * 0.62, -1.02, (1 - k) * 0.52);
      segment(V(0, 0, 0), gen, 0.034, 0.024, fer, hanche);
      segment(gen, pied, 0.026, 0.008, laiton, hanche);
      maille(new THREE.SphereGeometry(0.042, 14, 10), laiton, gen.x, gen.y, gen.z, hanche);
      maille(new THREE.SphereGeometry(0.05, 14, 10), fer, 0, 0, 0, hanche);
      pattes.push(hanche);
    }

    let nom = 'debout', phase = 0;
    const B = { ouv: 0.28, y: 1.18, incl: 0, plie: 0, tour: 0 };
    const api = {
      objet: G, ampoule, lumiere: new THREE.Vector3(),
      pose(n) { nom = n; },
      avance(d) { const p = phase; phase += d * 7.6; return Math.floor(phase / Math.PI) !== Math.floor(p / Math.PI); },
      anime(t, dt, allure, regard) {
        const a = allure || 0, k = dt === undefined ? 1 : 1 - Math.exp(-dt * 7), repos = nom === 'repos' && a < 0.05;
        const v = (n, x) => (B[n] += (x - B[n]) * k);
        v('ouv', { repos: 0.12, debout: 0.28, seuil: 0.42, attaque: 1.0 }[nom] || 0.28);
        v('y', repos ? 0.72 : 1.18); v('plie', repos ? 0.42 : 0); v('incl', repos ? 0.12 : 0);
        v('tour', regard === undefined ? 0 : Math.max(-0.45, Math.min(0.45, regard)));
        // trépied alterné : trois pattes portent, trois avancent
        pattes.forEach((p, i) => {
          const s = i < 3 ? -1 : 1, q = phase + ((i % 3) + (i < 3 ? 0 : 1)) % 2 * Math.PI, leve = Math.max(0, Math.cos(q));
          p.rotation.y = Math.sin(t * 0.5 + i * 1.9) * 0.02 * (1 - a) - s * 0.27 * Math.sin(q) * a;
          p.rotation.z = s * (B.plie + 0.26 * leve * a);
        });
        const rebond = Math.abs(Math.sin(phase)) * a;
        corps.position.y = B.y + rebond * 0.045 + Math.sin(t * 0.9) * 0.01;
        corps.rotation.set(B.incl + Math.sin(phase * 2) * 0.05 * a, B.tour + Math.sin(phase) * 0.05 * a, (nom === 'seuil' ? 0.12 : 0) + Math.sin(phase) * 0.06 * a);
        mach.rotation.x = B.ouv + Math.sin(t * 0.8) * 0.04 + rebond * 0.13;
        tige.rotation.set(Math.sin(t * 0.9) * 0.06 + Math.sin(phase * 2 - 0.8) * 0.16 * a, 0, Math.sin(t * 0.63) * 0.14 + Math.sin(phase - 0.6) * 0.2 * a);
        nag.forEach((m, i) => (m.rotation.x = -0.5 + Math.sin(t * (1.4 + a * 3) + i) * (0.12 + a * 0.12)));
        queue.rotation.x = -Math.PI / 2 + Math.sin(t * 1.1) * 0.1;
        queue.rotation.y = Math.sin(phase) * 0.35 * a;
        verre.emissiveIntensity = 4.2 + Math.sin(t * 2.1) * 0.9 + (Math.sin(t * 13) > 0.97 ? -3 : 0);
        G.updateMatrixWorld();
        ampoule.getWorldPosition(api.lumiere);
      },
      peur(k, t) {
        mach.rotation.x = 0.5 + k * 0.55 + Math.sin(t * 45) * 0.12;
        corps.rotation.z = Math.sin(t * 40) * 0.08;
        corps.rotation.x = -0.12 * k;
      },
    };
    api.pose('debout');
    api.anime(0);
    return api;
  }

  // --- visage de porcelaine (masques de la boutique) --------------------------
  let gVisage = null, mVisage = null;
  function visage() {
    if (!gVisage) {
      gVisage = new THREE.SphereGeometry(0.1, 40, 32, 0, Math.PI, 0.25, Math.PI - 0.55);
      deforme(gVisage, (v) => {
        v.y *= 1.32; v.z *= 0.78;
        const x = v.x / 0.1, y = v.y / 0.132;
        const bosse = (cx, cy, sx, sy, h) => { v.z += h * Math.exp(-(((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2)); };
        bosse(0, 0.02, 0.13, 0.26, 0.022); bosse(0, -0.14, 0.17, 0.09, 0.012);
        bosse(-0.36, 0.2, 0.2, 0.13, -0.022); bosse(0.36, 0.2, 0.2, 0.13, -0.022);
        bosse(0, -0.42, 0.22, 0.07, 0.013); bosse(0, -0.75, 0.25, 0.16, 0.012);
        bosse(-0.5, -0.12, 0.25, 0.2, 0.008); bosse(0.5, -0.12, 0.25, 0.2, 0.008);
      });
      const base = Tex.mat('porcelaine', 1, 1);
      const cv = document.createElement('canvas');
      cv.width = cv.height = 512;
      const g = cv.getContext('2d');
      g.drawImage(base.map.image, 0, 0);
      const X = (x) => (1 - (Math.acos(Math.max(-1, Math.min(1, x))) / Math.PI)) * 512;
      for (const s of [-1, 1]) {
        g.fillStyle = '#050403';
        g.beginPath(); g.ellipse(X(s * 0.36), 208, 34, 19, s * 0.1, 0, 7); g.fill();
        g.strokeStyle = 'rgba(40,24,20,.8)'; g.lineWidth = 5;
        g.beginPath(); g.ellipse(X(s * 0.37), 178, 44, 15, 0, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
        g.fillStyle = 'rgba(168,60,48,.32)';
        g.beginPath(); g.ellipse(X(s * 0.52), 290, 40, 30, 0, 0, 7); g.fill();
        g.strokeStyle = 'rgba(16,20,14,.55)'; g.lineWidth = 7;
        g.beginPath(); g.moveTo(X(s * 0.36), 226); g.quadraticCurveTo(X(s * 0.4), 320, X(s * 0.36), 400); g.stroke();
      }
      g.fillStyle = '#7d2620';
      g.beginPath(); g.ellipse(256, 352, 36, 11, 0, 0, 7); g.fill();
      g.fillStyle = '#140504';
      g.beginPath(); g.ellipse(256, 352, 28, 3.5, 0, 0, 7); g.fill();
      const t = new THREE.CanvasTexture(cv);
      t.colorSpace = THREE.SRGBColorSpace;
      mVisage = new THREE.MeshStandardMaterial({ map: t, roughness: 0.3, side: THREE.DoubleSide });
    }
    return new THREE.Mesh(gVisage, mVisage);
  }

  // --- Coquette : le crabe qui collectionne les visages -----------------------
  function crabe() {
    const T = Tex.mat, car = T('carapace', 2, 2), sombre = new THREE.MeshStandardMaterial({ color: 0x140c0c, roughness: 0.3 });
    const G = new THREE.Group(), corps = new THREE.Group(), rnd = hasard(33);
    G.add(corps);
    corps.position.y = 0.52;
    const dessus = deforme(new THREE.SphereGeometry(0.55, 56, 36), (v) => {
      const a = Math.atan2(v.z, v.x);
      v.y *= v.y > 0 ? 0.52 : 0.34; v.z *= 0.78;
      const bord = Math.exp(-((v.y / 0.09) ** 2)), q = 1 + bord * 0.09 * Math.abs(Math.sin(a * 9));
      v.x *= q; v.z *= q;
      v.multiplyScalar(1 + (Tex.champ('b', (v.x + 1) * 260, (v.z + 1) * 260) - 0.5) * 0.3);
    });
    maille(dessus, car, 0, 0, 0, corps);
    // masques cousus sur la carapace
    const masques = [];
    for (let i = 0; i < 17; i++) {
      // un grand masque devant, deux couronnes autour, un au sommet
      const a = i === 0 ? 1.57 : i < 10 ? 1.57 + (i * 6.283) / 10 + (rnd() - 0.5) * 0.2 : (i * 6.283) / 6 + 0.3, e = i === 0 ? 0.42 : i < 10 ? 0.36 + rnd() * 0.16 : i < 16 ? 1.0 + rnd() * 0.12 : 1.5;
      const n = V(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
      const m = visage();
      m.castShadow = m.receiveShadow = true;
      m.position.set(n.x * 0.545, n.y * 0.32 - 0.01, n.z * 0.44);
      m.quaternion.setFromUnitVectors(V(0, 0, 1), V(n.x, n.y * 1.35, n.z).normalize());
      m.rotateZ((rnd() - 0.5) * 1.1);
      m.scale.setScalar(i === 0 ? 1.35 : 0.85 + rnd() * 0.6);
      m.userData.z = m.rotation.z;
      corps.add(m);
      masques.push(m);
    }
    // yeux pédonculés
    const yeux = [];
    for (const s of [-1, 1]) {
      const p = new THREE.Group();
      p.position.set(s * 0.13, 0.04, 0.42);
      corps.add(p);
      segment(V(0, 0, 0), V(s * 0.03, 0.13, 0.07), 0.024, 0.018, car, p);
      maille(new THREE.SphereGeometry(0.038, 16, 12), new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.05, emissive: 0x7a1408, emissiveIntensity: 0.8 }), s * 0.03, 0.15, 0.075, p);
      yeux.push(p);
    }
    // pièces buccales
    const bouche = [];
    for (let i = 0; i < 8; i++) {
      const s = i < 4 ? -1 : 1, k = i % 4;
      const b = maille(new THREE.ConeGeometry(0.022, 0.16, 6), car, s * (0.025 + k * 0.034), -0.1, 0.43, corps);
      b.rotation.x = Math.PI - 0.2;
      bouche.push(b);
    }
    // pattes
    const pattes = [];
    for (let i = 0; i < 8; i++) {
      const s = i < 4 ? -1 : 1, k = i % 4, a = (k - 1.5) * 0.42 + 0.14;
      const h = new THREE.Group();
      h.position.set(s * 0.42, -0.05, -a * 0.42);
      h.rotation.y = s * a;
      corps.add(h);
      const p1 = V(s * 0.34, 0.24, 0), p2 = V(s * 0.62, -0.08, 0), p3 = V(s * 0.72, -0.46, 0);
      segment(V(0, 0, 0), p1, 0.055, 0.042, car, h);
      segment(p1, p2, 0.044, 0.03, car, h);
      segment(p2, p3, 0.03, 0.006, sombre, h);
      maille(new THREE.SphereGeometry(0.046, 12, 8), car, p1.x, p1.y, p1.z, h);
      maille(new THREE.SphereGeometry(0.032, 12, 8), car, p2.x, p2.y, p2.z, h);
      pattes.push(h);
    }
    // pinces
    const pinces = [];
    for (const s of [-1, 1]) {
      const gr = s > 0 ? 1.25 : 0.95, b = new THREE.Group();
      b.position.set(s * 0.4, -0.02, 0.24);
      corps.add(b);
      const co = V(s * 0.24, 0.04, 0.22);
      segment(V(0, 0, 0), co, 0.07, 0.06, car, b);
      maille(new THREE.SphereGeometry(0.07, 14, 10), car, co.x, co.y, co.z, b);
      const main = new THREE.Group();
      main.position.copy(co);
      main.rotation.y = -s * 0.75;
      main.scale.setScalar(gr);
      b.add(main);
      const paume = maille(deforme(new THREE.SphereGeometry(0.14, 26, 18), (v) => { v.z *= 1.5; v.x *= 0.62; bosseP(v); }), car, 0, 0, 0.17, main);
      paume.castShadow = true;
      const doigt = (y, sens) => {
        const d = new THREE.Group();
        d.position.set(0, y, 0.33);
        const g = new THREE.ConeGeometry(0.055, 0.3, 10, 8);
        g.translate(0, 0.15, 0); g.rotateX(Math.PI / 2);
        deforme(g, (v) => { v.y -= sens * v.z * v.z * 0.9 - sens * v.z * 0.22; });
        maille(g, sombre, 0, 0, 0, d);
        for (let k = 0; k < 4; k++) maille(new THREE.SphereGeometry(0.014, 8, 6), car, 0, -sens * 0.03 + sens * k * 0.008, 0.05 + k * 0.055, d);
        main.add(d);
        return d;
      };
      pinces.push({ b, h: doigt(0.055, 1), l: doigt(-0.055, -1), s });
    }
    function bosseP(v) { v.multiplyScalar(1 + (Tex.champ('b', (v.x + 1) * 300, (v.z + v.y + 1) * 300) - 0.5) * 0.35); }

    let phase = 0;
    return {
      objet: G,
      pose() {},
      avance(d) { const p = phase; phase += d * 11; return Math.floor(phase / Math.PI) !== Math.floor(p / Math.PI); },
      // `agite` : secoue la grille ou se débat dans la vapeur
      anime(t, dt, allure, regard, agite) {
        const a = allure || 0, ag = agite || 0;
        corps.position.y = 0.52 + Math.sin(t * 1.3) * 0.012 + Math.abs(Math.sin(phase * 2)) * 0.03 * a;
        corps.rotation.set(Math.sin(t * 31) * 0.05 * ag, Math.sin(phase) * 0.05 * a, Math.sin(phase * 2) * 0.045 * a + Math.sin(t * 23) * 0.09 * ag);
        pinces.forEach((p, i) => {
          const o = 0.18 + 0.16 * Math.max(0, Math.sin(t * (1.7 + ag * 9) + i * 2)) + a * 0.08;
          p.b.rotation.x = -0.18 * a + Math.sin(t * 17 + i * 2.4) * 0.3 * ag; p.h.rotation.x = -o; p.l.rotation.x = o * 0.5;
        });
        bouche.forEach((b, i) => (b.rotation.z = Math.sin(t * 7 + i) * 0.16));
        yeux.forEach((y, i) => (y.rotation.x = Math.sin(t * 0.9 + i) * 0.16));
        // marche de côté : les pattes tirent et poussent en vague, de l'avant vers l'arrière
        pattes.forEach((p, i) => {
          const s = i < 4 ? -1 : 1, q = phase + (i % 4) * 1.57 + (s > 0 ? Math.PI : 0);
          p.rotation.z = Math.sin(t * 0.8 + i * 1.3) * 0.025 + (s * 0.24 * Math.max(0, Math.cos(q)) + 0.17 * Math.sin(q)) * a + Math.sin(t * 27 + i * 2) * 0.16 * ag;
        });
      },
      peur(k, t) {
        corps.rotation.x = 0.95 * k;
        pinces.forEach((p, i) => { p.b.rotation.x = -1.35 * k; p.h.rotation.x = -0.5 - Math.sin(t * 34 + i * 2) * 0.35; p.l.rotation.x = 0.35; });
        pattes.forEach((p, i) => (p.rotation.z = Math.sin(t * 40 + i) * 0.3));
        masques.forEach((m, i) => { m.rotation.z = m.userData.z + Math.sin(t * 25 + i * 3) * 0.2 * k; });
      },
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

  window.Creatures = { scaphandre, TENUES, baudroie, crabe, meduse, visage, maille, tube, segment, deforme, hasard, V };
})();
