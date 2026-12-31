// node test/core.test.js            règles du jeu
// node test/core.test.js --bilan [0|1|2]    équilibre : des équipages simulés font chaque vol
const assert = require('assert');
const R = require('../src/core.js'), Plan = require('../src/plan.js');
const { Vol, VOLS, MENU, PHASE, ETAT, PIED, MI, PISTE, borner } = R;
const DT = 0.05, NEUTRE = { x: 0, y: 0, freins: 0, pilote: 1 };
let n = 0; const essai = (nom, f) => { f(); n++; console.log('  ok  ' + nom); };
const enVol = (o) => { const v = new Vol({ graine: 3, niv: 0, nj: 1, ...o }); v.joueur('moi', 'Moi', [0, 0]); v.phase = PHASE.VOL; v.tp = 30; Object.assign(v.av, { alt: 8000, v: 320, gaz: 1, train: 0, volets: 0, z: 14 * MI }); v.zones = []; v.cd.incident = 1e9; return v; };
const passer = (v, s, cmd) => { for (let i = 0; i < s / DT; i++) v.pas(DT, cmd || NEUTRE, {}); };

if (!process.argv.includes('--bilan')) {
  essai('décollage : gaz à fond puis manche tiré', () => {
    const v = new Vol({ graine: 2, niv: 0, nj: 1 }); v.joueur('moi'); passer(v, 5); assert.equal(v.av.v, 0);
    v.agir('moi', 'gaz', 2); passer(v, 14, { ...NEUTRE, y: 0.6 }); assert.equal(v.phase, PHASE.VOL); assert(v.av.alt > 60);
    assert(v.av.z < PISTE.long, 'encore au-dessus de la piste');
  });
  essai('le pilote automatique remet l’avion droit et le garde', () => {
    const v = enVol(); v.av.rol = 40; v.av.pit = -8; v.agir('moi', 'pa'); passer(v, 6); assert(Math.abs(v.av.rol) < 1.5 && Math.abs(v.av.pit) < 1.5);
    const h = v.av.alt; passer(v, 60); assert(Math.abs(v.av.alt - h) < 400);
  });
  essai('sans pilote automatique, l’avion finit par pencher', () => { const v = enVol(); let m = 0; for (let i = 0; i < 40; i++) { passer(v, 2); m = Math.max(m, Math.abs(v.av.rol)); } assert(m > 5, String(m)); });
  essai('chaque passager commande un plat ; le bon plat le rend content', () => {
    const v = enVol(); passer(v, 40); const p = v.pax.find((q) => q.v >= 0); assert(p);
    p.b = 30; v.agir('moi', 'prendre', p.v); assert.equal(v.jou.moi.main, 'plateau'); assert(v.agir('moi', 'donner', p.i)); assert(p.b > 65 && p.v === -1);
  });
  essai('le mauvais plat vexe', () => { const v = enVol(), p = v.pax[0]; p.v = 0; p.b = 50; v.agir('moi', 'prendre', 3); v.agir('moi', 'donner', 0); assert(p.b < 50 && p.v === 0); });
  essai('à zéro : coma, puis réanimation', () => {
    const v = enVol(), p = v.pax[0]; p.b = 0.01; passer(v, 1); assert.equal(p.e, ETAT.COMA); passer(v, 20); assert.equal(p.e, ETAT.COMA);
    assert(v.agir('moi', 'reanimer', 0)); assert(p.e === ETAT.OK && p.b > 30);
  });
  essai('un coma trop long est définitif', () => { const v = enVol(), p = v.pax[0]; p.b = 0; passer(v, 95); assert.equal(p.e, ETAT.MORT); assert(!v.agir('moi', 'reanimer', 0)); });
  essai('la turbulence fait baisser le moral bien plus vite, la ceinture protège', () => {
    const perte = (turb, be) => { const v = enVol({ graine: 9 }); v.zones = turb ? [{ t: 'essai', z: 0, dz: 500, x: 0, r: 1e9, a0: 0, a1: 1e9 }] : []; v.meteo = function () { this.av.turb = turb; this.portance = 0; }; for (const p of v.pax) { p.n = 1e9; p.b = 90; p.be = be; p.pw = 1e9; } v.av.ceint = be; passer(v, 60); return 90 - v.pax[0].b; };
    const calme = perte(0, 0), secoue = perte(0.8, 0), attache = perte(0.8, 1); assert(secoue > calme * 3, `${calme} ${secoue}`); assert(attache < secoue * 0.75);
  });
  essai('trop haut : l’air manque, il faut baisser puis poser les masques', () => {
    const v = enVol(); v.av.alt = 15500; for (const p of v.pax) p.n = 1e9; v.agir('moi', 'pa');
    assert(!v.agir('moi', 'masque', 0), 'les masques sont encore rangés'); passer(v, 12); assert(v.av.air < 0.3);
    assert(v.agir('moi', 'masques')); assert(v.agir('moi', 'masque', 0)); const a = v.pax[0].b, b = v.pax[2].b; passer(v, 8); assert(a - v.pax[0].b < 4); assert(b - v.pax[2].b > 12);
  });
  essai('le joueur sans masque s’évanouit, avec il tient', () => {
    const v = enVol(); v.av.alt = 16000; v.agir('moi', 'pa'); passer(v, 60); assert(v.ev.some((e) => e[1] === 'evanoui') || v.jou.moi.ev);
    const w = enVol(); w.av.alt = 16000; w.agir('moi', 'pa'); w.agir('moi', 'casier'); passer(w, 60); assert(!w.jou.moi.ev);
  });
  essai('tout l’équipage évanoui : l’avion redescend et on se réveille', () => { const v = enVol(); v.av.alt = 16000; v.agir('moi', 'pa'); passer(v, 14); v.jou.moi.o2 = 0; let endormi = 0; for (let i = 0; i < 60; i++) { passer(v, 2); endormi |= v.jou.moi.ev; if (endormi && !v.jou.moi.ev) break; } assert(endormi && !v.jou.moi.ev); assert.equal(v.phase, PHASE.VOL, JSON.stringify(v.fin)); assert(v.av.alt > 4000); });
  essai('atterrissage doux sur la piste, freinage et étoiles', () => {
    const v = enVol(); Object.assign(v.av, { z: v.relief.D + 300, alt: PISTE.haut / PIED + 6, v: 150, train: 1, volets: 1, gaz: 0, pit: -2 }); passer(v, 5); assert.equal(v.phase, PHASE.ROULE); assert.equal(v.fin.type, 'piste');
    v.agir('moi', 'freins', 1); passer(v, 20); assert.equal(v.phase, PHASE.FINI); assert(v.fin.etoiles >= 3, JSON.stringify(v.fin));
  });
  essai('piquer dans la piste : crash', () => { const v = enVol(); Object.assign(v.av, { z: v.relief.D + 300, alt: 300, v: 250, train: 1, pit: -12 }); passer(v, 8); assert.equal(v.phase, PHASE.CRASH); assert.equal(v.fin.etoiles, 0); });
  essai('piste dépassée : on refait un tour', () => { const v = enVol(); Object.assign(v.av, { z: v.relief.D + PISTE.long + 1800, alt: 2500, v: 200 }); passer(v, 4); assert(v.reste() > 25); assert.equal(v.stat.tours, 1); });
  essai('moteur en feu : extincteur, ou poignée du cockpit', () => {
    const v = enVol(); v.feu(0); assert(!v.agir('moi', 'eteindre', 0)); v.agir('moi', 'outil', 'extincteur'); while (v.av.mot[0].feu) v.agir('moi', 'eteindre', 0); v.feu(1); assert(v.agir('moi', 'coupefeu', 1)); assert.equal(v.av.mot[1].feu, 0); v.feu(1); assert(!v.agir('moi', 'coupefeu', 1)); passer(v, 60); assert.equal(v.av.mot[1].ok, 0); v.agir('moi', 'outil', 'marteau'); v.agir('moi', 'moteur', 1); assert.equal(v.av.mot[1].ok, 1);
  });
  essai('passager éjecté : on le porte jusqu’à son siège… ou jusqu’à la porte', () => {
    const v = enVol(); v.ejecter(v.pax[0]); assert(v.agir('moi', 'soulever', 0)); assert(!v.agir('moi', 'asseoir', v.pax[1].s)); assert(v.agir('moi', 'asseoir', v.pax[0].s)); assert.equal(v.pax[0].l, 0);
    v.agir('moi', 'soulever', 0); assert(!v.agir('moi', 'jeter', 0)); v.agir('moi', 'porte', 0); assert(v.agir('moi', 'jeter', 0)); assert.equal(v.pax[0].e, ETAT.PARTI);
  });
  essai('la tour appelle : on décroche, elle parle, on répond', () => {
    const v = new Vol({ graine: 5, niv: 0, nj: 1 }); v.joueur('moi'); passer(v, 4); assert(v.radio && v.radio.q === 'depart' && !v.radio.e); assert(v.agir('moi', 'radio', 0)); assert.equal(v.radio.e, 1); passer(v, 10); assert.equal(v.radio, null);
    const w = enVol(); w.appels = []; w.cd.papote = 0; w.cd.radio = 0; passer(w, 1); assert.equal(w.radio.q, 'papote'); w.agir('moi', 'radio', 0); passer(w, 8); assert.equal(w.radio.e, 2); assert(w.agir('moi', 'reponse', 2)); assert.equal(w.radio.r, 2); passer(w, 8); assert.equal(w.radio, null);
    w.cd.radio = 0; w.cd.papote = 99; w.appels = [['orage', 12500]]; passer(w, 17); assert(w.ev.some((e) => e[1] === 'annonce' && e[2] === 'orage'), 'sans réponse, le message passe quand même');
  });
  essai('bouton grillé : il ne marche plus, la clé le répare ; le téléphone de cabine marche encore', () => {
    const v = enVol(); v.hs = ['ceint', 'radio']; assert(!v.agir('moi', 'ceint')); assert.equal(v.av.ceint, 0); v.radio = { q: 'orage', a: 1, i: 0, e: 0, t: 9, r: 0 }; assert(!v.agir('moi', 'radio', 0)); assert(v.agir('moi', 'radio', 1));
    assert(!v.agir('moi', 'reparer', 'ceint')); v.agir('moi', 'outil', 'cle'); assert(v.agir('moi', 'reparer', 'ceint')); assert(v.agir('moi', 'ceint')); assert.equal(v.av.ceint, 1);
  });
  essai('soucoupe : retenir le passager le sauve, sinon il est enlevé puis rendu', () => {
    const v = enVol(); v.ovni = { t: 9, p: -1, h: 0, hp: 2, f: 0, repos: 0, vire: 0, pris: 0 }; passer(v, 4); const p = v.pax[v.ovni.p]; assert.equal(p.l, 3); for (let i = 0; i < 9 && p.l; i++) v.agir('moi', 'retenir', p.i); assert.equal(p.l, 0); assert.equal(v.ovni.hp, 1);
    v.ovni.repos = 0; passer(v, 22); const q = v.pax.find((o) => o.e === ETAT.ENLEVE); assert(q, 'enlevé'); assert(v.ev.some((e) => e[1] === 'ovniParti')); for (const o of v.pax) o.n = 1e9; passer(v, 40); assert.equal(q.e, 0); assert.equal(q.al, 1);
    const w = enVol(); w.ovni = { t: 9, p: -1, h: 0, hp: 1, f: 0, repos: 0, vire: 0, pris: 0 }; passer(w, 1); w.av.rol = 44; passer(w, 2.5, { ...NEUTRE, x: 0.05 }); assert(w.ovni.f > 0, 'un virage serré la fait lâcher');
  });
  essai('avion en face : sans rien faire ça frotte, le klaxon l’écarte', () => {
    const essaie = (k) => { const v = enVol(); v.agir('moi', 'pa'); v.autre = { x: v.av.x + 20, z: v.av.z + 9000, alt: v.av.alt, f: 0, fait: 0 }; passer(v, 14); if (k) { v.agir('moi', 'klaxon'); assert.equal(v.autre.f, 1); } passer(v, 30); return v.ev.concat().map((e) => e[1]).join(); };
    assert(/frole/.test(essaie(0))); assert(/croise/.test(essaie(1)));
  });
  essai('essence : la jauge descend, le bidon remplit, à sec les moteurs s’arrêtent', () => {
    const v = enVol(); v.agir('moi', 'pa'); passer(v, 100); assert(v.av.ess < 0.82 && v.av.ess > 0.7, String(v.av.ess)); v.av.ess = 0.2; assert(!v.agir('moi', 'plein')); v.agir('moi', 'outil', 'bidon'); assert(v.agir('moi', 'plein')); assert(v.av.ess > 0.69); v.av.ess = 0.001; passer(v, 14); assert.equal(v.av.ess, 0); assert(v.av.v < 200, String(v.av.v));
  });
  essai('réserve de repas et boutique', () => {
    const v = enVol(), n = v.stock[0]; for (let i = 0; i < n + 3; i++) { v.agir('moi', 'prendre', 0); v.jou.moi.pl = []; } assert.equal(v.stock[0], 0); assert(!v.agir('moi', 'prendre', 0)); v.agir('moi', 'prendre', 1); const q = v.stock[1]; v.agir('moi', 'poser'); assert.equal(v.stock[1], q + 1, 'un plat reposé retourne en réserve');
    v.pts = 10; assert(!v.agir('moi', 'acheter', 0)); v.pts = 60; assert(v.agir('moi', 'acheter', 0)); assert.equal(v.stock[0], 4); assert.equal(v.pts, 10);
  });
  essai('parler, ne pas toucher, moteur coupé, pierre de lave, anneaux', () => {
    const v = enVol(); assert(v.agir('moi', 'parler', 1)); assert(v.ev.some((e) => e[1] === 'parole' && e[2] === 1)); for (let i = 0; i < 5; i++) { v.cd.interdit = 0; assert(v.agir('moi', 'interdit')); } assert(!v.agir('moi', 'interdit')); assert.equal(new Set(v.ev.filter((e) => e[1] === 'interdit').map((e) => e[2])).size, 5);
    const w = enVol(); w.feu(0); w.agir('moi', 'bou', 0); passer(w, 20); assert(w.av.mot[0].ok && w.av.mot[0].feu < 0.05); w.laves = [[0, 0, 3, 60]]; assert(w.agir('moi', 'griller', 0)); assert.equal(w.jou.moi.pl.length, 1); w.agir('moi', 'outil', 'extincteur'); while (w.laves.length) assert(w.agir('moi', 'lave', 0));
    const u = enVol(), D = u.relief.D + 330; for (const d of R.ANNEAUX) { Object.assign(u.av, { z: D - d + 5, x: 0, alt: (PISTE.haut + d * Math.tan(5 * R.RAD)) / PIED, pit: 0, rol: 0, cap: 0 }); passer(u, 0.05); } assert.equal(u.ann, 6); assert.equal(u.ev.filter((e) => e[1] === 'anneau' && e[3]).length, 6);
  });
  essai('la photo redonne la même partie et reste petite', () => {
    const v = new Vol({ graine: 11, niv: 2, nj: 4 }); for (let i = 0; i < 4; i++) { v.joueur('joueur' + i, 'Capitaine ' + i, [i, i]); for (const m of [0, 1, 2, 3]) v.agir('joueur' + i, 'prendre', m); }
    v.agir('joueur0', 'gaz', 2); passer(v, 20, { ...NEUTRE, y: 0.4 }); passer(v, 25); v.agir('joueur0', 'pa'); passer(v, 80); v.ovni = { t: 9, p: 2, h: 0.5, hp: 2, f: 0, repos: 0, vire: 0, pris: 0 }; v.pax[2].l = 3; v.autre = { x: 1, z: 2, alt: 3, f: 0, fait: 0 }; v.laves = [[0.5, 1.2, 3, 40]]; v.hs = ['radio', 'masques']; v.radio = { q: 'papote', a: 0, i: 4, e: 1, t: 5, r: 0 };
    const t = JSON.stringify(v.photo()); assert(t.length < 2900, String(t.length)); const w = Vol.depuisPhoto(JSON.parse(t)); assert.equal(JSON.stringify(w.photo()), t); passer(w, 30); assert(!Vol.depuisPhoto([1, 'x'])); assert(!Vol.depuisPhoto('zut'));
  });
  essai('plan : on peut marcher du cockpit à la soute, et sortir sur l’aile', () => {
    const P = [0, 0, 0], O = [1, 1, 0]; let x = 0.1, z = -9; for (let i = 0; i < 400 && z < 8; i++) { const r = Plan.avancer(x, z, z < -5 && z > -8.5 ? 0.0 : 0, 0.06, P); x = r.x; z = r.z; } assert(z > 7.9, String(z));
    assert.equal(Plan.lieu(-2.5, Plan.PORTE_Z, P), 'mur'); assert.equal(Plan.lieu(-2.5, Plan.PORTE_Z, O), 'dedans'); assert.equal(Plan.lieu(-4, Plan.PORTE_Z, O), 'aile'); assert.equal(Plan.lieu(-4, -9, O), 'vide');
    for (const o of [...Plan.OFFICE, ...Plan.OUTILS, Plan.WC, Plan.DISJONCTEUR, Plan.RAMPE, Plan.PIANO, Plan.CANON, Plan.TELEPHONE, { x: Plan.BOUTIQUE.x, z: Plan.BOUTIQUE.z }, ...Object.values(Plan.COCKPIT)]) { let ok = false; for (let a = -2; a <= 2 && !ok; a += 0.1) for (let b = -11; b < 14; b += 0.1) if (Plan.lieu(a, b, P) === 'dedans' && Math.hypot(o.x - a, o.z - b) < 1.5) { ok = true; break; } assert(ok, 'inaccessible ' + JSON.stringify(o)); }
  });
  essai('la piste est plate et la descente dégagée', () => { for (const [niv, d] of VOLS.entries()) for (let g = 1; g < 25; g++) { const v = new Vol({ graine: g, niv, nj: 1 }), D = v.relief.D; for (let z = D - 200; z < D + 3200; z += 200) assert(Math.abs(v.relief.hauteur(0, z) - PISTE.haut) < 1); for (let z = D - 9000; z < D; z += 150) assert(v.relief.hauteur(0, z) < PISTE.haut + (D + 330 - z) * Math.tan(5 * R.RAD) * 0.75, d.nom + ' ' + g); } });
  console.log(n + ' essais réussis');
}

