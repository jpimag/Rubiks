// node test/core.test.js            tests des règles
// node test/core.test.js --bilan    équilibre des nuits (joueurs simulés)
const assert = require('assert');
const K = require('../src/core.js');

const avance = (s, sec, dt = 0.05) => {
  const ev = [];
  for (let t = 0; t < sec && !s.fin; t += dt) ev.push(...K.step(s, dt));
  return ev;
};
const calme = { galerie: 0, vive: 0, lison: 0, coquette: 0, gelee: 0, octave: 0, gene: 0, etoile: 0, eau: 0 };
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
  assert.strictEqual(premiers.size, 3);
  assert.strictEqual(sortis.size, 3);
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
  assert.ok(K.asseoir(s, 0, true));
  avance(s, 0.2);
  assert.strictEqual(s.lison.calme, 0);
});

test('le moniteur allumé compte comme une lumière', () => {
  const s = partie({ lison: 20 });
  jusqua(s, 'lison', 'seuil');
  K.bascule(s, 'lampe');
  K.asseoir(s, 0, true);
  avance(s, 10);
  assert.strictEqual(s.fin.par, 'lison');
});

test('Coquette ne lâche la grille que sous une vapeur maintenue', () => {
  const s = partie({ coquette: 20 });
  jusqua(s, 'coquette', 'grille');
  const purge = (sec) => { const ev = []; for (let t = 0; t < sec; t += 0.05) { K.tenir(s, 0, { vapeur: true }); ev.push(...K.step(s, 0.05)); } K.tenir(s, 0, { vapeur: false }); return ev; };
  assert.ok(!purge(1).some((e) => e.type === 'coquetteFuit'));
  assert.ok(purge(3).some((e) => e.type === 'coquetteFuit'));
  assert.notStrictEqual(K.ou(s, 'coquette'), 'grille');
});

test('la réserve de vapeur se vide, se bloque, puis remonte', () => {
  const s = partie({});
  let vide = false;
  for (let t = 0; t < 8; t += 0.05) { K.tenir(s, 0, { vapeur: true }); vide = K.step(s, 0.05).some((e) => e.type === 'pressionVide') || vide; }
  assert.ok(vide);
  K.tenir(s, 0, { vapeur: true });
  assert.strictEqual(s.vapeur, false);
  avance(s, 5);
  K.tenir(s, 0, { vapeur: true });
  assert.strictEqual(s.vapeur, true);
});

test('Dame Gelée ne prend que ceux qui la regardent', () => {
  const a = partie({ gelee: 20 });
  avance(a, 239);
  assert.strictEqual(a.fin, null);
  const b = partie({ gelee: 20 });
  b.joueurs[0].face = true;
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
  assert.ok(ev.some((e) => e.type === 'panne') && ev.some((e) => e.type === 'retour'));
  assert.strictEqual(s.ecoutille, false);
  assert.strictEqual(ev.filter((e) => e.type === 'fissure').length, 4);
  assert.strictEqual(s.fin.par, 'mer');
  assert.strictEqual(K.bascule(s, 'lampe'), false);
});

const enCourse = (s) => { while (!s.vive.course) { assert.ok(!s.fin); s.batterie = 100; s.eau = 10; K.step(s, 0.05); } return s; };

test('La Vive prévient, court plus vite que les autres, et entre si c’est ouvert', () => {
  const s = partie({ vive: 20 });
  const ev = [];
  while (!s.vive.course) ev.push(...K.step(s, 0.05));
  assert.strictEqual(ev.filter((e) => e.type === 'viveBouge').length, K.VIVE.crans - 1);
  assert.ok(ev.some((e) => e.type === 'viveSort' && e.duree >= 5));
  assert.strictEqual(K.ou(s, 'vive'), 'galerie');
  const lieux = avance(s, 9).filter((e) => e.type === 'vivePasse').map((e) => e.lieu);
  assert.deepStrictEqual(lieux, ['hall', 'atelier', 'babord', 'porte']);
  assert.strictEqual(s.fin.par, 'vive');
});

test('l’écoutille fermée l’arrête net, contre un peu plus d’eau à chaque fois', () => {
  const s = enCourse(partie({ vive: 20 }));
  s.ecoutille = true;
  let gerbe = 0;
  for (let i = 0; i < 2; i++) {
    enCourse(s);
    const avant = s.eau, ev = avance(s, 9);
    assert.ok(ev.some((e) => e.type === 'viveCogne') && !s.fin);
    assert.ok(s.eau - avant > gerbe);
    gerbe = s.eau - avant;
  }
});

test('regarder la galerie retient La Vive, sauf si l’image est noire', () => {
  const sorties = (cam, k) => { let n = 0; for (let g = 1; g <= 12; g++) { const s = partie({ vive: 9 }, g); s.ecoutille = true; K.asseoir(s, 0, cam); while (s.t < 230) { s.batterie = 100; s.eau = 10; s.signal = { k, panne: false, proch: 99 }; n += K.step(s, 0.05).filter((e) => e.type === 'viveSort').length; } } return n; };
  const libre = sorties(false, 1), vue = sorties(true, 1), noire = sorties(true, 0);
  assert.ok(vue < libre * 0.5, vue + ' / ' + libre);
  assert.ok(noire > vue * 1.5, noire + ' / ' + vue);
});

test('les caméras s’éteignent peu à peu, une touche les rétablit', () => {
  const s = partie({});
  s.signal.proch = 1;
  const ev = avance(s, 8);
  assert.ok(ev.some((e) => e.type === 'signalFaiblit') && s.signal.k < 0.6 && s.signal.k > 0);
  assert.ok(avance(s, 8).some((e) => e.type === 'signalPerdu'));
  assert.strictEqual(s.signal.k, 0);
  assert.strictEqual(K.retablir(s), true);
  assert.strictEqual(s.signal.k, 1);
  assert.strictEqual(K.retablir(s), false);
  assert.ok(s.signal.proch > 15);
});

test('rien ne bouge avant la cloche', () => {
  const s = K.create({ nuit: 6, graine: 4, attente: true });
  assert.deepStrictEqual(avance(s, 60), []);
  assert.strictEqual(s.t, 0);
  assert.ok(K.bascule(s, 'ecoutille'));
  assert.ok(K.sonner(s) && !K.sonner(s));
  avance(s, 1);
  assert.ok(s.t > 0.9);
});

