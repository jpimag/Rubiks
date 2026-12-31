// Plan de l'avion, vu de l'intérieur. x : droite, z : vers la queue, y : haut. Plancher à y = 0.
(function (racine) {
  'use strict';
  const RANGS = 6, RANG0 = -2.4, PAS = 1.7, SIEGE_X = 1.72;
  const siege = (i) => ({ x: i % 2 ? SIEGE_X : -SIEGE_X, z: RANG0 + Math.floor(i / 2) * PAS });
  // Où l'on peut poser les pieds (le rayon du joueur est déjà retiré).
  const LIBRE = [
    [-1.75, 1.75, -10.9, -8.55], // cockpit
    [-0.3, 0.3, -8.55, -7.95],   // porte du cockpit
    [-0.42, 0.95, -7.95, -5.3],  // couloir de l'office
    [-2.08, 2.08, -5.3, 7.15],   // entrée et cabine
    [-1.15, 1.15, 7.15, 7.75],   // passage vers la soute
    [-1.6, 1.6, 7.75, 13.7],     // soute
  ];
  const MEUBLES = [
    [-1.25, -0.45, -10.75, -9.85], [0.45, 1.25, -10.75, -9.85], // sièges de pilotage
    [-0.4, 0.4, -11.2, -10.15],                                  // pupitre des gaz
    [0.7, 1.7, 9.0, 10.5],                                       // piano
    [-1.7, -0.62, 10.9, 12.5],                                   // cage du crocodile
    [-0.32, 0.32, 12.6, 13.5],                                   // canon à valises
  ];
  for (let i = 0; i < RANGS * 2; i++) { const s = siege(i), d = i % 2 ? 1 : -1; MEUBLES.push([Math.min(s.x - 0.42 * d, s.x + 0.8 * d), Math.max(s.x - 0.42 * d, s.x + 0.8 * d), s.z - 0.42, s.z + 0.42]); }
  const PORTE_Z = -4.35, AILE = { x0: 2.55, x1: 11, z0: -5.7, z1: -1.7 };
  const MOTEUR = { x: 5.6, z: -4.6 };
  // Le bord de l'aile se resserre vers le bout.
  const surAile = (x, z) => { const a = Math.abs(x); if (a < 2.4 || a > AILE.x1) return false; const t = (a - 2.4) / (AILE.x1 - 2.4); return z > AILE.z0 + t * 1.3 && z < AILE.z1 - t * 0.9; };
  const dans = (r, x, z) => x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3];
  const hautAile = (x) => Math.max(0, Math.abs(x) - 2.6) * 0.06 - 0.02;

  // Renvoie 'dedans', 'aile', 'rampe', 'mur' ou 'vide'.
  function lieu(x, z, portes) {
    for (const m of MEUBLES) if (dans(m, x, z)) return 'mur';
    for (const r of LIBRE) if (dans(r, x, z)) return 'dedans';
    if (portes[2] && x > -1.5 && x < 1.5 && z >= 13.6 && z < 16.6) return 'rampe';
    const cote = x < 0 ? 0 : 1, a = Math.abs(x);
    if (a < 2.75 && z > PORTE_Z - 0.5 && z < PORTE_Z + 0.5 && portes[cote]) return 'dedans';
    if (a > 2.75) {
      if (a > MOTEUR.x - 0.75 && a < MOTEUR.x + 0.75 && z < MOTEUR.z + 1.2 && z > MOTEUR.z - 2.4) return 'mur';
      return surAile(x, z) ? 'aile' : 'vide';
    }
    return z > 13.7 && portes[2] ? 'vide' : 'mur';
  }
  // Avance en glissant le long des murs.
  function avancer(x, z, dx, dz, portes) {
    const ici = lieu(x, z, portes); let l = lieu(x + dx, z + dz, portes);
    if (l !== 'mur') return { x: x + dx, z: z + dz, l };
    l = lieu(x + dx, z, portes); if (l !== 'mur') return { x: x + dx, z, l };
    l = lieu(x, z + dz, portes); if (l !== 'mur') return { x, z: z + dz, l };
    return { x, z, l: ici };
  }
  // Tout ce qui s'utilise, avec sa position dans l'avion.
  const MENU = ['burger', 'pizza', 'cafe', 'soda', 'sushi', 'banane', 'soupe', 'donut'];
  const OFFICE = MENU.map((m, i) => ({ m, x: 1.42, y: i < 4 ? 1.06 : 1.62, z: -7.68 + (i % 4) * 0.62 }));
  const OUTILS = [
    { id: 'extincteur', x: -2.1, y: 1.25, z: -5.12 }, { id: 'defib', x: 1.5, y: 1.35, z: -5.2 },
    { id: 'piolet', x: 2.1, y: 1.4, z: -3.55 }, { id: 'marteau', x: -2.1, y: 1.4, z: -3.55 },
    { id: 'cle', x: 1.05, y: 1.45, z: -8.42 }, { id: 'bidon', x: 2.05, y: 0.75, z: 8.3 },
  ];
  const COCKPIT = {
    pilote: { x: -0.85, y: 1.0, z: -10.3 }, copilote: { x: 0.85, y: 1.0, z: -10.3 },
    casier: { x: 1.78, y: 1.5, z: -9.15 }, casier2: { x: -1.78, y: 1.5, z: -9.9 },
  };
  // Les commandes du cockpit : tout ce qui se touche. Le bandeau est au-dessus des écrans, le reste sur le pupitre et au plafond.
  const BANDEAU = { y: 1.2, z: -11.53, rx: -0.3 }, bande = (x) => ({ x, y: BANDEAU.y + 0.03, z: BANDEAU.z + 0.05 });
  const BOUTONS = {
    radio: bande(-0.62), repA: bande(-0.505), repB: bande(-0.41), micro: bande(-0.275), ceint: bande(-0.16), masques: bande(-0.045), lum: bande(0.07), phares: bande(0.185), essuie: bande(0.3), klaxon: bande(0.415), interdit: bande(0.61),
    volets: { x: -0.36, y: 1.05, z: -11.44 }, train: { x: 0.36, y: 1.05, z: -11.44 },
    gaz2: { x: -0.17, y: 0.87, z: -10.95 }, gaz1: { x: -0.17, y: 0.87, z: -10.81 }, gaz0: { x: -0.17, y: 0.87, z: -10.67 }, manette: { x: 0, y: 1.0, z: -10.78 }, freins: { x: 0.17, y: 1.02, z: -10.72 },
    mot0: { x: -0.42, y: 2.07, z: -10.74 }, mot1: { x: -0.2, y: 2.07, z: -10.74 }, feu0: { x: 0.2, y: 2.07, z: -10.74 }, feu1: { x: 0.42, y: 2.07, z: -10.74 },
    pa: { x: -0.85, y: 0.8, z: -10.96 }, pa2: { x: 0.85, y: 0.8, z: -10.96 }, lever: { x: -1.42, y: 0.97, z: -10.95 }, lever2: { x: 1.42, y: 0.97, z: -10.95 },
  };
  const API = { BANDEAU, BOUTONS, TELE: { x: 0, y: 1.42, z: -11.62 }, TELEPHONE: { x: -1.2, y: 1.45, z: -5.32 }, BOUTIQUE: { x: -0.67, y: [1.658, 1.488, 1.318, 1.147], z: -7.55 }, TRAPPE: { x: 3.9, z: -2.75 }, RANGS, siege, LIBRE, MEUBLES, PORTE_Z, AILE, MOTEUR, surAile, hautAile, lieu, avancer, MENU, OFFICE, OUTILS, COCKPIT,
    PARTITION: { x: 1.3, y: 1.2, z: 9.75 }, PIANO: { x: 0.62, y: 0.9, z: 9.75 }, CANON: { x: 0, y: 1.1, z: 12.55 }, DISJONCTEUR: { x: -1.72, y: 1.4, z: 8.6 }, RAMPE: { x: 1.72, y: 1.3, z: 12.9 }, WC: { x: -0.7, y: 1.1, z: -6.6 }, CAGE: { x: -1.15, z: 11.7 }, YEUX: 1.62 };
  racine.Plan = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
