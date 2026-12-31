// Le joueur de cet écran : regarder, marcher, piloter, viser et utiliser. Clavier, souris et doigts.
(function () {
  'use strict';
  const { borner, RAD, PHASE, PLATEAU, siege } = { ...window.Regles, siege: window.Plan.siege }, Plan = window.Plan, E = window.Equipe, S = window.Scene, Tx = window.Textes, Son = window.Son, Pa = window.Paroles, C = Plan.COCKPIT, B = Plan.BOUTONS, PIE = Math.PI;
  const DEPART = { pilote: [-0.2, -9.3], cabine: [0.1, -4.4] };
  const J = {
    x: 0, z: -9, y: 0, yaw: 0, pitch: 0, roulis: 0, h: Plan.YEUX, st: 0, vx: 0, vz: 0, marche: 0, pas: 0, geste: 0, coup: 0, sonne: 0, chute: 0, manche: [0, 0, 0], tactile: false, cible: null, second: null, fait: 0, sens: 1, inverse: false, zoom: 0, actif: false, souffle: 1, guide: '', loupe: false, vx0: 0,
    surCible() {}, surDire() {}, surRaccourci() { return false; },
  };
  const touches = new Set(), pousse = { act: false, acte: 0, joy: [0, 0], auto: 0 };
  const moi = () => E.vol && E.vol.jou[E.K], porteurs = () => E.vol.pax[moi().po];

  J.placer = (pilote) => { J.chute = J.sonne = J.vx = J.vz = J.coup = 0; J.manche = [0, 0, 0]; J.pitch = -0.08; J.h = 1.55; J.yaw = 0; J.roulis = 0; J.st = 0; J.y = 0; [J.x, J.z] = pilote ? DEPART.pilote : DEPART.cabine; if (pilote) { J.asseoir(1); } else J.yaw = PIE; };
  J.asseoir = (n) => { if (n && Object.keys(E.vol.jou).some((k) => k !== E.K && E.vol.jou[k].st === n)) { J.surDire('La place est prise'); return; } E.agir('poste', n); J.st = n; J.loupe = false; J.tSt = performance.now(); if (n === 1 || n === 2) { const s = n === 1 ? C.pilote : C.copilote; J.x = s.x; J.z = s.z + 0.14; J.y = 0; J.yaw = 0; J.pitch = -0.2; } else if (n === 3) { J.x = 0; J.z = 12.1; J.yaw = PIE; J.pitch = 0.1; } else if (n === 4) { J.x = Plan.PIANO.x; J.z = Plan.PIANO.z; J.yaw = -PIE / 2; J.pitch = -0.3; } };
  J.lever = () => { const n = J.st; if (!n) return; J.loupe = J.vise = false; E.agir('poste', 0); J.st = 0; J.tSt = performance.now(); J.manche = [0, 0, 0]; if (n < 3) { J.x = 0; J.z = -9.4; J.yaw = PIE; J.pitch = -0.1; } else if (n === 3) { J.x = 0.7; J.z = 11.6; J.yaw = 0; } else { J.x = 0.2; J.yaw = -PIE / 2; } };

  // --- regarder ------------------------------------------------------------------------------------------
  J.tourner = (dx, dy) => { const k = 0.0023 * J.sens; J.yaw -= dx * k; J.pitch = borner(J.pitch - dy * k, -1.45, 1.4); if (J.st === 1 || J.st === 2) J.yaw = borner(J.yaw, -2.9, 2.9); if (J.st === 3) { let d = J.yaw - PIE; d = Math.atan2(Math.sin(d), Math.cos(d)); J.yaw = PIE + borner(d, -0.85, 0.85); J.pitch = borner(J.pitch, -0.45, 0.8); } };

  // --- avancer ---------------------------------------------------------------------------------------------
  const code = (...c) => c.some((x) => touches.has(x));
  const axe = (a, b) => (a ? 1 : 0) - (b ? 1 : 0);
  J.bouger = (dt, t) => {
    const v = E.vol, j = moi(); if (!v || !j) return; const a = S.av, bouge = J.actif && !j.ev && !J.sonne && !J.chute;
    if (j.st !== J.st && performance.now() - (J.tSt || 0) > 1500) { if (j.st === 0) { const n = J.st; J.st = n; J.lever(); } else J.st = j.st; }
    let ax = bouge ? axe(code('KeyD', 'ArrowRight'), code('KeyA', 'ArrowLeft')) : 0, ay = bouge ? axe(code('KeyW', 'ArrowUp'), code('KeyS', 'ArrowDown')) : 0; if (bouge && (pousse.joy[0] || pousse.joy[1])) { ax = pousse.joy[0]; ay = pousse.joy[1]; }
    J.sonne = Math.max(0, J.sonne - dt); J.coup = J.coup > 0 ? Math.max(0, J.coup - dt * 3.2) : 0; J.zoom += (((J.st === 1 || J.st === 2 || J.st === 3) && (J.vise || J.loupe) ? -24 : 0) - J.zoom) * Math.min(1, dt * 8);
    if (J.st === 1 || J.st === 2) { // le manche revient tout seul
      const cy = J.inverse ? -ay : ay, vers = (i, c) => { const m = J.manche; const k = Math.abs(c) > Math.abs(m[i]) ? 3.2 : 6; m[i] += borner(c - m[i], -k * dt, k * dt); if (Math.abs(m[i]) < 0.02 && !c) m[i] = 0; }; vers(0, ax); vers(1, cy); J.manche[2] = 0; J.marche = 0; J.souffle = Math.min(1, J.souffle + dt / 7); J.h += (1.55 - J.h) * Math.min(1, dt * 9); J.roulis = 0; if (j.ev) J.h += (0.9 - J.h) * 0.2; return;
    }
    J.manche = [0, 0, 0]; if (J.st >= 3) { J.marche = 0; J.h += ((J.st === 3 ? 1.5 : 1.25) - J.h) * Math.min(1, dt * 9); J.roulis = 0; return; }
    if (J.chute) { J.chute -= dt; if (J.chute <= 0) { J.chute = 0; J.x = 0; J.z = 8.6; J.y = 0; J.yaw = PIE; J.pitch = 0; } else { const q = 5 - J.chute; J.fx += J.fv[0] * dt; J.fy += J.fv[1] * dt; J.fz += J.fv[2] * dt; J.fv[1] += ((q < 1.2 ? -7 : -1.8) - J.fv[1]) * dt * 1.6; J.fv[2] += (q < 1.2 ? 14 : 5) * dt; } return; }
    const lourd = j.po >= 0 ? 0.72 : 1, n = Math.hypot(ax, ay), veut = (code('ShiftLeft', 'ShiftRight') || (J.tactile && n > 0.93)) && n > 0.2, court = veut && J.souffle > (J.essoufle ? 0.3 : 0), vit = (court ? 5 : 3.5) * lourd, k = n > 1 ? 1 / n : 1, si = Math.sin(J.yaw), co = Math.cos(J.yaw); let wx = (co * ax - si * ay) * k * vit, wz = (-si * ax - co * ay) * k * vit;
    if (court) { J.souffle = Math.max(0, J.souffle - dt / 6.5); J.essoufle = J.souffle <= 0; } else { J.souffle = Math.min(1, J.souffle + dt / 8); if (J.souffle > 0.3) J.essoufle = false; }
    if (j.ev && J.dehors && v.phase === PHASE.VOL) { J.evT = (J.evT || 0) + dt; if (J.evT > 1.7) { J.evT = 0; J.chute = 5; J.fx = J.x; J.fy = 1.2; J.fz = J.z; J.fv = [Math.sign(J.x) * 3, -1, 3]; J.dehors = false; S.chute(E.skin, J.x + J.fv[0], J.z + 1); J.surDire('Évanoui sur l’aile : tu glisses !'); return; } } else J.evT = 0;
    const ici = Plan.lieu(J.x, J.z, v.av.portes), dehors = ici === 'aile', ram = ici === 'rampe';
    if (v.phase === PHASE.VOL) { if (dehors) { const f = borner((a.v - 230) / 230, 0, 1.1); wz += 1.9 * f * f; wx += Math.sin(t * 1.7) * 0.5 * f * f; } if (ram) wz += borner(a.v / 500, 0, 0.8) * 0.9; const p = Math.abs(a.rol) > 14 ? Math.sin(a.rol * RAD) * 1.7 : 0; wx += p; if (Math.abs(a.pit) > 12) wz += Math.sin(a.pit * RAD) * 1.5; }
    const g = Math.min(1, dt * 12); J.vx += (wx - J.vx) * g; J.vz += (wz - J.vz) * g; const m = Plan.avancer(J.x, J.z, J.vx * dt, J.vz * dt, v.av.portes);
    J.marche = Math.min(1, n) * (Math.hypot(m.x - J.x, m.z - J.z) > dt * 0.4 ? 1 : 0.2); J.pas += dt * J.marche * (vit / 3.5); J.x = m.x; J.z = m.z; J.dehors = dehors;
    J.y += ((m.l === 'aile' ? Plan.hautAile(J.x) + 0.02 : 0) - J.y) * Math.min(1, dt * 12);
    if (m.l === 'vide') { if (v.phase === PHASE.VOL) { J.chute = 5; J.fx = J.x; J.fy = 1.2; J.fz = J.z; J.fv = [Math.sign(J.x) * (Math.abs(J.x) > 1.6 ? 3 : 0), -1, 3]; E.agir('tombe'); S.chute(E.skin, J.x + J.fv[0], J.z + 1); return; } J.x = borner(J.x, -1.2, 1.2); J.z = Math.min(J.z, 13); }
    for (const p of v.peaux) if (!J.sonne && J.marche > 0.5 && Math.hypot(p[0] - J.x, p[1] - J.z) < 0.4) { E.agir('glisse', p[0], p[1]); J.tomber(1.5); }
    const bas = J.sonne > 0 ? 0.45 : j.ev ? 0.3 : dehors ? 1.35 : Plan.YEUX; J.h += (bas - J.h) * Math.min(1, dt * (J.sonne ? 14 : 7)); J.roulis += ((J.sonne > 0 || j.ev ? 1.05 : 0) - J.roulis) * Math.min(1, dt * 7); void siege;
  };
  J.tomber = (d) => { if (!J.st && !J.chute) { J.sonne = Math.max(J.sonne, d); } };
  J.oeil = (o, t) => { // position de la caméra
    if (J.chute) { const q = 5 - J.chute; o.x = J.fx + J.fv[0] * 0.6; o.y = J.fy; o.z = J.fz; const dx = -o.x, dy = 0.5 - o.y, dz = 3 - o.z; o.yaw = Math.atan2(-dx, -dz); o.pitch = Math.atan2(dy, Math.hypot(dx, dz)); o.roulis = Math.sin(q * 3) * 0.12; o.pov = false; return; }
    const b = J.marche ? Math.sin(J.pas * 7 * 2) * 0.022 : 0; o.x = J.x; o.y = J.y + J.h + b; o.z = J.z; if (J.st === 3) o.z = 12.0; o.yaw = J.yaw; o.pitch = J.pitch; o.roulis = J.roulis; o.pov = true; void t;
  };

  // --- ce qu'on peut utiliser ---------------------------------------------------------------------------------------
  const plat = (i) => Tx.PLATS[window.Regles.MENU[i]];
  const un = (i) => Tx.UN[window.Regles.MENU[i]];
  function cibles() {
    const v = E.vol, j = moi(), a = v.av, l = [], mt = (x, y, z, r, dm, txt, f, duree, o) => l.push(Object.assign({ x, y, z, r, dm, txt, f, duree: duree || 0 }, o)), ag = (...q) => () => E.agir(...q), pilote = J.st === 1 || J.st === 2, enVol = v.phase === PHASE.VOL;
    if (J.z > 6 && J.st !== 3) mt(Plan.PARTITION.x, Plan.PARTITION.y, Plan.PARTITION.z, 0.2, 2.3, 'Ma musique : choisir ce que joue le piano', () => J.surMusique(), 0, { prio: -0.35 });
    if (J.st >= 3) return l; const rad = v.radio, cause = rad && rad.q === 'papote' && (rad.e === 1 || rad.e === 2), pap = cause && Pa.papote(rad.i);
    // Un bouton du cockpit : on appuie, il s'enfonce ; grillé, il fait des étincelles tant qu'on n'a pas pris la clé.
    const cock = (n, r, txt, f, o) => { const p = B[n], casse = v.hs.includes(n), cle = j.main === 'cle', nomB = Tx.BOUTONS[n]; if (casse && cle) mt(p.x, p.y, p.z, r * 1.5, 2.6, 'Réparer : ' + nomB, ag('reparer', n), 1.5, { b: n, prio: -0.3 }); else mt(p.x, p.y, p.z, r, 2.6, casse ? `${nomB} : grillé ! (clé, au fond du cockpit)` : txt, f && (() => { S.presser(n); f(); }), 0, Object.assign({ b: n }, o)); };
    if (J.z < -8.3) {
      cock('radio', 0.062, rad ? (rad.e ? 'Raccrocher' : 'Décrocher : la tour appelle !') : 'Radio : appeler Micheline, à la tour', ag('radio', 0), rad && !rad.e ? { prio: -0.2 } : null);
      cock('repA', 0.046, cause ? 'Répondre : « ' + pap[1] + ' »' : 'Réponse A (quand Micheline bavarde)', cause ? ag('reponse', 1) : null); cock('repB', 0.046, cause ? 'Répondre : « ' + pap[2] + ' »' : 'Réponse B (quand Micheline bavarde)', cause ? ag('reponse', 2) : null);
      cock('micro', 0.056, v.cd.micro ? 'Micro : il refroidit' : 'Micro : parler aux passagers', J.micro); cock('ceint', 0.056, a.ceint ? 'Ceintures : détacher' : 'Ceintures : attacher', ag('ceint')); cock('masques', 0.056, a.masques ? 'Masques à oxygène : ranger' : 'Masques à oxygène : baisser', ag('masques'));
      cock('lum', 0.056, a.lum ? 'Lumières de la cabine : éteindre' : 'Lumières de la cabine : allumer', ag('lum')); cock('phares', 0.056, a.pha ? 'Phares : éteindre' : 'Phares : allumer', ag('phares')); cock('essuie', 0.056, a.esg ? 'Essuie-glaces : arrêter' : 'Essuie-glaces : démarrer', ag('essuie')); cock('klaxon', 0.056, 'Klaxon', ag('klaxon')); cock('interdit', 0.08, v.cd.interdit ? 'NE PAS TOUCHER (il recharge…)' : 'NE PAS TOUCHER', ag('interdit'));
      for (const i of [0, 1, 2]) cock('gaz' + i, 0.062, 'Gaz : ' + ['BAS', 'MOYEN', 'HAUT'][i], () => J.gaz(i)); cock('manette', 0.09, `Manette des gaz : ${['BAS', 'MOYEN', 'HAUT'][a.gaz]}`, () => J.gaz((a.gaz + 1) % 3)); cock('freins', 0.075, a.freins ? 'Frein : lâcher' : 'Frein : tirer', ag('freins'));
      cock('train', 0.08, a.train ? 'Train d’atterrissage : rentrer' : 'Train d’atterrissage : sortir', ag('train')); cock('volets', 0.08, a.volets ? 'Volets : rentrer' : 'Volets : sortir', ag('volets'));
      for (const i of [0, 1]) { cock('mot' + i, 0.075, `Moteur ${i ? 'droit' : 'gauche'} : ${a.mot[i].bou ? 'couper' : 'allumer'}`, ag('bou', i)); cock('feu' + i, 0.075, a.mot[i].coupe ? 'Mousse vide (la boutique en vend)' : `Mousse anti-feu, moteur ${i ? 'droit' : 'gauche'} (une fois)`, a.mot[i].coupe ? null : ag('coupefeu', i)); }
      if (pilote) { cock(J.st === 1 ? 'pa' : 'pa2', 0.1, a.pa ? 'Pilote automatique : couper' : 'Pilote automatique : allumer', ag('pa')); cock(J.st === 1 ? 'lever' : 'lever2', 0.1, 'Se lever', J.lever); mt(0, 1.2, -8.5, 0.4, 2.3, 'Se lever', J.lever); }
      for (const c of [C.casier, C.casier2]) mt(Math.sign(c.x) * 2.1, c.y, c.z, 0.32, 2.1, j.mq ? 'Ranger ton masque' : 'Mettre ton masque à oxygène', ag('casier'), 0.35);
    }
    if (pilote) return l;
    { const q = Plan.TELEPHONE; mt(q.x, q.y + 0.05, q.z, 0.24, 2.3, rad ? (rad.e ? (cause ? 'A : « ' + pap[1] + ' »' : 'Raccrocher') : 'Décrocher : la tour appelle !') : 'Téléphone : appeler Micheline', cause ? ag('reponse', 1) : ag('radio', 1), 0, { prio: rad ? -0.25 : 0, second: cause ? { txt: 'B : « ' + pap[2] + ' »', f: ag('reponse', 2), d: 0 } : null }); }
    v.laves.forEach((q, i) => { const ex = j.main === 'extincteur', gr = !ex && j.po < 0 && (!j.main || j.main === 'plateau') && j.pl.length < PLATEAU; mt(q[0], 0.25, q[1], 0.42, 2.3, ex ? 'Refroidir la pierre' : gr ? 'Faire griller un burger dessus' : 'Pierre brûlante : il faut l’extincteur', ex ? () => { ag('lave', i)(); jet(); } : gr ? ag('griller', i) : null, ex ? 0 : 0.9, { rep: ex ? 0.25 : 0, prio: -0.15 }); });
    if (j.po >= 0) { const p = porteurs(); for (let i = 0; i < Plan.RANGS * 2; i++) if (!v.pax.some((q) => q !== p && q.s === i && !q.l && q.e < 2)) { const s = Plan.siege(i); mt(s.x, 0.7, s.z, 0.5, 2.3, 'Asseoir ici', ag('asseoir', i), 0.25); } if (enVol) for (const c of [0, 1]) if (a.portes[c]) mt(c ? 2.4 : -2.4, 1, Plan.PORTE_Z, 0.8, 2.4, 'Débarquer en parachute', ag('jeter', c), 0.9); if (enVol && a.portes[2]) mt(0, 0.8, 14.6, 1, 2.8, 'Débarquer en parachute', ag('jeter', 2), 0.9); return l; }
    for (const [i, s] of [C.pilote, C.copilote].entries()) if (!Object.values(v.jou).some((q) => q.st === i + 1)) mt(s.x, 1.05, s.z + 0.3, 0.42, 2.0, i ? 'Copiloter' : 'Piloter', () => J.asseoir(i + 1));
    if (J.z < -5 && J.z > -8.3) { for (const [i, o] of Plan.OFFICE.entries()) mt(o.x, o.y + 0.04, o.z, 0.2, 2.1, !(v.stock[i] > 0) ? `Plus rien ici : ${plat(i)} (la boutique, juste à côté)` : j.pl.length >= PLATEAU ? 'Plateau plein' : `Prendre : ${plat(i)} (reste ${v.stock[i]})`, j.pl.length >= PLATEAU || !(v.stock[i] > 0) ? null : ag('prendre', i)); Plan.BOUTIQUE.y.forEach((y, i) => { const p = window.Regles.BOUTIQUE[i].prix, n = Tx.BOUTIQUE[i], non = i === 2 && !a.mot[0].coupe && !a.mot[1].coupe; mt(Plan.BOUTIQUE.x + 0.03, y, Plan.BOUTIQUE.z + 0.1, 0.13, 1.9, non ? `${n[0]} : pas besoin` : `${n[0]}, ${n[1]} (${p} points)`, non ? null : () => { S.presser('achat' + i); E.agir('acheter', i); }, 0, { b: 'achat' + i, prio: -0.2 }); }); if (a.wc) mt(-0.67, 1.1, -6.6, 0.55, 1.9, 'Déboucher les toilettes', ag('wc'), 2.5); else mt(-0.67, 1.0, -6.6, 0.4, 1.4, 'Toquer aux toilettes', () => { Son.jouer('coin'); J.surDire(['« Occupé ! »', '« Y a plus de papier ! »', '« Tung ? »', '« C’est pour quand, l’atterrissage ? »'][Math.floor(Math.random() * 4)]); }); }
    for (const o of Plan.OUTILS) mt(o.x, o.y, o.z, 0.34, 2.1, j.main === o.id ? 'Reposer : ' + Tx.OUTILS[o.id] : 'Prendre : ' + Tx.OUTILS[o.id], ag('outil', o.id));
    for (const c of [0, 1]) mt(c ? 2.45 : -2.45, 1.1, Plan.PORTE_Z + (a.portes[c] ? 0.7 : 0), 0.42, 2.3, a.portes[c] ? 'Fermer la porte' : 'Ouvrir la porte', ag('porte', c), 0.5);
    mt(2.2, 1.3, 12.95, 0.3, 2.1, a.portes[2] ? 'Fermer la rampe' : 'Ouvrir la rampe', ag('porte', 2), 0.4); if (!a.elec) mt(-2.2, 1.4, 8.6, 0.4, 2.2, 'Remettre le courant', ag('elec'), 1.2);
    if (!Object.values(v.jou).some((q) => q.st === 4)) mt(1.1, 0.9, 9.75, 0.5, 2.1, 'Jouer du piano (calme tout le monde)', () => J.asseoir(4)); if (!Object.values(v.jou).some((q) => q.st === 3)) mt(0, 1.0, 12.9, 0.4, 2.2, a.portes[2] ? 'Canon à valises' : 'Canon à valises (ouvre d’abord la rampe)', a.portes[2] ? () => J.asseoir(3) : null);
    for (const i of v.trous) { const s = Plan.siege(i); mt(Math.sign(s.x) * 2.35, 1.35, s.z, 0.6, 2.9, j.main === 'marteau' ? 'Clouer une rustine' : 'Il faut le marteau', j.main === 'marteau' ? ag('boucher', i) : null, 2.2, { prio: -0.4 }); }
    if (J.dehors) mt(Math.sign(J.x) * Plan.TRAPPE.x, 0.12, Plan.TRAPPE.z, 0.7, 2.8, a.ess > 0.97 ? 'Réservoir plein' : j.main === 'bidon' ? 'Verser l’essence' : 'Trappe d’essence : il faut le bidon de la soute', j.main === 'bidon' && a.ess <= 0.97 ? ag('plein') : null, 2, { son: 'glou' });
    if (J.dehors) for (const i of [0, 1]) { const m = a.mot[i], x = (i ? 1 : -1) * Plan.MOTEUR.x; if ((i ? 1 : -1) * J.x < 0) continue; if (m.feu) mt(x, 0.5, -4.6, 1.1, 5, j.main === 'extincteur' ? 'Éteindre' : 'Il faut l’extincteur', j.main === 'extincteur' ? () => { E.agir('eteindre', i); jet(); } : null, 0, { rep: 0.25 }); else if (!m.ok) mt(x, 0.4, -4.2, 1.1, 3, j.main === 'marteau' ? 'Réparer le moteur' : 'Il faut le marteau', j.main === 'marteau' ? ag('moteur', i) : null, 3); else if (m.gel > 0.02) mt(J.x - Math.sin(J.yaw) * 0.9, J.y + 0.3, J.z - Math.cos(J.yaw) * 0.9, 2.5, 3, j.main === 'piolet' ? 'Casser la glace' : 'Il faut le piolet', j.main === 'piolet' ? () => { E.agir('degivrer', i); Son.jouer('glace'); J.coup = 1; S.fx.eclats(J.x - Math.sin(J.yaw) * 1.1, J.y + 0.2, J.z - Math.cos(J.yaw) * 1.1, ['#bfeaff', '#ffffff'], 14, 3); } : null, 0, { rep: 0.35 }); }
    if (v.croco) mt(v.croco.x, 0.35, v.croco.z, 0.55, 2.4, j.pl.length ? 'Nourrir le crocodile' : 'Il a faim : apporte-lui un plat', j.pl.length ? ag('croco') : null, 0, { prio: -0.3 });
    for (const g of E.gens) if (!g.moi && g.pos && v.jou[g.k] && (v.jou[g.k].ev || (a.air < 0.7 && !v.jou[g.k].mq))) mt(g.pos[0], g.pos[1] + (v.jou[g.k].ev ? 0.3 : 1.2), g.pos[2], 0.6, 2.4, `Mettre un masque à ${g.nom}`, ag('aider', g.k), 0.6, { prio: -0.4 });
    const o = J.tmp || (J.tmp = new window.THREE.Vector3());
    for (const p of v.pax) {
      if (p.e > 1 || p.l === 2) continue; const q = S.tetePax(p.i, o); if (!q) continue; const nom = v.nomPax(p.i), y = p.l === 3 ? q.y - 0.35 : p.l ? 0.5 : q.y + 0.25, cs = J.gestes(p, nom), px = q.x, pz = q.z, haut = p.l === 3 ? 0 : S.yeuxPax(p.i, o) + 0.04; mt(px, y, pz, p.l === 3 ? 0.75 : 0.42, p.l === 3 ? 3 : 2.5, cs[0].txt, cs[0].f, cs[0].d, { pax: p, haut, second: cs[1], prio: p.l === 3 ? -0.6 : p.e ? -0.25 : 0, rep: cs[0].rep || 0 });
    }
    return l;
  }
  const jet = () => { Son.jouer('jet'); const s = Math.sin(J.yaw), c = Math.cos(J.yaw); for (let q = 0; q < 3; q++) S.fx.jet(J.x - s * 0.5 + c * 0.25, J.y + J.h - 0.35, J.z - c * 0.5 - s * 0.25, -s, J.pitch, -c); };
  // Le geste utile pour ce passager, et le second geste (X).
  J.gestes = (p, nom) => {
    const v = E.vol, j = moi(), a = v.av, ag = (...q) => () => E.agir(...q), r = []; const porter = p.l === 0 && p.be ? { txt: 'Détacher', f: ag('ceinture', p.i), d: 0.3 } : { txt: 'Porter', f: ag('soulever', p.i), d: 0.4 };
    if (p.l === 3) return [{ txt: `Retenir ${nom} par les pieds !`, f: () => { E.agir('retenir', p.i); J.coup = 0.6; Son.jouer('tire'); }, d: 0, rep: 0.3 }];
    if (p.e === 1) return [{ txt: `Réanimer ${nom}`, f: ag('reanimer', p.i), d: j.main === 'defib' ? 1 : 3, coeur: 1 }, porter];
    if (a.masques && !p.m && a.air < 0.95) r.push({ txt: `Masque à oxygène : ${nom}`, f: ag('masque', p.i), d: 0.45 }); if (j.pl.length) { const bon = p.v >= 0 && j.pl.includes(p.v); if (bon || !p.pa) r.push({ txt: bon ? `Donner ${un(p.v)} : ${nom}` : p.v >= 0 ? `${nom} veut plutôt ${un(p.v)}` : `Offrir un plat : ${nom}`, f: ag('donner', p.i), d: bon ? 0 : 0.5 }); }
    if (p.pa) r.push({ txt: `Calmer ${nom} (F : baffe)`, f: ag('calmer', p.i), d: 1 }); if (p.l === 1) r.push({ txt: `Ramasser ${nom}`, f: ag('soulever', p.i), d: 0.4 }); if (!p.l && !p.be && (a.turb > 0.12 || a.ceint)) r.push({ txt: `Attacher ${nom}`, f: ag('ceinture', p.i), d: 0.35 });
    r.push({ txt: `Parler à ${nom}${p.v >= 0 ? ` (veut ${un(p.v)})` : ''}`, f: ag('parler', p.i), d: 0 }); return [r[0], porter];
  };
  function choisir(u, w) { // u, w : un point de l'écran ; sinon le centre
    const o = S.rayon({}, u, w), { dx, dy, dz } = o, g = J.tactile ? 1.55 : 1; let m = null, s = 1e9;
    for (const c of cibles()) { const x = c.x - o.x, z = c.z - o.z; let y = c.y - o.y; if (c.haut > c.y) y = borner(dy / (Math.hypot(dx, dz) || 1e-6) * Math.hypot(x, z), y, c.haut - o.y); /* un passager se vise du ventre aux yeux */ const d = Math.hypot(x, y, z); if (d > c.dm) continue; const p = x * dx + y * dy + z * dz; if (p < 0.05) continue; const e = Math.sqrt(Math.max(0, d * d - p * p)), r = Math.max(c.r, d * 0.035) * g; if (e > r) continue; const q = e / r + d * 0.18 + (c.prio || 0) + (c.f ? 0 : 0.35); if (q < s) { s = q; m = c; } }
    return m;
  }
  const cle = (c) => c && c.txt.replace(/\(.*\)/, '') + Math.round((c.pax ? c.pax.i : c.x + c.z) * 10);
  let tenue = 0, bloque = false, dernier = null, repos = 0;
  // Un doigt (ou un clic sans capture) posé directement sur quelque chose : on l'utilise.
  J.toucher = (px, py) => {
    const v = E.vol, j = moi(); if (!v || !j || !J.actif || j.ev || J.sonne || J.chute || J.st === 3 || v.phase >= PHASE.FINI) return false; const c = choisir(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2); if (!c) return false; if (!c.f) { J.surDire(c.txt); return true; }
    if (!c.duree && !c.rep) { c.f(); return true; } const o = S.rayon({}), x = c.x - o.x, y = c.y - o.y, z = c.z - o.z; J.yaw = Math.atan2(-x, -z); J.pitch = borner(Math.atan2(y, Math.hypot(x, z)), -1.45, 1.4); pousse.auto = performance.now() + (c.duree ? c.duree * 1000 + 700 : 900); return true;
  };
  J.utiliser = (dt) => {
    const v = E.vol, j = moi(), neuf = pousse.tape, act = pousse.act || neuf || pousse.auto > performance.now(); pousse.tape = false; J.geste = 0; S.vise = ''; if (!v || !j || !J.actif || j.ev || J.sonne || J.chute || v.phase >= PHASE.FINI) { J.cible = null; J.fait = 0; J.surCible(null); return; }
    repos = Math.max(0, repos - dt); if (J.st === 3) { J.cible = { txt: 'Tirer', f: () => {} }; J.surCible(J.cible); if (act && !repos) { repos = 0.75; Son.jouer('canon'); const b = S.tirer(J.yaw, J.pitch); let touche = false; b.chaque = (o) => { const p = S.pirate; if (p && !touche && Math.hypot(o.x - p[0], o.y - p[1], o.z - p[2]) < 4) { touche = true; o.t = 99; E.agir('tir', 1); } }; S.fx.lancer(b); } return; }
    const c = choisir(), n = cle(c), second = pousse.second && c && c.second; if (n !== dernier) { dernier = n; tenue = 0; bloque = act && !(c && c.rep) && !pousse.auto; } if (neuf) { bloque = false; tenue = 0; } J.cible = c; J.surCible(c); S.vise = (c && c.b) || '';
    if (!c && act && !bloque && v.phase === PHASE.ROULE && !J.st) { if (!repos) { repos = 0.6; E.agir('applaudir'); J.coup = 0.5; } J.geste = 1; return; }
    if (!act && !pousse.second) { tenue = 0; bloque = false; J.fait = 0; return; } const u = second || (act ? c : null); if (!u || !u.f || bloque) { J.fait = 0; return; }
    const duree = second ? u.d : u.duree; if (u.rep) { if (!repos) { repos = u.rep; u.f(); } J.geste = 1; return; }
    tenue += dt; if (duree > 0.6) { J.geste = 1; if ((u.coeur || /Réanimer/.test(u.txt)) && Math.floor(tenue * 2.2) !== Math.floor((tenue - dt) * 2.2)) Son.jouer('coin'); if (u.son && Math.floor(tenue * 1.4) !== Math.floor((tenue - dt) * 1.4)) Son.jouer(u.son); if (/Clouer|Réparer/.test(u.txt) && Math.floor(tenue * 2.4) !== Math.floor((tenue - dt) * 2.4)) { Son.jouer('marteau'); J.coup = 0.9; } } J.fait = duree ? Math.min(1, tenue / duree) : 1; if (tenue >= duree) { u.f(); bloque = true; pousse.auto = 0; tenue = 0; J.fait = 0; }
  };
  J.appuyer = (o, quoi) => { pousse[quoi || 'act'] = o; if (o && !quoi) pousse.tape = true; }; // un appui très bref compte aussi
  J.joy = (x, y) => { pousse.joy = [x, y]; }; 
  J.baffer = () => {
    const v = E.vol, j = moi(); if (!v || !j || j.ev || J.st || J.sonne || J.coup || J.chute) return; J.coup = 1; const o = {}; J.oeil(o, 0); let m = null, s = 1.9; const p3 = new window.THREE.Vector3(), voir = (x, y, z, f) => { const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz), c = (-Math.sin(o.yaw) * dx - Math.cos(o.yaw) * dz) / (d || 1); if (d < s && c > 0.72) { s = d; m = f; } };
    for (const p of v.pax) if (p.e < 2 && p.l < 2) { const q = S.tetePax(p.i, p3); if (q) voir(q.x, q.y, q.z, () => E.agir('baffe', p.i)); } for (const g of E.gens) if (!g.moi && g.pos) voir(g.pos[0], g.pos[1], g.pos[2], () => E.agir('baffeJ', g.k)); if (m) m(); else Son.jouer('glisse');
  };
  J.gaz = (n) => { n = borner(n, 0, 2); if (E.vol.av.gaz !== n) E.agir('gaz', n); };
  J.micro = () => { if (E.vol.cd.micro) J.surDire('Le micro refroidit encore'); else E.agir('micro'); };
  J.poser = () => { const j = moi(); if (!j) return; if (J.st > 2) { J.lever(); return; } if (J.st) { J.surDire('La poignée jaune, à côté du siège'); return; } if (j.po >= 0) E.agir('poser', Math.round((J.x - Math.sin(J.yaw) * 0.6) * 10) / 10 || 0.01, Math.round((J.z - Math.cos(J.yaw) * 0.6) * 10) / 10 || 0.01); else if (j.main) E.agir('poser'); };

  // --- clavier et souris -------------------------------------------------------------------------------------------------
  J.brancher = (toile) => {
    let glisse = null; const verrou = () => document.pointerLockElement === toile; J.verrou = verrou;
    J.capter = () => { if (J.tactile || J.sansVerrou || !toile.requestPointerLock) return; try { const p = toile.requestPointerLock(); if (p && p.catch) p.catch(() => { J.refus = (J.refus || 0) + 1; if (J.refus > 3) J.sansVerrou = true; }); } catch (e) { J.sansVerrou = true; } };
    document.addEventListener('pointerlockchange', () => { if (verrou()) J.refus = 0; }); document.addEventListener('pointerlockerror', () => { J.refus = (J.refus || 0) + 1; if (J.refus > 3) J.sansVerrou = true; });
    addEventListener('keydown', (e) => {
      if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; if (J.surRaccourci(e)) return; if (!J.actif || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^(Arrow|Space|Key|Digit|Shift|Numpad|Tab|Semicolon)/.test(e.code)) e.preventDefault(); touches.add(e.code); if (e.repeat) return; const k = (e.key || '').toLowerCase();
      if (k === 'e' || e.code === 'Enter') J.appuyer(true); else if (k === 'x') pousse.second = true; else if (k === 'f') J.baffer(); else if (k === 'r') J.poser();
    });
    addEventListener('keyup', (e) => { touches.delete(e.code); const k = (e.key || '').toLowerCase(); if (k === 'e' || e.code === 'Enter') pousse.act = false; if (k === 'x') pousse.second = false; });
    addEventListener('blur', () => { touches.clear(); pousse.act = pousse.second = false; });
    toile.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' || !J.actif) return; if (!verrou() && !J.sansVerrou) { J.capter(); } if (e.button === 2) { J.vise = true; return; } glisse = { x: e.clientX, y: e.clientY, d: 0, libre: !verrou() && J.sansVerrou }; if (verrou() || (J.sansVerrou && J.st === 3)) J.appuyer(true); });
    addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') return; if (e.button === 2) { J.vise = false; return; } if (glisse && glisse.libre && glisse.d < 7 && J.st !== 3) J.toucher(e.clientX, e.clientY); glisse = null; pousse.act = false; });
    addEventListener('mousemove', (e) => { if (!J.actif) return; if (verrou()) J.tourner(e.movementX, e.movementY); else if (glisse) { const dx = e.clientX - glisse.x, dy = e.clientY - glisse.y; glisse.x = e.clientX; glisse.y = e.clientY; glisse.d += Math.abs(dx) + Math.abs(dy); if (glisse.d > 6) pousse.act = false; J.tourner(dx * 1.8, dy * 1.8); } });
    toile.addEventListener('contextmenu', (e) => e.preventDefault());
    // au doigt : la moitié droite fait tourner la tête
    let doigt = null; toile.addEventListener('touchstart', (e) => { J.tactile = true; for (const q of e.changedTouches) if (!doigt) doigt = { id: q.identifier, x: q.clientX, y: q.clientY, d: 0, t: performance.now() }; e.preventDefault(); }, { passive: false });
    toile.addEventListener('touchmove', (e) => { for (const q of e.changedTouches) if (doigt && q.identifier === doigt.id) { if (J.actif) J.tourner((q.clientX - doigt.x) * (J.loupe ? 2 : 3.2), (q.clientY - doigt.y) * (J.loupe ? 2 : 3.2)); doigt.d += Math.hypot(q.clientX - doigt.x, q.clientY - doigt.y); doigt.x = q.clientX; doigt.y = q.clientY; } e.preventDefault(); }, { passive: false }); const fin = (e) => { for (const q of e.changedTouches) if (doigt && q.identifier === doigt.id) { if (e.type === 'touchend' && doigt.d < 14 && performance.now() - doigt.t < 450) J.toucher(q.clientX, q.clientY); doigt = null; } }; toile.addEventListener('touchend', fin); toile.addEventListener('touchcancel', fin);
  };
  J.lacher = () => { touches.clear(); pousse.act = pousse.second = false; pousse.auto = 0; pousse.joy = [0, 0]; if (document.pointerLockElement) document.exitPointerLock(); };
  E.position = () => { const j = moi(); if (!j) return null; return [J.x, J.y, J.z, Math.atan2(Math.sin(J.yaw), Math.cos(J.yaw)), J.pitch, J.chute ? 5 : J.coup ? 3 : J.geste ? 2 : J.marche > 0.4 ? 1 : 0]; };
  E.manche = () => (J.st === 1 || J.st === 2 ? J.manche.map((v) => Math.round(v * 100) / 100) : null);
  window.Joueur = J;
})();
