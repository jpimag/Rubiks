// Met en scène les règles : traduit « Anselme est dans l'atelier » en quelqu'un
// qui sort du hall par une porte, traverse l'atelier et s'y promène.
(function () {
  'use strict';
  const PI = Math.PI;
  // pts : lieux de promenade. sorties : [x, z] par destination. defaut : porte de secours.
  const LIEUX = {
    galerie: { place: [0.6, -2.2], pts: [[-1.6, 0.2], [1.3, -0.3], [-2.6, 1.3], [0.1, 1.2]], sorties: { hall: [-5.1, 2.8] } },
    hall: { pts: [[0.7, 0.6], [2.6, -1.0], [1.0, -1.9], [1.9, 2.0], [-1.2, 0.2]], sorties: { galerie: [1.3, -5.6], atelier: [6.1, -0.4], tunnel: [6.1, 2.7] }, defaut: 'atelier' },
    atelier: { pts: [[0.35, -0.7], [-1.4, 0.4], [1.3, -1.3], [-0.5, -1.4]], sorties: { hall: [-4.4, 2.5], babord: [4.4, -1.2], conduit: [-4.3, -1.75] }, defaut: 'babord' },
    babord: { pts: [[0.05, -1.5], [-0.25, 0.3], [0.25, -3.0]], sorties: { atelier: [0, -5.6], porte: [0.1, 5.2] } },
    tunnel: { pts: [[-0.1, -1.2], [0.4, -3.4], [-0.4, 0.8]], sorties: { grotte: [0, -8], hall: [-0.8, 7], tribord: [0.7, 7] }, defaut: 'tribord' },
    grotte: { place: [-0.5, -1.05], pts: [[1.2, 0.2], [-1.5, 0.7], [0.5, 1.0]], sorties: { tunnel: [3.7, -3.1] } },
    tribord: { pts: [[0, -1.3], [0.25, 0.5], [-0.25, -3.0]], sorties: { tunnel: [0, -5.6], seuil: [-0.1, 5.2] } },
    porte: { place: [-3.36, -0.39], sorties: { babord: [-7.6, -0.45] }, cap: PI / 2 + 0.1 },
    seuil: { place: [3.42, -0.43], sorties: { tribord: [7.6, -0.45] }, cap: -PI / 2 + 0.3 },
  };
  const pas = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // Hauteur du sol : socle de la galerie, estrade du manège.
  const sol = (salle, x, z) => salle === 'galerie' ? 0.27 * (1 - pas(0.6, 1.05, Math.hypot(x - 0.6, z + 2.2)))
    : salle === 'grotte' ? 0.23 * (1 - pas(1.15, 1.6, Math.hypot(x + 0.5, z + 1.1))) : 0;
  const tour = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  const REGLAGES = {
    anselme: { depart: 'galerie', flane: 0.62, presse: 1.45, vire: 2.4, cote: 0, pause: [2, 5] },
    lison: { depart: 'grotte', flane: 0.75, presse: 1.7, vire: 3.2, cote: 0, pause: [1.5, 4.5] },
    coquette: { depart: 'atelier', flane: 0.85, presse: 1.8, vire: 4, cote: PI / 2, pause: [0.8, 2.6] },
  };

  function creer(betes, surPas) {
    const acteurs = {};
    function remettre() {
      for (const nom in REGLAGES) {
        const r = REGLAGES[nom], p = nom === 'coquette' ? [-1.9, 1.2] : LIEUX[r.depart].place;
        acteurs[nom] = { nom, r, salle: r.depart, lieu: r.depart, x: p[0], z: p[1], y: sol(r.depart, p[0], p[1]), cap: 0.2, mode: 'pause', attente: 3 + Math.random() * 3, but: null, allure: 0, limite: 0 };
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

    // lieux : { anselme: 'hall', lison: 'seuil', coquette: 'atelier' | 'conduit' | 'grille' }
    function maj(lieux, dt, niveaux) {
      for (const nom in acteurs) {
        const a = acteurs[nom], lieu = lieux[nom], poste = lieu === 'porte' || lieu === 'seuil';
        a.vise = 0;
        if (lieu !== a.lieu) {
          a.depuis = a.lieu; a.lieu = lieu;
          if (LIEUX[a.salle] && a.salle !== lieu) { a.mode = 'sort'; a.but = sortie(a.salle, lieu); a.limite = 3.2; }
          else a.mode = LIEUX[lieu] ? 'pause' : 'absent';
          if (!LIEUX[a.salle]) a.limite = 0;
          if (!LIEUX[a.salle]) a.mode = 'sort';
        }
        if (a.mode === 'sort') {
          a.limite -= dt;
          if (a.limite <= 0 || !a.but || !LIEUX[a.salle] || marcher(a, dt, a.r.presse)) {
            const venu = a.salle; a.salle = lieu;
            if (LIEUX[lieu]) {
              const L = LIEUX[lieu], e = sortie(lieu, venu === lieu ? a.depuis : LIEUX[lieu].sorties[venu] ? venu : a.depuis);
              a.x = e[0]; a.z = e[1]; a.but = poste ? L.place : L.pts[Math.floor(Math.random() * L.pts.length)];
              a.cap = Math.atan2(a.but[0] - a.x, a.but[1] - a.z) + a.r.cote; a.mode = 'entre';
            } else a.mode = 'absent';
          }
        } else if (a.mode === 'entre') {
          if (marcher(a, dt, poste ? a.r.presse : a.r.presse * 0.8)) { a.mode = poste ? 'poste' : 'pause'; a.attente = a.r.pause[0] + Math.random() * a.r.pause[1]; }
        } else if (a.mode === 'poste') {
          a.cap += tour(LIEUX[lieu].cap - a.cap) * Math.min(1, dt * 4);
        } else if (a.mode === 'pause') {
          if (!niveaux || niveaux[nom] > 0) a.attente -= dt;
          if (a.attente <= 0) {
            const l = LIEUX[a.salle].pts.filter((p) => Math.hypot(p[0] - a.x, p[1] - a.z) > 0.7);
            a.but = l[Math.floor(Math.random() * l.length)]; a.mode = 'marche';
          }
        } else if (a.mode === 'marche' && marcher(a, dt, a.r.flane)) {
          a.mode = 'pause'; a.attente = a.r.pause[0] + Math.random() * a.r.pause[1];
        }
        a.allure += (a.vise - a.allure) * Math.min(1, dt * 7);
        a.y = LIEUX[a.salle] ? sol(a.salle, a.x, a.z) : 0;
      }
    }
    return { acteurs, maj, remettre, LIEUX };
  }

  window.Acteurs = { creer, LIEUX };
})();
