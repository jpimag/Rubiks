// Une équipe simulée, pour régler la difficulté à plusieurs. Chacun prend la tâche la plus
// pressante que personne ne fait ; un seul sort à la fois. Mêmes distances que dans la cabine.
// node test/equipe.js [parties par ligne] [2,3,4] [marées] : la part de veilles gagnées.
'use strict';
const K = global.Kermor || (require('../src/core.js'), global.Kermor || globalThis.Kermor);
const PLACES = { projecteur: [-2.85, -1.3], moniteur: [0.18, -1.05], roue: [-2.1, 0.75], tableau: [2.15, -1.35], ordinateur: [0.75, 2.6], pompe: [-2.3, 2.55], vanne: [2.95, 2.75] };

function equipe(nuit, graine, nb, reflexe, oubli) {
  const s = K.create({ nuit, graine, joueurs: Array.from({ length: nb }, (_, id) => ({ id })) }), dt = 0.05, vu = {};
  const rnd = (() => { let x = graine * 7919 + 13; return () => ((x = (x * 48271) % 2147483647) / 2147483647); })();
  s.joueurs.forEach((j, i) => { j.x = -1 + i * 0.8; j.z = 1; });
  const P = s.joueurs.map((j) => ({ j, t: null, sortie: null, bati: 0 }));
  const vus = {}, voit = (cle, vrai) => { // le temps de s'en rendre compte
    if (!vrai) { vu[cle] = null; return false; }
    if (vus[cle] !== s.t) { vus[cle] = s.t; if (vu[cle] == null) vu[cle] = reflexe * (0.6 + rnd() * 0.9) + (rnd() < oubli ? 9 : 0); vu[cle] -= dt; }
    return vu[cle] <= 0;
  };
  const cadence = (p) => (p.bati -= dt) <= 0 && !!(p.bati = 1 / 5.5);
  const lever = (p) => { if (p.j.moniteur) K.asseoir(s, p.j.id, false); };
  const va = (p, x, z, pres) => {
    const j = p.j, d = Math.hypot(x - j.x, z - j.z), v = 2.9 * (1 - 0.3 * s.eau / 100) * dt;
    if (d <= Math.max(v, pres || 0.25)) return true;
    lever(p); j.x += ((x - j.x) / d) * v; j.z += ((z - j.z) / d) * v; return false;
  };
  const aller = (p, n) => va(p, ...PLACES[n]);
  const assoir = (p, cam) => { if (!p.j.moniteur && !(aller(p, 'moniteur') && K.asseoir(s, p.j.id, true))) return false; s.cam = cam; return true; };
  const FAIRE = {
    relever: (p) => { const v = s.joueurs.find((q) => !q.debout && q.lieu === 'cabine'); if (v && va(p, v.x, v.z, 0.6)) { lever(p); K.tenir(s, p.j.id, { aide: v.id }); } },
    fermer: (p) => { if (aller(p, 'roue') && !s.ecoutille) K.bascule(s, 'ecoutille'); },
    eblouir: (p) => { if (aller(p, 'projecteur')) K.tenir(s, p.j.id, { projo: 'g' }); },
    vapeur: (p) => { if (aller(p, 'vanne')) K.tenir(s, p.j.id, { vapeur: true }); },
    eteindre: (p) => { if (aller(p, 'tableau') && s.lampe) K.bascule(s, 'lampe'); },
    allumer: (p) => { if (aller(p, 'tableau') && !s.lampe) K.bascule(s, 'lampe'); },
    orgue: (p) => { if (assoir(p, 'bassin')) K.tenir(s, p.j.id, { souffle: true }); },
    brancher: (p) => { if (aller(p, 'tableau')) K.brancher(s, p.j.id); },
    ouvrir: (p) => { if (aller(p, 'roue') && s.ecoutille) K.bascule(s, 'ecoutille'); },
    pomper: (p) => { if (aller(p, 'pompe') && !s.pompe) K.bascule(s, 'pompe'); },
    arreter: (p) => { if (aller(p, 'pompe') && s.pompe) K.bascule(s, 'pompe'); },
    signal: (p) => { if (aller(p, 'ordinateur') && cadence(p)) K.frapper(s, p.j.id, 'signal'); },
    sortir: (p) => { if (aller(p, 'roue')) { lever(p); p.sortie = { t: 0, but: true, gene: K.utile(s, 'gene') && s.gene.k * s.gene.tenue < 20 || s.gene.cale }; } },
    veiller: (p) => { assoir(p, 'galerie'); const q = s.etoiles.l.find((e) => e.cam === s.cam && e.t > 0.4 && e.reste > 0); if (q && cadence(p)) K.decoller(s, p.j.id, q.id); },
  };
  const chemin = (p) => K.placer(s, p.j.id, p.sortie.t < 4.6 ? 'babord' : p.sortie.t < 8 ? 'atelier' : 'hall');
  const dehors = (p) => {
    const j = p.j, o = p.sortie, prend = () => { const a = s.accus.find((q) => q.lieu === j.lieu); if (a && !j.accu && j.lieu !== 'babord') K.prendre(s, j.id, a.id); };
    if (o.but) { o.t += dt; chemin(p); prend(); if (o.t >= 10) { if (o.gene && K.utile(s, 'gene')) { if (cadence(p)) K.frapper(s, j.id, 'gene'); } else o.but = false; } }
    else if ((o.t -= dt) > 0) { chemin(p); prend(); } else { K.placer(s, j.id, 'cabine'); j.x = -3; j.z = -0.45; p.sortie = null; }
  };
  while (!s.fin) {
    for (const p of P) if (!p.j.debout) { p.sortie = p.t = null; }
    for (const p of P) if (p.sortie) dehors(p);
    const la = P.filter((p) => p.j.debout && !p.sortie && p.j.lieu === 'cabine');
    if (!s.panne) {
      const c = K.courant(s), porte = s.equipe.some((a) => a.lieu === 'porte'), court = s.vive.course > 0, seuil = K.ou(s, 'lison') === 'seuil', v = [];
      const veut = (n, cle, vrai) => { if (voit(cle, vrai)) v.push(n); };
      const eveil = s.octave.reste > 0, libre = !P.some((p) => p.sortie), sombre = voit('seuil', seuil);
      veut('fermer', 'course', court && !s.ecoutille);
      veut(c ? 'eblouir' : 'fermer', 'porte', porte && !court && !s.ecoutille);
      veut('vapeur', 'grille', K.ou(s, 'coquette') === 'grille');
      if (eveil) veut('orgue', 'octave', true); else vu.octave = null;
      if (sombre && c && s.lampe) v.push('eteindre');
      veut('relever', 'terre', s.joueurs.some((q) => !q.debout && q.lieu === 'cabine'));
      if (libre && !porte && !court) veut('sortir', 'gene', s.gene.cale || s.gene.k * s.gene.tenue < 16); 
      if (!(sombre && c && !eveil)) veut('orgue', 'air', !eveil && s.niveaux.octave > 0 && (s.orgue.k < 0.5 || (s.orgue.souffle && s.orgue.k < 0.97)));
      if (la.some((p) => p.j.accu) && s.batterie < 82) v.push('brancher');
      if (s.eau > 50 && !s.pompe) v.push('pomper');
      if (s.pompe && s.eau < 8) v.push('arreter');
      veut('ouvrir', 'ouvrir', s.ecoutille && !porte && !court);
      if (!sombre && c && !s.lampe) v.push('allumer');
      if (c && s.signal.panne) veut('signal', 'noir', s.signal.k < 0.7);
      if (libre && !porte && !court && s.batterie < 62 && s.accus.some((q) => q.lieu === 'atelier' || q.lieu === 'hall') && la.length > 1) v.push('sortir');
      if (c && !sombre) v.push('veiller');
      const reste = la.slice();
      for (const n of [...new Set(v)]) {
        if (!reste.length) break;
        let q = n === 'brancher' ? reste.filter((p) => p.j.accu) : reste; if (!q.length) continue;
        const [x, z] = PLACES[{ eblouir: 'projecteur', fermer: 'roue', ouvrir: 'roue', sortir: 'roue', vapeur: 'vanne', eteindre: 'tableau', allumer: 'tableau', brancher: 'tableau', orgue: 'moniteur', veiller: 'moniteur', pomper: 'pompe', arreter: 'pompe', signal: 'ordinateur' }[n]] || [0, 0];
        const p = q.reduce((a, b) => (Math.hypot(b.j.x - x, b.j.z - z) - (b.t === n ? 1 : 0) < Math.hypot(a.j.x - x, a.j.z - z) - (a.t === n ? 1 : 0) ? b : a));
        reste.splice(reste.indexOf(p), 1); if (p.t !== n) K.tenir(s, p.j.id, { projo: null, vapeur: false, aide: null, souffle: false }); p.t = n; FAIRE[n](p);
      }
      for (const p of reste) { if (p.t) K.tenir(s, p.j.id, { projo: null, vapeur: false, aide: null, souffle: false }); p.t = null; lever(p); }
    }
    K.step(s, dt);
  }
  return s;
}
module.exports = equipe;

if (require.main === module) {
  const N = +process.argv[2] || 60, nbs = (process.argv[3] || '2,3,4').split(',').map(Number), nuits = (process.argv[4] || '1,2,3,4,5,6').split(',').map(Number);
  for (const [nom, reflexe, oubli] of [['attentive', 1.1, 0], ['moyenne', 2, 0.04]]) for (const nb of nbs) {
    const l = [];
    for (const nuit of nuits) { let g = 0, bat = 0; const m = {}; for (let i = 1; i <= N; i++) { const s = equipe(nuit, i, nb, reflexe, oubli); if (s.fin.gagne) { g++; bat += s.batterie; } else m[s.fin.par] = (m[s.fin.par] || 0) + 1; } l.push(`${nuit}: ${Math.round(g / N * 100)} % (bat. ${Math.round(bat / (g || 1))}${process.argv[5] ? ' ' + JSON.stringify(m) : ''})`); }
    console.log(`équipe ${nom}, à ${nb} | ${l.join(' | ')}`);
  }
}
