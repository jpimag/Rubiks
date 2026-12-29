// node test/poursuite.test.js : ce qui arrive à un gardien sorti de la cabine.
const assert = require('assert');
const K = require('../src/core.js'), C = require('../src/carte.js'), Acteurs = require('../src/acteurs.js');
let n = 0;
const test = (nom, f) => { f(); n++; console.log('ok  ' + nom); };
const calme = { galerie: 0, vive: 0, lison: 0, coquette: 0, gelee: 0, eau: 0 };
const bete = { avance: () => false };
const betes = { anselme: bete, odile: bete, firmin: bete, lison: bete, coquette: bete };

// Une veille sans écran. marche(m, t, s) déplace le gardien : m = { esp, x, z, torche, cache }.
function veille(niveaux, graine, marche, duree) {
  const s = K.create({ nuit: 5, graine, niveaux: { ...calme, ...niveaux } }), act = Acteurs.creer(betes, () => {}), ev = [], m = { esp: 'cabine', x: 0, z: 1, torche: false }, j = s.joueurs[0], dt = 0.05;
  const ordres = { traquer: (nom, id) => K.traquer(s, nom, id, ev), mener: (nom, l) => K.mener(s, nom, l, ev), attraper: (nom, id) => K.attraper(s, nom, id, ev), debusquer: (nom, id) => { K.cacher(s, id, false); return K.attraper(s, nom, id, ev); } };
  let ax = m.x, az = m.z, t = 0;
  for (; t < duree && !s.fin; t += dt) {
    marche(m, t, s, act, ev); K.placer(s, 0, C.lieuDe(m.esp, m.x)); j.x = m.x; j.z = m.z; ev.push(...K.step(s, dt).map((e) => ({ ...e, t })));
    const v = Math.hypot(m.x - ax, m.z - az) / dt; ax = m.x; az = m.z;
    const lieux = { lison: s.lison.lieu, coquette: K.ou(s, 'coquette').startsWith('conduit') ? 'conduit' : K.ou(s, 'coquette') }, eveil = {}; for (const q of s.equipe) { lieux[q.nom] = q.lieu; eveil[q.nom] = q.eveil; }
    act.maj(lieux, dt, s.niveaux, eveil, j.debout ? [{ id: 0, lieu: j.lieu, x: j.x, z: j.z, torche: m.torche, cache: j.cache, vite: v > 8 ? 0 : v }] : [], ordres);
    for (const nom in act.acteurs) { const a = act.acteurs[nom]; assert.ok(isFinite(a.x) && isFinite(a.z), nom); if (a.mode === 'marche' || a.mode === 'chasse') { const q = C.borner(a.salle === 'conduit' || a.salle === 'grille' ? 'atelier' : a.salle, a.x, a.z); assert.ok(Math.hypot(q[0] - a.x, q[1] - a.z) < 1, `${nom} hors de ${a.salle} ${a.x} ${a.z}`); } }
  }
  return { s, ev, t, act };
}
const aller = (m, x, z, v) => { const l = C.chemin(m.esp, m.x, m.z, x, z), q = l[0], d = Math.hypot(q[0] - m.x, q[1] - m.z), p = v * 0.05; if (d <= p) { m.x = q[0]; m.z = q[1]; return l.length === 1; } m.x += ((q[0] - m.x) / d) * p; m.z += ((q[1] - m.z) / d) * p; return false; };
const passer = (m, vers) => { const p = C.SALLES[m.esp].portes.find((q) => q.vers === vers), a = C.arrivee(p); m.esp = C.espace(a.lieu); m.x = a.x; m.z = a.z; };

