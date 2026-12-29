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

  // Les trois scaphandriers de la galerie. Ils sortent à tour de rôle : jamais
  // deux fois de suite le même, et parfois deux à la fois.
  const EQUIPE = ['anselme', 'odile', 'firmin'];
  const MAXI = 4; // gardiens au plus dans la cabine

  // Niveau de chaque pensionnaire (0 = endormi, 20 = sans répit) et vitesse de l'eau.
  // « galerie » vaut pour les trois scaphandriers.
  const NUITS = [
    { galerie: 5, vive: 3, lison: 0, coquette: 0, gelee: 0, eau: 0.94 },
    { galerie: 6, vive: 5, lison: 6, coquette: 0, gelee: 0, eau: 1.06 },
    { galerie: 7, vive: 6, lison: 7, coquette: 8, gelee: 0, eau: 1.15 },
    { galerie: 8, vive: 7, lison: 8, coquette: 9, gelee: 8, eau: 1.25 },
    { galerie: 12, vive: 10, lison: 11, coquette: 13, gelee: 12, eau: 1.38 },
    { galerie: 16, vive: 14, lison: 15, coquette: 17, gelee: 17, eau: 1.56 },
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
  const TICS = { galerie: 3.9, plongeur: 4, lison: 4.5, coquette: 4.9, gelee: 5.2, vive: 4.8 };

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

  // La Vive, seule dans le quatrième tube. À chaque tic réussi, son eau baisse d'un
  // cran ; au dernier, la vitre éclate et elle court d'une traite jusqu'à bâbord.
  const VIVE = {
    crans: 5,
    trajet: [['galerie', 0.24], ['hall', 0.46], ['atelier', 0.64], ['babord', 0.86], ['porte', 1.01]],
    duree: (n) => borne(8 - n * 0.14, 5.2, 8),
  };

  // Signal des caméras : il faiblit sans prévenir, puis s'éteint en CHUTE secondes.
  // Une touche sur l'ordinateur du fond le rétablit.
  const SIGNAL = { chute: 13, attente: [58, 50, 45, 41, 36, 31] };

  // Un gardien à terre se relève si un autre reste RELEVE secondes près de lui.
  const RELEVE = 3.6;
  // Où frappe chaque pensionnaire : le gardien le plus proche est pris.
  const ENTREES = { porte: [-3.4, -0.45], seuil: [3.4, -0.45], grille: [0.95, -1.15] };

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

  const gardien = (j, i) => ({ id: j.id === undefined ? i : j.id, nom: j.nom || 'yann', x: 0, z: 0, yaw: 0, pit: 0, pas: 0, debout: true, moniteur: false, face: false, projo: null, vapeur: false, aide: null, emprise: 0, releve: 0, chutes: 0 });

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
      attente: !!o.attente, // tant que la cloche n'a pas sonné, rien ne bouge
      joueurs: (o.joueurs || [{}]).slice(0, MAXI).map(gardien),
      batterie: 100,
      eau: 8,
      // commandes
      ecoutille: false,
      lampe: true,
      moniteur: false, // vrai dès qu'un gardien est assis au moniteur
      cam: 'galerie',
      signal: { k: 1, panne: false, proch: 0 },
      projG: false,
      projD: false,
      pompe: false,
      vapeur: false,
      pression: 100,
      bloquee: false, // réserve vidée : attendre qu'elle remonte
      panne: false,
      vitre: 0, // fissures pendant la panne
      prochaineFissure: 0,
      fin: null, // null | {gagne:true} | {gagne:false, par:'...'}
      // pensionnaires
      equipe: EQUIPE.map(plongeur),
      galerie: { tic: TICS.galerie, de: 0, dernier: o.dernier || null }, // dernier sorti
      vive: { i: 0, tic: TICS.vive, de: 0, course: 0, duree: 0, coups: 0 },
      lison: { lieu: 'grotte', tic: TICS.lison, de: 0, colere: 0, calme: 0, exige: 0 },
      coquette: { noeud: 0, tic: TICS.coquette, de: 0, grille: 0, brulure: 0, exige: 0 },
      gelee: { i: 0, tic: TICS.gelee, de: 0, reste: 0, emprise: 0 },
    };
  }

  // --- gardiens ---------------------------------------------------------------
  const joueur = (s, id) => s.joueurs.find((j) => j.id === id) || null;
  const debout = (s) => s.joueurs.filter((j) => j.debout);
  function ajouter(s, j) {
    if (s.joueurs.length >= MAXI || joueur(s, j.id)) return null;
    const g = gardien(j, s.joueurs.length);
    s.joueurs.push(g);
    return g;
  }
  function retirer(s, id) {
    s.joueurs = s.joueurs.filter((j) => j.id !== id);
    for (const j of s.joueurs) if (j.aide === id) j.aide = null;
    suivre(s);
  }
  // Une seule chaise devant le moniteur.
  function asseoir(s, id, oui) {
    const j = joueur(s, id);
    if (!j || s.fin) return false;
    if (oui && (s.panne || !j.debout || s.joueurs.some((q) => q !== j && q.moniteur))) return false;
    j.moniteur = !!oui;
    if (oui) { j.projo = null; j.vapeur = false; j.aide = null; }
    suivre(s);
    return true;
  }
  // Ce que les gardiens tiennent en main décide de l'état des appareils.
  function suivre(s) {
    const l = s.panne || s.fin ? [] : debout(s);
    s.moniteur = l.some((j) => j.moniteur);
    s.projG = l.some((j) => j.projo === 'g' && !j.moniteur);
    s.projD = l.some((j) => j.projo === 'd' && !j.moniteur);
    s.vapeur = l.some((j) => j.vapeur && !j.moniteur) && !s.bloquee && s.pression > 0;
  }
  // La cloche lance la veille.
  function sonner(s) {
    if (!s.attente || s.fin) return false;
    s.attente = false;
    s.batterie = s.pression = 100;
    s.signal.proch = attenteSignal(s) * 0.85;
    return true;
  }
  const attenteSignal = (s) => SIGNAL.attente[borne(s.nuit, 1, 6) - 1] * (0.7 + s.rnd() * 0.6);
  // Une touche sur l'ordinateur : renvoie true si le signal en avait besoin.
  function retablir(s) {
    if (s.fin || s.panne || !s.signal.panne) return false;
    s.signal = { k: 1, panne: false, proch: attenteSignal(s) };
    return true;
  }

  // Hauteur de la mer (1 = pleine mer, 0 = basse mer).
  const maree = (s) => (1 + Math.cos(Math.PI * borne(s.t / s.duree, 0, 1))) / 2;

  // Les pensionnaires s'enhardissent au milieu de la nuit, puis se calment à peine.
  function niveau(s, nom) {
    const n = s.niveaux[nom] || 0;
    if (n <= 0) return 0;
    const p = s.t / s.duree;
    const plus = (p > 0.66 ? 3 : p > 0.33 ? 2 : 0) + (s.joueurs.length - 1); // plus on est nombreux, plus ils sortent
    return borne(n + plus, 0, 20);
  }

  function ou(s, nom) {
    if (EQUIPE.includes(nom)) return s.equipe[EQUIPE.indexOf(nom)].lieu;
    if (nom === 'vive') return s.vive.course > 0 ? VIVE.trajet.find((q) => avance(s) < q[1])[0] : 'tube';
    if (nom === 'lison') return s.lison.lieu;
    if (nom === 'coquette') return s.coquette.noeud === 4 ? 'grille' : s.coquette.noeud === 0 ? 'atelier' : 'conduit' + s.coquette.noeud;
    if (nom === 'gelee') return s.gelee.i >= 3 ? 'vitre' : 'bassin' + s.gelee.i;
    return null;
  }

  const avance = (s) => (s.vive.course > 0 ? borne(1 - s.vive.course / s.vive.duree, 0, 1) : 0);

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
      (s.projG ? 1 : 0) + (s.projD ? 1 : 0) + (s.pompe ? 1 : 0) + (s.vapeur ? 1 : 0);
  }

  function consommation(s) {
    let c = CONSO.base;
    if (s.lampe) c += CONSO.lampe;
    if (s.moniteur) c += CONSO.moniteur;
    if (s.ecoutille) c += CONSO.ecoutille;
    if (s.projG) c += CONSO.projecteur;
    if (s.projD) c += CONSO.projecteur;
    if (s.pompe) c += CONSO.pompe;
    if (s.vapeur) c += CONSO.vapeur;
    if (s.eau > 60) c *= 1.35; // l'eau atteint les câbles
    return c;
  }

  // Quelqu'un est pris. Tant qu'il reste un gardien debout, la veille continue.
  function perdre(s, par, ev, entree, qui) {
    if (s.fin) return;
    const l = debout(s);
    if (par === 'mer' || !l.length) {
      s.fin = { gagne: false, par };
      ev.push({ type: 'attaque', par, id: null });
      return;
    }
    const e = ENTREES[entree] || [0, 0];
    const v = qui || l.reduce((a, b) => (Math.hypot(b.x - e[0], b.z - e[1]) < Math.hypot(a.x - e[0], a.z - e[1]) ? b : a));
    Object.assign(v, { debout: false, moniteur: false, projo: null, vapeur: false, aide: null, emprise: 0, releve: 0 });
    v.chutes++;
    suivre(s);
    if (!debout(s).length) {
      s.fin = { gagne: false, par };
      ev.push({ type: 'attaque', par, id: v.id });
      return;
    }
    ev.push({ type: 'attaque', par, id: v.id, survie: true });
    // servi, il s'en retourne
    if (EQUIPE.includes(par)) {
      const a = s.equipe[EQUIPE.indexOf(par)];
      Object.assign(a, { lieu: 'atelier', tic: TICS.plongeur * 1.6, porte: 0, penche: false, coup: 0, frappes: 0 });
      ev.push({ type: 'plongeurRepart', nom: par, lieu: a.lieu });
    } else if (par === 'vive') Object.assign(s.vive, { i: 0, course: 0, tic: TICS.vive * 2 });
    else if (par === 'lison') Object.assign(s.lison, { lieu: 'tunnel', tic: TICS.lison * 2, colere: 0, calme: 0 });
    else if (par === 'coquette') Object.assign(s.coquette, { noeud: 1, tic: TICS.coquette * 2, brulure: 0 });
    else if (par === 'gelee') Object.assign(s.gelee, { i: 0, tic: TICS.gelee * 2 });
  }

  // Se relever à plusieurs.
  function secourir(s, dt, ev) {
    for (const v of s.joueurs) {
      if (v.debout) continue;
      const n = s.joueurs.filter((j) => j.debout && j.aide === v.id).length;
      v.releve = borne(v.releve + (n ? (dt * n) / RELEVE : -dt * 0.2), 0, 1);
      if (v.releve >= 1) {
        v.debout = true;
        v.releve = 0;
        for (const j of s.joueurs) if (j.aide === v.id) j.aide = null;
        ev.push({ type: 'releve', id: v.id });
      }
    }
  }

  // --- avancement ----------------------------------------------------------
  function step(s, dt) {
    const ev = [];
    if (s.fin) return ev;
    suivre(s);
    if (s.attente) return ev;
    if (s.joueurs.length && !debout(s).length) { // le dernier gardien debout est parti
      perdre(s, 'mer', ev);
      return ev;
    }
    secourir(s, dt, ev);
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
        for (const j of s.joueurs) j.vapeur = false;
        ev.push({ type: 'pressionVide' });
      }
    } else if (!s.panne) {
      s.pression = Math.min(100, s.pression + VAPEUR.recharge * dt);
      if (s.bloquee && s.pression >= VAPEUR.seuil) s.bloquee = false;
    }

    // Eau : monte vite à pleine mer, presque plus à basse mer.
    const avant = s.eau;
    s.eau += (0.45 + 0.75 * maree(s)) * s.niveaux.eau * (1 + 0.06 * (s.joueurs.length - 1)) * dt;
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
        s.lampe = s.ecoutille = s.pompe = false;
        for (const j of s.joueurs) Object.assign(j, { moniteur: false, projo: null, vapeur: false });
        suivre(s);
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

    signal(s, dt, ev);
    galerie(s, dt, ev);
    if (!s.fin) vive(s, dt, ev);
    for (const a of s.equipe) if (!s.fin && a.eveil) ronde(s, a, dt, ev);
    if (!s.fin) lison(s, dt, ev);
    if (!s.fin) coquette(s, dt, ev);
    if (!s.fin) gelee(s, dt, ev);
    return ev;
  }

  // Une caméra ne gêne personne si son image est noire.
  const regarde = (s, salle) => s.moniteur && s.cam === salle && s.signal.k > 0.2;

  function signal(s, dt, ev) {
    const g = s.signal;
    if (!g.panne) {
      g.proch -= dt;
      if (g.proch <= 0) {
        g.panne = true;
        ev.push({ type: 'signalFaiblit' });
      }
    } else if (g.k > 0) {
      g.k = Math.max(0, g.k - dt / SIGNAL.chute);
      if (g.k === 0) ev.push({ type: 'signalPerdu' });
    }
  }

  function vive(s, dt, ev) {
    const v = s.vive, n = niveau(s, 'vive');
    if (v.course > 0) {
      const avant = ou(s, 'vive');
      v.course -= dt;
      if (v.course > 0) {
        const lieu = ou(s, 'vive');
        if (lieu !== avant) ev.push({ type: 'vivePasse', de: avant, lieu });
        return;
      }
      v.course = 0;
      if (s.ecoutille) {
        // elle s'écrase sur l'acier : l'eau de sa combinaison gicle par le joint
        v.coups++;
        v.i = 0;
        v.tic = TICS.vive * 1.5;
        s.eau = borne(s.eau + 3 + 2 * Math.min(4, v.coups), 0, 99);
        ev.push({ type: 'viveCogne', n: v.coups });
      } else perdre(s, 'vive', ev, 'porte');
      return;
    }
    if (!n) return;
    // la regarder la fige presque ; la pompe l'énerve
    if (!tic(s, 'vive', dt, (regarde(s, 'galerie') ? 3 + n * 0.6 : 0) - (s.pompe ? 2 : 0))) return;
    v.i++;
    if (v.i < VIVE.crans) {
      ev.push({ type: 'viveBouge', i: v.i });
      return;
    }
    v.i = VIVE.crans;
    v.duree = v.course = VIVE.duree(n);
    ev.push({ type: 'viveSort', duree: v.duree });
  }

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
          if (a.entre <= 0) perdre(s, nom, ev, 'porte');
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
      const lum = (s.lampe ? 1 : 0) + (s.moniteur ? 0.8 : 0) + (s.projD ? 1.6 : 0);
      if (lum > 0) {
        l.colere += dt * lum;
        l.calme = 0;
      } else {
        l.calme += dt;
      }
      if (l.colere >= borne(13.5 - n * 0.28, 7.6, 13.5)) perdre(s, 'lison', ev, 'seuil');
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
      l.exige = 5 + n * 0.12 + s.rnd() * 2.2;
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
      } else if (c.grille <= 0) perdre(s, 'coquette', ev, 'grille');
      return;
    }
    if (!tic(s, 'coquette', dt, 0)) return;
    c.noeud = choisir(s, CONDUITS[c.noeud], LOIN, flair(n));
    ev.push({ type: 'coquetteBouge', noeud: c.noeud });
    if (c.noeud === 4) {
      c.grille = borne(15 - n * 0.27, 8.6, 15);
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
    let face = false;
    for (const j of debout(s)) {
      if (g.i >= 3 && j.face && !j.moniteur) {
        face = true;
        j.emprise += dt / borne(4.4 - n * 0.09, 2.2, 4.4);
        if (j.emprise >= 1) {
          perdre(s, 'gelee', ev, null, j);
          return;
        }
      } else j.emprise = Math.max(0, j.emprise - dt * 0.3);
    }
    g.emprise = s.joueurs.reduce((m, j) => Math.max(m, j.emprise), 0);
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
    if (s.fin || s.panne || !['ecoutille', 'lampe', 'pompe'].includes(nom)) return false;
    if (nom === 'pompe' && !s.pompe && s.eau <= 1) return false;
    s[nom] = !s[nom];
    return true;
  }

  // Ce qu'un gardien a en main : { projo: 'g' | 'd' | null, vapeur, aide: id | null }
  function tenir(s, id, o) {
    const j = joueur(s, id);
    if (!j) return false;
    const libre = j.debout && !j.moniteur && !s.fin;
    if ('projo' in o) j.projo = libre && !s.panne && (o.projo === 'g' || o.projo === 'd') ? o.projo : null;
    if ('vapeur' in o) j.vapeur = !!(libre && !s.panne && o.vapeur && !s.bloquee);
    if ('aide' in o) { const v = joueur(s, o.aide); j.aide = libre && v && !v.debout && v !== j ? v.id : null; }
    suivre(s);
    return true;
  }

  // Copie transmissible aux autres gardiens (sans le tirage au sort).
  function photo(s) {
    const o = Object.assign({}, s);
    delete o.rnd;
    return o;
  }

  root.Kermor = {
    DUREE, SALLES, EQUIPE, MAXI, ENTREE, NUITS, CONSO, TICS, VOISINS, CONDUITS, VAPEUR, VIVE, SIGNAL, RELEVE,
    create, step, bascule, tenir, asseoir, sonner, retablir, ajouter, retirer, joueur, debout, photo,
    maree, niveau, ou, avance, dehors, appareils, consommation,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.Kermor;
})(typeof globalThis !== 'undefined' ? globalThis : this);
