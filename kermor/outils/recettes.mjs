// Ce qu'on garde de chaque modèle, à quelle taille, et où sont ses articulations.
// Les positions d'os sont données en fraction de la hauteur du personnage.
const D = Math.PI / 180, pas = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// La Vive : le poisson-lézard sort du col, se dresse, puis se penche en avant.
const vive = (() => {
  const S = 0.95, L1 = 0.3, R = 0.16, A = 98 * D, L2 = L1 + R * A, brut = [];
  const courbe = (l) => { const a = l < L1 ? 0 : Math.min(A, (l - L1) / R), c = [0, 0, 0]; if (l <= L1) c[1] = l; else { c[1] = L1 + R * Math.sin(a); c[2] = R * (1 - Math.cos(a)); if (l > L2) { c[1] += Math.cos(A) * (l - L2); c[2] += Math.sin(A) * (l - L2); } } return [c, a]; };
  // le corps s'amincit vers le bas pour tenir dans le col
  const place = (u, v, z) => { const [c, a] = courbe((0.5 - u) * S), e = 0.6 + 0.4 * pas(0.02, 0.34, (0.5 - u) * S), h = (v - 0.17) * S * e; return [z * S * e, c[1] + Math.sin(a) * h, c[2] - Math.cos(a) * h]; };
  return {
    deforme: (p, n) => { const u = p[0], v = p[1] + 0.17, a = courbe((0.5 - u) * S)[1]; brut.push([u, v]); return [place(u, v, p[2]), [n[2], Math.cos(a) * -n[0] + Math.sin(a) * n[1], Math.sin(a) * -n[0] - Math.cos(a) * n[1]]]; },
    poids: () => brut.map(([u, v]) => { const m = pas(-0.15, -0.26, u) * (1 - pas(-0.01, 0.01, v - (0.13 + Math.max(0, -0.24 - u) * 0.3))), t = pas(0.2, -0.05, u); return [(1 - t) * (1 - m), t * (1 - m), m]; }),
    os: [['cou', null, [0, 0, 0]], ['crane', 'cou', courbe(0.5)[0]], ['machoire', 'crane', place(-0.215, 0.125, 0)]],
  };
})();

const pattes = ['pince', 'pat1', 'pat2', 'pat3'];
const patteDe = (z, x) => { // les noms d'os se répètent dans le fichier : on trie par position
  const a = Math.atan2(z, Math.abs(x)); return a > 0.55 ? 'pince' : a > -0.02 ? 'pat1' : a > -0.45 ? 'pat2' : 'pat3'; };

