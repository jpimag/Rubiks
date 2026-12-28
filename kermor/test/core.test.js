// node test/core.test.js            tests des règles
// node test/core.test.js --bilan    équilibre des nuits (joueurs simulés)
const assert = require('assert');
const K = require('../src/core.js');

const avance = (s, sec, dt = 0.05) => {
  const ev = [];
  for (let t = 0; t < sec && !s.fin; t += dt) ev.push(...K.step(s, dt));
  return ev;
};
const calme = { anselme: 0, lison: 0, coquette: 0, gelee: 0, eau: 0 };
const partie = (niveaux, graine = 3) => K.create({ nuit: 5, graine, niveaux: { ...calme, ...niveaux } });

let n = 0;
const test = (nom, f) => { f(); n++; console.log('ok  ' + nom); };

test('sans danger, la basse mer finit par arriver', () => {
  const s = partie({});
  const ev = avance(s, 400);
  assert.deepStrictEqual(s.fin, { gagne: true });
  assert.ok(ev.some((e) => e.type === 'basseMer'));
  assert.ok(s.batterie > 40);
});

test('Anselme entre si l’écoutille reste ouverte', () => {
  const s = partie({ anselme: 20 });
  avance(s, 120);
  assert.strictEqual(s.fin.par, 'anselme');
});

test('l’écoutille fermée renvoie Anselme', () => {
  const s = partie({ anselme: 20 });
  while (K.ou(s, 'anselme') !== 'porte') K.step(s, 0.05);
  assert.ok(K.bascule(s, 'ecoutille'));
  const ev = avance(s, 4);
  assert.ok(ev.some((e) => e.type === 'anselmeRepart'));
  assert.notStrictEqual(K.ou(s, 'anselme'), 'porte');
});

test('Lison attaque à la lumière et repart dans le noir', () => {
  const a = partie({ lison: 20 });
  avance(a, 120);
  assert.strictEqual(a.fin.par, 'lison');
  const b = partie({ lison: 20 });
  while (K.ou(b, 'lison') !== 'seuil') K.step(b, 0.05);
  K.bascule(b, 'lampe');
  const ev = avance(b, 7);
  assert.ok(ev.some((e) => e.type === 'lisonRepart'));
  assert.strictEqual(b.fin, null);
});

test('le moniteur allumé compte comme une lumière', () => {
  const s = partie({ lison: 20 });
  while (K.ou(s, 'lison') !== 'seuil') K.step(s, 0.05);
  K.bascule(s, 'lampe');
  K.bascule(s, 'moniteur');
  avance(s, 10);
  assert.strictEqual(s.fin.par, 'lison');
});

test('la vapeur chasse Coquette de la grille, puis doit se recharger', () => {
  const s = partie({ coquette: 20 });
  while (K.ou(s, 'coquette') !== 'grille') K.step(s, 0.05);
  const ev = K.vapeur(s);
  assert.ok(ev.some((e) => e.type === 'coquetteFuit'));
  assert.strictEqual(K.ou(s, 'coquette'), 'conduit0');
  assert.strictEqual(K.vapeur(s)[0].type, 'vapeurVide');
});

test('Dame Gelée ne prend que ceux qui la regardent', () => {
  const a = partie({ gelee: 20 });
  a.regard = 60;
  avance(a, 299);
  assert.strictEqual(a.fin, null);
  const b = partie({ gelee: 20 });
  avance(b, 120);
  assert.strictEqual(b.fin.par, 'gelee');
});

test('la pompe vide la cabine, l’abandon la noie', () => {
  const s = partie({ eau: 1.2 });
  const p = partie({ eau: 1.2 });
  avance(s, 299);
  assert.strictEqual(s.fin.par, 'mer');
  avance(p, 40);
  K.bascule(p, 'pompe');
  avance(p, 14.5);
  assert.ok(p.eau < 8);
  assert.strictEqual(p.pompe, false);
});

