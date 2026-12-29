// node test/core.test.js            tests des règles
// node test/core.test.js --bilan    équilibre des nuits (joueurs simulés)
const assert = require('assert');
const K = require('../src/core.js');

const avance = (s, sec, dt = 0.05) => {
  const ev = [];
  for (let t = 0; t < sec && !s.fin; t += dt) ev.push(...K.step(s, dt));
  return ev;
};
const calme = { galerie: 0, lison: 0, coquette: 0, gelee: 0, eau: 0 };
const partie = (niveaux, graine = 3) => K.create({ nuit: 5, graine, niveaux: { ...calme, ...niveaux } });

let n = 0;
const test = (nom, f) => { f(); n++; console.log('ok  ' + nom); };

test('sans danger, la basse mer finit par arriver', () => {
  const s = partie({});
  const ev = avance(s, 400);
  assert.deepStrictEqual(s.fin, { gagne: true });
  assert.ok(Math.abs(s.t - K.DUREE) < 0.1 && K.DUREE <= 240);
  assert.ok(ev.some((e) => e.type === 'basseMer'));
  assert.ok(s.batterie > 40);
});

test('à chaque tic, un dé à vingt faces décide du déplacement', () => {
  // niveau 5 sur 20 : environ un tic sur quatre fait bouger Lison
  let tics = 0, pas = 0;
  for (let g = 1; g <= 400; g++) {
    const s = partie({ lison: 5 }, g);
    const ev = avance(s, K.TICS.lison + 0.1);
    assert.ok(s.lison.de >= 1 && s.lison.de <= 20);
    tics++;
    pas += ev.filter((e) => e.type === 'lisonBouge').length;
  }
  assert.ok(Math.abs(pas / tics - 0.25) < 0.06, String(pas / tics));
});

test('les trajets sont aléatoires mais passent toujours par une salle voisine', () => {
  const trajets = new Set();
  for (let g = 1; g <= 30; g++) {
    const s = partie({ galerie: 14, lison: 14 }, g);
    s.ecoutille = true; s.lampe = false;
    let t = '';
    for (const e of avance(s, 90)) {
      if (e.type !== 'plongeurBouge' && e.type !== 'lisonBouge') continue;
      assert.ok(K.VOISINS[e.de].includes(e.lieu), e.de + ' -> ' + e.lieu);
      if (e.type === 'plongeurBouge') t += e.nom + e.lieu + ' ';
    }
    trajets.add(t);
  }
  assert.ok(trajets.size > 25, String(trajets.size));
});

test('jamais deux fois de suite le même scaphandrier, et tous finissent par sortir', () => {
  const premiers = new Set(), sortis = new Set();
  let sorties = 0;
  for (let g = 1; g <= 60; g++) {
    const s = partie({ galerie: 12 }, g);
    s.ecoutille = true;
    const l = avance(s, 230).filter((e) => e.type === 'plongeurEveil').map((e) => e.nom);
    premiers.add(l[0]);
    l.forEach((nom, i) => { sorties++; sortis.add(nom); assert.notStrictEqual(nom, l[i - 1]); });
  }
  assert.ok(sorties > 200, String(sorties));
  assert.strictEqual(premiers.size, 4);
  assert.strictEqual(sortis.size, 4);
});

test('le premier sorti change d’une partie à l’autre', () => {
  for (const dernier of K.EQUIPE)
    for (let g = 1; g <= 40; g++) {
      const s = K.create({ nuit: 5, graine: g, dernier, niveaux: { ...calme, galerie: 15 } });
      const e = avance(s, 60).find((x) => x.type === 'plongeurEveil');
      assert.ok(e && e.nom !== dernier);
    }
});

test('deux scaphandriers peuvent sortir en même temps, jamais trois', () => {
  for (const [niveau, mini] of [[5, 25], [12, 55]]) {
    let deux = 0;
    for (let g = 1; g <= 60; g++) {
      const s = partie({ galerie: niveau }, g);
      s.ecoutille = true;
      let max = 0;
      while (!s.fin && s.t < 230) { K.step(s, 0.05); s.batterie = 100; max = Math.max(max, K.dehors(s).length); }
      assert.ok(max <= 2);
      if (max === 2) deux++;
    }
    assert.ok(deux >= mini, `niveau ${niveau} : ${deux}/60`);
  }
});

// Amène un scaphandrier à la porte, écoutille ouverte, et rend celui qui y est.
const alaporte = (s) => { for (;;) { const a = s.equipe.find((q) => q.lieu === 'porte'); if (a) return a; assert.ok(!s.fin); K.step(s, 0.05); } };

test('un scaphandrier entre si l’écoutille reste ouverte', () => {
  const s = partie({ galerie: 20 });
  avance(s, 230);
  assert.ok(K.EQUIPE.includes(s.fin.par));
});

test('à la porte il attend, puis se penche, et laisse le temps de fermer', () => {
  for (let g = 1; g <= 40; g++) {
    const s = partie({ galerie: 20 }, g), a = alaporte(s);
    let penche = null, t = 0;
    while (!s.fin) { t += 0.05; if (K.step(s, 0.05).some((e) => e.type === 'plongeurEntre' && e.nom === a.nom) && penche === null) penche = t; }
    if (s.fin.par !== a.nom) continue;
    assert.ok(t > 8, 'délai ' + t);
    assert.ok(t - penche > 2.5, 'dernier délai ' + (t - penche));
  }
  // fermer pendant qu'il se penche le repousse
  const s = partie({ galerie: 20 }), a = alaporte(s);
  while (!a.penche) K.step(s, 0.05);
  avance(s, 1.5);
  K.bascule(s, 'ecoutille');
  while (a.lieu === 'porte') { K.step(s, 0.05); assert.ok(!s.fin); }
});

