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
    // tôle peinte en vert d'eau, écaillée, coulures de rouille
    tole: () => peindre((x, y) => {
      const g = lire(B.a, x, y), fin = lire(B.b, x * 2, y * 2), coul = lire(B.a, x * 3 + 90, y * 0.25);
      const ec = pas(0.53, 0.57, g * 0.75 + fin * 0.25);
      const peint = mix3([58, 88, 82], [84, 112, 100], fin);
      const rouille = mix3([74, 34, 18], [138, 70, 32], lire(B.c, x * 2, y * 2));
      let k = mix3(peint, rouille, ec);
      k = mix3(k, [52, 30, 20], pas(0.55, 0.75, coul) * 0.65);
      const sal = 0.72 + 0.28 * lire(B.c, x, y + 200);
      return [k[0] * sal, k[1] * sal, k[2] * sal, 0.6 - ec * 0.22 + fin * 0.2, mix(0.46, 0.94, ec)];
    }, 1.0),
    rouille: () => peindre((x, y) => {
      const g = lire(B.a, x, y), f = lire(B.b, x * 3, y * 3);
      const k = mix3([44, 24, 16], [128, 66, 34], pas(0.3, 0.7, g * 0.6 + f * 0.4));
      return [k[0], k[1], k[2], g * 0.5 + f * 0.5, 0.75 + f * 0.25];
    }, 1.8),
    // carrelage de service, joints noircis
    carreaux: () => peindre((x, y) => {
      const T = 64, gx = x % T, gy = y % T, bord = Math.min(gx, gy, T - gx, T - gy);
      const id = ((x / T) | 0) * 7 + ((y / T) | 0) * 13, joint = 1 - pas(1.2, 3.2, bord);
      const g = lire(B.a, x, y), casse = lire(B.c, id * 37, id * 91) > 0.66 ? 0.55 : 1;
      let k = mix3([150, 160, 142], [176, 184, 164], lire(B.c, id * 11, id * 5));
      k = k.map((v) => v * casse);
      k = mix3(k, [46, 58, 42], pas(0.42, 0.72, g) * 0.75);
      k = mix3(k, [22, 26, 22], joint);
      return [k[0], k[1], k[2], (1 - joint) * 0.8 + lire(B.b, x, y) * 0.1, mix(0.18 + pas(0.4, 0.7, g) * 0.5, 0.95, joint)];
    }, 1.5),
    damier: () => peindre((x, y) => {
      const T = 128, gx = x % T, gy = y % T, bord = Math.min(gx, gy, T - gx, T - gy);
      const pair = (((x / T) | 0) + ((y / T) | 0)) & 1, joint = 1 - pas(0.8, 2.4, bord);
      const g = lire(B.a, x, y), f = lire(B.b, x * 2, y * 2);
      let k = pair ? [156, 150, 128] : [30, 70, 68];
      k = mix3(k, [38, 40, 30], pas(0.4, 0.7, g) * 0.7 + f * 0.12);
      k = mix3(k, [16, 18, 16], joint);
      return [k[0], k[1], k[2], (1 - joint) * 0.7 + f * 0.12, mix(0.14, 0.8, pas(0.42, 0.62, g)) + joint * 0.2];
    }, 0.9),
    beton: () => peindre((x, y) => {
      const g = lire(B.a, x, y), f = lire(B.b, x * 2, y * 2), c = lire(B.c, x * 4, y * 4);
      const v = 58 + g * 46 + f * 22, mouille = pas(0.45, 0.65, lire(B.a, x + 130, y + 70));
      const k = mix3([v, v * 0.99, v * 0.92], [v * 0.42, v * 0.52, v * 0.46], mouille);
      return [k[0], k[1], k[2], f * 0.6 + c * 0.35, mix(0.92, 0.22, mouille)];
    }, 1.3),
    bois: () => peindre((x, y) => {
      const pl = (y / 85) | 0, jo = 1 - pas(0.5, 2.5, Math.min(y % 85, 85 - (y % 85)));
      const v = lire(B.b, x * 0.35 + pl * 140, y * 3 + pl * 60), n = 0.5 + 0.5 * Math.sin(v * 34);
      let k = mix3([52, 32, 20], [104, 68, 42], n * 0.6 + v * 0.4);
      k = mix3(k, [14, 10, 8], jo);
      return [k[0], k[1], k[2], (1 - jo) * 0.6 + n * 0.3, 0.62 + n * 0.25];
    }, 1),
    // cuivre martelé et vert-de-gris
    cuivre: () => peindre((x, y) => {
      const g = lire(B.a, x, y), f = lire(B.b, x * 2, y * 2), v = pas(0.46, 0.68, g * 0.6 + f * 0.4);
      const k = mix3(mix3([142, 74, 38], [196, 118, 66], f), [62, 124, 104], v * 0.85);
      return [k[0], k[1], k[2], f * 0.5 + v * 0.35, mix(0.28, 0.85, v)];
    }, 1.2),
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
    roche: () => peindre((x, y) => {
      const g = lire(B.a, x, y), f = lire(B.b, x * 2, y * 2), cr = Math.abs(lire(B.a, x + 60, y + 220) - 0.5);
      const v = 34 + g * 50 + f * 26, algue = pas(0.52, 0.7, f);
      let k = mix3([v * 0.95, v, v], [v * 0.5, v * 0.95, v * 0.7], algue * 0.8);
      k = mix3([12, 16, 18], k, pas(0, 0.04, cr));
      return [k[0], k[1], k[2], g * 0.7 + f * 0.4 - (1 - pas(0, 0.05, cr)) * 0.3, 0.5 + f * 0.4];
    }, 2.6),
    porcelaine: () => peindre((x, y) => {
      const g = lire(B.a, x, y), cr = Math.abs(lire(B.b, x, y) - 0.5), cr2 = Math.abs(lire(B.a, x + 200, y + 50) - 0.48);
      const fel = Math.max(1 - pas(0.002, 0.012, cr), 1 - pas(0.001, 0.007, cr2));
      let k = mix3([212, 206, 190], [172, 170, 150], pas(0.45, 0.75, g));
      k = mix3(k, [62, 52, 42], fel * 0.75);
      return [k[0], k[1], k[2], 0.5 - fel * 0.3, 0.22 + g * 0.3];
    }, 0.8),
  };

  const cache = {}, MOUILLE = { tole: 0.9, carreaux: 1, beton: 0.8, damier: 0.7 };
  function mat(nom, rx, ry, extra) {
    const cle = nom + rx + '/' + ry + JSON.stringify(extra || {});
    if (cache[cle]) return cache[cle];
    const t = jeux[nom], dup = (x) => {
      const c = x.clone();
      c.repeat.set(rx || 1, ry || rx || 1);
      c.needsUpdate = true;
      return c;
    };
    const m = new THREE.MeshStandardMaterial(Object.assign({
      map: dup(t.map), roughnessMap: dup(t.roughnessMap), normalMap: dup(t.normalMap), metalness: 0, roughness: 1,
    }, extra));
    if (MOUILLE[nom]) Nuances.mouiller(m, MOUILLE[nom]);
    return (cache[cle] = m);
  }

  const jeux = {};
  // Prépare les textures une à une pour garder la page vivante.
  async function preparer(progres) {
    B.a = fbm(11, 4, 6);
    B.b = fbm(29, 8, 6);
    B.c = fbm(53, 32, 4);
    const noms = Object.keys(recettes);
    for (let i = 0; i < noms.length; i++) {
      jeux[noms[i]] = recettes[noms[i]]();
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
