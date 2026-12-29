// Met en scène les règles : traduit « Odile est dans l'atelier » en quelqu'un
// qui sort du hall par une porte, traverse l'atelier et s'y promène.
(function () {
  'use strict';
  const PI = Math.PI;
  // pts : lieux de promenade. sorties : [x, z] par destination. defaut : porte de secours.
  const LIEUX = {
    galerie: { places: { odile: [-3.35, -2.2], firmin: [-1.9, -2.2], anselme: [-0.45, -2.2] }, tube: [2.75, -1.35], pts: [[-1.5, 0.2], [0.7, 0.3], [-2.6, 1.3], [-0.2, 1.2], [-3.2, 0.2]], sorties: { hall: [-5.1, 2.8] } },
    hall: { pts: [[0.7, 0.6], [2.6, -1.0], [1.0, -1.9], [1.9, 2.0], [-1.2, 0.2]], sorties: { galerie: [1.3, -5.6], atelier: [6.1, -0.4], tunnel: [6.1, 2.7] }, defaut: 'atelier' },
    atelier: { pts: [[0.35, -0.7], [-1.4, 0.4], [1.3, -1.3], [-0.5, -1.4]], sorties: { hall: [-4.4, 2.5], babord: [4.4, -1.2], conduit: [-4.3, -1.75] }, defaut: 'babord' },
    babord: { pts: [[0.05, -1.5], [-0.25, 0.3], [0.25, -3.0]], sorties: { atelier: [0, -5.6], porte: [0.1, 5.2] } },
    tunnel: { pts: [[-0.1, -1.2], [0.4, -3.4], [-0.4, 0.8]], sorties: { grotte: [0, -8], hall: [-0.8, 7], tribord: [0.7, 7] }, defaut: 'tribord' },
    grotte: { place: [-0.5, -1.05], pts: [[1.2, 0.2], [-1.5, 0.7], [0.5, 1.0]], sorties: { tunnel: [3.7, -3.1] } },
    tribord: { pts: [[0, -1.3], [0.25, 0.5], [-0.25, -3.0]], sorties: { tunnel: [0, -5.6], seuil: [-0.1, 5.2] } },
    porte: { place: [-4.46, -0.39], derriere: [-5.3, -0.95], sorties: { babord: [-8.3, -0.45] }, cap: PI / 2 + 0.1 },
    seuil: { place: [4.52, -0.43], sorties: { tribord: [8.3, -0.45] }, cap: -PI / 2 + 0.3 },
  };
  const pas = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // Hauteur du sol : socle de la galerie, estrade du manège.
  const sol = (salle, x, z) => salle === 'galerie' ? 0.27 * (1 - pas(0.6, 1.05, Math.min(...Object.values(LIEUX.galerie.places).map((p) => Math.hypot(x - p[0], z - p[1])))))
    : salle === 'grotte' ? 0.23 * (1 - pas(1.15, 1.6, Math.hypot(x + 0.5, z + 1.1))) : 0;
  const tour = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  const REGLAGES = {
    anselme: { equipe: true, depart: 'galerie', flane: 0.7, presse: 1.65, vire: 2.6, cote: 0, pause: [1.4, 3.4] },
    odile: { equipe: true, depart: 'galerie', flane: 0.8, presse: 1.8, vire: 3, cote: 0, pause: [1, 2.6] },
    firmin: { equipe: true, depart: 'galerie', flane: 0.64, presse: 1.6, vire: 2.8, cote: 0, pause: [0.8, 2.4] },
    lison: { depart: 'grotte', flane: 0.82, presse: 1.9, vire: 3.2, cote: 0, pause: [1.5, 4.5] },
    coquette: { depart: 'atelier', flane: 0.95, presse: 2, vire: 4, cote: PI / 2, pause: [0.8, 2.6] },
  };

  // sur leur socle, ils sont tournés vers le visiteur
  const CAPS = { odile: 0.5, firmin: 0.36, anselme: 0.2 };

  // La course de La Vive, salle par salle : elle ne s'arrête nulle part.
  const COURSE = {
    galerie: [[2.75, -1.35], [1.3, 0.8], [-2.4, 2.5], [-5.1, 2.8]],
    hall: [[1.3, -5.6], [1.4, -1.8], [3.2, -0.6], [6.1, -0.4]],
    atelier: [[-4.4, 2.5], [-1.6, 0.9], [1.5, -0.7], [4.4, -1.2]],
    babord: [[0, -5.6], [0.25, -1], [0.1, 5.2]],
    porte: [[-8.3, -0.45], [-3.2, -0.45]],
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
        acteurs[nom] = { nom, r, salle: r.depart, lieu: r.depart, x: p[0], z: p[1], y: sol(r.depart, p[0], p[1]), cap: r.equipe ? CAPS[nom] : 0.2, dort: !!r.equipe, mode: 'pause', attente: 3 + Math.random() * 3, but: null, allure: 0, limite: 0 };
      }
    }
    remettre();

    function marcher(a, dt, vitesse) {
      const dx = a.but[0] - a.x, dz = a.but[1] - a.z, d = Math.hypot(dx, dz);
      if (d < 0.06) return true;
      const cap = Math.atan2(dx, dz) + a.r.cote, ecart = tour(cap - a.cap), m = a.r.vire * dt;
      a.cap += Math.max(-m, Math.min(m, ecart));
      const v = vitesse * Math.max(0, 1 - Math.abs(ecart) / 0.9), l = Math.min(d, v * dt);
      a.x += (dx / d) * l; a.z += (dz / d) * l;
      a.vise = v / vitesse;
      if (betes[a.nom].avance(l)) surPas(a.nom, a.salle, a);
      return false;
    }
    const sortie = (salle, vers) => { const s = LIEUX[salle].sorties; return s[vers] || s[LIEUX[salle].defaut] || s[Object.keys(s)[0]]; };

    // À la porte, le premier arrivé se tient devant, l'autre attend derrière lui.
    const rang = (a) => { for (const n in acteurs) { const b = acteurs[n]; if (b !== a && b.salle === 'porte' && b.lieu === 'porte' && b.devant) return LIEUX.porte.derriere; } a.devant = true; return LIEUX.porte.place; };
    // Un but de promenade libre : pas là où quelqu'un d'autre se tient ou se rend.
    const but = (a, pts) => { const pris = (p) => Object.values(acteurs).some((b) => b !== a && b.salle === a.salle && b.mode !== 'absent' && (Math.hypot(b.x - p[0], b.z - p[1]) < 1.2 || (b.but && Math.hypot(b.but[0] - p[0], b.but[1] - p[1]) < 1))); const l = pts.filter((p) => !pris(p)), q = l.length ? l : pts; return q[Math.floor(Math.random() * q.length)]; };
    // Deux corps ne se traversent pas.
    function ecarter(dt) {
      const l = Object.values(acteurs).filter((a) => LIEUX[a.salle] && !(a.dort && a.mode === 'pause') && a.salle !== 'porte');
      for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
        const a = l[i], b = l[j]; if (a.salle !== b.salle) continue;
        const dx = a.x - b.x || 0.01, dz = a.z - b.z, d = Math.hypot(dx, dz); if (d > 1.15) continue;
        const k = ((1.15 - d) / d) * Math.min(1, dt * 5) * 0.5; a.x += dx * k; a.z += dz * k; b.x -= dx * k; b.z -= dz * k;
      }
    }

    // lieux : { odile: 'hall', lison: 'seuil', coquette: 'atelier' | 'conduit' | 'grille' }
    // eveil : { odile: true } pour les scaphandriers descendus de leur socle
    function maj(lieux, dt, niveaux, eveil) {
      for (const nom in acteurs) {
        const a = acteurs[nom], lieu = lieux[nom], poste = lieu === 'porte' || lieu === 'seuil';
        a.vise = 0;
        if (a.r.equipe) {
          const dort = !(eveil && eveil[nom]);
          if (a.dort !== dort) { a.dort = dort; if (!dort) a.attente = 0.4; }
          if (lieu !== 'porte') a.devant = false;
        }
        if (lieu !== a.lieu) {
          a.depuis = a.lieu; a.lieu = lieu;
          if (LIEUX[a.salle] && a.salle !== lieu) { a.mode = 'sort'; a.but = sortie(a.salle, lieu); a.limite = 3.7; }
          else a.mode = LIEUX[lieu] ? 'pause' : 'absent';
          if (!LIEUX[a.salle]) a.limite = 0;
          if (!LIEUX[a.salle]) a.mode = 'sort';
        }
        if (a.mode === 'sort') {
          a.limite -= dt;
          if (a.limite <= 0 || !a.but || !LIEUX[a.salle] || marcher(a, dt, Math.min(2.8, Math.max(a.r.presse, (Math.hypot(a.but[0] - a.x, a.but[1] - a.z) * 1.12) / a.limite)))) {
            const venu = a.salle; a.salle = lieu;
            if (LIEUX[lieu]) {
              const L = LIEUX[lieu], e = sortie(lieu, venu === lieu ? a.depuis : LIEUX[lieu].sorties[venu] ? venu : a.depuis);
              a.x = e[0]; a.z = e[1]; a.but = lieu === 'porte' ? rang(a) : poste ? L.place : a.dort ? L.places[nom] : but(a, L.pts);
              a.cap = Math.atan2(a.but[0] - a.x, a.but[1] - a.z) + a.r.cote; a.mode = 'entre';
            } else a.mode = 'absent';
          }
        } else if (a.mode === 'entre') {
          if (marcher(a, dt, poste ? a.r.presse : a.r.presse * 0.8)) { a.mode = poste ? 'poste' : 'pause'; a.attente = a.r.pause[0] + Math.random() * a.r.pause[1]; }
        } else if (a.mode === 'poste') {
          if (lieu === 'porte' && !a.devant && rang(a) === LIEUX.porte.place) { a.but = LIEUX.porte.place; a.mode = 'entre'; }
          a.cap += tour(LIEUX[lieu].cap - a.cap) * Math.min(1, dt * 4);
        } else if (a.mode === 'pause') {
          const chez = a.dort && LIEUX.galerie.places[nom];
          if (chez && a.salle === 'galerie') { // il remonte sur son socle et se fige
            if (Math.hypot(chez[0] - a.x, chez[1] - a.z) > 0.08) { a.but = chez; a.mode = 'marche'; } else a.cap += tour(CAPS[nom] - a.cap) * Math.min(1, dt * 2.5);
            a.allure += (0 - a.allure) * Math.min(1, dt * 7); a.y = sol(a.salle, a.x, a.z);
            continue;
          }
          if (!niveaux || a.r.equipe || niveaux[nom] > 0) a.attente -= dt;
          if (a.attente <= 0) {
            const l = LIEUX[a.salle].pts.filter((p) => Math.hypot(p[0] - a.x, p[1] - a.z) > 0.7);
            a.but = but(a, l); a.mode = 'marche'; a.limite = 9;
          }
        } else if (a.mode === 'marche' && ((a.limite -= dt) < 0 || marcher(a, dt, a.dort ? a.r.presse * 0.8 : a.r.flane))) {
          a.mode = 'pause'; a.attente = a.r.pause[0] + Math.random() * a.r.pause[1];
        }
        a.allure += (a.vise - a.allure) * Math.min(1, dt * 7);
        a.y = LIEUX[a.salle] ? sol(a.salle, a.x, a.z) : 0;
      }
      ecarter(dt);
    }
    return { acteurs, maj, remettre, LIEUX };
  }

  window.Acteurs = { creer, LIEUX, course };
})();