test('une seule place au moniteur', () => {
  const s = K.create({ joueurs: [{ id: 'a' }, { id: 'b' }] });
  assert.ok(K.asseoir(s, 'a', true) && !K.asseoir(s, 'b', true));
  K.asseoir(s, 'a', false);
  assert.ok(K.asseoir(s, 'b', true) && s.moniteur);
  K.retirer(s, 'b');
  assert.strictEqual(s.moniteur, false);
});

test('à plusieurs, on relève celui qui tombe ; tous à terre, c’est perdu', () => {
  const s = K.create({ nuit: 5, graine: 3, niveaux: { ...calme, vive: 20 }, joueurs: [{ id: 'a' }, { id: 'b' }] });
  K.joueur(s, 'a').x = -2; K.joueur(s, 'b').x = 2;
  enCourse(s);
  const e = avance(s, 9).find((x) => x.type === 'attaque');
  assert.ok(e.survie && e.id === 'a' && !s.fin && !K.joueur(s, 'a').debout);
  K.tenir(s, 'b', { aide: 'a' });
  assert.ok(avance(s, K.RELEVE + 0.2).some((x) => x.type === 'releve' && x.id === 'a'));
  assert.ok(K.joueur(s, 'a').debout);
  avance(s, 230);
  assert.deepStrictEqual(s.fin, { gagne: false, par: 'vive' });
  assert.strictEqual(K.debout(s).length, 0);
});

test('un gardien qui quitte la partie ne la bloque pas', () => {
  const s = K.create({ joueurs: [{ id: 'a' }, { id: 'b' }] });
  K.joueur(s, 'a').debout = false;
  K.retirer(s, 'b');
  avance(s, 0.2);
  assert.ok(s.fin && !s.fin.gagne);
});

test('une cabine vide est saccagée, pas perdue', () => {
  const s = partie({ galerie: 20 }); K.placer(s, 0, 'babord'); const b = s.batterie;
  K.traquer(s, 'odile', 0, []); K.mener(s, 'odile', 'babord', []);
  const e = []; K.mener(s, 'odile', 'porte', e); K.traquer(s, 'odile', null, e); K.placer(s, 0, 'atelier');
  assert.ok(e.some((v) => v.type === 'plongeurPorte'));
  const v = avance(s, 20); assert.ok(v.some((q) => q.type === 'saccage')); assert.strictEqual(s.fin, null); assert.ok(s.batterie < b - 12);
});
test('dehors, une poursuite suspend la ronde et le contact fait tomber', () => {
  const s = partie({ galerie: 20 }); K.placer(s, 0, 'atelier'); s.equipe[0].lieu = 'atelier';
  const e = []; assert.ok(K.traquer(s, 'anselme', 0, e)); assert.strictEqual(e[0].type, 'repere'); K.traquer(s, 'anselme', 0, e); assert.strictEqual(e.length, 1);
  avance(s, 30); assert.strictEqual(s.equipe[0].lieu, 'atelier');
  assert.ok(!K.mener(s, 'anselme', 'tribord', [])); assert.ok(K.mener(s, 'anselme', 'hall', []));
  assert.ok(K.attraper(s, 'anselme', 0, [])); assert.strictEqual(s.fin.par, 'anselme');
});
test('caché ou dans la cabine, on n’est pas attrapé', () => {
  const s = partie({}); assert.ok(!K.attraper(s, 'lison', 0, [])); assert.ok(!K.cacher(s, 0, true));
  K.placer(s, 0, 'hall'); assert.ok(K.cacher(s, 0, true)); assert.ok(!K.attraper(s, 'lison', 0, []));
  K.placer(s, 0, 'galerie'); assert.ok(!s.joueurs[0].cache); assert.ok(K.attraper(s, 'lison', 0, []));
});
test('un accumulateur rapporté recharge la batterie, et un autre reparaît', () => {
  const s = partie({}); assert.strictEqual(s.accus.length, K.ACCU.nombre); assert.strictEqual(new Set(s.accus.map((a) => a.lieu)).size, s.accus.length);
  const a = s.accus[0]; s.batterie = 40; assert.ok(!K.prendre(s, 0, a.id));
  K.placer(s, 0, a.lieu); assert.ok(K.prendre(s, 0, a.id)); assert.ok(!K.brancher(s, 0)); K.placer(s, 0, 'cabine'); assert.ok(K.brancher(s, 0));
  assert.strictEqual(s.batterie, 40 + K.ACCU.gain); assert.ok(!K.brancher(s, 0)); avance(s, K.ACCU.retour + 1); assert.strictEqual(s.accus.length, K.ACCU.nombre);
});
test('hors de la cabine, ni projecteur ni vapeur ; les commandes des salles se tiennent', () => {
  const s = partie({ lison: 10, vive: 5 }); K.placer(s, 0, 'galerie'); K.tenir(s, 0, { projo: 'g', vapeur: true, oeuvre: 'manege' });
  assert.deepStrictEqual([s.joueurs[0].projo, s.joueurs[0].vapeur, s.joueurs[0].oeuvre], [null, false, null]); assert.ok(!K.asseoir(s, 0, true));
  s.vive.i = 3; K.tenir(s, 0, { oeuvre: 'tube' }); const e = avance(s, K.OEUVRES.tube.duree + 0.3); assert.ok(e.some((v) => v.type === 'oeuvre' && v.nom === 'tube')); assert.ok(s.vive.i <= 1);
  s.lison.lieu = 'tunnel'; K.placer(s, 0, 'grotte'); K.tenir(s, 0, { oeuvre: 'manege' }); avance(s, K.OEUVRES.manege.duree + 0.3); assert.ok(s.manege > 0); avance(s, 12); assert.strictEqual(s.lison.lieu, 'grotte');
});
test('le clapet fermé bloque Coquette du côté de l’atelier', () => {
  const s = partie({ coquette: 20 }); s.clapet = 60; s.batterie = 100; avance(s, 30); assert.strictEqual(s.coquette.noeud, 0);
});
test('on ne relève pas quelqu’un depuis une autre salle', () => {
  const s = partie({}, 3); K.ajouter(s, { id: 1, nom: 'soizic' }); K.ajouter(s, { id: 2, nom: 'titouan' }); K.placer(s, 1, 'hall'); K.placer(s, 2, 'hall'); K.attraper(s, 'lison', 1, []); assert.ok(!s.joueurs[1].debout);
  K.tenir(s, 0, { aide: 1 }); assert.strictEqual(s.joueurs[0].aide, null); K.tenir(s, 2, { aide: 1 }); avance(s, K.RELEVE + 0.5); assert.ok(s.joueurs[1].debout);
});

