// Décors : la cabine de veille et les huit salles filmées.
// Un seul jeu de lumières est partagé et déplacé d'une vue à l'autre
// (le nombre de lumières reste fixe, donc aucun shader à recompiler en jeu).
(function () {
  'use strict';
  const { maille, tube, segment, deforme, hasard, V } = window.Creatures;
  const PI = Math.PI;

  function creer(scene) {
    const T = Tex.mat, salles = {};
    const laiton = new THREE.MeshStandardMaterial({ color: 0xa8813f, metalness: 0.85, roughness: 0.36 });
    const fonte = new THREE.MeshStandardMaterial({ color: 0x1b2223, metalness: 0.6, roughness: 0.55 });
    const noir = new THREE.MeshStandardMaterial({ color: 0x060808, roughness: 0.5 });
    const verre = new THREE.MeshStandardMaterial({ color: 0x0c1614, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false });
    const algue = new THREE.MeshStandardMaterial({ color: 0x2c6238, roughness: 0.5, side: THREE.DoubleSide, emissive: 0x0a2c1e, emissiveIntensity: 0.5 });
    const lueur = (c, i) => new THREE.MeshStandardMaterial({ color: 0x111111, emissive: c, emissiveIntensity: i });

    const boite = (w, h, d, m, x, y, z, p) => maille(new THREE.BoxGeometry(w, h, d), m, x, y, z, p);
    const cyl = (r1, r2, h, m, x, y, z, p, n) => maille(new THREE.CylinderGeometry(r1, r2, h, n || 20), m, x, y, z, p);
    const plan = (w, h, m, x, y, z, rx, ry, p) => { const q = maille(new THREE.PlaneGeometry(w, h), m, x, y, z, p); q.rotation.set(rx || 0, ry || 0, 0); q.castShadow = false; return q; };

    // --- eau, caustiques, plancton -----------------------------------------
    const eauU = { t: Nuances.temps }, flaques = [];
    const eau = (w, d, y, alpha, p, teinte, amp, ech) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d, Math.min(110, Math.round(w * 11)), Math.min(110, Math.round(d * 11))), Nuances.eau(alpha, teinte, amp || 0.011, ech || 0.8));
      m.rotation.x = -PI / 2; m.position.y = y; m.receiveShadow = true; m.frustumCulled = false; p.add(m); flaques.push(m);
      return m;
    };
    // passage sombre par où entrent et sortent les pensionnaires
    const passage = (g, x, z, ry, w, h) => {
      const q = new THREE.Group(), W = w || 1.25, H = h || 2.2; q.position.set(x, 0, z); q.rotation.y = ry; g.add(q);
      const n = maille(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ color: 0x010303 }), 0, H / 2, 0.03, q); n.castShadow = n.receiveShadow = false;
      for (const c of [-1, 1]) boite(0.12, H + 0.1, 0.16, fonte, c * (W / 2 + 0.05), H / 2, 0.06, q);
      boite(W + 0.3, 0.14, 0.18, fonte, 0, H + 0.06, 0.06, q);
      for (let i = 0; i < 5; i++) for (const c of [-1, 1]) { const b = cyl(0.02, 0.02, 0.04, laiton, c * (W / 2 + 0.05), 0.3 + i * 0.43, 0.16, q, 6); b.rotation.x = PI / 2; }
    };
    const plancton = (n, w, h, d, p, taille, teinte) => {
      const g = new THREE.BufferGeometry(), a = new Float32Array(n * 3), r = hasard(n + 3);
      for (let i = 0; i < n; i++) { a[i * 3] = (r() - 0.5) * w; a[i * 3 + 1] = (r() - 0.5) * h; a[i * 3 + 2] = (r() - 0.5) * d; }
      g.setAttribute('position', new THREE.BufferAttribute(a, 3));
      const m = new THREE.Points(g, new THREE.ShaderMaterial({
        uniforms: { t: eauU.t, s: { value: taille || 5 }, c: { value: new THREE.Color(teinte || 0x9fd8cc) } },
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: `uniform float t; uniform float s; varying float o; void main(){ vec3 p=position; p.x+=sin(t*.23+p.y*3.)*.25; p.y+=sin(t*.17+p.x*2.)*.2; p.z+=cos(t*.2+p.y)*.2;
          vec4 m=modelViewMatrix*vec4(p,1.); o=max(0.,.25+.35*sin(t*.8+position.x*40.)); gl_PointSize=s/max(.6,-m.z); gl_Position=projectionMatrix*m; }`,
        fragmentShader: 'uniform vec3 c; varying float o; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(c*o*smoothstep(.5,.05,d),1.); }',
      }));
      m.frustumCulled = false; p.add(m);
      return m;
    };
    const cone = (h, r, teinte, x, y, z, p, force) => {
      const g = new THREE.ConeGeometry(r, h, 32, 1, true); g.translate(0, -h / 2, 0);
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
        uniforms: { c: { value: new THREE.Color(teinte) }, f: { value: force || 0.3 }, h: { value: h } },
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        vertexShader: 'varying float y; varying vec3 n; varying vec3 v; void main(){ y=position.y; vec4 m=modelViewMatrix*vec4(position,1.); v=-m.xyz; n=normalMatrix*normal; gl_Position=projectionMatrix*m; }',
        fragmentShader: 'uniform vec3 c; uniform float f; uniform float h; varying float y; varying vec3 n; varying vec3 v; void main(){ float k=abs(dot(normalize(n),normalize(v))); float d=1.+y/h; gl_FragColor=vec4(c*f*k*k*d*d,1.); }',
      }));
      m.position.set(x, y, z); p.add(m);
      return m;
    };

    // --- affiches et plaques -----------------------------------------------
    const affiche = (titre, sous, fond, motif) => Tex.dessin(384, 544, (g, w, h) => {
      g.fillStyle = fond; g.fillRect(0, 0, w, h);
      g.save(); motif(g, w, h); g.restore();
      g.fillStyle = '#efe6cc'; g.textAlign = 'center';
      g.font = '46px Limelight, serif'; g.fillText(titre, w / 2, h - 84, w - 30);
      g.font = '600 24px "Barlow Semi Condensed", sans-serif'; g.fillText(sous, w / 2, h - 42, w - 40);
      g.strokeStyle = '#efe6cc'; g.lineWidth = 5; g.strokeRect(13, 13, w - 26, h - 26);
      for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${20 + Math.random() * 30},${24 + Math.random() * 20},16,${Math.random() * 0.22})`; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, Math.random() * 26, Math.random() * 50, 0, 0, 7); g.fill(); }
      g.fillStyle = '#0c1210'; g.beginPath(); g.moveTo(w, 0); g.lineTo(w - 70 - Math.random() * 60, 0); g.lineTo(w, 90 + Math.random() * 60); g.fill();
    });
    const rayons = (g, w, h, c) => { g.translate(w / 2, h * 0.4); g.fillStyle = c; for (let i = 0; i < 16; i++) { g.rotate(PI / 8); g.beginPath(); g.moveTo(0, 0); g.lineTo(-22, -420); g.lineTo(22, -420); g.fill(); } };
    const affiches = [
      affiche('Kermor', 'L’océanarium que la mer visite', '#12494a', (g, w, h) => {
        rayons(g, w, h, 'rgba(239,230,204,.10)'); g.strokeStyle = '#efe6cc'; g.lineWidth = 7;
        for (let i = 0; i < 6; i++) { g.beginPath(); for (let x = -200; x <= 200; x += 8) g.lineTo(x, 90 + i * 22 + Math.sin(x * 0.045 + i) * 12); g.stroke(); }
        g.fillStyle = '#d9593f'; g.beginPath(); g.arc(0, -10, 78, 0, 7); g.fill();
      }),
      affiche('Dame Gelée', 'Ne la regardez pas trop', '#5a1f2c', (g, w, h) => {
        rayons(g, w, h, 'rgba(239,190,170,.10)'); g.fillStyle = '#f0c3ae'; g.beginPath(); g.arc(0, -20, 104, PI, 0); g.quadraticCurveTo(0, 20, -104, -20); g.fill();
        g.strokeStyle = '#f0c3ae'; g.lineWidth = 5; for (let i = -4; i <= 4; i++) { g.beginPath(); for (let y = 0; y < 180; y += 6) g.lineTo(i * 21 + Math.sin(y * 0.06 + i) * 12, y - 10); g.stroke(); }
      }),
      affiche('Le Manège', 'des Profondeurs · 2 F le tour', '#2c3a22', (g, w, h) => {
        rayons(g, w, h, 'rgba(230,220,160,.10)'); g.fillStyle = '#d9b45c'; g.beginPath(); g.ellipse(-10, 10, 116, 74, 0, 0, 7); g.fill();
        g.fillStyle = '#2c3a22'; g.beginPath(); g.moveTo(110, -30); g.lineTo(20, 20); g.lineTo(110, 56); g.fill();
        g.fillStyle = '#efe6cc'; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(34 + i * 13, 12 - i * 8); g.lineTo(44 + i * 13, 26 - i * 4); g.lineTo(48 + i * 13, 4 - i * 8); g.fill(); }
        g.strokeStyle = '#d9b45c'; g.lineWidth = 6; g.beginPath(); g.moveTo(10, -60); g.quadraticCurveTo(70, -160, 124, -76); g.stroke(); g.fillStyle = '#fff2c0'; g.beginPath(); g.arc(124, -70, 14, 0, 7); g.fill();
      }),
    ];
    const plaque = (l1, l2, w, h) => Tex.dessin(512, Math.round(512 * h / w), (g, W, H) => {
      g.fillStyle = '#d8d2b8'; g.fillRect(0, 0, W, H); g.strokeStyle = '#173a3a'; g.lineWidth = 10; g.strokeRect(12, 12, W - 24, H - 24);
      g.fillStyle = '#173a3a'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `${H * 0.34}px Limelight, serif`; g.fillText(l1, W / 2, l2 ? H * 0.4 : H * 0.52, W - 60);
      if (l2) { g.font = `600 ${H * 0.17}px "Barlow Semi Condensed", sans-serif`; g.fillText(l2, W / 2, H * 0.72, W - 60); }
      for (let i = 0; i < 14; i++) { const x = Math.random() * W, q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, 'rgba(110,56,24,.0)'); q.addColorStop(1, 'rgba(110,56,24,.5)'); g.fillStyle = q; g.fillRect(x, 0, 3 + Math.random() * 14, H); }
    });

    function salle(nom, o) {
      const g = new THREE.Group();
      g.visible = false; scene.add(g);
      const s = Object.assign({ g, fov: 74, brume: 0.075, teinte: 0x04110f, hemi: [0x34605a, 0x0a1210, 0.5], maj() {} }, o);
      salles[nom] = s;
      return s;
    }
    // coque : sol, murs, plafond
    function coque(g, w, h, d, sol, mur, plaf) {
      plan(w, d, sol, 0, 0, 0, -PI / 2, 0, g);
      plan(w, d, plaf, 0, h, 0, PI / 2, 0, g);
      plan(w, h, mur, 0, h / 2, -d / 2, 0, 0, g);
      plan(w, h, mur, 0, h / 2, d / 2, 0, PI, g);
      plan(d, h, mur, -w / 2, h / 2, 0, 0, PI / 2, g);
      plan(d, h, mur, w / 2, h / 2, 0, 0, -PI / 2, g);
    }
    const tuyau = (g, pts, r, m) => {
      const q = tube(pts, r, m || T('rouille', 1, 4, { metalness: 0.4 }), g, pts.length * 10, 10);
      for (const p of pts.slice(1, -1)) maille(new THREE.SphereGeometry(r * 1.35, 12, 8), m || T('rouille', 1, 4, { metalness: 0.4 }), p[0], p[1], p[2], g);
      return q;
    };
    const lampe = (g, x, y, z, teinte, l) => {
      segment(V(x, y + (l || 0.6), z), V(x, y, z), 0.008, 0.008, noir, g, 6);
      const a = maille(new THREE.ConeGeometry(0.24, 0.17, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0x24453f, side: THREE.DoubleSide, roughness: 0.4, metalness: 0.3 }), x, y, z, g);
      const m = lueur(teinte, 4), b = maille(new THREE.SphereGeometry(0.055, 14, 10), m, x, y - 0.06, z, g);
      a.castShadow = b.castShadow = false;
      return m;
    };
    const kelp = (g, n, x0, x1, z0, z1, h, y) => {
      const r = hasard(Math.round((x0 + 20) * 31 + n)), brins = [];
      for (let i = 0; i < n; i++) {
        const H = h * (0.5 + r() * 0.6), q = new THREE.PlaneGeometry(0.16 + r() * 0.1, H, 2, 16);
        q.translate(0, H / 2, 0);
        deforme(q, (v) => { v.x *= 0.7 + 0.5 * Math.sin(v.y * 6 + i); v.z += Math.sin(v.y * 2 + i) * 0.16; v.x += Math.sin(v.y * 1.4 + i * 2) * 0.13; });
        const m = maille(q, algue, x0 + r() * (x1 - x0), y || 0, z0 + r() * (z1 - z0), g);
        m.rotation.y = r() * PI; brins.push(m);
      }
      return (t) => brins.forEach((b, i) => { b.rotation.z = Math.sin(t * 0.6 + i) * 0.09; b.rotation.x = Math.cos(t * 0.45 + i * 2) * 0.07; });
    };
    const poissons = (g, n, rayon, x, y, z) => {
      const geo = new THREE.SphereGeometry(0.07, 12, 8); geo.scale(0.35, 0.6, 1.5);
      const q = new THREE.ConeGeometry(0.05, 0.09, 4); q.rotateX(PI / 2); q.scale(0.3, 1, 1); q.translate(0, 0, -0.13);
      const m = new THREE.MeshStandardMaterial({ color: 0x8fb0a8, metalness: 0.6, roughness: 0.3 }), l = [];
      for (let i = 0; i < n; i++) { const p = new THREE.Group(); p.add(new THREE.Mesh(geo, m), new THREE.Mesh(q, m)); g.add(p); l.push(p); }
      return (t) => l.forEach((p, i) => {
        const a = t * 0.22 + (i / n) * 1.7 + Math.sin(i * 7) * 0.2, R = rayon * (1 + 0.16 * Math.sin(i * 3.1));
        p.position.set(x + Math.cos(a) * R, y + Math.sin(t * 0.5 + i) * 0.16 + Math.sin(i * 5) * 0.42, z + Math.sin(a) * R * 0.6);
        p.rotation.y = -a + Math.sin(t * 6 + i) * 0.16;
      });
    };

    // === 1. Galerie des scaphandres ==========================================
    {
      const s = salle('galerie', { nappe: 0.6, cam: [[0.9, 2.6, 3.35], [0.75, 0.95, -1.7]], droit: [[-0.25, 2.7, 3.4], [-0.2, 0.95, -1.7]], fov: 80, hemi: [0x3a6a62, 0x0b1412, 0.55],
        cle: { p: [-0.6, 3.0, 1.2], v: [-0.6, 0.5, -2.2], c: 0xffd9a0, i: 34, a: 0.95 },
        second: { p: [1.7, 3.0, 1.5], v: [2.75, 1.25, -1.35], c: 0xbfeadb, i: 46, a: 0.36 }, volume: 0.45, points: [[-3.2, 2.1, -1.2, 0x52c8b0, 1.6], [2.75, 2.5, -1.0, 0x9ff0d0, 2.5]] });
      passage(s.g, -4.47, 2.8, PI / 2);
      const g = s.g;
      coque(g, 9, 3.3, 7, T('damier', 4, 3), T('tole', 3, 1.2), T('beton', 3, 3));
      boite(9, 0.16, 0.06, T('bois', 4, 0.2), 0, 1.0, -3.46, g);
      // trois socles côte à côte ; la vitrine se lève quand son occupant sort
      s.vitrines = {};
      [['odile', 'Odile', 'soudeuse · 1938 – 1987'], ['firmin', 'Firmin', 'renfloueur · 1926 – 1987'], ['anselme', 'Anselme', 'scaphandrier · 1931 – 1987']].forEach(([cle, nom, sous], i) => {
        const x = -3.35 + i * 1.45;
        cyl(0.62, 0.7, 0.24, T('ecaille', 2, 0.5), x, 0.12, -2.2, g, 28);
        cyl(0.63, 0.63, 0.03, laiton, x, 0.25, -2.2, g, 28);
        if (cle !== 'anselme') {
          const v = maille(new THREE.CylinderGeometry(0.6, 0.6, 2.35, 32, 1, true), verre, x, 1.42, -2.2, g);
          v.castShadow = false; s.vitrines[cle] = v;
        } else { // la sienne est brisée depuis longtemps
          const rr = hasard(5);
          for (let k = 0; k < 16; k++) { const e = maille(new THREE.CircleGeometry(0.05 + rr() * 0.12, 3), verre, x + (rr() - 0.5) * 1.8, 0.012, -1.5 + rr() * 1.1, g); e.rotation.x = -PI / 2; e.rotation.z = rr() * 6; e.castShadow = false; }
        }
        const pl = maille(new THREE.PlaneGeometry(0.62, 0.24), plaque(nom, sous, 0.62, 0.24), x, 0.14, -1.49, g); pl.rotation.x = -0.12;
        cyl(0.66, 0.66, 0.1, laiton, x, 2.64, -2.2, g, 28);
      });
      // le quatrième tube, à l'écart, encore plein : l'eau y baisse cran par cran
      {
        const x = 2.75, z = -1.35, q = new THREE.Group(); q.position.set(x, 0, z); g.add(q); s.tube = q;
        cyl(0.74, 0.84, 0.3, T('ecaille', 2, 0.5), 0, 0.15, 0, q, 32); cyl(0.75, 0.75, 0.05, laiton, 0, 0.31, 0, q, 32); cyl(0.78, 0.8, 0.22, T('rouille', 2, 0.4, { metalness: 0.4 }), 0, 2.72, 0, q, 32);
        for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.283 + 0.6; cyl(0.025, 0.025, 2.4, fonte, Math.cos(a) * 0.73, 1.5, Math.sin(a) * 0.73, q, 8); }
        s.glace = maille(new THREE.CylinderGeometry(0.68, 0.68, 2.32, 40, 1, true), new THREE.MeshStandardMaterial({ color: 0x0a1412, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.14, depthWrite: false }), 0, 1.48, 0, q); s.glace.castShadow = false;
        const go = new THREE.CylinderGeometry(0.655, 0.655, 1, 40, 1, true); go.translate(0, 0.5, 0);
        s.saumure = maille(go, new THREE.MeshBasicMaterial({ color: 0x0e4a3e, transparent: true, opacity: 0.4, depthWrite: false }), 0, 0.33, 0, q); s.saumure.castShadow = s.saumure.receiveShadow = false;
        s.surface = maille(new THREE.CircleGeometry(0.655, 40), new THREE.MeshBasicMaterial({ color: 0x3f9c86, transparent: true, opacity: 0.7, side: THREE.DoubleSide }), 0, 1, 0, q); s.surface.rotation.x = -PI / 2; s.surface.castShadow = false;
        s.flaque = maille(new THREE.CircleGeometry(1.5, 40), new THREE.MeshStandardMaterial({ color: 0x06211d, roughness: 0.03, metalness: 0.3, transparent: true, opacity: 0, depthWrite: false }), -0.35, 0.012, 0.3, q); s.flaque.rotation.x = -PI / 2; s.flaque.castShadow = false;
        const pl = maille(new THREE.PlaneGeometry(0.72, 0.28), plaque('La Vive', 'ne pas taper · ne pas courir', 0.72, 0.28), -0.42, 0.17, 0.75, q); pl.rotation.set(-0.12, -0.5, 0);
        const ch = Modeles.creer('applique').objet; ch.position.set(x, 2.2, -3.42); g.add(ch);
        s.voyant = lueur(0xff4326, 2); maille(new THREE.SphereGeometry(0.045, 14, 10), s.voyant, 0, 2.88, 0.3, q).castShadow = false;
        // k : eau restante ; ouvert : hauteur du cylindre, de 0 à 1
        s.niveauVive = (k, ouvert) => { s.glace.position.y = 1.48 + 2.3 * ouvert; s.glace.visible = ouvert < 0.97; s.saumure.visible = s.surface.visible = ouvert < 0.25 && k > 0.02; s.flaque.material.opacity = 0.7 * ouvert; s.saumure.scale.y = Math.max(0.01, 2.25 * k); s.surface.position.y = 0.33 + 2.25 * k; s.voyant.emissiveIntensity = ouvert > 0.1 ? 0.1 : 1 + 6 * (1 - k); };
        s.niveauVive(1, 0);
      }
      [0, 1, 2].forEach((i) => { const a = plan(0.95, 1.35, affiches[i], -4.47, 1.75, 1.7 - i * 1.35, 0, PI / 2, g); a.rotation.z = (i - 1) * 0.02; });
      tuyau(g, [[-4.3, 3.05, -3.2], [4.3, 3.05, -3.2], [4.3, 3.05, 3]], 0.07);
      s.lum = lampe(g, -0.6, 2.85, 1.2, 0xffd9a0, 0.45);
      eau(9, 7, 0.045, 0.3, g, 0, 0.009, 0.7);
    }

    // === 2. Hall des visiteurs ===============================================
    {
      const s = salle('hall', { nappe: 0.8, cam: [[-4.4, 3.5, 4.2], [0.7, 1.2, -1.2]], hemi: [0x35615c, 0x0b1210, 0.5],
        cle: { p: [1.4, 4.2, 1.8], v: [-0.3, 0.2, -0.8], c: 0xcfeee0, i: 46, a: 0.9 },
        second: { p: [4.7, 4.25, -4.3], v: [-1.6, 0, 1.2], c: 0x90d0ea, i: 95, a: 0.6 }, points: [[4.2, 1.3, -2.6, 0xff9a50, 5], [-3.8, 2.4, -3, 0x3fb8a8, 4]] });
      passage(s.g, 1.3, -4.97, 0); passage(s.g, 5.47, -0.4, -PI / 2); passage(s.g, 5.47, 2.7, -PI / 2);
      const g = s.g;
      coque(g, 11, 4.4, 10, T('damier', 5, 4.5), T('carreaux', 3, 1.2), T('beton', 3, 3));
      // squelette de baleine suspendu
      const os = T('porcelaine', 1, 1), w = new THREE.Group(), ep = [];
      for (let i = 0; i <= 26; i++) { const t = i / 26; ep.push(V(-3 + t * 6, Math.sin(t * PI) * 0.22 - t * t * 0.42, 0)); }
      tube(ep, 0.05, os, w, 60);
      ep.forEach((p, i) => {
        const vb = boite(0.09, 0.15, 0.13, os, p.x, p.y, 0, w); vb.rotation.z = 0.1;
        segment(p, V(p.x, p.y + 0.25 - i * 0.004, 0), 0.02, 0.01, os, w, 6);
        if (i > 4 && i < 18) for (const c of [-1, 1]) { const q = Math.sin(((i - 4) / 14) * PI); tube([[p.x, p.y, 0], [p.x + 0.06, p.y - 0.12, c * 0.52 * q], [p.x + 0.12, p.y - 0.62 * q, c * 0.62 * q], [p.x + 0.16, p.y - 1.08 * q, c * 0.24 * q]], 0.02, os, w, 14, 6); }
      });
      for (const c of [-1, 1]) { tube([[-3, 0, c * 0.12], [-3.6, -0.02, c * 0.44], [-4.4, -0.24, c * 0.26], [-4.85, -0.36, 0]], 0.055, os, w, 24); tube([[-3, -0.14, c * 0.2], [-3.7, -0.42, c * 0.58], [-4.6, -0.55, c * 0.3], [-4.95, -0.52, 0]], 0.045, os, w, 24); }
      const cr = maille(deforme(new THREE.SphereGeometry(0.4, 24, 18), (v) => { v.x *= 1.35; v.y *= 0.72; }), os, -3.05, 0.02, 0, w); cr.castShadow = true;
      w.position.set(1.0, 3.1, -1.4); w.rotation.y = 0.35; w.scale.setScalar(0.92); g.add(w);
      for (const x of [-1.6, 1.8]) segment(V(x + 1, 4.4, -1.4 - x * 0.3), V(x + 1, 3.1, -1.4 - x * 0.3), 0.006, 0.006, noir, g, 5);
      s.maj = (t) => { w.rotation.z = Math.sin(t * 0.4) * 0.012; w.rotation.x = Math.sin(t * 0.3) * 0.02; };
      // guichet et tourniquet
      boite(2.6, 1.06, 0.7, T('bois', 2, 1), 3.4, 0.53, -3.6, g); boite(2.8, 0.06, 0.86, laiton, 3.4, 1.09, -3.6, g);
      plan(2.4, 0.62, plaque('Billets', 'fermé à marée haute', 2.4, 0.62), 3.4, 2.6, -4.96, 0, 0, g);
      for (const x of [2.2, 4.6]) cyl(0.03, 0.03, 1.4, laiton, x, 1.8, -3.6, g);
      cyl(0.09, 0.12, 1.1, fonte, -0.4, 0.55, -2.9, g);
      for (let i = 0; i < 3; i++) { const a = (i / 3) * 6.28 + 0.4; segment(V(-0.4, 0.95, -2.9), V(-0.4 + Math.cos(a) * 0.62, 0.86, -2.9 + Math.sin(a) * 0.62), 0.024, 0.024, laiton, g); }
      for (const x of [-4.9, 4.9]) for (const z of [-2]) { cyl(0.24, 0.28, 4.4, T('tole', 1, 2), x * 0.88, 2.2, z, g); cyl(0.36, 0.38, 0.2, fonte, x * 0.88, 0.1, z, g); }
      affiches.forEach((m, i) => plan(1.1, 1.56, m, -3.6 + i * 1.5, 1.9, -4.97, 0, 0, g));
      boite(1.7, 0.09, 0.42, T('bois', 1, 1), -2.6, 0.46, 1.6, g); for (const x of [-3.3, -1.9]) boite(0.06, 0.45, 0.36, fonte, x, 0.22, 1.6, g);
      eau(11, 10, 0.07, 0.42, g, 0, 0.016, 1.0);
      s.place = V(-0.4, 0, 0.2);
    }

    // === 3. Atelier ==========================================================
    {
      const s = salle('atelier', { nappe: 1.0, cam: [[3.1, 2.7, 2.9], [-0.5, 0.9, -1.2]], fov: 76, hemi: [0x46584a, 0x0c0f0c, 0.45],
        cle: { p: [-0.7, 2.7, 0.1], v: [-0.7, 0, -0.5], c: 0xffc27a, i: 30, a: 1.08 },
        second: { p: [3.5, 2.75, -2.3], v: [-1.6, 0.1, 0.4], c: 0x58d0ba, i: 34, a: 0.6 }, points: [[2.6, 1.5, -2.4, 0x4ad0b4, 2.4], [-2.9, 1.2, 1.6, 0xff6a40, 1.6]] });
      passage(s.g, -3.77, 2.5, PI / 2, 1.0); passage(s.g, 3.77, -1.2, -PI / 2);
      { const t = maille(new THREE.CircleGeometry(0.46, 28), new THREE.MeshBasicMaterial({ color: 0x010303 }), -3.76, 0.5, -1.75, s.g); t.rotation.y = PI / 2; t.castShadow = false; const c = maille(new THREE.TorusGeometry(0.48, 0.05, 10, 32), fonte, -3.75, 0.5, -1.75, s.g); c.rotation.y = PI / 2; }
      const g = s.g, r = hasard(8);
      coque(g, 7.6, 3.1, 6.6, T('beton', 3, 3), T('tole', 2.6, 1.1), T('beton', 2, 2));
      boite(4.2, 0.09, 0.95, T('bois', 3, 0.7), -1.2, 0.92, -2.7, g);
      for (const x of [-3.1, 0.7]) for (const z of [-3.0, -2.4]) boite(0.1, 0.9, 0.1, T('bois', 0.3, 1), x, 0.45, z, g);
      plan(4.2, 1.3, T('bois', 3, 1), -1.2, 1.85, -3.26, 0, 0, g);
      for (let i = 0; i < 13; i++) { const x = -3.1 + i * 0.32, l = 0.2 + r() * 0.3; boite(0.03 + r() * 0.03, l, 0.025, i % 3 ? fonte : laiton, x, 2.2 - l / 2, -3.22, g); if (i % 2) boite(0.1, 0.05, 0.03, fonte, x, 2.2 - l, -3.22, g); }
      // étagère de masques
      for (let j = 0; j < 3; j++) {
        boite(0.42, 0.04, 3.2, T('bois', 1, 2), -3.56, 0.8 + j * 0.68, 0.3, g);
        for (let i = 0; i < 7; i++) { if (r() < 0.12) continue; const m = Creatures.visage(); m.position.set(-3.47, 0.99 + j * 0.68, -1.1 + i * 0.46); m.rotation.y = PI / 2 + (r() - 0.5) * 0.5; m.rotation.z = (r() - 0.5) * 0.3; m.scale.setScalar(0.95); m.castShadow = true; g.add(m); }
      }
      // tête de scaphandre et bocaux sur l'établi
      const cas = Modeles.creer('casque', { side: THREE.DoubleSide }).objet; cas.position.set(0.25, 0.97, -2.65); cas.rotation.y = 0.5; g.add(cas);
      for (let i = 0; i < 4; i++) { const x = -2.7 + i * 0.36; const b = cyl(0.11, 0.11, 0.32, verre, x, 1.13, -2.8, g); b.castShadow = false; cyl(0.115, 0.115, 0.03, laiton, x, 1.3, -2.8, g); const f = maille(new THREE.SphereGeometry(0.06, 14, 10), T('peau', 1, 1), x, 1.1, -2.8, g); f.scale.set(0.8, 1.4, 0.7); }
      for (let i = 0; i < 5; i++) { const x = 0.9 + i * 0.45, z = -0.8 - (i % 2) * 0.8, l = 0.8 + r() * 0.8; for (let k = 0; k < l / 0.075; k++) { const m = maille(new THREE.TorusGeometry(0.03, 0.008, 6, 12), fonte, x, 3.05 - k * 0.075, z, g); m.rotation.y = k % 2 ? PI / 2 : 0; m.scale.y = 1.45; } }
      boite(1.0, 0.8, 0.8, T('bois', 1, 1), 2.6, 0.4, -2.7, g); boite(0.8, 0.6, 0.7, T('bois', 1, 1), 2.7, 1.1, -2.72, g).rotation.y = 0.2;
      s.lum = lampe(g, -0.7, 2.55, 0.1, 0xffc27a, 0.55);
      tuyau(g, [[3.6, 0.3, -3], [3.6, 2.8, -3], [3.6, 2.8, 3]], 0.09); tuyau(g, [[-3.6, 2.85, 3], [-3.6, 2.85, -3.1], [3.4, 2.85, -3.1]], 0.05, T('cuivre', 1, 4, { metalness: 0.7 }));
      eau(7.6, 6.6, 0.055, 0.36, g, 0, 0.012, 0.7);
      s.place = V(0.35, 0, -0.7);
    }

    // === 4 et 7. Coursives ===================================================
    const coursive = (nom, mur, teinte, cote) => {
      const s = salle(nom, { cam: [[cote * 0.95, 2.35, 4.1], [-cote * 0.1, 0.95, -2.4]], fov: 70, brume: 0.13, nappe: 2.6, hemi: [0x33564e, 0x0a100e, 0.4],
        cle: { p: [0, 2.5, 0.6], v: [0, 0, -1.5], c: teinte, i: 24, a: 1.0 },
        second: { p: [0, 2.36, -4.5], v: [0, 0.4, 0], c: 0xff4326, i: 46, a: 0.52 }, phare: true, points: [[0, 2.2, -3.6, 0xff5a3a, 2], [cote * -0.9, 0.5, 2.4, 0x3ab8a4, 1.6]] });
      const g = s.g;
      coque(g, 2.7, 2.7, 10, T('beton', 1.4, 5), T(mur, 5, 1.4), T('tole', 1.3, 5));
      for (let i = 0; i < 6; i++) { const z = -4.2 + i * 1.6; for (const x of [-1.31, 1.31]) boite(0.12, 2.7, 0.14, fonte, x, 1.35, z, g); boite(2.7, 0.13, 0.14, fonte, 0, 2.64, z, g); }
      tuyau(g, [[-1.15, 2.35, -4.9], [-1.15, 2.35, 4.9]], 0.09); tuyau(g, [[-1.18, 2.1, -4.9], [-1.18, 2.1, 1.2], [-1.18, 0.4, 1.2], [-1.18, 0.4, 4.9]], 0.05, T('cuivre', 1, 6, { metalness: 0.7 }));
      tuyau(g, [[1.18, 0.35, -4.9], [1.18, 0.35, 4.9]], 0.07);
      // écoutille du fond
      const an = maille(new THREE.TorusGeometry(0.98, 0.12, 14, 44), fonte, 0, 1.2, -4.94, g); an.scale.z = 0.7;
      const fd = maille(new THREE.CircleGeometry(0.96, 40), noir, 0, 1.2, -4.96, g); fd.castShadow = false;
      for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.28; const b = cyl(0.028, 0.028, 0.06, laiton, Math.cos(a) * 1.05, 1.2 + Math.sin(a) * 1.05, -4.85, g, 6); b.rotation.x = PI / 2; }
      s.alarme = lueur(0xff4326, 5); const al = maille(new THREE.SphereGeometry(0.07, 14, 10), s.alarme, 0, 2.42, -4.86, g); al.castShadow = false;
      s.lum = lampe(g, 0, 2.38, 0.6, teinte, 0.3);
      eau(2.7, 10, 0.13, 0.55, g, 0, 0.026, 0.9);
      s.g = g;
      return s;
    };
    {
      const b = coursive('babord', 'tole', 0xe8f0c8, 1);
      plan(0.9, 0.34, plaque('Bâbord', 'cabine de veille', 0.9, 0.34), 1.335, 1.75, -1.0, 0, -PI / 2, b.g);
      b.place = V(0.05, 0, -1.6);
      const t = coursive('tribord', 'carreaux', 0xb8e8e0, -1);
      for (let i = 0; i < 3; i++) { const m = maille(new THREE.TorusGeometry(0.36, 0.06, 12, 30), laiton, 1.32, 1.5, -2.8 + i * 1.6, t.g); m.rotation.y = PI / 2; const f = maille(new THREE.CircleGeometry(0.35, 28), lueur(0x0f5a56, 0.7), 1.33, 1.5, -2.8 + i * 1.6, t.g); f.rotation.y = -PI / 2; f.castShadow = false; }
      t.place = V(0, 0, -1.4);
    }

    // === 5. Tunnel de verre ==================================================
    {
      const s = salle('tunnel', { cam: [[0.75, 2.05, 5.4], [-0.15, 1.05, -2.2]], fov: 72, brume: 0.1, teinte: 0x06302e, hemi: [0x5fb8ac, 0x0a1a18, 0.75],
        cle: { p: [1.2, 5.6, -0.5], v: [0, 0, -1.4], c: 0x9ff0dc, i: 95, a: 0.7 }, caustiques: { p: [0, 7, -1], v: [0, 0, -1], i: 160, a: 0.9 }, second: { p: [-4.5, 6.2, -4.5], v: [0.3, 0, -1.6], c: 0x9ff0dc, i: 130, a: 0.42 }, volume: 1.5,
        points: [[-3, 1.2, -4, 0x36c8b0, 9], [3, 1, 1.5, 0x2aa090, 6]] });
      const g = s.g;
      plan(3.1, 14, T('tole', 2, 7), 0, 0, 0, -PI / 2, 0, g);
      const v = maille(new THREE.CylinderGeometry(1.5, 1.5, 14, 48, 1, true, -PI / 2, PI), new THREE.MeshStandardMaterial({ color: 0x8fd8cc, roughness: 0.08, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }), 0, 0.75, 0, g);
      v.rotation.set(-PI / 2, 0, 0); v.rotation.order = 'YXZ'; v.castShadow = false; v.receiveShadow = false;
      v.geometry.rotateY(PI / 2 * 0);
      for (const x of [-1.5, 1.5]) boite(0.12, 0.78, 14, T('tole', 7, 0.5), x, 0.38, 0, g);
      for (let i = 0; i < 8; i++) { const m = maille(new THREE.TorusGeometry(1.52, 0.075, 12, 40, PI), T('rouille', 6, 1, { metalness: 0.5 }), 0, 0.75, -6.4 + i * 1.8, g); m.castShadow = true; }
      plan(40, 30, T('roche', 9, 7), 0, -0.3, 0, -PI / 2, 0, g);
      const r = hasard(12);
      for (let i = 0; i < 22; i++) { const c = i % 2 ? 1 : -1, b = maille(deforme(new THREE.IcosahedronGeometry(0.5 + r() * 0.9, 3), (q) => q.multiplyScalar(0.8 + Tex.champ('a', (q.x + 3) * 60 + i * 40, (q.y + q.z + 3) * 60) * 0.5)), T('roche', 1, 1), c * (2.6 + r() * 4), -0.2, -7 + r() * 13, g); b.scale.y = 0.7 + r() * 0.8; }
      const k1 = kelp(g, 24, -5, -2, -7, 5, 4.4, -0.2), k2 = kelp(g, 24, 2, 5, -7, 5, 4.4, -0.2), pf = poissons(g, 22, 3.6, 0, 3.2, -3);
      plancton(420, 9, 6, 14, g, 9).position.y = 2.6;
      s.maj = (t) => { k1(t); k2(t); pf(t); };
      s.place = V(-0.1, 0, -1.2);
    }

    // === 6. Grotte des abysses ===============================================
    {
      const s = salle('grotte', { nappe: 2.2, cam: [[2.9, 2.75, 3.3], [-0.35, 0.95, -1.1]], fov: 74, brume: 0.085, teinte: 0x030c10, hemi: [0x24505a, 0x080c0c, 0.55],
        cle: { p: [-0.6, 3.6, 1.2], v: [-0.6, 0.3, -1.2], c: 0x8fd4e0, i: 38, a: 0.75 },
        second: { p: [2.9, 2.7, -2.7], v: [-1.2, 0.2, 0.2], c: 0x78b8d8, i: 36, a: 0.55 }, volume: 1.3, points: [[-2.7, 0.8, -1.9, 0xff6a9a, 5], [2.4, 0.7, -2.2, 0x48e0c0, 5]] });
      const g = s.g, r = hasard(61);
      const paroi = maille(deforme(new THREE.SphereGeometry(4.6, 72, 48), (v) => { v.y *= 0.82; v.multiplyScalar(0.82 + Tex.champ('a', (Math.atan2(v.z, v.x) / 6.283) * 512 * 2, v.y * 55 + 200) * 0.42); }), T('roche', 6, 4).clone(), 0, 0.6, 0, g);
      paroi.material.side = THREE.BackSide; paroi.castShadow = false;
      plan(12, 12, T('roche', 4, 4), 0, 0, 0, -PI / 2, 0, g);
      for (let i = 0; i < 26; i++) { const h = 0.3 + r() * 1.3, a = r() * 6.28, d = 1.9 + r() * 1.8, m = maille(deforme(new THREE.ConeGeometry(0.14 + r() * 0.16, h, 9, 6), (v) => { v.x += (Tex.champ('b', v.y * 200 + i * 60, i * 31) - 0.5) * 0.14; }), T('roche', 1, 1), Math.cos(a) * d, i % 2 ? h / 2 : 3.7 - h / 2, Math.sin(a) * d - 0.4, g); if (!(i % 2)) m.rotation.x = PI; }
      const cor = [lueur(0xff5a8c, 1.5), lueur(0x3ce0c0, 1.5), lueur(0xe8a048, 1.2)];
      for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = 2.1 + r() * 1.2, x = Math.cos(a) * d, z = Math.sin(a) * d - 0.3, n = 3 + (r() * 4 | 0); for (let k = 0; k < n; k++) { const h = 0.12 + r() * 0.34, px = x + (r() - 0.5) * 0.3, pz = z + (r() - 0.5) * 0.3; segment(V(px, 0, pz), V(px + (r() - 0.5) * 0.1, h, pz), 0.018, 0.012, T('roche', 1, 1), g, 6); const c = maille(new THREE.SphereGeometry(0.03 + r() * 0.05, 12, 8, 0, 6.3, 0, 1.7), cor[i % 3], px, h, pz, g); c.castShadow = false; } }
      { const t = maille(new THREE.CircleGeometry(1.0, 30), new THREE.MeshBasicMaterial({ color: 0x010303 }), 2.75, 0.95, -2.3, g); t.scale.y = 1.3; t.rotation.y = -0.85; t.castShadow = false; }
      // estrade du manège
      cyl(1.25, 1.35, 0.2, T('bois', 4, 0.4), -0.5, 0.1, -1.1, g, 40); cyl(1.27, 1.27, 0.05, laiton, -0.5, 0.21, -1.1, g, 40);
      for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.28; const b = maille(new THREE.SphereGeometry(0.034, 10, 8), lueur(0xffc860, i % 3 ? 0.05 : 2.4), -0.5 + Math.cos(a) * 1.33, 0.13, -1.1 + Math.sin(a) * 1.33, g); b.castShadow = false; }
      cyl(0.03, 0.03, 0.9, laiton, -0.5, 0.66, -1.95, g);
      plancton(160, 7, 3.4, 7, g, 6, 0x8fc8e0).position.y = 1.7;
      eau(12, 12, 0.06, 0.4, g, 0x08262e, 0.013, 0.9);
      s.place = V(-0.5, 0.2, -1.05);
    }

    // === 8. Grand Bassin =====================================================
    {
      const s = salle('bassin', { cam: [[-4.2, 2.3, 4.2], [1.2, 1.7, -1.5]], fov: 76, brume: 0.082, teinte: 0x063a38, hemi: [0x4fb0a4, 0x06201c, 0.8],
        cle: { p: [1, 8, -1], v: [0.4, 0, -1], c: 0x8fe8d4, i: 120, a: 0.6 }, caustiques: { p: [0, 9, 0], v: [0, 0, -1], i: 300, a: 0.95 }, second: { p: [-3.4, 8.4, -5.6], v: [0.4, 0, -2.4], c: 0x8fe8d4, i: 150, a: 0.4 }, volume: 1.6,
        points: [[3.4, 1.75, -4.4, 0xffc27a, 9], [-3, 1, -4, 0x2ab09c, 6]] });
      const g = s.g, r = hasard(71);
      const sol = new THREE.PlaneGeometry(40, 40, 60, 60); deforme(sol, (v) => { v.z = (Tex.champ('a', (v.x + 20) * 12, (v.y + 20) * 12) - 0.5) * 1.5; });
      maille(sol, T('roche', 9, 9), 0, 0, 0, g).rotation.x = -PI / 2;
      // gradins engloutis et colonnes
      for (let i = 0; i < 4; i++) boite(7 - i * 0.4, 0.42, 0.9, T('beton', 4, 0.6), -2.6, 0.2 + i * 0.42, -4.6 - i * 0.9, g);
      for (let i = 0; i < 5; i++) { const x = -5 + i * 2.3, h = i === 2 ? 1.3 : 4.6; const c = cyl(0.26, 0.3, h, T('beton', 1, 3), x, h / 2 - 0.1, -8 + (i % 2) * 0.6, g); if (i === 2) c.rotation.z = 0.14; }
      // la cabine de veille vue du dehors : un hublot éclairé et une silhouette
      const cab = new THREE.Group(); cab.position.set(3.7, 0, -5.4); cab.rotation.y = -0.55; g.add(cab);
      maille(new THREE.CylinderGeometry(1.9, 2.0, 3.4, 36), T('tole', 4, 2), 0, 1.7, -1.2, cab);
      maille(new THREE.SphereGeometry(1.9, 36, 14, 0, 6.3, 0, PI / 2), T('tole', 4, 1), 0, 3.4, -1.2, cab).scale.y = 0.45;
      const hub = Tex.dessin(256, 256, (c, w, h) => {
        const q = c.createRadialGradient(w / 2, h * 0.35, 10, w / 2, h / 2, w * 0.6); q.addColorStop(0, '#ffdf9e'); q.addColorStop(0.6, '#a9662c'); q.addColorStop(1, '#2a1408');
        c.fillStyle = q; c.fillRect(0, 0, w, h); c.fillStyle = '#0a0705'; c.beginPath(); c.arc(w / 2, h * 0.5, 30, 0, 7); c.fill();
        c.beginPath(); c.moveTo(w * 0.24, h); c.quadraticCurveTo(w * 0.28, h * 0.66, w / 2, h * 0.64); c.quadraticCurveTo(w * 0.72, h * 0.66, w * 0.76, h); c.fill();
      });
      hub.emissive = new THREE.Color(0xffffff); hub.emissiveMap = hub.map; hub.emissiveIntensity = 1.2; s.hublot = hub;
      const hh = maille(new THREE.CircleGeometry(0.62, 40), hub, 0, 1.75, 0.74, cab); hh.castShadow = false;
      const ba = maille(new THREE.TorusGeometry(0.68, 0.09, 12, 44), T('cuivre', 6, 1, { metalness: 0.7 }), 0, 1.75, 0.74, cab); ba.castShadow = true;
      for (let i = 0; i < 9; i++) { const b = maille(deforme(new THREE.IcosahedronGeometry(0.4 + r() * 0.8, 3), (q) => q.multiplyScalar(0.8 + Tex.champ('a', (q.x + 3) * 60 + i * 40, (q.y + q.z + 3) * 60) * 0.5)), T('roche', 1, 1), -5 + r() * 10, 0, -4.5 + r() * 4, g); b.scale.y = 0.7; }
      const k1 = kelp(g, 26, -6, -2.4, -4.5, 1.4, 4.2, -0.2), k2 = kelp(g, 14, 0.4, 5.6, -7.5, -6.6, 5, -0.2), pf = poissons(g, 30, 3.0, 0, 2.9, -2.2);
      for (let i = 0; i < 6; i++) { const c = cone(7, 0.55 + r() * 0.7, 0x8fe8d4, -3 + i * 1.3, 7.2, -3 + r() * 3, g, 0.055); c.rotation.z = 0.16; c.rotation.x = -0.1; }
      plancton(520, 11, 6, 11, g, 10).position.set(0, 2.8, -1);
      s.maj = (t) => { k1(t); k2(t); pf(t); };
      s.places = [V(-0.9, 5.0, -5.6), V(0.1, 3.3, -3.0), V(1.7, 2.6, -2.6)];
    }

    // === 9. La jetée : la mer, le phare et le ciel ============================
    {
      const s = salle('jetee', { contact: 0.6, cam: [[-3.2, 4.3, 9.5], [3.2, 2.6, -20]], fov: 58, brume: 0.0009, teinte: 0x0a1c20, hemi: [0x5a8a96, 0x0a1416, 0.5], loin: 1500, volume: 0,
        cle: { p: [42, 46, -60], v: [0, 0, -12], c: 0xb8dcec, i: 1.5, a: 0.42, d: 0, loin: 170 }, points: [] });
      const g = s.g, r = hasard(97);
      s.dome = new THREE.Mesh(new THREE.SphereGeometry(1200, 48, 32), Nuances.domeMat()); s.dome.frustumCulled = false; s.dome.renderOrder = -5; g.add(s.dome);
      // grille polaire : fine près de la caméra, lâche au large
      const po = [], ix = [], NA = 220, NR = 190;
      for (let i = 0; i <= NR; i++) { const R = 1.2 + 1100 * Math.pow(i / NR, 3.4); for (let j = 0; j <= NA; j++) { const a = -PI * 0.86 + (j / NA) * PI * 0.72; po.push(-3.2 + Math.cos(a) * R, 0, 12 + Math.sin(a) * R); } }
      for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + NA + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
      const og = new THREE.BufferGeometry(); og.setAttribute('position', new THREE.Float32BufferAttribute(po, 3)); og.setIndex(ix);
      s.mer = new THREE.Mesh(og, Nuances.oceanMat()); s.mer.material.side = THREE.DoubleSide; s.mer.frustumCulled = false; g.add(s.mer);
      // jetée de pierre, bornes et garde-corps
      const pierre = T('beton', 2, 2), rouille = T('rouille', 1, 2, { metalness: 0.4 });
      for (let i = 0; i < 12; i++) { const z = 7 - i * 2.35, x = Math.sin(i * 0.23) * 0.5; const b = boite(2.6, 3.4, 2.28, pierre, x, -0.5 + (r() - 0.5) * 0.07, z, g); b.rotation.y = (r() - 0.5) * 0.03; if (i < 11) { cyl(0.035, 0.04, 1.05, rouille, x + 1.16, 1.7, z, g, 8); segment(V(x + 1.16, 2.18, z + 1.15), V(x + 1.16, 2.16, z - 1.15), 0.022, 0.022, rouille, g, 6); } if (i % 4 === 1) cyl(0.16, 0.2, 0.42, fonte, x - 1.0, 1.4, z, g, 14); }
      const roc = (x, y, z, t, k) => { const m = maille(deforme(new THREE.IcosahedronGeometry(t, 4), (q) => q.multiplyScalar(0.72 + Tex.champ('a', (q.x / t + 3) * 70 + k * 41, ((q.y + q.z) / t + 3) * 70) * 0.62)), T('roche', 2, 2), x, y, z, g); m.scale.y = 0.62; return m; };
      for (let i = 0; i < 18; i++) roc((i % 2 ? 2.4 : -2.7) + (r() - 0.5) * 2, -1.6 + r() * 0.5, 4 - i * 1.6, 0.8 + r() * 0.9, i);
      for (let i = 0; i < 9; i++) roc(-22 + r() * 40, -2.6, -34 - r() * 26, 2 + r() * 2.6, i + 30);
      // l'îlot et son phare
      for (let i = 0; i < 7; i++) roc(19 + (r() - 0.5) * 11, -1.2, -66 + (r() - 0.5) * 9, 3.4 + r() * 3, i + 60);
      cyl(1.25, 1.9, 15, T('carreaux', 3, 5), 19, 8.2, -66, g, 28); for (const y of [5.5, 11]) cyl(1.36 + (11 - y) * 0.045, 1.46 + (11 - y) * 0.045, 2.1, new THREE.MeshStandardMaterial({ color: 0x8a2f22, roughness: 0.8 }), 19, y, -66, g, 28);
      cyl(1.75, 1.6, 0.35, fonte, 19, 15.8, -66, g, 28); s.lanterne = lueur(0xffd890, 9); cyl(0.95, 0.95, 1.6, s.lanterne, 19, 16.8, -66, g, 20).castShadow = false; const dô = maille(new THREE.SphereGeometry(1.15, 22, 12, 0, 6.3, 0, PI / 2), fonte, 19, 17.6, -66, g); dô.castShadow = true;
      s.faisceau = new THREE.Group(); s.faisceau.position.set(19, 16.8, -66); g.add(s.faisceau);
      for (const c of [-1, 1]) { const q = cone(130, 7.5, 0xffe2a8, 0, 0, 0, s.faisceau, 0.2); q.rotation.z = (c * PI) / 2; }
      // l'océanarium, à demi noyé
      const oc = new THREE.Group(); oc.position.set(-21, 0, -40); oc.rotation.y = 0.35; g.add(oc);
      const mur2 = T('tole', 5, 2); maille(new THREE.CylinderGeometry(7, 7.4, 7, 40), mur2, 0, 1.6, 0, oc); maille(new THREE.SphereGeometry(7, 40, 16, 0, 6.3, 0, PI / 2), T('cuivre', 6, 2, { metalness: 0.6 }), 0, 5.1, 0, oc).scale.y = 0.55; boite(12, 5, 6, mur2, 10, 0.9, 1.5, oc); cyl(0.3, 0.36, 5, fonte, 0, 10, 0, oc, 10);
      s.fenetres = lueur(0xffb85c, 2.6); for (let i = 0; i < 7; i++) { const a = 0.2 + i * 0.42, f = maille(new THREE.CircleGeometry(0.5, 20), i % 3 === 1 ? noir : s.fenetres, Math.cos(a) * 7.28, 3.2, Math.sin(a) * 7.28, oc); f.rotation.y = PI / 2 - a; f.castShadow = false; }
      for (let i = 0; i < 5; i++) { const f = maille(new THREE.CircleGeometry(0.42, 20), i % 2 ? noir : s.fenetres, 5.6 + i * 2, 2.1, 4.53, oc); f.castShadow = false; }
      // mouettes de papier découpé
      const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.16, 0, 0, -0.2, 0.75, 0.16, -0.06, 0, 0, 0.16, -0.75, 0.16, -0.06, 0, 0, -0.2], 3)); ge.computeVertexNormals();
      s.oiseaux = []; for (let i = 0; i < 9; i++) { const o = new THREE.Mesh(ge, new THREE.MeshBasicMaterial({ color: 0x1b2526, side: THREE.DoubleSide })); g.add(o); s.oiseaux.push(o); }
      // p : avancement de la marée (0 pleine mer, 1 basse mer) ; aube : 0..1
      s.regler = (t, p, aube) => {
        s.mer.position.y = 0.15 - p * 1.55; const e = -0.42 + 0.3 * Math.pow(p, 3) + aube * 0.27, a = -1.42; Nuances.ciel.u.soleil.value.set(Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a));
        Nuances.ciel.u.fLune.value = 0.5 * (1 - aube * 0.8);
        const th = t * 0.55; s.faisceau.rotation.y = -th; s.faisceau.visible = aube < 0.75; const u = s.mer.material.uniforms; u.phare.value.set(Math.cos(th), Math.sin(th), aube < 0.75 ? 2.2 : 0, 0); u.posPhare.value.set(19, 0, -66);
        s.lanterne.emissiveIntensity = aube < 0.75 ? 5 + 9 * Math.pow(Math.abs(Math.cos(th - 1.95)), 60) : 0.3; s.fenetres.emissiveIntensity = 2.6 * (1 - aube);
        s.oiseaux.forEach((o, i) => { const q = t * 0.16 + i * 0.7, R = 13 + (i % 4) * 3; o.position.set(4 + Math.cos(q) * R, 8 + (i % 3) * 1.6 + Math.sin(t * 0.4 + i) * 0.6, -26 + Math.sin(q) * R); o.rotation.set(0, -q, 0.3); o.scale.set(1, 0.4 + 2.2 * Math.sin(t * 6 + i * 2), 1); });
      };
    }

    // === La cabine de veille =================================================
    const C = cabine();
    function cabine() {
      const L = 3.4, ZA = -2.2, ZB = 3.6, ZM = (ZA + ZB) / 2, ZP = -0.45, h = 2.7, PZ = ZB - ZA;
      const s = salle('cabine', { cam: [[0, 1.6, 1.4], [0, 1.5, -2]], fov: 72, brume: 0.045, nappe: 0.5, teinte: 0x031010, hemi: [0x3a6a62, 0x0c1210, 0.35],
        cle: { p: [0.1, 2.36, 0.5], v: [0.1, 0, 0.5], c: 0xffc88a, i: 52, a: 1.42 },
        second: { p: [-L - 0.22, 2.3, ZP], v: [-L - 3.1, 0.5, ZP], c: 0xe6f0d6, i: 0, a: 0.72 }, volume: 1.0, points: [[-L - 1.3, 2.0, ZP, 0xe6f0cf, 0], [L + 1.1, 1.7, ZP, 0xffd487, 0], [0, 1.6, -3.4, 0x2fb8a6, 3.4]] });
      const g = s.g, met = (n, x, y, z, ry, p, extra) => { const o = Modeles.creer(n, extra).objet; o.position.set(x, y, z); o.rotation.y = ry || 0; (p || g).add(o); return o; };
      Object.assign(s, { L, ZA, ZB, ZP, h });
      plan(2 * L, PZ, T('plancher', 4, 3.4, { metalness: 0.35, envMapIntensity: 0.6 }), 0, 0, ZM, -PI / 2, 0, g);
      plan(2 * L, PZ, T('tole', 3, 2.6), 0, h, ZM, PI / 2, 0, g);
      // mur percé d'un trou rond
      const mur = (larg, cx, cy, r) => {
        const f = new THREE.Shape(); f.moveTo(-larg / 2, 0); f.lineTo(larg / 2, 0); f.lineTo(larg / 2, h); f.lineTo(-larg / 2, h);
        const t = new THREE.Path(); t.absarc(cx, cy, r, 0, 6.2832, true); f.holes.push(t);
        const q = new THREE.ExtrudeGeometry(f, { depth: 0.12, bevelEnabled: false, curveSegments: 48 });
        const uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.42, uv.getY(i) * 0.42);
        return maille(q, T('tole', 1, 1), 0, 0, 0, g);
      };
      mur(2 * L, 0, 1.55, 0.98).position.set(0, 0, ZA - 0.12);
      const mg = mur(PZ, ZM - ZP, 1.12, 0.95); mg.rotation.y = PI / 2; mg.position.set(-L - 0.12, 0, ZM);
      const md = mur(PZ, ZP - ZM, 1.12, 0.95); md.rotation.y = -PI / 2; md.position.set(L + 0.12, 0, ZM);
      plan(2 * L, h, T('ecaille', 3, 1.2), 0, h / 2, ZB, 0, PI, g);
      // membrures : la cabine est un morceau de coque
      for (const x of [-L + 0.05, L - 0.05]) for (const z of [-1.95, 1.05, 2.6]) boite(0.12, h, 0.1, fonte, x, h / 2, z, g);
      for (const z of [-1.95, -0.2, 1.6, 3.2]) boite(2 * L, 0.12, 0.1, fonte, 0, h - 0.06, z, g);
      boite(2 * L, 0.14, 0.05, T('ecaille', 5, 0.1), 0, 0.07, ZB - 0.03, g);

      // hublot
      const cu = T('cuivre', 8, 1, { metalness: 0.78 });
      const bague = maille(new THREE.TorusGeometry(1.03, 0.1, 18, 72), cu, 0, 1.55, ZA + 0.02, g); bague.scale.z = 0.8;
      for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.2832; const b = cyl(0.036, 0.036, 0.09, laiton, Math.cos(a) * 1.17, 1.55 + Math.sin(a) * 1.17, ZA + 0.04, g, 6); b.rotation.x = PI / 2; }
      s.vitre = Tex.dessin(1024, 1024, () => {}, { transparent: true, opacity: 0, depthWrite: false, roughness: 0.2, emissive: 0x9fe0d4, emissiveIntensity: 0.25 });
      const vit = maille(new THREE.CircleGeometry(1.0, 60), s.vitre, 0, 1.55, ZA - 0.05, g); vit.castShadow = vit.receiveShadow = false;
      const vv = maille(new THREE.CircleGeometry(1.0, 60), new THREE.MeshStandardMaterial({ color: 0x9fd8cc, transparent: true, opacity: 0.05, roughness: 0.03, metalness: 0.2, depthWrite: false }), 0, 1.55, ZA - 0.04, g); vv.castShadow = vv.receiveShadow = false;

      // bassin derrière la vitre
      const fond = new THREE.Mesh(new THREE.PlaneGeometry(34, 18), new THREE.ShaderMaterial({
        uniforms: { t: eauU.t, j: (s.jour = { value: 0 }), k: (s.clarte = { value: 1 }) }, depthWrite: true,
        vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `uniform float t; uniform float j; uniform float k; varying vec2 u;
          void main(){ float x=(u.x-.5)*34.; float r=0.; for(float i=0.;i<5.;i++){ float a=x*(.5+i*.17)+(1.-u.y)*(1.2+i*.5)+i*2.7; r+=pow(.5+.5*sin(a+t*(.05+i*.02)),7.); }
            vec3 c=mix(vec3(.001,.012,.013),vec3(.008,.085,.078),smoothstep(.15,1.,u.y)); c+=vec3(.012,.085,.075)*r*smoothstep(.2,1.05,u.y)*.55; c*=k; c=mix(c,vec3(.38,.5,.42)*(.4+u.y),j); gl_FragColor=vec4(c,1.); }`,
      }));
      fond.position.set(0, 2.6, -11); g.add(fond);
      plan(34, 9, T('roche', 9, 4), 0, -0.6, -6.8, -PI / 2, 0, g);
      const k1 = kelp(g, 11, -4.4, -1.2, -6.4, -3.6, 3.4, -0.6), k2 = kelp(g, 11, 1.2, 4.6, -6.8, -3.8, 3.2, -0.6), pf = poissons(g, 16, 2.4, 0, 2.0, -5.6);
      s.neigeMarine = plancton(260, 7, 5, 4, g, 8); s.neigeMarine.position.set(0, 1.8, -4.6);

      // pupitre, sous le hublot
      boite(3.5, 0.8, 0.62, T('ecaille', 2, 0.6), 0, 0.4, -1.86, g);
      const pl = boite(3.6, 0.05, 0.86, T('bois', 2.4, 0.6), 0, 0.82, -1.8, g); pl.rotation.x = 0.05;
      const cadran = (txt, x, y, z, r, teinte) => {
        const m = Tex.dessin(256, 256, (c) => {
          c.fillStyle = '#e4dcc0'; c.beginPath(); c.arc(128, 128, 128, 0, 7); c.fill(); c.strokeStyle = '#1b2a28'; c.lineWidth = 5;
          for (let i = 0; i <= 10; i++) { const a = PI * 0.75 + (i / 10) * PI * 1.5; c.beginPath(); c.moveTo(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92); c.lineTo(128 + Math.cos(a) * 114, 128 + Math.sin(a) * 114); c.stroke(); }
          c.strokeStyle = teinte; c.lineWidth = 13; c.beginPath(); c.arc(128, 128, 84, PI * 0.75, PI * 1.1); c.stroke();
          c.fillStyle = '#1b2a28'; c.textAlign = 'center'; c.font = '600 30px "Barlow", sans-serif'; c.fillText(txt, 128, 206);
          for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(70,50,20,${Math.random() * 0.13})`; c.beginPath(); c.ellipse(Math.random() * 256, Math.random() * 256, 4 + Math.random() * 22, 3 + Math.random() * 14, 0, 0, 7); c.fill(); }
        }, { emissive: 0xffe0a8, emissiveIntensity: 0.12 });
        m.emissiveMap = m.map;
        const q = new THREE.Group(); q.position.set(x, y, z); q.rotation.x = -0.55; g.add(q);
        maille(new THREE.CylinderGeometry(r * 1.12, r * 1.16, 0.07, 36), laiton, 0, 0, -0.03, q).rotation.x = PI / 2;
        maille(new THREE.CircleGeometry(r, 36), m, 0, 0, 0.008, q).castShadow = false;
        const a = new THREE.Group(); a.position.z = 0.016; q.add(a);
        const f = boite(0.008, r * 0.8, 0.004, noir, 0, r * 0.32, 0, a); f.castShadow = false;
        return (v) => { a.rotation.z = PI * 0.75 - v * PI * 1.5; };
      };
      s.cadrans = { bat: cadran('BATTERIE', -0.95, 0.98, -1.72, 0.125, '#c2452c'), mer: cadran('MARÉE', -0.63, 0.98, -1.72, 0.125, '#1f7a74'), eau: cadran('CALE', -1.27, 0.98, -1.72, 0.125, '#1f7a74') };
      // le moniteur des caméras : un vieux téléviseur
      const tv = met('televiseur', 0.18, 0.85, -1.86, 0.02); tv.scale.setScalar(1.06);
      s.ecran = Tex.dessin(256, 192, () => {}, { emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.15 }); s.ecran.emissiveMap = s.ecran.map;
      const bord = deforme(new THREE.PlaneGeometry(0.375, 0.292, 12, 10), (v) => { v.z = 0.01 - v.x * v.x * 0.16 - v.y * v.y * 0.2; });
      const ec = maille(bord, s.ecran, -0.0795, 0.252, 0.219, tv); ec.castShadow = false;
      met('radio', 1.3, 0.85, -1.9, -0.12); met('thermos', 0.78, 0.86, -1.72, 1.1); met('outils', -1.72, 0.85, -1.95, 0.5);
      const ta = maille(new THREE.LatheGeometry([[0, 0], [0.042, 0], [0.046, 0.1], [0.041, 0.1], [0.038, 0.012], [0, 0.012]].map((p) => new THREE.Vector2(p[0], p[1])), 28), T('porcelaine', 1, 1), 0.66, 0.86, -1.52, g); ta.castShadow = true;
      s.tabouret = met('tabouret', 0.95, 0, -0.75, 0.6);

      // --- au fond : bureau, cloche et ordinateur du signal
      met('bureau', 0.56, 0, 3.16, PI).scale.setScalar(1.2);
      const pc = met('ordinateur', 0.98, 0.735, 3.16, PI);
      s.ecranPC = Tex.dessin(512, 424, () => {}, { emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.2 }); s.ecranPC.emissiveMap = s.ecranPC.map;
      maille(new THREE.PlaneGeometry(0.262, 0.215), s.ecranPC, -0.023, 0.379, 0.127, pc).castShadow = false;
      s.cloche = met('cloche', -0.08, 0.735, 3.2, PI + 0.25);
      met('casier', 2.12, 0, 3.27, PI, g, { color: 0x9fb4a8, roughness: 0.8 }).scale.setScalar(0.8); met('gilet', -0.78, 1.25, 3.55, PI); met('gilet', -1.28, 1.22, 3.55, PI + 0.06, g, { color: 0xd8c8b0 }); met('bottes', -0.98, 0, 3.36, PI + 0.1);
      for (const x of [-0.78, -1.28]) cyl(0.012, 0.012, 0.12, laiton, x, 1.84, 3.55, g, 8).rotation.x = PI / 2;
      // la pompe et son levier
      s.pompe = met('pompe', -2.42, 0, 3.12, 0.02); tuyau(g, [[-2.85, 0.62, 3.3], [-3.2, 0.62, 3.35], [-3.2, 2.4, 3.35], [-3.2, 2.4, 2.2]], 0.07);
      const lev = new THREE.Group(); lev.position.set(-1.72, 0, 2.86); g.add(lev); boite(0.14, 0.62, 0.14, T('ecaille', 0.3, 1), 0, 0.31, 0, lev); boite(0.2, 0.22, 0.2, fonte, 0, 0.7, 0, lev);
      s.levier = new THREE.Group(); s.levier.position.y = 0.72; lev.add(s.levier); segment(V(0, 0, 0), V(0, 0.42, 0), 0.016, 0.013, laiton, s.levier, 10); maille(new THREE.SphereGeometry(0.04, 18, 12), new THREE.MeshStandardMaterial({ color: 0xb3261a, roughness: 0.35 }), 0, 0.44, 0, s.levier);
      s.voyantPompe = lueur(0x58ff9a, 0.1); maille(new THREE.SphereGeometry(0.02, 12, 8), s.voyantPompe, 0.05, 0.75, -0.105, lev).castShadow = false;
      // la vanne de vapeur, son manomètre et la conduite jusqu'à la grille
      const VX = 3.02; met('vanne', VX, 1.22, 3.4, 0.0, g, { color: 0xffe2d0 }).scale.setScalar(1.15); s.volantVapeur = met('roue', VX, 1.54, 3.4); s.volantVapeur.scale.setScalar(0.72);
      tuyau(g, [[VX, 0, 3.4], [VX, 1.06, 3.4]], 0.045, T('cuivre', 1, 2, { metalness: 0.7 })); tuyau(g, [[VX + 0.16, 1.38, 3.42], [VX + 0.22, 2.5, 3.42], [VX + 0.1, 2.52, 1.2], [1.3, 2.54, -0.9], [0.95, 2.6, -1.15]], 0.04, T('cuivre', 1, 6, { metalness: 0.7 }));
      s.cadrans.pression = (() => { const q = new THREE.Group(), avant = g.children.length, f = cadran('VAPEUR', VX - 0.34, 1.62, 3.52, 0.1, '#c2452c'), o = g.children[avant]; o.rotation.set(0, PI, 0); g.add(q); return f; })();
      // tableau électrique : la lampe
      met('tableau', 2.3, 1.5, -1.97, 0.0); s.manette = new THREE.Group(); s.manette.position.set(2.57, 1.42, -1.9); g.add(s.manette); boite(0.07, 0.24, 0.07, fonte, 0, 0, 0, s.manette); const mn = new THREE.Group(); mn.position.z = 0.04; s.manette.add(mn); s.manette.bras = mn; segment(V(0, 0, 0), V(0, 0.15, 0.02), 0.013, 0.012, laiton, mn, 8); maille(new THREE.SphereGeometry(0.026, 14, 10), new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.4 }), 0, 0.16, 0.02, mn);
      // projecteurs de coursive
      s.projos = {}; for (const c of [-1, 1]) { const q = met('projecteur', c * (L - 0.24), 1.62, -1.6, c * 1.95, g, { color: 0xcfd6c0 }); q.scale.setScalar(1.15); q.rotation.z = 0; segment(V(c * L, 1.45, -1.6), V(c * (L - 0.24), 1.47, -1.6), 0.025, 0.02, fonte, g, 8); s.projos[c < 0 ? 'g' : 'd'] = q; }
      // conduites et rivets
      tuyau(g, [[-L + 0.15, 0, -2.05], [-L + 0.15, 2.48, -2.05], [L - 0.15, 2.48, -2.05], [L - 0.15, 0, -2.05]], 0.06);
      tuyau(g, [[-2.9, 0, -2.1], [-2.9, 2.28, -2.1], [-1.5, 2.28, -2.1], [-1.5, h, -2.1]], 0.035, T('cuivre', 1, 4, { metalness: 0.7 }));
      tuyau(g, [[-L + 0.12, 2.42, 3.4], [-L + 0.12, 2.42, -2.0]], 0.07); tuyau(g, [[L - 0.12, 2.3, 3.4], [L - 0.12, 2.3, -2.0]], 0.05, T('cuivre', 1, 4, { metalness: 0.7 }));
      const riv = new THREE.InstancedMesh(new THREE.SphereGeometry(0.018, 8, 6), fonte, 120), M = new THREE.Matrix4();
      for (let i = 0; i < 120; i++) { const c = i % 4, k = (i / 4) | 0; M.makeTranslation(c < 2 ? -3.3 + k * 0.228 : c === 2 ? -L + 0.005 : L - 0.005, c === 0 ? 0.12 : c === 1 ? 2.58 : 2.2, c < 2 ? ZA + 0.005 : -2 + k * 0.19); riv.setMatrixAt(i, M); }
      g.add(riv);

      // grille du conduit au plafond, d'où sort Coquette
      const gr = new THREE.Group(); gr.position.set(0.95, h - 0.02, -1.15); g.add(gr);
      const tr = plan(0.86, 0.62, noir, 0, 0.005, 0, PI / 2, 0, gr); tr.receiveShadow = false;
      for (const [w, d, x, z] of [[1.0, 0.09, 0, -0.35], [1.0, 0.09, 0, 0.35], [0.09, 0.7, -0.46, 0], [0.09, 0.7, 0.46, 0]]) boite(w, 0.05, d, fonte, x, -0.01, z, gr);
      s.barreaux = new THREE.Group(); gr.add(s.barreaux);
      for (let i = 0; i < 8; i++) segment(V(-0.39 + i * 0.112, -0.02, -0.33), V(-0.39 + i * 0.112, -0.02, 0.33), 0.011, 0.011, T('rouille', 1, 1), s.barreaux, 8);
      s.jet = plancton(150, 0.8, 1.2, 0.6, g, 130, 0xb8ccc4); s.jet.position.set(0.95, 2.1, -1.15); s.jet.visible = false;

      // lampe oscillante
      const la = new THREE.Group(); la.position.set(0.1, h, 0.5); g.add(la); s.balancier = la;
      met('lampe', 0, -0.42, 0, 0, la).traverse((o) => { o.castShadow = false; });
      s.ampoule = lueur(0xffc88a, 6); maille(new THREE.SphereGeometry(0.05, 14, 10), s.ampoule, 0, -0.38, 0, la).castShadow = false;

      // écoutille bâbord : un disque d'acier qui roule devant l'ouverture
      const cadre = (x) => { const c = maille(new THREE.TorusGeometry(1.0, 0.075, 14, 56), fonte, x, 1.12, ZP, g); c.rotation.y = PI / 2; for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.2832, b = cyl(0.026, 0.026, 0.1, laiton, x - Math.sign(x) * 0.03, 1.12 + Math.sin(a) * 1.0, ZP + Math.cos(a) * 1.0, g, 6); b.rotation.z = PI / 2; } };
      cadre(-L); cadre(L);
      const po = new THREE.Group(); g.add(po); s.porte = po;
      const dq = maille(new THREE.CylinderGeometry(1.02, 1.02, 0.11, 56), T('ecaille', 1.1, 1.1), 0, 0, 0, po); dq.rotation.z = PI / 2;
      maille(new THREE.TorusGeometry(0.93, 0.035, 10, 56), fonte, 0.06, 0, 0, po).rotation.y = PI / 2;
      for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.2832; const b = boite(0.05, 0.09, 0.84, T('rouille', 0.2, 1), 0.065, Math.sin(a) * 0.46, Math.cos(a) * 0.46, po); b.rotation.x = -a; }
      const vo = met('roue', 0.17, 0, 0, 0, po); vo.rotation.z = -PI / 2; vo.scale.setScalar(1.15);
      const pz = maille(new THREE.CircleGeometry(0.1, 24), lueur(0x0d3a36, 0.6), 0.062, 0.55, 0, po); pz.rotation.y = PI / 2; pz.castShadow = false;
      boite(0.1, 0.07, 4.4, fonte, -L + 0.12, 0.06, 0.55, g);
      s.rouler = (k) => { po.position.set(-L + 0.14, 1.12, ZP + (1 - k) * 2.12); po.rotation.x = -(1 - k) * 2.08; };
      s.rouler(0);
      // le volant qui la commande, sur sa colonne
      met('colonne', -2.62, 0, 0.92); s.volant = met('roue', -2.62, 0.96, 0.92); s.volant.scale.setScalar(1.12);
      // écoutille tribord : tordue, coincée ouverte
      const cass = new THREE.Group(); cass.position.set(L - 0.16, 1.0, ZP + 2.12); cass.rotation.set(0.5, 0, 0.09); g.add(cass);
      maille(new THREE.CylinderGeometry(0.98, 0.98, 0.1, 48), T('rouille', 1.4, 1.4, { metalness: 0.4 }), 0, 0, 0, cass).rotation.z = PI / 2;
      for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.2832; const b = boite(0.05, 0.09, 0.8, fonte, -0.065, Math.sin(a) * 0.44, Math.cos(a) * 0.44, cass); b.rotation.x = -a; }
      const pr = plan(0.72, 0.24, plaque('H.S.', 'ne ferme plus', 0.72, 0.24), L - 0.01, 2.36, ZP, 0, -PI / 2, g); pr.castShadow = false;
      const pb = plan(0.72, 0.24, plaque('Bâbord', '', 0.72, 0.24), -L + 0.01, 2.36, ZP, 0, PI / 2, g); pb.castShadow = false;
      const notice = (t, u, x, y, z, ry) => { const q = plan(0.46, 0.17, plaque(t, u, 0.46, 0.17), x, y, z, 0, ry, g); q.castShadow = false; };
      notice('Pompe', '', -1.72, 1.42, ZB - 0.02, PI); notice('Vapeur', 'tenir ouvert', VX - 0.02, 2.02, ZB - 0.02, PI); notice('Lampe', '', 2.35, 1.93, ZA + 0.02, 0); notice('Signal caméras', 'touche R', 0.98, 1.62, ZB - 0.02, PI); notice('Prise de quart', 'sonner une fois', -0.08, 1.62, ZB - 0.02, PI);
      affiches.slice(0, 2).forEach((m, i) => { const a = plan(0.52, 0.74, m, L - 0.015, 1.5, 2.95 - i * 0, 0, -PI / 2, g); a.visible = i === 0; });

      // bouts de coursive visibles derrière les écoutilles
      for (const c of [-1, 1]) {
        const x0 = c * (L + 0.12), lon = 5, xm = x0 + (c * lon) / 2, mu = c < 0 ? T('tole', 2, 1) : T('carreaux', 2.6, 1.2);
        plan(lon, 2.4, T('beton', 2, 1), xm, 0, ZP, -PI / 2, 0, g); plan(lon, 2.4, T('tole', 2, 1), xm, 2.5, ZP, PI / 2, 0, g);
        plan(lon, 2.5, mu, xm, 1.25, ZP - 1.2, 0, 0, g); plan(lon, 2.5, mu, xm, 1.25, ZP + 1.2, 0, PI, g);
        plan(2.4, 2.5, T('beton', 1, 1), x0 + c * lon, 1.25, ZP, 0, -c * PI / 2, g);
        for (let i = 0; i < 3; i++) { const x = x0 + c * (1 + i * 1.6); for (const z of [-1.16, 1.16]) boite(0.13, 2.5, 0.1, fonte, x, 1.25, ZP + z, g); boite(0.13, 0.12, 2.4, fonte, x, 2.44, ZP, g); }
        tuyau(g, [[x0 + c * 0.1, 2.2, ZP - 1.05], [x0 + c * 4.9, 2.2, ZP - 1.05]], 0.07);
        if (c < 0) met('bidon', x0 - 3.9, 0, ZP - 0.75, 0.4);
        const el = eau(lon, 2.4, 0.09, 0.5, g, 0, 0.022, 0.8); el.position.set(xm, 0.09, ZP);
      }

      // l'eau qui monte, et le bateau en papier du gardien précédent
      s.niveau = eau(2 * L, PZ, 0.02, 0.6, g, 0x0c3a34, 0.01, 0.75); s.niveau.position.z = ZM;
      const bp = new THREE.Group(), pap = Tex.dessin(128, 128, (c) => { c.fillStyle = '#d9d2b4'; c.fillRect(0, 0, 128, 128); c.fillStyle = 'rgba(30,60,70,.55)'; for (let i = 0; i < 9; i++) c.fillRect(8, 12 + i * 13, 70 + ((i * 37) % 40), 2.5); }, { side: THREE.DoubleSide });
      const tri = (pts) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(pts.map((p) => [p[0] * 3 + 0.5, p[1] * 4 + p[2]]).flat(), 2)); q.computeVertexNormals(); maille(q, pap, 0, 0, 0, bp); };
      for (const c of [-1, 1]) { tri([[-0.17, 0.09, 0], [0.17, 0.09, 0], [0.07, 0, c * 0.05]]); tri([[-0.17, 0.09, 0], [0.07, 0, c * 0.05], [-0.07, 0, c * 0.05]]); tri([[-0.06, 0.03, c * 0.02], [0.06, 0.03, c * 0.02], [0, 0.17, 0]]); }
      g.add(bp); s.bateau = bp;

      // Ce qu'on peut toucher. Une pastille phosphorescente aide à trouver dans le noir.
      s.phos = new THREE.MeshBasicMaterial({ color: 0x3fd89a, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
      s.objets = [];
      const objet = (id, p, cote, o) => { const m = new THREE.Mesh(new THREE.TorusGeometry(cote || 0.1, 0.007, 8, 28), s.phos); m.position.set(...(o.anneau || p)); if (o.tourne) m.rotation.set(...o.tourne); if (cote !== 0) g.add(m); s.objets.push(Object.assign({ id, p: V(...p), portee: 1.75, large: 0.3 }, o)); };
      objet('ecoutille', [-2.62, 1.0, 0.92], 0.13, { tourne: [PI / 2, 0, 0], anneau: [-2.62, 1.04, 0.92], large: 0.42 });
      objet('ecoutille', [-L + 0.14, 1.12, ZP], 0, { porte: true, large: 0.85, portee: 1.7 });
      objet('projG', [-L + 0.24, 1.62, -1.6], 0.1, { tourne: [0, PI / 2, 0], anneau: [-L + 0.42, 1.62, -1.56], tenir: true, large: 0.36 });
      objet('projD', [L - 0.24, 1.62, -1.6], 0.1, { tourne: [0, PI / 2, 0], anneau: [L - 0.42, 1.62, -1.56], tenir: true, large: 0.36 });
      objet('lampe', [2.5, 1.48, -1.92], 0.09, { anneau: [2.57, 1.48, -1.8], large: 0.36 });
      objet('moniteur', [0.12, 1.12, -1.66], 0, { large: 0.42, portee: 1.6 });
      objet('signal', [0.98, 1.02, 3.0], 0, { large: 0.4 });
      objet('cloche', [-0.16, 1.05, 3.16], 0, { large: 0.3 });
      objet('pompe', [-1.72, 0.95, 2.86], 0.07, { anneau: [-1.72, 1.16, 2.8], large: 0.36 });
      objet('vapeur', [VX, 1.45, 3.36], 0.12, { tourne: [PI / 2, 0, 0], anneau: [VX, 1.6, 3.4], tenir: true, large: 0.36 });
      // Où l'on ne marche pas : rectangles [x0, z0, x1, z1] et ronds [x, z, rayon].
      s.murs = [[-1.9, -2.2, 1.9, -1.4], [-3.05, 2.75, -1.6, 3.6], [-0.4, 2.8, 1.5, 3.6], [1.5, 2.9, 2.72, 3.6], [2.8, 3.2, 3.4, 3.6]]; s.plots = [[-2.62, 0.92, 0.17], [0.95, -0.75, 0.2]];
      s.maj = (t) => { k1(t); k2(t); pf(t); };
      return s;
    }

    // Lézardes de la vitre pendant la panne.
    const fissures = (n) => {
      const cv = C.vitre.map.image, c = cv.getContext('2d'), r = hasard(17);
      c.clearRect(0, 0, 1024, 1024);
      C.vitre.opacity = n ? 1 : 0;
      const trait = (x, y, a, l, e) => {
        c.lineWidth = e; c.beginPath(); c.moveTo(x, y);
        for (let i = 0; i < l; i++) { a += (r() - 0.5) * 0.75; x += Math.cos(a) * 24; y += Math.sin(a) * 24; c.lineTo(x, y); if (r() < 0.2 && e > 1.4) { c.stroke(); trait(x, y, a + (r() - 0.5) * 2, l * 0.55, e * 0.6); c.lineWidth = e; c.beginPath(); c.moveTo(x, y); } }
        c.stroke();
      };
      c.strokeStyle = 'rgba(214,244,236,.95)';
      for (let k = 0; k < n; k++) { const x = 380 + r() * 300, y = 350 + r() * 340; for (let i = 0; i < 6; i++) trait(x, y, (i / 6) * 6.28 + r(), 9 + k * 2, 4.2); }
      C.vitre.map.needsUpdate = true;
    };

    return { salles, flaques, eauU, fissures };
  }

  window.Decors = { creer };
})();