const vol_h = (v) => { let h = 8000; const m = v.av.z / MI; for (const q of v.zones) if (m > q.z - 20 && m < q.z + q.dz) { if (q.t === 'oiseaux') h = 10500; if (q.t === 'montagne') h = 10500; if (q.t === 'givre') h = 6500; if (q.t === 'volcan') h = q.a1 + 900; } return v.reste() < 60 ? 5000 : h; };
// --- un équipage simulé -------------------------------------------------------------------------
// Chacun ne fait qu'une chose à la fois ; se déplacer et agir prend du temps.
function voler(niv, nj, graine, talent) {
  const v = new Vol({ graine, niv, nj }), noms = ['a', 'b', 'c', 'd'].slice(0, nj), occupe = {}, de = R.hasard(graine + 99); noms.forEach((k) => { v.joueur(k); occupe[k] = 0; });
  let cmd = { ...NEUTRE }, pose = false; const lent = 1.5 / talent;
  v.agir('a', 'gaz', 2);
  for (let i = 0; i < 20 * 1500 && v.phase < PHASE.FINI; i++) {
    const a = v.av, reste = v.reste(), ap = v.approche(); cmd = { ...NEUTRE };
    // au manche
    const pilote = nj > 1 || reste < 34 || v.phase !== PHASE.VOL || (a.pa !== 1 && v.tp > 5) || Math.abs(a.alt - vol_h(v)) > 900 || Math.abs(a.x) > 3500 || Math.abs(a.cap) > 9;
    if (v.phase === PHASE.SOL) cmd.y = a.v > 128 ? 0.7 : 0;
    else if (v.phase === PHASE.ROULE) { v.agir('a', 'freins', 1); cmd.x = borner(-(a.cap + a.x * 0.05) * 0.2, -1, 1); }
    else if (pilote && !v.jou.a.ev) {
      let h = vol_h(v); if (ap.d < 12500) h = a.alt - ap.h;
      const vise = borner((h - a.alt) / 160, -9, 9), cap = borner(-a.x / (ap.d < 9000 ? 25 : 120), -25, 25) , rol = borner((cap - a.cap) * 2.2, -28, 28);
      let pit = vise; if (ap.d < 12500) pit = borner(-3 - ap.h / 60, -8, 3); if (a.alt * PIED - PISTE.haut < 14 && ap.d < 900) pit = -0.6;
      cmd.y = borner((pit - a.pit) * 0.25, -1, 1); cmd.x = borner((rol - a.rol) * 0.09, -1, 1); if (a.pa === 2) v.agir('a', 'pa');
      if (nj === 1 && reste > 34 && Math.abs(a.alt - h) < 400 && Math.abs(a.cap - cap) < 4 && Math.abs(a.cap) < 8 && Math.abs(a.rol) < 8 && !a.pa) v.agir('a', 'pa'); else if (a.pa === 1 && (Math.abs(cmd.x) > 0.3 || Math.abs(cmd.y) > 0.3)) v.agir('a', 'pa');
      if (v.tp > 4 && a.train && reste > 30) v.agir('a', 'train'); if (v.tp > 6 && a.volets && reste > 30) v.agir('a', 'volets');
      const g = reste < 26 ? 0 : reste < 45 ? 1 : (h - a.alt > 1500 && a.chauffe < 0.8) ? 2 : 1; if (a.gaz !== g && v.tp > 12) v.agir('a', 'gaz', g); if (reste < 22 && !a.train) v.agir('a', 'train'); if (reste < 20 && !a.volets) v.agir('a', 'volets');
      if (v.autre && !v.autre.f && !v.autre.fait && v.autre.z - a.z < 6000) v.agir('a', 'klaxon'); if (v.zones.some((q) => /vaches|oiseaux/.test(q.t) && !q.fait && a.z / MI > q.z - 6 && a.z / MI < q.z)) v.agir('a', 'klaxon'); if (a.pare > 0.3 && !a.esg) v.agir('a', 'essuie'); if (v.radio && !v.radio.e && nj > 1) v.agir('a', 'radio', 0); if (v.radio && v.radio.e === 2) v.agir('a', 'reponse', 1);
      if (a.ess < 0.2 && v.pts > 80 && nj === 1) v.agir('a', 'acheter', 1);
      if (a.turb > 0.15 !== !!a.ceint) v.agir('a', 'ceint'); if (a.alt > 12200 !== !!a.masques) v.agir('a', 'masques'); if (a.alt > 12200 !== !!v.jou.a.mq) v.agir('a', 'casier'); if (!v.cd.micro) v.agir('a', 'micro');
      for (const m of [0, 1]) if (a.mot[m].feu > (nj === 1 ? 0.05 : 0.5)) v.agir('a', 'coupefeu', m);
    }
    if (pilote) v.manche = (v.manche || 0) + DT;
    // en cabine
    for (const k of noms) {
      occupe[k] -= DT; if (occupe[k] > 0 || (k === 'a' && pilote) || v.jou[k].ev || v.phase !== PHASE.VOL) continue;
      const pris = (p) => { p.res = v.t; return p; }, libre = (p) => !p.res || v.t - p.res > 8, fait = (d) => { occupe[k] = d * lent * (0.8 + de() * 0.4); };
      if (v.ovni && v.ovni.p >= 0) { v.ovni.h -= DT * 0.17 / 0.3 * talent * 0.5; if (v.ovni.h <= 0) { v.lacher('pieds', k); fait(2.5); } continue; }
      const coma = v.pax.find((p) => p.e === 1 && libre(p)); if (coma) { pris(coma); v.agir(k, 'reanimer', coma.i); fait(6.5); continue; }
      if (a.masques && !v.jou[k].mq && a.air < 0.7) { v.agir(k, 'casier'); fait(4); continue; }
      const nu = a.masques && v.pax.find((p) => !p.e && !p.m && p.l === 0); if (nu) { v.agir(k, 'masque', nu.i); fait(1.9); continue; }
      const terre = v.pax.find((p) => p.l === 1 && p.e < 2); if (terre) { v.agir(k, 'soulever', terre.i); v.agir(k, 'asseoir', terre.s); fait(5); continue; }
      const f = a.mot.findIndex((m) => m.feu); if (f >= 0 && nj > 1) { v.agir(k, 'outil', 'extincteur'); a.mot[f].feu = 0; fait(12); continue; }
      if (v.trous.length) { v.agir(k, 'outil', 'marteau'); v.agir(k, 'boucher', v.trous[0]); fait(9); continue; }
      if (a.ess < 0.25 && nj > 1) { v.agir(k, 'outil', 'bidon'); v.agir(k, 'plein'); fait(13); continue; } if (v.hs.length && nj > 1) { v.agir(k, 'outil', 'cle'); v.agir(k, 'reparer', v.hs[0]); fait(6); continue; } if (v.stock.some((q) => !q) && v.pts > 90) { v.agir(k, 'acheter', 0); fait(3); continue; }
      if (!a.elec) { v.agir(k, 'elec'); fait(8); continue; } if (a.wc) { v.agir(k, 'wc'); fait(6); continue; }
      const pa = v.pax.find((p) => p.pa); if (pa) { v.agir(k, 'baffe', pa.i); fait(3); continue; }
      const faim = v.pax.filter((p) => p.v >= 0 && !p.e && p.l === 0).sort((x, y) => x.b - y.b)[0]; if (faim) { v.jou[k].pl = []; v.agir(k, 'prendre', faim.v); v.agir(k, 'donner', faim.i); fait(5.5); continue; }
      if (v.croco) { v.agir(k, 'prendre', 0); v.agir(k, 'croco'); fait(7); continue; }
      fait(0.5);
    }
    v.pas(DT, cmd, {});
  }
  return v;
}
const seul = process.argv[process.argv.indexOf('--bilan') + 1];
if (process.argv.includes('--bilan')) for (let niv = 0; niv < 3; niv++) if (seul === undefined || +seul === niv) for (let nj = 1; nj <= 4; nj++) for (const talent of [0.7, 1.15]) {
  const N = 10, t = { et: 0, fin: {}, ici: 0, tot: 0, moy: 0, min: 0, com: 0, vs: 0 };
  for (let g = 1; g <= N; g++) { const v = voler(niv, nj, g * 17, talent), f = v.fin || { type: 'jamais', n: 0, total: 1, etoiles: 0, moy: 0 }; t.et += f.etoiles; t.fin[f.type] = (t.fin[f.type] || 0) + 1; t.ici += f.n; t.tot += f.total; t.moy += f.moy; t.min += v.t / 60; t.com += v.stat.reanimes; t.vs += f.vs || 0; t.ma = (t.ma || 0) + (v.manche || 0) / v.t; }
  console.log(`${VOLS[niv].nom.padEnd(16)} ${nj} joueur(s) talent ${talent}  étoiles ${(t.et / N).toFixed(1)}  à bord ${Math.round(t.ici / t.tot * 100)} %  moral ${Math.round(t.moy / N)}  comas ${(t.com / N).toFixed(1)}  ${(t.min / N).toFixed(1)} min  ${Math.round(t.vs / N)} pi/min  au manche ${Math.round(t.ma / N * 100)} %  ${JSON.stringify(t.fin)}`);
}
module.exports = { voler };