test('la photo de la partie se transmet telle quelle', () => {
  const s = partie({ galerie: 9, vive: 9 });
  avance(s, 20);
  const p = JSON.parse(JSON.stringify(K.photo(s)));
  assert.strictEqual(p.rnd, undefined);
  assert.deepStrictEqual(p.joueurs, s.joueurs);
  assert.strictEqual(K.maree(p), K.maree(s));
});

test('le générateur prévient, puis cale : lampe, projecteurs, moniteur et ordinateur s’éteignent', () => {
  const s = partie({ gene: 10 });
  K.asseoir(s, 0, true);
  const ev = avance(s, 130), t = ev.map((e) => e.type);
  assert.ok(t.indexOf('geneFaiblit') >= 0 && t.indexOf('geneFaiblit') < t.indexOf('geneCale'));
  assert.ok(s.gene.cale && s.lampe && !K.eclairee(s) && !s.moniteur && !s.joueurs[0].moniteur);
  assert.ok(!K.asseoir(s, 0, true));
  K.tenir(s, 0, { projo: 'g' });
  assert.ok(!s.projG);
  s.signal = { k: 0.5, panne: true, proch: 0 };
  assert.ok(!K.retablir(s));
  assert.ok(K.bascule(s, 'ecoutille') && K.bascule(s, 'pompe')); // la batterie porte encore l'essentiel
  const k = s.signal.k; avance(s, 5);
  assert.strictEqual(s.signal.k, k);
});

test('on relance le générateur dans le hall, et tout se rallume comme avant', () => {
  const s = partie({ gene: 20 });
  avance(s, 75);
  assert.ok(s.gene.cale);
  K.placer(s, 0, 'hall');
  const [, ev] = marteler(s, () => K.frapper(s, 0, 'gene'), 6, () => !s.gene.cale);
  assert.ok(ev.some((e) => e.type === 'oeuvre' && e.nom === 'gene' && e.cale));
  assert.ok(!s.gene.cale && s.gene.k > 0.9 && K.eclairee(s));
});

test('une panne de générateur use la batterie plus vite', () => {
  const s = partie({ gene: 20 });
  const avant = K.consommation(s);
  s.gene.cale = true;
  assert.ok(K.consommation(s) > avant);
});

test('l’orgue s’épuise, puis Octave se réveille et finit par entrer', () => {
  const s = partie({ octave: 10 });
  const ev = avance(s, 120), t = ev.map((e) => e.type);
  assert.ok(t.indexOf('orgueFaible') >= 0 && t.indexOf('orgueFaible') < t.indexOf('octaveEveil'));
  assert.deepStrictEqual(ev.filter((e) => e.type === 'octavePasse').map((e) => e.lieu), ['vitre', 'bonde']);
  assert.deepStrictEqual(s.fin, { gagne: false, par: 'octave' });
});

test('l’écoutille n’arrête pas Octave', () => {
  const s = partie({ octave: 10 });
  s.batterie = 100; K.bascule(s, 'ecoutille');
  avance(s, 130);
  assert.strictEqual(s.fin.par, 'octave');
});

// --- étoiles de mer ---
const etoile = (s, cam, o) => { const q = Object.assign({ id: 900 + s.etoiles.l.length, cam, x: 0, y: 0, r: 0.5, a: 0, sorte: 0, t: 5, reste: 30, coups: 0 }, o); s.etoiles.l.push(q); return q; };

test('des étoiles se collent aux caméras, puis repartent seules', () => {
  const s = partie({ etoile: 10 }), ev = avance(s, 60);
  const l = ev.filter((e) => e.type === 'etoileColle');
  assert.ok(l.length >= 2 && l.length <= 7, l.length);
  for (const e of l) assert.ok(K.ETOILES.lieux[e.cam]);
  s.niveaux.etoile = 0; s.signal.proch = 999;
  assert.ok(s.etoiles.l.length > 0);
  avance(s, K.ETOILES.reste[1] + K.ETOILES.part + 1);
  assert.strictEqual(s.etoiles.l.length, 0);
});

test('jamais plus de trois par caméra ni de six en tout', () => {
  const s = partie({ etoile: 20 }); s.niveaux.etoile = 20;
  for (let i = 0; i < 200; i++) {
    avance(s, 1); if (s.fin) break; const n = {};
    for (const q of s.etoiles.l) { n[q.cam] = (n[q.cam] || 0) + 1; assert.ok(Math.abs(q.x) < 0.7 && Math.abs(q.y) < 0.6); }
    assert.ok(s.etoiles.l.length <= K.ETOILES.maxi && Math.max(0, ...Object.values(n)) <= K.ETOILES.par);
  }
});

// martèle à un rythme donné, au plus « max » secondes ; renvoie [secondes, événements]
function marteler(s, geste, parSeconde, fini, max) {
  const ev = []; let t = 0, u = 0;
  while (!fini() && t < (max || 20)) { while (u <= 0) { geste(); u += 1 / parSeconde; } ev.push(...K.step(s, 0.02)); t += 0.02; u -= 0.02; }
  return [t, ev];
}

test('une étoile se décolle à force de coups, assis devant la bonne caméra', () => {
  const s = partie({}), q = etoile(s, 'hall'); s.signal.proch = 999;
  s.cam = 'hall';
  assert.ok(!K.decoller(s, 0, q.id)); // debout
  K.asseoir(s, 0, true); s.cam = 'galerie';
  assert.ok(!K.decoller(s, 0, q.id)); // autre caméra
  s.cam = 'hall';
  assert.ok(K.decoller(s, 0, q.id) && K.decoller(s, 0, q.id));
  const c = q.coups; avance(s, 0.4); assert.strictEqual(q.coups, c); // un court répit ne coûte rien
  avance(s, 2); assert.strictEqual(q.coups, 0); // puis elle se recolle
  const [t] = marteler(s, () => K.decoller(s, 0, q.id), 6, () => !s.etoiles.l.length);
  assert.ok(t > 0.5 && t < 1.6, t);
  assert.ok(!K.decoller(s, 0, q.id));
});

test('le générateur se relance en martelant, plus vite avec de l’élan, plus vite à deux', () => {
  const essai = (v, deux) => {
    const s = K.create({ nuit: 5, graine: 3, niveaux: { ...calme, gene: 6 }, joueurs: deux ? [{ id: 0 }, { id: 1 }] : [{ id: 0 }] }); s.gene.cale = true; s.batterie = 50;
    assert.ok(!K.frapper(s, 0, 'gene')); // pas depuis la cabine
    for (const j of s.joueurs) K.placer(s, j.id, 'hall');
    const [t, ev] = marteler(s, () => s.joueurs.forEach((j) => K.frapper(s, j.id, 'gene')), v, () => !s.gene.cale);
    assert.ok(!s.gene.cale && ev.some((e) => e.type === 'oeuvre' && e.nom === 'gene' && e.cale));
    assert.ok(!K.frapper(s, 0, 'gene')); // il tourne rond : plus rien à frapper
    return t;
  };
  const lent = essai(3.5), vif = essai(7), deux = essai(7, true);
  assert.ok(lent < 8 && vif < 3.4 && vif > 1.5 && lent > vif * 1.9 && deux < vif * 0.7, [lent, vif, deux].join(' '));
});

