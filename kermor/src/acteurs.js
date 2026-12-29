// Met en scène les règles : traduit « Odile est dans l'atelier » en quelqu'un
// qui sort du hall par une porte, traverse l'atelier et s'y promène. C'est aussi
// ici que les pensionnaires voient et poursuivent un gardien sorti de la cabine.
(function (root) {
  'use strict';
  const PI = Math.PI, C = root.Carte || (typeof require !== 'undefined' && require('./carte.js')), K = root.Kermor || (typeof require !== 'undefined' && require('./core.js')), ZP = C.ZP;
  // pts : lieux de promenade. place : poste fixe. cap : direction du regard au poste.
  const LIEUX = {
    galerie: { places: { odile: [-3.35, -2.2], firmin: [-1.9, -2.2], anselme: [-0.45, -2.2] }, tube: [2.75, -1.35], pts: [[-1.5, 0.2], [0.7, 0.3], [-2.6, 1.3], [-0.2, 1.2], [-3.2, 0.2], [2.4, 1.4]] },
    hall: { pts: [[0.7, 0.6], [2.6, -1.0], [1.0, -1.9], [1.9, 2.0], [-1.2, 0.4], [-2.7, 1.1], [-0.6, 3.4], [-3.0, -3.4]] },
    atelier: { pts: [[0.35, -0.7], [-1.4, 0.4], [1.3, -1.3], [-0.5, -1.4], [1.9, 1.2], [-1.9, 1.7]], conduit: [-4.3, -1.75] },
    babord: { pts: [[-6.6, ZP], [-8.4, ZP + 0.3], [-11.4, ZP + 0.1], [-9.7, ZP - 0.4]] },
    tunnel: { pts: [[-0.1, -1.2], [0.4, -3.4], [-0.4, 0.8], [0.2, 4.2]] },
    grotte: { place: [-0.5, -1.05], pts: [[1.2, 0.2], [-1.5, 0.7], [0.3, 1.0], [1.4, -1.5]] },
    tribord: { pts: [[6.4, ZP], [8.6, ZP - 0.2], [11.2, ZP + 0.2], [10.1, ZP - 0.4]] },
    porte: { place: [-4.46, -0.39], derriere: [-5.3, -0.95], cap: PI / 2 + 0.1 },
    seuil: { place: [4.52, -0.43], cap: -PI / 2 + 0.3 },
  };
  const NOMS_L = Object.keys(LIEUX), tour = (a) => Math.atan2(Math.sin(a), Math.cos(a)), borne = (x, a, b) => Math.max(a, Math.min(b, x));

  const REGLAGES = {
    anselme: { equipe: true, depart: 'galerie', flane: 0.7, presse: 1.65, chasse: 2.3, vire: 2.6, cote: 0, pause: [1.4, 3.4] },
    odile: { equipe: true, depart: 'galerie', flane: 0.8, presse: 1.8, chasse: 2.5, vire: 3, cote: 0, pause: [1, 2.6] },
    firmin: { equipe: true, depart: 'galerie', flane: 0.64, presse: 1.6, chasse: 2.2, vire: 2.8, cote: 0, pause: [0.8, 2.4] },
    lison: { depart: 'grotte', flane: 0.82, presse: 1.9, chasse: 2.9, vire: 3.4, cote: 0, pause: [1.5, 4.5] },
    coquette: { depart: 'atelier', flane: 0.95, presse: 2, chasse: 2.7, vire: 4.4, cote: PI / 2, pause: [0.8, 2.6] },
  };
  const TOUS = Object.keys(REGLAGES), TOUCHE = 0.78;

  // sur leur socle, ils sont tournés vers le visiteur
  const CAPS = { odile: 0.5, firmin: 0.36, anselme: 0.2 };

  // La course de La Vive, salle par salle : elle ne s'arrête nulle part.
  const COURSE = {
    galerie: [[2.75, -1.35], [1.5, 0.8], [-2.4, 2.3], [-5.1, 2.8]],
    hall: [[1.3, -5.6], [1.4, -1.8], [3.2, -0.6], [6.1, -0.4]],
    atelier: [[-4.4, 2.5], [-1.6, 0.9], [1.5, -0.7], [4.4, -1.2]],
    babord: [[-14.1, ZP], [-9.4, ZP + 0.2], [-6.6, ZP - 0.1]],
    porte: [[-6.6, ZP - 0.1], [-3.2, ZP]],
  };
  // k : avancement de 0 à 1 ; trajet : [[salle, fin], ...]. Renvoie où elle est.
  function course(k, trajet) {
    let debut = 0;
    for (const [salle, fin] of trajet) {
      if (k < fin) {
        const l = COURSE[salle], d = l.slice(1).map((p, i) => Math.hypot(p[0] - l[i][0], p[1] - l[i][1])), tot = d.reduce((a, b) => a + b, 0);
        let r = ((k - debut) / (Math.min(1, fin) - debut)) * tot, i = 0;
        while (i < d.length - 1 && r > d[i]) r -= d[i++];
        const a = l[i], b = l[i + 1], q = Math.min(1, r / d[i]);
        return { salle, x: a[0] + (b[0] - a[0]) * q, z: a[1] + (b[1] - a[1]) * q, cap: Math.atan2(b[0] - a[0], b[1] - a[1]), tot };
      }
      debut = fin;
    }
    return null;
  }

  function creer(betes, surPas) {
    const acteurs = {};
    function remettre() {
      for (const nom in REGLAGES) {
        const r = REGLAGES[nom], p = nom === 'coquette' ? [-1.9, 1.2] : r.equipe ? LIEUX.galerie.places[nom] : LIEUX[r.depart].place;
        acteurs[nom] = { nom, r, salle: r.depart, lieu: r.depart, x: p[0], z: p[1], y: C.sol(r.depart, p[0], p[1]), cap: r.equipe ? CAPS[nom] : 0.2, dort: !!r.equipe, mode: 'pause', attente: 3 + Math.random() * 3, but: null, route: null, allure: 0, limite: 0, alerte: 0, proie: null, neuf: true };
      }
    }
    remettre();

    // Avance d'un pas vers a.but, en contournant les meubles.
    function marcher(a, dt, vitesse) {
      const esp = C.espace(a.salle);
      if (!a.route || a.route.esp !== esp || Math.hypot(a.route.but[0] - a.but[0], a.route.but[1] - a.but[1]) > (a.mode === 'chasse' ? 0.35 : 0.02)) { a.route = C.chemin(esp, a.x, a.z, a.but[0], a.but[1]); a.route.esp = esp; a.route.but = a.but; }
      while (a.route.length > 1 && Math.hypot(a.route[0][0] - a.x, a.route[0][1] - a.z) < 0.2) a.route.shift();
      const but = a.route.length > 1 ? a.route[0] : a.but, dx = but[0] - a.x, dz = but[1] - a.z, d = Math.hypot(dx, dz);
      if (a.route.length <= 1 && d < 0.06) return true;
      const cap = Math.atan2(dx, dz) + a.r.cote, ecart = tour(cap - a.cap), m = a.r.vire * dt * (a.mode === 'chasse' ? 1.6 : 1);
      a.cap += Math.max(-m, Math.min(m, ecart));
      const v = vitesse * Math.max(a.route.length > 1 ? 0.12 : 0, 1 - Math.abs(ecart) / (a.mode === 'chasse' ? 1.5 : 0.9)), l = Math.min(d, v * dt);
      a.x += (dx / d) * l; a.z += (dz / d) * l;
      a.vise = Math.max(a.vise, v / vitesse);
      if (betes[a.nom].avance(l)) surPas(a.nom, a.salle, a);
      return false;
    }
    // Le point derrière la porte par où l'on va d'un lieu à l'autre.
    const seuilDe = (salle, vers) => {
      if (salle === 'atelier' && vers === 'conduit') return LIEUX.atelier.conduit;
      const s = C.SALLES[C.espace(salle)], z = C.zone(salle), l = s.portes.filter((p) => p.de === z); if (!l.length) return null;
      const p = l.slice().sort((a, b) => C.ecart(a.vers, vers) - C.ecart(b.vers, vers))[0];
      return [p.x - p.n[0] * 0.62, p.z - p.n[1] * 0.62];
    };

    // À la porte, le premier arrivé se tient devant, l'autre attend derrière lui.
    const rang = (a) => { for (const n in acteurs) { const b = acteurs[n]; if (b !== a && b.salle === 'porte' && b.lieu === 'porte' && b.devant) return LIEUX.porte.derriere; } a.devant = true; return LIEUX.porte.place; };
    // Un but de promenade libre : pas là où quelqu'un d'autre se tient ou se rend.
    const but = (a, pts) => { const pris = (p) => Object.values(acteurs).some((b) => b !== a && b.salle === a.salle && b.mode !== 'absent' && (Math.hypot(b.x - p[0], b.z - p[1]) < 1.2 || (b.but && Math.hypot(b.but[0] - p[0], b.but[1] - p[1]) < 1))); const l = pts.filter((p) => !pris(p)), q = l.length ? l : pts; return q[Math.floor(Math.random() * q.length)]; };
    const destination = (a, lieu) => (lieu === 'porte' ? rang(a) : lieu === 'seuil' ? LIEUX.seuil.place : a.dort ? LIEUX.galerie.places[a.nom] : but(a, LIEUX[lieu].pts));
    // Deux corps ne se traversent pas.
    function ecarter(dt) {
      const l = Object.values(acteurs).filter((a) => LIEUX[a.salle] && !(a.dort && a.mode === 'pause') && a.mode !== 'poste');
      for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
        const a = l[i], b = l[j]; if (C.espace(a.salle) !== C.espace(b.salle)) continue;
        const dx = a.x - b.x || 0.01, dz = a.z - b.z, d = Math.hypot(dx, dz); if (d > 1.05) continue;
        const k = ((1.05 - d) / d) * Math.min(1, dt * 5) * 0.5; a.x += dx * k; a.z += dz * k; b.x -= dx * k; b.z -= dz * k;
      }
    }

    // --- la poursuite -------------------------------------------------------------
    // proie : { id, lieu, x, z, torche, cache, vite } ; ordres : ce que les règles en font.
    const memeLieu = (a, p) => C.espace(p.lieu) === C.espace(a.salle) && p.lieu !== 'cabine' && (C.espace(a.salle) !== 'cabine' || Math.sign(p.x) === Math.sign(a.x));
    function apercoit(a, p, niveau) {
      if (p.cache || !memeLieu(a, p)) return 0;
      const dx = p.x - a.x, dz = p.z - a.z, d = Math.hypot(dx, dz), ec = Math.abs(tour(Math.atan2(dx, dz) - (a.cap - a.r.cote)));
      const vue = (4.2 + (p.torche ? 3.2 : 0) + niveau * 0.06) * (ec < 1.0 ? 1 : ec < 1.5 ? 0.5 : 0), ouie = p.vite > 2.9 ? 5.2 : p.vite > 0.4 ? 2.1 : 1.1, r = Math.max(vue, ouie);
      if (d > r || (vue >= d && ouie < d && !C.droit(C.espace(a.salle), [a.x, a.z], [p.x, p.z]) && Math.random() < 0.8)) return 0;
      return d < 1.3 ? 9 : 0.7 + 1.9 * (1 - d / r);
    }
    function lacher(a, ordres) { if (a.proie !== null) { a.proie = null; ordres.traquer(a.nom, null); } a.alerte = 0; a.perdu = 0; a.but = null; a.sur = false; if (LIEUX[a.salle]) { a.mode = 'pause'; a.attente = 1.2; } }
    // Rend vrai tant que la poursuite occupe ce pensionnaire.
    function chasser(a, dt, proies, niveau, ordres) {
      if (a.proie === null) {
        let vu = null, note = 0;
        if (niveau > 0 && !a.dort && LIEUX[a.salle] && a.mode !== 'absent') for (const p of proies) { if (p.lieu === 'cabine') continue; const k = apercoit(a, p, niveau); if (k > note) { note = k; vu = p; } }
        a.alerte = borne(a.alerte + (vu ? note * dt : -dt * 0.4), 0, 1);
        if (!vu || a.alerte < 1 || !ordres.traquer(a.nom, vu.id)) return false;
        Object.assign(a, { proie: vu.id, mode: 'chasse', perdu: 0, sur: false, devant: false, fuite: null }); a.vu = [vu.x, vu.z, vu.lieu];
        if (a.salle === 'porte') a.salle = a.lieu = 'babord'; if (a.salle === 'seuil') a.salle = a.lieu = 'tribord';
        return true;
      }
      const p = proies.find((q) => q.id === a.proie); a.mode = 'chasse';
      if (!p) { lacher(a, ordres); return false; } // à terre, ou parti
      const la = memeLieu(a, p), d = la ? Math.hypot(p.x - a.x, p.z - a.z) : 99;
      if (la && !p.cache) { a.vu = [p.x, p.z, p.lieu]; a.fuite = null; a.sur = d < 2.7; a.perdu = d > 6.5 && !p.torche ? a.perdu + dt : 0; a.but = [p.x, p.z]; }
      else if (la && p.cache) { // il l'a vu entrer dans le casier, ou il cherche
        const c = C.SALLES[C.espace(a.salle)].cachettes.find((q) => Math.hypot(q.x - p.x, q.z - p.z) < 0.6); a.perdu += dt;
        a.but = a.sur && c ? c.devant : a.vu; if (a.sur && c && Math.hypot(a.x - c.devant[0], a.z - c.devant[1]) < 0.35) { ordres.debusquer(a.nom, p.id); lacher(a, ordres); return false; }
      } else if (C.espace(a.salle) === 'cabine' && p.lieu === 'cabine') { // rentré à temps : l'écoutille, ou la lampe, décidera
        const poste = a.salle === 'babord' ? 'porte' : 'seuil'; a.proie = null; a.alerte = 0;
        if (ordres.mener(a.nom, poste)) { a.salle = a.lieu = poste; a.but = destination(a, poste); a.mode = 'entre'; a.limite = 1; ordres.traquer(a.nom, null); return true; }
        ordres.traquer(a.nom, null); a.mode = 'pause'; a.attente = 1; return false;
      } else { // il a changé de salle : on prend la même porte, si l'on ose
        if (!a.fuite) { const l = C.SALLES[C.espace(a.salle)].portes.filter((q) => q.de === C.zone(a.salle)).sort((q, r) => Math.hypot(q.x - a.vu[0], q.z - a.vu[1]) - Math.hypot(r.x - a.vu[0], r.z - a.vu[1])); a.fuite = l[0] || null; }
        a.perdu += dt; const f = a.fuite; if (!f) { lacher(a, ordres); return false; }
        a.but = [f.x - f.n[0] * 0.62, f.z - f.n[1] * 0.62];
        if (Math.hypot(a.but[0] - a.x, a.but[1] - a.z) < 0.25) {
          a.fuite = null; if (!ordres.mener(a.nom, f.vers)) { lacher(a, ordres); return false; }
          const e = C.arrivee(f, 0.5); Object.assign(a, { salle: f.vers, lieu: f.vers, x: e.x, z: e.z, cap: e.cap + PI + a.r.cote, route: null, neuf: true }); a.vu = [e.x, e.z, f.vers]; a.perdu = 2.5; return true;
        }
      }
      if (a.perdu > (a.fuite ? 7 : 4.5)) { lacher(a, ordres); return false; }
      const arrive = marcher(a, dt, a.r.chasse * (0.9 + niveau * 0.012)); if (arrive && a.perdu > 0) a.perdu += dt * 1.5;
      if (la && !p.cache && d < TOUCHE) { ordres.attraper(a.nom, p.id); a.proie = null; a.alerte = 0; a.mode = 'pause'; a.attente = 2; return false; }
      return true;
    }

    // lieux : { odile: 'hall', lison: 'seuil', coquette: 'atelier' | 'conduit' | 'grille' }
    // eveil : { odile: true } pour les scaphandriers descendus de leur socle
    function maj(lieux, dt, niveaux, eveil, proies, ordres) {
      for (const nom in acteurs) {
        const a = acteurs[nom], lieu = lieux[nom];
        a.vise = 0; a.neuf = false;
        if (a.r.equipe) {
          const dort = !(eveil && eveil[nom]);
          if (a.dort !== dort) { a.dort = dort; if (!dort) a.attente = 0.4; }
          if (lieu !== 'porte') a.devant = false;
        }
        if (ordres && lieu === a.lieu && chasser(a, dt, proies || [], niveaux ? niveaux[a.r.equipe ? 'galerie' : nom] || 0 : 0, ordres)) { fixer(a, dt); continue; }
        if (lieu !== a.lieu) {
          if (a.proie !== null) { a.proie = null; a.alerte = 0; }
          a.depuis = a.lieu; a.lieu = lieu;
          if (LIEUX[a.salle] && LIEUX[lieu] && C.espace(a.salle) === C.espace(lieu) && a.salle !== lieu && Math.sign(a.x) === (lieu === 'porte' || lieu === 'babord' ? -1 : 1)) { a.salle = lieu; a.but = destination(a, lieu); a.mode = lieu === 'porte' || lieu === 'seuil' ? 'entre' : 'marche'; a.limite = lieu === 'porte' || lieu === 'seuil' ? 4.2 : 9; } // même coursive : il marche, simplement
          else if (LIEUX[a.salle] && a.salle !== lieu) { a.mode = 'sort'; a.but = seuilDe(a.salle, lieu); a.limite = 3.7; }
          else a.mode = LIEUX[lieu] ? 'pause' : 'absent';
          if (!LIEUX[a.salle]) { a.limite = 0; a.mode = 'sort'; }
        }
        const poste = lieu === 'porte' || lieu === 'seuil';
        if (a.mode === 'sort') {
          a.limite -= dt;
          if (a.limite <= 0 || !a.but || !LIEUX[a.salle] || marcher(a, dt, Math.min(2.8, Math.max(a.r.presse, (Math.hypot(a.but[0] - a.x, a.but[1] - a.z) * 1.12) / a.limite)))) {
            const venu = a.salle; a.salle = lieu; a.neuf = true; a.route = null;
            if (LIEUX[lieu]) {
              const e = seuilDe(lieu, venu === lieu ? a.depuis : venu) || LIEUX[lieu].pts[0];
              a.x = e[0]; a.z = e[1]; a.but = destination(a, lieu);
              a.cap = Math.atan2(a.but[0] - a.x, a.but[1] - a.z) + a.r.cote; a.mode = 'entre'; a.limite = 4.2;
            } else a.mode = 'absent';
          }
        } else if (a.mode === 'entre') {
          a.limite -= dt; const d = Math.hypot(a.but[0] - a.x, a.but[1] - a.z);
          if (marcher(a, dt, poste ? Math.min(3, Math.max(a.r.presse, (d * 1.1) / Math.max(0.6, a.limite))) : a.r.presse * 0.8)) { a.mode = poste ? 'poste' : 'pause'; a.attente = a.r.pause[0] + Math.random() * a.r.pause[1]; }
        } else if (a.mode === 'poste') {
          if (lieu === 'porte' && !a.devant && rang(a) === LIEUX.porte.place) { a.but = LIEUX.porte.place; a.mode = 'entre'; a.limite = 1; }
          a.cap += tour(LIEUX[lieu].cap - a.cap) * Math.min(1, dt * 4);
        } else if (a.mode === 'pause') {
          const chez = a.dort && LIEUX.galerie.places[nom];
          if (chez && a.salle === 'galerie') { // il remonte sur son socle et se fige
            if (Math.hypot(chez[0] - a.x, chez[1] - a.z) > 0.08) { a.but = chez; a.mode = 'marche'; a.limite = 9; } else a.cap += tour(CAPS[nom] - a.cap) * Math.min(1, dt * 2.5);
            fixer(a, dt); continue;
          }
          if (!niveaux || a.r.equipe || niveaux[nom] > 0) a.attente -= dt;
          if (a.attente <= 0 && LIEUX[a.salle] && LIEUX[a.salle].pts) {
            const l = LIEUX[a.salle].pts.filter((p) => Math.hypot(p[0] - a.x, p[1] - a.z) > 0.7);
            a.but = but(a, l); a.mode = 'marche'; a.limite = 9;
          }
        } else if (a.mode === 'chasse') { a.mode = 'pause'; a.attente = 1; }
        else if (a.mode === 'marche' && ((a.limite -= dt) < 0 || !a.but || marcher(a, dt, a.dort ? a.r.presse * 0.8 : a.r.flane))) {
          a.mode = 'pause'; a.attente = a.r.pause[0] + Math.random() * a.r.pause[1];
        }
        fixer(a, dt);
      }
      ecarter(dt);
    }
    function fixer(a, dt) { a.allure += (a.vise - a.allure) * Math.min(1, dt * 7); a.y = LIEUX[a.salle] ? C.sol(a.salle, a.x, a.z) : 0; }

    // --- à plusieurs : l'hôte envoie les positions, les invités les suivent ---------
    const MODES = ['pause', 'marche', 'entre', 'sort', 'poste', 'chasse', 'absent'], r2 = (v) => Math.round(v * 100) / 100;
    const photo = () => TOUS.map((n) => { const a = acteurs[n]; return [NOMS_L.indexOf(a.salle), r2(a.x), r2(a.z), r2(tour(a.cap)), r2(a.allure), MODES.indexOf(a.mode), a.dort ? 1 : 0]; });
    function recevoir(l) { if (!Array.isArray(l) || l.length !== TOUS.length) return; l.forEach((q, i) => { if (!Array.isArray(q) || q.length < 7 || !q.every((v) => typeof v === 'number' && isFinite(v))) return; acteurs[TOUS[i]].cible = q; }); }
    function suivre(dt) {
      for (const n of TOUS) {
        const a = acteurs[n], q = a.cible; if (!q) continue;
        const salle = NOMS_L[q[0]] || 'ailleurs', saut = C.espace(salle) !== C.espace(a.salle) || Math.hypot(q[1] - a.x, q[2] - a.z) > 2.5, k = saut ? 1 : Math.min(1, dt * 9), ax = a.x, az = a.z;
        a.neuf = saut; a.salle = a.lieu = salle; a.x += (q[1] - a.x) * k; a.z += (q[2] - a.z) * k; a.cap += tour(q[3] - a.cap) * k; a.allure += (q[4] - a.allure) * Math.min(1, dt * 7); a.mode = MODES[q[5]] || 'pause'; a.dort = !!q[6]; a.proie = a.mode === 'chasse' ? 0 : null;
        a.y = LIEUX[salle] ? C.sol(salle, a.x, a.z) : 0; const l = Math.hypot(a.x - ax, a.z - az); if (!saut && l > 1e-5 && a.mode !== 'absent' && betes[n].avance(l)) surPas(n, salle, a);
      }
    }
    return { acteurs, maj, remettre, photo, recevoir, suivre, LIEUX };
  }

  root.Acteurs = { creer, LIEUX, course, TOUCHE };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.Acteurs;
})(typeof globalThis !== 'undefined' ? globalThis : this);
