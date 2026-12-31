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
  // « galerie » vaut pour les trois scaphandriers ; « gene » règle les caprices du générateur,
  // « etoile » l'appétit des étoiles de mer pour les objectifs des caméras.
  const NUITS = [
    { galerie: 5, vive: 3, lison: 0, coquette: 0, gelee: 0, octave: 0, gene: 6, etoile: 5, eau: 0.94 },
    { galerie: 6, vive: 5, lison: 6, coquette: 0, gelee: 0, octave: 4, gene: 9, etoile: 6, eau: 1.06 },
    { galerie: 7, vive: 6, lison: 7, coquette: 7, gelee: 0, octave: 5, gene: 10, etoile: 8, eau: 1.15 },
    { galerie: 8, vive: 7, lison: 8, coquette: 8, gelee: 8, octave: 5, gene: 10, etoile: 9, eau: 1.25 },
    { galerie: 12, vive: 10, lison: 11, coquette: 12, gelee: 12, octave: 6, gene: 10, etoile: 11, eau: 1.36 },
    { galerie: 16, vive: 14, lison: 15, coquette: 16, gelee: 17, octave: 4, gene: 8, etoile: 12, eau: 1.4 },
  ];

  // Consommation, en % de batterie par seconde.
  const CONSO = {
    base: 0.09,
    lampe: 0.015,
    moniteur: 0.1,
    ecoutille: 0.36, // le moteur de la porte est ce qui coûte le plus cher
    projecteur: 0.24,
    pompe: 0.3,
    vapeur: 0.7,
    souffle: 0.24, // le compresseur de l'orgue
    secours: 0.15, // en plus, quand le générateur a calé : la batterie porte tout
  };

  // À plusieurs, on se partage les postes : tout se durcit donc dès qu'on est deux, puis
  // d'un poil avec chaque gardien de plus. Seul, rien ne change. Dosé avec l'équipe simulée de test/equipe.js.
  // niveau : en plus sur vingt ; les autres : la part ajoutée (ou retirée, pour les délais).
  const RENFORT = { force: [0, 1, 1.1, 1.2], niveau: 4, rythme: 0.2, delai: 0.15, eau: 0.25, conso: 0.22, usure: 0.2 };
  const plusieurs = (s) => RENFORT.force[borne(s.joueurs.length, 1, MAXI) - 1];
  const fois = (s, quoi) => 1 + RENFORT[quoi] * plusieurs(s);
  const delai = (s) => 1 - RENFORT.delai * plusieurs(s); // le temps qu'ils nous laissent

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

  // Le projecteur de bâbord, à côté de l'écoutille. Tant qu'il éclaire la coursive, les
  // scaphandriers qui s'y trouvent n'avancent plus ; au bout de « duree » secondes ils
  // tournent les talons, porte ouverte ou fermée. Ils s'y habituent un peu à chaque fois,
  // et la lumière lâchée trop tôt s'oublie. La Vive, elle, ne regarde rien.
  const PHARE = { duree: (n, vus) => Math.min(2.4, (1.25 + n * 0.04) * (1 + 0.1 * Math.min(vus || 0, 4))), oubli: 0.4, frein: 0.2, recul: 0.4 };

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

  // Générateur du hall : il s'essouffle, puis cale. Tant qu'on ne va pas le relancer à la
  // main, plus de lampe, de projecteurs, de caméras ni d'ordinateur. L'écoutille, la
  // pompe et la vapeur, elles, tiennent sur la batterie, qui se vide plus vite ; en
  // repartant, il lui en rend un peu.
  const GENE = { tenue: (n) => borne(152 - n * 4.6, 56, 152), alerte: 10, reprise: 0.9, regain: 13 };
  // Orgue de marée, au fond du Grand Bassin. Son souffle s'épuise ; on le regonfle depuis
  // le moniteur, sur la caméra du bassin. S'il se tait, Octave se réveille et vient. Il
  // n'entre par aucune porte : seul l'orgue peut le rappeler, tant qu'il est en chemin.
  // Tout y va vite : il se vide en moins d'une minute, et se remplit en deux secondes.
  // Sa commande a sa propre pile : générateur calé, l'écran est noir mais elle répond encore,
  // un peu plus lentement (main), sans rien prendre à la batterie.
  const ORGUE = { vide: (n) => borne(56 - n * 1.6, 24, 56), plein: 2, main: 3.2, faible: 0.34, rappel: 0.3 };
  const OCTAVE = { trajet: (n) => borne(25 - n * 0.5, 15, 25), etapes: [['bassin', 0.32], ['vitre', 0.64], ['bonde', 1.01]] };

  // Étoiles de mer : elles rampent sur l'objectif d'une caméra et bouchent la vue. Tant
  // qu'il y en a une, filmer ne retient plus personne. Elles repartent seules, ou on les
  // décolle depuis le moniteur, en martelant. x, y et r se comptent sur l'écran.
  const ETOILES = {
    attente: (n) => borne(27 - n * 0.95, 7, 27), reste: [24, 40], maxi: 6, par: 3, arrive: 2.6, part: 3.2,
    lieux: { galerie: 4, hall: 3, bassin: 3, atelier: 2, babord: 2, tribord: 2, tunnel: 2, grotte: 2, jetee: 1 },
  };

  // --- hors de la cabine ------------------------------------------------------
  // On peut sortir, chercher des accumulateurs et agir sur les salles, mais ce qui
  // rôde y rôde aussi. Une cabine vide ne se défend pas : elle est saccagée.
  const DEHORS = ['babord', 'tribord', 'atelier', 'hall', 'galerie', 'tunnel', 'grotte', 'puits', 'jetee'];
  const CACHETTES = { atelier: 1, hall: 1, galerie: 1 };
  const ACCUS = { atelier: 3, hall: 3, galerie: 3, tunnel: 2, grotte: 2, puits: 1, jetee: 2 }; // emplacements par salle
  const ACCU = { gain: 15, nombre: 3, retour: 45 };
  // Commandes à tenir dans les salles : remplir le tube de La Vive, fermer le clapet
  // des conduits, relancer le manège pour rappeler Lison, remettre en route le générateur.
  const OEUVRES = { tube: { lieu: 'galerie', duree: 4.5 }, clapet: { lieu: 'atelier', duree: 3.5, effet: 60 }, manege: { lieu: 'grotte', duree: 4, effet: 40 }, gene: { lieu: 'hall' } };

  // Marteler : certains gestes ne se tiennent pas, ils se frappent. Combien de coups il
  // faut ; chaque coup donne de l'élan (jusqu'à un coup et trois quarts), qui retombe
  // seul. Qui s'arrête plus de « repos » secondes perd du terrain.
  const MARTEAU = { gene: 24, signal: 10, etoile: 6, elan: 0.13, bonus: 0.75, chute: 0.4, repos: 0.65, perte: 0.3 };

  // Batterie vide. Dans le silence, chacun rentre chez soi : « repit » secondes pour quitter la
  // cabine et se cacher. Puis ils reviennent tous, sans hésiter, vers une écoutille grande
  // ouverte. La vitre, elle, se fissure ; à la cinquième, la mer entre. [au moins, au hasard en plus]
  const PANNE = { repit: 10, fissure: [12, 3], suite: [7, 3], hargne: 1.6 };

  // Un gardien à terre se relève si un autre reste RELEVE secondes près de lui.
  const RELEVE = 3.6;
  // Où frappe chaque pensionnaire : le gardien le plus proche est pris.
  const ENTREES = { porte: [-3.4, -0.45], seuil: [3.4, -0.45], grille: [0.95, -1.15], bonde: [-2.2, 2.2] };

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

  const plongeur = (nom) => ({ nom, lieu: 'galerie', eveil: false, tic: TICS.plongeur, de: 0, porte: 0, entre: 0, penche: false, coup: 0, exige: 0, frappes: 0, traque: null, ebloui: 0, vus: 0 });

  const gardien = (j, i) => ({ id: j.id === undefined ? i : j.id, nom: j.nom || 'yann', x: 0, z: 0, yaw: 0, pit: 0, pas: 0, debout: true, moniteur: false, face: false, projo: null, vapeur: false, souffle: false, aide: null, emprise: 0, releve: 0, chutes: 0, lieu: 'cabine', torche: false, cache: false, accu: false, oeuvre: null, elan: 0 });

  function create(opts) {
    const o = opts || {};
    const nuit = o.nuit || 1;
    const niveaux = Object.assign({}, NUITS[borne(nuit, 1, NUITS.length) - 1], o.niveaux || {});
    const s = {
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
      signal: { k: 1, panne: false, proch: 0, r: 0 }, // r : la relance en cours, de 0 à 1
      projG: false,
      projD: false,
      pompe: false,
      vapeur: false,
      pression: 100,
      bloquee: false, // réserve vidée : attendre qu'elle remonte
      panne: false,
      repit: 0, // batterie vide : secondes avant qu'ils ne reviennent
      vitre: 0, // fissures pendant la panne
      prochaineFissure: 0,
      fin: null, // null | {gagne:true} | {gagne:false, par:'...'}
      // pensionnaires
      equipe: EQUIPE.map(plongeur),
      galerie: { tic: TICS.galerie, de: 0, dernier: o.dernier || null }, // dernier sorti
      vive: { i: 0, tic: TICS.vive, de: 0, course: 0, duree: 0, coups: 0 },
      lison: { lieu: 'grotte', tic: TICS.lison, de: 0, colere: 0, calme: 0, exige: 0, traque: null },
      coquette: { noeud: 0, tic: TICS.coquette, de: 0, grille: 0, brulure: 0, exige: 0, traque: null },
      gelee: { i: 0, tic: TICS.gelee, de: 0, reste: 0, emprise: 0 },
      gene: { k: 1, cale: false, tenue: 1 },
      orgue: { k: 1, souffle: false },
      octave: { reste: 0, duree: 1 },
      etoiles: { proch: 0, l: [] },
      // dans les salles
      accus: [],
      retours: [], // délais avant qu'un accumulateur reparaisse ailleurs
      oeuvres: { tube: 0, clapet: 0, manege: 0, gene: 0 },
      repos: { gene: 9, signal: 9 }, // secondes depuis le dernier coup
      clapet: 0, // secondes restantes : conduits fermés du côté de l'atelier
      manege: 0, // secondes restantes : le manège tourne et rappelle Lison
      faits: { eblouis: 0, repousses: 0, relances: 0, reparees: 0, etoiles: 0, accus: 0, releves: 0 }, // ce qui rapporte de l'expérience
      use: 0, // batterie dépensée depuis la cloche, en pour cent : ce qui coûte des points
    };
    const g = alea((o.graine === undefined ? 1 : o.graine) ^ 0x5bd1e995); // un autre tirage : les trajets restent les mêmes
    if (!s.attente) for (let i = 0; i < ACCU.nombre; i++) poser(s, g);
    s.gene.tenue = tenue(s, g);
    s.mer = g; // le sort des étoiles : lui non plus ne change pas les trajets des autres
    s.etoiles.proch = ETOILES.attente(niveau(s, 'etoile')) * (0.5 + g() * 0.5);
    return s;
  }
  const tenue = (s, rnd) => (GENE.tenue(s.niveaux.gene || 0) * (0.92 + rnd() * 0.16)) / fois(s, 'usure');
  // Le courant du générateur, et la lampe qui en dépend.
  const courant = (s) => !s.panne && !s.gene.cale;
  const eclairee = (s) => s.lampe && courant(s);
  let suite = 1;
  function poser(s, rnd) {
    const l = []; for (const lieu in ACCUS) for (let i = 0; i < ACCUS[lieu]; i++) if (!s.accus.some((a) => a.lieu === lieu)) l.push([lieu, i]);
    if (!l.length) return;
    const [lieu, i] = l[Math.floor(rnd() * l.length)];
    s.accus.push({ id: suite++, lieu, i });
  }

  // --- gardiens ---------------------------------------------------------------
  const joueur = (s, id) => s.joueurs.find((j) => j.id === id) || null;
  const debout = (s) => s.joueurs.filter((j) => j.debout);
  const dedans = (s) => s.joueurs.filter((j) => j.debout && j.lieu === 'cabine');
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
    if (oui && (s.panne || (s.gene.cale && !(s.niveaux.octave > 0)) || !j.debout || j.lieu !== 'cabine' || s.joueurs.some((q) => q !== j && q.moniteur))) return false;
    j.moniteur = !!oui;
    j.souffle = false;
    if (oui && s.gene.cale) s.cam = 'bassin'; // écran noir : il ne reste que l'orgue
    if (oui) { j.projo = null; j.vapeur = false; j.aide = null; }
    suivre(s);
    return true;
  }
  // Ce que les gardiens tiennent en main décide de l'état des appareils.
  function suivre(s) {
    const l = s.panne || s.fin ? [] : dedans(s);
    const c = courant(s);
    s.moniteur = c && l.some((j) => j.moniteur);
    s.projG = c && l.some((j) => j.projo === 'g' && !j.moniteur);
    s.projD = c && l.some((j) => j.projo === 'd' && !j.moniteur);
    s.vapeur = l.some((j) => j.vapeur && !j.moniteur) && !s.bloquee && s.pression > 0;
  }
  // La cloche lance la veille, quand tout le monde est rentré. Les accumulateurs n'arrivent
  // qu'à ce moment-là : on ne fait pas ses réserves avant.
  const absents = (s) => s.joueurs.filter((j) => j.lieu !== 'cabine');
  function sonner(s) {
    if (!s.attente || s.fin || absents(s).length) return false;
    s.attente = false;
    s.accus = []; for (let i = 0; i < ACCU.nombre; i++) poser(s, s.mer);
    s.gene = { k: 1, cale: false, tenue: tenue(s, s.mer) }; // l'équipe a pu changer depuis
    for (const j of s.joueurs) j.accu = false;
    s.batterie = s.pression = 100;
    s.use = 0;
    s.signal.proch = attenteSignal(s) * 0.85;
    return true;
  }
  const attenteSignal = (s) => SIGNAL.attente[borne(s.nuit, 1, 6) - 1] * (0.7 + s.rnd() * 0.6) / fois(s, 'usure');
  // Une touche sur l'ordinateur : renvoie true si le signal en avait besoin.
  function retablir(s) {
    if (s.fin || !courant(s) || !s.signal.panne) return false;
    s.signal = { k: 1, panne: false, proch: attenteSignal(s), r: 0 };
    return true;
  }

  // Hauteur de la mer (1 = pleine mer, 0 = basse mer).
  const maree = (s) => (1 + Math.cos(Math.PI * borne(s.t / s.duree, 0, 1))) / 2;

  // Les pensionnaires s'enhardissent au milieu de la nuit, puis se calment à peine.
  function niveau(s, nom) {
    const n = s.niveaux[nom] || 0;
    if (n <= 0) return 0;
    const p = s.t / s.duree;
    const plus = (p > 0.66 ? 3 : p > 0.33 ? 2 : 0) + RENFORT.niveau * plusieurs(s); // à plusieurs, ils sortent plus
    return borne(n + plus, 0, 20);
  }

  function ou(s, nom) {
    if (EQUIPE.includes(nom)) return s.equipe[EQUIPE.indexOf(nom)].lieu;
    if (nom === 'vive') return s.vive.course > 0 ? VIVE.trajet.find((q) => avance(s) < q[1])[0] : 'tube';
    if (nom === 'lison') return s.lison.lieu;
    if (nom === 'coquette') return s.coquette.noeud === 4 ? 'grille' : s.coquette.noeud === 0 ? 'atelier' : 'conduit' + s.coquette.noeud;
    if (nom === 'gelee') return s.gelee.i >= 3 ? 'vitre' : 'bassin' + s.gelee.i;
    if (nom === 'octave') return s.octave.reste > 0 ? OCTAVE.etapes.find((q) => approche(s) < q[1])[0] : 'orgue';
    return null;
  }
  // Chemin parcouru par Octave, de l'orgue (0) à la bonde de la pompe (1).
  const approche = (s) => (s.octave.reste > 0 ? borne(1 - s.octave.reste / s.octave.duree, 0, 1) : 0);

  const avance = (s) => (s.vive.course > 0 ? borne(1 - s.vive.course / s.vive.duree, 0, 1) : 0);

  // Le tic : renvoie true si le pensionnaire a le droit de bouger.
  function tic(s, nom, dt, malus, qui) {
    const m = qui || s[nom];
    m.tic -= dt * fois(s, 'rythme');
    if (m.tic > 0) return false;
    m.tic += qui ? TICS.plongeur : TICS[nom];
    m.de = 1 + Math.floor(s.rnd() * 20);
    if (s.panne) return true; // plus rien ne les retient
    return m.de <= niveau(s, nom) - (malus || 0);
  }

  // Choisit une issue au hasard ; le flair (0..1) la rapproche de la cabine.
  function choisir(s, issues, distance, flair) {
    const l = issues.filter((x) => distance[x] !== undefined);
    if (s.rnd() < flair) return l.reduce((a, b) => (distance[b] < distance[a] ? b : a));
    return l[Math.floor(s.rnd() * l.length)];
  }
  const flair = (n) => borne(0.34 + n * 0.022, 0, 0.78);
  // Batterie vide, ils vont droit à la cabine ; s'ils la trouvent déserte, ils cherchent partout.
  const piste = (s, n) => (s.panne ? (dedans(s).length ? 1 : 0.35) : flair(n));
  // Tirage pondéré : [[valeur, poids], ...]
  function tirer(s, l) {
    let x = s.rnd() * l.reduce((t, q) => t + q[1], 0);
    for (const [v, p] of l) if ((x -= p) < 0) return v;
    return l[0][0];
  }

  function appareils(s) {
    if (s.panne) return 0;
    return (eclairee(s) ? 1 : 0) + (s.orgue.souffle && !s.gene.cale ? 1 : 0) + (s.moniteur ? 1 : 0) + (s.ecoutille ? 1 : 0) +
      (s.projG ? 1 : 0) + (s.projD ? 1 : 0) + (s.pompe ? 1 : 0) + (s.vapeur ? 1 : 0);
  }

  function consommation(s) {
    let c = CONSO.base;
    if (eclairee(s)) c += CONSO.lampe;
    if (s.gene.cale) c += CONSO.secours;
    if (s.orgue.souffle && !s.gene.cale) c += CONSO.souffle; // générateur calé, l'orgue vit sur sa pile
    if (s.moniteur) c += CONSO.moniteur;
    if (s.ecoutille) c += CONSO.ecoutille;
    if (s.projG) c += CONSO.projecteur;
    if (s.projD) c += CONSO.projecteur;
    if (s.pompe) c += CONSO.pompe;
    if (s.vapeur) c += CONSO.vapeur;
    if (s.eau > 60) c *= 1.35; // l'eau atteint les câbles
    return c * fois(s, 'conso');
  }

  // Ce qui vient de frapper s'en retourne.
  function repartir(s, par, ev) {
    if (EQUIPE.includes(par)) {
      const a = s.equipe[EQUIPE.indexOf(par)];
      Object.assign(a, { lieu: 'atelier', tic: TICS.plongeur * 1.6, porte: 0, penche: false, coup: 0, frappes: 0, traque: null, ebloui: 0 });
      ev.push({ type: 'plongeurRepart', nom: par, lieu: a.lieu });
    } else if (par === 'vive') Object.assign(s.vive, { i: 0, course: 0, tic: TICS.vive * 2 });
    else if (par === 'lison') Object.assign(s.lison, { lieu: 'tunnel', tic: TICS.lison * 2, colere: 0, calme: 0, traque: null });
    else if (par === 'coquette') Object.assign(s.coquette, { noeud: 1, tic: TICS.coquette * 2, brulure: 0, traque: null });
    else if (par === 'gelee') Object.assign(s.gelee, { i: 0, tic: TICS.gelee * 2 });
    else if (par === 'octave') { s.octave.reste = 0; s.orgue.k = Math.max(s.orgue.k, 0.5); }
  }

  // Tout ce qui sort de la batterie est compté : c'est ce qui coûte des points.
  function depenser(s, q) {
    s.use += Math.min(q, s.batterie);
    s.batterie -= q;
  }

  // Personne dans la cabine : l'intrus la saccage, puis s'en va.
  function saccager(s, par, ev) {
    const perte = EQUIPE.includes(par) ? 14 : par === 'lison' ? 10 : par === 'coquette' ? 8 : 0, eau = par === 'vive' ? 22 : par === 'octave' ? 18 : 0;
    depenser(s, Math.min(perte, Math.max(0, s.batterie - 0.5)));
    s.eau = borne(s.eau + eau, 0, 99);
    if (EQUIPE.includes(par)) { s.lampe = false; s.signal = { k: 0, panne: true, proch: 0, r: 0 }; }
    if (par === 'lison') s.lampe = false;
    if (par === 'coquette') { s.pression = 0; s.bloquee = true; }
    if (par === 'octave') s.pompe = false;
    ev.push({ type: 'saccage', par, perte, eau });
    repartir(s, par, ev);
  }

  // Quelqu'un est pris. Tant qu'il reste un gardien debout, la veille continue.
  function perdre(s, par, ev, entree, qui) {
    if (s.fin) return;
    const l = dedans(s);
    if (par !== 'mer' && !qui && !l.length && debout(s).length) { if (s.panne) repartir(s, par, ev); else saccager(s, par, ev); return; }
    if (par === 'mer' || !debout(s).length) {
      s.fin = { gagne: false, par };
      ev.push({ type: 'attaque', par, id: null });
      return;
    }
    const e = ENTREES[entree] || [0, 0];
    const v = qui || l.reduce((a, b) => (Math.hypot(b.x - e[0], b.z - e[1]) < Math.hypot(a.x - e[0], a.z - e[1]) ? b : a));
    Object.assign(v, { debout: false, moniteur: false, projo: null, vapeur: false, souffle: false, aide: null, emprise: 0, releve: 0, cache: false, oeuvre: null });
    if (v.accu) { v.accu = false; s.retours.push(ACCU.retour / 2); }
    v.chutes++;
    suivre(s);
    if (!debout(s).length) {
      s.fin = { gagne: false, par };
      ev.push({ type: 'attaque', par, id: v.id, lieu: v.lieu });
      return;
    }
    ev.push({ type: 'attaque', par, id: v.id, lieu: v.lieu, survie: true });
    repartir(s, par, ev);
  }

  // --- poursuites -------------------------------------------------------------
  // La mise en scène dit qui voit qui ; les règles suspendent alors sa ronde.
  const fauve = (s, nom) => (EQUIPE.includes(nom) ? s.equipe[EQUIPE.indexOf(nom)] : nom === 'lison' ? s.lison : nom === 'coquette' ? s.coquette : null);
  function traquer(s, nom, id, ev) {
    const m = fauve(s, nom);
    if (!m || s.fin || (id !== null && s.repit > 0)) return false;
    const neuf = id !== null && (m.traque === null || m.traque === undefined);
    m.traque = id;
    if (id === null) m.tic = Math.max(m.tic, 2.5);
    else if (m.lieu === 'porte') Object.assign(m, { lieu: 'babord', penche: false, coup: 0, frappes: 0 });
    else if (m.lieu === 'seuil') Object.assign(m, { lieu: 'tribord', colere: 0, calme: 0 });
    if (neuf) ev.push({ type: 'repere', nom, id });
    return true;
  }
  // Il a suivi sa proie par une porte. Jusqu'à la cabine : l'écoutille décide.
  function mener(s, nom, lieu, ev) {
    const m = fauve(s, nom), piste = EQUIPE.includes(nom) ? PISTES.galerie : nom === 'lison' ? PISTES.lison : {};
    if (!m || s.fin || piste[lieu] === undefined || m.lieu === lieu) return false;
    const de = m.lieu;
    m.lieu = lieu;
    if (lieu === 'porte') arriver(s, m, niveau(s, 'galerie'), ev, 1.1);
    else if (lieu === 'seuil') { m.colere = 2; m.calme = 0; m.exige = 5 + s.rnd() * 2; ev.push({ type: 'lisonSeuil' }); }
    else ev.push(nom === 'lison' ? { type: 'lisonBouge', de, lieu } : { type: 'plongeurBouge', nom, de, lieu });
    return true;
  }
  function attraper(s, nom, id, ev) {
    const j = joueur(s, id);
    if (!j || !j.debout || j.cache || j.lieu === 'cabine' || s.fin || s.repit > 0) return false;
    perdre(s, nom, ev, null, j);
    return true;
  }

  // --- gestes hors de la cabine --------------------------------------------------
  const libre = (s, j) => !!j && j.debout && !j.moniteur && !s.fin;
  function placer(s, id, lieu) {
    const j = joueur(s, id);
    if (!j || (lieu !== 'cabine' && !DEHORS.includes(lieu)) || j.lieu === lieu) return false;
    j.lieu = lieu;
    if (lieu !== 'cabine') Object.assign(j, { moniteur: false, projo: null, vapeur: false, souffle: false, face: false });
    Object.assign(j, { cache: false, oeuvre: null });
    suivre(s);
    return true;
  }
  function prendre(s, id, accu) {
    const j = joueur(s, id), a = s.accus.find((q) => q.id === accu);
    if (!libre(s, j) || j.accu || !a || a.lieu !== j.lieu) return false;
    s.accus = s.accus.filter((q) => q !== a);
    s.retours.push(ACCU.retour);
    j.accu = true;
    return true;
  }
  function brancher(s, id) {
    const j = joueur(s, id);
    if (!libre(s, j) || !j.accu || j.lieu !== 'cabine' || s.panne) return false;
    j.accu = false;
    s.batterie = Math.min(100, s.batterie + ACCU.gain);
    s.faits.accus++;
    return true;
  }
  function cacher(s, id, oui) {
    const j = joueur(s, id);
    if (!libre(s, j) || (oui && !CACHETTES[j.lieu]) || (oui && s.joueurs.some((q) => q !== j && q.cache && q.lieu === j.lieu))) return false;
    j.cache = !!oui;
    j.oeuvre = null;
    return true;
  }
  function travaux(s, dt, ev) {
    for (const j of s.joueurs) j.elan = Math.max(0, j.elan - MARTEAU.chute * dt);
    for (const k in s.repos) s.repos[k] += dt;
    for (const nom in OEUVRES) {
      const o = OEUVRES[nom], n = s.joueurs.filter((j) => j.debout && j.oeuvre === nom && j.lieu === o.lieu).length;
      s.oeuvres[nom] = borne(s.oeuvres[nom] + (nom === 'gene' ? (s.repos.gene > MARTEAU.repos ? -dt * MARTEAU.perte : 0) : n ? (dt * n) / o.duree : -dt * 0.25), 0, 1);
      if (s.oeuvres[nom] < 1) continue;
      s.oeuvres[nom] = 0;
      for (const j of s.joueurs) if (j.oeuvre === nom) j.oeuvre = null;
      if (nom === 'tube') { if (!s.vive.course) Object.assign(s.vive, { i: 0, tic: TICS.vive * 2.5 }); }
      else if (nom === 'gene') { ev.push({ type: 'oeuvre', nom, cale: s.gene.cale }); if (s.gene.cale || s.gene.k < 0.5) s.faits.relances++; if (s.gene.cale) s.batterie = Math.min(100, s.batterie + GENE.regain); s.gene = { k: 1, cale: false, tenue: tenue(s, s.rnd) }; suivre(s); if (s.lison.lieu === 'seuil') s.lison.colere = 0; continue; }
      else s[nom] = o.effet;
      ev.push({ type: 'oeuvre', nom });
    }
    for (const nom of ['clapet', 'manege']) if (s[nom] > 0 && (s[nom] -= dt) <= 0) { s[nom] = 0; ev.push({ type: 'oeuvreFinie', nom }); }
    s.retours = s.retours.map((t) => t - dt).filter((t) => { if (t > 0) return true; poser(s, s.rnd); return false; });
  }

  // Se relever à plusieurs.
  function secourir(s, dt, ev) {
    for (const v of s.joueurs) {
      if (v.debout) continue;
      const n = s.joueurs.filter((j) => j.debout && j.aide === v.id && j.lieu === v.lieu).length;
      v.releve = borne(v.releve + (n ? (dt * n) / RELEVE : -dt * 0.2), 0, 1);
      if (v.releve >= 1) {
        v.debout = true;
        v.releve = 0;
        for (const j of s.joueurs) if (j.aide === v.id) j.aide = null;
        s.faits.releves++;
        ev.push({ type: 'releve', id: v.id });
      }
    }
  }

  // --- avancement ----------------------------------------------------------
  function step(s, dt) {
    const ev = [];
    if (s.fin) return ev;
    suivre(s);
    if (s.attente) { travaux(s, dt, ev); return ev; } // avant la cloche, on peut déjà essayer les commandes des salles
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
    s.eau += (0.45 + 0.75 * maree(s)) * s.niveaux.eau * fois(s, 'eau') * dt;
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
      depenser(s, consommation(s) * dt);
      if (s.batterie <= 0) {
        s.batterie = 0;
        rentrer(s);
        s.prochaineFissure = PANNE.fissure[0] + r() * PANNE.fissure[1];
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
        s.prochaineFissure = PANNE.suite[0] + r() * PANNE.suite[1];
      }
      revenir(s, dt, ev);
      return ev;
    }

    travaux(s, dt, ev);
    generateur(s, dt, ev);
    signal(s, dt, ev);
    etoiles(s, dt, ev);
    galerie(s, dt, ev);
    if (!s.fin) vive(s, dt, ev);
    for (const a of s.equipe) if (!s.fin && a.eveil) ronde(s, a, dt, ev);
    if (!s.fin) lison(s, dt, ev);
    if (!s.fin) coquette(s, dt, ev);
    if (!s.fin) gelee(s, dt, ev);
    if (!s.fin) orgue(s, dt, ev);
    return ev;
  }

  // Plus de batterie : tout s'éteint, le générateur aussi, et chacun regagne sa base.
  function rentrer(s) {
    s.panne = true;
    s.repit = PANNE.repit;
    s.lampe = s.ecoutille = s.pompe = false;
    Object.assign(s.gene, { k: 0, cale: true });
    for (const j of s.joueurs) Object.assign(j, { moniteur: false, projo: null, vapeur: false, souffle: false, oeuvre: null, emprise: 0 });
    suivre(s);
    for (const a of s.equipe) Object.assign(a, { lieu: 'galerie', eveil: false, porte: 0, penche: false, coup: 0, frappes: 0, ebloui: 0, traque: null });
    Object.assign(s.vive, { i: 0, course: 0, tic: 2 });
    Object.assign(s.lison, { lieu: 'grotte', colere: 0, calme: 0, traque: null, tic: 1 + s.rnd() * 5 });
    // au fond d'un conduit, pas dans l'atelier : c'est là qu'est le casier le plus proche
    Object.assign(s.coquette, { noeud: 5, grille: 0, brulure: 0, traque: null, tic: 2 });
    Object.assign(s.gelee, { i: 0, reste: 0, emprise: 0, tic: 2 });
    s.octave.reste = 0;
    Object.assign(s.orgue, { k: Math.max(s.orgue.k, 0.2), souffle: false });
  }
  // Le répit passé, deux scaphandriers se lèvent d'un coup, jamais le dernier sorti, et les
  // autres se remettent en route.
  function revenir(s, dt, ev) {
    travaux(s, dt, ev);
    if (s.repit > 0) {
      s.repit -= dt;
      if (s.repit > 0) return;
      s.repit = 0;
      const l = niveau(s, 'galerie') ? s.equipe.filter((a) => a.nom !== s.galerie.dernier) : [];
      if (l.length > 2) l.splice(Math.floor(s.rnd() * l.length), 1);
      l.forEach((a, i) => {
        Object.assign(a, { eveil: true, tic: 0.6 + s.rnd() * 2.4 + i * 1.8 });
        s.galerie.dernier = a.nom;
        ev.push({ type: 'plongeurEveil', nom: a.nom });
      });
      ev.push({ type: 'retour' });
    }
    vive(s, dt, ev);
    for (const a of s.equipe) if (!s.fin && a.eveil) ronde(s, a, dt, ev);
    for (const f of [lison, coquette, gelee, orgue]) if (!s.fin) f(s, dt, ev);
  }

  // Une caméra ne gêne personne si son image est noire.
  const regarde = (s, salle) => s.moniteur && s.cam === salle && s.signal.k > 0.2;

  const bouchee = (s, salle) => s.etoiles.l.some((q) => q.cam === salle && q.t > ETOILES.arrive && q.reste > 0);
  const surveille = (s, salle) => regarde(s, salle) && !bouchee(s, salle);

  function etoiles(s, dt, ev) {
    const m = s.etoiles, n = niveau(s, 'etoile');
    for (const q of m.l) { q.t += dt; q.reste -= dt; q.h = (q.h || 0) + dt; if (q.h > MARTEAU.repos) q.coups = Math.max(0, q.coups - dt * MARTEAU.perte * MARTEAU.etoile); } // laissée tranquille, elle se recolle
    if (m.l.some((q) => q.reste <= -ETOILES.part)) m.l = m.l.filter((q) => q.reste > -ETOILES.part);
    if (!n || s.gene.cale || (m.proch -= dt) > 0) return;
    const r = s.mer;
    m.proch = ETOILES.attente(n) * (0.7 + r() * 0.6);
    // une caméra au hasard, plus volontiers celles qui servent, et surtout celle qu'on regarde
    const l = Object.keys(ETOILES.lieux).filter((k) => m.l.filter((q) => q.cam === k).length < ETOILES.par).map((k) => [k, ETOILES.lieux[k] * (s.moniteur && s.cam === k ? 2.2 : 1)]);
    if (!l.length) return;
    let x = r() * l.reduce((t, q) => t + q[1], 0), cam = l[0][0];
    for (const [k, p] of l) if ((x -= p) < 0) { cam = k; break; }
    const troupe = r() < n / 26 ? (r() < n / 40 ? 3 : 2) : 1;
    let vues = m.l.filter((q) => q.cam === cam).length;
    for (let i = 0; i < troupe && m.l.length < ETOILES.maxi && vues < ETOILES.par; i++, vues++) {
      // on cherche une place à l'écart des autres
      let u = 0, v = 0, d = -1;
      for (let e = 0; e < 7; e++) { const a = -0.62 + r() * 1.06, b = -0.42 + r() * 0.92, q = Math.min(9, ...m.l.filter((o) => o.cam === cam).map((o) => Math.hypot(o.x - a, o.y - b))); if (q > d) { d = q; u = a; v = b; } }
      m.l.push({ id: suite++, cam, x: u, y: v, r: 0.46 + r() * 0.2, a: r() * 6.283, sorte: Math.floor(r() * 3), t: -i * 0.7, reste: ETOILES.reste[0] + r() * (ETOILES.reste[1] - ETOILES.reste[0]), coups: 0 });
    }
    ev.push({ type: 'etoileColle', cam });
  }
  // Un coup : ce qu'il vaut dépend de l'élan du gardien.
  function coup(j) { const v = 1 + MARTEAU.bonus * j.elan; j.elan = Math.min(1, j.elan + MARTEAU.elan); return v; }
  // Sur une étoile de la caméra regardée ; au dernier, elle lâche l'objectif.
  function decoller(s, id, qui) {
    const j = joueur(s, id), q = s.etoiles.l.find((o) => o.id === qui);
    if (!q || !j || !j.debout || !j.moniteur || !regarde(s, q.cam) || s.fin || q.t < 0) return false;
    q.coups += coup(j); q.h = 0;
    if (q.coups >= MARTEAU.etoile) { s.etoiles.l = s.etoiles.l.filter((o) => o !== q); s.faits.etoiles++; }
    return true;
  }
  // Sur la manivelle du générateur (dans le hall) ou sur la touche de l'ordinateur (dans la
  // cabine). Le dernier coup prend effet à la tranche suivante. À plusieurs, les coups s'ajoutent.
  function frapper(s, id, quoi) {
    const j = joueur(s, id);
    if (!j || !j.debout || j.moniteur || j.cache || s.fin || s.panne) return false;
    if (quoi === 'gene') {
      if (j.lieu !== OEUVRES.gene.lieu || !utile(s, 'gene') || s.oeuvres.gene >= 1) return false;
      s.oeuvres.gene = Math.min(1, s.oeuvres.gene + coup(j) / MARTEAU.gene);
    } else if (quoi === 'signal') {
      if (j.lieu !== 'cabine' || !courant(s) || !s.signal.panne || s.signal.r >= 1) return false;
      s.signal.r = Math.min(1, s.signal.r + coup(j) / MARTEAU.signal);
    } else return false;
    s.repos[quoi] = 0;
    return true;
  }

  function generateur(s, dt, ev) {
    const g = s.gene;
    if (g.cale || !(s.niveaux.gene > 0)) return;
    const avant = g.k, seuil = GENE.alerte / g.tenue;
    g.k = Math.max(0, g.k - dt / g.tenue);
    if (avant > seuil && g.k <= seuil) ev.push({ type: 'geneFaiblit' });
    if (g.k > 0) return;
    g.cale = true;
    for (const j of s.joueurs) Object.assign(j, { moniteur: false, projo: null, souffle: false });
    suivre(s);
    ev.push({ type: 'geneCale' });
  }

  // Tant que l'orgue joue, Octave dort, enroulé autour des tuyaux.
  function orgue(s, dt, ev) {
    const o = s.orgue, q = s.octave, n = niveau(s, 'octave');
    // une seule commande, au moniteur ; image brouillée ou écran noir, elle répond toujours
    const main = s.gene.cale;
    o.souffle = o.k < 1 && !s.panne && (main || s.cam === 'bassin') && s.joueurs.some((j) => j.debout && j.moniteur && j.souffle);
    if (!n) return;
    const avant = o.k;
    o.k = o.souffle ? Math.min(1, o.k + dt / (main ? ORGUE.main : ORGUE.plein)) : Math.max(0, o.k - dt / ORGUE.vide(n));
    // plein : tout le monde lâche. Sinon le compresseur repartirait à chaque tranche, pour rien.
    if (o.k >= 1) { o.souffle = false; for (const j of s.joueurs) j.souffle = false; }
    if (avant > ORGUE.faible && o.k <= ORGUE.faible) ev.push({ type: 'orgueFaible' });
    if (!(q.reste > 0)) {
      if (o.k > 0) return;
      q.duree = q.reste = OCTAVE.trajet(n) * delai(s);
      ev.push({ type: 'octaveEveil', duree: q.duree });
      return;
    }
    if (o.k >= ORGUE.rappel) {
      q.reste = 0;
      s.faits.repousses++;
      ev.push({ type: 'octaveRendort' });
      return;
    }
    const de = ou(s, 'octave');
    q.reste -= dt;
    if (q.reste <= 0) {
      q.reste = 0;
      perdre(s, 'octave', ev, 'bonde');
      return;
    }
    const lieu = ou(s, 'octave');
    if (lieu !== de) ev.push({ type: 'octavePasse', de, lieu });
  }

  function signal(s, dt, ev) {
    const g = s.signal;
    if (s.gene.cale) { g.r = 0; return; } // tout est éteint : rien ne se dégrade
    if (g.r >= 1 && retablir(s)) { s.faits.reparees++; ev.push({ type: 'signalRetabli' }); return; }
    if (s.repos.signal > MARTEAU.repos) g.r = Math.max(0, g.r - dt * MARTEAU.perte);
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
        s.faits.repousses++;
        ev.push({ type: 'viveCogne', n: v.coups });
      } else perdre(s, 'vive', ev, 'porte');
      return;
    }
    if (!n) return;
    // la regarder la fige presque ; la pompe l'énerve
    if (!tic(s, 'vive', dt, (surveille(s, 'galerie') ? 3 + n * 0.6 : 0) - (s.pompe ? 2 : 0))) return;
    v.i++;
    if (v.i < VIVE.crans) {
      ev.push({ type: 'viveBouge', i: v.i });
      return;
    }
    v.i = VIVE.crans;
    v.duree = v.course = VIVE.duree(n) * delai(s);
    ev.push({ type: 'viveSort', duree: v.duree });
  }

  // La galerie a son propre tic : s'il tombe bien, quelqu'un descend de son socle.
  // Jamais celui qui est sorti juste avant. Le second a plus de mal à se décider.
  const dehors = (s) => s.equipe.filter((a) => a.eveil);
  function galerie(s, dt, ev) {
    const n = niveau(s, 'galerie'), k = dehors(s).length;
    if (!n || k >= 2) return;
    if (!tic(s, 'galerie', dt, (k ? n * 0.35 : -5) + (surveille(s, 'galerie') ? 3 : 0))) return;
    const l = s.equipe.filter((a) => !a.eveil && a.nom !== s.galerie.dernier);
    if (!l.length) return;
    const a = l[Math.floor(s.rnd() * l.length)];
    a.eveil = true;
    a.tic = TICS.plongeur;
    s.galerie.dernier = a.nom;
    ev.push({ type: 'plongeurEveil', nom: a.nom });
  }

  const chasse = (m) => m.traque !== null && m.traque !== undefined;
  // Devant l'écoutille : il attend un peu, puis se penche.
  function arriver(s, a, n, ev, attend) {
    a.porte = attend || borne(11 - n * 0.26, 5.6, 11) * delai(s);
    a.entre = ENTREE * delai(s);
    a.penche = false;
    a.coup = a.frappes = 0;
    a.exige = 4 + n * 0.15 + s.rnd() * 2.4;
    ev.push({ type: 'plongeurPorte', nom: a.nom });
  }

  // La lumière du projecteur dans le casque. Renvoie true s'il vient de faire demi-tour.
  function eblouir(s, a, n, dt, ev) {
    const pris = s.projG && (a.lieu === 'porte' || a.lieu === 'babord');
    if (!pris) { a.ebloui = Math.max(0, a.ebloui - dt * PHARE.oubli); return false; }
    a.ebloui += dt / PHARE.duree(n, a.vus);
    if (a.ebloui < 1) return false;
    const de = a.lieu;
    a.lieu = tirer(s, [['atelier', 0.45], ['hall', 0.35], ['galerie', 0.2]]);
    Object.assign(a, { ebloui: 0, vus: a.vus + 1, tic: TICS.plongeur * 1.4, porte: 0, penche: false, coup: 0, frappes: 0, traque: null });
    s.faits.eblouis++;
    ev.push({ type: 'plongeurEbloui', nom: a.nom, de, lieu: a.lieu });
    if (a.lieu === 'galerie') dormir(a, ev);
    return true;
  }

  // Un scaphandrier fait sa ronde au hasard des salles. Seule l'écoutille l'arrête,
  // et il s'acharne : elle doit rester fermée jusqu'à ce que ses pas s'éloignent.
  function ronde(s, a, dt, ev) {
    const n = niveau(s, 'galerie'), nom = a.nom;
    if (eblouir(s, a, n, dt, ev)) return;
    if (chasse(a)) return;
    if (a.lieu === 'porte') {
      if (s.ecoutille) {
        a.penche = false;
        a.entre = Math.min(ENTREE * delai(s), a.entre + dt * 0.4); // pas de délai neuf à chaque claquement
        a.coup += dt;
        if (Math.floor(a.coup / 1.6) > a.frappes) {
          a.frappes++;
          ev.push({ type: 'plongeurFrappe', nom, n: a.frappes });
        }
        if (a.coup >= a.exige) {
          s.faits.repousses++;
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
        if (s.projG && a.penche) {
          // en pleine figure : il se redresse, à condition d'éclairer à temps
          a.entre -= dt * PHARE.frein;
          if (a.ebloui >= PHARE.recul) { a.penche = false; a.entre = ENTREE * delai(s); a.porte = 0.6; }
          if (a.entre <= 0) perdre(s, nom, ev, 'porte');
        } else if (s.projG) return;
        else if (a.porte > 0) a.porte -= dt;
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
    if (s.projG && a.lieu === 'babord') return; // cloué sur place par la lumière
    // Une caméra braquée le gêne, le bruit de la pompe l'attire.
    const malus = (surveille(s, a.lieu) ? n * 0.5 : 0) - (s.pompe ? 4 : 0);
    if (!tic(s, 'galerie', dt, malus, a)) return;
    const de = a.lieu;
    a.lieu = choisir(s, VOISINS[de], PISTES.galerie, piste(s, n) + (s.pompe ? 0.15 : 0));
    ev.push({ type: 'plongeurBouge', nom, de, lieu: a.lieu });
    if (a.lieu === 'galerie' && !s.panne) dormir(a, ev);
    if (a.lieu === 'porte') arriver(s, a, n, ev, s.panne ? 1.1 : 0);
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
    if (!n || chasse(l)) return;
    // le manège tourne : elle lâche tout pour y retourner
    if (s.manege > 0) {
      if (l.lieu === 'grotte') return;
      if (l.lieu !== 'seuil' && !tic(s, 'lison', dt * 2, -20)) return;
      const de = l.lieu;
      l.lieu = de === 'seuil' ? 'tribord' : de === 'tunnel' ? 'grotte' : 'tunnel';
      l.colere = l.calme = 0;
      if (de === 'seuil') { l.tic = TICS.lison; ev.push({ type: 'lisonRepart', lieu: l.lieu }); } else ev.push({ type: 'lisonBouge', de, lieu: l.lieu });
      return;
    }
    if (l.lieu === 'seuil') {
      // générateur calé, plus rien ne l'attire : une torche ne lui suffit pas, elle repart
      // sans batterie, elle n'attend plus la lumière : il lui suffit que quelqu'un soit là
      const lum = s.panne ? (dedans(s).length ? PANNE.hargne : 0) : (eclairee(s) ? 1 : 0) + (s.moniteur ? 0.8 : 0) + (s.projD ? 1.6 : 0);
      if (lum > 0) {
        l.colere += dt * lum;
        l.calme = 0;
      } else {
        l.calme += dt;
      }
      if (l.colere >= borne(13.5 - n * 0.28, 7.6, 13.5) * delai(s)) perdre(s, 'lison', ev, 'seuil');
      else if (l.calme >= l.exige) {
        l.lieu = tirer(s, [['tribord', 0.2], ['tunnel', 0.5], ['grotte', 0.3]]);
        l.tic = TICS.lison;
        l.colere = l.calme = 0;
        s.faits.repousses++;
        ev.push({ type: 'lisonRepart', lieu: l.lieu });
      }
      return;
    }
    const malus = !eclairee(s) && !s.moniteur ? n * 0.4 : 0;
    if (!tic(s, 'lison', dt, malus)) return;
    const de = l.lieu;
    l.lieu = choisir(s, VOISINS[de], PISTES.lison, piste(s, n));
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
    if (!n || chasse(c)) return;
    if (c.noeud === 4) {
      if (s.vapeur) c.brulure += dt;
      else c.brulure = Math.max(0, c.brulure - dt * 0.6);
      c.grille -= dt * (s.vapeur ? 0.3 : 1);
      if (c.brulure >= c.exige) {
        c.noeud = tirer(s, [[3, 0.12], [2, 0.33], [6, 0.25], [1, 0.3]]);
        c.tic = TICS.coquette;
        c.brulure = 0;
        s.faits.repousses++;
        ev.push({ type: 'coquetteFuit' });
      } else if (c.grille <= 0) perdre(s, 'coquette', ev, 'grille');
      return;
    }
    if (!tic(s, 'coquette', dt, 0)) return;
    const issues = CONDUITS[c.noeud].filter((q) => !(s.clapet > 0 && (c.noeud === 0 || q === 0))); // le clapet ferme l'entrée de l'atelier
    if (!issues.length) return;
    c.noeud = choisir(s, issues, LOIN, piste(s, n));
    ev.push({ type: 'coquetteBouge', noeud: c.noeud });
    if (c.noeud === 4) {
      c.grille = borne(15 - n * 0.27, 8.6, 15) * delai(s);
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
      if (g.i >= 3 && j.face && !j.moniteur && j.lieu === 'cabine') {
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
        s.faits.repousses++;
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

  // Une commande de salle ne se tient que si elle sert à quelque chose.
  const utile = (s, nom) => (nom === 'gene' ? s.gene.cale || s.gene.k < GENE.reprise : !(s[nom] > 0));
  // Ce qu'un gardien a en main : { projo: 'g' | 'd' | null, vapeur, aide: id | null, oeuvre, souffle }
  function tenir(s, id, o) {
    const j = joueur(s, id);
    if (!j) return false;
    const libre = j.debout && !j.moniteur && !j.cache && !s.fin, ici = libre && j.lieu === 'cabine';
    if ('projo' in o) j.projo = ici && courant(s) && (o.projo === 'g' || o.projo === 'd') ? o.projo : null;
    if ('vapeur' in o) j.vapeur = !!(ici && !s.panne && o.vapeur && !s.bloquee);
    if ('aide' in o) { const v = joueur(s, o.aide); j.aide = libre && v && !v.debout && v !== j && v.lieu === j.lieu ? v.id : null; }
    if ('oeuvre' in o) j.oeuvre = libre && o.oeuvre !== 'gene' && !s.panne && Object.prototype.hasOwnProperty.call(OEUVRES, o.oeuvre) && OEUVRES[o.oeuvre].lieu === j.lieu && utile(s, o.oeuvre) ? o.oeuvre : null;
    if ('souffle' in o) j.souffle = !!(o.souffle && j.debout && !s.fin && !s.panne && j.moniteur && (s.gene.cale || s.cam === 'bassin'));
    suivre(s);
    return true;
  }

  // Les points du classement : une veille part de 10 000, et chaque cinquantième de pour cent
  // de batterie utilisé en retire un. Recharger ne rend rien : les marées dures se gagnent avec
  // 110 à 150 % de batterie. Une marée perdue ne rapporte pas de points.
  const DEPART = 10000, PAS = 50;
  function compte(pas, gagne) {
    pas = borne(Math.floor(pas), 0, DEPART);
    return { pas, reste: DEPART - pas, gagne, total: gagne ? DEPART - pas : 0 };
  }
  const points = (s) => compte(s.use * PAS + 1e-6, !!(s.fin && s.fin.gagne));

  // L'expérience, qui donne les grades : elle récompense les gestes, marée tenue ou perdue.
  // La même pour toute l'équipe. Une marée libre vaut ce que
  // valent ses réglages : tout à zéro, elle ne rapporte presque rien.
  const EXPERIENCE = { temps: 600, tenue: 500, eblouis: 40, repousses: 30, relances: 60, reparees: 30, etoiles: 15, accus: 40, releves: 50, batterie: 3 };
  const COEFS = [1, 1.2, 1.4, 1.6, 2, 2.5];
  function coefficient(s, libre) {
    if (!libre) return COEFS[borne(s.nuit, 1, COEFS.length) - 1];
    const l = ['galerie', 'vive', 'lison', 'coquette', 'gelee', 'octave', 'gene', 'etoile'], m = l.reduce((a, k) => a + borne(s.niveaux[k] || 0, 0, 20), 0) / l.length;
    return Math.round((0.1 + m * 0.145) * 10) / 10;
  }
  function experience(s, libre) {
    const part = borne(s.t / s.duree, 0, 1), gagne = !!(s.fin && s.fin.gagne), l = [['temps', part, Math.round((part * EXPERIENCE.temps) / 10) * 10]];
    for (const k in s.faits) if (s.faits[k] > 0) l.push([k, s.faits[k], s.faits[k] * EXPERIENCE[k]]);
    if (gagne) { const b = Math.round(s.batterie); if (b > 0) l.push(['batterie', b, b * EXPERIENCE.batterie]); l.push(['tenue', 1, EXPERIENCE.tenue]); }
    const coef = coefficient(s, libre);
    return { lignes: l, coef, total: Math.round(l.reduce((a, q) => a + q[2], 0) * coef), part };
  }

  // Copie transmissible aux autres gardiens (sans le tirage au sort).
  function photo(s) {
    const o = Object.assign({}, s);
    delete o.rnd;
    delete o.mer;
    return o;
  }

  root.Kermor = {
    DUREE, SALLES, EQUIPE, MAXI, ENTREE, NUITS, CONSO, TICS, VOISINS, CONDUITS, VAPEUR, VIVE, PHARE, SIGNAL, RELEVE, DEHORS, CACHETTES, ACCUS, ACCU, OEUVRES, PISTES, GENE, ORGUE, OCTAVE, ETOILES, MARTEAU, ENTREES,
    DEPART, PAS, points, compte, EXPERIENCE, experience, create, step, bascule, tenir, asseoir, sonner, absents, RENFORT, PANNE, retablir, ajouter, retirer, joueur, debout, dedans, photo,
    traquer, mener, attraper, placer, prendre, brancher, cacher,
    maree, niveau, ou, avance, approche, courant, eclairee, utile, bouchee, decoller, frapper, dehors, appareils, consommation,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.Kermor;
})(typeof globalThis !== 'undefined' ? globalThis : this);