test('qui s’arrête de marteler perd du terrain ; tenir ne suffit pas', () => {
  const s = partie({ gene: 6 }); s.gene.cale = true; K.placer(s, 0, 'hall');
  for (let i = 0; i < 6; i++) K.frapper(s, 0, 'gene');
  const k = s.oeuvres.gene; assert.ok(k > 0.2 && k < 0.5);
  avance(s, 0.4); assert.strictEqual(s.oeuvres.gene, k);
  avance(s, 3); assert.strictEqual(s.oeuvres.gene, 0);
  K.tenir(s, 0, { oeuvre: 'gene' }); avance(s, 5);
  assert.ok(s.gene.cale && s.oeuvres.gene === 0);
});

test('l’ordinateur se relance en martelant, debout dans la cabine', () => {
  const s = partie({});
  assert.ok(!K.frapper(s, 0, 'signal')); // rien à réparer
  s.signal.proch = 0; avance(s, 6);
  assert.ok(s.signal.panne);
  K.asseoir(s, 0, true); assert.ok(!K.frapper(s, 0, 'signal')); K.asseoir(s, 0, false);
  K.placer(s, 0, 'babord'); assert.ok(!K.frapper(s, 0, 'signal')); K.placer(s, 0, 'cabine');
  assert.ok(K.frapper(s, 0, 'signal') && s.signal.panne); // un seul coup ne suffit plus
  const [t, ev] = marteler(s, () => K.frapper(s, 0, 'signal'), 6, () => !s.signal.panne);
  assert.ok(t > 0.6 && t < 2.2 && s.signal.k === 1 && s.signal.r === 0 && ev.some((e) => e.type === 'signalRetabli'), t);
  // après un saccage aussi, l'ordinateur repart
  K.placer(s, 0, 'hall'); Object.assign(s.equipe[0], { lieu: 'porte', eveil: true }); s.niveaux.galerie = 20;
  for (let i = 0; i < 60 && !s.signal.panne; i++) avance(s, 0.5);
  assert.ok(s.signal.panne && s.signal.k === 0 && !s.fin); s.niveaux.galerie = 0; K.placer(s, 0, 'cabine');
  marteler(s, () => K.frapper(s, 0, 'signal'), 6, () => !s.signal.panne);
  assert.ok(!s.signal.panne);
  assert.ok(!K.frapper(s, 0, 'autre') && !K.frapper(s, 9, 'signal'));
});

test('objectif bouché, filmer La Vive ne la retient plus', () => {
  const sorties = (bouche) => { let n = 0; for (let g = 1; g <= 40; g++) { const s = K.create({ nuit: 1, graine: g, niveaux: Object.assign({}, calme, { vive: 6 }) }); s.signal.proch = 9999; K.asseoir(s, 0, true); s.cam = 'galerie'; if (bouche) etoile(s, 'galerie', { reste: 9999 }); avance(s, 60); n += s.vive.i + (s.vive.course > 0 || s.fin ? 5 : 0); } return n; };
  assert.ok(sorties(true) > sorties(false) * 1.8);
});

test('l’orgue va vite : vidé en moins d’une minute, rempli en deux secondes', () => {
  for (let n = 1; n <= 20; n++) assert.ok(K.ORGUE.vide(n) <= 56 && K.ORGUE.vide(n) >= 24);
  const s = partie({ octave: 10 }); s.signal.proch = 999; s.orgue.k = 0.05; K.asseoir(s, 0, true); s.cam = 'bassin'; K.tenir(s, 0, { souffle: true });
  avance(s, 2);
  assert.ok(s.orgue.k > 0.97);
});

test('l’orgue se regonfle depuis la caméra du bassin, et seulement de là', () => {
  const s = partie({ octave: 10 }), j = s.joueurs[0];
  s.signal.proch = 999;
  avance(s, 40);
  const bas = s.orgue.k;
  K.tenir(s, 0, { souffle: true });
  assert.ok(!j.souffle); // il faut être assis
  K.asseoir(s, 0, true);
  K.tenir(s, 0, { souffle: true });
  assert.ok(!j.souffle); // sur la bonne caméra
  s.cam = 'bassin';
  K.tenir(s, 0, { souffle: true });
  assert.ok(j.souffle);
  avance(s, 1.2);
  assert.ok(s.orgue.k > bas + 0.3 && s.orgue.k < 1 && s.orgue.souffle);
  s.orgue.k = 0.2; s.signal = { k: 0.1, panne: true, proch: 0 }; avance(s, 0.5);
  assert.ok(s.orgue.k > 0.4 && s.orgue.souffle); // l'image se perd, la commande reste
  s.cam = 'hall'; const k = s.orgue.k; avance(s, 1);
  assert.ok(s.orgue.k < k); // sur une autre caméra, non
});

test('touche gardée une fois l’orgue plein : le compresseur s’arrête net, sans bégayer', () => {
  for (const cale of [false, true]) {
    const s = partie({ octave: 10 }), j = s.joueurs[0]; s.signal.proch = 999; s.gene.cale = cale; s.orgue.k = 0.4;
    K.asseoir(s, 0, true); s.cam = 'bassin'; K.tenir(s, 0, { souffle: true });
    let bascules = 0, avant = false; for (let i = 0; i < 300; i++) { avance(s, 1 / 60, 1 / 60); if (s.orgue.souffle !== avant) { bascules++; avant = s.orgue.souffle; } }
    assert.strictEqual(bascules, 2); assert.ok(!j.souffle);
  }
});

test('regonfler l’orgue à temps fait rentrer Octave', () => {
  const s = partie({ octave: 10 });
  s.signal.proch = 999;
  while (!(s.octave.reste > 0)) K.step(s, 0.05);
  avance(s, 8);
  K.asseoir(s, 0, true); s.cam = 'bassin'; K.tenir(s, 0, { souffle: true });
  const ev = avance(s, 3);
  assert.ok(ev.some((e) => e.type === 'octaveRendort'));
  assert.strictEqual(K.ou(s, 'octave'), 'orgue');
  assert.strictEqual(s.fin, null);
});