export const MODELES = [
  // --- pensionnaires
  { nom: 'scaphandre', src: 'combi_t', tri: 10500, taille: ['y', 1.9], type: 'humain', os: { bassin: [0, 0.5, 0.04], torse: [0, 0.6, 0.04], poitrine: [0, 0.71, 0.03], tete: [0, 0.835, 0.045], ep: [0.125, 0.768, 0.045], co: [0.232, 0.687, 0.05], po: [0.312, 0.612, 0.055], ha: [0.068, 0.5, 0.045], ge: [0.076, 0.3, 0.04], pi: [0.082, 0.075, 0.035] },
    force: (p) => (p[1] > 0.835 && Math.abs(p[0]) < 0.1 && p[2] > -0.05 ? 'tete' : Math.abs(p[0]) < 0.1 && p[2] < -0.045 && p[1] > 0.58 ? 'poitrine' : null), rayons: { bras: 0.05, jambe: 0.07 } },
  { nom: 'carmagnole', src: 'combi_bronze', tri: 11000, taille: ['y', 1.82], type: 'humain', os: { bassin: [0, 0.44, -0.06], torse: [0, 0.53, -0.06], poitrine: [0, 0.63, -0.05], tete: [0, 0.76, -0.02], ep: [0.155, 0.7, -0.005], co: [0.222, 0.53, -0.01], po: [0.225, 0.415, 0.07], ha: [0.08, 0.42, -0.06], ge: [0.088, 0.245, -0.02], pi: [0.09, 0.075, -0.075] },
    force: (p) => (p[1] > 0.8 ? 'tete' : null), rayons: { tronc: 0.14, bras: 0.055, jambe: 0.075, tete: 0.15 } },
  { nom: 'vive', src: 'r_lezard', tri: 12000, taille: ['x', 1], origine: 'centre', type: 'os', ...vive },
  { nom: 'baudroie', src: 'baudroie_a', tri: 9500, tourne: [0, 90 * D, 0], taille: ['z', 1.95], origine: 'centre', type: 'os', os: [['corps', null, [0, 0, 0]], ['machoire', 'corps', 'Jaw'], ['tige', 'corps', 'Esca1'], ['tige2', 'tige', 'Esca4'], ['bulbe', 'tige2', 'Esca7'], ['dorsale', 'corps', 'Fin_Top'], ['nagD', 'corps', 'Fin_Left'], ['nagG', 'corps', 'Fin_Right'], ['queue', 'corps', 'Body2'], ['queue2', 'queue', 'Fin_Tail3']],
    vers: (n) => (n === 'Jaw' ? 'machoire' : /^Esca[1-3]$/.test(n) ? 'tige' : /^Esca[4-6]$/.test(n) ? 'tige2' : n === 'Esca7' ? 'bulbe' : n === 'Fin_Top' ? 'dorsale' : n === 'Fin_Left' ? 'nagD' : n === 'Fin_Right' ? 'nagG' : /^Fin_Tail[3-7]$/.test(n) ? 'queue2' : /^(Body2|Fin_Tail)/.test(n) ? 'queue' : /^(Head|Body1|_root)/.test(n) ? 'corps' : null) },
  { nom: 'crabe', src: 'crabe_roc', tri: 12500, taille: ['x', 2.2], type: 'os', crabe: true,
    os: [['corps', null, [0, 0.5, 0]]].concat(...pattes.map((p) => [[p + 'G', 'corps', p + 'G:1'], [p + 'G2', p + 'G', p + 'G:2'], [p + 'D', 'corps', p + 'D:1'], [p + 'D2', p + 'D', p + 'D:2']])),
    vers: (n, x) => { if (!/^leg[1-9]/.test(n) || /end/.test(n)) return /end/.test(n) ? null : 'corps'; const k = +(/^leg\d_(\d)/.exec(n) || [0, 0])[1]; if (k === 0) return 'corps'; return patteDe(x[2], x[0]) + (x[0] < 0 ? 'G' : 'D') + (k >= 3 ? '2' : ''); } },
  { nom: 'masque', src: 'm_porcelaine', tri: 1800, erreur: 0.1, tourne: [90 * D, 0, 0], taille: ['y', 0.27], origine: 'centre', tex: 512, texN: 512 },
  { nom: 'poulpe', src: 'r_poulpe', tri: 6000, taille: ['y', 1.15], type: 'os', tex: 1024, texN: 1024, os: [['tete', null, [0, 0.3, 0]], ['manteau', 'tete', [0, 0.55, -0.02]], ['pointe', 'manteau', [0, 0.86, -0.02]]],
    poids: (P) => P.map((p) => { const a = pas(0.48, 0.64, p[1]), b = pas(0.72, 1.0, p[1]); return [1 - a, a * (1 - b), a * b]; }) },
  { nom: 'casque', src: 'casque_c', tri: 9000, taille: ['y', 0.56] },
  // --- gardiens
  { nom: 'yann', src: 'j_ouvrier', tri: 13000, coupe: (c, m) => m !== 'shirt' || c[1] > 1.17, taille: ['y', 1.8], type: 'mixamo' },
  { nom: 'titouan', src: 'j_pompier', tri: 13000, taille: ['y', 1.84], type: 'mixamo' },
  { nom: 'goulven', src: 'r_phare', tri: 14000, tourne: [0, -90 * D, 0], taille: ['y', 1.8], type: 'humain', os: { bassin: [0, 0.46, 0.01], torse: [0, 0.54, 0.01], poitrine: [0, 0.64, 0.01], tete: [0, 0.8, 0.02], ep: [0.125, 0.755, -0.03], co: [0.145, 0.6, -0.06], po: [0.06, 0.485, -0.115], ha: [0.065, 0.42, 0], ge: [0.08, 0.235, -0.01], pi: [0.085, 0.06, -0.04] }, rayons: { tronc: 0.12, bras: 0.0005, jambe: 0.065, tete: 0.1 } },
  { nom: 'fanch', src: 'r_patron', tranche: true, tri: 14000, taille: ['y', 1.68], type: 'humain', os: { bassin: [0, 0.42, -0.01], torse: [0, 0.52, 0], poitrine: [0, 0.64, 0], tete: [0, 0.8, 0.02], ep: [0.155, 0.745, -0.03], co: [0.235, 0.58, -0.04], po: [0.262, 0.44, -0.01], ha: [0.085, 0.36, -0.02], ge: [0.105, 0.21, -0.03], pi: [0.11, 0.06, -0.05] }, rayons: { tronc: 0.17, bras: 0.055, jambe: 0.08, tete: 0.11 } },
  { nom: 'maiwenn', src: 'k_pecheuse', tri: 17000, materiaux: { headhands: { couleur: [2.1, 1.95, 1.85], metal: 0 }, clothes: { couleur: [1.25, 1.28, 1.25], metal: 0 }, hair: { metal: 0, rug: 0.7 }, eyesmouth: { metal: 0, rug: 0.35 }, brows_lashes: { metal: 0 } }, taille: ['y', 1.66], type: 'humain', os: { bassin: [0, 0.53, 0], torse: [0, 0.61, 0], poitrine: [0, 0.7, 0], tete: [0, 0.86, 0], ep: [0.105, 0.8, -0.02], co: [0.185, 0.7, -0.02], po: [0.25, 0.6, 0.02], ha: [0.055, 0.5, 0], ge: [0.055, 0.28, -0.01], pi: [0.055, 0.07, -0.03] }, rayons: { tronc: 0.1, bras: 0.035, jambe: 0.055, tete: 0.09 } },
  { nom: 'gwenael', src: 'r_pecheur', tranche: true, tri: 14000, tourne: [0, -90 * D, 0], taille: ['y', 1.62], type: 'humain', os: { bassin: [0, 0.45, -0.06], torse: [0, 0.52, -0.05], poitrine: [0, 0.61, -0.04], tete: [0, 0.735, -0.02], ep: [0.108, 0.675, -0.025], co: [0.148, 0.56, -0.01], po: [0.178, 0.455, 0.04], ha: [0.062, 0.42, -0.065], ge: [0.072, 0.25, -0.06], pi: [0.088, 0.075, -0.075] },
    force: (p) => (p[1] > 0.77 ? 'tete' : null), rayons: { tronc: 0.12, bras: 0.045, jambe: 0.065 } },
  { nom: 'soizic', src: 'j_combi', tri: 12000, taille: ['y', 1.72], type: 'humain', os: { bassin: [0, 0.54, 0], torse: [0, 0.62, -0.01], poitrine: [0, 0.72, -0.02], tete: [0, 0.85, -0.015], ep: [0.112, 0.785, -0.02], co: [0.205, 0.71, -0.015], po: [0.29, 0.655, 0.015], ha: [0.062, 0.52, 0], ge: [0.085, 0.3, -0.035], pi: [0.096, 0.075, -0.03] },
    force: (p) => (p[1] > 0.86 && Math.abs(p[0]) < 0.1 ? 'tete' : null), rayons: { bras: 0.05, jambe: 0.07 } },
  // --- objets de la cabine
  { nom: 'cloche', src: 'o_cloche', tri: 5000, taille: ['y', 0.62], tex: 512, texN: 512 },
  { nom: 'ordinateur', src: 'o_pc', tri: 3000, tourne: [0, -90 * D, 0], taille: ['y', 0.54], tex: 1024, texN: 512 },
  { nom: 'roue', src: 'o_volant', tri: 9000, taille: ['x', 0.42], origine: 'centre', coupe: (c) => c[1] > -3.452, tex: 512, texN: 512 },
  { nom: 'colonne', src: 'o_volant', tri: 6000, taille: ['y', 0.92], coupe: (c) => c[1] <= -3.44, tex: 512, texN: 512 },
  { nom: 'pompe', src: 'o_pompe', tri: 7500, taille: ['x', 1.15], tex: 1024, texN: 1024 },
  { nom: 'casier', src: 'o_casier', tri: 3500, tourne: [0, -90 * D, 0], taille: ['y', 1.95], tex: 512, texN: 512 },
  { nom: 'radio', src: 'o_radio', tri: 4000, taille: ['x', 0.7], tex: 1024, texN: 512 },
  { nom: 'tableau', src: 'o_tableau', tri: 5000, erreur: 0.08, taille: ['y', 0.5], origine: 'centre', tex: 512, texN: 512 },
  { nom: 'vanne', src: 'o_vanne', tri: 5000, taille: ['y', 0.46], origine: 'centre', tex: 512, texN: 512 },
  { nom: 'televiseur', src: 'ph_Television_01', tri: 3000, taille: ['x', 0.62], tex: 1024, texN: 512 },
  { nom: 'tabouret', src: 'ph_metal_stool_02', tri: 2500, taille: ['y', 0.52], tex: 512, texN: 512 },
  { nom: 'lampe', src: 'ph_hanging_industrial_lamp', tri: 3000, taille: ['y', 0.62], tex: 512, texN: 512 },
  { nom: 'projecteur', src: 'ph_portable_searchlight', tri: 3000, taille: ['y', 0.3], origine: 'centre', tex: 512, texN: 512 },
  { nom: 'bottes', src: 'ph_rubber_boots', tri: 1800, taille: ['y', 0.38], tex: 512, texN: 512 },
  { nom: 'gilet', src: 'ph_life_jacket', tri: 3000, taille: ['y', 0.6], tex: 512, texN: 512 },
  { nom: 'outils', src: 'ph_metal_toolbox', tri: 2500, taille: ['x', 0.46], tex: 512, texN: 512 },
  { nom: 'thermos', src: 'ph_modified_thermos', tri: 1500, taille: ['y', 0.31], tex: 512, texN: 512 },
  { nom: 'bureau', src: 'ph_metal_office_desk', tri: 2500, taille: ['x', 1.55], tex: 512, texN: 512 },
  { nom: 'bidon', src: 'ph_barrel_03', tri: 1800, taille: ['y', 0.88], tex: 512, texN: 512 },
  { nom: 'caisse', src: 'ph_wooden_crate_02', tri: 1500, taille: ['x', 0.7], tex: 512, texN: 512 },
  { nom: 'applique', src: 'ph_industrial_wall_lamp', tri: 3000, taille: ['y', 0.34], origine: 'centre', tex: 512, texN: 512 },
  // --- mobilier des salles
  { nom: 'bouee', src: 'ph_lifebuoy', tri: 1600, taille: ['y', 0.74], origine: 'centre', tex: 512, texN: 512 },
  { nom: 'banc', src: 'ph_painted_wooden_bench', tri: 630, taille: ['x', 1.5], tex: 512, texN: 512 },
  { nom: 'caissiere', src: 'ph_CashRegister_01', tri: 2600, taille: ['x', 0.46], tex: 512, texN: 512 },
  { nom: 'horloge', src: 'ph_vintage_grandfather_clock_01', tri: 3000, taille: ['y', 2.05], tex: 512, texN: 512 },
  { nom: 'navire', src: 'r_navire', tri: 10000, taille: ['y', 1.25], tex: 512, texN: 512, sansRelief: true },
  { nom: 'baleine', src: 'ph_bronze_whale_statue', tri: 2600, taille: ['y', 0.95], tex: 512, texN: 512 },
  { nom: 'raiebronze', src: 'ph_bronze_ray_statue', tri: 1844, taille: ['y', 0.62], tex: 512, texN: 512 },
  { nom: 'requinbronze', src: 'ph_bronze_shark_statue', tri: 2400, taille: ['x', 1.05], tex: 512, texN: 512 },
  { nom: 'conque', src: 'ph_lambis_shell', tri: 1800, taille: ['x', 0.34], tex: 512, texN: 256 },
  { nom: 'dauphin', src: 'r_s_dauphin', tri: 4200, taille: ['x', 0.95], tex: 512, sansRelief: true },
  { nom: 'valises', src: 'ph_vintage_suitcase', tri: 2600, taille: ['x', 1.55], tex: 512, texN: 512 },
  { nom: 'poubelle', src: 'ph_metal_trash_can', tri: 2000, coupe: (c) => c[0] < 0, taille: ['y', 0.82], tex: 512, texN: 512 },
  { nom: 'fauteuil', src: 'ph_wheelchair_01', tri: 7000, erreur: 0.06, taille: ['y', 0.92], tex: 512, texN: 512 },
  { nom: 'plongee', src: 'o_plongee', tri: 5200, coupe: (c) => c[1] > 0.14, taille: ['y', 2.1], tex: 1024 },
  { nom: 'rayonnage', src: 'ph_worn_metal_rack', tri: 2200, taille: ['y', 1.75], tex: 512, texN: 512 },
  { nom: 'chariot', src: 'ph_tool_cart', tri: 4200, taille: ['y', 0.88], tex: 512, texN: 512 },
  { nom: 'coffreoutils', src: 'ph_metal_tool_chest', tri: 2600, taille: ['x', 0.72], tex: 512, texN: 512 },
  { nom: 'etau', src: 'ph_bench_vice_01', tri: 1800, taille: ['x', 0.34], tex: 512, texN: 512 },
  { nom: 'perceuse', src: 'ph_old_drill_press', tri: 4200, taille: ['y', 1.75], tex: 512, texN: 512 },
  { nom: 'escabeau', src: 'ph_wooden_ladder', tri: 1800, taille: ['y', 1.5], tex: 512, texN: 512 },
  { nom: 'diable', src: 'ph_hand_truck', tri: 3000, taille: ['y', 1.25], tex: 512, texN: 256 },
  { nom: 'compresseur', src: 'ph_old_military_compressor', tri: 7000, taille: ['y', 0.98], tex: 512, texN: 512 },
  { nom: 'generateur', src: 'o_generateur', tri: 11000, tourne: [0, 0, 0], taille: ['z', 1.32], tex: 1024, texN: 1024 },
  { nom: 'tiroirs', src: 'ph_vintage_wooden_drawer_01', tri: 1800, taille: ['y', 0.8], tex: 512, texN: 512 },
  { nom: 'armoire', src: 'ph_utility_box_01', tri: 1600, taille: ['y', 1.35], tex: 512, texN: 512 },
  { nom: 'neon', src: 'ph_caged_hanging_light', tri: 3400, taille: ['x', 1.16], tex: 512, texN: 512 },
  { nom: 'lance', src: 'ph_garden_hose_wall_mounted_01', tri: 3000, taille: ['y', 0.56], origine: 'centre', tex: 512, texN: 512 },
  { nom: 'tonneau', src: 'ph_wine_barrel_01', tri: 1600, taille: ['y', 0.9], tex: 512, texN: 512 },
  { nom: 'torche', src: 'ph_vintage_flashlight', tri: 2200, taille: ['y', 0.2], tex: 512, texN: 512 },
  // --- sous l'eau
  { nom: 'raie', src: 'r_f_raie', tri: 3300, tourne: [0, 90 * D, 0], taille: ['x', 1.5], origine: 'centre', tex: 1024, texN: 512 },
  { nom: 'requin', src: 'r_f_requin', tri: 3000, tourne: [0, 90 * D, 0], taille: ['z', 3.4], origine: 'centre', tex: 1024, texN: 512 },
  { nom: 'poisson', src: 'r_f_carassin', tri: 700, tourne: [0, 90 * D, 0], taille: ['z', 0.3], origine: 'centre', tex: 512, sansRelief: true },
  { nom: 'corailrose', src: 'r_c_rose', tri: 2600, taille: ['y', 0.8], tex: 512, texN: 256 },
  { nom: 'corailbranche', src: 'r_c_branche', tri: 2600, taille: ['x', 0.7], tex: 512, texN: 256 },
  { nom: 'corailcerveau', src: 'r_c_cerveau', tri: 2100, taille: ['y', 0.5], tex: 512, texN: 256 },
  { nom: 'rocher', src: 'r_rocher', tri: 2600, taille: ['x', 1.6], tex: 512, texN: 512 },
  { nom: 'rocherplat', src: 'ph_rock_09', tri: 2200, taille: ['x', 1.8], tex: 512, texN: 512 },
  { nom: 'eboulis', src: 'ph_namaqualand_boulder_02', tri: 3200, taille: ['x', 2.2], tex: 512, texN: 512 },
  { nom: 'ancre', src: 'r_ancre', tri: 2600, taille: ['y', 1.5], tex: 512, texN: 256 },
  { nom: 'coffre', src: 'ph_treasure_chest', tri: 3200, taille: ['x', 0.95], tex: 512, texN: 512 },
  { nom: 'canon', src: 'ph_cannon_01', tri: 4200, taille: ['x', 1.9], tex: 512, texN: 512 },
  { nom: 'pneu', src: 'ph_old_tyre', tri: 1200, taille: ['x', 0.7], tex: 512, texN: 512 },
  { nom: 'balise', src: 'ph_ocean_buoy', tri: 3200, taille: ['y', 1.9], tex: 512, texN: 512 },
];

// Matières photographiées des décors : [nom dans le jeu, source, taille, réglages]
export const MATIERES = [
  // nom dans le jeu, source, taille, relief ajouté depuis la carte de hauteur
  ['tole', 'metal_plate_02', 1024, 3], ['plancher', 'metal_plate', 1024, 0], ['rouille', 'rust_coarse_01', 1024, 0], ['ecaille', 'rusty_metal_04', 1024, 2], ['beton', 'damaged_concrete_floor_02', 1024, 2], ['carreaux', 'square_tiles_03', 1024, 0], ['damier', 'floor_tiles_06', 1024, 3], ['roche', 'rock_face_03', 1024, 0], ['sable', 'damp_beach_sand', 1024, 0], ['peinture', 'painted_concrete', 1024, 2], ['bois', 'dark_wood', 1024, 4],
];
