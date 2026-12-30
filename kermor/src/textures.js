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

  window.Tex = { preparer, mat, dessin, champ: (n, x, y) => lire(B[n], x, y) };
})();