test('générateur calé, personne à l’orgue : cabine vide, Octave la noie', () => {
  const s = partie({ octave: 10, gene: 10 });
  s.gene.cale = true; s.cam = 'bassin';
  K.placer(s, 0, 'hall');
  const eau = s.eau, ev = avance(s, 110);
  assert.ok(ev.some((e) => e.type === 'saccage' && e.par === 'octave') && s.eau >= eau + 17);
  assert.strictEqual(s.fin, null);
});

test('générateur calé : plus de lumière, Lison repart, même lampe restée sur marche et torche allumée', () => {
  for (const torche of [false, true]) {
    const s = partie({ lison: 10 });
    s.gene.cale = true; s.lison.lieu = 'seuil'; s.lison.exige = 6; s.joueurs[0].torche = torche;
    assert.ok(s.lampe && !K.eclairee(s));
    const ev = avance(s, 8);
    assert.ok(!s.fin && ev.some((e) => e.type === 'lisonRepart'));
  }
});

test('l’interrupteur se manœuvre sans courant, et la lampe obéit au retour', () => {
  const s = partie({ gene: 6 }); s.gene.cale = true; s.signal.proch = 999;
  assert.ok(K.bascule(s, 'lampe') && !s.lampe);
  K.placer(s, 0, 'hall'); marteler(s, () => K.frapper(s, 0, 'gene'), 6, () => !s.gene.cale);
  assert.ok(!s.gene.cale && !K.eclairee(s));
});

test('générateur calé, le moniteur est noir mais l’orgue s’y remplit encore, sans batterie', () => {
  const s = partie({ octave: 10 }), j = s.joueurs[0]; s.gene.cale = true; s.orgue.k = 0; s.cam = 'hall'; const sans = K.consommation(s);
  assert.ok(avance(s, 0.2).some((e) => e.type === 'octaveEveil'));
  K.tenir(s, 0, { souffle: true }); assert.ok(!j.souffle); // debout, rien
  assert.ok(K.asseoir(s, 0, true) && s.cam === 'bassin' && !s.moniteur); // assis, mais l'écran reste noir
  K.tenir(s, 0, { souffle: true }); assert.ok(j.souffle);
  const ev = avance(s, 1.5);
  assert.ok(s.orgue.souffle && s.orgue.k > 0.4 && s.orgue.k < 0.6 && ev.some((e) => e.type === 'octaveRendort'));
  assert.strictEqual(K.consommation(s), sans);
  avance(s, 2); assert.ok(s.orgue.k > 0.9 && !j.souffle);
  // un autre relance : l'image revient devant celui qui est resté assis, et il peut continuer
  s.orgue.k = 0.3; K.tenir(s, 0, { souffle: true }); s.oeuvres.gene = 0.999; s.joueurs.push(Object.assign({}, j, { id: 1, moniteur: false, souffle: false, lieu: 'hall' })); marteler(s, () => K.frapper(s, 1, 'gene'), 6, () => !s.gene.cale);
  assert.ok(!s.gene.cale && s.moniteur && j.moniteur);
  // pas d'orgue cette nuit : rien à faire devant un écran noir
  const t = partie({ octave: 0 }); t.gene.cale = true; assert.ok(!K.asseoir(t, 0, true));
});

