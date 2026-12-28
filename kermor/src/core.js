// Moteur de « Minuit à Kermor » : règles pures, sans affichage ni son.
// Kermor.create(opts) -> partie ; Kermor.step(partie, dt) -> liste d'événements.
(function (root) {
  'use strict';

  const DUREE = 300; // secondes de la pleine mer à la basse mer

  const SALLES = {
    galerie: 'Galerie des scaphandres',
    hall: 'Hall des visiteurs',
    atelier: 'Atelier de restauration',
    babord: 'Coursive bâbord',
    tunnel: 'Tunnel de verre',
    grotte: 'Grotte des abysses',
    tribord: 'Coursive tribord',
    bassin: 'Grand Bassin',
    conduits: 'Conduits (sonar)',
  };

  // Niveau de chaque pensionnaire (0 = endormi, 20 = sans répit) et vitesse de l'eau.
  const NUITS = [
    { anselme: 5, lison: 0, coquette: 0, gelee: 0, eau: 0.75 },
    { anselme: 6, lison: 7, coquette: 0, gelee: 0, eau: 0.85 },
    { anselme: 8, lison: 7, coquette: 8, gelee: 0, eau: 0.95 },
    { anselme: 9, lison: 9, coquette: 9, gelee: 9, eau: 1.0 },
    { anselme: 12, lison: 11, coquette: 11, gelee: 12, eau: 1.1 },
    { anselme: 16, lison: 15, coquette: 15, gelee: 16, eau: 1.25 },
  ];

  // Consommation, en % de batterie par seconde.
  const CONSO = {
    base: 0.095,
    lampe: 0.05,
    moniteur: 0.09,
    ecoutille: 0.24,
    projecteur: 0.24,
    pompe: 0.26,
  };
  const COUT_VAPEUR = 3.5;
  const RECHARGE_VAPEUR = 11;

  const CHEMIN_ANSELME = ['galerie', 'hall', 'atelier', 'babord', 'porte'];
  const CHEMIN_LISON = ['grotte', 'tunnel', 'tribord', 'seuil'];

  // Générateur pseudo-aléatoire reproductible (mulberry32).
  function alea(graine) {
    let a = graine >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const borne = (x, a, b) => Math.max(a, Math.min(b, x));

  function create(opts) {
    const o = opts || {};
    const nuit = o.nuit || 1;
    const niveaux = Object.assign({}, NUITS[borne(nuit, 1, NUITS.length) - 1], o.niveaux || {});
    return {
      nuit,
      niveaux,
      rnd: alea(o.graine === undefined ? 1 : o.graine),
      t: 0,
      duree: DUREE,
      batterie: 100,
      eau: 8,
      // commandes
      ecoutille: false,
      lampe: true,
      moniteur: false,
      cam: 'galerie',
      projecteur: null, // null | 'g' | 'd'
      pompe: false,
      vapeurPrete: 0,
      regard: 0, // angle en degrés, négatif = bâbord
      panne: false,
      vitre: 0, // fissures pendant la panne
      prochaineFissure: 0,
      fin: null, // null | {gagne:true} | {gagne:false, par:'...'}
      // pensionnaires
      anselme: { i: 0, tic: 5, porte: 0, coup: 0 },
      lison: { i: 0, tic: 6, colere: 0, calme: 0 },
      coquette: { i: 0, tic: 7, grille: 0 },
      gelee: { i: 0, tic: 8, reste: 0, emprise: 0 },
    };
  }

  // Hauteur de la mer (1 = pleine mer, 0 = basse mer).
  const maree = (s) => (1 + Math.cos(Math.PI * borne(s.t / s.duree, 0, 1))) / 2;

  // Les pensionnaires s'enhardissent au milieu de la nuit, puis se calment à peine.
  function niveau(s, nom) {
    const n = s.niveaux[nom] || 0;
    if (n <= 0) return 0;
    const p = s.t / s.duree;
    const plus = p > 0.66 ? 3 : p > 0.33 ? 2 : 0;
    return borne(n + plus, 0, 20);
  }

  function ou(s, nom) {
    if (nom === 'anselme') return CHEMIN_ANSELME[s.anselme.i];
    if (nom === 'lison') return CHEMIN_LISON[s.lison.i];
    if (nom === 'coquette') return s.coquette.i >= 4 ? 'grille' : 'conduit' + s.coquette.i;
    if (nom === 'gelee') return s.gelee.i >= 3 ? 'vitre' : 'bassin' + s.gelee.i;
    return null;
  }

  function appareils(s) {
    if (s.panne) return 0;
    return (s.lampe ? 1 : 0) + (s.moniteur ? 1 : 0) + (s.ecoutille ? 1 : 0) +
      (s.projecteur ? 1 : 0) + (s.pompe ? 1 : 0);
  }

  function consommation(s) {
    let c = CONSO.base;
    if (s.lampe) c += CONSO.lampe;
    if (s.moniteur) c += CONSO.moniteur;
    if (s.ecoutille) c += CONSO.ecoutille;
    if (s.projecteur) c += CONSO.projecteur;
    if (s.pompe) c += CONSO.pompe;
    if (s.eau > 60) c *= 1.35; // l'eau atteint les câbles
    return c;
  }

  function perdre(s, par, ev) {
    if (s.fin) return;
    s.fin = { gagne: false, par };
    ev.push({ type: 'attaque', par });
  }

  // --- commandes du joueur -------------------------------------------------
  function vapeur(s) {
    const ev = [];
    if (s.fin || s.panne) return ev;
    if (s.vapeurPrete > 0) {
      ev.push({ type: 'vapeurVide' });
      return ev;
    }
    s.vapeurPrete = RECHARGE_VAPEUR;
    s.batterie = Math.max(0, s.batterie - COUT_VAPEUR);
    ev.push({ type: 'vapeur' });
    const c = s.coquette;
    if (c.i >= 4) {
      c.i = 0;
      c.tic = 9;
      c.grille = 0;
      ev.push({ type: 'coquetteFuit' });
    } else if (c.i === 3) {
      c.i = 2;
      c.tic = 5;
    }
    return ev;
  }

  // --- avancement ----------------------------------------------------------
  function step(s, dt) {
    const ev = [];
    if (s.fin) return ev;
    s.t += dt;
    if (s.t >= s.duree) {
      s.fin = { gagne: true };
      ev.push({ type: 'basseMer' });
      return ev;
    }
    const r = s.rnd;
    s.vapeurPrete = Math.max(0, s.vapeurPrete - dt);

    // Eau : monte vite à pleine mer, presque plus à basse mer.
    const avant = s.eau;
    s.eau += (0.45 + 0.75 * maree(s)) * s.niveaux.eau * dt;
    if (s.pompe && !s.panne) s.eau -= 6.5 * dt;
    s.eau = borne(s.eau, 0, 100);
    if (avant < 60 && s.eau >= 60) ev.push({ type: 'eauHaute' });
    if (s.pompe && s.eau <= 0) {
      s.pompe = false;
      ev.push({ type: 'pompeSec' });
    }
    if (s.eau >= 100) {
      perdre(s, 'mer', ev);
      return ev;
    }

    // Batterie.
    if (!s.panne) {
      s.batterie -= consommation(s) * dt;
      if (s.batterie <= 0) {
        s.batterie = 0;
        s.panne = true;
        s.lampe = s.moniteur = s.ecoutille = s.pompe = false;
        s.projecteur = null;
        s.prochaineFissure = 4 + r() * 3;
        ev.push({ type: 'panne' });
      }
    } else {
      s.prochaineFissure -= dt;
      if (s.prochaineFissure <= 0) {
        s.vitre++;
        if (s.vitre >= 5) {
          perdre(s, 'mer', ev);
          return ev;
        }
        ev.push({ type: 'fissure', n: s.vitre });
        s.prochaineFissure = 3 + r() * 5;
      }
      return ev; // dans le noir complet, seule la mer agit
    }

    anselme(s, dt, ev);
    if (!s.fin) lison(s, dt, ev);
    if (!s.fin) coquette(s, dt, ev);
    if (!s.fin) gelee(s, dt, ev);
    return ev;
  }

  const regarde = (s, salle) => s.moniteur && s.cam === salle;

  // Anselme fait sa ronde jusqu'à l'écoutille bâbord. Seule l'écoutille l'arrête.
  function anselme(s, dt, ev) {
    const a = s.anselme;
    const n = niveau(s, 'anselme');
    if (!n) return;
    if (CHEMIN_ANSELME[a.i] === 'porte') {
      a.porte -= dt;
      if (s.ecoutille) {
        a.coup += dt;
        if (a.coup > 2.6) {
          a.i = r01(s) < 0.6 ? 0 : 1;
          a.tic = 7;
          a.coup = 0;
          ev.push({ type: 'anselmeRepart' });
        }
      } else {
        if (a.coup > 0) a.coup = 0;
        if (a.porte <= 0) perdre(s, 'anselme', ev);
      }
      return;
    }
    a.tic -= dt;
    if (a.tic > 0) return;
    a.tic = 4.6;
    // La pompe fait du bruit et l'attire ; une caméra braquée le ralentit.
    let chance = (n + (s.pompe ? 4 : 0)) / 20;
    if (regarde(s, CHEMIN_ANSELME[a.i])) chance *= 0.45;
    if (r01(s) >= chance) return;
    if (a.i > 0 && a.i < 3 && r01(s) < 0.14) a.i--;
    else a.i++;
    const lieu = CHEMIN_ANSELME[a.i];
    ev.push({ type: 'anselmeBouge', lieu });
    if (lieu === 'porte') {
      a.porte = borne(9.5 - n * 0.28, 4, 9.5);
      a.coup = 0;
      ev.push({ type: 'anselmePorte' });
    }
  }

  // Lison suit la lumière. Dans le noir, moniteur baissé, elle repart.
  function lison(s, dt, ev) {
    const l = s.lison;
    const n = niveau(s, 'lison');
    if (!n) return;
    if (CHEMIN_LISON[l.i] === 'seuil') {
      const lum = (s.lampe ? 1 : 0) + (s.moniteur ? 0.8 : 0) + (s.projecteur === 'd' ? 1.6 : 0);
      if (lum > 0) {
        l.colere += dt * lum;
        l.calme = Math.max(0, l.calme - dt * 0.6);
      } else {
        l.calme += dt;
      }
      if (l.colere >= borne(9.5 - n * 0.27, 4, 9.5)) perdre(s, 'lison', ev);
      else if (l.calme >= 4 + n * 0.08) {
        l.i = 0;
        l.tic = 9;
        l.colere = l.calme = 0;
        ev.push({ type: 'lisonRepart' });
      }
      return;
    }
    l.tic -= dt;
    if (l.tic > 0) return;
    l.tic = 5.2;
    let chance = n / 20;
    if (!s.lampe && !s.moniteur) chance *= 0.5;
    if (r01(s) >= chance) return;
    l.i++;
    const lieu = CHEMIN_LISON[l.i];
    ev.push({ type: 'lisonBouge', lieu });
    if (lieu === 'seuil') {
      l.colere = l.calme = 0;
      ev.push({ type: 'lisonSeuil' });
    }
  }

  // Coquette rampe dans les conduits. La vapeur la chasse de la grille.
  function coquette(s, dt, ev) {
    const c = s.coquette;
    const n = niveau(s, 'coquette');
    if (!n) return;
    if (c.i >= 4) {
      c.grille -= dt;
      if (c.grille <= 0) perdre(s, 'coquette', ev);
      return;
    }
    c.tic -= dt;
    if (c.tic > 0) return;
    c.tic = 5.6;
    if (r01(s) >= n / 20) return;
    c.i++;
    ev.push({ type: 'coquetteBouge', i: c.i });
    if (c.i >= 4) {
      c.grille = borne(10.5 - n * 0.25, 5, 10.5);
      ev.push({ type: 'coquetteGrille' });
    }
  }

  // Dame Gelée se colle au hublot. Son éclat hypnotise qui la regarde.
  function gelee(s, dt, ev) {
    const g = s.gelee;
    const n = niveau(s, 'gelee');
    const face = !s.moniteur && Math.abs(s.regard) < 30;
    if (g.i >= 3 && face) {
      g.emprise += dt / borne(4.4 - n * 0.09, 2.2, 4.4);
      if (g.emprise >= 1) {
        perdre(s, 'gelee', ev);
        return;
      }
    } else {
      g.emprise = Math.max(0, g.emprise - dt * 0.35);
    }
    if (!n) return;
    if (g.i >= 3) {
      g.reste -= dt;
      if (g.reste <= 0) {
        g.i = 0;
        g.tic = 9;
        ev.push({ type: 'geleeRepart' });
      }
      return;
    }
    g.tic -= dt;
    if (g.tic > 0) return;
    g.tic = 6;
    if (r01(s) >= n / 20) return;
    g.i++;
    ev.push({ type: 'geleeBouge', i: g.i });
    if (g.i >= 3) {
      g.reste = 8 + n * 0.25;
      ev.push({ type: 'geleeVitre' });
    }
  }

  function r01(s) {
    return s.rnd();
  }

  // Basculer une commande ; renvoie true si elle a pris effet.
  function bascule(s, nom) {
    if (s.fin || s.panne) return false;
    if (nom === 'ecoutille' || nom === 'lampe' || nom === 'moniteur' || nom === 'pompe') {
      if (nom === 'pompe' && !s.pompe && s.eau <= 1) return false;
      s[nom] = !s[nom];
      if (nom === 'moniteur' && s.moniteur) s.projecteur = null;
      return true;
    }
    return false;
  }

  function projeter(s, cote) {
    if (s.fin || s.panne || s.moniteur) cote = null;
    s.projecteur = cote;
  }

  root.Kermor = {
    DUREE, SALLES, NUITS, CONSO, RECHARGE_VAPEUR,
    create, step, bascule, projeter, vapeur, maree, niveau, ou, appareils, consommation,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.Kermor;
})(typeof globalThis !== 'undefined' ? globalThis : this);