test('claquer l’écoutille en boucle ne suffit pas à le tenir dehors', () => {
  const s = partie({ galerie: 20 }), a = alaporte(s);
  s.equipe = [a];
  for (let i = 0; i < 900 && !s.fin && a.lieu === 'porte'; i++) { s.ecoutille = i % 30 === 0; K.step(s, 0.05); }
  assert.strictEqual(s.fin && s.fin.par, a.nom);
});

test('il s’acharne : il faut garder l’écoutille fermée', () => {
  const s = partie({ galerie: 20 }), a = alaporte(s);
  assert.ok(K.bascule(s, 'ecoutille'));
  assert.ok(avance(s, 4).some((e) => e.type === 'plongeurFrappe'));
  assert.strictEqual(a.lieu, 'porte');
  assert.ok(avance(s, 7).some((e) => e.type === 'plongeurRepart' && e.nom === a.nom));
});

test('rouvrir trop tôt est puni', () => {
  const s = partie({ galerie: 20 }), a = alaporte(s);
  s.equipe = [a];
  K.bascule(s, 'ecoutille');
  avance(s, 3);
  K.bascule(s, 'ecoutille');
  avance(s, 4.8);
  assert.strictEqual(s.fin.par, a.nom);
});

const jusqua = (s, nom, lieu) => { while (K.ou(s, nom) !== lieu) { assert.ok(!s.fin); K.step(s, 0.05); } };

test('Lison attaque à la lumière et repart après un long noir', () => {
  const a = partie({ lison: 20 });
  avance(a, 230);
  assert.strictEqual(a.fin.par, 'lison');
  const b = partie({ lison: 20 });
  jusqua(b, 'lison', 'seuil');
  K.bascule(b, 'lampe');
  assert.ok(!avance(b, 5).some((e) => e.type === 'lisonRepart'));
  assert.ok(avance(b, 8).some((e) => e.type === 'lisonRepart'));
  assert.strictEqual(b.fin, null);
});

test('rallumer une seconde remet la patience de Lison à zéro', () => {
  const s = partie({ lison: 20 });
  jusqua(s, 'lison', 'seuil');
  K.bascule(s, 'lampe');
  avance(s, 5);
  K.bascule(s, 'moniteur');
  avance(s, 0.2);
  assert.strictEqual(s.lison.calme, 0);
});

test('le moniteur allumé compte comme une lumière', () => {
  const s = partie({ lison: 20 });
  jusqua(s, 'lison', 'seuil');
  K.bascule(s, 'lampe');
  K.bascule(s, 'moniteur');
  avance(s, 10);
  assert.strictEqual(s.fin.par, 'lison');
});

test('Coquette ne lâche la grille que sous une vapeur maintenue', () => {
  const s = partie({ coquette: 20 });
  jusqua(s, 'coquette', 'grille');
  const purge = (sec) => { const ev = []; for (let t = 0; t < sec; t += 0.05) { K.purger(s, true); ev.push(...K.step(s, 0.05)); } K.purger(s, false); return ev; };
  assert.ok(!purge(1).some((e) => e.type === 'coquetteFuit'));
  assert.ok(purge(3).some((e) => e.type === 'coquetteFuit'));
  assert.notStrictEqual(K.ou(s, 'coquette'), 'grille');
});

test('la réserve de vapeur se vide, se bloque, puis remonte', () => {
  const s = partie({});
  let vide = false;
  for (let t = 0; t < 8; t += 0.05) { K.purger(s, true); vide = K.step(s, 0.05).some((e) => e.type === 'pressionVide') || vide; }
  assert.ok(vide);
  assert.strictEqual(K.purger(s, true), false);
  avance(s, 5);
  assert.strictEqual(K.purger(s, true), true);
});

test('Dame Gelée ne prend que ceux qui la regardent', () => {
  const a = partie({ gelee: 20 });
  a.regard = 60;
  avance(a, 239);
  assert.strictEqual(a.fin, null);
  const b = partie({ gelee: 20 });
  avance(b, 230);
  assert.strictEqual(b.fin.par, 'gelee');
});

test('la pompe vide la cabine, l’abandon la noie', () => {
  const s = partie({ eau: 1.2 });
  const p = partie({ eau: 1.2 });
  avance(s, 239);
  assert.strictEqual(s.fin.par, 'mer');
  avance(p, 32);
  K.bascule(p, 'pompe');
  avance(p, 9.5);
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
    const porte = s.equipe.some((a) => a.lieu === 'porte');
    if (reagit('a', porte, dt)) s.ecoutille = !s.panne;
    else if (!porte && s.ecoutille && rnd() < 0.04) s.ecoutille = false;
    const seuil = K.ou(s, 'lison') === 'seuil';
    const noir = reagit('l', seuil, dt);
    if (!s.panne) s.lampe = !noir;
    K.purger(s, reagit('c', K.ou(s, 'coquette') === 'grille', dt));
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