// Gardien simulé : il marche d'un appareil à l'autre, avec un délai de réaction
// et des oublis. Mêmes distances que dans la cabine du jeu.
const PLACES = { projecteur: [-2.85, -1.3], moniteur: [0.18, -1.05], roue: [-2.1, 0.75], tableau: [2.15, -1.35], ordinateur: [0.75, 2.6], pompe: [-2.3, 2.55], vanne: [2.95, 2.75], soufflet: [-2.3, -1.2] };
// phare : devant un scaphandrier, il éclaire la coursive au lieu de fermer l'écoutille.
function joueur(nuit, graine, reflexe, oubli, phare) {
  const s = K.create({ nuit, graine }), j = s.joueurs[0];
  const rnd = (() => { let x = graine * 7919 + 13; return () => ((x = (x * 48271) % 2147483647) / 2147483647); })();
  const vu = {}, dt = 0.05;
  const reagit = (cle, vrai) => {
    if (!vrai) { vu[cle] = null; return false; }
    if (vu[cle] == null) vu[cle] = reflexe * (0.6 + rnd() * 0.9) + (rnd() < oubli ? 9 : 0);
    vu[cle] -= dt;
    return vu[cle] <= 0;
  };
  const aller = (n) => {
    const [x, z] = PLACES[n], d = Math.hypot(x - j.x, z - j.z), v = 2.9 * (1 - 0.3 * s.eau / 100) * dt;
    if (n !== 'moniteur' && j.moniteur) K.asseoir(s, 0, false);
    if (d <= Math.max(v, 0.25)) return true;
    j.x += ((x - j.x) / d) * v; j.z += ((z - j.z) / d) * v;
    return false;
  };
  let bati = 0, pompe = false; const cadence = () => (bati -= dt) <= 0 && !!(bati = 1 / 5.5); // cinq coups et demi par seconde
  j.z = 1;
  let sortie = null; // sorti relancer le générateur : dix secondes de marche à l'aller, autant au retour
  // au passage, il ramasse l'accumulateur qui traîne
  const prend = () => { const a = s.accus.find((q) => q.lieu === j.lieu); if (a && !j.accu && j.lieu !== 'babord' && !sortie.pris) { sortie.t += sortie.but ? 0 : 1.5; sortie.pris = K.prendre(s, 0, a.id); } };
  const chemin = (t) => K.placer(s, 0, t < 4.6 ? 'babord' : t < 8 ? 'atelier' : 'hall');
  while (!s.fin) {
    if (sortie && !s.panne) {
      if (!j.debout) break;
      if (sortie.but) { sortie.t += dt; chemin(sortie.t); if (sortie.accu && j.accu) sortie.but = false; else if (sortie.t >= 10) { if (cadence()) K.frapper(s, 0, 'gene'); if (!K.utile(s, 'gene')) sortie.but = false; } prend(); }
      else { sortie.t -= dt; if (sortie.t <= 0) { K.placer(s, 0, 'cabine'); j.x = -3; j.z = -0.45; sortie = null; } else { chemin(sortie.t); prend(); } }
      K.step(s, dt); continue;
    }
    // un attentif anticipe : à deux pas de la porte, il bouge déjà
    const porte = s.equipe.some((a) => a.lieu === 'porte') || s.vive.course > 0;
    const a = reagit('a', porte), l = reagit('l', K.ou(s, 'lison') === 'seuil'), c = reagit('c', K.ou(s, 'coquette') === 'grille'), vitre = K.ou(s, 'gelee') === 'vitre', g = reagit('g', vitre), n = reagit('n', !s.gene.cale && s.signal.panne && s.signal.k < 0.6), m = reagit('m', s.gene.cale || s.gene.k * s.gene.tenue < 14), x = reagit('x', j.moniteur && s.signal.k > 0.2 && s.etoiles.l.some((q) => q.cam === s.cam && q.t > 0.4 && q.reste > 0)), o = reagit('p', s.octave.reste > 0 || s.orgue.k < (s.gene.k * s.gene.tenue < 34 ? 0.72 : 0.5) || (s.orgue.souffle && s.orgue.k < 0.97));
    const presse = s.octave.reste > 0, courant = K.courant(s);
    j.face = vitre && !g && !j.moniteur;
    if (x && cadence()) K.decoller(s, 0, (s.etoiles.l.find((q) => q.cam === s.cam && q.t > 0.4 && q.reste > 0) || {}).id);
    K.tenir(s, 0, s.gene.cale ? { vapeur: false, souffle: false } : { vapeur: false }); if (!s.gene.cale || s.orgue.k >= 0.95) pompe = false;
    if (s.panne) { K.step(s, dt); continue; }
    if (j.projo && !(phare && !c && !l && !s.vive.course && s.equipe.some((q) => q.lieu === 'porte'))) K.tenir(s, 0, { projo: null });
    if (phare && a && !c && !l && !presse && courant && !s.vive.course && !s.ecoutille) { if (aller('projecteur')) K.tenir(s, 0, { projo: 'g' }); }
    else if (j.accu && s.batterie < 82 && !a && !c) { if (aller('tableau')) K.brancher(s, 0); }
    else if (a && !s.ecoutille) { if (aller('roue')) K.bascule(s, 'ecoutille'); }
    else if (c) { if (aller('vanne')) K.tenir(s, 0, { vapeur: true }); }
    else if (s.gene.cale && s.octave && s.niveaux.octave > 0 && (presse || s.orgue.k < 0.6 || (pompe && s.orgue.k < 0.95))) { pompe = true; if (j.moniteur || aller('moniteur')) { K.asseoir(s, 0, true); K.tenir(s, 0, { souffle: true }); } }
    else if (presse && courant && !n) { if (j.moniteur || aller('moniteur')) { K.asseoir(s, 0, true); s.cam = 'bassin'; K.tenir(s, 0, { souffle: true }); } }
    else if (l && courant && (s.lampe || j.moniteur)) { K.asseoir(s, 0, false); if (s.lampe && aller('tableau')) K.bascule(s, 'lampe'); }
    else if (!porte && s.ecoutille && reagit('o', true)) { if (aller('roue')) { K.bascule(s, 'ecoutille'); vu.o = null; } }
    else if (s.eau > 50 && !s.pompe) { if (aller('pompe')) K.bascule(s, 'pompe'); }
    else if (s.pompe && s.eau < 8) { if (aller('pompe')) K.bascule(s, 'pompe'); }
    else if (l) { /* il attend dans le noir */ }
    else if (m && !porte && !(o && courant && s.gene.k > 0.03) && s.eau < 62) { if (s.eau > 30 && !s.pompe) { if (aller('pompe')) K.bascule(s, 'pompe'); } else if (aller('roue')) { K.asseoir(s, 0, false); sortie = { t: 0, but: true }; } }
    else if (courant && !porte && s.batterie < 38 && s.eau < 30 && s.orgue.k > 0.6 && s.accus.some((q) => q.lieu === 'atelier' || q.lieu === 'hall')) { if (aller('roue')) { K.asseoir(s, 0, false); sortie = { t: 0, but: true, accu: true }; } }
    else if (courant && !s.lampe) { if (aller('tableau')) K.bascule(s, 'lampe'); }
    else if (n) { if (aller('ordinateur') && cadence()) K.frapper(s, 0, 'signal'); }
    else if (o && courant) { if (j.moniteur || aller('moniteur')) { K.asseoir(s, 0, true); s.cam = 'bassin'; K.tenir(s, 0, { souffle: true }); } }
    else if (courant && s.t % 16 < 8) { if (!j.moniteur && aller('moniteur')) K.asseoir(s, 0, true); s.cam = 'galerie'; }
    else if (j.moniteur) K.asseoir(s, 0, false);
    K.step(s, dt);
  }
  return s;
}

if (process.argv.includes('--bilan')) {
  for (const [nom, reflexe, oubli] of [['attentif', 1.1, 0], ['moyen', 2, 0.04], ['novice', 3, 0.1]].filter((q) => !process.argv[3] || q[0] === process.argv[3])) {
    for (let nuit = 1; nuit <= 6; nuit++) {
      const morts = {};
      let g = 0, bat = 0;
      const N = 150;
      for (let i = 1; i <= N; i++) {
        const s = joueur(nuit, i, reflexe, oubli, process.argv.includes('phare'));
        if (s.fin.gagne) { g++; bat += s.batterie; } else morts[s.fin.par] = (morts[s.fin.par] || 0) + 1;
      }
      console.log(nom, 'nuit', nuit, Math.round((g / N) * 100) + ' %', 'batterie', Math.round(bat / (g || 1)), JSON.stringify(morts));
    }
  }
  process.exit(0);
}

// Un scaphandrier posé devant l'écoutille, dans une partie sans autre danger.
const visiteur = (niv = 8, porte = 8) => { const s = partie({ galerie: 0 }), a = s.equipe[0]; s.niveaux.galerie = niv; s.galerie.tic = 999; Object.assign(a, { eveil: true, lieu: 'porte', porte, entre: K.ENTREE, exige: 6 }); return [s, a]; };

test('le projecteur de bâbord fait partir le scaphandrier à la porte, ouverte ou fermée', () => {
  for (const ferme of [false, true]) {
    const [s, a] = visiteur(); s.ecoutille = ferme; K.tenir(s, 0, { projo: 'g' });
    const ev = avance(s, 1); assert.strictEqual(a.lieu, 'porte'); assert.ok(a.ebloui > 0.5);
    ev.push(...avance(s, 1)); const e = ev.find((q) => q.type === 'plongeurEbloui');
    assert.ok(e && e.nom === a.nom && e.de === 'porte' && ['atelier', 'hall', 'galerie'].includes(e.lieu)); assert.strictEqual(s.faits.eblouis, 1); assert.ok(!s.fin);
  }
  // sans lumière, au bout du même temps, il est toujours là
  const [s, a] = visiteur(); avance(s, 2.4); assert.strictEqual(a.lieu, 'porte');
});

