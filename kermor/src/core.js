// Moteur de « Minuit à Kermor » : règles pures, sans affichage ni son.
// Kermor.create(opts) -> partie ; Kermor.step(partie, dt) -> liste d'événements.
(function (root) {
  'use strict';

  const DUREE = 240; // secondes de la pleine mer à la basse mer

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
    jetee: 'La jetée',
  };

  // Les quatre scaphandriers de la galerie. Ils sortent à tour de rôle : jamais
  // deux fois de suite le même, et parfois deux à la fois.
  const EQUIPE = ['anselme', 'odile', 'firmin', 'barnabe'];

  // Niveau de chaque pensionnaire (0 = endormi, 20 = sans répit) et vitesse de l'eau.
  // « galerie » vaut pour les quatre scaphandriers.
  const NUITS = [
    { galerie: 5, lison: 0, coquette: 0, gelee: 0, eau: 0.94 },
    { galerie: 6, lison: 6, coquette: 0, gelee: 0, eau: 1.06 },
    { galerie: 7, lison: 7, coquette: 8, gelee: 0, eau: 1.15 },
    { galerie: 8, lison: 8, coquette: 9, gelee: 8, eau: 1.25 },
    { galerie: 12, lison: 11, coquette: 13, gelee: 12, eau: 1.38 },
    { galerie: 16, lison: 15, coquette: 17, gelee: 17, eau: 1.56 },
  ];

  // Consommation, en % de batterie par seconde.
  const CONSO = {
    base: 0.11,
    lampe: 0.055,
    moniteur: 0.1,
    ecoutille: 0.24,
    projecteur: 0.24,
    pompe: 0.3,
    vapeur: 0.7,
  };

  // --- système de tics ------------------------------------------------------
  // Chaque pensionnaire a son propre métronome. À chaque tic, il lance un dé à
  // vingt faces : si le résultat ne dépasse pas son niveau, il se déplace vers
  // une salle voisine tirée au sort (avec un flair plus ou moins sûr).
  const TICS = { galerie: 3.9, plongeur: 4, lison: 4.5, coquette: 4.9, gelee: 5.2 };

  const VOISINS = {
    galerie: ['hall'],
    hall: ['galerie', 'atelier', 'tunnel'],
    atelier: ['hall', 'babord'],
    babord: ['atelier', 'porte'],
    tunnel: ['hall', 'grotte', 'tribord'],
    grotte: ['tunnel'],
    tribord: ['tunnel', 'seuil'],
  };
  // Distance à la cabine, qui délimite aussi le territoire de chacun.
  const PISTES = {
    galerie: { porte: 0, babord: 1, atelier: 2, hall: 3, galerie: 4, tunnel: 4 },
    lison: { seuil: 0, tribord: 1, tunnel: 2, grotte: 3, hall: 3 },
  };
  // Réseau des conduits : 0 = atelier, 4 = grille de la cabine, 5 et 6 = culs-de-sac.
  const CONDUITS = { 0: [1], 1: [0, 2, 5], 2: [1, 3, 6], 3: [2, 4], 5: [1], 6: [2] };
  const LOIN = { 0: 4, 1: 3, 2: 2, 3: 1, 4: 0, 5: 4, 6: 3 };

  // Vapeur : une réserve de pression qu'on vide en maintenant la commande.
  const VAPEUR = { fuite: 19, recharge: 7.5, seuil: 25 };

  // À l'écoutille ouverte, un scaphandrier attend d'abord sur le seuil, puis se
  // penche dans la cabine : ENTREE secondes pour lui fermer la porte au nez.
  const ENTREE = 2.8;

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

  const plongeur = (nom) => ({ nom, lieu: 'galerie', eveil: false, tic: TICS.plongeur, de: 0, porte: 0, entre: 0, penche: false, coup: 0, exige: 0, frappes: 0 });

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
      vapeur: false,
      pression: 100,
      bloquee: false, // réserve vidée : attendre qu'elle remonte
      regard: 0, // angle en degrés, négatif = bâbord
      panne: false,
      vitre: 0, // fissures pendant la panne
      prochaineFissure: 0,
      fin: null, // null | {gagne:true} | {gagne:false, par:'...'}
      // pensionnaires
      equipe: EQUIPE.map(plongeur),
      galerie: { tic: TICS.galerie, de: 0, dernier: o.dernier || null }, // dernier sorti
      lison: { lieu: 'grotte', tic: TICS.lison, de: 0, colere: 0, calme: 0, exige: 0 },
      coquette: { noeud: 0, tic: TICS.coquette, de: 0, grille: 0, brulure: 0, exige: 0 },
      gelee: { i: 0, tic: TICS.gelee, de: 0, reste: 0, emprise: 0 },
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
    if (EQUIPE.includes(nom)) return s.equipe[EQUIPE.indexOf(nom)].lieu;
    if (nom === 'lison') return s.lison.lieu;
    if (nom === 'coquette') return s.coquette.noeud === 4 ? 'grille' : s.coquette.noeud === 0 ? 'atelier' : 'conduit' + s.coquette.noeud;
    if (nom === 'gelee') return s.gelee.i >= 3 ? 'vitre' : 'bassin' + s.gelee.i;
    return null;
  }

  // Le tic : renvoie true si le pensionnaire a le droit de bouger.
  function tic(s, nom, dt, malus, qui) {
    const m = qui || s[nom];
    m.tic -= dt;
    if (m.tic > 0) return false;
    m.tic += qui ? TICS.plongeur : TICS[nom];
    m.de = 1 + Math.floor(s.rnd() * 20);
    return m.de <= niveau(s, nom) - (malus || 0);
  }

  // Choisit une issue au hasard ; le flair (0..1) la rapproche de la cabine.
  function choisir(s, issues, distance, flair) {
    const l = issues.filter((x) => distance[x] !== undefined);
    if (s.rnd() < flair) return l.reduce((a, b) => (distance[b] < distance[a] ? b : a));
    return l[Math.floor(s.rnd() * l.length)];
  }
  const flair = (n) => borne(0.34 + n * 0.022, 0, 0.78);
  // Tirage pondéré : [[valeur, poids], ...]
  function tirer(s, l) {
    let x = s.rnd() * l.reduce((t, q) => t + q[1], 0);
    for (const [v, p] of l) if ((x -= p) < 0) return v;
    return l[0][0];
  }

  function appareils(s) {
    if (s.panne) return 0;
    return (s.lampe ? 1 : 0) + (s.moniteur ? 1 : 0) + (s.ecoutille ? 1 : 0) +
      (s.projecteur ? 1 : 0) + (s.pompe ? 1 : 0) + (s.vapeur ? 1 : 0);
  }

  function consommation(s) {
    let c = CONSO.base;
    if (s.lampe) c += CONSO.lampe;
    if (s.moniteur) c += CONSO.moniteur;
    if (s.ecoutille) c += CONSO.ecoutille;
    if (s.projecteur) c += CONSO.projecteur;
    if (s.pompe) c += CONSO.pompe;
    if (s.vapeur) c += CONSO.vapeur;
    if (s.eau > 60) c *= 1.35; // l'eau atteint les câbles
    return c;
  }

  function perdre(s, par, ev) {
    if (s.fin) return;
    s.fin = { gagne: false, par };
    ev.push({ type: 'attaque', par });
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

    // Pression de vapeur.
    if (s.vapeur && (s.panne || s.bloquee)) s.vapeur = false;
    if (s.vapeur) {
      s.pression -= VAPEUR.fuite * dt;
      if (s.pression <= 0) {
        s.pression = 0;
        s.vapeur = false;
        s.bloquee = true;
        ev.push({ type: 'pressionVide' });
      }
    } else if (!s.panne) {
      s.pression = Math.min(100, s.pression + VAPEUR.recharge * dt);
      if (s.bloquee && s.pression >= VAPEUR.seuil) s.bloquee = false;
    }

    // Eau : monte vite à pleine mer, presque plus à basse mer.
    const avant = s.eau;
    s.eau += (0.45 + 0.75 * maree(s)) * s.niveaux.eau * dt;
    if (s.pompe && !s.panne) s.eau -= 8 * dt;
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
        s.lampe = s.moniteur = s.ecoutille = s.pompe = s.vapeur = false;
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

    galerie(s, dt, ev);
    for (const a of s.equipe) if (!s.fin && a.eveil) ronde(s, a, dt, ev);
    if (!s.fin) lison(s, dt, ev);
    if (!s.fin) coquette(s, dt, ev);
    if (!s.fin) gelee(s, dt, ev);
    return ev;
  }

  const regarde = (s, salle) => s.moniteur && s.cam === salle;

  // La galerie a son propre tic : s'il tombe bien, quelqu'un descend de son socle.
  // Jamais celui qui est sorti juste avant. Le second a plus de mal à se décider.
  const dehors = (s) => s.equipe.filter((a) => a.eveil);
  function galerie(s, dt, ev) {
    const n = niveau(s, 'galerie'), k = dehors(s).length;
    if (!n || k >= 2) return;
    if (!tic(s, 'galerie', dt, (k ? n * 0.35 : -5) + (regarde(s, 'galerie') ? 3 : 0))) return;
    const l = s.equipe.filter((a) => !a.eveil && a.nom !== s.galerie.dernier);
    if (!l.length) return;
    const a = l[Math.floor(s.rnd() * l.length)];
    a.eveil = true;
    a.tic = TICS.plongeur;
    s.galerie.dernier = a.nom;
    ev.push({ type: 'plongeurEveil', nom: a.nom });
  }

  // Un scaphandrier fait sa ronde au hasard des salles. Seule l'écoutille l'arrête,
  // et il s'acharne : elle doit rester fermée jusqu'à ce que ses pas s'éloignent.
  function ronde(s, a, dt, ev) {
    const n = niveau(s, 'galerie'), nom = a.nom;
    if (a.lieu === 'porte') {
      if (s.ecoutille) {
        a.penche = false;
        a.entre = Math.min(ENTREE, a.entre + dt * 0.4); // pas de délai neuf à chaque claquement
        a.coup += dt;
        if (Math.floor(a.coup / 1.6) > a.frappes) {
          a.frappes++;
          ev.push({ type: 'plongeurFrappe', nom, n: a.frappes });
        }
        if (a.coup >= a.exige) {
          a.lieu = tirer(s, [['babord', 0.15], ['atelier', 0.35], ['hall', 0.2], ['galerie', 0.3]]);
          a.tic = TICS.plongeur;
          ev.push({ type: 'plongeurRepart', nom, lieu: a.lieu });
          if (a.lieu === 'galerie') dormir(a, ev);
        }
      } else {
        if (a.coup > 0) {
          // rouvrir trop tôt : il est toujours là, et il n'attend presque plus
          a.porte = Math.min(a.porte, 1.6);
          a.coup = Math.max(0, a.coup - dt * 0.6);
          a.frappes = Math.floor(a.coup / 1.6);
        }
        if (a.porte > 0) a.porte -= dt;
        else {
          if (!a.penche) {
            a.penche = true;
            ev.push({ type: 'plongeurEntre', nom });
          }
          a.entre -= dt;
          if (a.entre <= 0) perdre(s, nom, ev);
        }
      }
      return;
    }
    // Une caméra braquée le gêne, le bruit de la pompe l'attire.
    const malus = (regarde(s, a.lieu) ? n * 0.5 : 0) - (s.pompe ? 4 : 0);
    if (!tic(s, 'galerie', dt, malus, a)) return;
    const de = a.lieu;
    a.lieu = choisir(s, VOISINS[de], PISTES.galerie, flair(n) + (s.pompe ? 0.15 : 0));
    ev.push({ type: 'plongeurBouge', nom, de, lieu: a.lieu });
    if (a.lieu === 'galerie') dormir(a, ev);
    if (a.lieu === 'porte') {
      a.porte = borne(11 - n * 0.26, 5.6, 11);
      a.entre = ENTREE;
      a.penche = false;
      a.coup = a.frappes = 0;
      a.exige = 4 + n * 0.15 + s.rnd() * 2.4;
      ev.push({ type: 'plongeurPorte', nom });
    }
  }
  // De retour sur son socle, il se fige : la prochaine sortie sera pour un autre.
  function dormir(a, ev) {
    a.eveil = false;
    ev.push({ type: 'plongeurDort', nom: a.nom });
  }

  // Lison suit la lumière. La moindre lueur efface tout le noir déjà accumulé.
  function lison(s, dt, ev) {
    const l = s.lison;
    const n = niveau(s, 'lison');
    if (!n) return;
    if (l.lieu === 'seuil') {
      const lum = (s.lampe ? 1 : 0) + (s.moniteur ? 0.8 : 0) + (s.projecteur === 'd' ? 1.6 : 0);
      if (lum > 0) {
        l.colere += dt * lum;
        l.calme = 0;
      } else {
        l.calme += dt;
      }
      if (l.colere >= borne(9.5 - n * 0.25, 4.4, 9.5)) perdre(s, 'lison', ev);
      else if (l.calme >= l.exige) {
        l.lieu = tirer(s, [['tribord', 0.2], ['tunnel', 0.5], ['grotte', 0.3]]);
        l.tic = TICS.lison;
        l.colere = l.calme = 0;
        ev.push({ type: 'lisonRepart', lieu: l.lieu });
      }
      return;
    }
    const malus = !s.lampe && !s.moniteur ? n * 0.4 : 0;
    if (!tic(s, 'lison', dt, malus)) return;
    const de = l.lieu;
    l.lieu = choisir(s, VOISINS[de], PISTES.lison, flair(n));
    ev.push({ type: 'lisonBouge', de, lieu: l.lieu });
    if (l.lieu === 'seuil') {
      l.colere = l.calme = 0;
      l.exige = 5.6 + n * 0.16 + s.rnd() * 2.5;
      ev.push({ type: 'lisonSeuil' });
    }
  }

  // Coquette rampe au hasard des conduits. Accrochée à la grille, elle ne lâche
  // que si la vapeur est maintenue assez longtemps.
  function coquette(s, dt, ev) {
    const c = s.coquette;
    const n = niveau(s, 'coquette');
    if (!n) return;
    if (c.noeud === 4) {
      if (s.vapeur) c.brulure += dt;
      else c.brulure = Math.max(0, c.brulure - dt * 0.6);
      c.grille -= dt * (s.vapeur ? 0.3 : 1);
      if (c.brulure >= c.exige) {
        c.noeud = tirer(s, [[3, 0.12], [2, 0.33], [6, 0.25], [1, 0.3]]);
        c.tic = TICS.coquette;
        c.brulure = 0;
        ev.push({ type: 'coquetteFuit' });
      } else if (c.grille <= 0) perdre(s, 'coquette', ev);
      return;
    }
    if (!tic(s, 'coquette', dt, 0)) return;
    c.noeud = choisir(s, CONDUITS[c.noeud], LOIN, flair(n));
    ev.push({ type: 'coquetteBouge', noeud: c.noeud });
    if (c.noeud === 4) {
      c.grille = borne(11 - n * 0.24, 5.6, 11);
      c.brulure = 0;
      c.exige = 1.7 + n * 0.06 + s.rnd() * 0.5;
      ev.push({ type: 'coquetteGrille' });
    }
  }

  // Dame Gelée dérive entre le fond et le hublot. Son éclat hypnotise, et
  // chaque regard la retient.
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
      g.emprise = Math.max(0, g.emprise - dt * 0.3);
    }
    if (!n) return;
    if (g.i >= 3) {
      if (!face) g.reste -= dt;
      if (g.reste <= 0) {
        g.i = s.rnd() < 0.5 ? 0 : 1;
        g.tic = TICS.gelee;
        ev.push({ type: 'geleeRepart' });
      }
      return;
    }
    if (!tic(s, 'gelee', dt, 0)) return;
    if (g.i > 0 && s.rnd() > flair(n) + 0.25) g.i--;
    else g.i++;
    ev.push({ type: 'geleeBouge', i: g.i });
    if (g.i >= 3) {
      g.reste = 8.5 + n * 0.32 + s.rnd() * 3;
      ev.push({ type: 'geleeVitre' });
    }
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

  // Commande maintenue : renvoie true si la vapeur sort.
  function purger(s, tenue) {
    s.vapeur = !!tenue && !s.fin && !s.panne && !s.bloquee && s.pression > 0;
    return s.vapeur;
  }

  root.Kermor = {
    DUREE, SALLES, EQUIPE, ENTREE, NUITS, CONSO, TICS, VOISINS, CONDUITS, VAPEUR,
    create, step, bascule, projeter, purger, maree, niveau, ou, dehors, appareils, consommation,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.Kermor;
})(typeof globalThis !== 'undefined' ? globalThis : this);
