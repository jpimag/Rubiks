// Relief du monde : la même formule sert au jeu (ici) et à la carte graphique (monde.js).
// Repère du voyage : x = écart latéral (m, droite positive), z = chemin parcouru (m), h = hauteur (m, 0 = mer).
(function (racine) {
  'use strict';
  const TAILLE = 256, PISTE = { long: 3000, demi: 32, haut: 12 }, MI = 320; // 1 mille affiché = 320 m de décor

  function hasard(graine) {
    let a = graine >>> 0 || 1;
    return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const borner = (v, a, b) => (v < a ? a : v > b ? b : v);
  const doux = (a, b, v) => { const t = borner((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  function creer(graine, milles, monts) {
    const de = hasard(graine), bruit = new Float32Array(TAILLE * TAILLE);
    for (let i = 0; i < bruit.length; i++) bruit[i] = de();
    const D = milles * MI;
    const lire = (x, z) => {
      const i = Math.floor(x), j = Math.floor(z); let u = x - i, v = z - j;
      u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
      const a = i & 255, b = (i + 1) & 255, c = (j & 255) * TAILLE, d = ((j + 1) & 255) * TAILLE;
      return (bruit[c + a] * (1 - u) + bruit[c + b] * u) * (1 - v) + (bruit[d + a] * (1 - u) + bruit[d + b] * u) * v;
    };
    // Chaînes de montagnes : centre et demi-largeur en mètres, hauteur en mètres.
    const chaines = (monts || []).map((m) => [m.z * MI, m.dz * MI, m.h]).slice(0, 4);
    function hauteur(x, z) {
      const n = lire(x / 2600 + 31, z / 2600 + 7) * 0.62 + lire(x / 900 + 3, z / 900 + 91) * 0.27 + lire(x / 260, z / 260) * 0.11;
      const bord = 0.12 + 0.88 * doux(3500, 15000, z) * (1 - doux(D - 17000, D - 6000, z));
      let h = (n - 0.5) * 1500 * bord;
      for (const [c, l, m] of chaines) {
        const f = 1 - doux(l * 0.35, l, Math.abs(z - c));
        if (f > 0) { const r = 1 - Math.abs(2 * lire(x / 1900 + 77, z / 1900 + 55) - 1); h += f * m * (0.25 + 0.75 * r * r) + f * (n - 0.5) * 900; }
      }
      const pr = Math.max(plat(x, z), plat(x, z - D));
      return h + (PISTE.haut - h) * pr;
    }
    const plat = (x, z) => (1 - doux(700, 2200, Math.abs(x))) * doux(-3600, -1500, z) * (1 - doux(4300, 6500, z));
    return { bruit, TAILLE, D, chaines, hauteur, lire };
  }
  const API = { creer, hasard, borner, doux, PISTE, MI };
  racine.Relief = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