test('ébloui à temps, il se redresse et n’entre pas ; trop tard, il entre', () => {
  { const [s, a] = visiteur(8, 0); avance(s, 1.2); assert.ok(a.penche); K.tenir(s, 0, { projo: 'g' }); avance(s, 1); assert.ok(!a.penche); avance(s, 1.5); assert.ok(!s.fin && a.lieu !== 'porte'); }
  { const [s, a] = visiteur(8, 0); avance(s, 2.75); assert.ok(a.penche); K.tenir(s, 0, { projo: 'g' }); avance(s, 1); assert.ok(s.fin && !s.fin.gagne); }
});

test('lâcher la lumière trop tôt ne suffit pas, et il s’y habitue', () => {
  const [s, a] = visiteur(); K.tenir(s, 0, { projo: 'g' }); avance(s, 1); const k = a.ebloui; K.tenir(s, 0, { projo: null }); avance(s, 1); assert.ok(a.ebloui < k && a.lieu === 'porte');
  let avant = 0; for (let i = 0; i < 7; i++) { const d = K.PHARE.duree(8, i); assert.ok(d >= avant && d <= 2.4); avant = d; }
});

test('la lumière chasse les deux scaphandriers d’un coup, aussi dans la coursive et en pleine poursuite', () => {
  const [s, a] = visiteur(), b = s.equipe[1]; Object.assign(b, { eveil: true, lieu: 'babord', traque: 0 }); K.tenir(s, 0, { projo: 'g' });
  const ev = avance(s, 2.4); assert.strictEqual(ev.filter((q) => q.type === 'plongeurEbloui').length, 2); assert.strictEqual(b.traque, null); assert.ok(a.lieu !== 'porte' && b.lieu !== 'babord');
});

test('le projecteur n’arrête pas La Vive et s’éteint avec le générateur', () => {
  { const s = partie({ vive: 10 }); s.vive.i = K.VIVE.crans; s.vive.duree = s.vive.course = 6; K.tenir(s, 0, { projo: 'g' }); avance(s, 6.5); assert.ok(s.fin && s.fin.par === 'vive'); }
  { const [s, a] = visiteur(); s.gene.cale = true; K.tenir(s, 0, { projo: 'g' }); avance(s, 2.4); assert.ok(!s.projG && a.ebloui === 0); }
});

test('l’expérience récompense le temps, les gestes, la victoire et la difficulté', () => {
  const s = K.create({ nuit: 1 }); assert.strictEqual(K.experience(s).total, 0);
  s.t = s.duree / 2; assert.strictEqual(K.experience(s).total, 300);
  s.faits.eblouis = 2; const p = K.experience(s); assert.deepStrictEqual(p.lignes[1], ['eblouis', 2, 80]); assert.strictEqual(p.total, 380);
  s.fin = { gagne: true }; s.t = s.duree; s.batterie = 50; assert.strictEqual(K.experience(s).total, 600 + 80 + 150 + 500);
  const d = K.create({ nuit: 6 }); d.t = d.duree / 2; assert.strictEqual(K.experience(d).total, 750);
  const zero = K.create({ nuit: 5, niveaux: calme }), dur = K.create({ nuit: 5, niveaux: Object.fromEntries(Object.keys(calme).map((k) => [k, 20])) });
  for (const q of [zero, dur]) { q.t = q.duree; q.fin = { gagne: true }; }
  assert.ok(K.experience(zero, true).total < 200 && K.experience(dur, true).total > 3500);
});

test('les gestes utiles sont comptés dans les faits de la veille', () => {
  const tot = {}; for (let i = 1; i <= 40; i++) { const s = joueur(1 + (i % 6), i, 1.1, 0, i % 2); for (const k in s.faits) tot[k] = (tot[k] || 0) + s.faits[k]; }
  for (const k of ['eblouis', 'repousses', 'relances', 'reparees', 'etoiles', 'accus']) assert.ok(tot[k] > 0, k);
});

test('une veille part de 10 000 points, et chaque cinquantième de pour cent utilisé en retire un', () => {
  const s = K.create({ nuit: 1 }); assert.strictEqual(K.points(s).reste, 10000); s.fin = { gagne: true };
  s.use = 0.019; assert.strictEqual(K.points(s).total, 10000); s.use = 0.02; assert.strictEqual(K.points(s).total, 9999); s.use = 0.06; assert.strictEqual(K.points(s).total, 9997);
  s.use = 1; assert.strictEqual(K.points(s).total, 9950); s.use = 46.38; assert.deepStrictEqual(K.points(s), { pas: 2319, reste: 7681, gagne: true, total: 7681 });
  s.use = 240; assert.strictEqual(K.points(s).total, 0);
  s.use = 20; s.fin = { gagne: false, par: 'mer' }; assert.strictEqual(K.points(s).total, 0); assert.strictEqual(K.points(s).reste, 9000);
  assert.strictEqual(K.compte(-5, true).total, 10000); assert.strictEqual(K.compte(1e12, true).total, 0);
});

test('les points suivent la batterie : recharger ne les rend pas, la visite est gratuite', () => {
  const s = partie({}); s.batterie = 100; s.use = 0; avance(s, 20); const u = s.use; assert.ok(u > 1 && Math.abs(u - (100 - s.batterie)) < 1e-6);
  K.placer(s, 0, 'cabine'); s.joueurs[0].accu = true; assert.ok(K.brancher(s, 0)); assert.strictEqual(s.use, u);
  const v = K.create({ nuit: 1, attente: true }); avance(v, 30); K.sonner(v); assert.strictEqual(K.points(v).reste, 10000);
  s.batterie = 0.001; const w = s.use; avance(s, 5); assert.ok(s.panne && s.use - w <= 0.0011);
});

test('dans chaque marée, qui gagne garde des points', () => {
  for (let n = 1; n <= 6; n++) for (let g = 1; g <= 12; g++) { const s = joueur(n, g, 1.1, 0, g % 2), p = K.points(s); assert.ok(s.fin.gagne ? p.total > 1500 && p.total < 9000 : p.total === 0, n + ' ' + p.total); }
});