test('batterie vide : tout s’éteint, la vitre se fend, la mer entre', () => {
  const s = partie({});
  s.batterie = 0.01;
  K.bascule(s, 'ecoutille');
  const ev = avance(s, 60);
  assert.ok(ev.some((e) => e.type === 'panne'));
  assert.strictEqual(s.ecoutille, false);
  assert.strictEqual(ev.filter((e) => e.type === 'fissure').length, 4);
  assert.strictEqual(s.fin.par, 'mer');
  assert.strictEqual(K.bascule(s, 'lampe'), false);
});

// Joueur simulé : regarde autour de lui avec un délai de réaction et des erreurs.
function joueur(nuit, graine, reflexe, oubli) {
  const s = K.create({ nuit, graine });
  const rnd = (() => { let x = graine * 7919 + 13; return () => ((x = (x * 48271) % 2147483647) / 2147483647); })();
  const vu = {};
  const reagit = (cle, vrai, dt) => {
    if (!vrai) { vu[cle] = null; return false; }
    if (vu[cle] == null) vu[cle] = reflexe * (0.6 + rnd() * 0.9) + (rnd() < oubli ? 9 : 0);
    vu[cle] -= dt;
    return vu[cle] <= 0;
  };
  const dt = 0.05;
  while (!s.fin) {
    const porte = K.ou(s, 'anselme') === 'porte';
    if (reagit('a', porte, dt)) s.ecoutille = !s.panne;
    else if (!porte && s.ecoutille && rnd() < 0.02) s.ecoutille = false;
    const seuil = K.ou(s, 'lison') === 'seuil';
    const noir = reagit('l', seuil, dt);
    if (!s.panne) s.lampe = !noir;
    if (reagit('c', K.ou(s, 'coquette') === 'grille', dt)) K.vapeur(s);
    const vitre = reagit('g', K.ou(s, 'gelee') === 'vitre', dt);
    s.regard = vitre ? 60 : 0;
    // un coup d'œil au moniteur et au projecteur de temps en temps
    if (!s.panne) {
      const phase = s.t % 14;
      s.moniteur = !noir && phase < 4.5;
      s.projecteur = !noir && phase > 6 && phase < 7.5 ? 'g' : null;
      if (s.eau > 50) s.pompe = true;
      if (s.eau < 8) s.pompe = false;
    }
    K.step(s, dt);
  }
  return s;
}

test('chaque nuit est gagnable par un joueur attentif', () => {
  for (let nuit = 1; nuit <= 6; nuit++) {
    let g = 0;
    for (let i = 1; i <= 60; i++) if (joueur(nuit, i, 1.1, 0).fin.gagne) g++;
    assert.ok(g >= 20, `nuit ${nuit}: ${g}/60`);
  }
});

test('ne rien faire perd toujours', () => {
  for (let nuit = 1; nuit <= 6; nuit++)
    for (let i = 1; i <= 25; i++) {
      const s = K.create({ nuit, graine: i });
      avance(s, 320);
      assert.ok(s.fin && !s.fin.gagne, `nuit ${nuit} graine ${i}`);
    }
});

if (process.argv.includes('--bilan')) {
  for (const [nom, reflexe, oubli] of [['attentif', 1.1, 0], ['moyen', 2, 0.04], ['novice', 3, 0.1]]) {
    for (let nuit = 1; nuit <= 6; nuit++) {
      const morts = {};
      let g = 0, bat = 0;
      const N = 300;
      for (let i = 1; i <= N; i++) {
        const s = joueur(nuit, i, reflexe, oubli);
        if (s.fin.gagne) { g++; bat += s.batterie; } else morts[s.fin.par] = (morts[s.fin.par] || 0) + 1;
      }
      console.log(nom, 'nuit', nuit, Math.round((g / N) * 100) + ' %', 'batterie', Math.round(bat / (g || 1)), JSON.stringify(morts));
    }
  }
}
console.log(n + ' tests réussis');
