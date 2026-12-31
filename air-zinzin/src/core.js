// Air Zinzin : règles du jeu, sans affichage ni réseau.
// L'hôte fait vivre un « Vol » ; les autres joueurs en reçoivent la photo (photo / depuisPhoto).
(function (racine) {
  'use strict';
  const Relief = racine.Relief || require('./relief.js'), Plan = racine.Plan || require('./plan.js');
  const { hasard, borner, doux, PISTE, MI } = Relief, { MENU, siege } = Plan;
  const RAD = Math.PI / 180, PIED = 0.3048, VERSION = 2;

  // --- les trois vols ------------------------------------------------------------
  // zones : [type, début en milles, longueur en milles, écart latéral en m, rayon en m, plancher en pieds, plafond en pieds]
  const VOLS = [
    { id: 'sieste', nom: 'Vol sieste', de: 'Nice', vers: 'Ajaccio', mi: 150, decor: 'mer', declin: 0.13, rythme: 62, wtf: 0.45, monts: [],
      zones: [['ballons', 21, 8, 0, 9000, 0, 30000], ['vaches', 36, 3, 0, 1500, 2500, 9500], ['avion', 47, 1, 0, 11000, 0, 30000], ['orage', 60, 11, -600, 2400, 2500, 12500], ['ovni', 79, 1, 0, 11000, 0, 30000], ['volcan', 98, 9, 0, 9000, 0, 9500]] },
    { id: 'zinzin', nom: 'Vol zinzin', de: 'Paris', vers: 'Reykjavik', mi: 225.8, decor: 'neige', declin: 0.17, rythme: 46, wtf: 0.55, monts: [{ z: 66, dz: 15, h: 1900 }],
      zones: [['ballons', 18, 7, 0, 9000, 0, 30000], ['oiseaux', 30, 3, -100, 1500, 3000, 8000], ['avion', 40, 1, 0, 11000, 0, 30000], ['montagne', 51, 30, 0, 12000, 0, 8800], ['ovni', 84, 1, 0, 11000, 0, 30000], ['givre', 98, 16, 0, 9000, 7500, 13500], ['volcan', 124, 18, 0, 9000, 0, 13500], ['pirates', 150, 1, 0, 9000, 0, 30000], ['vaches', 163, 3, 0, 1500, 2500, 12500], ['orage', 170, 14, 500, 2600, 2500, 12500], ['poche', 190, 2, 0, 9000, 0, 30000]] },
    { id: 'cata', nom: 'Vol catastrophe', de: 'Miami', vers: 'Bermudes', mi: 290, decor: 'nuit', declin: 0.205, rythme: 34, wtf: 0.75, monts: [{ z: 196, dz: 14, h: 2300 }],
      zones: [['avion', 18, 1, 0, 11000, 0, 30000], ['orage', 26, 14, 300, 3000, 2500, 12500], ['oiseaux', 46, 3, 0, 1700, 3000, 9000], ['ovni', 56, 1, 0, 11000, 0, 30000], ['volcan', 84, 22, 0, 9000, 0, 13500], ['poche', 112, 2, 0, 9000, 0, 30000], ['givre', 118, 18, 0, 9000, 7500, 14500], ['vaches', 140, 3, 0, 1700, 2500, 12500], ['ascendant', 145, 10, 0, 9000, 0, 30000], ['orage', 158, 14, -900, 3200, 2500, 12500], ['montagne', 182, 28, 0, 12000, 0, 9800], ['ovni', 176, 1, 0, 11000, 0, 30000], ['pirates', 214, 1, 0, 9000, 0, 30000], ['ballons', 224, 6, 0, 9000, 0, 30000], ['avion', 232, 1, 0, 11000, 0, 30000], ['orage', 238, 14, 400, 2800, 2500, 11500]] },
  ];

  // --- les passagers ---------------------------------------------------------------
  // [identifiant, nom, plats préférés, pouvoir]
  const WTF = [
    ['tung', 'Tung Tung Tung Sahur', ['soupe', 'soupe', 'cafe'], 'tambour'],
    ['tralalero', 'Tralalero Tralala', ['sushi', 'sushi', 'soda'], 'course'],
    ['ballerina', 'Ballerina Cappuccina', ['cafe', 'cafe', 'donut'], 'danse'],
    ['bombardiro', 'Bombardiro Crocodilo', ['burger', 'pizza'], 'eternue'],
    ['chimpanzini', 'Chimpanzini Bananini', ['banane', 'banane', 'soda'], 'peau'],
    ['patapim', 'Brr Brr Patapim', ['soupe', 'cafe', 'pizza'], 'frisson'],
    ['lirili', 'Lirilì Larilà', ['soda', 'soupe'], 'temps'],
    ['pigeon', 'Pigeon Directeur', ['donut', 'pizza', 'burger'], ''],
    ['baguette', 'Bernard Baguette', ['soupe', 'cafe'], ''],
    ['alien', 'Zorg en vacances', ['sushi', 'donut', 'banane'], ''],
    ['gnome', 'Norbert le gnome', ['burger', 'soupe'], ''],
    ['mamie', 'Mamie Turbo', ['cafe', 'donut'], 'gifle'],
  ].map(([id, nom, gouts, pouvoir]) => ({ id, nom, gouts, pouvoir }));
  const NOMS = ['Gérard', 'Josiane', 'Kévin', 'Monique', 'Didier', 'Sandrine', 'Jean-Eudes', 'Fatou', 'Marcel', 'Lucette', 'Enzo', 'Ginette', 'Momo', 'Chantal', 'Boris', 'Yvette', 'Thibault', 'Raymonde'];
  const PHASE = { SOL: 0, VOL: 1, ROULE: 2, FINI: 3, CRASH: 4 };
  const ETAT = { OK: 0, COMA: 1, MORT: 2, PARTI: 3, ENLEVE: 4 };
  const GAZ = [195, 320, 450];
  const COMA = 45, MAX_JOUEURS = 4, PLATEAU = 4;
  const OUTILS = ['extincteur', 'defib', 'piolet', 'marteau', 'cle', 'bidon'];
  const SOIF = 0.0022; // part du réservoir bue chaque seconde, gaz moyens
  const FRAGILES = ['radio', 'masques', 'ceint', 'lum', 'phares', 'essuie', 'klaxon']; // boutons qui grillent
  const BOUTIQUE = [{ id: 'repas', prix: 50 }, { id: 'essence', prix: 70 }, { id: 'mousse', prix: 60 }, { id: 'doudou', prix: 80 }];
  const ANNEAUX = [9600, 8200, 6800, 5400, 4000, 2600]; // distance au point visé, en mètres

  class Vol {
    constructor(o) {
      const s = this; o = o || {};
      s.graine = o.graine || 1; s.niv = borner(o.niv | 0, 0, VOLS.length - 1); s.def = VOLS[s.niv];
      s.nj = borner(o.nj || 1, 1, MAX_JOUEURS); s.de = hasard(s.graine * 7 + 13);
      s.relief = Relief.creer(s.graine, s.def.mi, s.def.monts);
      s.t = 0; s.phase = PHASE.SOL; s.pts = 0; s.nev = 0; s.ev = []; s.fin = null; s.tp = 0; // tp : temps passé dans la phase
      s.av = { x: 0, z: 60, alt: PISTE.haut / PIED, v: 0, pit: 0, rol: 0, cap: 0, vs: 0, gaz: 0, pa: 0, train: 1, volets: 1, freins: 0, turb: 0, air: 1, masques: 0, ceint: 0, elec: 1, pare: 0, chauffe: 0, wc: 0, lum: 1, pha: 0, esg: 0, ess: 1, portes: [0, 0, 0], mot: [{ feu: 0, ok: 1, gel: 0, bou: 1 }, { feu: 0, ok: 1, gel: 0, bou: 1 }] };
      s.zones = s.def.zones.map(([t, z, dz, x, r, a0, a1]) => ({ t, z, dz, x: x * (s.de() < 0.5 ? -1 : 1), r, a0, a1, fait: 0 }));
      s.pax = []; s.trous = []; s.pir = null; s.croco = null; s.peaux = []; s.gel = 0; s.jou = {}; s.cd = { micro: 0, bonus: 0, atc: 0, eclair: 4, incident: 40, radio: 3, papote: 62, bavard: 9, klaxon: 0, interdit: 0, bravo: 0 };
      s.stock = MENU.map(() => 4 + s.nj); s.radio = null; s.appels = [['depart', 0]]; s.papo = Math.floor(s.de() * 97); s.nb = Math.floor(s.de() * 997); s.ovni = null; s.autre = null; s.laves = []; s.hs = []; s.disco = 0; s.ann = 0; s.stat = { servis: 0, reanimes: 0, baffes: 0, bonus: 0, tours: 0 };
      if (!o.vide) s.embarquer();
    }
    embarquer() {
      const s = this, n = 4 + s.nj * 2, sac = WTF.slice(1), noms = NOMS.slice();
      const places = Array.from({ length: Plan.RANGS * 2 }, (_, i) => i).slice(0, Math.max(n, 6)); // les premiers rangs d'abord
      for (let i = 0; i < n; i++) {
        const wtf = i === 1 || (i > 1 && s.de() < s.def.wtf && sac.length);
        const id = i === 1 ? 'tung' : wtf ? sac.splice(Math.floor(s.de() * sac.length), 1)[0].id : 'normal';
        const nom = id === 'normal' ? noms.splice(Math.floor(s.de() * noms.length), 1)[0] : '';
        s.pax.push({ i, id, nom, g: Math.floor(s.de() * 9999), b: 78 + s.de() * 20, e: ETAT.OK, c: 0, v: -1, a: 0, n: (14 + i * 9 + s.de() * 14) * (s.nj === 1 ? 1.9 : 1), be: 0, m: 0, pa: 0, l: 0, x: 0, z: 0, s: places[i], par: '', act: 0, al: 0, ta: 0, pw: 25 + s.de() * 40 });
      }
    }
    nomPax(i) { const p = this.pax[i]; return p ? p.nom || (WTF.find((w) => w.id === p.id) || {}).nom : '?'; }
    evt(...a) { this.ev.push([++this.nev, ...a]); if (this.ev.length > 14) this.ev.shift(); }
    reste() { return Math.max(0, this.def.mi - this.av.z / MI); }
    joueur(k, nom, skin) { const j = this.jou[k] || (this.jou[k] = { main: '', pl: [], po: -1, o2: 1, ev: 0, mq: 0, st: 0, t: 0, n: '', sk: 0 }); if (nom !== undefined) j.n = nom; if (skin !== undefined) j.sk = skin; return j; }
    partir(k) { const j = this.jou[k]; if (!j) return; if (j.po >= 0) this.poserPax(this.pax[j.po], 0, 0); delete this.jou[k]; }

    // --- le temps qui passe ----------------------------------------------------------
    // cmd : { x, y, freins, pilote } manche ; pos : positions des joueurs { cle: [x, z] }
    pas(dt, cmd, pos) {
      const s = this; s.t += dt; s.tp += dt;
      if (s.phase >= PHASE.FINI) return;
      for (const c in s.cd) s.cd[c] = Math.max(0, s.cd[c] - dt);
      s.gel = Math.max(0, s.gel - dt);
      s.voler(dt, cmd || { x: 0, y: 0, freins: 0, pilote: 0 });
      s.meteo(dt); s.pannes(dt, pos || {}); s.tour(dt);
      s.cabine(dt, pos || {}); s.equipage(dt, pos || {});
      if (s.phase === PHASE.VOL && !s.pax.some((p) => p.e < 2 || p.e === ETAT.ENLEVE)) s.finir('vide');
    }
    secousse(f, cause) {
      const s = this; s.evt('secousse', Math.round(f * 100) / 100, cause || '');
      if (f > 0.55 && s.av.pa && s.de() < f * 0.55) { s.av.pa = 0; s.evt('paCoupe'); }
      for (const p of s.pax) {
        if (p.e > 1 || p.l > 1) continue;
        if (p.e === 0) p.b -= f * (p.be ? 3 : 8) * (s.nj === 1 ? 0.7 : 1);
        if (p.l === 0 && !p.be && s.de() < f * (s.nj === 1 ? 0.2 : 0.32)) s.ejecter(p);
        else if (p.e === 0 && !p.pa && s.de() < f * 0.2) { p.pa = 1; s.evt('panique', p.i); }
      }
    }
    ejecter(p) { const q = siege(p.s); p.l = 1; p.be = 0; p.m = 0; p.x = q.x * 0.35 + (this.de() - 0.5) * 0.8; p.z = borner(q.z + (this.de() - 0.5) * 2, -3, 6.8); this.evt('ejecte', p.i); }

    voler(dt, cmd) {
      const s = this, a = s.av, auSol = s.phase === PHASE.SOL || s.phase === PHASE.ROULE;
      let pousse = 0, lacet = 0;
      a.mot.forEach((m, i) => { const p = m.ok && m.bou && a.ess > 0 ? 1 - m.gel * 0.35 - m.feu * 0.3 : 0; pousse += p / 2; lacet += (i ? -1 : 1) * p; });
      const cible = GAZ[a.gaz] * (0.42 + 0.58 * pousse) - a.train * 12 - a.volets * 18;
      const v0 = a.v;
      if (auSol) {
        const acc = s.phase === PHASE.SOL ? [0, 8, 13][a.gaz] * pousse : 0;
        const surHerbe = Math.abs(a.x) > PISTE.demi || a.z < -200 || (a.z > PISTE.long + 100 && a.z < s.relief.D - 60) || a.z > s.relief.D + PISTE.long;
        let frein = s.phase === PHASE.ROULE ? 3 : a.gaz ? 0 : 1.5; if (a.freins || cmd.freins) frein += 12; if (surHerbe) frein += 9; if (!a.train) frein += 14;
        a.v = Math.max(0, a.v + (acc - (a.v > 0 ? frein : 0)) * dt);
        a.cap = borner(a.cap + cmd.x * dt * borner(a.v / 6, 0, 9), -60, 60);
        a.rol += (-a.rol + (s.fin && !s.fin.train ? 5 : 0)) * Math.min(1, dt * 5); a.vs = 0;
        a.pit += ((s.phase === PHASE.SOL && a.v > 90 ? Math.max(0, cmd.y) * 9 : 0) - a.pit) * Math.min(1, dt * 3);
        a.alt = Math.max(0.5, s.relief.hauteur(a.x, a.z)) / PIED;
        if (s.phase === PHASE.SOL && (a.v > 172 || (a.v > 128 && cmd.y > 0.2))) { s.phase = PHASE.VOL; s.tp = 0; a.pit = 5; s.evt('decolle'); }
        if (surHerbe && a.v > 40 && s.de() < dt * 1.6) s.secousse(0.4, 'herbe');
        if (s.phase === PHASE.ROULE && a.v < 2) { a.v = 0; s.finir(s.fin ? s.fin.type : 'piste'); }
      } else {
        const evan = Object.values(s.jou), dodo = evan.length && evan.every((j) => j.ev);
        if (a.pa === 1 && !dodo) {
          a.rol -= borner(a.rol, -16 * dt, 16 * dt); a.pit -= borner(a.pit, -7 * dt, 7 * dt);
          if (Math.abs(cmd.x) > 0.6 || Math.abs(cmd.y) > 0.6) { a.pa = 0; s.evt('paCoupe'); }
        } else if (a.pa === 2) { a.rol += 24 * dt; a.pit += (Math.sin(s.t) * 9 - a.pit) * dt * 0.5; } // il a bu un café de trop
        else {
          const libre = !cmd.x && !cmd.y ? 1 : 0.4;
          a.rol += (cmd.x * 40 + libre * (Math.sin(s.t * 0.31 + s.graine) * 1.6 + a.rol * 0.012)) * dt;
          a.pit += (cmd.y * 15 + libre * Math.sin(s.t * 0.23 + 2) * 0.55) * dt;
          if (dodo) { a.pit += ((a.alt > 9500 ? -9 : 0) - a.pit) * dt * 0.5; a.rol -= a.rol * dt * 0.5; }
        }
        a.rol += (Math.sin(s.t * 2.3) * 13 + Math.sin(s.t * 3.7 + 1) * 11) * a.turb * dt * (a.pa === 1 ? 0.45 : 1);
        a.pit += (Math.sin(s.t * 1.9 + 4) * 5 + Math.sin(s.t * 3.1) * 4) * a.turb * dt * (a.pa === 1 ? 0.45 : 1);
        a.rol += lacet * -6 * dt + (a.mot[1].gel - a.mot[0].gel) * 7 * dt;
        if (a.rol > 180) a.rol -= 360; if (a.rol < -180) a.rol += 360;
        a.pit = borner(a.pit, -50, 50);
        a.v += ((cible - a.v) * (cible > a.v ? 0.11 : 0.16) - Math.sin(a.pit * RAD) * 46) * dt;
        a.v = borner(a.v, 60, 620);
        if (a.v < 112) { a.pit -= 16 * dt; if (!s.cd.atc) { s.evt('decroche'); s.cd.atc = 3; } }
        const v = a.v * 0.44704, pente = Math.cos(a.rol * RAD);
        a.cap += (9.81 * Math.tan(borner(a.rol, -68, 68) * RAD) * Math.sign(pente || 1) / Math.max(v, 40)) / RAD * 1.7 * dt;
        if (a.cap > 180) a.cap -= 360; if (a.cap < -180) a.cap += 360;
        const pres = borner((a.alt * PIED - Math.max(0, s.relief.hauteur(a.x, a.z))) / 14, 0, 1); // près du sol, l'air amortit
        a.vs = v / PIED * Math.sin(a.pit * RAD) * 1.65 * (0.72 + 0.28 * pres) * (0.55 + 0.45 * Math.max(-0.4, pente)) - (1 - Math.max(0, pente)) * 28 + (s.portance || 0);
        a.alt = Math.min(a.alt + a.vs * dt, 24000);
        a.x += Math.sin(a.cap * RAD) * v * dt; a.z += Math.cos(a.cap * RAD) * v * dt;
        a.x = borner(a.x, -11000, 11000); a.z = Math.max(a.z, -4000);
        if (Math.abs(a.rol) > 105 && s.de() < dt * 2.4) { const l = s.pax.filter((p) => p.l === 0 && !p.be && p.e < 2); if (l.length) s.ejecter(l[Math.floor(s.de() * l.length)]); }
        const sol = Math.max(0, s.relief.hauteur(a.x, a.z));
        if (a.alt * PIED <= sol + 0.2) s.toucher(sol);
        else {
          const av = a.vs * PIED * 8, devant = Math.max(0, s.relief.hauteur(a.x + Math.sin(a.cap * RAD) * v * 8, a.z + Math.cos(a.cap * RAD) * v * 8));
          if (s.reste() > 12 && a.alt * PIED + av < devant + 90 && !s.cd.atc && s.tp > 14) { s.evt('terrain'); s.cd.atc = 3.2; }
          if (a.z > s.relief.D + PISTE.long + 1900) { a.z = s.relief.D - 34 * MI; a.x = borner(a.x, -500, 500); a.cap = 0; a.rol = 0; a.pit = 0; a.alt = 3600; s.ann = 0; s.stat.tours++; for (const p of s.pax) if (!p.e) p.b -= 10; s.evt('tour'); }
        }
      }
      if (!auSol) { // réservoir et anneaux d'approche
        const e = a.ess; a.ess = Math.max(0, a.ess - dt * SOIF * [0.6, 1, 1.45][a.gaz] * (a.mot[0].bou + a.mot[1].bou) / 2);
        if (e >= 0.25 && a.ess < 0.25) s.evt('jauge'); if (e > 0 && !a.ess) s.evt('panneSeche');
        const ap = s.approche(); if (ap.d > 0) while (s.ann < ANNEAUX.length && ap.d < ANNEAUX[s.ann]) { const ok = Math.abs(ap.x) < 95 && Math.abs(ap.h) * PIED < 95 ? 1 : 0; if (ok) s.pts += 8; s.evt('anneau', s.ann, ok); s.ann++; }
      }
      // moteurs
      a.chauffe = borner(a.chauffe + (a.gaz === 2 && !auSol ? 1 / 85 : -1 / 35) * dt, 0, 1);
      if (a.chauffe >= 1) { a.chauffe = 0.45; s.feu(s.de() < 0.5 ? 0 : 1); }
      if (a.gaz === 0 && s.phase === PHASE.VOL && cmd.pilote && s.reste() > 25 && a.alt > 2000) { s.stat.bonus += dt; s.pts += dt * 0.35; }
      a.g = (a.v - v0) / dt;
    }
    feu(i) { const m = this.av.mot[i]; if (m.ok && !m.feu) { m.feu = 0.05; this.evt('feu', i); } }
    trouer(cause) { const s = this, l = Array.from({ length: Plan.RANGS * 2 }, (_, i) => i).filter((i) => !s.trous.includes(i)); if (!l.length || s.trous.length > 3) return; const i = l[Math.floor(s.de() * l.length)]; s.trous.push(i); s.evt('trou', i, cause || ''); s.secousse(0.35, 'trou'); }

    toucher(sol) {
      const s = this, a = s.av, D = s.relief.D, chute = Math.round(-a.vs * 60), dz = a.z - D;
      const piste = Math.abs(a.x) < PISTE.demi && dz > -90 && dz < PISTE.long, plat = Math.abs(a.x) < 750 && dz > -1900 && dz < 4600, eau = sol <= 0.01;
      const penche = Math.abs(a.rol); a.alt = Math.max(sol, 0.2) / PIED;
      const depart = a.z < 6500 && Math.abs(a.x) < 750;
      if (chute > 1700 || penche > 32 || a.pit < -14 || (!plat && !eau && !depart)) { s.phase = PHASE.CRASH; s.tp = 0; s.fin = { type: 'crash', vs: chute, x: Math.round(a.x), train: a.train, note: 0 }; for (const p of s.pax) if (p.e < 2) p.b = Math.min(p.b, 5); s.evt('crash', chute); s.bilan(); return; }
      if (depart && !plat) { s.phase = PHASE.SOL; s.tp = 0; a.vs = 0; a.pit = 0; s.secousse(0.3, 'rebond'); return; }
      const note = eau ? 1 : !a.train ? 1 : chute < 260 ? 5 : chute < 520 ? 4 : chute < 850 ? 3 : 2;
      s.fin = { type: eau ? 'eau' : piste ? 'piste' : 'herbe', vs: chute, x: Math.round(a.x), train: a.train, note: piste || eau ? note : Math.min(note, 2) };
      s.evt('touche', chute, s.fin.note, s.fin.type, a.train);
      if (note <= 3 || !piste) s.secousse(note === 3 ? 0.35 : note === 2 ? 0.75 : 0.9, 'atterro');
      if (penche > 12) s.feu(a.rol > 0 ? 1 : 0); if (a.pha) s.pts += 15;
      if (eau) { a.v *= 0.5; a.train = 0; }
      s.phase = PHASE.ROULE; s.tp = 0; a.vs = 0; a.pa = 0; a.gaz = 0;
    }
    finir(type) { const s = this; s.phase = PHASE.FINI; s.tp = 0; if (!s.fin) s.fin = { type, vs: 0, x: 0, train: s.av.train, note: 0 }; s.fin.type = type; s.bilan(); s.evt('fini', type); }
    bilan() {
      const s = this, n = s.pax.length, ici = s.pax.filter((p) => p.e === 0), moy = ici.reduce((t, p) => t + p.b, 0) / (ici.length || 1);
      const survie = ici.length / n, f = s.fin, arrive = f.type === 'piste' || f.type === 'herbe' || f.type === 'eau';
      for (const p of ici) if (arrive) s.pts += 20 + p.b * 0.6;
      if (arrive) s.pts += f.note * 40 + (f.type === 'piste' ? 100 : 0);
      s.pts -= s.pax.filter((p) => p.e === 2).length * 60; s.pts = Math.max(0, Math.round(s.pts));
      f.moy = Math.round(moy); f.n = ici.length; f.total = n;
      f.etoiles = arrive ? Math.round(borner(survie * 2 + (moy / 100) * 1.6 + (f.note / 5) * 1.4 + (f.type === 'piste' ? 0 : -0.8), 0.5, 5) * 2) / 2 : 0;
      f.servis = s.stat.servis; f.reanimes = s.stat.reanimes; f.baffes = s.stat.baffes; f.bonus = Math.round(s.stat.bonus);
    }

    // --- ce qu'on traverse --------------------------------------------------------------
    dedans(q) { const a = this.av, m = a.z / MI; return m > q.z && m < q.z + q.dz && Math.abs(a.x - q.x) < q.r && a.alt > q.a0 && a.alt < q.a1; }
    meteo(dt) {
      const s = this, a = s.av; let turb = 0; s.portance = 0;
      if (s.phase !== PHASE.VOL) { a.turb += (0 - a.turb) * Math.min(1, dt); return; }
      for (const q of s.zones) {
        const m = a.z / MI;
        if (!q.annonce && m > q.z - (q.t === 'avion' ? 12 : q.t === 'ovni' ? 9 : 25) && q.t !== 'poche' && q.t !== 'ascendant') { q.annonce = 1; s.appels.push([q.t, Math.round(q.a1 / 500) * 500]); }
        if (!s.dedans(q)) continue;
        const f = Math.min(1, (m - q.z) / 1.5, (q.z + q.dz - m) / 1.5);
        if (q.t === 'orage') {
          turb = Math.max(turb, 0.35 + 0.6 * f);
          if (!s.cd.eclair) { s.cd.eclair = 6 + s.de() * 9; s.evt('eclair'); if (s.de() < 0.5) { const r = s.de(); if (r < 0.35) { a.pa = 0; s.evt('paCoupe'); } else if (r < 0.7) { if (a.elec) { a.elec = 0; s.evt('panne'); } } else s.trouer('foudre'); } }
          if (s.de() < dt * 0.09) s.secousse(0.5 + s.de() * 0.5, 'orage');
        } else if (q.t === 'volcan') { turb = Math.max(turb, 0.3 + 0.3 * f); if (s.de() < dt * 0.03) s.feu(s.de() < 0.5 ? 0 : 1); if (s.de() < dt * 0.11 && s.laves.length < (s.nj === 1 ? 1 : 2)) { const l = [Math.round((s.de() - 0.5) * 12) / 10, Math.round((-2.6 + s.de() * 8.6) * 10) / 10, 3, 70]; s.laves.push(l); s.evt('lave', l[0], l[1]); s.secousse(0.25, 'lave'); } }
        else if (q.t === 'givre') { turb = Math.max(turb, 0.15); for (const o of a.mot) if (o.gel < 1) { const g = o.gel; o.gel = Math.min(1, o.gel + dt * (0.022 + 0.008 * s.de())); if (g < 0.3 && o.gel >= 0.3) s.evt('gel', a.mot.indexOf(o)); } }
        else if (q.t === 'ascendant') { s.portance = 62 * f; if (!q.fait) { q.fait = 1; s.evt('ascendant'); } turb = Math.max(turb, 0.15); }
        else if (q.t === 'ballons') { if (!q.fait) { q.fait = 1; s.evt('ballons'); } for (const p of s.pax) if (!p.e) p.b = Math.min(100, p.b + 0.8 * dt); }
        else if (q.t === 'vaches' && !q.fait) { q.fait = 1; a.pare = 0.8; s.evt('vaches'); s.secousse(0.42, 'vache'); }
        else if (q.t === 'ovni' && !q.fait) { q.fait = 1; if (!s.ovni) { s.ovni = { t: 0, p: -1, h: 0, hp: s.nj === 1 ? 2 : 3, f: 0, repos: 1, vire: 0, pris: 0 }; s.evt('ovni'); } }
        else if (q.t === 'avion' && !q.fait) { q.fait = 1; s.autre = { x: a.x + (s.de() - 0.5) * 120, z: a.z + 9000, alt: a.alt + (s.de() - 0.5) * 160, f: 0, fait: 0 }; s.evt('avion'); }
        else if (q.t === 'oiseaux' && !q.fait) { q.fait = 1; a.pare = 1; s.evt('oiseaux'); s.secousse(0.3, 'oiseaux'); if (s.de() < 0.7) s.feu(s.de() < 0.5 ? 0 : 1); }
        else if (q.t === 'poche' && !q.fait) { q.fait = 1; a.alt = Math.max(a.alt - 260, 300); s.evt('poche'); s.secousse(1, 'poche'); }
        else if (q.t === 'pirates' && !q.fait) { q.fait = 1; s.pir = { hp: 6, t: 0, tir: 11, fuite: 0 }; s.evt('pirates'); }
      }
      if (a.v > 505) turb = Math.max(turb, (a.v - 505) / 90);
      if (a.gaz === 0) turb *= 0.62; // au ralenti, ça secoue moins
      a.turb += (turb - a.turb) * Math.min(1, dt * 0.9);
      if (s.pir) s.piraterie(dt); if (s.ovni) s.soucoupe(dt); if (s.autre) s.croiser(dt);
      for (const m of a.mot) if (m.gel && !(a.alt > 7500)) m.gel = Math.max(0, m.gel - dt * 0.012);
    }
    // --- la soucoupe : elle aspire un passager, sauf si on le retient par les pieds ou si l'avion vire fort --------
    soucoupe(dt) {
      const s = this, o = s.ovni, a = s.av; o.t += dt; if (o.f) { o.f += dt; if (o.f > 7) s.ovni = null; return; } if (o.t < 8) return;
      if (o.p < 0) {
        o.repos -= dt; if (o.repos > 0) return; const l = s.pax.filter((p) => !p.e && !p.l && p.id !== 'alien'); if (!l.length || o.t > 95 || s.reste() < 26) { o.f = 0.01; s.evt('ovniParti', 0); return; }
        const p = l[Math.floor(s.de() * l.length)], q = siege(p.s); o.p = p.i; o.h = 0; o.vire = 0; p.l = 3; p.be = 0; p.act = 0; p.x = q.x; p.z = q.z; s.evt('rayon', p.i); return;
      }
      const p = s.pax[o.p]; if (p.l !== 3 || p.e > 1) { o.p = -1; o.repos = 3; return; }
      o.h += dt / (s.nj === 1 ? 19 : 13); o.vire = Math.abs(a.rol) > 36 ? o.vire + dt : 0; if (o.vire > 1.5) { s.lacher('virage'); return; }
      if (o.h >= 1) { p.e = ETAT.ENLEVE; p.l = 0; p.v = -1; p.pa = 0; p.m = 0; p.c = 24 + s.de() * 12; o.p = -1; o.repos = 5; o.pris++; s.evt('enleve', p.i); if (o.pris > s.niv) { o.f = 0.01; s.evt('ovniParti', 0); } }
    }
    lacher(cause, k) { const s = this, o = s.ovni, p = s.pax[o.p]; p.l = 0; p.b = Math.min(100, p.b + 10); o.p = -1; o.repos = 4; o.hp--; s.pts += 15; s.evt('sauve', p.i, cause, k || ''); if (o.hp <= 0) { o.f = 0.01; s.pts += 25; s.evt('ovniParti', 1); } }
    // --- un autre avion arrive en face --------------------------------------------------------------------------------
    croiser(dt) {
      const s = this, o = s.autre, a = s.av; o.z -= 112 * dt; if (o.f) o.x += (o.x >= a.x ? 1 : -1) * 55 * dt;
      if (!o.fait && o.z < a.z + 30) { o.fait = 1; const dx = Math.abs(o.x - a.x), dh = Math.abs(o.alt - a.alt) * PIED; if (dx < 130 && dh < 42) { s.evt('frole', Math.sign(o.x - a.x) || 1); s.secousse(s.niv ? 0.85 : 0.5, 'frole'); if (s.niv) s.trouer('avion'); } else { s.pts += 20; s.evt('croise', dx < 700 ? 1 : 0); } }
      if (o.z < a.z - 5000) s.autre = null;
    }
    // --- la tour de contrôle appelle ----------------------------------------------------------------------------------
    // radio.e : 0 ça sonne, 1 elle parle, 2 elle attend une réponse, 3 elle réagit
    tour(dt) {
      const s = this, r = s.radio;
      if (!s.arrivee && s.phase === PHASE.VOL && s.reste() < 36) { s.arrivee = 1; s.evt('arrivee'); s.appels.push(['piste', 0]); }
      if (r) {
        r.t -= dt; if (r.q === 'papote' && r.e && s.appels.length && s.appels[0][0] !== 'piste') { s.radio = null; s.cd.radio = 0; s.evt('interrompt'); return; }
        if (r.t > 0) return;
        if (!r.e) { s.evt(r.q === 'papote' ? 'rate' : 'annonce', r.q, r.a); s.radio = null; s.cd.radio = 4; }
        else if (r.e === 1 && r.q === 'papote') { r.e = 2; r.t = 15; }
        else { if (r.e === 2) s.evt('silence'); s.radio = null; s.cd.radio = 6; }
        return;
      }
      if (s.cd.radio || !s.av.elec) return;
      if (s.appels.length) { const [q, a] = s.appels.shift(); s.radio = { q, a, i: 0, e: 0, t: 15, r: 0 }; s.evt('sonne', q); }
      else if (s.phase === PHASE.VOL && !s.cd.papote && s.reste() > 34 && !s.ovni) { s.cd.papote = (52 + s.de() * 34) * (s.nj === 1 ? 1.35 : 1); s.radio = { q: 'papote', a: 0, i: s.papo++, e: 0, t: 18, r: 0 }; s.evt('sonne', 'papote'); }
    }
    // Un passager dit une bêtise : 0… phrases de tout le monde, 1000… les siennes, 2000… celles d'un revenant de soucoupe.
    parole(p, k) { const s = this; p.np = (p.np || 0) + 1; const i = p.al && p.np % 2 ? 2000 + s.nb++ : p.id !== 'normal' && p.np % 2 ? 1000 + p.g % 7 + (p.np >> 1) : s.nb++ % 1000; s.evt('parole', p.i, i, k || ''); }
    piraterie(dt) {
      const s = this, p = s.pir; p.t += dt; p.tir -= dt;
      if (p.fuite) { p.fuite += dt; if (p.fuite > 7) s.pir = null; return; }
      if (s.av.v > 425 && p.t > 12) p.loin = (p.loin || 0) + dt;
      if (p.t > 80 || p.loin > 14) { p.fuite = 0.01; s.evt('piratesPartis', 0); return; }
      if (p.tir <= 0) { p.tir = 8 + s.de() * 5 - s.niv; const r = s.de(); s.evt('canonnade'); if (r < 0.45) s.trouer('pirates'); else if (r < 0.62) s.feu(s.de() < 0.5 ? 0 : 1); }
    }
    pannes(dt, pos) {
      const s = this, a = s.av;
      a.mot.forEach((m, i) => { if (m.feu && m.ok) { m.feu = Math.min(1, m.feu + (m.bou ? dt / 48 : -dt / 70)); if (m.feu <= 0) { m.feu = 0; s.evt('eteint', i, ''); } if (m.feu >= 1) { m.feu = 0; m.ok = 0; s.evt('moteurHS', i); s.secousse(0.6, 'moteur'); } } });
      for (const l of s.laves) l[3] -= dt; s.laves = s.laves.filter((l) => l[3] > 0 && l[2] > 0); s.disco = Math.max(0, s.disco - dt);
      if (a.esg && a.pare) a.pare = Math.max(0, a.pare - dt / 2.5);
      if (s.phase !== PHASE.VOL || s.tp < 25) return;
      if (!s.cd.incident) {
        s.cd.incident = s.def.rythme * (0.75 + s.de() * 0.5) * [2.1, 1.3, 1, 0.85][s.nj - 1];
        if (s.reste() > 24) {
          const l = ['panique', 'panique', 'wc', 'croco', 'panne', 'pafou', 'bouton', 'bouton'].filter((t) => !(t === 'bouton' && s.hs.length > 1) && !(t === 'wc' && a.wc) && !(t === 'croco' && s.croco) && !(t === 'panne' && !a.elec) && !(t === 'pafou' && (a.pa !== 1 || s.niv === 0)));
          const t = l[Math.floor(s.de() * l.length)];
          if (t === 'wc') { a.wc = 1; s.evt('wc'); } else if (t === 'panne') { a.elec = 0; s.evt('panne'); } else if (t === 'pafou') { a.pa = 2; s.evt('pafou'); }
          else if (t === 'bouton') { const b = FRAGILES.filter((x) => !s.hs.includes(x)), x = b[Math.floor(s.de() * b.length)]; s.hs.push(x); s.evt('grille', x); }
          else if (t === 'croco') { s.croco = { x: 0, z: 10.6, c: -1 }; s.evt('croco'); }
          else { const q = s.pax.filter((p) => !p.e && !p.pa && !p.l); if (q.length) { const p = q[Math.floor(s.de() * q.length)]; p.pa = 1; s.evt('panique', p.i); } }
        }
      }
      if (s.croco) {
        const c = s.croco; let m = null, d = 1e9;
        for (const p of s.pax) if (!p.e && p.l === 0) { const q = siege(p.s), e = Math.abs(q.z - c.z) + (p.i === c.c ? -2.5 : 0); if (e < d) { d = e; m = p; } }
        if (m) { const q = siege(m.s), bx = q.x * 0.45; c.c = m.i; c.z += borner(q.z - c.z, -0.95 * dt, 0.95 * dt); c.x += borner((c.z > 7 ? 0 : bx) - c.x, -0.7 * dt, 0.7 * dt); if (Math.abs(q.z - c.z) < 1.2) m.b -= 2.4 * dt; }
        c.mord = Math.max(0, (c.mord || 0) - dt);
        for (const k in pos) if (!c.mord && s.jou[k] && !s.jou[k].st && Math.hypot(pos[k][0] - c.x, pos[k][1] - c.z) < 0.8) { c.mord = 5; s.evt('mord', k); }
      }
    }

    // --- la cabine -----------------------------------------------------------------------
    cabine(dt, pos) {
      const s = this, a = s.av, enVol = s.phase === PHASE.VOL;
      const ouvert = enVol && (a.portes[0] || a.portes[1] || a.portes[2]) ? 1 : 0;
      const cible = enVol ? borner(1 - Math.max(0, a.alt - 12000) / 3500 - ((s.trous.length || ouvert) && a.alt > 8000 ? 0.32 : 0), 0, 1) : 1;
      a.air += borner(cible - a.air, -0.1 * dt, 0.16 * dt);
      const besoin = a.air < 0.6 ? (0.6 - a.air) / 0.6 : 0;
      if (besoin > 0 && !s.alerteAir) { s.alerteAir = 1; s.evt('air'); } if (a.air > 0.85) s.alerteAir = 0;
      a.pare = Math.max(0, a.pare - dt / 28);
      const dur = [0.27, 0.66, 0.95, 1.12][s.nj - 1], base = s.def.declin * [0.75, 1, 1.2][a.gaz];
      const piano = Object.values(s.jou).some((j) => j.st === 4);
      let malades = 0;
      if (enVol && !s.cd.bavard) { s.cd.bavard = 13 + s.de() * 13; const l = s.pax.filter((p) => !p.e && p.l !== 2); if (l.length) s.parole(l[Math.floor(s.de() * l.length)]); }
      for (const p of s.pax) {
        if (p.e === ETAT.ENLEVE && enVol) { p.c -= dt; if (p.c <= 0) { const q = siege(p.s); p.e = ETAT.OK; p.l = 1; p.c = 0; p.al = 1; p.b = Math.max(p.b, 72); p.n = 30; p.x = q.x * 0.3; p.z = q.z; s.evt('rendu', p.i); } }
        if (p.e > 1) continue;
        const q = p.l === 0 ? siege(p.s) : p;
        if (p.l === 1) { // par terre : il glisse avec l'avion
          p.x = borner(p.x + Math.sin(a.rol * RAD) * 1.9 * dt, -1.1, 1.1); p.z = borner(p.z + (Math.sin(a.pit * RAD) * 1.6) * dt, -4.9, 6.9);
          if (enVol) for (let c = 0; c < 2; c++) if (a.portes[c] && Math.abs(p.z - Plan.PORTE_Z) < 0.7 && (c ? p.x > 0.95 : p.x < -0.95)) s.debarquer(p);
          if (p.e > 1) continue;
        }
        if (p.l === 2) { const j = pos[p.par]; if (j) { p.x = j[0]; p.z = j[1]; } if (!s.jou[p.par]) s.poserPax(p, p.x, p.z); }
        if (p.e === ETAT.COMA) {
          malades++;
          if (!s.gel) p.c -= dt * (besoin && !p.m ? 1.6 : 1);
          if (p.c <= 0) { p.e = ETAT.MORT; p.v = -1; if (p.l === 2 && s.jou[p.par]) s.jou[p.par].po = -1; p.l = p.l === 2 ? 1 : p.l; s.evt('mort', p.i); for (const o of s.pax) if (!o.e) o.b -= 4; }
          continue;
        }
        if (s.phase !== PHASE.VOL) { continue; }
        if (!p.be && a.ceint && p.l === 0 && (p.g % 10) < 6 && s.de() < dt * 0.25) p.be = 1;
        if (!a.ceint && p.be && s.de() < dt * 0.5) p.be = 0;
        // envies
        if (p.v < 0) { p.n -= dt; if (p.n <= 0 && s.reste() > 14) { const w = WTF.find((o) => o.id === p.id); p.v = w && s.de() < 0.8 ? MENU.indexOf(w.gouts[Math.floor(s.de() * w.gouts.length)]) : Math.floor(s.de() * MENU.length); p.a = 0; s.evt('envie', p.i, p.v); } }
        else p.a += dt;
        // humeur
        let d = base * (1 + 4.5 * a.turb * (p.be ? 0.5 : 1)) * (p.be && a.turb < 0.1 ? 1.15 : 1);
        if (p.v >= 0 && p.a > (s.nj === 1 ? 45 : 28)) d += 0.26;
        if (p.pa) d += 0.65;
        if (p.l === 1) d += 1.1; if (p.l === 3) d += 0.5;
        for (const l of s.laves) if (Math.hypot(l[0] - q.x, l[1] - q.z) < 2.3) d += 0.5;
        if (!a.lum && a.elec) { if (a.turb < 0.15) d *= 0.82; if (!p.pa && !p.l && s.de() < dt * 0.004) { p.pa = 1; s.evt('panique', p.i, 1); } }
        if (a.wc) d += 0.12; if (!a.elec) d += 0.16;
        if (Math.abs(a.rol) > 48) d += 0.9;
        if (ouvert && q.z < 0.2) d += 0.7;
        for (const t of s.trous) { const h = siege(t); if (Math.hypot(h.x - q.x, h.z - q.z) < 2) d += 0.9; }
        d += s.pouvoir(p, q, dt); d *= dur;
        if (besoin && !p.m) d += 1 + 3 * besoin;
        if (piano) d -= 0.55; if (s.disco) d -= 1.1;
        if (!s.gel || d < 0) p.b = Math.min(100, p.b - d * dt);
        if (p.b <= 0) { p.b = 0; p.e = ETAT.COMA; p.c = COMA + (s.nj === 1 ? 30 : 0); p.v = -1; p.pa = 0; p.act = 0; s.evt('coma', p.i); }
      }
      return malades;
    }
    pouvoir(p, q, dt) {
      const s = this, w = WTF.find((o) => o.id === p.id); let d = 0;
      p.ta = Math.max(0, p.ta - dt); if (!p.ta) p.act = 0;
      for (const o of s.pax) if (o.act === 1 && o !== p && !o.e) { const h = siege(o.s); if (Math.hypot(h.x - q.x, h.z - q.z) < 3) d += 0.35; }
      if (!w || !w.pouvoir || p.l) return d;
      p.pw -= dt; if (p.pw > 0) return d;
      const agir = (act, duree, repos) => { p.act = act; p.ta = duree; p.pw = repos * (0.8 + s.de() * 0.5); s.evt('pouvoir', p.i, act); };
      if (w.pouvoir === 'tambour') { if (p.v >= 0 && p.a > 16) agir(1, 6, 13); }
      else if (w.pouvoir === 'course') agir(2, 9, 55);
      else if (w.pouvoir === 'danse') { agir(3, 6, 42); for (const o of s.pax) if (!o.e) o.b = Math.min(100, o.b + 4); }
      else if (w.pouvoir === 'eternue') { if (p.b < 62) { agir(4, 2, 48); s.secousse(0.45, 'atchoum'); } }
      else if (w.pouvoir === 'peau') { agir(5, 2, 38); s.peaux.push([Math.round((s.de() - 0.5) * 16) / 10, Math.round((q.z + (s.de() - 0.5) * 2) * 10) / 10]); if (s.peaux.length > 5) s.peaux.shift(); }
      else if (w.pouvoir === 'frisson') agir(6, 3, 30);
      else if (w.pouvoir === 'temps') { agir(7, 4, 80); s.gel = 8; }
      else if (w.pouvoir === 'gifle') { const o = s.pax.find((x) => x.pa && !x.e && x !== p && Math.abs(siege(x.s).z - q.z) < 4.5); if (o) { agir(8, 2, 9); o.pa = 0; s.evt('baffe', o.i, 1); } else p.pw = 2; }
      return d;
    }
    debarquer(p) { p.e = ETAT.PARTI; p.l = 1; p.v = -1; this.evt('parachute', p.i); for (const o of this.pax) if (!o.e) o.b -= 4; }
    poserPax(p, x, z) { if (!p) return; p.l = 1; p.par = ''; p.x = borner(x, -1.1, 1.1); p.z = borner(z, -4.9, 6.9); }

    equipage(dt, pos) {
      const s = this, a = s.av, besoin = a.air < 0.6 ? (0.6 - a.air) / 0.6 : 0;
      for (const k in s.jou) {
        const j = s.jou[k]; j.t = Math.max(0, j.t - dt);
        if (!a.masques && j.mq && j.auto) j.mq = 0;
        const dehors = s.phase === PHASE.VOL && pos && pos[k] && Math.abs(pos[k][0]) > 2.8 && a.alt > 3000 && !j.mq;
        if (besoin && !j.mq && s.phase === PHASE.VOL) j.o2 -= dt / 26 * (0.35 + besoin); else if (dehors) j.o2 -= dt / 55; else j.o2 += dt / 9; // sur l'aile, on retient son souffle
        j.o2 = borner(j.o2, 0, 1);
        if (j.o2 <= 0 && !j.ev) { j.ev = 1; j.st = 0; if (j.po >= 0) { const p = s.pax[j.po]; s.poserPax(p, p.x, p.z); j.po = -1; } s.evt('evanoui', k); }
        else if (j.ev && j.o2 > 0.55) { j.ev = 0; s.evt('reveil', k); }
      }
    }

    // --- ce que font les joueurs -------------------------------------------------------------
    // Renvoie vrai si le geste a été accepté.
    agir(k, t, x, y) {
      const s = this, a = s.av, j = s.jou[k]; if (!j || s.phase >= PHASE.FINI) return false;
      const p = Number.isInteger(x) ? s.pax[x] : null, vivant = p && p.e < 2;
      if (j.ev && t !== 'masqueMoi') return false;
      const porter = j.po >= 0 ? s.pax[j.po] : null, rendre = () => { for (const m of j.pl) s.stock[m]++; j.pl = []; };
      if (s.hs.includes(t) && !(t === 'radio' && x === 1)) { s.evt('etincelle', t, k); return false; } // bouton grillé
      switch (t) {
        case 'poste': { x = x | 0; if (x && x < 4 && Object.keys(s.jou).some((o) => o !== k && s.jou[o].st === x)) return false; j.st = borner(x, 0, 4); if (x === 4) s.evt('piano', k); return true; }
        case 'gaz': { x = borner(x | 0, 0, 2); if (x === a.gaz || s.phase === PHASE.ROULE) return false; a.gaz = x; const b = x === 0 && s.phase === PHASE.VOL && !s.cd.bonus && s.reste() > 25; if (b) s.cd.bonus = 25; s.evt('gaz', x, b ? 1 : 0); return true; }
        case 'pa': if (s.phase !== PHASE.VOL) return false; a.pa = a.pa ? 0 : 1; s.evt(a.pa ? 'paOn' : 'paOff'); return true;
        case 'train': if (s.phase !== PHASE.VOL) return false; if (a.v > 340 && !a.train) { s.evt('tropVite'); return false; } a.train = a.train ? 0 : 1; s.evt('train', a.train); return true;
        case 'volets': a.volets = a.volets ? 0 : 1; s.evt('volets', a.volets); return true;
        case 'freins': a.freins = a.freins ? 0 : 1; s.evt('freins', a.freins); return true;
        case 'lum': a.lum = a.lum ? 0 : 1; s.evt('lum', a.lum); return true;
        case 'phares': a.pha = a.pha ? 0 : 1; s.evt('phares', a.pha); return true;
        case 'essuie': a.esg = a.esg ? 0 : 1; s.evt('essuie', a.esg); return true;
        case 'bou': { const m = a.mot[x ? 1 : 0]; m.bou = m.bou ? 0 : 1; s.evt('bou', x ? 1 : 0, m.bou); return true; }
        case 'klaxon': {
          if (s.cd.klaxon) return false; s.cd.klaxon = 2.5; s.evt('klaxon', k); for (const q of s.pax) if (!q.e) q.b = Math.max(1, q.b - 1); const m = a.z / MI;
          for (const q of s.zones) if ((q.t === 'oiseaux' || q.t === 'vaches') && !q.fait && m > q.z - 10 && m < q.z + q.dz) { q.fait = 2; s.pts += 12; s.evt('effraye', q.t); }
          if (s.autre && !s.autre.f && !s.autre.fait && s.autre.z - a.z < 6500) { s.autre.f = 1; s.evt('ecarte'); } return true;
        }
        case 'interdit': {
          if (s.cd.interdit) return false; s.cd.interdit = 20; const n = s.phase === PHASE.VOL ? s.inter === undefined ? Math.floor(s.de() * 5) : (s.inter + 1) % 5 : 0; if (s.phase === PHASE.VOL) s.inter = n; s.evt('interdit', n, k);
          if (n === 0) { for (const q of s.pax) if (!q.e) q.b = Math.min(100, q.b + 5); } else if (n === 1) s.disco = 16; else if (n === 2) { a.rol += s.de() < 0.5 ? 50 : -50; a.pa = 0; s.secousse(0.4, 'interdit'); } else if (n === 3) { a.portes[0] = a.portes[1] = 1; } else s.stock[MENU.indexOf('donut')] += 8; return true;
        }
        case 'reparer': { const i = s.hs.indexOf(x); if (i < 0 || j.main !== 'cle') return false; s.hs.splice(i, 1); s.pts += 15; s.evt('repare', x, k); return true; }
        case 'radio': {
          const r = s.radio; if (r && r.e) { s.radio = null; s.cd.radio = 6; s.evt('raccroche', k); return true; }
          if (r) { r.e = 1; r.t = r.q === 'papote' ? 7 : 8.5; if (r.q !== 'papote') s.pts += 5; s.evt('allo', r.q, r.a, r.i, k); return true; }
          if (!a.elec || s.phase !== PHASE.VOL) return false; s.cd.papote = 60; s.radio = { q: 'papote', a: 0, i: s.papo++, e: 1, t: 7, r: 0 }; s.evt('allo', 'papote', 0, s.radio.i, k); return true; // on peut aussi l'appeler, pour rien
        }
        case 'reponse': { const r = s.radio; if (!r || r.q !== 'papote' || !r.e || r.e > 2) return false; r.e = 3; r.r = x === 2 ? 2 : 1; r.t = 7; s.pts += 5; for (const q of s.pax) if (!q.e) q.b = Math.min(100, q.b + 2); s.evt('reponse', r.i, r.r, k); return true; }
        case 'plein': if (j.main !== 'bidon' || a.ess > 0.97) return false; a.ess = Math.min(1, a.ess + 0.5); s.pts += 15; s.evt('plein', k); return true;
        case 'acheter': {
          const b = BOUTIQUE[x]; if (!b) return false; if (s.pts < b.prix) { s.evt('pauvre', k, Math.ceil(b.prix - s.pts)); return false; } if (b.id === 'mousse' && !a.mot[0].coupe && !a.mot[1].coupe) return false; s.pts -= b.prix;
          if (b.id === 'repas') s.stock = s.stock.map((n) => n + 4); else if (b.id === 'essence') a.ess = Math.min(1, a.ess + 0.5); else if (b.id === 'mousse') a.mot[0].coupe = a.mot[1].coupe = 0; else for (const q of s.pax) if (!q.e) { q.b = Math.min(100, q.b + 25); q.pa = 0; }
          s.evt('achat', x, k); return true;
        }
        case 'parler': if (!p || p.e || p.l === 2 || s.t - (p.dit || -9) < 0.8) return false; p.dit = s.t; if (s.t - (p.cal || -99) > 25) { p.cal = s.t; p.b = Math.min(100, p.b + 5); } s.parole(p, k); return true;
        case 'retenir': { const o = s.ovni; if (!o || !p || o.p !== p.i) return false; o.h -= 0.17; if (o.h <= 0) s.lacher('pieds', k); return true; }
        case 'lave': { const l = s.laves[x]; if (!l || j.main !== 'extincteur') return false; l[2] -= 0.75; if (l[2] <= 0) { s.laves.splice(x, 1); s.pts += 10; s.evt('laveOK', k); } return true; }
        case 'griller': if (!s.laves[x] || (j.main && j.main !== 'plateau') || porter || j.pl.length >= PLATEAU) return false; j.main = 'plateau'; j.pl.push(MENU.indexOf('burger')); s.pts += 2; s.evt('grillade', k); return true;
        case 'applaudir': if (s.phase !== PHASE.ROULE || s.cd.bravo) return false; s.cd.bravo = 0.6; for (const q of s.pax) if (!q.e) q.b = Math.min(100, q.b + 0.6); s.evt('applaudir', k); return true;
        case 'ceint': a.ceint = a.ceint ? 0 : 1; s.evt('ceint', a.ceint); return true;
        case 'masques': a.masques = a.masques ? 0 : 1; if (!a.masques) for (const q of s.pax) q.m = 0; s.evt('masques', a.masques); return true;
        case 'coupefeu': { const m = a.mot[x ? 1 : 0]; if (!m.bou || m.coupe) return false; m.coupe = 1; m.feu = 0; s.evt('coupefeu', x ? 1 : 0); return true; }
        case 'micro': if (s.cd.micro) return false; s.cd.micro = 45; for (const q of s.pax) if (!q.e) { q.b = Math.min(100, q.b + 8); } s.evt('micro', k, Math.floor(s.de() * 97)); return true;
        case 'casier': j.mq = j.mq ? 0 : 1; j.auto = 0; s.evt('masqueMoi', k, j.mq); return true;
        case 'masqueMoi': if (!j.mq) return false; j.mq = 0; return true;
        case 'prendre': if (porter || !MENU[x]) return false; if (j.main && j.main !== 'plateau') { j.main = ''; } if (j.pl.length >= PLATEAU || !(s.stock[x] > 0)) return false; s.stock[x]--; j.main = 'plateau'; j.pl.push(x); s.evt('prend', k, x, s.stock[x]); return true;
        case 'outil': if (porter || !OUTILS.includes(x)) return false; if (j.main === x) { j.main = ''; } else { rendre(); j.main = x; } return true;
        case 'poser': if (porter) { s.poserPax(porter, +x || porter.x, +y || porter.z); j.po = -1; } else { j.main = ''; rendre(); } return true;
        case 'donner': {
          if (!p || p.e || p.l === 2 || !j.pl.length) return false;
          const i = p.v >= 0 ? j.pl.indexOf(p.v) : 0;
          if (i >= 0) { const bon = p.v >= 0; j.pl.splice(i, 1); p.b = Math.min(100, p.b + (bon ? 42 : 10)); if (bon) { const vite = Math.max(0, 1 - p.a / 40); const e = Math.round(8 + 12 * vite); s.pts += e; s.stat.servis++; p.v = -1; p.a = 0; p.n = (62 + s.de() * 48) * [1.6, 1.1, 0.95, 0.85][s.nj - 1]; s.evt('miam', p.i, e, k); } else s.evt('cadeau', p.i, 0, k); }
          else { j.pl.shift(); p.b -= 6; s.evt('beurk', p.i, k); }
          if (!j.pl.length) j.main = ''; return true;
        }
        case 'ceinture': if (!p || p.e > 1 || p.l) return false; p.be = p.be ? 0 : 1; s.evt('clic', p.i, p.be); return true;
        case 'masque': if (!vivant || p.l === 2 || p.m || !a.masques) return false; p.m = 1; s.evt('masquePax', p.i); return true;
        case 'calmer': if (!p || p.e || p.l === 2) return false; if (p.pa) { p.pa = 0; p.b = Math.min(100, p.b + 8); } else { if (s.t - (p.cal || -99) < 25) return false; p.b = Math.min(100, p.b + 5); } p.cal = s.t; s.evt('calme', p.i, k); return true;
        case 'baffe': if (!p || p.e > 1) return false; s.stat.baffes++; if (p.pa) { p.pa = 0; p.b = Math.min(100, p.b + 4); s.evt('baffe', p.i, 1); } else { if (!p.e) p.b -= 7; s.evt('baffe', p.i, 0); } return true;
        case 'baffeJ': if (!s.jou[x]) return false; s.evt('baffeJ', x, k); return true;
        case 'reanimer': if (!p || p.e !== 1) return false; p.e = 0; p.b = 45; p.c = 0; p.n = 6; s.pts += 15; s.stat.reanimes++; s.evt('vivant', p.i, k); return true;
        case 'soulever': if (!vivant || p.l > 1 || porter || (p.l === 0 && p.be)) return false; if (j.main) { j.main = ''; rendre(); } p.l = 2; p.m = 0; p.par = k; j.po = p.i; s.evt('souleve', p.i, k); return true;
        case 'asseoir': if (!porter || s.pax.some((q) => q !== porter && q.s === x && q.l === 0 && q.e < 2) || !(x >= 0 && x < Plan.RANGS * 2)) return false; porter.l = 0; porter.s = x; porter.par = ''; porter.b = Math.min(100, porter.b + 4); j.po = -1; s.evt('assis', porter.i); return true;
        case 'jeter': if (!porter || !a.portes[x] || s.phase !== PHASE.VOL) return false; j.po = -1; porter.par = ''; s.debarquer(porter); return true;
        case 'porte': if (!(x >= 0 && x < 3)) return false; a.portes[x] = a.portes[x] ? 0 : 1; s.evt('porte', x, a.portes[x]); return true;
        case 'boucher': { const i = s.trous.indexOf(x); if (i < 0 || j.main !== 'marteau') return false; s.trous.splice(i, 1); s.pts += 10; s.evt('bouche', x, k); return true; }
        case 'eteindre': { const m = a.mot[x ? 1 : 0]; if (!m.feu || j.main !== 'extincteur') return false; m.feu -= 0.14; if (m.feu <= 0) { m.feu = 0; s.pts += 15; s.evt('eteint', x ? 1 : 0, k); } return true; }
        case 'degivrer': { const m = a.mot[x ? 1 : 0]; if (!m.gel || j.main !== 'piolet') return false; m.gel = Math.max(0, m.gel - 0.2); if (!m.gel) { s.pts += 10; s.evt('degel', x ? 1 : 0, k); } return true; }
        case 'moteur': { const m = a.mot[x ? 1 : 0]; if (m.ok || j.main !== 'marteau') return false; m.ok = 1; m.feu = 0; s.pts += 20; s.evt('moteurOK', x ? 1 : 0, k); return true; }
        case 'wc': if (!a.wc) return false; a.wc = 0; s.pts += 10; s.evt('wcOK', k); return true;
        case 'elec': if (a.elec) return false; a.elec = 1; s.pts += 10; s.evt('elecOK', k); return true;
        case 'croco': if (!s.croco || !j.pl.length) return false; j.pl.shift(); if (!j.pl.length) j.main = ''; s.croco = null; s.pts += 15; s.evt('crocoOK', k); return true;
        case 'tir': if (!s.pir || s.pir.fuite) return false; if (x) { s.pir.hp--; if (s.pir.hp <= 0) { s.pir.fuite = 0.01; s.pts += 40; s.evt('piratesPartis', 1); } else s.evt('valise', s.pir.hp); } return true;
        case 'nettoyer': a.pare = 0; return true;
        case 'glisse': s.peaux = s.peaux.filter((q) => Math.hypot(q[0] - x, q[1] - y) > 0.7); s.evt('glisse', k); return true;
        case 'tombe': j.t = 5; j.main = ''; j.pl = []; j.st = 0; if (porter) { porter.par = ''; j.po = -1; s.debarquer(porter); } s.evt('tombe', k); return true;
        case 'aider': { const o = s.jou[x]; if (!o || o === j) return false; if (o.ev || a.air < 0.7) { o.mq = 1; o.o2 = Math.max(o.o2, 0.6); s.evt('aide', x, k); return true; } return false; }
      }
      return false;
    }

    // Aide à l'approche : distance au point visé (m), écart latéral (m) et écart de hauteur (pieds) par rapport à une pente de 5°.
    approche() { const a = this.av, d = this.relief.D + 330 - a.z; return { d, x: a.x, h: a.alt - (PISTE.haut + Math.max(0, d) * Math.tan(5 * RAD)) / PIED }; }

    // --- photo : tout l'état, en court ----------------------------------------------------------
    photo() {
      const s = this, a = s.av, r = (v, n) => { const f = 10 ** (n || 0); return Math.round(v * f) / f; };
      return [VERSION, s.graine, s.niv, s.nj, r(s.t, 2), s.phase, r(s.tp, 1), r(s.pts), s.fin,
        [r(a.x, 1), r(a.z, 1), r(a.alt, 1), r(a.v, 1), r(a.pit, 2), r(a.rol, 2), r(a.cap, 2), r(a.vs, 1), a.gaz, a.pa, a.train, a.volets, a.freins, r(a.turb, 2), r(a.air, 2), a.masques, a.ceint, a.elec, r(a.pare, 2), r(a.chauffe, 2), a.wc, a.portes, a.mot.map((m) => [r(m.feu, 2), m.ok, r(m.gel, 2), m.coupe || 0, m.bou]), a.lum, a.pha, a.esg, r(a.ess, 3)],
        s.pax.map((p) => [p.id === 'normal' ? NOMS.indexOf(p.nom) : -1 - WTF.findIndex((w) => w.id === p.id), p.g, r(p.b), p.e, r(p.c), p.v, r(p.a), p.be, p.m, p.pa, p.l, r(p.x, 2), r(p.z, 2), p.s, p.par, p.act, p.al]),
        s.trous, s.pir && [s.pir.hp, r(s.pir.t, 1), r(s.pir.fuite, 1)], s.croco && [r(s.croco.x, 2), r(s.croco.z, 2)], s.peaux, r(s.gel, 1),
        Object.keys(s.jou).map((k) => { const j = s.jou[k]; return [k, j.main, j.pl, j.po, r(j.o2, 2), j.ev, j.mq, j.st, r(j.t, 1), j.n, j.sk]; }),
        s.zones.map((q) => [r(q.x), q.fait, q.annonce || 0]), [s.stat.servis, s.stat.reanimes, s.stat.baffes, r(s.stat.bonus), s.stat.tours], r(s.cd.micro), s.nev, s.ev.slice(-9),
        s.stock, s.radio && [s.radio.q, s.radio.a, s.radio.i, s.radio.e, r(s.radio.t, 1), s.radio.r], s.ovni && [r(s.ovni.t, 1), s.ovni.p, r(s.ovni.h, 2), s.ovni.hp, r(s.ovni.f, 1), s.ovni.pris], s.autre && [r(s.autre.x), r(s.autre.z), r(s.autre.alt), s.autre.f, s.autre.fait], s.laves.map((l) => [l[0], l[1], l[2], r(l[3])]), s.hs, [r(s.disco, 1), s.ann, r(s.cd.interdit), s.papo, s.nb, s.arrivee || 0]];
    }
    // Remet l'état d'une photo dans ce Vol. Renvoie faux si elle n'est pas lisible.
    recevoir(f) {
      const s = this; if (!Array.isArray(f) || f[0] !== VERSION || f.length < 29) return false;
      [, , , s.nj, s.t, s.phase, s.tp, s.pts, s.fin] = f;
      const a = s.av, v = f[9]; [a.x, a.z, a.alt, a.v, a.pit, a.rol, a.cap, a.vs, a.gaz, a.pa, a.train, a.volets, a.freins, a.turb, a.air, a.masques, a.ceint, a.elec, a.pare, a.chauffe, a.wc] = v; a.portes = v[21].slice(); a.mot = v[22].map((m) => ({ feu: m[0], ok: m[1], gel: m[2], coupe: m[3], bou: m[4] })); [a.lum, a.pha, a.esg, a.ess] = v.slice(23);
      f[10].forEach((q, i) => { const p = s.pax[i] || (s.pax[i] = { i, n: 20, pw: 30, ta: 1 }); p.id = q[0] < 0 ? (WTF[-1 - q[0]] || WTF[0]).id : 'normal'; p.nom = q[0] >= 0 ? NOMS[q[0]] || 'Gérard' : ''; [, p.g, p.b, p.e, p.c, p.v, p.a, p.be, p.m, p.pa, p.l, p.x, p.z, p.s, p.par, p.act, p.al] = q; });
      s.pax.length = f[10].length; s.trous = f[11]; s.pir = f[12] && { hp: f[12][0], t: f[12][1], fuite: f[12][2], tir: 6 }; s.croco = f[13] && { x: f[13][0], z: f[13][1], c: -1 }; s.peaux = f[14]; s.gel = f[15];
      const vus = {}; for (const q of f[16]) { vus[q[0]] = 1; const j = s.joueur(q[0]); [, j.main, j.pl, j.po, j.o2, j.ev, j.mq, j.st, j.t, j.n, j.sk] = q; } for (const k in s.jou) if (!vus[k]) delete s.jou[k];
      f[17].forEach((q, i) => { const z = s.zones[i]; if (z) [z.x, z.fait, z.annonce] = q; });
      [s.stat.servis, s.stat.reanimes, s.stat.baffes, s.stat.bonus, s.stat.tours] = f[18]; s.cd.micro = f[19]; s.nev = f[20]; s.ev = f[21];
      s.stock = f[22]; const r = f[23], o = f[24], u = f[25]; s.radio = r && { q: r[0], a: r[1], i: r[2], e: r[3], t: r[4], r: r[5] }; s.ovni = o && { t: o[0], p: o[1], h: o[2], hp: o[3], f: o[4], pris: o[5], repos: 2, vire: 0 }; s.autre = u && { x: u[0], z: u[1], alt: u[2], f: u[3], fait: u[4] }; s.laves = f[26]; s.hs = f[27]; [s.disco, s.ann, s.cd.interdit, s.papo, s.nb, s.arrivee] = f[28]; s.appels = [];
      return true;
    }
    static depuisPhoto(f) { if (!Array.isArray(f) || f[0] !== VERSION || !Number.isInteger(f[1])) return null; const s = new Vol({ graine: f[1], niv: f[2], nj: f[3], vide: true }); return s.recevoir(f) ? s : null; }
  }

  const API = { VERSION, Vol, VOLS, WTF, NOMS, MENU, PHASE, ETAT, GAZ, COMA, MAX_JOUEURS, PLATEAU, OUTILS, BOUTIQUE, ANNEAUX, RAD, PIED, MI, PISTE, borner, doux, hasard };
  racine.Regles = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