test('batterie vide : ils rentrent tous, puis reviennent sur la cabine', () => {
  const tout = { galerie: 12, vive: 9, lison: 9, coquette: 9, gelee: 6, octave: 9 }, coupe = (g, fait, n) => { const s = partie(tout, g, n); s.t = 60; for (const a of s.equipe.slice(0, 2)) Object.assign(a, { eveil: true, lieu: 'porte', entre: 2.8 }); s.lison.lieu = 'seuil'; s.lison.colere = 5; s.coquette.noeud = 4; s.coquette.grille = 3; s.vive.i = 4; s.octave.reste = 1; s.batterie = 0.001; if (fait) fait(s); avance(s, 0.1); return s; };
  const s = coupe(3); assert.ok(s.panne && !s.fin && s.gene.cale && !s.ecoutille);
  assert.deepStrictEqual(['odile', 'firmin', 'anselme', 'lison', 'coquette', 'vive', 'octave'].map((n) => K.ou(s, n)), ['galerie', 'galerie', 'galerie', 'grotte', 'conduit5', 'tube', 'orgue']);
  // le répit : personne ne bouge, personne n'attrape
  K.placer(s, 0, 'grotte'); assert.ok(!K.traquer(s, 'lison', 0, []) && !K.attraper(s, 'lison', 0, [])); K.placer(s, 0, 'cabine');
  avance(s, K.PANNE.repit - 0.5); assert.ok(!s.fin && s.equipe.every((a) => !a.eveil) && s.lison.lieu === 'grotte');
  avance(s, 0.6); assert.strictEqual(s.equipe.filter((a) => a.eveil).length, 2);
  // rester dans la cabine : pris, mais on a eu le temps de partir ; aucun n'arrive à l'atelier avant quatorze secondes
  const durees = []; for (let g = 1; g <= 60; g++) { const q = coupe(g), t0 = q.t; let la = null; while (!q.fin) { K.step(q, 0.05); if (la === null && q.equipe.some((a) => a.lieu === 'atelier')) la = q.t - t0; } assert.ok(q.fin.par !== 'mer' && !q.fin.gagne, q.fin.par); assert.ok(la > 14, 'atelier ' + la); durees.push(q.t - t0); }
  assert.ok(Math.min(...durees) > 20 && Math.max(...durees) < 34, Math.min(...durees) + ' ' + Math.max(...durees));
  // cabine déserte : l'atelier, où est le casier le plus proche, reste libre au moins quatorze secondes
  for (let g = 1; g <= 60; g++) { const q = coupe(g), t0 = q.t; K.placer(q, 0, 'jetee'); while (!q.fin && q.t - t0 < 14) { K.step(q, 0.05); assert.ok(!q.equipe.some((a) => a.lieu === 'atelier') && q.coquette.noeud !== 0 && K.ou(q, 'vive') === 'tube', g + ' ' + (q.t - t0)); } }
  // caché dans l'atelier : seule la vitre finit par décider, ou la basse mer
  let gagne = 0; for (let g = 1; g <= 40; g++) { const q = coupe(g, (e) => { e.t = e.duree - 38; }); K.placer(q, 0, 'atelier'); assert.ok(K.cacher(q, 0, true)); while (!q.fin) K.step(q, 0.05); if (q.fin.gagne) gagne++; else assert.strictEqual(q.fin.par, 'mer'); } assert.strictEqual(gagne, 40);
  // niveaux à zéro : personne ne vient
  const v = partie({}); v.batterie = 0.001; avance(v, 25); assert.ok(v.panne && !v.fin && v.equipe.every((a) => !a.eveil) && v.lison.lieu === 'grotte' && v.coquette.noeud === 5);
});

test('la cloche attend tout le monde, et les accumulateurs attendent la cloche', () => {
  const s = K.create({ nuit: 3, attente: true, joueurs: [{ id: 0 }, { id: 1 }] }); assert.strictEqual(s.accus.length, 0);
  K.placer(s, 1, 'hall'); assert.deepStrictEqual(K.absents(s).map((j) => j.id), [1]); assert.ok(!K.sonner(s) && s.attente);
  avance(s, 60); assert.strictEqual(s.accus.length, 0);
  K.placer(s, 1, 'cabine'); assert.ok(K.sonner(s) && !s.attente); assert.strictEqual(s.accus.length, K.ACCU.nombre); assert.strictEqual(K.ACCU.gain, 15);
});

test('à plusieurs, tout se durcit, puis d’un poil à chaque gardien ; seul, rien ne change', () => {
  const [un, deux, trois, quatre] = [1, 2, 3, 4].map((n) => K.create({ nuit: 3, graine: 5, joueurs: Array.from({ length: n }, (_, id) => ({ id })) }));
  assert.strictEqual(K.niveau(un, 'lison'), K.NUITS[2].lison); assert.ok(K.niveau(deux, 'lison') > K.niveau(un, 'lison'));
  assert.ok(Math.abs(K.consommation(un) - K.CONSO.base - K.CONSO.lampe) < 1e-9 && K.consommation(deux) > K.consommation(un) * 1.15);
  assert.ok(deux.gene.tenue < un.gene.tenue); for (const s of [un, deux, trois, quatre]) avance(s, 5); assert.ok(deux.eau - 8 > (un.eau - 8) * 1.2);
  for (const [a, b] of [[deux, trois], [trois, quatre]]) { // un poil : toujours un peu plus, jamais plus de 3 %
    const plus = (x, y, quoi) => assert.ok(y > x && y < x * 1.03 + 0.5 * (quoi === 'lison'), quoi + ' ' + x + ' ' + y);
    plus(K.niveau(a, 'lison'), K.niveau(b, 'lison'), 'lison'); plus(K.consommation(a), K.consommation(b), 'conso'); plus(a.eau, b.eau, 'eau'); plus(b.gene.tenue, a.gene.tenue, 'gene');
  }
  // une équipe simulée de deux : la première marée se tient, la cinquième ne se gagne pas du premier coup
  const equipe = require('./equipe.js'), part = (nuit, reflexe, oubli) => { let g = 0; for (let i = 1; i <= 40; i++) if (equipe(nuit, i, 2, reflexe, oubli).fin.gagne) g++; return g / 40; };
  assert.ok(part(1, 2, 0.04) > 0.85); const m = part(5, 2, 0.04); assert.ok(m > 0.12 && m < 0.6, 'marée 5 : ' + m); assert.ok(part(6, 1.1, 0) > 0.2);
});

test('chaque nuit est gagnable par un joueur attentif', () => {
  for (let nuit = 1; nuit <= 6; nuit++) {
    let g = 0;
    for (let i = 1; i <= 60; i++) if (joueur(nuit, i, 1.1, 0).fin.gagne) g++;
    assert.ok(g >= (nuit === 6 ? 14 : 20), `nuit ${nuit}: ${g}/60`); // la grande marée doit rester la plus dure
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

console.log(n + ' tests réussis');
