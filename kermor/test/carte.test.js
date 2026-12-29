// node test/carte.test.js : le plan est-il cohérent, et tout s'atteint-il à pied ?
const assert = require('assert');
const C = require('../src/carte.js');
let n = 0;
const test = (nom, f) => { f(); n++; console.log('ok  ' + nom); };
const GR = 0.08, R = 0.27;

// Inonde le sol d'une salle depuis une porte ; rend la distance du sol atteint à un point.
function sol(e) {
  const s = C.SALLES[e], p = s.portes[0], d = e === 'cabine' ? [0, 1] : [p.x + p.n[0] * 0.5, p.z + p.n[1] * 0.5], vus = new Map(), f = [[Math.round(d[0] / GR), Math.round(d[1] / GR)]];
  vus.set(f[0].join(), f[0]);
  const libre = (x, z) => { const q = C.buter(e, { x, z }, R, {}); return Math.hypot(q.x - x, q.z - z) < 0.02 && s.portes.every((c) => { const k = C.dansPorte(c, x, z); return k.prof < 0.75 || k.ecart > 0.9; }) && (!s.boite || (x > s.boite[0] - 0.8 && x < s.boite[2] + 0.8 && z > s.boite[1] - 0.8 && z < s.boite[3] + 0.8)); };
  while (f.length) { const [a, b] = f.pop(); for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = [a + u, b + v], k = q.join(); if (vus.has(k) || Math.abs(q[0] * GR) > 16 || Math.abs(q[1] * GR) > 22 || !libre(q[0] * GR, q[1] * GR)) continue; vus.set(k, q); f.push(q); } }
  const l = [...vus.values()].map((q) => [q[0] * GR, q[1] * GR]);
  return { aire: l.length * GR * GR, a: (x, z) => l.reduce((m, q) => Math.min(m, Math.hypot(q[0] - x, q[1] - z)), 99) };
}
const sols = {}; for (const e in C.SALLES) sols[e] = sol(e);

test('chaque porte a son retour, et l’on ressort dans la bonne salle', () => {
  for (const e in C.SALLES) for (const p of C.SALLES[e].portes) {
    const q = C.arrivee(p); assert.strictEqual(q.lieu, p.vers); assert.strictEqual(q.porte.vers, p.de);
    assert.strictEqual(C.franchie(C.espace(q.lieu), q.x, q.z), null, 'on ne repart pas aussitôt');
  }
});
test('toutes les portes s’atteignent à pied', () => { for (const e in C.SALLES) for (const p of C.SALLES[e].portes) assert.ok(sols[e].a(p.x - p.n[0] * 0.65, p.z - p.n[1] * 0.65) < 0.15, e + ' vers ' + p.vers); });
test('accumulateurs, commandes, cachettes et pages sont à portée de main', () => {
  for (const e in C.SALLES) { const s = C.SALLES[e];
    s.accus.forEach((a, i) => assert.ok(sols[e].a(a[0], a[2]) < 0.9, e + ' accu ' + i)); s.pages.forEach((a) => assert.ok(sols[e].a(a[0], a[2]) < 0.9, e + ' page'));
    s.cachettes.forEach((c) => assert.ok(sols[e].a(...c.devant) < 0.12, e + ' cachette')); if (s.oeuvre) assert.ok(sols[e].a(s.oeuvre.p[0], s.oeuvre.p[2]) < 0.9, e + ' commande'); }
});
test('on ne sort pas des salles', () => {
  for (const [e, max] of [['cabine', 66], ['atelier', 50], ['hall', 110], ['galerie', 63], ['tunnel', 45], ['grotte', 33], ['puits', 34], ['jetee', 60]]) assert.ok(sols[e].aire > max * 0.25 && sols[e].aire < max, e + ' ' + sols[e].aire.toFixed(1));
});
test('l’écoutille fermée barre le passage', () => {
  const marche = (ferme) => { const q = { x: -2.9, z: C.ZP }; for (let i = 0; i < 60; i++) { q.x -= 0.05; C.buter('cabine', q, R, { ferme }); } return q.x; };
  assert.ok(marche(false) < -4.5); assert.ok(marche(true) > -3.3);
});
test('la distance entre salles compte les portes', () => { assert.strictEqual(C.ecart('cabine', 'cabine'), 0); assert.strictEqual(C.ecart('cabine', 'porte'), 1); assert.strictEqual(C.ecart('cabine', 'galerie'), 4); assert.strictEqual(C.ecart('grotte', 'jetee'), 4); });
test('les pensionnaires savent aller d’une porte à l’autre sans traverser un meuble', () => {
  for (const e in C.SALLES) { const l = C.SALLES[e].portes;
    for (const p of l) for (const q of l) if (p !== q && e !== 'cabine') {
      const ch = C.chemin(e, p.x - p.n[0] * 0.5, p.z - p.n[1] * 0.5, q.x - q.n[0] * 0.5, q.z - q.n[1] * 0.5); let a = [p.x - p.n[0] * 0.5, p.z - p.n[1] * 0.5], n = 0;
      for (const b of ch) { const d = Math.hypot(b[0] - a[0], b[1] - a[1]); n += d; for (let t = 0; t < 1; t += 0.1 / Math.max(d, 0.1)) { const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, r = C.buter(e, { x, z }, 0.2, {}); assert.ok(Math.hypot(r.x - x, r.z - z) < 0.12, e + ' ' + p.vers + '-' + q.vers + ' ' + x.toFixed(1) + ',' + z.toFixed(1)); } a = b; }
      const v = Math.hypot(p.x - q.x, p.z - q.z); assert.ok(n < (e === 'puits' ? 19 : v * 2 + 2), e + ' détour ' + n); // dans le puits, deux volées de marches
    } }
});
if (process.argv.includes('--aires')) console.log(Object.fromEntries(Object.entries(sols).map(([k, v]) => [k, +v.aire.toFixed(1)])));
console.log(n + ' tests réussis');
