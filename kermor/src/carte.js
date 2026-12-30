// Plan de l'océanarium : salles, portes, murs, meubles, cachettes. Données pures,
// partagées par les règles, la mise en scène des pensionnaires et l'affichage.
(function (root) {
  'use strict';
  const PI = Math.PI, L = 3.4, ZA = -2.2, ZB = 3.6, ZP = -0.45, X0 = 3.52, X1 = 13.52, DC = 1.2;

  // La cabine et ses deux coursives forment un seul espace ; les autres salles ont
  // chacune leur repère, et l'on passe de l'une à l'autre par un sas.
  const ESPACE = { babord: 'cabine', tribord: 'cabine', porte: 'cabine', seuil: 'cabine' };
  const espace = (l) => ESPACE[l] || l;
  const zone = (l) => (l === 'porte' ? 'babord' : l === 'seuil' ? 'tribord' : l);

  const NOMS = { cabine: 'Cabine de veille', babord: 'Coursive bâbord', tribord: 'Coursive tribord', atelier: 'Atelier de restauration', hall: 'Hall des visiteurs', galerie: 'Galerie des scaphandres', tunnel: 'Tunnel de verre', grotte: 'Grotte des abysses', puits: 'Escalier de la jetée', jetee: 'La jetée' };

  // portes : vers une salle, position sur le mur, n = direction qui rentre dans la salle.
  // murs : rectangles [x0, z0, x1, z1] ; ronds : [x, z, rayon].
  // meubles : [modèle, x, y, z, rotation, échelle, encombrement (rayon ou demi-côtés)].
  const SALLES = {
    cabine: {
      portes: [{ de: 'babord', vers: 'atelier', x: -X1, z: ZP, n: [1, 0] }, { de: 'tribord', vers: 'tunnel', x: X1, z: ZP, n: [-1, 0] }],
      murs: [
        [-1.9, -2.2, 1.9, -1.4], [-3.05, 2.75, -1.6, 3.6], [-0.4, 2.8, 1.5, 3.6], [1.5, 2.9, 2.72, 3.6], [2.8, 3.2, 3.4, 3.6], [1.98, -2.2, 2.92, -1.72], [-2.7, -2.2, -2.14, -1.68], // râtelier des accumulateurs, puis soufflet de l'orgue
        [-9, -6, 9, ZA], [-9, ZB, 9, 7], // murs avant et arrière
        ...[-1, 1].flatMap((c) => [ // cloisons percées des écoutilles, puis parois et fond des coursives
          [c < 0 ? -3.7 : 3.34, -6, c < 0 ? -3.34 : 3.7, ZP - 0.62], [c < 0 ? -3.7 : 3.34, ZP + 0.62, c < 0 ? -3.34 : 3.7, 7],
          [c < 0 ? -16 : 3.6, -6, c < 0 ? -3.6 : 16, ZP - DC], [c < 0 ? -16 : 3.6, ZP + DC, c < 0 ? -3.6 : 16, 7],
          [c < 0 ? -16 : X1, -6, c < 0 ? -X1 : 16, ZP - 0.6], [c < 0 ? -16 : X1, ZP + 0.6, c < 0 ? -X1 : 16, 7]]),
      ],
      ronds: [[-2.62, 0.92, 0.17]],
      ecoutille: [-3.72, ZP - 0.7, -3.16, ZP + 0.7], // en plus, quand elle est fermée
      meubles: [
        ['armoire', -6.7, 0, 0.47, PI, 1, [0.32, 0.27]], ['bidon', -8.3, 0, -1.3, 0.4, 1, 0.31], ['bidon', -8.95, 0, -1.33, 2.1, 0.97, 0.31], ['caisse', -10.7, 0, 0.36, PI / 2 + 0.04, 1, [0.8, 0.38]], ['tonneau', -11.9, 0, -1.2, 0.8, 1, 0.38],
        ['lance', -7.2, 1.35, -1.52, 0, 1], ['bouee', -9.4, 1.55, 0.7, PI, 1], ['neon', -6.1, 1.95, ZP, 0, 0.72], ['neon', -9.6, 1.95, ZP, 0, 0.72], ['neon', -12.4, 1.95, ZP, 0, 0.72],
        ['caisse', 7.3, 0, 0.36, PI / 2 - 0.05, 1, [0.8, 0.38]], ['bidon', 5.9, 0, -1.3, 1.4, 1, 0.31], ['valises', 10.2, 0, 0.6, PI, 1, [0.78, 0.14]], ['tonneau', 11.7, 0, -1.2, 2.2, 1, 0.38], ['armoire', 9.0, 0, -1.38, 0, 1, [0.32, 0.27]],
        ['lance', 8.4, 1.35, 0.62, PI, 1], ['bouee', 12.3, 1.55, 0.7, PI, 1], ['neon', 6.1, 1.95, ZP, 0, 0.72], ['neon', 9.6, 1.95, ZP, 0, 0.72], ['neon', 12.4, 1.95, ZP, 0, 0.72],
      ],
      accus: [], pages: [],
    },
    atelier: {
      boite: [-3.8, -3.3, 3.8, 3.3],
      portes: [{ vers: 'babord', x: 3.8, z: -1.2, n: [-1, 0] }, { vers: 'hall', x: -3.8, z: 2.5, n: [1, 0] }],
      murs: [[-3.35, -3.3, 0.95, -2.2], [-3.8, -1.3, -3.33, 1.92]],
      meubles: [
        ['caisse', 2.85, 0, -2.88, PI / 2 + 0.05, 1.05, [0.85, 0.4]], ['caisse', 3.0, 0.4, -2.92, PI / 2 - 0.12, 0.85], ['escabeau', 1.5, 0, -2.92, 0, 1, [0.4, 0.3]],
        ['rayonnage', 3.45, 0, 0.75, -PI / 2, 1, [0.3, 0.44]], ['rayonnage', 3.45, 0, 1.62, -PI / 2, 1, [0.3, 0.44]], ['perceuse', 3.3, 0, 2.7, -PI / 2, 1, 0.46],
        ['compresseur', 0.15, 0, 2.95, PI / 2, 1, [0.7, 0.28]], ['chariot', -1.35, 0, 2.92, PI, 1, [0.6, 0.36]], ['coffreoutils', -1.45, 0.8, 2.96, PI, 0.95], ['casier', 1.95, 0, 2.9, PI, 1, [0.72, 0.4]],
        ['etau', -0.55, 0.965, -2.5, 0, 0.85], ['casque', 0.25, 0.97, -2.65, 0.5, 1], ['conque', -1.35, 0.965, -2.45, 0.7, 0.9], ['radio', 3.42, 0.66, 0.75, -PI / 2, 0.85], ['outils', 3.44, 0.2, 1.62, -1.4, 1], ['thermos', 3.4, 1.08, 1.5, 0.4, 1], ['bouee', 3.72, 1.95, 2.6, -PI / 2, 0.8],
      ],
      cachettes: [{ x: 1.95, z: 2.78, cap: 0, devant: [1.95, 2.0], nom: 'le casier' }],
      oeuvre: { id: 'clapet', p: [-3.68, 1.2, -1.75] },
      accus: [[1.0, 0, -1.95], [2.95, 0.922, -2.9, -0.12], [2.9, 0, 3.05]], pages: [[-1.9, 0.975, -2.42, 0.4]],
    },
    hall: {
      boite: [-5.5, -5, 5.5, 5],
      portes: [{ vers: 'galerie', x: 1.3, z: -5, n: [0, 1] }, { vers: 'atelier', x: 5.5, z: -0.4, n: [-1, 0] }, { vers: 'tunnel', x: 5.5, z: 2.7, n: [-1, 0] }, { vers: 'puits', x: -1.5, z: 5, n: [0, -1], titre: 'Jetée' }],
      murs: [[3.42, 4.1, 5.5, 5], [2.1, -3.98, 4.7, -3.22], [-3.78, -1.33, -1.62, -0.57], [-1.42, -4.25, -1.28, -2.83], [-1.42, -2.96, -0.4, -2.84]],
      ronds: [[-4.31, -2, 0.36], [4.31, -2, 0.36], [-0.4, -2.9, 0.34], [0.55, -2.9, 0.1], [-5.0, -3.35, 0.38]],
      meubles: [
        ['navire', -2.7, 0.88, -0.95, PI / 2, 1], ['dauphin', -5.0, 0.98, -3.35, 0.5, 0.72], ['plongee', -3.75, 0, 2.95, 0.6, 1, 0.98], ['banc', -5.1, 0, 0.75, PI / 2, 1, [0.34, 0.77]], ['banc', 2.2, 0, 4.58, PI, 1, [0.77, 0.34]],
        ['horloge', -5.24, 0, -0.85, PI / 2, 1, [0.24, 0.32]], ['valises', -3.6, 0, -4.7, 0, 1, [0.8, 0.16]], ['fauteuil', 0.62, 0, 4.3, 2.75, 1, 0.4], ['poubelle', 5.08, 0, 1.2, -PI / 2, 1, 0.33], ['caissiere', 3.05, 1.12, -3.6, PI, 1], ['baleine', 4.2, 1.12, -3.55, -0.5, 0.42], ['bouee', 0.4, 1.9, 4.92, PI, 1], ['conque', 2.45, 1.12, -3.5, 0.4, 1],
      ],
      cachettes: [{ x: -3.75, z: 2.95, cap: -1.0, devant: [-2.55, 2.2], nom: 'la cloche de plongée' }],
      oeuvre: { id: 'gene', p: [4.4, 0.75, 4.15] }, // le générateur, dans l'angle
      accus: [[3.4, 0, -4.4], [-5.0, 0, -4.5], [3.22, 0, 4.5]], pages: [[3.65, 1.125, -3.45, 0.2]],
    },
    galerie: {
      boite: [-4.5, -3.5, 4.5, 3.5],
      portes: [{ vers: 'hall', x: -4.5, z: 2.8, n: [1, 0] }],
      murs: [[1.75, 2.72, 2.95, 3.5]], ronds: [[-3.35, -2.2, 0.72], [-1.9, -2.2, 0.72], [-0.45, -2.2, 0.72], [2.75, -1.35, 0.86], [1.0, -3.05, 0.4]],
      meubles: [['casier', 4.1, 0, 1.55, -PI / 2, 1, [0.4, 0.72]], ['banc', -0.9, 0, 3.12, PI, 1, [0.77, 0.34]], ['requinbronze', 2.35, 0.78, 3.12, PI / 2, 0.48], ['raiebronze', 1.0, 0.83, -3.05, 0.3, 0.85], ['bouee', 0.75, 1.75, 3.42, PI, 0.9]],
      cachettes: [{ x: 3.98, z: 1.55, cap: PI / 2, devant: [3.2, 1.55], nom: 'le casier' }],
      oeuvre: { id: 'tube', p: [3.95, 1.2, -3.36] },
      accus: [[3.95, 0, 3.05], [-4.2, 0, -1.0], [1.85, 0, -3.1]], pages: [[-0.45, 0.62, 3.0, 0.5]],
    },
    tunnel: {
      portes: [{ vers: 'grotte', x: 0, z: -7, n: [0, 1] }, { vers: 'hall', x: -2, z: 6.8, n: [1, 0] }, { vers: 'tribord', x: 2, z: 6.8, n: [-1, 0] }],
      murs: [[-5, -12, -1.14, 5.6], [1.14, -12, 5, 5.6], [-5, -12, -0.6, -7], [0.6, -12, 5, -7], [-5, 5.4, -2, 6.2], [2, 5.4, 5, 6.2], [-5, 7.4, -2, 10], [2, 7.4, 5, 10], [-5, 8, 5, 10]],
      meubles: [['bidon', 1.62, 0, 7.62, 1, 1, 0.31], ['bouee', 0, 1.7, 7.92, PI, 1], ['caisse', -1.18, 0, 7.66, PI / 2, 0.9, [0.7, 0.32]], ['lance', 1.92, 1.4, 5.95, -PI / 2, 0.9]],
      accus: [[-0.78, 0, -5.6], [-1.3, 0.552, 7.66, 0.08]], pages: [[0.75, 0.02, -3.0, 0.8]],
    },
    grotte: {
      cercle: [0, -0.1, 3.2],
      portes: [{ vers: 'tunnel', x: 2.75, z: -2.3, n: [-0.767, 0.642] }],
      ronds: [[-0.5, -1.1, 1.42]],
      meubles: [['armoire', 1.75, 0, 2.2, -2.47, 1, 0.38], ['rocher', -2.75, -0.1, 1.55, 0.7, 0.75, 0.62], ['eboulis', -0.6, -0.05, 2.95, PI, 0.75, [0.8, 0.4]], ['rocherplat', 3.0, -0.15, 0.4, 0.2, 0.55, 0.52], ['corailcerveau', -2.1, 0, 2.35, 0, 0.9, 0.24], ['corailcerveau', 2.55, 0, 1.3, 1, 0.7], ['corailbranche', -2.95, 0, 0.55, 1, 1.1], ['corailrose', -2.4, 0, -2.0, 0.7, 1.1], ['corailrose', 1.1, 0, 2.75, 2.2, 0.8], ['corailbranche', 1.6, 0, -2.75, 2, 1], ['coffre', -2.75, 0, -0.75, PI / 2 - 0.3, 0.72, 0.34]],
      oeuvre: { id: 'manege', p: [1.6, 1.05, 2.0] },
      accus: [[0.55, 0, -2.85], [-1.6, 0, 1.75]], pages: [[-2.68, 0.46, -0.75, 1.9]],
    },
    // La remontée : deux volées de dix-sept marches dans un caisson de fer, du fond à la surface.
    puits: {
      boite: [-1.75, -4.6, 1.75, 4.6], volee: { h: 3.2, z: 2.6, marches: 17 },
      portes: [{ vers: 'hall', x: 0.9, z: 4.6, n: [0, -1] }, { vers: 'jetee', x: -0.9, z: 4.6, n: [0, -1], y: 6.4 }],
      murs: [[-0.07, -2.72, 0.07, 6.2]],
      meubles: [['bouee', 0, 4.75, -4.53, 0, 1], ['caisse', 1.3, 3.2, -4.28, 0.04, 0.8, [0.36, 0.28]], ['lance', -1.68, 7.75, 3.4, PI / 2, 0.9]],
      accus: [[1.3, 3.692, -4.28, 0.1]], pages: [],
    },
    jetee: {
      sol: 1.2, allee: { x: (z) => Math.sin(((7 - z) / 2.35) * 0.23) * 0.5, l: 1.02, z0: -19.6, z1: 7.7 },
      portes: [{ vers: 'puits', x: 0, z: 7.9, n: [0, -1], titre: 'Océanarium' }],
      murs: [[-4, 7.9, -0.6, 12], [0.6, 7.9, 4, 12]],
      meubles: [['ancre', 0.95, 1.2, -9.4, -1.2, 0.72, 0.3], ['caisse', 0.72, 1.2, 4.1, 0.05, 0.9, [0.33, 0.7]], ['tonneau', 0.98, 1.2, -14.6, 0.5, 0.95, 0.38], ['bouee', -0.95, 2.7, 7.86, PI, 1]],
      accus: [[0.72, 1.752, 4.1, 1.6], [0.7, 1.2, -18.6]], pages: [[0.9, 2.06, -14.6, 0.4]],
    },
  };

  // Murs d'une salle rectangulaire, ouverts devant chaque porte.
  for (const nom in SALLES) {
    const s = SALLES[nom]; s.murs = s.murs || []; s.ronds = (s.ronds || []).slice(); s.cachettes = s.cachettes || [];
    for (const p of s.portes) p.de = p.de || nom;
    for (const [, x, , z, , , e] of s.meubles) { if (Array.isArray(e)) s.murs.push([x - e[0], z - e[1], x + e[0], z + e[1]]); else if (e) s.ronds.push([x, z, e]); }
    if (!s.boite) continue;
    const [x0, z0, x1, z1] = s.boite, E = 1.6, pan = (axe, a, b, fait) => { const l = s.portes.filter(axe).map(fait).sort((p, q) => p - q); let d = a; for (const c of l) { s.murs.push([d, c - 0.6]); d = c + 0.6; } s.murs.push([d, b]); return s.murs.splice(-l.length - 1); };
    for (const [d, f] of pan((p) => p.n[0] > 0, z0 - E, z1 + E, (p) => p.z)) s.murs.push([x0 - E, d, x0, f]);
    for (const [d, f] of pan((p) => p.n[0] < 0, z0 - E, z1 + E, (p) => p.z)) s.murs.push([x1, d, x1 + E, f]);
    for (const [d, f] of pan((p) => p.n[1] > 0, x0 - E, x1 + E, (p) => p.x)) s.murs.push([d, z0 - E, f, z0]);
    for (const [d, f] of pan((p) => p.n[1] < 0, x0 - E, x1 + E, (p) => p.x)) s.murs.push([d, z1, f, z1 + E]);
  }

  const borne = (x, a, b) => Math.max(a, Math.min(b, x));
  // Profondeur d'un point dans une porte (0 sur le mur, positif dans le sas) et écart à son axe.
  const dansPorte = (p, x, z) => { const dx = x - p.x, dz = z - p.z; return { prof: -(dx * p.n[0] + dz * p.n[1]), ecart: Math.abs(dx * p.n[1] - dz * p.n[0]) }; };

  // Un rond de rayon r glisse le long des meubles et des parois. o : { ferme, ronds }.
  function buter(esp, q, r, o) {
    const s = SALLES[esp]; if (!s) return q;
    const rects = o && o.ferme && s.ecoutille ? s.murs.concat([s.ecoutille]) : s.murs, ronds = o && o.ronds ? s.ronds.concat(o.ronds) : s.ronds;
    for (let k = 0; k < 2; k++) {
      for (const [x0, z0, x1, z1] of rects) {
        const px = borne(q.x, x0, x1), pz = borne(q.z, z0, z1), dx = q.x - px, dz = q.z - pz, d = Math.hypot(dx, dz);
        if (d >= r) continue;
        if (d > 1e-4) { q.x = px + (dx / d) * r; q.z = pz + (dz / d) * r; }
        else { const l = [[q.x - x0, -1, 0], [x1 - q.x, 1, 0], [q.z - z0, 0, -1], [z1 - q.z, 0, 1]].sort((a, b) => a[0] - b[0])[0]; q.x += l[1] * (l[0] + r); q.z += l[2] * (l[0] + r); }
      }
      for (const [x, z, R] of ronds) { const dx = q.x - x, dz = q.z - z, d = Math.hypot(dx, dz) || 0.001, m = R + r; if (d < m) { q.x = x + (dx / d) * m; q.z = z + (dz / d) * m; } }
      if (s.cercle) { // paroi ronde, sauf dans l'axe de la porte
        const [x, z, R] = s.cercle, dx = q.x - x, dz = q.z - z, d = Math.hypot(dx, dz) || 0.001, p = s.portes.find((c) => { const e = dansPorte(c, q.x, q.z); return e.prof > -1.2 && e.ecart < 0.9; });
        if (p) { const e = dansPorte(p, q.x, q.z), l = 0.6 - r; if (d > R - r && e.ecart > l) { const sg = Math.sign((q.x - p.x) * p.n[1] - (q.z - p.z) * p.n[0]), t = e.ecart - l; q.x -= sg * p.n[1] * t; q.z += sg * p.n[0] * t; } }
        else if (d > R - r) { q.x = x + (dx / d) * (R - r); q.z = z + (dz / d) * (R - r); }
      }
      if (s.allee) { const c = s.allee.x(q.z); if (q.z < s.allee.z1) q.x = borne(q.x, c - s.allee.l + r, c + s.allee.l - r); q.z = Math.max(q.z, s.allee.z0 + r); }
    }
    return q;
  }

  const lieuDe = (esp, x) => (esp !== 'cabine' ? esp : x < -3.46 ? 'babord' : x > 3.46 ? 'tribord' : 'cabine');
  // La porte franchie, s'il y en a une ; puis l'endroit où l'on ressort.
  // SEUIL : à mi-passage, là où une salle cède la place à l'autre.
  const SEUIL = 0.62;
  const franchie = (esp, x, z) => SALLES[esp].portes.find((p) => { const e = dansPorte(p, x, z); return e.prof > SEUIL && e.ecart < 0.7; }) || null;
  const retour = (p) => SALLES[espace(p.vers)].portes.find((q) => q.vers === p.de);
  const arrivee = (p, prof) => { const q = retour(p), k = prof === undefined ? 0.3 : prof; return { lieu: p.vers, x: q.x - q.n[0] * k, z: q.z - q.n[1] * k, cap: Math.atan2(-q.n[0], -q.n[1]), porte: q }; };
  // Le même point vu de la salle d'en face : les deux moitiés du passage se prolongent.
  function traverser(p, x, z) {
    const q = retour(p), dx = x - p.x, dz = z - p.z, lat = -(dx * p.n[1] - dz * p.n[0]), prof = 2 * SEUIL + dx * p.n[0] + dz * p.n[1];
    return { lieu: p.vers, x: q.x - q.n[0] * prof + q.n[1] * lat, z: q.z - q.n[1] * prof - q.n[0] * lat, porte: q, tour: Math.atan2(q.n[0], q.n[1]) - Math.atan2(-p.n[0], -p.n[1]) };
  }
  const porteVers = (de, vers) => SALLES[espace(de)].portes.find((p) => p.vers === vers && p.de === zone(de));

  // Hauteur du sol : socles de la galerie, estrade du manège, jetée.
  const pas = (a, b, x) => { const t = borne((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, SOCLES = [[-3.35, -2.2], [-1.9, -2.2], [-0.45, -2.2]];
  // Les volées du puits, l'une à droite en montant, l'autre à gauche au retour.
  const volees = (x, z) => { const { h, z: d } = SALLES.puits.volee; return x > 0 ? h * borne((d - z) / (2 * d), 0, 1) : h + h * borne((z + d) / (2 * d), 0, 1); };
  const sol = (lieu, x, z) => lieu === 'puits' ? volees(x, z) : lieu === 'galerie' ? 0.27 * (1 - pas(0.6, 1.05, Math.min(...SOCLES.map((p) => Math.hypot(x - p[0], z - p[1]))))) : lieu === 'grotte' ? 0.23 * (1 - pas(1.15, 1.6, Math.hypot(x + 0.5, z + 1.1))) : (SALLES[lieu] && SALLES[lieu].sol) || 0;

  // --- chemins ------------------------------------------------------------------
  // Une grille par salle, calculée une fois : de quoi contourner les meubles.
  const PAS = 0.22, grilles = {};
  function grille(esp) {
    if (grilles[esp]) return grilles[esp];
    const s = SALLES[esp], b = s.boite ? s.boite.map((v, i) => v + (i < 2 ? -1 : 1)) : esp === 'cabine' ? [-14.7, -2, 14.7, 1.2] : s.cercle ? [-4.6, -4.4, 4.6, 4.2] : s.allee ? [-2, s.allee.z0, 2, 9] : [-3.2, -8.2, 3.2, 8.2];
    const nx = Math.ceil((b[2] - b[0]) / PAS) + 1, nz = Math.ceil((b[3] - b[1]) / PAS) + 1, libre = new Uint8Array(nx * nz), R = 0.34;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = b[0] + i * PAS, z = b[1] + j * PAS, q = buter(esp, { x, z }, R, {});
      if (Math.hypot(q.x - x, q.z - z) < 0.02 && s.portes.every((p) => { const e = dansPorte(p, x, z); return e.prof < 0.12 || (e.ecart < 0.5 && e.prof < 1); }) && !(esp === 'cabine' && Math.abs(x) < X0)) libre[j * nx + i] = 1;
    }
    return (grilles[esp] = { b, nx, nz, libre });
  }
  // Les étapes d'un point à un autre, la dernière étant le but lui-même.
  function chemin(esp, x0, z0, x1, z1) {
    const G = grille(esp), { b, nx, nz, libre } = G, but = [x1, z1];
    const case_ = (x, z) => { const i = Math.round((x - b[0]) / PAS), j = Math.round((z - b[1]) / PAS); let m = -1, md = 1e9; for (let r = 0; r < 14 && (m < 0 || r * r < md); r++) for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) { if (Math.max(Math.abs(u), Math.abs(v)) !== r) continue; const a = i + u, c = j + v; if (a < 0 || c < 0 || a >= nx || c >= nz || !libre[c * nx + a]) continue; const d = u * u + v * v; if (d < md) { md = d; m = c * nx + a; } } return m; };
    const dep = case_(x0, z0), fin = case_(x1, z1);
    if (dep < 0 || fin < 0 || dep === fin) return [but];
    // Dijkstra par seaux, du but vers le départ
    const cout = new Float32Array(nx * nz).fill(1e9), seaux = [[fin]]; cout[fin] = 0;
    for (let k = 0; k < seaux.length && cout[dep] > k; k++) for (const n of seaux[k] || []) {
      const i = n % nx, j = (n / nx) | 0;
      for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) {
        const a = i + u, c = j + v, q = c * nx + a; if ((!u && !v) || a < 0 || c < 0 || a >= nx || c >= nz || !libre[q] || (u && v && (!libre[j * nx + a] || !libre[c * nx + i]))) continue;
        const d = cout[n] + (u && v ? 1.414 : 1); if (d < cout[q] - 1e-3) { cout[q] = d; const w = Math.ceil(d); (seaux[w] = seaux[w] || []).push(q); }
      }
    }
    if (cout[dep] > 1e8) return [but];
    const l = []; let n = dep;
    for (let g = 0; g < 400 && n !== fin; g++) { l.push([b[0] + (n % nx) * PAS, b[1] + ((n / nx) | 0) * PAS]); let m = n, mc = cout[n]; const i = n % nx, j = (n / nx) | 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const a = i + u, c = j + v, q = c * nx + a; if (a < 0 || c < 0 || a >= nx || c >= nz || cout[q] >= mc || (u && v && (!libre[j * nx + a] || !libre[c * nx + i]))) continue; mc = cout[q]; m = q; } if (m === n) break; n = m; }
    l.push([b[0] + (fin % nx) * PAS, b[1] + ((fin / nx) | 0) * PAS]); if (Math.hypot(l[l.length - 1][0] - x1, l[l.length - 1][1] - z1) > 0.05) l.push(but); else l[l.length - 1] = but;
    // on tend la corde : seules restent les étapes utiles
    const r = []; let i = 0; if (Math.hypot(l[0][0] - x0, l[0][1] - z0) > PAS * 1.2) r.push(l[0]); // on sort d'abord du meuble où l'on se tenait
    while (i < l.length - 1) { let k = Math.min(l.length - 1, i + 60); while (k > i + 1 && !droit(esp, l[i], l[k])) k--; r.push(l[k]); i = k; }
    return r.length ? r : [but];
  }
  // Rien entre ces deux points ?
  function droit(esp, a, c) { const { b, nx, nz, libre } = grille(esp), d = Math.hypot(c[0] - a[0], c[1] - a[1]), n = Math.ceil(d / (PAS * 0.5)); for (let k = 1; k < n; k++) { const i = Math.round((a[0] + ((c[0] - a[0]) * k) / n - b[0]) / PAS), j = Math.round((a[1] + ((c[1] - a[1]) * k) / n - b[1]) / PAS); if (i < 0 || j < 0 || i >= nx || j >= nz || !libre[j * nx + i]) return false; } return true; }

  // Nombre de portes entre deux lieux.
  const LIENS = {}; for (const e in SALLES) for (const p of SALLES[e].portes) (LIENS[p.de] = LIENS[p.de] || []).push(p.vers); LIENS.cabine = ['babord', 'tribord']; LIENS.babord.push('cabine'); LIENS.tribord.push('cabine');
  function ecart(a, b) { const vus = { [zone(a)]: 0 }, f = [zone(a)]; while (f.length) { const q = f.shift(); if (q === zone(b)) return vus[q]; for (const v of LIENS[q] || []) if (vus[v] === undefined) { vus[v] = vus[q] + 1; f.push(v); } } return 9; }

  // Une position reçue d'un autre joueur est ramenée dans sa salle.
  function borner(lieu, x, z) {
    const e = espace(lieu), s = SALLES[e], b = s.boite || (e === 'cabine' ? [-X1, ZA, X1, ZB] : s.cercle ? [s.cercle[0] - 3.7, s.cercle[1] - 3.7, s.cercle[0] + 3.7, s.cercle[1] + 3.7] : s.allee ? [-1.6, s.allee.z0, 1.6, 8] : [-2, -7, 2, 8]);
    return [borne(x, b[0] - 0.9, b[2] + 0.9), borne(z, b[1] - 0.9, b[3] + 0.9)];
  }

  root.Carte = { SEUIL, traverser, L, ZA, ZB, ZP, X0, X1, DC, SALLES, NOMS, LIENS, espace, zone, buter, lieuDe, franchie, retour, arrivee, porteVers, dansPorte, sol, ecart, borner, chemin, droit, grille };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.Carte;
})(typeof globalThis !== 'undefined' ? globalThis : this);
