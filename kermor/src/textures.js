// Textures calculées au chargement : aucun fichier image.
(function () {
  'use strict';
  const N = 512;

  // Bruits fractals raccordables, calculés une fois puis relus à différentes échelles.
  function fbm(graine, base, octaves) {
    let a = graine >>> 0;
    const rnd = () => {
      a = (a * 1664525 + 1013904223) >>> 0;
      return a / 4294967296;
    };
    const out = new Float32Array(N * N);
    let amp = 0.5, tot = 0;
    for (let o = 0, f = base; o < octaves; o++, f *= 2, amp *= 0.5) {
      const g = new Float32Array(f * f);
      for (let i = 0; i < g.length; i++) g[i] = rnd();
      const cx = new Int32Array(N), cx1 = new Int32Array(N), wx = new Float32Array(N);
      for (let x = 0; x < N; x++) {
        const p = (x / N) * f, i = Math.floor(p), t = p - i;
        cx[x] = i % f; cx1[x] = (i + 1) % f; wx[x] = t * t * (3 - 2 * t);
      }
      for (let y = 0; y < N; y++) {
        const r0 = cx[y] * f, r1 = cx1[y] * f, wy = wx[y];
        for (let x = 0; x < N; x++) {
          const a0 = g[r0 + cx[x]], b0 = g[r0 + cx1[x]], a1 = g[r1 + cx[x]], b1 = g[r1 + cx1[x]];
          const u = a0 + (b0 - a0) * wx[x], v = a1 + (b1 - a1) * wx[x];
          out[y * N + x] += amp * (u + (v - u) * wy);
        }
      }
      tot += amp;
    }
    for (let i = 0; i < out.length; i++) out[i] /= tot;
    return out;
  }

  const B = {};
  const lire = (champ, x, y) => champ[((y | 0) & (N - 1)) * N + ((x | 0) & (N - 1))];
  const pas = (a, b, x) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const mix = (a, b, t) => a + (b - a) * t;
  const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

  // f(x, y) -> [r, g, b, hauteur 0..1, rugosité 0..1]
  function peindre(f, relief) {
    const c = new Uint8ClampedArray(N * N * 4), r = new Uint8ClampedArray(N * N * 4), h = new Float32Array(N * N);
    for (let y = 0, i = 0; y < N; y++)
      for (let x = 0; x < N; x++, i++) {
        const p = f(x, y), j = i * 4;
        c[j] = p[0]; c[j + 1] = p[1]; c[j + 2] = p[2]; c[j + 3] = 255;
        h[i] = p[3];
        r[j] = r[j + 2] = 0; r[j + 1] = p[4] * 255; r[j + 3] = 255;
      }
    const n = new Uint8ClampedArray(N * N * 4), k = relief * 6;
    for (let y = 0, i = 0; y < N; y++)
      for (let x = 0; x < N; x++, i++) {
        const dx = (lire(h, x - 1, y) - lire(h, x + 1, y)) * k;
        const dy = (lire(h, x, y - 1) - lire(h, x, y + 1)) * k;
        const l = 1 / Math.sqrt(dx * dx + dy * dy + 1), j = i * 4;
        n[j] = (dx * l * 0.5 + 0.5) * 255; n[j + 1] = (-dy * l * 0.5 + 0.5) * 255;
        n[j + 2] = (l * 0.5 + 0.5) * 255; n[j + 3] = 255;
      }
    const tex = (data, couleur) => {
      const cv = document.createElement('canvas');
      cv.width = cv.height = N;
      cv.getContext('2d').putImageData(new ImageData(data, N, N), 0, 0);
      const t = new THREE.CanvasTexture(cv);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 4;
      if (couleur) t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    return { map: tex(c, true), roughnessMap: tex(r), normalMap: tex(n) };
  }

  const recettes = {
    // grosse toile caoutchoutée, tachée par la mer
    toile: () => peindre((x, y) => {
      const tr = (Math.sin(x * 0.785) * 0.5 + 0.5) * (Math.sin(y * 0.785) * 0.5 + 0.5);
      const g = lire(B.a, x, y), f = lire(B.b, x * 2, y * 2);
      let k = mix3([112, 104, 78], [150, 140, 108], f);
      k = mix3(k, [38, 46, 34], pas(0.42, 0.7, g) * 0.85);
      return [k[0], k[1], k[2], tr * 0.3 + f * 0.6, 0.7 + tr * 0.2 - pas(0.5, 0.7, g) * 0.35];
    }, 1.5),
    peau: () => peindre((x, y) => {
      const g = lire(B.a, x, y), f = lire(B.b, x * 2, y * 2), p = lire(B.c, x * 5, y * 5);
      let k = mix3([40, 34, 36], [88, 70, 62], f);
      k = mix3(k, [22, 34, 36], pas(0.4, 0.65, g));
      k = mix3(k, [148, 116, 96], pas(0.66, 0.8, p) * 0.6);
      return [k[0], k[1], k[2], p * 0.8 + f * 0.3, 0.2 + f * 0.35];
    }, 2.2),
    carapace: () => peindre((x, y) => {
      const g = lire(B.a, x, y), f = lire(B.b, x * 2, y * 2), p = lire(B.c, x * 4, y * 4);
      let k = mix3([92, 30, 20], [156, 66, 36], g);
      k = mix3(k, [36, 22, 26], pas(0.5, 0.72, f));
      k = mix3(k, [190, 158, 120], pas(0.68, 0.78, p) * 0.7);
      return [k[0], k[1], k[2], p * 0.9, 0.3 + f * 0.3];
    }, 2),
    porcelaine: () => peindre((x, y) => {
      const g = lire(B.a, x, y), cr = Math.abs(lire(B.b, x, y) - 0.5), cr2 = Math.abs(lire(B.a, x + 200, y + 50) - 0.48);
      const fel = Math.max(1 - pas(0.002, 0.012, cr), 1 - pas(0.001, 0.007, cr2));
      let k = mix3([212, 206, 190], [172, 170, 150], pas(0.45, 0.75, g));
      k = mix3(k, [62, 52, 42], fel * 0.75);
      return [k[0], k[1], k[2], 0.5 - fel * 0.3, 0.22 + g * 0.3];
    }, 0.8),
  };

  // Le grain commun à toutes les matières : taches, grain fin, rayures et piqûres (g),
  // et le relief qui va avec (r). Raccordable, lu à plusieurs échelles par les shaders.
  function preparerGrain() {
    const g = new Uint8Array(N * N * 4), r = new Uint8Array(N * N * 4), h = new Float32Array(N * N), ray = new Float32Array(N * N), piq = new Float32Array(N * N);
    let a = 77; const al = () => (a = (a * 48271) % 2147483647) / 2147483647, en = (c, x, y, v) => { const i = ((y | 0) & (N - 1)) * N + ((x | 0) & (N - 1)); if (v > c[i]) c[i] = v; };
    for (let i = 0; i < 260; i++) { const x = al() * N, y = al() * N, an = al() * 6.283 * (al() < 0.6 ? 0.12 : 1), l = 12 + al() * 120, f = 0.25 + al() * 0.75; for (let k = 0; k < l; k += 0.7) en(ray, x + Math.cos(an + k * 0.0016) * k, y + Math.sin(an + k * 0.0016) * k, f * Math.sin((k / l) * Math.PI)); }
    for (let i = 0; i < 900; i++) { const x = al() * N, y = al() * N, R = 0.8 + Math.pow(al(), 4) * 6, f = 0.4 + al() * 0.6; for (let v = -Math.ceil(R); v <= R; v++) for (let u = -Math.ceil(R); u <= R; u++) { const d = Math.hypot(u, v) / R; if (d < 1) en(piq, x + u, y + v, f * (1 - d * d)); } }
    for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
      const t = lire(B.a, x, y) * 0.62 + lire(B.b, x, y) * 0.38, f = lire(B.c, x, y) * 0.5 + lire(B.b, x * 3 + 90, y * 3 + 40) * 0.5, j = i * 4;
      g[j] = pas(0.3, 0.7, t) * 255; g[j + 1] = pas(0.28, 0.72, f) * 255; g[j + 2] = ray[i] * 255; g[j + 3] = piq[i] * 255; h[i] = f * 0.5 + lire(B.a, x * 2, y * 2) * 0.35 - piq[i] * 0.34 - ray[i] * 0.12;
    }
    for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { const j = i * 4, dx = (lire(h, x - 1, y) - lire(h, x + 1, y)) * 5, dy = (lire(h, x, y - 1) - lire(h, x, y + 1)) * 5, l = 1 / Math.hypot(dx, dy, 1); r[j] = (dx * l * 0.5 + 0.5) * 255; r[j + 1] = (dy * l * 0.5 + 0.5) * 255; r[j + 2] = (l * 0.5 + 0.5) * 255; r[j + 3] = 255; }
    const tex = (d) => { const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; };
    Nuances.grain.value = tex(g); Nuances.relief.value = tex(r); Nuances.photoRouille.value = Modeles.image('m_rouilletc');
  }

  // Densité : combien de fois la photo tient dans un mètre. VIEUX : comment chaque matière vieillit.
  const DENS = { tole: 0.5, plancher: 2, rouille: 0.455, ecaille: 0.5, beton: 0.286, carreaux: 0.5, damier: 0.333, roche: 0.37, sable: 0.5, peinture: 0.5, bois: 0.5, porcelaine: 1.5, toile: 2, peau: 1.5, carapace: 1.5 };
  const cache = {}, MOUILLE = { tole: 0.9, carreaux: 1, beton: 0.8, damier: 0.7, plancher: 0.4, ecaille: 0.7, peinture: 0.8, bois: 0.12, rouille: 0.12 };
  const VIEUX = {
    tole: { coulures: 0.85, aretes: 1, co: 0x5e2c12, ar: 0x6b6d69, r: 0.42 }, ecaille: { coulures: 0.5, aretes: 1, co: 0x54260f, ar: 0x72604f, r: 0.45 }, plancher: { aretes: 0.8, laisse: 0, r: 0.3 }, rouille: { aretes: 0.7, laisse: 0.4, ar: 0x7d5a40, r: 0.5 },
    carreaux: { coulures: 0.55, co: 0x3a2a18, aretes: 0.4, ar: 0x8c8d84, r: 0.14 }, beton: { coulures: 0.6, co: 0x2c241a, aretes: 0.7, ar: 0x8a8780, r: 0.5 }, damier: { r: 0.12 }, peinture: { coulures: 0.35, aretes: 1, ar: 0x8d8b83, r: 0.35 }, bois: { laisse: 0, aretes: 0.8, ar: 0x7a5438, r: 0.22 },
  };
  // o : réglages du matériau, plus dehors (0-1) pour ce qui vit sous la mer
  function mat(nom, rx, ry, extra) {
    const cle = nom + rx + '/' + ry + JSON.stringify(extra || {});
    if (cache[cle]) return cache[cle];
    const { dehors, ...reste } = extra || {};
    // le cuivre n'est pas une photo : c'est un métal, avec son vert-de-gris
    if (nom === 'cuivre') return (cache[cle] = Nuances.patine(new THREE.MeshStandardMaterial(Object.assign({ color: 0x9a5a34, metalness: 0.75, roughness: 0.42 }, reste)), { seuil: 0.52, ox: 0x3d6b58, vif: 0xd98f5e, r: 0.35, dehors: dehors || 0 }));
    const t = jeux[nom], dup = (x) => {
      const c = x.clone();
      c.repeat.set(rx || 1, ry || rx || 1);
      c.needsUpdate = true;
      return c;
    };
    const m = new THREE.MeshStandardMaterial(Object.assign({
      map: dup(t.map), roughnessMap: dup(t.roughnessMap), normalMap: dup(t.normalMap), metalness: 0, roughness: 1,
    }, t.photo ? { normalScale: new THREE.Vector2(1, -1), color: TEINTES[nom] || 0xffffff } : {}, reste));
    if (t.photo) m.aoMap = m.roughnessMap;
    if (nom === 'tole' && !dehors) { m.metalnessMap = m.roughnessMap; m.metalness = 0.55; m.color.setRGB(1.5, 1.52, 1.5); } // de l'acier, pas de la pierre
    m.userData.metre = [DENS[nom] / (rx || 1), DENS[nom] / (ry || rx || 1)]; m.userData.fil = nom === 'bois'; m.userData.nom = nom;
    if (MOUILLE[nom]) Nuances.mouiller(m, dehors ? 0 : MOUILLE[nom], Object.assign({}, VIEUX[nom], dehors ? { dehors, laisse: 0, coulures: 0.3 } : {}));
    return (cache[cle] = m);
  }

  const jeux = {}, TEINTES = { ecaille: 0xb4b8a8, bois: 0xb89c86, roche: 0x9a9f9f }; // la peinture écaillée est trop blanche telle quelle, le bois trop rouge
  // Matière photographiée : couleur, relief, et rugosité / métal / creux réunis.
  const photo = (n) => { const im = (c) => Modeles.image('m_' + n + c); return { map: im('tc'), normalMap: im('tn'), roughnessMap: im('to'), photo: true }; };
  // Prépare les textures une à une pour garder la page vivante.
  async function preparer(progres) {
    B.a = fbm(11, 4, 6);
    B.b = fbm(29, 8, 6);
    B.c = fbm(53, 32, 4);
    preparerGrain();
    const noms = [...Object.keys(recettes), 'tole', 'rouille', 'carreaux', 'damier', 'beton', 'roche', 'plancher', 'ecaille', 'peinture', 'sable', 'bois'];
    for (let i = 0; i < noms.length; i++) {
      jeux[noms[i]] = Modeles.a('m_' + noms[i]) ? photo(noms[i]) : recettes[noms[i]]();
      progres((i + 1) / noms.length);
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  // Affiches, plaques et cadrans dessinés au canevas.
  function dessin(w, h, f, extra) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    f(cv.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return new THREE.MeshStandardMaterial(Object.assign({ map: t, roughness: 0.6 }, extra));
  }

  // --- plaques émaillées ----------------------------------------------------------------
  // De la tôle émaillée vissée dans un couloir humide : l'émail saute autour des vis, sur les
  // bords et sous les chocs ; la tôle nue rouille, et la rouille coule de là, pas d'ailleurs.
  // laiton : la même chose en plaque gravée, pour les étiquettes du musée.
  const TREILLIS = (() => { let a = 77; const t = new Float32Array(4096); for (let i = 0; i < 4096; i++) { a = (a * 16807) % 2147483647; t[i] = a / 2147483647; } return t; })();
  const onde = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f *= f * (3 - 2 * f); g *= g * (3 - 2 * g); const q = (u, v) => TREILLIS[(u & 63) + ((v & 63) << 6)], a = q(i, j), b = q(i, j + 1); return a + (q(i + 1, j) - a) * f + (b + (q(i + 1, j + 1) - b) * f - a - (q(i + 1, j) - a) * f) * g; };
  const pente = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  function plaque(l1, l2, w, h, o) {
    o = o || {}; let gr = 7; for (const c of l1 + l2 + w) gr = (gr * 31 + c.charCodeAt(0)) % 99991; const al = () => { gr = (gr * 16807 + 11) % 2147483647; return gr / 2147483647; }; for (let i = 0; i < 4; i++) al();
    const W = o.leger ? 384 : w > 0.6 ? 704 : 512, H = Math.max(64, Math.round((W * h) / w)), M = W / w, cv = document.createElement('canvas'), dv = document.createElement('canvas'); cv.width = dv.width = W; cv.height = dv.height = H;
    const g = cv.getContext('2d', { willReadFrequently: true }), encre = o.laiton ? '#1b150b' : '#173a3a', b = 0.02 * M, serre = Math.min(1, H / (0.2 * M));
    g.fillStyle = o.laiton ? '#d9b26a' : '#d9d3b9'; g.fillRect(0, 0, W, H); g.strokeStyle = encre; g.lineWidth = Math.max(2, 0.007 * M * serre); if (h > 0.1) g.strokeRect(b * serre, b * serre, W - 2 * b * serre, H - 2 * b * serre);
    g.fillStyle = encre; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${H * (l2 ? 0.36 : 0.44)}px Limelight, serif`; g.fillText(l1, W / 2, l2 ? H * 0.4 : H * 0.54, W * 0.82);
    if (l2) { g.font = `600 ${H * 0.18}px Barlow, sans-serif`; g.fillText(l2, W / 2, H * 0.72, W * 0.82); }
    // d'où part la rouille : [x, y, rayon]
    const e = 0.026 * M * Math.min(1, serre + 0.2), src = [[e, e], [W - e, e], [e, H - e], [W - e, H - e]].map(([x, y]) => [x, y, (0.012 + al() * al() * 0.022) * M, 1]), vis = h > 0.1; if (!vis) src.length = 0;
    if (!o.laiton) { for (let i = 0, n = 1 + Math.floor(w * 3 + al() * 2); i < n; i++) src.push([al() * W, al() < 0.6 ? al() * H * 0.16 : al() * H, (0.004 + al() * al() * 0.016) * M, 0]);
      g.globalCompositeOperation = 'multiply'; const trait = (x, y, l, e0, f) => { // un filet : foncé à sa source, il pâlit, serpente, et s'arrête sur une goutte
        const q = al() * 60; for (let k = 0; k < l; k++) { const t = k / l, cx = x + (onde(q, k * 0.018) - 0.5) * 0.011 * M, v = f * Math.pow(1 - t, 0.75) * (0.55 + 0.7 * onde(q + 9, k * 0.05)), ep = e0 * (1 - 0.6 * t) * (0.75 + 0.5 * onde(q + 21, k * 0.03)); g.fillStyle = `rgba(${150 + 50 * t},${92 + 62 * t},${46 + 62 * t},${v * 0.8})`; g.fillRect(cx - ep / 2, y + k, ep, 1.3); g.fillStyle = `rgba(196,150,104,${v * 0.17})`; g.fillRect(cx - ep * 2.1, y + k, ep * 4.2, 1.3); }
        const cx = x + (onde(q, l * 0.018) - 0.5) * 0.011 * M; g.fillStyle = `rgba(176,122,74,${f * 0.35})`; g.beginPath(); g.ellipse(cx, y + l, e0 * 0.34, e0 * 0.75, 0, 0, 7); g.fill(); };
      for (const [x, y, r, v] of src) { const c = g.createRadialGradient(x, y, r * 0.3, x, y + r * 0.6, r * 2.7); c.addColorStop(0, 'rgba(160,96,48,.75)'); c.addColorStop(0.45, 'rgba(190,136,86,.3)'); c.addColorStop(1, 'rgba(200,160,110,0)'); g.fillStyle = c; g.fillRect(x - r * 3, y - r * 3, r * 6, r * 7); const n = 1 + Math.floor((r / M) * 95 + al() * 1.6); for (let i = 0; i < n; i++) trait(x + (al() - 0.5) * r * 1.5, y + r * 0.35, Math.min(H * 0.95, (0.018 + Math.pow(al(), 1.8) * 0.17 + r / M) * M), (0.0016 + al() * 0.0034) * M, 0.35 + al() * 0.5); }
      g.globalCompositeOperation = 'source-over'; }
    const im = g.getImageData(0, 0, W, H), d = im.data, dg = dv.getContext('2d'), di = dg.createImageData(W, H), q = di.data, G0 = al() * 40, na = o.laiton ? 0 : 1;
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
      const mx = x / M, my = y / M, n1 = onde(mx * 11 + G0, my * 11), n2 = onde(mx * 62 + G0, my * 62 + 7), n3 = onde(mx * 230, my * 230 + G0), bd = Math.min(x, y, W - 1 - x, H - 1 - y) / M;
      let v = 1 - bd / (0.0022 + 0.0055 * n1 * n1); if (na) for (let s = 0; s < src.length; s++) { const u = src[s], dx = x - u[0], dy = y - u[1], r = u[2]; if (Math.abs(dx) < r * 2 && Math.abs(dy) < r * 2) { const t = 1 - Math.sqrt(dx * dx + dy * dy) / (r * 1.25); if (t > v) v = t; } }
      const t = v + (n2 - 0.5) * 0.95 + (n3 - 0.5) * 0.4, ec = pente(0.3, 0.37, t) * na, li = pente(0.12, 0.3, t) * (1 - ec) * na, sale = 1 - (0.05 + 0.2 * pente(0.45, 0.85, n1) + 0.2 * Math.exp(-bd / 0.018)) * (0.65 + 0.7 * n2), tache = Math.min(1, Math.max(0, d[i] - d[i + 2] - 34) / 90);
      let R = d[i] * sale, V = d[i + 1] * sale, B = d[i + 2] * sale * (0.97 - 0.05 * n1);
      if (!na) { const ve = 0.8 * pente(0.6, 1.05, Math.exp(-bd / 0.02) * 0.75 + (n2 - 0.5) * 0.7 + (n1 - 0.4) * 0.6), br = 0.9 + 0.16 * onde(3 + G0, my * 900) + 0.08 * (n3 - 0.5); R = R * br * (1 - ve) + 46 * ve; V = V * br * (1 - ve) + 84 * ve; B = B * br * (1 - ve) + 66 * ve; d[i] = R; d[i + 1] = V; d[i + 2] = B; const gr2 = d[i] < 60 && ve < 0.4 ? 0.25 : 0.6; q[i] = 255 * gr2; q[i + 1] = 255 * Math.min(0.95, 0.3 + 0.12 * n2 + ve * 0.6); q[i + 2] = 255 * (1 - ve) * 0.42; // pas tout métal : sans reflet à renvoyer, il serait noir
        q[i + 3] = 255; continue; }
      R += (74 - R) * li * 0.55; V += (66 - V) * li * 0.55; B += (58 - B) * li * 0.55;
      const c = 0.35 + 0.95 * n3 * (0.5 + n2), rr = 104 * c + 26, rv = 47 * c + 13, rb = 19 * c + 8; R += (rr - R) * ec; V += (rv - V) * ec; B += (rb - B) * ec;
      d[i] = R; d[i + 1] = V; d[i + 2] = B;
      q[i] = 255 * (0.62 - 0.42 * ec + 0.22 * ec * n3 - 0.05 * li); q[i + 1] = 255 * Math.min(0.96, 0.2 + 0.16 * n1 * n2 + 0.5 * tache * (1 - ec) + 0.76 * ec); q[i + 2] = 0; q[i + 3] = 255;
    }
    g.putImageData(im, 0, 0); dg.putImageData(di, 0, 0); const tex = (c) => { const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; }, map = tex(cv), jeu = tex(dv); map.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.MeshStandardMaterial({ map, roughnessMap: jeu, metalnessMap: jeu, bumpMap: jeu, bumpScale: 0.9, roughness: 1, metalness: 1 }); m.userData.plaque = [w, h, vis ? e / M : 0, !!o.laiton]; return m;
  }

  window.Tex = { preparer, mat, dessin, plaque, champ: (n, x, y) => lire(B[n], x, y) };
})();