test('immobile et sans torche dans le hall, on finit par être trouvé ; caché, non', () => {
  let pris = 0, caches = 0;
  for (let g = 1; g <= 12; g++) {
    pris += veille({ galerie: 16 }, g, (m) => { m.esp = 'hall'; m.x = 0.6; m.z = 0.4; m.torche = true; }, 90).s.fin ? 1 : 0;
    caches += veille({ galerie: 16 }, g, (m, t, s) => { m.esp = 'hall'; m.x = -3.75; m.z = 2.95; if (t > 0.1 && !s.joueurs[0].cache) K.cacher(s, 0, true); }, 60).s.fin ? 1 : 0;
  }
  assert.ok(pris >= 8, 'pris ' + pris); assert.strictEqual(caches, 0);
});
test('on court plus vite qu’un scaphandrier ; il suit jusqu’à l’écoutille', () => {
  let reperes = 0, saufs = 0, portes = 0, rentres = 0;
  for (let g = 1; g <= 30; g++) {
    let fuite = false;
    const r = veille({ galerie: 14 }, g, (m, t, s, act, ev) => {
      if (t < 0.1) { m.esp = 'atelier'; m.x = 0.4; m.z = 0.2; }
      if (ev.some((e) => e.type === 'repere')) fuite = true;
      if (!fuite) return;
      if (m.esp === 'atelier') { if (aller(m, 4.3, -1.2, 3.8)) passer(m, 'babord'); } else if (m.x < -1) { m.x += 3.8 * 0.05; m.z = C.ZP; } else { s.ecoutille = true; }
    }, 60);
    if (fuite) { reperes++; if (!r.s.fin) saufs++; if (!r.s.fin && r.s.joueurs[0].lieu === 'cabine') rentres++; if (r.ev.some((e) => e.type === 'plongeurPorte')) portes++; }
  }
  assert.ok(reperes >= 15, 'repérages ' + reperes); assert.ok(saufs / reperes > 0.7, 'saufs ' + saufs + '/' + reperes); assert.ok(rentres >= 10 && portes >= rentres * 0.6, 'suivis ' + portes + '/' + rentres);
});
test('Lison suit dans le tunnel et s’arrête au seuil de la cabine', () => {
  let vus = 0, seuils = 0;
  for (let g = 1; g <= 20; g++) {
    let fuite = false; const r = veille({ lison: 15 }, g, (m, t, s, act, ev) => {
      if (t < 0.1) { m.esp = 'tunnel'; m.x = 0; m.z = 4.5; } s.lampe = false; if (ev.some((e) => e.type === 'repere')) fuite = true;
      if (!fuite) return; if (m.esp === 'tunnel') { if (aller(m, 2.5, 6.8, 3.8)) passer(m, 'tribord'); } else if (m.x > 0) { m.x -= 3.8 * 0.05; m.z = C.ZP; }
    }, 45);
    if (fuite) { vus++; if (r.ev.some((e) => e.type === 'lisonSeuil')) seuils++; }
  }
  assert.ok(vus >= 8, 'vus ' + vus); assert.ok(seuils >= vus / 2, 'seuils ' + seuils + '/' + vus);
});
test('sans gardien dehors, les pensionnaires vont et viennent sans jamais traquer', () => {
  for (let g = 1; g <= 8; g++) { const r = veille({ galerie: 12, lison: 12, coquette: 12 }, g, () => {}, 120); assert.ok(!r.ev.some((e) => e.type === 'repere')); }
});
test('les positions de l’hôte se transmettent et se suivent', () => {
  const a = Acteurs.creer(betes, () => {}), b = Acteurs.creer(betes, () => {}); const l = { anselme: 'hall', odile: 'galerie', firmin: 'galerie', lison: 'grotte', coquette: 'atelier' };
  for (let i = 0; i < 300; i++) { a.maj(l, 0.05, { galerie: 9, lison: 9, coquette: 9 }, { anselme: true }); b.recevoir(JSON.parse(JSON.stringify(a.photo()))); b.suivre(0.05); }
  for (const q in a.acteurs) { assert.strictEqual(a.acteurs[q].salle, b.acteurs[q].salle); assert.ok(Math.hypot(a.acteurs[q].x - b.acteurs[q].x, a.acteurs[q].z - b.acteurs[q].z) < 0.3, q); }
  b.recevoir([[1, 'x']]); b.recevoir('nul'); b.suivre(0.05);
});
// Un aller et retour de ravitaillement, par des gardiens plus ou moins prudents.
if (process.argv.includes('--sorties')) {
  for (const [nom, niv] of [['marée 2', { galerie: 5, vive: 3, lison: 5 }], ['marée 4', { galerie: 9, vive: 7, lison: 8, coquette: 8 }], ['marée 6', { galerie: 16, vive: 14, lison: 15, coquette: 15 }]]) for (const v of [2.4, 3.8]) {
    let ok = 0, pris = 0, tt = 0; for (let g = 1; g <= 60; g++) { let but = null, but2 = false, fini = 0; const r = veille(niv, g, (m, t, s) => { s.lampe = false; s.ecoutille = false; if (t < 15 || fini) return; const j = s.joueurs[0]; const a = s.accus.find((q) => q.lieu === 'atelier' || q.lieu === 'hall'); if (!but) but = a; if (!but) { fini = -1; return; }
      if (!j.accu) { if (m.esp === 'cabine') { if (m.x > -13.9) { m.z = C.ZP; m.x -= v * 0.05; } else passer(m, 'atelier'); } else if (m.esp !== but.lieu) { if (aller(m, -4.4, 2.5, v)) passer(m, 'hall'); } else { const p = C.SALLES[m.esp].accus[but.i]; const l = C.chemin(m.esp, m.x, m.z, p[0], p[2]); aller(m, l.length > 1 ? l[0][0] : p[0], l.length > 1 ? l[0][1] : p[2], v); if (Math.hypot(m.x - p[0], m.z - p[2]) < 1.2 && !K.prendre(s, 0, but.id)) { but = null; } } }
      else if (m.esp === 'hall') { if (aller(m, 6.1, -0.4, v)) passer(m, 'atelier'); } else if (m.esp === 'atelier') { if (aller(m, 4.4, -1.2, v)) passer(m, 'babord'); } else if (m.x < -1) { m.x += v * 0.05; m.z = C.ZP; } else { fini = t; K.brancher(s, 0); } }, 75); if (fini > 0) { ok++; tt += fini - 15; } else if (r.s.fin) pris++; }
    console.log(nom, 'vitesse', v, 'rapportés', ok, 'pris', pris, 'durée moyenne', (tt / Math.max(1, ok)).toFixed(1));
  }
}
console.log(n + ' tests réussis');
