// Décors : la cabine de veille et les huit salles filmées.
// Un seul jeu de lumières est partagé et déplacé d'une vue à l'autre
// (le nombre de lumières reste fixe, donc aucun shader à recompiler en jeu).
(function () {
  'use strict';
  const { maille, tube, segment, deforme, hasard, V } = window.Creatures;
  const PI = Math.PI, ENTREE_BONDE = Kermor.ENTREES.bonde;

  function creer(scene) {
    const T = Tex.mat, salles = {};
    const metal = (o, v) => Nuances.patine(new THREE.MeshStandardMaterial(o), v);
    const laiton = metal({ color: 0xa27a3a, metalness: 0.86, roughness: 0.38 }, { seuil: 0.6, ox: 0x46604a, vif: 0xe6bf74, r: 0.22 });
    const bronze = metal({ color: 0x7c5a31, metalness: 0.8, roughness: 0.46 }, { seuil: 0.53, ox: 0x3a5a49, vif: 0xcfa05c, r: 0.42 }); // les hublots : coulé, jamais astiqué
    const fonte = metal({ color: 0x232b2a, metalness: 0.4, roughness: 0.6 }, { seuil: 0.57, photo: true, vif: 0x7f827c, r: 0.6 }); // peinte et repeinte, la rouille passe dessous
    const fonteMer = metal({ color: 0x1c2624, metalness: 0.3, roughness: 0.75 }, { seuil: 0.5, ox: 0x2c3a22, vif: 0x4a4f49, r: 0.7, dehors: 0.5 }); // la même, sous l'eau : des algues
    const joint = metal({ color: 0x121514, metalness: 0, roughness: 0.86 }, { seuil: 0.66, ox: 0x3b3d36, vif: 0x2a2d2b, r: 0.3 }); // caoutchouc
    const noir = new THREE.MeshStandardMaterial({ color: 0x060808, roughness: 0.5 });
    const verre = new THREE.MeshStandardMaterial({ color: 0x0c1614, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false });
    // verre de vitrine : invisible de face, il se devine sur ses bords et par ses reflets
    const vitrage = new THREE.MeshStandardMaterial({ color: 0x9fd6cc, roughness: 0.04, metalness: 0.15, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 2.2 });
    vitrage.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'float bv = pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.6); outgoingLight += vec3(.10, .17, .16) * bv; diffuseColor.a = clamp(diffuseColor.a * .55 + bv * .5, 0., .85);\n#include <opaque_fragment>'); };
    vitrage.customProgramCacheKey = () => 'vitrage-kermor';
    // une lame de laminaire peinte : nervure, plis, bords rongés, trous et petites coquilles
    const lame = Tex.dessin(128, 512, (c, w, h) => {
      const r = hasard(313), l = (v) => w * 0.47 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.03 + 0.97 * v)), 0.55) * (v > 0.55 ? 1 - Math.pow((v - 0.55) / 0.45, 2.4) * 0.75 : 1); c.clearRect(0, 0, w, h); c.save(); c.beginPath();
      const bo = []; for (let i = 0; i <= 90; i++) { const v = i / 90; bo.push([l(v) * (0.93 + 0.07 * Math.sin(v * 46) - (r() < 0.12 ? r() * 0.3 : 0)), h - v * h]); } bo.forEach(([a, y], i) => (i ? c.lineTo(w / 2 + a, y) : c.moveTo(w / 2 + a, y))); bo.slice().reverse().forEach(([a, y]) => c.lineTo(w / 2 - a * (0.94 + r() * 0.06), y)); c.closePath(); c.clip();
      let q = c.createLinearGradient(0, h, 0, 0); q.addColorStop(0, '#4c4a1a'); q.addColorStop(0.4, '#6d7030'); q.addColorStop(0.8, '#7c7a38'); q.addColorStop(1, '#5a4a22'); c.fillStyle = q; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 130; i++) { const x = r() * w, y = r() * h, e = 20 + r() * 80; c.strokeStyle = r() < 0.5 ? `rgba(26,30,8,${r() * 0.3})` : `rgba(176,178,96,${r() * 0.2})`; c.lineWidth = 0.8 + r() * 2.4; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + (r() - 0.5) * 16, y - e / 2, x + (r() - 0.5) * 9, y - e); c.stroke(); }
      for (let i = 0; i < 34; i++) { const y = (i / 34) * h, x = w / 2; c.strokeStyle = `rgba(30,32,8,${0.1 + r() * 0.2})`; c.lineWidth = 1.5 + r() * 2; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 24, y - 10, x + 62, y - 30 - r() * 14); c.moveTo(x, y); c.quadraticCurveTo(x - 24, y - 10, x - 62, y - 30 - r() * 14); c.stroke(); }
      q = c.createLinearGradient(w / 2 - 7, 0, w / 2 + 7, 0); q.addColorStop(0, 'rgba(160,156,80,0)'); q.addColorStop(0.5, 'rgba(176,170,92,.75)'); q.addColorStop(1, 'rgba(160,156,80,0)'); c.fillStyle = q; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(206,200,170,${0.15 + r() * 0.4})`; c.beginPath(); c.arc(r() * w, r() * h, 0.6 + r() * 1.8, 0, 7); c.fill(); }
      c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 13; i++) { c.beginPath(); c.ellipse(w * (0.2 + r() * 0.6), h * (0.05 + r() * 0.7), 1 + r() * 4, 2 + r() * 9, r(), 0, 7); c.fill(); } c.restore();
    }, { alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.55, color: 0xb9b68e, emissive: 0x2a3a16, emissiveIntensity: 0.1 }); lame.emissiveMap = lame.map;
    const algue = Nuances.onduler(lame.clone());
    const lueur = (c, i) => new THREE.MeshStandardMaterial({ color: 0x111111, emissive: c, emissiveIntensity: i });

    // Chaque pièce a son numéro : deux jumelles ne vieillissent pas pareil. Un dessin au canevas
    // garde ses coordonnées d'origine ; les autres matières se mesurent en mètres.
    let serie = 0; const PC = window.Pieces, lieu = PC.lieu, brut = (m) => (m.map && !m.userData.metre) || m.isShaderMaterial, bord = (m) => m.userData.metre || [];
    const piece = (t, m, x, y, z, p) => { const o = maille(t.geo(++serie, ...bord(m)), m, x, y, z, p); if (PC.reglage.leger) o.castShadow = false; return o; };
    const boite = (w, h, d, m, x, y, z, p) => (brut(m) ? maille(new THREE.BoxGeometry(w, h, d), m, x, y, z, p) : piece(PC.pave(w, h, d, undefined, m.userData.fil), m, x, y, z, p));
    const cyl = (r1, r2, h, m, x, y, z, p, n) => { const R = Math.max(r1, r2); return brut(m) ? maille(new THREE.CylinderGeometry(r1, r2, h, n || 20), m, x, y, z, p) : piece(PC.tour([[0, -h / 2], [r2, -h / 2], [r1, h / 2], [0, h / 2]], Math.max(n || 0, R > 0.3 ? 52 : R > 0.07 ? 30 : 14), { y: true, c: Math.min(0.008, h * 0.2, R * 0.25) }), m, x, y, z, p); };
    // une pièce tournée : profil [rayon, z], l'axe vers z (o.y : axe vertical)
    const tourne = (profil, n, m, x, y, z, p, o) => piece(PC.tour(profil, n, o), m, x, y, z, p);
    const semer = (g, sorte, m, liste) => { if (!liste.length || (PC.reglage.leger && sorte[0] === 'vis')) return null; const q = PC.semer(PC.geos[sorte[0]](sorte[1]), m, liste); g.add(q); return q; };
    // un cercle de boulons (ou de vis) autour de l'axe z
    const cercle = (g, sorte, m, n, r, z, e, a0) => { const h = hasard(n * 13 + Math.round(r * 97)), l = []; for (let i = 0; i < n; i++) { const a = (i / n) * 6.28318 + (a0 || 0); l.push([Math.cos(a) * r, Math.sin(a) * r, z, 0, 0, 1, e, h() * 6]); } return semer(g, sorte, m, l); };
    const membrure = (l, h, e, x, y, z, ry, p, o) => { const m = piece(PC.membrure(l, h, e, o), fonte, x, y, z, p); m.rotation.y = ry || 0; return m; };
    const plan = (w, h, m, x, y, z, rx, ry, p) => { const q = maille(new THREE.PlaneGeometry(w, h), m, x, y, z, p); q.rotation.set(rx || 0, ry || 0, 0); q.castShadow = false; if (m.userData.plaque) visser(q); return q; };
    // une plaque a son épaisseur, décollée du mur par ses entretoises, et ses quatre vis
    const visser = (q) => { const [w, h, e, dore] = q.material.userData.plaque; q.translateZ(0.011); const t = piece(PC.pave(w + 0.003, h + 0.003, 0.008, 0.0025), dore ? laiton : fonte, 0, 0, -0.0046, q); t.castShadow = false; t.receiveShadow = true;
      if (e) { const l = []; for (const a of [-1, 1]) for (const b of [-1, 1]) l.push([a * (w / 2 - e), b * (h / 2 - e), 0, 0, 0, 1, Math.min(0.0085, h * 0.04), (a * 3 + b * 7 + w * 40) % 6]); const v = PC.semer(PC.geos.vis(), dore ? laiton : bronze, l); q.add(v); } return q; };

    // --- eau, caustiques, plancton -----------------------------------------
    const eauU = { t: Nuances.temps }, flaques = [];
    const eau = (w, d, y, alpha, p, teinte, amp, ech) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d, Math.min(110, Math.round(w * 11)), Math.min(110, Math.round(d * 11))), Nuances.eau(alpha, teinte, amp || 0.011, ech || 0.8));
      m.rotation.x = -PI / 2; m.position.y = y; m.receiveShadow = true; m.frustumCulled = false; p.add(m); flaques.push(m);
      return m;
    };
    const jourGerbe = { value: 1 }; // gouttes, bulles et vapeur ne se voient que s'il y a de la lumière
    // --- vie et accidents : bancs de poissons, bulles, fuites, vapeur, étincelles ---
    // Les nageurs ondulent dans le shader ; ils ont la tête vers +z.
    const nageur = (nom, sorte, extra) => {
      const m = Modeles.matiere(nom, extra).clone(), f = { poisson: 'transformed.x += sin(uT * 11. - position.z * 16. + float(gl_InstanceID) * 1.7) * .022 * smoothstep(.06, -.15, position.z);', requin: 'transformed.x += sin(uT * 1.9 - position.z * 1.7) * .2 * pow(smoothstep(1.3, -1.7, position.z), 1.6);', raie: 'float ai = abs(position.x) / .75; transformed.y += sin(uT * 1.5 - ai * 1.9 + position.z * .8) * .24 * pow(ai, 1.7);' }[sorte];
      m.onBeforeCompile = (sh) => { sh.uniforms.uT = eauU.t; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + f); };
      m.customProgramCacheKey = () => 'nage-' + sorte;
      return m;
    };
    const M4 = new THREE.Matrix4(), QT = new THREE.Quaternion(), EU = new THREE.Euler(0, 0, 0, 'YXZ'), P1 = V(0, 0, 0), P2 = V(0, 0, 0), UN = V(1, 1, 1);
    // chemin(t) -> [x, y, z] : une boucle lente que le banc suit à la file, chacun avec son écart
    const banc = (g, n, chemin, etal, taille) => {
      const q = new THREE.InstancedMesh(Modeles.geometrie('poisson'), nageur('poisson', 'poisson'), n), r = hasard(n * 7 + 1), o = []; q.frustumCulled = false; q.castShadow = false; g.add(q);
      for (let i = 0; i < n; i++) o.push([(r() - 0.5) * etal, (r() - 0.5) * etal * 0.6, (r() - 0.5) * etal, r() * 5, (0.7 + r() * 0.6) * (taille || 1)]);
      return (t) => { for (let i = 0; i < n; i++) { const [ox, oy, oz, d, e] = o[i], w = t - d; P1.fromArray(chemin(w)); P2.fromArray(chemin(w + 0.25)).sub(P1); EU.set(-Math.atan2(P2.y, Math.hypot(P2.x, P2.z)), Math.atan2(P2.x, P2.z) + Math.sin(w * 1.3 + i) * 0.12, 0); P1.x += ox + Math.sin(w * 0.8 + i * 2.1) * 0.12; P1.y += oy + Math.sin(w * 0.6 + i) * 0.1; P1.z += oz + Math.cos(w * 0.7 + i * 1.3) * 0.12; q.setMatrixAt(i, M4.compose(P1, QT.setFromEuler(EU), UN.setScalar(e))); } UN.setScalar(1); q.instanceMatrix.needsUpdate = true; };
    };
    const passant = (g, nom, sorte, chemin, ech, extra) => { const m = new THREE.Mesh(Modeles.geometrie(nom), nageur(nom, sorte, extra)); m.scale.setScalar(ech || 1); m.castShadow = true; m.frustumCulled = false; g.add(m); return (t) => { P1.fromArray(chemin(t)); P2.fromArray(chemin(t + 0.3)).sub(P1); m.position.copy(P1); const cap = Math.atan2(P2.x, P2.z), q = Math.atan2(P2.y, Math.hypot(P2.x, P2.z)); m.rotation.set(-q, cap, 0, 'YXZ'); }; };
    // Particules dont tout le mouvement est calculé par la carte graphique. pos : corps de la fonction vec3 lieu(vec3 h, float a), a de 0 à 1.
    const gerbe = (g, n, x, y, z, o) => {
      const a = new Float32Array(n * 3), r = hasard(n + Math.round(x * 31 + z * 17 + 900)), geo = new THREE.BufferGeometry(); for (let i = 0; i < n * 3; i++) a[i] = r();
      geo.setAttribute('position', new THREE.BufferAttribute(a, 3));
      const u = { t: eauU.t, k: { value: o.k === undefined ? 1 : o.k }, c: { value: new THREE.Color(o.c) }, t0: { value: -99 }, lu: jourGerbe };
      const m = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: o.fumee ? THREE.NormalBlending : THREE.AdditiveBlending,
        vertexShader: `uniform float t, k, t0; varying float o; vec3 lieu(vec3 h, float a){ ${o.pos} } void main(){ float a = ${o.unique ? `clamp((t - t0) / ${o.duree.toFixed(2)} - position.z * .3, 0., 1.)` : `fract(t / ${o.duree.toFixed(2)} + position.x * 7.31 + position.y)`}; vec4 m = modelViewMatrix * vec4(lieu(position, a), 1.); o = k * (${o.voile}); gl_PointSize = min((${o.taille}) / max(.4, -m.z), ${o.fumee ? '260.' : '9.'}); gl_Position = projectionMatrix * m; if (o < .004) gl_Position = vec4(2., 2., 2., 1.); }`,
        fragmentShader: `uniform vec3 c; uniform float lu; varying float o; void main(){ float d = length(gl_PointCoord - .5); ${o.bulle ? 'float v = smoothstep(.5, .42, d) * (smoothstep(.2, .46, d) + .9 * smoothstep(.13, .03, length(gl_PointCoord - vec2(.36, .34))));' : o.fil ? 'float v = smoothstep(.5, .0, length((gl_PointCoord - .5) * vec2(9., 1.)));' : 'float v = smoothstep(.5, .04, d);'} gl_FragColor = vec4(c${o.fumee ? ' * lu' : ' * o * v * lu'}, ${o.fumee ? 'o * v' : '1.'}); }` }));
      m.frustumCulled = false; m.position.set(x, y, z); g.add(m); m.userData.u = u; return m;
    };
    const bulles = (g, x, y, z, h, n) => gerbe(g, n || 40, x, y, z, { c: 0x9fe0d4, duree: 5.5, bulle: true, taille: '(9. + 16. * h.z) * (.6 + .7 * a)'.replace(/h\./g, 'position.'), voile: '.55 * smoothstep(0., .04, a) * smoothstep(1., .9, a)', pos: `return vec3((h.x - .5) * .2 + sin(a * 21. + h.x * 40.) * .07 * a, a * ${h.toFixed(1)}, (h.y - .5) * .2 + cos(a * 17. + h.y * 50.) * .07 * a);` });
    // une fuite au plafond : un filet qui tombe, puis les éclaboussures
    const fuite = (g, x, y, z, bas) => { const h = y - bas; gerbe(g, 44, x, y, z, { c: 0xb4e0dc, duree: 0.62, fil: true, taille: '(26. + 34. * position.y) * (.4 + a)', voile: '.36', pos: `return vec3((h.x - .5) * .05, -${h.toFixed(2)} * a * (.25 + .75 * a), (h.y - .5) * .05);` }); gerbe(g, 26, x, bas, z, { c: 0xb4e0dc, duree: 0.42, taille: '11.', voile: '.4 * (1. - a)', pos: 'float q = h.x * 6.283; return vec3(cos(q) * a * .2 * (.4 + h.y), (a - a * a) * .5 * h.y, sin(q) * a * .2 * (.4 + h.y));' }); };
    const vapeur = (g, x, y, z, dx, dz) => gerbe(g, 60, x, y, z, { c: 0x9fb2ac, k: 0, fumee: true, duree: 1.5, taille: '90. + 330. * a', voile: '.11 * smoothstep(0., .08, a) * (1. - a)', pos: `return vec3(${dx.toFixed(2)} * a * 1.5 + (h.x - .5) * a * .7, a * a * .7 + (h.y - .5) * a * .5, ${dz.toFixed(2)} * a * 1.5 + (h.z - .5) * a * .7);` });
    const etincelles = (g, x, y, z) => gerbe(g, 46, x, y, z, { c: 0xffc070, unique: true, duree: 0.95, taille: '13. * (1. - a * .6)', voile: 'step(.001, a) * (1. - a) * 2.4', pos: 'float q = h.x * 6.283; float v = .5 + h.y * 1.5; return vec3(cos(q) * v * a, (h.z * 1.3 - .1) * a - 2.6 * a * a, sin(q) * v * a * .7);' });
    // Ce qui flotte dans les coursives dérive et tourne sur soi-même.
    const epaves = (g, x0, x1, z, larg, l) => { const r = hasard(Math.round(x0 * 9 + 400)), n = l.map((o, i) => { o.traverse((m) => { m.castShadow = true; }); g.add(o); return [x0 + ((i + r()) / l.length) * (x1 - x0), (r() - 0.5) * larg, 0.03 + r() * 0.05, r() * 6]; }); return (t, y) => l.forEach((o, i) => { const [ax, az, v, p] = n[i], L = x1 - x0, x = x0 + ((((ax - x0 + t * v) % L) + L) % L), bord = Math.min(1, Math.min(x - x0, x1 - x) * 2); o.position.set(x, y - 0.12 * (1 - bord) + Math.sin(t * 1.3 + p) * 0.012, z + az + Math.sin(t * 0.15 + p) * 0.2); o.rotation.set(Math.sin(t * 1.1 + p) * 0.07, p + t * 0.06 * (i % 2 ? 1 : -1), Math.cos(t * 1.4 + p) * 0.07); }); };
    const planche = (l, w, e, m) => { const o = new THREE.Group(); boite(l, e || 0.03, w, m || T('bois', 1, 0.3), 0, 0, 0, o); return o; };

    // --- ameublement et portes ---------------------------------------------------
    const TEINTE = { plongee: { color: 0x7d6a52, roughness: 0.75, metalness: 0.35 }, dauphin: { color: 0xcfc3a2, roughness: 0.7 }, casier: { color: 0x9fb4a8, roughness: 0.8 } };
    const poser = (g, n, x, y, z, ry, ech, extra) => { const o = Modeles.creer(n, extra || TEINTE[n]).objet; o.position.set(x, y, z); o.rotation.y = ry || 0; if (ech) o.scale.setScalar(ech); g.add(o); return o; };
    const meubler = (g, nom, garde) => { for (const [n, x, y, z, ry, ech] of Carte.SALLES[nom].meubles) if (!garde || garde(x)) poser(g, n, x, y, z, ry, ech); };
    // Pan de mur ouvert au ras du sol devant chaque porte. trous : [centre, largeur, hauteur].
    const pan = (w, h, m, trous) => {
      const f = new THREE.Shape(); f.moveTo(-w / 2, -h / 2); for (const [c, l, H] of trous.slice().sort((a, b) => a[0] - b[0])) { f.lineTo(c - l / 2, -h / 2); f.lineTo(c - l / 2, H - h / 2); f.lineTo(c + l / 2, H - h / 2); f.lineTo(c + l / 2, -h / 2); }
      f.lineTo(w / 2, -h / 2); f.lineTo(w / 2, h / 2); f.lineTo(-w / 2, h / 2); const q = new THREE.ShapeGeometry(f), uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / w + 0.5, uv.getY(i) / h + 0.5);
      const o = maille(q, m, 0, 0, 0, null); o.castShadow = false; return o;
    };
    const PW = 1.2, PH = 2.15, COURT = { atelier: 'Atelier', hall: 'Hall', galerie: 'Galerie', tunnel: 'Tunnel', grotte: 'Grotte', babord: 'Cabine', tribord: 'Cabine', jetee: 'Jetée' };
    // Une porte étanche qui coulisse dans le mur, et le sas derrière elle.
    const TROU = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
    const sas = (g, p, y0, coffre) => {
      const q = new THREE.Group(); q.position.set(p.x, y0 || 0, p.z); q.rotation.y = Math.atan2(p.n[0], p.n[1]); g.add(q);
      const P = Carte.SEUIL, tl = T('tole', 0.9, 1.1);
      plan(PW, P, T('beton', 0.7, 0.8), 0, 0.004, -P / 2, -PI / 2, 0, q); plan(PW, P, tl, 0, PH, -P / 2, PI / 2, 0, q); for (const c of [-1, 1]) plan(P - 0.23, PH, tl, c * PW / 2, PH / 2, -P / 2 - 0.115, 0, -c * PI / 2, q);
      // au milieu du passage : du noir, ou bien le trou par lequel on voit la salle suivante
      const nu = plan(PW, PH, new THREE.MeshBasicMaterial({ color: 0x010303 }), 0, PH / 2, -P, 0, 0, q), trou = maille(new THREE.BoxGeometry(PW + 0.04, PH + 0.04, 0.3), TROU, 0, PH / 2, -P - 0.15, q); nu.userData.mobile = trou.userData.mobile = true; trou.castShadow = trou.receiveShadow = trou.visible = false; trou.renderOrder = -1000; trou.frustumCulled = false;
      for (const c of [-1, 1]) { boite(0.15, PH + 0.08, 0.36, fonte, c * (PW / 2 + 0.07), PH / 2, -0.05, q); boite(0.1, PH + 0.2, 0.022, fonte, c * (PW / 2 + 0.17), PH / 2 + 0.06, 0.012, q).castShadow = false; boite(0.018, PH, 0.05, joint, c * (PW / 2 - 0.006), PH / 2, -0.11, q).castShadow = false; } boite(PW + 0.44, 0.17, 0.38, fonte, 0, PH + 0.08, -0.05, q); boite(PW, 0.018, 0.05, joint, 0, PH - 0.006, -0.11, q).castShadow = false; boite(PW, 0.03, 0.34, laiton, 0, 0.012, -0.05, q);
      if (coffre) { for (const c of [-1, 1]) boite(0.5, 3.4, 1.7, coffre, c * (PW / 2 + 0.38), 1.6, -0.9, q); boite(PW + 1.2, 1.2, 1.7, coffre, 0, PH + 0.75, -0.9, q); }
      { const l = [], h = hasard(Math.round(p.x * 7 + p.z * 13) + 60), v = []; for (const c of [-1, 1]) { for (let i = 0; i < 7; i++) l.push([c * (PW / 2 + 0.07), 0.18 + i * 0.31, 0.13, 0, 0, 1, 0.04, h() * 6]); for (let i = 0; i < 12; i++) v.push([c * (PW / 2 + 0.192), 0.12 + i * 0.185, 0.023, 0, 0, 1, 0.0105]); } for (let i = 0; i < 5; i++) l.push([(i - 2) * 0.33, PH + 0.085, 0.14, 0, 0, 1, 0.04, h() * 6]); semer(q, ['boulon', 1], laiton, l); semer(q, ['rivet', 0], fonte, v); }
      const b = new THREE.Group(); b.position.set(0, PH / 2, -0.17); b.userData.mobile = true; q.add(b); boite(PW + 0.04, PH, 0.07, T('ecaille', 0.8, 1.4), 0, 0, 0, b);
      { // bordure, raidisseurs en U, tôle de seuil et taquets de serrage
        const t = PC.tas(), k = PW / 2 - 0.05, H = PH / 2 - 0.05; for (const c of [-1, 1]) { t.mettre(PC.pave(0.075, PH - 0.02, 0.026, 0.005), lieu(c * k, 0, 0.046)); t.mettre(PC.pave(PW - 0.15, 0.075, 0.026, 0.005), lieu(0, c * H, 0.046)); } for (const y of [-0.66, 0.2, 0.86]) { t.mettre(PC.pave(PW - 0.17, 0.1, 0.012, 0.003), lieu(0, y, 0.04)); for (const c of [-1, 1]) t.mettre(PC.pave(PW - 0.17, 0.014, 0.034, 0.003), lieu(0, y + c * 0.044, 0.055)); } piece(t, T('rouille', 1, 1), 0, 0, 0, b);
        const l = [], h = hasard(9); for (const c of [-1, 1]) for (let i = 0; i < 9; i++) l.push([c * k, -0.98 + i * 0.245, 0.059, 0, 0, 1, 0.0115]); for (const y of [-0.66, 0.2, 0.86]) for (let i = 0; i < 6; i++) l.push([-0.43 + i * 0.172, y, 0.046, 0, 0, 1, 0.0105]); semer(b, ['rivet', 0], laiton, l); const d = []; for (const c of [-1, 1]) for (const y of [-0.42, 0.5]) { boite(0.14, 0.05, 0.03, fonte, c * (k - 0.02), y, 0.075, b); d.push([c * (k - 0.05), y, 0.09, 0, 0, 1, 0.034, h() * 6]); } semer(b, ['boulon', 1], laiton, d); }
      hublot(b, 0, 0.52, 0.045, 0, 0.172, { k: 0.3, boulons: 10, niveau: 1, pied: 0.03, vitre: false }); const vi = maille(new THREE.CircleGeometry(0.18, 26), lueur(0x1c5a50, 0.5), 0, 0.52, 0.039, b); vi.castShadow = false;
      const vo = poser(b, 'roue', 0, -0.2, 0.075, 0, 0.85); vo.rotation.x = PI / 2;
      const v = lueur(0xff5a36, 1.6); v.userData.secours = true; maille(new THREE.SphereGeometry(0.034, 12, 8), v, PW / 2 - 0.02, PH + 0.08, 0.16, q).castShadow = false;
      const pl = plan(0.62, 0.2, plaque(p.titre || COURT[p.vers], '', 0.62, 0.2), -0.08, PH + 0.29, 0.03, 0, 0, q); pl.castShadow = false;
      const mare = eau(PW, P, 0, 0.5, q, 0, 0.012, 0.7); mare.position.z = -P / 2; mare.visible = false;
      return { p, vers: p.vers, de: p.de, k: 0, y0: y0 || 0, mare, ouvrir(v) { trou.visible = v === 1; nu.visible = !v; }, regler(k) { this.k = k; b.position.x = k * (PW + 0.02); vo.rotation.y = k * 5; v.emissive.setHex(k > 0.05 ? 0x58ff9a : 0xff5a36); } };
    };
    // Accumulateur de secours : une caisse à poignée, deux bornes, un témoin vert.
    const accumulateur = () => {
      const o = new THREE.Group(), cuir = T('peinture', 0.4, 0.4); boite(0.34, 0.2, 0.2, cuir, 0, 0.11, 0, o); boite(0.35, 0.035, 0.21, fonte, 0, 0.215, 0, o); for (const c of [-1, 1]) { cyl(0.017, 0.017, 0.035, laiton, c * 0.11, 0.25, 0.04, o, 10); boite(0.02, 0.09, 0.02, fonte, c * 0.13, 0.27, -0.04, o); } boite(0.28, 0.02, 0.025, noir, 0, 0.315, -0.04, o);
      const e = plan(0.2, 0.08, plaque('18 %', '', 0.2, 0.08), 0, 0.11, 0.102, 0, 0, o); e.castShadow = false; const t = maille(new THREE.SphereGeometry(0.013, 10, 8), lueur(0x58ff9a, 2.2), 0.13, 0.17, 0.102, o); t.castShadow = false;
      // un petit flotteur au bout d'un fil : on retrouve la caisse quand la salle est noyée
      const b = new THREE.Group(), f = maille(new THREE.SphereGeometry(0.055, 18, 12), new THREE.MeshStandardMaterial({ color: 0xc8501f, roughness: 0.55 }), 0, 0, 0, b), l = maille(new THREE.SphereGeometry(0.016, 10, 8), lueur(0x58ff9a, 3), 0, 0.058, 0, b), fil = cyl(0.003, 0.003, 1, noir, 0, 0.8, 0, o, 5); f.castShadow = l.castShadow = fil.castShadow = false; o.add(b);
      o.userData.flotte = (h, t) => { b.visible = fil.visible = h > 0.42; if (!b.visible) return; const y = h + Math.sin(t * 1.4 + o.position.x) * 0.012; b.position.y = y; b.rotation.z = Math.sin(t * 1.1) * 0.15; fil.position.y = (y + 0.3) / 2; fil.scale.y = y - 0.3; }; o.userData.flotte(0, 0);
      return o;
    };
    const plancton = (n, w, h, d, p, taille, teinte) => {
      const g = new THREE.BufferGeometry(), a = new Float32Array(n * 3), r = hasard(n + 3);
      for (let i = 0; i < n; i++) { a[i * 3] = (r() - 0.5) * w; a[i * 3 + 1] = (r() - 0.5) * h; a[i * 3 + 2] = (r() - 0.5) * d; }
      g.setAttribute('position', new THREE.BufferAttribute(a, 3));
      const m = new THREE.Points(g, new THREE.ShaderMaterial({
        uniforms: { t: eauU.t, s: { value: taille || 5 }, c: { value: new THREE.Color(teinte || 0x9fd8cc) } },
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: `uniform float t; uniform float s; varying float o; void main(){ vec3 p=position; p.x+=sin(t*.23+p.y*3.)*.25; p.y+=sin(t*.17+p.x*2.)*.2; p.z+=cos(t*.2+p.y)*.2;
          vec4 m=modelViewMatrix*vec4(p,1.); o=max(0.,.25+.35*sin(t*.8+position.x*40.)); gl_PointSize=s/max(.6,-m.z); gl_Position=projectionMatrix*m; }`,
        fragmentShader: 'uniform vec3 c; varying float o; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(c*o*smoothstep(.5,.05,d),1.); }',
      }));
      m.frustumCulled = false; p.add(m);
      return m;
    };
    const cone = (h, r, teinte, x, y, z, p, force) => {
      const g = new THREE.ConeGeometry(r, h, 32, 1, true); g.translate(0, -h / 2, 0);
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
        uniforms: { c: { value: new THREE.Color(teinte) }, f: { value: force || 0.3 }, h: { value: h } },
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        vertexShader: 'varying float y; varying vec3 n; varying vec3 v; void main(){ y=position.y; vec4 m=modelViewMatrix*vec4(position,1.); v=-m.xyz; n=normalMatrix*normal; gl_Position=projectionMatrix*m; }',
        fragmentShader: 'uniform vec3 c; uniform float f; uniform float h; varying float y; varying vec3 n; varying vec3 v; void main(){ float k=abs(dot(normalize(n),normalize(v))); float d=1.+y/h; gl_FragColor=vec4(c*f*k*k*d*d,1.); }',
      }));
      m.position.set(x, y, z); p.add(m);
      return m;
    };

    // --- hublots ----------------------------------------------------------------------------
    // La crasse des vitres : rien au milieu, un liseré gras au bord, des coulures de sel et des rayures.
    const crasse = (() => {
      const m = Tex.dessin(512, 512, (c, w) => {
        const r = hasard(909), k = w / 2; c.clearRect(0, 0, w, w); let q = c.createRadialGradient(k, k, k * 0.72, k, k, k); q.addColorStop(0, 'rgba(38,42,30,0)'); q.addColorStop(0.62, 'rgba(38,42,30,.22)'); q.addColorStop(1, 'rgba(24,26,18,.92)'); c.fillStyle = q; c.fillRect(0, 0, w, w);
        for (let i = 0; i < 1500; i++) { const a = r() * 6.283, d = k * (1 - Math.pow(r(), 2.6) * 0.3), e = 0.5 + r() * r() * 3.4; c.fillStyle = `rgba(${40 + r() * 30},${46 + r() * 24},${30 + r() * 14},${0.05 + r() * 0.3})`; c.beginPath(); c.ellipse(k + Math.cos(a) * d, k + Math.sin(a) * d, e * 1.6, e, a + 1.57, 0, 7); c.fill(); }
        for (let i = 0; i < 30; i++) { const x = r() < 0.5 ? r() * w * 0.26 : w - r() * w * 0.26, y0 = k - Math.sqrt(Math.max(0, k * k - (x - k) * (x - k))), l = 30 + r() * 190; q = c.createLinearGradient(0, y0, 0, y0 + l); q.addColorStop(0, 'rgba(196,200,180,.13)'); q.addColorStop(1, 'rgba(196,200,180,0)'); c.fillStyle = q; c.fillRect(x, y0, 1 + r() * 5, l); }
        for (let i = 0; i < 150; i++) { const x = r() * w, y = w - Math.pow(r(), 2.6) * w * 0.7; c.strokeStyle = `rgba(205,208,190,${0.03 + r() * 0.1})`; c.lineWidth = 0.6 + r() * 0.6; c.beginPath(); c.arc(x, y, 0.8 + r() * r() * 5, 0, 7); c.stroke(); }
        for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * w, a = r() * 6.283, l = 10 + r() * 70; c.strokeStyle = `rgba(210,225,215,${0.03 + r() * 0.09})`; c.lineWidth = 0.6; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 4, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
      }, { transparent: true, depthWrite: false, roughness: 0.82 }); return m;
    })();
    const tranche = new THREE.MeshStandardMaterial({ color: 0x2f6f60, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.5, depthWrite: false });
    // Un vrai hublot, tourné vers +z : semelle vissée à la paroi, cercle serré par ses boulons,
    // joint de caoutchouc, tranche du verre, vitre sale. R : rayon du jour ; o.k : force des pièces.
    const hublot = (g, x, y, z, ry, R, o) => {
      const { k = 1, m = bronze, boulons = 20, vis = 0, niveau = 2, vitre = true, charniere = false, pied = 0 } = o || {}, q = new THREE.Group(), n = R > 0.6 ? 96 : R > 0.2 ? 48 : 30; q.position.set(x, y, z); q.rotation.y = ry || 0; g.add(q);
      tourne([[R + 0.30 * k, -pied], [R + 0.30 * k, 0.026 * k], [R + 0.226 * k, 0.034 * k], [R + 0.214 * k, 0.07 * k], [R + 0.196 * k, 0.084 * k], [R + 0.066 * k, 0.084 * k], [R + 0.03 * k, 0.07 * k], [R + 0.006 * k, 0.04 * k], [R - 0.004 * k, 0.012 * k], [R - 0.004 * k, -0.06 * k]], n, m, 0, 0, 0, q, { c: 0.007 * k });
      tourne([[R, 0.012 * k], [R - 0.016 * k, 0.011 * k], [R - 0.03 * k, 0], [R - 0.038 * k, -0.018 * k], [R - 0.04 * k, -0.05 * k]], n, joint, 0, 0, 0, q, { c: 0.002 });
      cercle(q, ['boulon', niveau], m === bronze ? laiton : m, boulons, R + 0.131 * k, 0.083 * k, 0.062 * k, 0.1); if (vis) cercle(q, ['vis'], m === bronze ? laiton : m, vis, R + 0.264 * k, 0.029 * k, 0.012 * k, 0.04);
      if (vitre) { const t = maille(new THREE.RingGeometry(R - 0.075 * k, R - 0.03 * k, n), tranche, 0, 0, -0.043 * k, q), c = maille(new THREE.CircleGeometry(R - 0.03 * k, n), crasse, 0, 0, -0.04 * k, q); t.castShadow = c.castShadow = t.receiveShadow = false; c.rotation.z = 0; }
      if (charniere) { // il s'ouvrait : deux charnons d'un côté, trois écrous papillon de l'autre
        const f = R + 0.235 * k; for (const s of [-1, 1]) { const c = cyl(0.03 * k, 0.03 * k, 0.14 * k, m, -f, s * 0.13 * k, 0.06 * k, q, 18); c.userData.a = 1; boite(0.12 * k, 0.1 * k, 0.03 * k, m, -f + 0.06 * k, s * 0.13 * k, 0.075 * k, q); } cyl(0.014 * k, 0.014 * k, 0.48 * k, laiton, -f, 0, 0.06 * k, q, 12);
        const l = []; for (const a of [-0.75, 0, 0.75]) { l.push([Math.cos(a) * f, Math.sin(a) * f, 0.07 * k, 0, 0, 1, 0.06 * k, a + 1.2]); const b = boite(0.1 * k, 0.05 * k, 0.045 * k, m, Math.cos(a) * f, Math.sin(a) * f, 0.05 * k, q); b.rotation.z = a; } semer(q, ['papillon'], laiton, l);
      }
      return q;
    };
    // Ce qui coule d'un boulon ou d'un joint, sur la paroi : une traînée peinte, à peine en avant.
    const traine = [0, 1, 2].map((i) => Tex.dessin(128, 384, (c, w, h) => { const r = hasard(40 + i * 17); c.clearRect(0, 0, w, h); for (let j = 0; j < 26; j++) { const x = w * (0.5 + (r() - 0.5) * 0.62 * r()), l = h * (0.25 + r() * 0.75), e = 2 + r() * 10, q = c.createLinearGradient(0, 0, 0, l), f = 0.1 + r() * 0.28, t = r() < 0.65 ? '92,42,16' : '34,26,16'; q.addColorStop(0, `rgba(${t},${f})`); q.addColorStop(0.3, `rgba(${t},${f * 0.8})`); q.addColorStop(1, `rgba(${t},0)`); c.fillStyle = q; c.beginPath(); c.moveTo(x - e, 0); c.quadraticCurveTo(x - e * 0.6, l * 0.5, x, l); c.quadraticCurveTo(x + e * 0.6, l * 0.5, x + e, 0); c.fill(); } }, { transparent: true, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
    const coulure = (g, x, y, z, ry, w, h) => { const p = plan(w, h, traine[(++serie) % 3], x, y - h / 2, z, 0, ry, g); p.receiveShadow = true; return p; };
    // --- l'océanarium vu du dehors ----------------------------------------------------
    // Des coques de fer nervurées aux hublots allumés, reliées par des boyaux sur pilotis.
    const bronzeMer = metal({ color: 0x5c4a30, metalness: 0.6, roughness: 0.6 }, { seuil: 0.44, ox: 0x35523f, vif: 0x8a7448, r: 0.6, dehors: 0.3 });
    // Ce qu'on devine derrière un hublot allumé : une lampe, des tuyaux, un bout de meuble, la buée.
    const dedans = (() => { const m = Tex.dessin(256, 256, (c, w) => {
      const r = hasard(515); let q = c.createLinearGradient(0, 0, 0, w); q.addColorStop(0, '#8a7a5e'); q.addColorStop(0.55, '#5f5340'); q.addColorStop(1, '#1d1812'); c.fillStyle = q; c.fillRect(0, 0, w, w);
      q = c.createRadialGradient(150, 66, 4, 150, 66, 128); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.13, 'rgba(255,240,205,.95)'); q.addColorStop(0.4, 'rgba(255,214,150,.42)'); q.addColorStop(1, 'rgba(255,200,130,0)'); c.fillStyle = q; c.fillRect(0, 0, w, w);
      c.fillStyle = 'rgba(16,11,7,.86)'; c.fillRect(0, 26, w, 9); c.fillRect(44, 0, 8, w); c.fillRect(196, 120, 60, 9); c.fillRect(204, 96, 12, 24); c.fillRect(224, 88, 16, 32); c.fillRect(0, 168, 120, 90); c.fillRect(24, 140, 34, 30); c.fillRect(132, 0, 3, 50); c.beginPath(); c.moveTo(118, 62); c.lineTo(182, 62); c.lineTo(162, 42); c.lineTo(138, 42); c.fill();
      for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(20,16,8,${r() * 0.22})`; c.beginPath(); c.ellipse(r() * w, r() * w, 3 + r() * 18, 3 + r() * 12, 0, 0, 7); c.fill(); }
      q = c.createRadialGradient(128, 128, 78, 128, 128, 128); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(0,0,0,.93)'); c.fillStyle = q; c.fillRect(0, 0, w, w); }, {}); return m.map; })();
    const fenetre = (c, i) => { const m = lueur(c, i); m.emissiveMap = dedans; m.roughness = 0.12; return m; };
    const veilleuse = fenetre(0xffb566, 3.4), eteint = new THREE.MeshStandardMaterial({ color: 0x06100f, roughness: 0.15 });
    // un hublot sur une paroi ; ry : vers où il regarde ; halo : la lumière qui en sort dans l'eau
    const GLUC = (() => { const lg = PC.reglage.leger; PC.reglage.leger = true; try { const t = PC.tas(), b = PC.boulon(0), M = new THREE.Matrix4(); t.mettre(PC.tour([[1.46, -0.06], [1.46, 0.05], [1.38, 0.1], [1.33, 0.19], [1.1, 0.23], [1.0, 0.18], [0.95, 0.08], [0.95, 0]], 26, { c: 0.02, sec: true }), lieu(0, 0, 0)); if (!lg) for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.2832; t.mettre(b, M.makeScale(0.17, 0.17, 0.17).setPosition(Math.cos(a) * 1.21, Math.sin(a) * 1.21, 0.2)); } t.mettre(PC.pave(2.3, 0.075, 0.07, 0.01), lieu(0, 0.02, 0.27)); t.mettre(PC.pave(0.075, 2.3, 0.07, 0.01), lieu(0.02, 0, 0.24)); return t.geo(0); } finally { PC.reglage.leger = lg; } })();
    // la lumière qui bave dans l'eau autour d'un hublot ; elle suit l'éclairage de sa lampe
    const baves = new Map(), bave = (feu) => { if (!baves.has(feu)) baves.set(feu, new THREE.ShaderMaterial({ uniforms: { c: { value: feu.emissive }, k: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 u; varying float d; void main(){ u = uv - .5; vec4 m = modelViewMatrix * vec4(position, 1.); d = -m.z; gl_Position = projectionMatrix * m; }', fragmentShader: 'uniform vec3 c; uniform float k; varying vec2 u; varying float d; void main(){ float r = length(u) * 2.; gl_FragColor = vec4(c * k * (.06 * pow(max(0., 1. - r), 2.) + .05 * exp(-r * r * 22.)) * exp(-d * .035), 1.); }' })); return baves.get(feu); };
    const lucarne = (g, x, y, z, ry, r, feu, halo) => {
      const q = new THREE.Group(); q.position.set(x, y, z); q.rotation.y = ry; g.add(q); const f = maille(new THREE.CircleGeometry(r, 32), feu || eteint, 0, 0, 0.015, q), c = maille(GLUC, bronzeMer, 0, 0, 0.012, q); c.scale.setScalar(r); f.castShadow = c.castShadow = false;
      if (feu) { const h = maille(new THREE.PlaneGeometry(r * 7, r * 7), bave(feu), 0, 0, 0.09 + r * 0.3, q); h.castShadow = h.receiveShadow = false; h.onBeforeRender = () => { h.material.uniforms.k.value = feu.emissiveIntensity; h.material.uniformsNeedUpdate = true; }; }
      if (halo && feu) { const c = cone(3.2, 1.25, 0xffb566, 0, 0, -r * 0.7, q, halo); c.rotation.x = -1.28; } return q;
    };
    // tout ce qui est dehors se voit à travers l'eau : formes complètes, mais pièces légères
    const deLoin = (f) => (...a) => { const l = PC.reglage.leger; PC.reglage.leger = true; try { return f(...a); } finally { PC.reglage.leger = l; } };
    // une salle : murs, membrures, ceintures, corniche, toit bombé. o.n/s/o/e : hublots [position le long du mur, hauteur, allumé, halo]
    const batisse = deLoin((g, o) => {
      const { x0, x1, z0, z1, y0, y1 } = o, w = x1 - x0, d = z1 - z0, h = y1 - y0, xm = (x0 + x1) / 2, zm = (z0 + z1) / 2, ym = (y0 + y1) / 2, feu = o.feu || veilleuse, r = o.r || 0.36;
      const mur = (l) => T('tole', l / 2, h / 2, { dehors: 1 }); for (const [l, x, z, a, cle] of [[w, xm, z0, PI, 'n'], [w, xm, z1, 0, 's'], [d, x0, zm, -PI / 2, 'o'], [d, x1, zm, PI / 2, 'e']]) {
        const m = new THREE.Group(); m.position.set(x, 0, z); m.rotation.y = a; g.add(m); plan(l, h, mur(l), 0, ym, 0, 0, 0, m); const n = Math.max(2, Math.round(l / 1.7));
        for (let i = 0; i <= n; i++) { const v = piece(PC.membrure(0.13, h, 0.11, { rivets: 0.4 }), fonteMer, -l / 2 + (i / n) * l, ym, 0, m); v.castShadow = false; } for (const [y, e] of [[y0 + 0.25, 0.5], [y0 + h * 0.78, 0.1], [y1 - 0.06, 0.24]]) boite(l + 0.16, e, 0.2, fonteMer, 0, y, 0.05, m).castShadow = false; boite(l + 0.3, 0.05, 0.3, fonteMer, 0, y1 + 0.08, 0.05, m).castShadow = false;
        // une échelle, une descente d'eau, un évent : on y a travaillé
        if (cle === 's' || cle === 'e') { const t = PC.tas(), M = new THREE.Matrix4(), xe = l / 2 - (l / n) * 0.5; for (const c of [-1, 1]) t.mettre(PC.pave(0.035, h - 0.5, 0.035, 0.004), lieu(xe + c * 0.2, ym, 0.2)); for (let i = 0; i < (h - 0.7) / 0.3; i++) t.mettre(PC.pave(0.4, 0.024, 0.024, 0.003), lieu(xe, y0 + 0.45 + i * 0.3, 0.2)); for (const y of [y0 + 0.8, y1 - 0.5]) for (const c of [-1, 1]) t.mettre(PC.pave(0.03, 0.03, 0.2, 0.003), lieu(xe + c * 0.2, y, 0.1)); piece(t, fonteMer, 0, 0, 0, m).castShadow = false; tuyau(m, [[-l / 2 + (l / n) * 0.25, y1 - 0.1, 0.16], [-l / 2 + (l / n) * 0.25, y0 + 0.2, 0.16]], 0.06, bronzeMer).castShadow = false; }
        const p = l / n, entre = (u) => (Math.floor(u / p + n / 2) - n / 2 + 0.5) * p; // au milieu de deux membrures
        for (const [u, y, oui, halo] of o[cle] || []) lucarne(m, entre(cle === 's' ? u - xm : cle === 'n' ? xm - u : cle === 'e' ? zm - u : u - zm), y, 0.03, 0, r, oui ? feu : null, halo);
      }
      const L = Math.max(w, d), l = Math.min(w, d), to = new THREE.CylinderGeometry(l / 2 + 0.1, l / 2 + 0.1, L + 0.2, 30, 1, false, PI / 2, PI); to.scale(1, 1, 0.3); const t = maille(to, T('cuivre', 6, 4, { metalness: 0.45, dehors: 1 }), xm, y1, zm, g); for (const c of [-0.27, 0.2]) { const e = tourne([[0.15, 0], [0.15, 0.42], [0.27, 0.46], [0.29, 0.52], [0.26, 0.58], [0.1, 0.68], [0, 0.7]], 24, bronzeMer, xm + (w >= d ? c * L : 0), y1 + 0.1 + l * 0.12, zm + (w >= d ? 0 : c * L), g, { y: true, c: 0.015, sec: true }); e.castShadow = false; } t.rotation.set(PI / 2, 0, d >= w ? 0 : PI / 2); t.castShadow = false;
    });
    // une ceinture boulonnée autour d'une tour
    const ceinture = (g, r, y) => { const m = tourne([[r, -0.1], [r + 0.05, -0.095], [r + 0.13, -0.06], [r + 0.14, 0], [r + 0.13, 0.06], [r + 0.05, 0.095], [r, 0.1]], 56, fonteMer, 0, y, 0, g, { y: true, c: 0.012, sec: true }); m.castShadow = false; const n = Math.round(r * 14), l = []; for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832; l.push([Math.cos(a) * (r + 0.135), y, Math.sin(a) * (r + 0.135), Math.cos(a), 0, Math.sin(a), 0.028]); } semer(g, ['rivet', 0], fonteMer, l); };
    // un boyau : de a à b, posé sur des pieds
    const boyau = deLoin((g, a, b, o) => {
      const { r, sol, feu } = Object.assign({ r: 1.35, sol: -0.3, feu: veilleuse }, o), dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz), q = new THREE.Group(); q.position.set((a[0] + b[0]) / 2, a[1], (a[2] + b[2]) / 2); q.rotation.y = -Math.atan2(dz, dx); g.add(q);
      const c = maille(new THREE.CylinderGeometry(r, r, L, 30, 1, true), T('tole', r * 3.1, L / 2, { dehors: 1 }), 0, 0, 0, q); c.rotation.z = PI / 2; const n = Math.max(2, Math.round(L / 1.55));
      for (let i = 0; i <= n; i++) { const t = tourne([[r - 0.01, -0.12], [r + 0.03, -0.11], [r + 0.045, -0.045], [r + 0.13, -0.04], [r + 0.13, 0.04], [r + 0.045, 0.045], [r + 0.03, 0.11], [r - 0.01, 0.12]], 40, fonteMer, -L / 2 + (i / n) * L, 0, 0, q, { c: 0.01, sec: true }); t.rotation.y = PI / 2; if (i % 2 === 1) { for (const s2 of [-1, 1]) { const p = cyl(0.09, 0.13, Math.max(0.3, a[1] - r * 0.6 - sol), fonteMer, -L / 2 + (i / n) * L, (sol - a[1] - r * 0.6) / 2, s2 * r * 0.62, q, 10); p.castShadow = false; } } }
      for (let i = 0; i < n; i++) if (i % 2 === 0) for (const s2 of [-1, 1]) lucarne(q, -L / 2 + ((i + 0.5) / n) * L, 0.22, s2 * r * 0.985, s2 > 0 ? 0 : PI, r * 0.23, (i / 2 + (s2 > 0 ? 1 : 0)) % 3 === 2 ? null : feu, o && o.halo && i % 4 === 0 ? o.halo : 0);
      tuyau(q, [[-L / 2, r * 0.8, r * 0.75], [L / 2, r * 0.8, r * 0.75]], 0.06, bronzeMer);
    });

    // --- affiches et plaques -----------------------------------------------
    // De vraies affiches : gravures anciennes du domaine public, composées et vieillies par
    // outils/affiches. Ici, on les punaise : le papier gondole, un coin se décolle.
    const reliefP = Modeles.image('a_relieftn'), papiers = {}, papier = (n) => papiers[n] || (papiers[n] = new THREE.MeshStandardMaterial({ map: Modeles.image('a_' + n + 'tc'), normalMap: reliefP, normalScale: new THREE.Vector2(0.7, 0.7), roughness: 0.82, alphaTest: 0.5, side: THREE.DoubleSide }));
    const ombreP = (() => { const m = Tex.dessin(96, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.filter = 'blur(5px)'; c.fillStyle = '#000'; c.fillRect(9, 9, w - 18, h - 18); }); return new THREE.MeshBasicMaterial({ map: m.map, transparent: true, opacity: 0.62, depthWrite: false }); })();
    // coin : [côté x, côté y] du coin qui se décolle ; cadre : un cadre de bois vissé autour
    const afficher = (g, nom, w, h, x, y, z, ry, o) => {
      o = Object.assign({ coin: [1, 1], cadre: false, pli: 1 }, o); const q = new THREE.Group(), lg = PC.reglage.leger; q.position.set(x, y, z); q.rotation.y = ry; q.rotation.z = o.penche || 0; g.add(q);
      const G = new THREE.PlaneGeometry(w, h, lg ? 8 : 18, lg ? 12 : 26), P = G.attributes.position, U = G.attributes.uv, gr = nom.length * 1.7 + w * 9, R = 0.2 * w, k0 = Math.SQRT1_2;
      for (let i = 0; i < P.count; i++) {
        let a = P.getX(i), b = P.getY(i), c = 0.004 + 0.0035 * Math.sin(a * 9 + gr) * Math.sin(b * 6.5 + gr * 2) + 0.0025 * Math.sin(a * 21 + b * 13 + gr); U.setY(i, 1 - U.getY(i));
        if (o.cadre) c = 0.003 + 0.0012 * Math.sin(a * 7 + b * 5 + gr);
        else { const bo = Math.min(w / 2 - Math.abs(a), h / 2 - Math.abs(b)); c += 0.006 * Math.exp(-bo / 0.03) * (0.5 + 0.5 * Math.sin(a * 17 + b * 15 + gr)); // les bords rebiquent
          const [sx, sy] = o.coin, u = (sx * a - w / 2 + (sy * b - h / 2)) * k0 + R; if (u > 0) { const ro = 0.05 * w + 0.02, an = Math.min(u / ro, 2.3), s1 = Math.sin(an) * ro + (u > an * ro ? (u - an * ro) * Math.cos(an) : 0), hz = (1 - Math.cos(an)) * ro + (u > an * ro ? (u - an * ro) * Math.sin(an) : 0); a -= sx * (u - s1) * k0; b -= sy * (u - s1) * k0; c += hz; } }
        P.setXYZ(i, a, b, Math.max(0.0015, c));
      }
      G.computeVertexNormals(); const f = maille(G, papier(nom), 0, 0, 0, q); f.castShadow = false; const om = maille(new THREE.PlaneGeometry(w * 1.07, h * 1.05), ombreP, 0.004, -0.008, 0.001, q); om.castShadow = om.receiveShadow = false; om.renderOrder = 1;
      if (o.cadre) { const e = 0.052, m = T('bois', 1, 1, { color: 0x7d5a3a }); for (const c of [-1, 1]) { boite(w + e * 2, e, 0.034, m, 0, c * (h / 2 + e / 2 - 0.012), 0.017, q); boite(e, h - 0.02, 0.03, m, c * (w / 2 + e / 2 - 0.012), 0, 0.015, q); } const v = maille(new THREE.PlaneGeometry(w, h), verre, 0, 0, 0.014, q); v.castShadow = v.receiveShadow = false; const l = []; for (const a of [-1, 1]) for (const b of [-1, 1]) l.push([a * (w / 2 + e / 2 - 0.012), b * (h / 2 + e / 2 - 0.012), 0.034, 0, 0, 1, 0.009, a + b * 2]); semer(q, ['vis'], laiton, l); }
      else { const l = []; for (const a of [-1, 1]) for (const b of [-1, 1]) if (a !== o.coin[0] || b !== o.coin[1]) l.push([a * (w / 2 - 0.029 * w), b * (h / 2 - 0.0205 * h), 0.006, 0, 0, 1, 0.0075]); semer(q, ['rivet', 0], fonte, l); }
      return q;
    };
    const plaque = (l1, l2, w, h, o) => Tex.plaque(l1, l2, w, h, Object.assign({ leger: PC.reglage.leger }, o)), LAITON = { laiton: true };

    function salle(nom, o) {
      const g = new THREE.Group();
      g.visible = false; scene.add(g);
      const s = Object.assign({ g, fov: 74, brume: 0.075, teinte: 0x04110f, hemi: [0x34605a, 0x0a1210, 0.5], maj() {} }, o);
      salles[nom] = s;
      return s;
    }
    // Des couvre-joints rivetés sur un pan de tôle, qui s'arrêtent aux portes. u : x du centre des ouvertures
    const bardage = (l, h, trous, nom) => {
      const t = PC.tas(), M = new THREE.Matrix4(), libre = (x) => trous.every(([c, L]) => Math.abs(x - c) > L / 2 + 0.36), q = new THREE.Group(), n = Math.max(1, Math.round(l / 1.65)), de = h > 2.9 ? 1.28 : 1.12;
      for (let i = 0; i <= n; i++) { const x = -l / 2 + 0.06 + (i / n) * (l - 0.12); if (libre(x)) t.mettre(PC.couvrejoint(h - 0.16, 0.085, { pas: 0.16 }), M.makeRotationZ(PI / 2).setPosition(x, 0.03, 0)); }
      const cou = (y, e, o) => { let a = -l / 2; for (const [c, L] of trous.slice().sort((p, r) => p[0] - r[0]).concat([[l / 2 + 0.33, 0.6]])) { const b = c - L / 2 - 0.33; if (b - a > 0.3) t.mettre(PC.couvrejoint(b - a - 0.02, e, o), lieu((a + b) / 2, y - h / 2, 0)); a = c + L / 2 + 0.33; } };
      cou(de, 0.075, { rangs: 1, pas: 0.16 }); cou(0.075, 0.15, { rangs: 1, pas: 0.24, e: 0.014 }); cou(h - 0.05, 0.1, { rangs: 1, pas: 0.2, e: 0.02 });
      const m = piece(t, T(nom, 1, 1), 0, 0, 0, q); m.castShadow = false; return q;
    };
    // coque : sol, murs, plafond
    function coque(g, w, h, d, sol, mur, plaf, nom) {
      const portes = nom ? Carte.SALLES[nom].portes : [], mu = (l, x, z, ry, n, u) => { const q = pan(l, h, mur, portes.filter((p) => p.n[0] === n[0] && p.n[1] === n[1]).map((p) => [u(p), PW, PH])); q.position.set(x, h / 2, z); q.rotation.y = ry; g.add(q); if (mur.userData.nom === 'tole') { const b = bardage(l, h, portes.filter((p) => p.n[0] === n[0] && p.n[1] === n[1]).map((p) => [u(p), PW]), 'tole'); b.position.copy(q.position); b.rotation.y = ry; g.add(b); } else { let a = -l / 2; for (const c of portes.filter((p) => p.n[0] === n[0] && p.n[1] === n[1]).map(u).sort((p, r) => p - r).concat([l / 2 + PW / 2 + 0.14])) { const e = c - PW / 2 - 0.14; if (e - a > 0.1) { const p = boite(e - a, 0.17, 0.035, T('beton', 1, 1), (a + e) / 2, -h / 2 + 0.085, 0.0175, q); p.castShadow = false; } a = c + PW / 2 + 0.14; } } };
      plan(w, d, sol, 0, 0, 0, -PI / 2, 0, g);
      plan(w, d, plaf, 0, h, 0, PI / 2, 0, g);
      mu(w, 0, -d / 2, 0, [0, 1], (p) => p.x); mu(w, 0, d / 2, PI, [0, -1], (p) => -p.x); mu(d, -w / 2, 0, PI / 2, [1, 0], (p) => -p.z); mu(d, w / 2, 0, -PI / 2, [-1, 0], (p) => p.z);
    }
    // des longueurs droites, de vrais coudes, des manchons et des brides boulonnées
    const tuyau = (g, pts, r, m, o) => { m = m || T('rouille', 1, 4, { metalness: 0.4 }); return piece(PC.conduite(pts, r, o), m, 0, 0, 0, g); };
    // un abat-jour de tôle émaillée, sa douille et sa grille
    const email = metal({ color: 0x2c5149, metalness: 0.1, roughness: 0.32 }, { seuil: 0.62, photo: true, vif: 0x20211f, r: 0.12 }), blanc = metal({ color: 0xcfcab4, metalness: 0, roughness: 0.4 }, { seuil: 0.62, photo: true, vif: 0x3a3632, r: 0.1 });
    const lampe = (g, x, y, z, teinte, l) => {
      segment(V(x, y + (l || 0.6), z), V(x, y + 0.13, z), 0.007, 0.007, noir, g, 8);
      const q = new THREE.Group(), A = { y: true, c: 0.003 }; q.position.set(x, y, z); g.add(q);
      tourne([[0.243, -0.088], [0.251, -0.084], [0.251, -0.076], [0.236, -0.068], [0.17, -0.022], [0.1, 0.018], [0.062, 0.034], [0.05, 0.05]], 44, email, 0, 0, 0, q, A); tourne([[0.045, 0.036], [0.1, 0.01], [0.168, -0.03], [0.234, -0.076], [0.243, -0.088]], 44, blanc, 0, 0, 0, q, A);
      tourne([[0.05, 0.045], [0.05, 0.075], [0.036, 0.085], [0.036, 0.118], [0.018, 0.134], [0, 0.136]], 24, laiton, 0, 0, 0, q, A);
      const m = lueur(teinte, 4), b = maille(new THREE.SphereGeometry(0.043, 18, 14), m, 0, -0.045, 0, q); b.scale.y = 1.25; cyl(0.021, 0.024, 0.05, laiton, 0, 0.012, 0, q, 16);
      for (let i = 0; i < 4; i++) { const a = (i / 4) * PI, c = Math.cos(a), d = Math.sin(a); tube([[c * 0.2, -0.05, d * 0.2], [c * 0.13, -0.115, d * 0.13], [0, -0.138, 0], [-c * 0.13, -0.115, -d * 0.13], [-c * 0.2, -0.05, -d * 0.2]], 0.0028, fonte, q, 20, 5); } maille(new THREE.TorusGeometry(0.13, 0.0028, 5, 32), fonte, 0, -0.115, 0, q).rotation.x = PI / 2;
      q.traverse((o) => { o.castShadow = false; });
      return m;
    };
    // Un massif de laminaires : chaque pied a sa tige souple, ses flotteurs et ses lames
    // alternées qui cherchent la surface. Tout le massif est un seul objet, ondulé par le shader.
    const kelp = (g, n, x0, x1, z0, z1, h, y) => {
      const r = hasard(Math.round((x0 + 20) * 31 + n)), P0 = [], U0 = [], O0 = [], X0 = [], so = (x, yy, z, u, v, ph, ha, s) => { P0.push(x, yy, z); U0.push(u, v); O0.push(ph, ha, s); return P0.length / 3 - 1; };
      for (let i = 0; i < n; i++) {
        const H = h * (0.5 + r() * 0.55), px = x0 + r() * (x1 - x0), pz = z0 + r() * (z1 - z0), ph = r() * 6.283, a1 = r() * 6.283, pe = 0.1 + r() * 0.28, axe = (t) => [px + Math.cos(a1) * pe * t * t + Math.sin(t * 3.1 + ph) * 0.07 * t, H * t, pz + Math.sin(a1) * pe * t * t + Math.cos(t * 2.7 + ph) * 0.07 * t], nt = 14;
        let av = null; for (let j = 0; j <= nt; j++) { const t = j / nt, [cx, cy, cz] = axe(t), e = 0.015 * (1 - 0.6 * t), l = []; for (let k = 0; k <= 5; k++) { const a = (k / 5) * 6.283; l.push(so(cx + Math.cos(a) * e, cy, cz + Math.sin(a) * e, 0.44 + 0.12 * (k / 5), 0.1 + (t * 3) % 0.5, ph, cy, 0)); } if (av) for (let k = 0; k < 5; k++) X0.push(av[k], l[k], av[k + 1], av[k + 1], l[k], l[k + 1]); av = l; }
        const nl = Math.round(H / (PC.reglage.leger ? 0.2 : 0.125)); for (let j = 1; j <= nl + 5; j++) {
          const t = Math.min(1, 0.12 + (j / nl) * 0.88), [cx, cy, cz] = axe(t), a = j * 2.4 + ph + r() * 0.5, L = (0.42 + r() * 0.42) * (1.08 - 0.4 * t), W = 0.03 + r() * 0.028, dx = Math.cos(a), dz = Math.sin(a), mo = 0.25 + r() * 0.6 + (j > nl ? 0.8 : 0), pl = r() * 6;
          const G = []; for (let k = 0; k <= 6; k++) { const u = k / 6, ou = L * u * (1 - 0.18 * mo * u), hh = L * (mo * u * u * 0.75 + 0.1 * Math.sin(u * 5 + pl)), l = []; for (const c of [-1, 0, 1]) { const f = c ? Math.sin(u * 15 + pl + c) * W * 0.4 : 0, w = c * W; l.push(so(cx + dx * ou - dz * w, cy + hh + f + (c ? W * 0.25 : 0), cz + dz * ou + dx * w, 0.5 + c * 0.5, 0.02 + u * 0.97, ph, cy, u)); } G.push(l); }
          for (let k = 0; k < 6; k++) for (let c = 0; c < 2; c++) X0.push(G[k][c], G[k][c + 1], G[k + 1][c + 1], G[k][c], G[k + 1][c + 1], G[k + 1][c]);
        }
      }
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P0, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(U0, 2)); q.setAttribute('onde', new THREE.Float32BufferAttribute(O0, 3)); q.setIndex(X0); q.computeVertexNormals(); maille(q, algue, 0, y || 0, 0, g); return () => {};
    };
    // un socle mouluré : base, talon, fût, corniche. r1 en bas, r2 en haut
    const socle = (m, r1, r2, h, x, z, g) => tourne([[0, 0], [r1, 0], [r1, h * 0.1 + 0.02], [r1 - 0.012, h * 0.1 + 0.032], [r1 - 0.03, h * 0.1 + 0.05], [r2 - 0.02, h * 0.1 + 0.075], [r2 - 0.03, h - 0.06], [r2 - 0.01, h - 0.045], [r2 + 0.008, h - 0.032], [r2 + 0.008, h - 0.008], [r2 - 0.006, h], [0, h]], 56, m, x, 0, z, g, { y: true, c: 0.005 });
    // un cercle de boulons debout, autour de l'axe vertical
    const cercleHaut = (g, r, y, n, e) => { const l = [], h = hasard(n + Math.round(r * 90)); for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832; l.push([Math.cos(a) * r, y, Math.sin(a) * r, 0, 1, 0, e, h() * 6]); } return semer(g, ['boulon', 1], laiton, l); };
    // === 1. Galerie des scaphandres ==========================================
    {
      const s = salle('galerie', { nappe: 0.6, cam: [[0.9, 2.6, 3.35], [0.75, 0.95, -1.7]], droit: [[-0.25, 2.7, 3.4], [-0.2, 0.95, -1.7]], fov: 80, hemi: [0x3a6a62, 0x0b1412, 0.55],
        cle: { p: [-0.6, 3.0, 1.2], v: [-0.6, 0.5, -2.2], c: 0xffd9a0, i: 34, a: 0.95 },
        second: { p: [1.7, 3.0, 1.5], v: [2.75, 1.25, -1.35], c: 0xbfeadb, i: 46, a: 0.36 }, points: [[-3.2, 2.1, -1.2, 0x52c8b0, 1.6], [2.75, 2.5, -1.0, 0x9ff0d0, 2.5]] });
      const g = s.g;
      coque(g, 9, 3.3, 7, T('damier', 4, 3), T('tole', 3, 1.2), T('beton', 3, 3), 'galerie'); meubler(g, 'galerie');
      boite(9, 0.16, 0.06, T('bois', 4, 0.2), 0, 1.0, -3.46, g);
      // trois socles côte à côte ; la vitrine se lève quand son occupant sort
      s.vitrines = {};
      [['odile', 'Odile', 'soudeuse · 1938 – 1987'], ['firmin', 'Firmin', 'renfloueur · 1926 – 1987'], ['anselme', 'Anselme', 'scaphandrier · 1931 – 1987']].forEach(([cle, nom, sous], i) => {
        const x = -3.35 + i * 1.45;
        socle(T('ecaille', 2, 0.5), 0.7, 0.62, 0.24, x, -2.2, g); tourne([[0, -0.012], [0.632, -0.012], [0.64, 0], [0.632, 0.014], [0, 0.014]], 56, laiton, x, 0.25, -2.2, g, { y: true, c: 0.003 });
        // chacun sa cage : un cylindre de verre cerclé de laiton, qui se lève quand l'occupant sort
        const v = new THREE.Group(); v.position.set(x, 1.42, -2.2); g.add(v); s.vitrines[cle] = v;
        maille(new THREE.CylinderGeometry(0.6, 0.6, 2.35, 40, 1, true), vitrage, 0, 0, 0, v).castShadow = false;
        for (const c of [-1, 1]) { const b = tourne([[0.586, -0.055], [0.652, -0.055], [0.652, -0.03], [0.636, -0.018], [0.636, 0.004], [0.624, 0.022], [0.614, 0.046], [0.586, 0.05]], 64, laiton, 0, c * 1.13, 0, v, { y: true, c: 0.003 }); b.castShadow = false; if (c > 0) b.rotation.x = PI; } { const l = []; for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283 + 0.52; for (const c of [-1, 1]) l.push([Math.cos(a) * 0.64, c * 1.133, Math.sin(a) * 0.64, Math.cos(a), 0, Math.sin(a), 0.0105, k]); } semer(v, ['vis'], laiton, l); }
        for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283 + 0.52, m = cyl(0.011, 0.011, 2.3, laiton, Math.cos(a) * 0.605, 0, Math.sin(a) * 0.605, v, 8); m.castShadow = false; }
        const pl = visser(maille(new THREE.PlaneGeometry(0.62, 0.24), plaque(nom, sous, 0.62, 0.24, LAITON), x, 0.14, -1.49, g)); pl.rotation.x = -0.12;
        tourne([[0, -0.05], [0.655, -0.05], [0.672, -0.034], [0.672, -0.012], [0.655, 0.004], [0.64, 0.03], [0.52, 0.066], [0.26, 0.1], [0.085, 0.112], [0.07, 0.15], [0.03, 0.17], [0.03, 0.19], [0.05, 0.215], [0.03, 0.245], [0, 0.252]], 64, laiton, x, 2.64, -2.2, g, { y: true, c: 0.004 });
      });
      // le quatrième tube, à l'écart, encore plein : l'eau y baisse cran par cran
      {
        const x = 2.75, z = -1.35, q = new THREE.Group(); q.position.set(x, 0, z); g.add(q); s.tube = q;
        socle(T('ecaille', 2, 0.5), 0.86, 0.75, 0.3, 0, 0, q); tourne([[0.6, 0], [0.8, 0], [0.8, 0.03], [0.77, 0.04], [0.765, 0.07], [0.72, 0.085], [0.6, 0.085]], 64, laiton, 0, 0.285, 0, q, { y: true, c: 0.004 }); cercleHaut(q, 0.783, 0.315, 16, 0.024); tourne([[0, -0.11], [0.74, -0.11], [0.74, -0.06], [0.83, -0.055], [0.83, -0.01], [0.78, 0], [0.76, 0.08], [0.6, 0.13], [0.2, 0.17], [0, 0.175]], 64, T('rouille', 2, 0.4, { metalness: 0.4 }), 0, 2.72, 0, q, { y: true, c: 0.008 }); cercleHaut(q, 0.805, 2.71, 16, 0.03);
        for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.283 + 0.6; tourne([[0.05, -1.2], [0.05, -1.17], [0.026, -1.14], [0.024, 1.1], [0.05, 1.14], [0.05, 1.17]], 16, fonte, Math.cos(a) * 0.73, 1.52, Math.sin(a) * 0.73, q, { y: true, c: 0.004 }); }
        s.glace = maille(new THREE.CylinderGeometry(0.68, 0.68, 2.32, 40, 1, true), new THREE.MeshStandardMaterial({ color: 0x0a1412, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.14, depthWrite: false }), 0, 1.48, 0, q); s.glace.castShadow = false;
        const go = new THREE.CylinderGeometry(0.655, 0.655, 1, 40, 1, true); go.translate(0, 0.5, 0);
        s.saumure = maille(go, new THREE.MeshBasicMaterial({ color: 0x0e4a3e, transparent: true, opacity: 0.4, depthWrite: false }), 0, 0.33, 0, q); s.saumure.castShadow = s.saumure.receiveShadow = false;
        s.surface = maille(new THREE.CircleGeometry(0.655, 40), new THREE.MeshBasicMaterial({ color: 0x3f9c86, transparent: true, opacity: 0.7, side: THREE.DoubleSide }), 0, 1, 0, q); s.surface.rotation.x = -PI / 2; s.surface.castShadow = false;
        s.flaque = maille(new THREE.CircleGeometry(1.5, 40), new THREE.MeshStandardMaterial({ color: 0x06211d, roughness: 0.03, metalness: 0.3, transparent: true, opacity: 0, depthWrite: false }), -0.35, 0.012, 0.3, q); s.flaque.rotation.x = -PI / 2; s.flaque.castShadow = false;
        const pl = visser(maille(new THREE.PlaneGeometry(0.72, 0.28), plaque('La Vive', 'ne pas taper · ne pas courir', 0.72, 0.28, LAITON), -0.42, 0.17, 0.75, q)); pl.rotation.set(-0.12, -0.5, 0);
        const ch = Modeles.creer('applique').objet; ch.position.set(x, 2.2, -3.42); g.add(ch);
        s.voyant = lueur(0xff4326, 2); maille(new THREE.SphereGeometry(0.045, 14, 10), s.voyant, 0, 2.88, 0.3, q).castShadow = false;
        // k : eau restante ; ouvert : hauteur du cylindre, de 0 à 1
        s.niveauVive = (k, ouvert) => { s.glace.position.y = 1.48 + 2.3 * ouvert; s.glace.visible = ouvert < 0.97; s.saumure.visible = s.surface.visible = ouvert < 0.25 && k > 0.02; s.flaque.material.opacity = 0.7 * ouvert; s.saumure.scale.y = Math.max(0.01, 2.25 * k); s.surface.position.y = 0.33 + 2.25 * k; s.voyant.emissiveIntensity = ouvert > 0.1 ? 0.1 : 1 + 6 * (1 - k); };
        s.niveauVive(1, 0);
      }
      ['scaphandre', 'gelee', 'etoiles'].forEach((n, i) => afficher(g, n, 0.95, 1.35, -4.485, 1.75, 1.2 - i * 1.35, PI / 2, { penche: (i - 1) * 0.015, coin: [[-1, 1], [1, -1], [1, 1]][i] }));
      tuyau(g, [[-4.3, 3.05, -3.2], [4.3, 3.05, -3.2], [4.3, 3.05, 3]], 0.07);
      s.lum = lampe(g, -0.6, 2.85, 1.2, 0xffd9a0, 0.45);
      s.nappes = [eau(9, 7, 0.045, 0.3, g, 0, 0.009, 0.7)];
      // les bronzes sur leur socle, les portraits de l'équipe, la vanne du tube
      boite(1.2, 0.76, 0.78, T('bois', 1, 1), 2.35, 0.38, 3.12, g); boite(1.28, 0.05, 0.86, laiton, 2.35, 0.77, 3.12, g); socle(T('ecaille', 1.4, 0.7), 0.4, 0.33, 0.8, 1.0, -3.05, g); cyl(0.37, 0.37, 0.03, laiton, 1.0, 0.815, -3.05, g, 40);
      const portrait = (t, an, f) => Tex.dessin(256, 320, (c, w, h) => { const q = c.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#b7a988'); q.addColorStop(1, '#5d5442'); c.fillStyle = q; c.fillRect(0, 0, w, h); c.fillStyle = '#2b261d'; f(c, w, h); c.fillStyle = '#e9dfc4'; c.fillRect(0, h - 50, w, 50); c.fillStyle = '#2b261d'; c.textAlign = 'center'; c.font = '600 24px Barlow, sans-serif'; c.fillText(t, w / 2, h - 26, w - 16); c.font = '18px Barlow, sans-serif'; c.fillText(an, w / 2, h - 8, w - 16); for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(40,30,16,${Math.random() * 0.2})`; c.beginPath(); c.ellipse(Math.random() * w, Math.random() * h, 2 + Math.random() * 14, 2 + Math.random() * 20, 0, 0, 7); c.fill(); } });
      const corps = (c, x, y, e) => { c.beginPath(); c.arc(x, y, 20 * e, 0, 7); c.fill(); c.beginPath(); c.moveTo(x - 46 * e, y + 150 * e); c.quadraticCurveTo(x - 44 * e, y + 30 * e, x, y + 26 * e); c.quadraticCurveTo(x + 44 * e, y + 30 * e, x + 46 * e, y + 150 * e); c.fill(); };
      [['L’équipe de plongée', 'été 1986', (c) => { corps(c, 70, 116, 0.9); corps(c, 128, 100, 1); corps(c, 190, 120, 0.9); }], ['Mise à l’eau du tunnel', '1961', (c, w) => { for (let i = 0; i < 6; i++) { c.lineWidth = 5; c.strokeStyle = '#2b261d'; c.beginPath(); c.arc(w / 2, 220, 100 - i * 15, PI, 0); c.stroke(); } corps(c, 60, 170, 0.5); }], ['La dernière plongée', '11 novembre 1987', (c) => { corps(c, 82, 120, 0.85); corps(c, 170, 118, 0.85); c.fillStyle = 'rgba(233,223,196,.8)'; c.fillRect(110, 60, 36, 190); }]].forEach(([t, an, f], i) => { const x = -3.1 + i * 1.1; boite(0.62, 0.76, 0.03, T('bois', 0.5, 0.5), x, 1.8, 3.475, g); plan(0.54, 0.68, portrait(t, an, f), x, 1.8, 3.455, 0, PI, g); });
      const [vx, vy, vz] = Carte.SALLES.galerie.oeuvre.p; poser(g, 'vanne', vx, vy, vz - 0.02, 0, 1.1, { color: 0xffe2d0 }); s.manivelle = poser(g, 'roue', vx, vy + 0.33, vz, 0, 0.72); tuyau(g, [[vx, 0, vz], [vx, vy - 0.2, vz]], 0.045, T('cuivre', 1, 2, { metalness: 0.7 })); tuyau(g, [[vx - 0.18, vy + 0.1, vz], [3.35, vy + 0.1, vz], [3.35, 2.9, vz], [2.75, 2.9, -2.6], [2.75, 2.88, -1.6]], 0.045, T('cuivre', 1, 6, { metalness: 0.7 })); plan(0.62, 0.2, plaque('Remplir le tube', '', 0.62, 0.2), vx, vy + 0.72, -3.47, 0, 0, g);
      fuite(g, -2.6, 3.2, 0.9, 0.05); fuite(g, 3.4, 3.2, -0.3, 0.05);
    }

    // === 2. Hall des visiteurs ===============================================
    {
      const s = salle('hall', { nappe: 0.8, cam: [[-4.4, 3.5, 4.2], [0.7, 1.2, -1.2]], hemi: [0x35615c, 0x0b1210, 0.5],
        cle: { p: [1.4, 4.2, 1.8], v: [-0.3, 0.2, -0.8], c: 0xcfeee0, i: 46, a: 0.9 },
        second: { p: [4.7, 4.25, -4.3], v: [-1.6, 0, 1.2], c: 0x90d0ea, i: 95, a: 0.6 }, points: [[4.2, 1.3, -2.6, 0xff9a50, 5], [-3.8, 2.4, -3, 0x3fb8a8, 4]] });
      const g = s.g;
      coque(g, 11, 4.4, 10, T('damier', 5, 4.5), T('carreaux', 3, 1.2), T('beton', 3, 3), 'hall'); meubler(g, 'hall');
      // squelette de baleine suspendu
      const os = T('porcelaine', 1, 1), w = new THREE.Group(), ep = [];
      for (let i = 0; i <= 26; i++) { const t = i / 26; ep.push(V(-3 + t * 6, Math.sin(t * PI) * 0.22 - t * t * 0.42, 0)); }
      // une vertèbre : le corps en diabolo, l'épine, les deux ailes, l'arc
      const VERT = (() => { const t = PC.tas(), M = new THREE.Matrix4(), R = new THREE.Matrix4(); t.mettre(PC.tour([[0, -0.05], [0.066, -0.052], [0.078, -0.042], [0.056, 0], [0.078, 0.042], [0.066, 0.052], [0, 0.05]], 18, { c: 0.004 }), M.makeRotationY(PI / 2)); t.mettre(PC.membre([[0, 0.04, 0], [0.012, 0.14, 0], [0.05, 0.27, 0]], (u) => 0.036 - 0.016 * u + 0.012 * Math.pow(u, 6), 7, 8, 0.34), lieu(0, 0, 0)); for (const c of [-1, 1]) { t.mettre(PC.membre([[0, 0.01, c * 0.04], [0.012, 0.02, c * 0.11], [0.04, -0.01, c * 0.2]], (u) => 0.03 - 0.012 * u, 6, 7, 0.4), lieu(0, 0, 0)); t.mettre(PC.membre([[-0.03, 0.06, c * 0.02], [-0.06, 0.09, c * 0.03], [-0.085, 0.085, c * 0.02]], (u) => 0.013, 4, 6), lieu(0, 0, 0)); } return t.geo(0, 1.5); })(), COTES = PC.tas();
      ep.forEach((p, i) => {
        const e = 1.12 * (i < 5 ? 0.72 + i * 0.056 : 1 - Math.pow((i - 5) / 21, 1.5) * 0.72), vb = maille(VERT, os, p.x, p.y, 0, w); vb.scale.setScalar(e); vb.rotation.z = 0.1;
        if (i > 4 && i < 18) for (const c of [-1, 1]) { const q = Math.sin(((i - 4) / 14) * PI); COTES.mettre(PC.membre([[p.x, p.y, c * 0.03], [p.x + 0.03, p.y + 0.03, c * 0.24 * q], [p.x + 0.07, p.y - 0.14, c * 0.52 * q], [p.x + 0.12, p.y - 0.62 * q, c * 0.62 * q], [p.x + 0.16, p.y - 1.08 * q, c * 0.24 * q]], (u) => 0.026 * (0.75 + 0.5 * Math.sin(PI * Math.min(1, u * 1.15))) * (1 - 0.35 * u), 18, 8, 0.52), lieu(0, 0, 0)); }
      });
      piece(COTES, os, 0, 0, 0, w);
      for (const c of [-1, 1]) { piece(PC.membre([[-3, 0, c * 0.12], [-3.6, -0.02, c * 0.44], [-4.4, -0.24, c * 0.26], [-4.85, -0.36, 0]], (u) => 0.075 - 0.04 * u, 26, 10, 0.7), os, 0, 0, 0, w); piece(PC.membre([[-3, -0.14, c * 0.2], [-3.7, -0.42, c * 0.58], [-4.6, -0.55, c * 0.3], [-4.95, -0.52, 0]], (u) => 0.062 - 0.026 * u, 26, 10, 0.55), os, 0, 0, 0, w); }
      const cr = maille(deforme(new THREE.SphereGeometry(0.4, 24, 18), (v) => { v.x *= 1.35; v.y *= 0.72; }), os, -3.05, 0.02, 0, w); cr.castShadow = true;
      w.position.set(1.0, 3.1, -1.4); w.rotation.y = 0.35; w.scale.setScalar(0.92); g.add(w);
      for (const x of [-1.6, 1.8]) segment(V(x + 1, 4.4, -1.4 - x * 0.3), V(x + 1, 3.1, -1.4 - x * 0.3), 0.006, 0.006, noir, g, 5);
      s.maj = (t) => { w.rotation.z = Math.sin(t * 0.4) * 0.012; w.rotation.x = Math.sin(t * 0.3) * 0.02; };
      // guichet et tourniquet
      boite(2.6, 1.06, 0.7, T('bois', 2, 1), 3.4, 0.53, -3.6, g); boite(2.8, 0.06, 0.86, laiton, 3.4, 1.09, -3.6, g);
      plan(2.4, 0.62, plaque('Billets', 'fermé à marée haute', 2.4, 0.62), 3.4, 2.6, -4.96, 0, 0, g);
      for (const x of [2.2, 4.6]) cyl(0.03, 0.03, 1.4, laiton, x, 1.8, -3.6, g);
      cyl(0.09, 0.12, 1.1, fonte, -0.4, 0.55, -2.9, g);
      for (let i = 0; i < 3; i++) { const a = (i / 3) * 6.28 + 0.4; segment(V(-0.4, 0.95, -2.9), V(-0.4 + Math.cos(a) * 0.62, 0.86, -2.9 + Math.sin(a) * 0.62), 0.024, 0.024, laiton, g); }
      for (const x of [-4.9, 4.9]) for (const z of [-2]) { const X = x * 0.88; tourne([[0.265, 0.2], [0.245, 0.5], [0.235, 3.85], [0.25, 4.0]], 48, T('tole', 1, 2), X, 0, z, g, { y: true }); tourne([[0, 0], [0.4, 0], [0.4, 0.1], [0.385, 0.13], [0.34, 0.15], [0.33, 0.2], [0.29, 0.23], [0.28, 0.3], [0.262, 0.32], [0.25, 0.36]], 48, fonte, X, 0, z, g, { y: true, c: 0.008 }); tourne([[0.236, 3.86], [0.275, 3.88], [0.275, 3.93], [0.255, 3.95], [0.255, 4.05], [0.34, 4.2], [0.4, 4.24], [0.4, 4.4]], 48, fonte, X, 0, z, g, { y: true, c: 0.008 }); const l = []; for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.2832; l.push([X + Math.cos(a) * 0.365, 0.13, z + Math.sin(a) * 0.365, 0, 1, 0, 0.034, i]); } semer(g, ['boulon', 1], laiton, l); for (const y of [1.45, 2.75]) tourne([[0.24, -0.05], [0.252, -0.045], [0.252, 0.045], [0.24, 0.05]], 40, fonte, X, y, z, g, { y: true, c: 0.004 }); }
      ['kermor', 'octave', 'manege'].forEach((n, i) => afficher(g, n, 1.1, 1.56, -3.6 + i * 1.5, 1.9, -4.985, 0, { cadre: true }));
// la maquette du navire sous verre, le crâne, le plan de la visite, la billetterie et ses cordons
      boite(2.1, 0.86, 0.7, T('bois', 2, 1), -2.7, 0.43, -0.95, g); boite(2.16, 0.05, 0.76, laiton, -2.7, 0.87, -0.95, g); { const v = boite(2.0, 1.4, 0.62, verre, -2.7, 1.58, -0.95, g); v.castShadow = false; for (const c of [-1, 1]) for (const d of [-1, 1]) boite(0.025, 1.4, 0.025, laiton, -2.7 + c, 1.58, -0.95 + d * 0.31, g); }
      socle(T('ecaille', 1.4, 0.7), 0.4, 0.32, 0.95, -5.0, -3.35, g); cyl(0.39, 0.39, 0.03, laiton, -5.0, 0.965, -3.35, g, 40);
      plan(0.9, 0.26, plaque('L’Aberwen', 'goélette · perdue en 1893', 0.9, 0.26, LAITON), -2.7, 0.5, -0.59, 0, 0, g);
      { const m = Tex.dessin(640, 400, (c, w, h) => { c.fillStyle = '#12494a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#efe6cc'; c.lineWidth = 4; c.strokeRect(10, 10, w - 20, h - 20); c.fillStyle = '#efe6cc'; c.textAlign = 'center'; c.font = '34px Limelight, serif'; c.fillText('Le parcours', w / 2, 52); c.font = '600 20px Barlow, sans-serif'; const sa = [['Galerie', 60, 90, 130, 70], ['Hall', 60, 190, 130, 76], ['Atelier', 60, 296, 130, 70], ['Grotte', 450, 90, 130, 70], ['Tunnel', 450, 190, 130, 76], ['Cabine', 255, 296, 130, 70], ['Jetée', 255, 90, 130, 56]]; c.beginPath(); for (const [a, b, x, y] of [[125, 160, 125, 190], [125, 266, 125, 296], [190, 330, 255, 330], [385, 330, 515, 330], [515, 330, 515, 266], [515, 160, 515, 190], [190, 228, 450, 228], [190, 200, 320, 146]]) { c.moveTo(a, b); c.lineTo(x, y); } c.stroke(); for (const [t, x, y, a, b] of sa) { c.fillStyle = '#0c3233'; c.fillRect(x, y, a, b); c.strokeRect(x, y, a, b); c.fillStyle = '#efe6cc'; c.fillText(t, x + a / 2, y + b / 2 + 7); } }); boite(1.7, 1.1, 0.04, laiton, 3.4, 1.75, 4.97, g); const q = plan(1.6, 1.0, m, 3.4, 1.75, 4.94, 0, PI, g); q.castShadow = false; }
      for (const [x, z] of [[-1.35, -4.2], [-1.35, -2.9], [0.55, -2.9]]) { tourne([[0, 0], [0.165, 0], [0.165, 0.012], [0.15, 0.028], [0.09, 0.048], [0.045, 0.066], [0.03, 0.1], [0.022, 0.14], [0.021, 0.85], [0.036, 0.862], [0.036, 0.884], [0.022, 0.896], [0.022, 0.918], [0.04, 0.938], [0.046, 0.962], [0.038, 0.988], [0.016, 1.004], [0, 1.006]], 32, laiton, x, 0, z, g, { y: true, c: 0.003 }); } { const co = new THREE.MeshStandardMaterial({ color: 0x5c1420, roughness: 0.9 }); tube([[-1.35, 0.9, -4.2], [-1.35, 0.62, -3.55], [-1.35, 0.9, -2.9]], 0.018, co, g, 18); tube([[-1.35, 0.9, -2.9], [-0.9, 0.66, -2.9], [-0.52, 0.88, -2.9]], 0.018, co, g, 14); }
      { const rr = hasard(77), pa = new THREE.MeshStandardMaterial({ color: 0xcfc6a8, roughness: 0.9, side: THREE.DoubleSide }), im = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.12, 0.05), pa, 60); for (let i = 0; i < 60; i++) { EU.set(-PI / 2 + (rr() - 0.5) * 0.3, rr() * 6, 0); im.setMatrixAt(i, M4.compose(P1.set(2.6 + (rr() - 0.5) * 5, 0.075, -2.2 + (rr() - 0.5) * 3.4), QT.setFromEuler(EU), UN)); } im.receiveShadow = true; g.add(im); }
      fuite(g, -0.6, 4.3, 2.3, 0.07); fuite(g, 4.6, 4.3, -1.0, 0.07);
      // le groupe électrogène, dans son coin : socle, bac à huile, échappement, tableau, manivelle
      {
        const [X, Z] = [4.7, 4.52], q = new THREE.Group(); q.position.set(X, 0, Z); g.add(q);
        boite(1.46, 0.13, 0.78, T('beton', 0.8, 0.5), 0, 0.065, 0, q); boite(1.5, 0.04, 0.82, fonte, 0, 0.02, 0, q); boite(1.38, 0.025, 0.7, T('rouille', 1, 0.6, { metalness: 0.4 }), 0, 0.142, 0, q);
        const m = Modeles.creer('generateur').objet; m.rotation.y = -PI / 2; m.position.y = 0.155; q.add(m); s.groupe = m;
        // l'échappement monte dans l'angle et sort par le plafond
        tuyau(g, [[X + 0.6, 0.62, Z + 0.1], [X + 0.6, 0.62, Z + 0.3], [X + 0.6, 1.3, Z + 0.32], [X + 0.6, 4.4, Z + 0.32]], 0.05, T('rouille', 0.5, 5, { metalness: 0.45 })); for (const y of [1.0, 2.1, 3.3]) { const t = maille(new THREE.TorusGeometry(0.062, 0.016, 8, 22), fonte, X + 0.6, y, Z + 0.32, g); t.rotation.x = PI / 2; boite(0.03, 0.03, 0.16, fonte, X + 0.6, y, Z + 0.42, g); }
        // la manivelle de lancement, sur le flanc du moteur
        const ma = new THREE.Group(); ma.position.set(X - 0.44, 0.5, Z - 0.34); g.add(ma); const ax = cyl(0.022, 0.022, 0.16, laiton, 0, 0, 0.05, ma, 14); ax.rotation.x = PI / 2; const br = cyl(0.015, 0.018, 0.24, fonte, 0, 0.11, -0.03, ma, 10); br.position.y = 0.11; const po = cyl(0.021, 0.021, 0.13, T('bois', 0.2, 0.3), 0, 0.225, -0.095, ma, 14); po.rotation.x = PI / 2; maille(new THREE.SphereGeometry(0.03, 14, 10), fonte, 0, 0, -0.03, ma); s.manivelle = ma;
        // le tableau : deux voyants, un cadran, la plaque
        poser(g, 'tableau', X - 0.18, 1.62, 4.94, PI, 0.92); s.voyantV = lueur(0x58ff9a, 3); s.voyantR = lueur(0xff3a1c, 0.1); for (const [v, x] of [[s.voyantV, 0.16], [s.voyantR, 0.27]]) { v.userData.secours = true; cyl(0.034, 0.034, 0.05, laiton, X + x, 1.72, 4.965, g, 16).rotation.x = PI / 2; const b = maille(new THREE.SphereGeometry(0.027, 16, 12), v, X + x, 1.72, 4.935, g); b.castShadow = false; }
        plan(0.5, 0.17, plaque('Générateur', '', 0.5, 0.17), X + 0.0, 2.06, 4.955, 0, PI, g).castShadow = false; tuyau(g, [[X - 0.18, 1.4, 4.96], [X - 0.18, 1.0, 4.95], [X - 0.1, 0.72, 4.82]], 0.018, noir); tuyau(g, [[X - 0.32, 1.86, 4.96], [X - 0.32, 3.2, 4.96], [X - 0.32, 4.38, 4.94]], 0.022, noir);
        poser(g, 'bidon', X - 1.02, 0, Z + 0.14, 1.9, 0.62);
        s.fumee = gerbe(g, 46, X + 0.6, 0.72, Z + 0.24, { c: 0x6d7471, k: 0, fumee: true, duree: 2.6, taille: '60. + 420. * a', voile: '.10 * smoothstep(0., .1, a) * (1. - a)', pos: 'return vec3((h.x - .5) * (.1 + a * .7) - a * .25, a * (1.3 + h.y * .5), (h.z - .5) * (.08 + a * .5) - a * .3);' });
        s.moteur = (t, k) => { m.position.y = 0.155 + Math.sin(t * 71) * 0.0021 * k; m.rotation.z = Math.sin(t * 53) * 0.0026 * k; };
      }
      s.nappes = [eau(11, 10, 0.07, 0.42, g, 0, 0.016, 1.0)];
      s.place = V(-0.4, 0, 0.2);
    }

    // === 3. Atelier ==========================================================
    {
      const s = salle('atelier', { nappe: 1.0, cam: [[3.1, 2.7, 2.9], [-0.5, 0.9, -1.2]], fov: 76, hemi: [0x5a6a5c, 0x14120e, 0.6],
        cle: { p: [-0.7, 2.7, 0.1], v: [-0.7, 0, -0.5], c: 0xffc27a, i: 30, a: 1.08 },
        second: { p: [3.5, 2.75, -2.3], v: [-1.6, 0.1, 0.4], c: 0x58d0ba, i: 34, a: 0.6 }, points: [[2.6, 1.5, -2.4, 0x4ad0b4, 2.4], [-2.9, 1.5, 1.6, 0xffb070, 1.0]] });
      { const t = maille(new THREE.CircleGeometry(0.46, 28), new THREE.MeshBasicMaterial({ color: 0x010303 }), -3.76, 0.5, -1.75, s.g); t.rotation.y = PI / 2; t.castShadow = false; const c = tourne([[0.56, -0.02], [0.56, 0.02], [0.54, 0.03], [0.5, 0.045], [0.462, 0.045], [0.45, 0.02], [0.45, -0.02]], 52, fonte, -3.78, 0.5, -1.75, s.g, { c: 0.005 }); c.rotation.y = PI / 2; const l = []; for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832; l.push([-3.735, 0.5 + Math.sin(a) * 0.52, -1.75 + Math.cos(a) * 0.52, 1, 0, 0, 0.034, i]); } semer(s.g, ['boulon', 1], laiton, l); }
      const g = s.g, r = hasard(8);
      coque(g, 7.6, 3.1, 6.6, T('beton', 3, 3), T('tole', 2.6, 1.1), T('beton', 2, 2), 'atelier'); meubler(g, 'atelier');
      boite(4.2, 0.09, 0.95, T('bois', 3, 0.7), -1.2, 0.92, -2.7, g);
      for (const x of [-3.1, 0.7]) for (const z of [-3.0, -2.4]) boite(0.1, 0.9, 0.1, T('bois', 0.3, 1), x, 0.45, z, g);
      plan(4.2, 1.3, T('bois', 3, 1), -1.2, 1.85, -3.26, 0, 0, g);
      { // le râtelier à outils : un tasseau, des clous, et sous chaque outil sa place peinte
        const acier = metal({ color: 0x74777a, metalness: 0.85, roughness: 0.42 }, { seuil: 0.56, photo: true, vif: 0xb9bcbd, r: 0.18 }), manche = T('bois', 1, 1, { color: 0xc09a70 }), rouge = metal({ color: 0x7c1f18, metalness: 0, roughness: 0.5 }, { seuil: 0.66, ox: 0x2a1511, vif: 0x8f6a55, r: 0.15 }), clous = [];
        boite(4.0, 0.06, 0.022, T('bois', 1, 1), -1.2, 2.235, -3.245, g); ['cle', 'marteau', 'tournevis', 'cle', 'pince', 'scie', 'cle', 'tournevis', 'marteau', 'pince', 'cle', 'tournevis', 'scie', 'cle'].forEach((n, i) => { const x = -3.05 + i * 0.285, l = { cle: 0.2 + r() * 0.2, marteau: 0.32 + r() * 0.06, tournevis: 0.2 + r() * 0.12, pince: 0.2 + r() * 0.08, scie: 0.46 }[n], [f, b] = PC.outils[n](l), z = -3.21; clous.push([x, 2.236, -3.235, 0, 0, 1, 0.007]); if (r() < 0.12) return; const q = new THREE.Group(); q.position.set(x, 2.22, z); q.scale.setScalar(1.35); q.rotation.z = (r() - 0.5) * 0.12; g.add(q); piece(f, acier, 0, 0, 0, q); if (b) piece(b, n === 'pince' || n === 'tournevis' ? rouge : manche, 0, 0, 0, q); }); semer(g, ['rivet', 1], acier, clous); }
      // étagère de masques
      for (let j = 0; j < 3; j++) {
        boite(0.42, 0.04, 3.2, T('bois', 1, 2), -3.56, 0.8 + j * 0.68, 0.3, g);
        for (let i = 0; i < 7; i++) { if (r() < 0.12) continue; const m = Creatures.visage(); m.position.set(-3.47, 0.99 + j * 0.68, -1.1 + i * 0.46); m.rotation.y = PI / 2 + (r() - 0.5) * 0.5; m.rotation.z = (r() - 0.5) * 0.3; m.scale.setScalar(0.95); m.castShadow = true; g.add(m); }
      }
      // tête de scaphandre et bocaux sur l'établi
      { // verre soufflé (les bords pris de biais sont plus opaques), formol trouble, couvercle serti, étiquette
        const biais = (m, a, b) => { m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <alphamap_fragment>', `diffuseColor.a = mix(${a.toFixed(2)}, ${b.toFixed(2)}, pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 1.8));`); }; m.customProgramCacheKey = () => 'biais' + a + '-' + b; return m; };
        const soufle = biais(new THREE.MeshStandardMaterial({ color: 0xa9c4b8, roughness: 0.06, metalness: 0, transparent: true, depthWrite: false }), 0.07, 0.72), chair = new THREE.MeshStandardMaterial({ color: 0xb7a184, roughness: 0.55 });
        const papier = T('bois', 1, 1, { color: 0xd8cba4, roughness: 0.95 }); papier.map = null;
        for (let i = 0; i < 4; i++) {
          const x = -2.7 + i * 0.36, z = -2.8 + (i % 2) * 0.05, h = 0.27 + r() * 0.07, R = 0.095 + r() * 0.02, q = new THREE.Group(), forme = biais(new THREE.MeshStandardMaterial({ color: [0x8a7a34, 0x5f7440, 0x94632c, 0x6f7d4c][i], roughness: 0.2, transparent: true, depthWrite: false }), 0.26, 0.7); q.position.set(x, 0.966, z); q.rotation.y = (r() - 0.5) * 0.7; g.add(q);
          const v = tourne([[0, 0.012], [R * 0.7, 0.004], [R * 0.95, 0.012], [R, 0.035], [R, h * 0.74], [R * 0.93, h * 0.84], [R * 0.74, h * 0.92], [R * 0.72, h]], 30, soufle, 0, 0, 0, q, { y: true, c: 0.004 }); v.castShadow = false; v.renderOrder = 3;
          const l = tourne([[0, 0.016], [R * 0.93, 0.018], [R * 0.95, h * 0.72], [R * 0.93, h * 0.745], [0, h * 0.75]], 26, forme, 0, 0, 0, q, { y: true, c: 0.002 }); l.castShadow = false; l.renderOrder = 2;
          tourne([[R * 0.66, h * 0.97], [R * 0.82, h * 0.97], [R * 0.84, h * 1.0], [R * 0.84, h * 1.1], [R * 0.78, h * 1.125], [0, h * 1.13]], 28, laiton, 0, 0, 0, q, { y: true, c: 0.003 });
          if (i % 2) { const o = []; for (let k = 0; k <= 22; k++) { const a = k * 0.62, e = R * (0.62 - k * 0.012); o.push([Math.cos(a) * e, 0.04 + k * h * 0.026, Math.sin(a) * e]); } tube(o, 0.013, chair, q, 90, 8); } // une petite anguille lovée
          else { const m = maille(new THREE.SphereGeometry(R * 0.5, 22, 14, 0, 6.2832, 0, 1.9), chair, 0, h * 0.46, 0, q); m.scale.y = 0.8; for (let k = 0; k < 9; k++) { const a = k * 0.7, e = R * 0.36; tube([[Math.cos(a) * e, h * 0.45, Math.sin(a) * e], [Math.cos(a + 0.5) * e * 1.2, h * 0.3, Math.sin(a + 0.5) * e * 1.2], [Math.cos(a + 0.1) * e, h * 0.17, Math.sin(a + 0.1) * e], [Math.cos(a + 0.9) * e * 1.4, 0.03, Math.sin(a + 0.9) * e * 1.4]], 0.0035, chair, q, 14, 5); } }
          const et = maille(new THREE.CylinderGeometry(R * 1.012, R * 1.012, h * 0.24, 14, 1, true, -0.55, 1.1), papier, 0, h * 0.36, 0, q); et.castShadow = false;
        }
      }
      for (let i = 0; i < 5; i++) { const x = 0.9 + i * 0.45, z = -0.8 - (i % 2) * 0.8, l = 0.8 + r() * 0.8; for (let k = 0; k < l / 0.075; k++) { const m = maille(new THREE.TorusGeometry(0.03, 0.008, 6, 12), fonte, x, 3.05 - k * 0.075, z, g); m.rotation.y = k % 2 ? PI / 2 : 0; m.scale.y = 1.45; } }
// le clapet des conduits : un volet rond que l'on rabat avec son levier
      { const [x, y, z] = Carte.SALLES.atelier.oeuvre.p; s.clapet = new THREE.Group(); s.clapet.position.set(-3.7, 1.0, -1.75); g.add(s.clapet); const d = cyl(0.47, 0.47, 0.04, T('rouille', 1, 1, { metalness: 0.4 }), 0, -0.5, 0, s.clapet, 32); d.rotation.z = PI / 2; for (const a of [0, PI / 2]) { const b = boite(0.05, 0.07, 0.86, fonte, 0.03, -0.5, 0, s.clapet); b.rotation.x = a; } boite(0.16, 0.3, 0.16, fonte, x + 0.02, y, z - 0.6, g); s.manivelle = new THREE.Group(); s.manivelle.position.set(x + 0.08, y + 0.02, z - 0.6); g.add(s.manivelle); segment(V(0, 0, 0), V(0.05, 0.3, 0), 0.014, 0.012, laiton, s.manivelle, 8); maille(new THREE.SphereGeometry(0.034, 14, 10), new THREE.MeshStandardMaterial({ color: 0xb3261a, roughness: 0.35 }), 0.055, 0.32, 0, s.manivelle); plan(0.56, 0.18, plaque('Clapet des conduits', '', 0.56, 0.18), -3.78, 1.72, -2.2, 0, PI / 2, g); s.volet = (k) => { s.clapet.rotation.z = (1 - k) * 1.9; }; s.volet(0); }
      for (const [x, z, l] of [[0.6, 1.3, 1.4], [-0.9, 2.2, 1.0]]) tube([[x, 0.02, z], [x + l * 0.3, 0.02, z + 0.35], [x + l * 0.7, 0.02, z - 0.25], [x + l, 0.03, z + 0.2]], 0.014, noir, g, 24, 6);
      { const rr = hasard(31), im = new THREE.InstancedMesh(new THREE.TorusGeometry(0.07, 0.006, 4, 9, 4), T('bois', 1, 1), 40); for (let i = 0; i < 40; i++) { EU.set(rr() * 6, rr() * 6, rr() * 6); im.setMatrixAt(i, M4.compose(P1.set(-2.8 + rr() * 3.4, 0.03, -2.0 + rr() * 0.9), QT.setFromEuler(EU), UN)); } g.add(im); }
      { const e = etincelles(g, 3.4, 2.75, 2.2), va = vapeur(g, -3.4, 2.75, -0.4, 0.5, 0.1); let suite = 4; s.maj = (t) => { if (t > suite) { suite = t + 5 + Math.random() * 9; if (s.mort) return; e.userData.u.t0.value = t; s.eclat = t; } va.userData.u.k.value = Math.max(0, Math.sin(t * 0.31)) > 0.7 ? 1 : 0; }; }
      fuite(g, 0.9, 3.0, 0.7, 0.06);
      s.lum = lampe(g, -0.7, 2.55, 0.1, 0xffc27a, 0.55);
      tuyau(g, [[3.6, 0.3, -3], [3.6, 2.8, -3], [3.6, 2.8, 3]], 0.09); tuyau(g, [[-3.6, 2.85, 3], [-3.6, 2.85, -3.1], [3.4, 2.85, -3.1]], 0.05, T('cuivre', 1, 4, { metalness: 0.7 }));
      s.nappes = [eau(7.6, 6.6, 0.055, 0.36, g, 0, 0.012, 0.7)];
      s.place = V(0.35, 0, -0.7);
    }

    // === 4 et 7. Coursives ===================================================
    // Elles prolongent la cabine, dans le même repère : on y passe par les écoutilles.
    const hublotMer = (u) => new THREE.ShaderMaterial({ uniforms: { t: eauU.t, k: u, s: { value: Math.random() * 9 } },
      vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform float t,k,s; varying vec2 u; float p(vec2 q, float e){ q.y+=sin(q.x*3.+t*6.*e)*.04*step(q.x,0.); float c=length(q*vec2(1.,2.3))-.13; float f=max(abs(q.y)-(-q.x-.1)*.8,abs(q.x+.19)-.07); return min(c,f); }
        void main(){ vec2 q=u-.5; float r=0.; for(float i=0.;i<4.;i++) r+=pow(.5+.5*sin((q.x+q.y*.3)*(7.+i*4.)+i*2.1+t*(.12+i*.05)+s),6.); vec3 c=mix(vec3(.004,.03,.034),vec3(.03,.2,.19),u.y)+vec3(.02,.13,.12)*r*u.y;
          for(float i=0.;i<3.;i++){ float v=.05+.03*i, x=fract(t*v*.5+i*.37+s*.1)*3.2-1.6, d=mod(i,2.)<.5?1.:-1.; vec2 o=(q-vec2(x*d,(i-1.)*.2+sin(t*.3+i)*.06))*vec2(d,1.)*(1.8+i); c*=.25+.75*smoothstep(0.,.03,p(o,1.+i)); }
          { float si=min(length((q-vec2(.17,-.33))*vec2(1.,1.1))-.19, max(abs(q.x+.12)-.42, abs(q.y+.29)-.05)); c=mix(c,vec3(.002,.014,.016),smoothstep(.007,-.007,si)*.88); for(float i=0.;i<6.;i++){ float l=length(q-vec2(-.42+.115*i,i>4.?-.24:-.285)); c+=vec3(1.,.56,.2)*(smoothstep(.015,.006,l)*.8+.0016/(l*l+.004))*step(.2,fract(i*.37+s)); } } // au loin, les autres salles
          gl_FragColor=vec4(c*k*smoothstep(.5,.40,length(q)),1.); }` });
    const jourCoursive = { value: 1 };
    // Le cadre rond d'une écoutille, son joint et ses boulons ; il regarde vers ry.
    const ecoutille = (g, x, y, z, ry) => {
      const q = new THREE.Group(); q.position.set(x, y, z); q.rotation.y = ry; g.add(q);
      tourne([[1.2, 0], [1.2, 0.02], [1.13, 0.028], [1.115, 0.062], [1.09, 0.075], [0.985, 0.075], [0.96, 0.066], [0.936, 0.04], [0.932, 0], [0.932, -0.13]], 88, fonte, 0, 0, 0, q, { c: 0.007 });
      tourne([[0.99, 0.074], [0.985, 0.086], [0.972, 0.09], [0.958, 0.084], [0.955, 0.066]], 72, joint, 0, 0, 0, q, { c: 0.002 }); cercle(q, ['boulon', 1], laiton, 28, 1.05, 0.074, 0.046, 0.06); cercle(q, ['rivet', 0], fonte, 44, 1.165, 0.022, 0.011, 0); return q;
    };
    // Une porte ronde d'acier : bord épais, fond embouti, raidisseurs, verrous, petit hublot. s : face visible (+1 ou -1 sur x)
    const battant = (po, m, s) => {
      const q = new THREE.Group(); q.rotation.y = s * PI / 2; po.add(q);
      tourne([[0, -0.05], [0.88, -0.05], [0.99, -0.042], [1.015, -0.02], [1.015, 0.03], [0.99, 0.052], [0.885, 0.052], [0.86, 0.044], [0.835, 0.012], [0.3, 0.012], [0.262, 0.04], [0.25, 0.062], [0.14, 0.066], [0.13, 0.1], [0, 0.104]], 88, m, 0, 0, 0, q, { c: 0.007 });
      const t = PC.tas(), M = new THREE.Matrix4(), R = new THREE.Matrix4(); // six nervures, dessous plus large que dessus
      for (let i = 0; i < 6; i++) { R.makeRotationZ((i / 6) * 6.2832); t.mettre(PC.pave(0.6, 0.075, 0.016, 0.004), M.makeTranslation(0.545, 0, 0.018).premultiply(R)); t.mettre(PC.pave(0.6, 0.022, 0.05, 0.005), M.makeTranslation(0.545, 0, 0.045).premultiply(R)); }
      for (let i = 0; i < 8; i++) { R.makeRotationZ(((i + 0.5) / 8) * 6.2832); t.mettre(PC.pave(0.15, 0.06, 0.03, 0.006), M.makeTranslation(0.94, 0, 0.07).premultiply(R)); t.mettre(PC.pave(0.05, 0.075, 0.05, 0.006), M.makeTranslation(1.0, 0, 0.072).premultiply(R)); }
      piece(t, m, 0, 0, 0, q); cercle(q, ['boulon', 1], laiton, 8, 0.915, 0.084, 0.04, PI / 8); cercle(q, ['boulon', 1], laiton, 6, 0.2, 0.062, 0.03, 0.3); cercle(q, ['rivet', 0], m, 30, 0.8, 0.012, 0.013, 0);
      const pz = maille(new THREE.CircleGeometry(0.098, 28), lueur(0x0d3a36, 0.6), 0, 0.55, 0.014, q); pz.castShadow = false; hublot(q, 0, 0.55, 0.012, 0, 0.1, { k: 0.26, boulons: 8, niveau: 1 });
    };
    const coursive = (nom, cote, mur, teinte) => {
      const { ZP, X0, X1 } = Carte, X = (d) => cote * (X0 + d), LON = X1 - X0, xm = X(LON / 2), z0 = ZP - 1.2, z1 = ZP + 1.2, H = 2.5;
      const s = salle(nom, { cam: [[cote * 4.15, 2.3, ZP - cote * 0.95], [cote * 9.4, 0.85, ZP + cote * 0.25]], fov: 74, brume: 0.1, nappe: 1.7, hemi: [0x33564e, 0x0a100e, 0.4],
        cle: { p: [X(5.4), 2.32, ZP], v: [X(5.9), 0, ZP], c: teinte, i: 22, a: 1.16 }, second: { p: [X(9.6), 2.36, ZP], v: [X(5), 0.4, ZP], c: 0xff4326, i: 40, a: 0.52 }, phare: true, teintes: teinte,
        points: [[X(9.1), 2.2, ZP, 0xff5a3a, 2, 0.8], [X(2.6), 1.9, ZP, teinte, 2.2, 0.5], [X(7.2), 0.5, z1 - 0.3, 0x3ab8a4, 1.2]] });
      const g = s.g, r = hasard(cote * 40 + 90), tl = T(mur, 5, 1.3), ro = T('rouille', 1, 6, { metalness: 0.4 }), cu = T('cuivre', 1, 6, { metalness: 0.7 }), cap = cote * -PI / 2;
      plan(LON, 2.4, T('beton', 5, 1.2), xm, 0, ZP, -PI / 2, 0, g); plan(LON, 2.4, T('tole', 5, 1.2), xm, H, ZP, PI / 2, 0, g); plan(LON, H, tl, xm, H / 2, z0, 0, 0, g); plan(LON, H, tl, xm, H / 2, z1, 0, PI, g);
      { const q = pan(2.4, H, T('beton', 1.2, 1.2), [[0, PW, PH]]); q.position.set(X(LON), H / 2, ZP); q.rotation.y = cap; g.add(q); }
      // passerelle centrale, membrures et rivets
      boite(LON - 0.3, 0.05, 0.86, T('plancher', 9, 0.8, { metalness: 0.35 }), xm, 0.055, ZP, g); for (let i = 0; i < 13; i++) boite(0.05, 0.07, 1.0, fonte, X(0.4 + i * 0.77), 0.035, ZP, g);
      for (let i = 0; i < 7; i++) { const x = X(0.5 + i * 1.52); membrure(0.12, H, 0.095, x, H / 2, z0, 0, g); membrure(0.12, H, 0.095, x, H / 2, z1, PI, g); { const m = piece(PC.membrure(0.12, 2.4, 0.11), fonte, x, H, ZP, g); m.rotation.set(PI / 2, 0, 0); } for (const c of [-1, 1]) { const e = boite(0.08, 0.34, 0.05, fonte, x, H - 0.26, ZP + c * 1.03, g); e.rotation.x = c * 0.75; } }
      // entre deux membrures : un couvre-joint riveté à mi-hauteur, un autre au ras du plafond
      for (let i = 0; i < 6; i++) for (const [z, a] of [[z0, 0], [z1, PI]]) for (const y of [0.14, 2.38]) { const m = piece(PC.couvrejoint(1.33, 0.075, { pas: 0.13 }), T(mur === 'tole' ? 'tole' : 'ecaille', 1, 1), X(1.26 + i * 1.52), y, z, g); m.rotation.y = a; m.castShadow = false; }
      // conduites, brides, vannes et câbles
      tuyau(g, [[X(0.05), 2.22, z0 + 0.16], [X(9.9), 2.22, z0 + 0.16]], 0.09, ro); tuyau(g, [[X(0.05), 1.98, z0 + 0.13], [X(3.7), 1.98, z0 + 0.13], [X(3.7), 0.4, z0 + 0.13], [X(9.9), 0.4, z0 + 0.13]], 0.05, cu); tuyau(g, [[X(0.05), 2.3, z1 - 0.14], [X(6.3), 2.3, z1 - 0.14], [X(6.3), 1.1, z1 - 0.14], [X(9.9), 1.1, z1 - 0.14]], 0.06, ro);
      { const v = poser(g, 'roue', X(5.4), 0.62, z0 + 0.2, 0, 0.55); v.rotation.x = PI / 2; segment(V(X(5.4), 0.4, z0 + 0.13), V(X(5.4), 0.62, z0 + 0.2), 0.018, 0.018, laiton, g, 8); }
      for (let k = 0; k < 3; k++) { const pts = []; for (let i = 0; i <= 20; i++) pts.push([X(0.05 + i * 0.49), 2.36 - 0.05 * Math.abs(Math.sin(i * PI / 3 + k)) - k * 0.02, ZP + 0.72 + k * 0.05]); tube(pts, 0.013, k === 1 ? T('peinture', 1, 8) : noir, g, 90, 5); }
      // un câble arraché pend et crache des étincelles
      const xe = X(cote < 0 ? 4.35 : 6.6); tube([[xe, 2.4, ZP + 0.76], [xe + 0.12, 2.1, ZP + 0.82], [xe + 0.03, 1.86, ZP + 0.72], [xe + 0.1, 1.7, ZP + 0.8]], 0.013, noir, g, 20, 5); const et = etincelles(g, xe + 0.1, 1.7, ZP + 0.8);
      // la mer derrière des hublots ronds
      s.mers = jourCoursive; for (const d of cote < 0 ? [2.78, 7.34] : [1.26, 4.3, 8.86]) { const z = d === 7.34 ? z1 : z0, a = z === z0 ? 1 : -1; hublot(g, X(d), 1.42, z + a * 0.03, a > 0 ? 0 : PI, 0.315, { k: 0.42, boulons: 10, niveau: 1, charniere: true, pied: 0.03 }); for (const c of [-0.3, 0.12, 0.34]) coulure(g, X(d) + c, 1.42 - Math.sqrt(0.185 - c * c), z + a * 0.004, a > 0 ? 0 : PI, 0.12, 0.42); const f = maille(new THREE.CircleGeometry(0.33, 34), hublotMer(jourCoursive), X(d), 1.42, z + a * 0.004, g); f.rotation.y = a > 0 ? 0 : PI; f.castShadow = f.receiveShadow = false; const v = maille(new THREE.CircleGeometry(0.33, 34), verre, X(d), 1.42, z + a * 0.011, g); v.rotation.y = f.rotation.y; v.castShadow = false; for (let i = 0; i < 8; i++) { const b = cyl(0.018, 0.018, 0.05, fonte, X(d) + Math.cos(i * PI / 4) * 0.34, 1.42 + Math.sin(i * PI / 4) * 0.34, z + a * 0.07, g, 6); b.rotation.x = PI / 2; } }
      // plafonniers grillagés
      s.neons = []; for (const d of [2.6, 6.1, 8.9]) { const m = lueur(teinte, 3), t = maille(new THREE.CapsuleGeometry(0.035, 0.5, 6, 12), m, X(d), 2.06, ZP, g); t.rotation.z = PI / 2; t.castShadow = false; s.neons.push(m); }
      meubler(g, 'cabine', (x) => Math.sign(x) === cote);
      // gyrophare au-dessus de la porte
      s.alarme = lueur(0xff4326, 5); cyl(0.07, 0.08, 0.05, fonte, X(9.85), 2.45, ZP - 0.85, g, 16); maille(new THREE.SphereGeometry(0.06, 14, 10), s.alarme, X(9.85), 2.38, ZP - 0.85, g).castShadow = false;
      // algues accrochées aux conduites, coulures, papiers
      const goemon = lame, al = []; for (let i = 0; i < 22; i++) { const h = 0.18 + r() * 0.5, q = new THREE.PlaneGeometry(0.045 + r() * 0.05, h, 2, 8); q.translate(0, -h / 2, 0); deforme(q, (v) => { v.z += Math.abs(v.x) * 0.5 * Math.sin(v.y * 40 + i); v.x += Math.sin(v.y * 9 + i * 2) * 0.02; v.z += Math.sin(v.y * 7 + i) * 0.03; }); const dg = 0.8 + ((i >> 2) + r() * 0.12) * 1.6, m = maille(q, goemon, X(!(i % 2) && Math.abs(dg - 2.78) < 0.72 ? dg + 1.1 : dg), 2.18 + r() * 0.1, i % 2 ? z0 + 0.2 : z1 - 0.2, g); m.rotation.y = r() * PI; al.push(m); }
      const pl = plan(0.9, 0.34, plaque(cote < 0 ? 'Bâbord' : 'Tribord', cote < 0 ? 'atelier · hall' : 'tunnel · grotte', 0.9, 0.34), X(2.78), 1.62, z1 - 0.012, 0, PI, g); pl.castShadow = false; afficher(g, cote < 0 ? 'manege' : 'kermor', 0.62, 0.88, X(1.26), 1.4, z1 - 0.006, PI, { penche: 0.025, coin: cote < 0 ? [1, 1] : [-1, 1] });
      // l'écoutille vue du dehors, et sa commande
      ecoutille(g, cote * 3.52, 1.12, ZP, cote * PI / 2);
      if (cote < 0) { boite(0.1, 0.3, 0.18, T('peinture', 0.3, 0.4), -3.58, 1.32, z1 - 0.13, g); s.bouton = lueur(0xffc04a, 2); const b = cyl(0.045, 0.045, 0.05, s.bouton, -3.645, 1.36, z1 - 0.13, g, 18); b.rotation.z = PI / 2; b.castShadow = false; }
      // accidents : fuites, vapeur, choses qui flottent
      const eauC = eau(LON, 2.4, 0.1, 0.55, g, 0, 0.024, 0.85); eauC.position.set(xm, 0.1, ZP); s.nappes = [eauC];
      for (const [d, z] of cote < 0 ? [[3.2, -0.6], [8.3, 0.5]] : [[2.5, 0.55], [5.8, -0.75], [9.0, 0.2]]) fuite(g, X(d), 2.4, ZP + z, 0.1); const va = vapeur(g, X(5.4), 0.62, z0 + 0.2, 0.05, 0.7);
      const bout = cyl(0.035, 0.035, 0.2, new THREE.MeshStandardMaterial({ color: 0x1c4a3c, roughness: 0.1 }), 0, 0, 0, null, 12); bout.rotation.z = PI / 2; const gb = new THREE.Group(); gb.add(bout); const li = planche(0.2, 0.28, 0.004, new THREE.MeshStandardMaterial({ color: 0xcfc6a8, roughness: 0.9 })), li2 = planche(0.16, 0.22, 0.004, new THREE.MeshStandardMaterial({ color: 0xb9b08f, roughness: 0.9 }));
      const de = epaves(g, Math.min(X(0.4), X(9.7)), Math.max(X(0.4), X(9.7)), ZP, 1.7, [planche(0.8, 0.12), gb, li, planche(0.45, 0.16, 0.05), li2]);
      let suite = 3 + r() * 5; s.eclat = -9;
      s.maj = (t) => { de(t, eauC.position.y); al.forEach((m, i) => { m.rotation.z = Math.sin(t * 0.9 + i) * 0.08; }); if (t > suite) { suite = t + 3 + Math.random() * 10; if (s.mort) return; s.eclat = t; s.creve = true; et.userData.u.t0.value = t; } va.userData.u.k.value = Math.max(0, Math.min(1, Math.sin(t * 0.37 + cote) * 5 - 3)); };
      // scintillement des plafonniers : l'un tient, l'autre hésite, le dernier meurt
      s.neon = (i, t) => i === 0 ? (Math.sin(t * 3.1 + cote) * Math.sin(t * 17.3) > 0.9 ? 0.45 : 1) : i === 1 ? (Math.sin(t * 1.3 + cote * 2) > 0.2 && Math.sin(t * 41) > 0.1 ? 0.25 : 0.9) : Math.max(0, Math.sin(t * 0.7 + cote)) * (Math.sin(t * 53) > -0.3 ? 0.5 : 0.05);
      s.lampes = [2.6, 6.1, 8.9].map((d) => X(d)); s.xe = xe + 0.1; s.place = V(X(5), 0, ZP);
      return s;
    };
    coursive('babord', -1, 'tole', 0xffe0a8); coursive('tribord', 1, 'carreaux', 0xb8e8e0);

    // === 5. Tunnel de verre ==================================================
    {
      const s = salle('tunnel', { cam: [[0.75, 2.05, 5.4], [-0.15, 1.05, -2.2]], fov: 72, brume: 0.085, teinte: 0x06302e, hemi: [0x5fb8ac, 0x0a1a18, 0.75],
        cle: { p: [1.2, 5.6, -0.5], v: [0, 0, -1.4], c: 0x9ff0dc, i: 95, a: 0.7 }, caustiques: { p: [0, 7, -1], v: [0, 0, -1], i: 160, a: 0.9 }, second: { p: [-4.5, 6.2, -4.5], v: [0.3, 0, -1.6], c: 0x9ff0dc, i: 130, a: 0.42 }, 
        points: [[-3, 1.2, -4, 0x36c8b0, 9], [3, 1, 1.5, 0x2aa090, 6], [0, 2.0, 7.2, 0xffd9a0, 3.2, 1, [0, 2.08, 7.78]]] });
      const g = s.g;
      plan(3.1, 12.6, T('tole', 2, 7), 0, 0, -0.7, -PI / 2, 0, g);
      const v = maille(new THREE.CylinderGeometry(1.5, 1.5, 12.6, 48, 1, true, -PI / 2, PI), new THREE.MeshStandardMaterial({ color: 0x2a4a46, roughness: 0.08, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }), 0, 0.75, -0.7, g);
      v.rotation.set(-PI / 2, 0, 0); v.rotation.order = 'YXZ'; v.castShadow = false; v.receiveShadow = false;
      v.geometry.rotateY(PI / 2 * 0);
      for (const x of [-1.5, 1.5]) boite(0.12, 0.78, 12.6, T('tole', 7, 0.5), x, 0.38, -0.7, g);
      for (let i = 0; i < 7; i++) { const z = -6.4 + i * 1.8, A = { a0: 0, a1: PI, c: 0.006 }; tourne([[1.435, -0.06], [1.57, -0.06], [1.57, -0.022], [1.64, -0.022], [1.64, 0.022], [1.57, 0.022], [1.57, 0.06], [1.435, 0.06], [1.435, -0.06]], 60, T('rouille', 6, 1, { metalness: 0.5 }), 0, 0.75, z, g, A);
        for (const c of [-1, 1]) { tourne(c < 0 ? [[1.47, -0.1], [1.505, -0.1], [1.505, -0.058]] : [[1.505, 0.058], [1.505, 0.1], [1.47, 0.1]], 60, joint, 0, 0.75, z, g, A).castShadow = false; const l = []; for (let k = 0; k < 15; k++) { const a = ((k + 0.5) / 15) * PI; l.push([Math.cos(a) * 1.468, 0.75 + Math.sin(a) * 1.468, z + c * 0.06, 0, 0, c, 0.04, k * 1.7]); } semer(g, ['boulon', 1], laiton, l); } }
      plan(56, 48, T('roche', 13, 11), 0, -0.3, 0, -PI / 2, 0, g);
      // ce qui entoure le tunnel : le hall et la galerie à gauche, la coursive et la cabine à droite, la grotte au bout
      batisse(g, { x0: -14.2, x1: -3.26, z0: -0.9, z1: 9.1, y0: -0.3, y1: 4.7, e: [[1.6, 2.5, 1, 0.1], [3.2, 2.5, 1], [4.9, 2.5, 0]], n: [[-4.6, 2.5, 1, 0.1], [-6.6, 2.5, 0], [-8.6, 2.5, 1], [-11, 2.5, 1]] });
      batisse(g, { x0: -13.7, x1: -6.8, z0: -11.2, z1: -2.2, y0: -0.3, y1: 3.7, e: [[-3.4, 1.9, 1], [-5.8, 1.9, 1, 0.1], [-8.2, 1.9, 0], [-10.2, 1.9, 1]] });
      boyau(g, [3.2, 1.15, 6.8], [13.4, 1.15, 6.8], { halo: 0.09 }); { const cb = new THREE.Group(); cb.position.set(17, -0.3, 7); g.add(cb); cyl(3.9, 4.0, 3.6, T('tole', 8, 2, { dehors: 1 }), 0, 1.8, 0, cb, 44); maille(new THREE.SphereGeometry(3.95, 44, 14, 0, 6.3, 0, PI / 2), T('cuivre', 8, 2, { metalness: 0.45, dehors: 1 }), 0, 3.6, 0, cb).scale.y = 0.42; for (const y of [0.3, 1.9, 3.55]) ceinture(cb, 3.94, y); for (const a of [-2.3, -2.75, -3.2]) lucarne(cb, Math.sin(a) * 3.96, 2.6, Math.cos(a) * 3.96, a, 0.42, veilleuse, a === -2.75 ? 0.1 : 0); }
      { const m = maille(deforme(new THREE.SphereGeometry(5.7, 60, 40), (v) => { const k = Math.min(1, Math.hypot(v.x, v.y - 0.6, v.z - 5.7) / 2.6); v.y *= 0.86; v.multiplyScalar(1 + (Tex.champ('a', (Math.atan2(v.z, v.x) / 6.283) * 1024, v.y * 40 + 240) - 0.5) * 0.5 * k); }), T('roche', 7, 5), 0, -0.6, -13.05, g); m.castShadow = false; for (const [a, y] of [[0.62, 1.6], [-0.66, 2.0], [0.2, 3.35]]) { const R = Math.sqrt(Math.max(0, 32.5 - (y / 0.86) ** 2)); lucarne(g, Math.sin(a) * R * 1.02, y - 0.6, -13.05 + Math.cos(a) * R * 1.02, a, 0.3, fenetre(0x7fe8d8, 3.0)); } }
      // l'habillage du sas, qui le relie au hall et à la coursive
      for (const c of [-1, 1]) { plan(1.4, 3.2, T('tole', 0.6, 1.3), c * 2.66, 1.3, 5.57, 0, PI, g); boite(0.12, 3.2, 0.12, fonte, c * 2.02, 1.3, 5.53, g).castShadow = false; } plan(6.7, 0.45, T('tole', 2.6, 0.2), 0, 2.7, 5.565, 0, PI, g); plan(6.7, 2.6, T('tole', 2.6, 1), 0, 2.92, 6.85, -PI / 2, 0, g); boite(6.7, 0.14, 0.16, fonte, 0, 2.9, 5.54, g).castShadow = false;
      const r = hasard(12);
      for (let i = 0; i < 22; i++) { const c = i % 2 ? 1 : -1, b = maille(deforme(new THREE.IcosahedronGeometry(0.5 + r() * 0.9, 3), (q) => q.multiplyScalar(0.8 + Tex.champ('a', (q.x + 3) * 60 + i * 40, (q.y + q.z + 3) * 60) * 0.5)), T('roche', 1, 1), c > 0 ? 2.6 + r() * 4 : -2.6 - r() * 3, -0.2, c > 0 ? -7 + r() * 11 : -7 + r() * 4.8, g); b.scale.y = 0.7 + r() * 0.8; }
      const k1 = kelp(g, 17, -6, -2, -7, -1.6, 4.4, -0.2), k2 = kelp(g, 22, 2, 5.5, -7, 4.4, 4.4, -0.2), pf = banc(g, 46, (t) => [1.5 + Math.sin(t * 0.13) * 3.7, 2.9 + Math.sin(t * 0.17) * 0.5, -1.5 + Math.cos(t * 0.09) * 5], 1.5), pf2 = banc(g, 18, (t) => [0.8 + 2.9 * Math.cos(t * 0.11 + 2), 2.7 + Math.sin(t * 0.2) * 0.3, -2 + 4 * Math.sin(t * 0.14)], 0.9, 1.5);
      plancton(420, 9, 6, 14, g, 9).position.y = 2.6;
      // la raie passe au-dessus du verre, le requin-marteau longe le tunnel
      const ra = passant(g, 'raie', 'raie', (t) => [2.3 + Math.sin(t * 0.11) * 4.4, 2.95 + 0.25 * Math.sin(t * 0.23), -2.6 + Math.sin(t * 0.07) * 3.4], 1), rq = passant(g, 'requin', 'requin', (t) => [3.7 + Math.sin(t * 0.095) * 1.3, 1.8 + Math.sin(t * 0.13) * 0.4, -1.7 + Math.cos(t * 0.095) * 4.6], 1);
      for (const [n, x, y, z, ry, e] of [['rocher', 3.4, -0.35, -3.6, 0.4, 1.1], ['rocherplat', -4.3, -0.4, -3.9, 1.4, 1], ['ancre', 2.55, -0.3, 0.7, 0.8, 1.2], ['corailcerveau', -2.35, -0.25, -2.7, 0, 1.4], ['corailbranche', -2.3, -0.25, -0.9, 0, 1.4], ['corailrose', 2.25, -0.25, -1.9, 1, 1.2], ['corailbranche', 2.3, -0.25, 2.7, 2, 1.3], ['corailrose', -2.2, -0.25, 2.4, 2, 1.2], ['tonneau', -2.7, -0.25, 3.9, 0.4, 1], ['pneu', 2.7, -0.2, 4.3, 0.4, 1.2]]) poser(g, n, x, y, z, ry, e);
      bulles(g, 2.3, -0.2, -2.9, 5, 46); bulles(g, -2.5, -0.2, 1.6, 5, 40);
      // le sas d'acier : hall d'un côté, tribord de l'autre ; au bout, la grotte
      const ac = T('tole', 1.6, 1), H = 2.5; plan(4, 2.4, T('beton', 2, 1.2), 0, 0.002, 6.8, -PI / 2, 0, g); plan(4, 2.4, ac, 0, H, 6.8, PI / 2, 0, g); plan(4, H, ac, 0, H / 2, 8, 0, PI, g);
      for (const c of [-1, 1]) { const q = pan(2.4, H, ac, [[0, PW, PH]]); q.position.set(c * 2, H / 2, 6.8); q.rotation.y = -c * PI / 2; g.add(q); }
      { const f = new THREE.Shape(); f.moveTo(-2, 0); f.lineTo(-1.5, 0); f.lineTo(-1.5, 0.75); f.absarc(0, 0.75, 1.5, PI, 0, true); f.lineTo(1.5, 0); f.lineTo(2, 0); f.lineTo(2, H); f.lineTo(-2, H); const q = new THREE.ShapeGeometry(f, 30), m = maille(q, T('tole', 0.5, 0.5, { side: THREE.DoubleSide }), 0, 0, 5.6, g); m.castShadow = false; }
      { const f = new THREE.Shape(); f.moveTo(-1.56, 0); f.lineTo(-PW / 2, 0); f.lineTo(-PW / 2, PH); f.lineTo(PW / 2, PH); f.lineTo(PW / 2, 0); f.lineTo(1.56, 0); f.lineTo(1.56, 0.75); f.absarc(0, 0.75, 1.56, 0, PI, false); maille(new THREE.ShapeGeometry(f, 30), T('rouille', 0.6, 0.6, { metalness: 0.4 }), 0, 0, -7, g).castShadow = false; }
      { const lp = Modeles.creer('applique').objet; lp.position.set(0, 2.05, 7.93); lp.rotation.y = PI; g.add(lp); } meubler(g, 'tunnel'); fuite(g, -0.5, 2.2, -4.4, 0.02); fuite(g, 0.6, 2.2, 1.3, 0.02);
      const fl = eau(3, 12.6, 0.035, 0.3, g, 0, 0.007, 0.6), fl2 = eau(4, 2.4, 0.02, 0.3, g, 0, 0.007, 0.6); fl.position.z = -0.7; fl2.position.z = 6.8; s.nappes = [fl, fl2];
      s.maj = (t) => { k1(t); k2(t); pf(t); pf2(t); ra(t); rq(t); };
      s.place = V(-0.1, 0, -1.2);
    }

    // === 6. Grotte des abysses ===============================================
    {
      const s = salle('grotte', { nappe: 2.2, cam: [[2.9, 2.75, 3.3], [-0.35, 0.95, -1.1]], fov: 74, brume: 0.085, teinte: 0x030c10, hemi: [0x24505a, 0x080c0c, 0.55],
        cle: { p: [-0.6, 3.6, 1.2], v: [-0.6, 0.3, -1.2], c: 0x8fd4e0, i: 38, a: 0.75 },
        second: { p: [2.9, 2.7, -2.7], v: [-1.2, 0.2, 0.2], c: 0x78b8d8, i: 36, a: 0.55 }, points: [[-2.7, 0.8, -1.9, 0xff6a9a, 5], [2.4, 0.7, -2.2, 0x48e0c0, 5]] });
      const g = s.g, r = hasard(61);
      // rien ne pousse devant la porte ni là où l'on marche
      const gene = (x, z) => Math.hypot(x - 2.3, z + 1.95) < 1.15 || Math.hypot(x, z + 0.1) < 2.75;
      const paroi = maille(deforme(new THREE.SphereGeometry(4.6, 72, 48), (v) => { v.y *= 0.82; v.multiplyScalar(0.82 + Tex.champ('a', (Math.atan2(v.z, v.x) / 6.283) * 512 * 2, v.y * 55 + 200) * 0.42); }), T('roche', 10, 5).clone(), 0, 0.6, 0, g);
      paroi.material.side = THREE.BackSide; paroi.castShadow = false;
      { // la roche s'ouvre devant la porte
        const p = Carte.SALLES.grotte.portes[0]; paroi.material.onBeforeCompile = (sh) => { sh.vertexShader = 'varying vec3 vPw;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPw = (modelMatrix * vec4(transformed, 1.)).xyz;'); sh.fragmentShader = 'varying vec3 vPw;\n' + sh.fragmentShader.replace('void main() {', `void main() { { vec2 q = vPw.xz - vec2(${p.x.toFixed(3)}, ${p.z.toFixed(3)}); if (vPw.y < 2.24 && abs(dot(q, vec2(${p.n[1].toFixed(3)}, ${(-p.n[0]).toFixed(3)}))) < .72 && dot(q, vec2(${p.n[0].toFixed(3)}, ${p.n[1].toFixed(3)})) < 1.6) discard; }`); };
        paroi.material.customProgramCacheKey = () => 'paroi-kermor'; }
      const pierreG = T('roche', 1, 1); plan(12, 12, T('roche', 4, 4), 0, 0, 0, -PI / 2, 0, g);
      for (let i = 0; i < 30; i++) { const h = 0.3 + r() * 1.3, a = r() * 6.28, d = 1.9 + r() * 1.8; if (i % 2 && gene(Math.cos(a) * d, Math.sin(a) * d - 0.4)) continue; const R = 0.11 + r() * 0.15, pr = [[R * 1.7, -h / 2 - 0.05]]; for (let k = 0; k <= 11; k++) { const u = k / 11; pr.push([Math.max(0.008, R * (Math.pow(1 - u, 1.25) * 0.94 + 0.05) * (1 + 0.13 * Math.sin(u * 23 + i * 2) + 0.1 * (r() - 0.5))), -h / 2 + u * h * 0.985]); } pr.push([0, h / 2]);
        const geo = PC.tour(pr, 20, { y: true, c: 0.004 }).geo(++serie, ...bord(pierreG)); { const p = geo.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), a = Math.atan2(z, x), f = 1 + (Tex.champ('b', (a / 6.2832) * 512, y * 170 + i * 60) - 0.5) * 0.7, u = y / h + 0.5; p.setXYZ(k, x * f + (Tex.champ('a', y * 90 + i * 60, i * 31) - 0.5) * 0.16 * u, y, z * f); } geo.computeVertexNormals(); }
        const m = maille(geo, pierreG, Math.cos(a) * d, i % 2 ? h / 2 : 3.7 - h / 2, Math.sin(a) * d - 0.4, g); if (!(i % 2)) m.rotation.x = PI; }
      const lamelles = Tex.dessin(256, 128, (c, w, h) => { const q = c.createLinearGradient(0, h, 0, 0); q.addColorStop(0, '#fff'); q.addColorStop(0.32, '#9a9a9a'); q.addColorStop(0.42, '#e8e8e8'); q.addColorStop(0.6, '#5c5c5c'); q.addColorStop(1, '#2c2c2c'); c.fillStyle = q; c.fillRect(0, 0, w, h); const e = hasard(88); for (let i = 0; i < 64; i++) { c.fillStyle = `rgba(0,0,0,${0.25 + e() * 0.3})`; c.fillRect(i * 4, h * 0.66, 1.6, h * 0.34); } for (let i = 0; i < 46; i++) { c.fillStyle = `rgba(255,255,255,${0.25 + e() * 0.6})`; c.beginPath(); c.arc(e() * w, h * e() * 0.55, 1 + e() * 4, 0, 7); c.fill(); } }).map;
      const cor = [[0xff5a8c, 2.0], [0x3ce0c0, 1.9], [0xe8a048, 1.6]].map(([c, i]) => { const m = lueur(c, i); m.emissiveMap = lamelles; m.color.set(c).multiplyScalar(0.12); m.roughness = 0.45; return m; }), CHAP = (() => { const q = PC.tour([[0.16, -0.06], [0.55, -0.12], [0.93, -0.16], [1.0, -0.12], [0.99, 0.02], [0.86, 0.3], [0.6, 0.55], [0.3, 0.68], [0, 0.72]], 22, { y: true, c: 0.02 }).geo(0), p = q.attributes.position, u = q.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = q.attributes.normal.getY(i); u.setXY(i, Math.atan2(z, x) / 6.2832 + 0.5, n < -0.2 ? 0.3 - 0.3 * Math.hypot(x, z) : 0.36 + 0.64 * Math.max(0, y) / 0.72); } return q; })(), pied = metal({ color: 0x8c8270, metalness: 0, roughness: 0.7 }, { seuil: 0.7, ox: 0x4a4034, vif: 0xa89c86, r: 0.3 });
      for (let i = 0; i < 60; i++) { const a = r() * 6.28, d = 2.1 + r() * 1.2, x = Math.cos(a) * d, z = Math.sin(a) * d - 0.3, n = gene(x, z) ? 0 : 3 + (r() * 4 | 0); for (let k = 0; k < n; k++) { const h = 0.12 + r() * 0.34, px = x + (r() - 0.5) * 0.3, pz = z + (r() - 0.5) * 0.3; const vx = (r() - 0.5) * 0.14, vz = (r() - 0.5) * 0.14, e = 0.034 + r() * 0.05; piece(PC.membre([[px - vx, -0.02, pz - vz], [px - vx * 0.7, h * 0.45, pz - vz * 0.7], [px, h, pz]], (u) => e * (0.36 - 0.17 * u + 0.12 * Math.pow(1 - u, 4)), 7, 7), pied, 0, 0, 0, g).castShadow = false; const c = maille(CHAP, cor[i % 3], px, h, pz, g); c.scale.set(e, e * (0.8 + r() * 0.5), e); c.rotation.set((r() - 0.5) * 0.5, r() * 6, (r() - 0.5) * 0.5); c.castShadow = false; } }
      meubler(g, 'grotte'); { const [mx, my, mz] = Carte.SALLES.grotte.oeuvre.p; const co = new THREE.Group(); co.position.set(mx, 0, mz); co.rotation.y = -2.47; g.add(co); s.manivelle = poser(co, 'roue', 0, my + 0.02, 0.1, 0, 0.8); s.manivelle.rotation.x = PI / 2; plan(0.6, 0.2, plaque('Manège', 'relancer', 0.6, 0.2), 0, 1.5, 0.03, 0, 0, co); s.temoin = lueur(0x58ff9a, 0.1); maille(new THREE.SphereGeometry(0.03, 12, 8), s.temoin, 0.2, 1.22, 0.06, co).castShadow = false; }
      // guirlande de fête foraine, à demi grillée
      { const pts = []; for (let i = 0; i <= 26; i++) { const a = (i / 26) * 6.283; pts.push([Math.cos(a) * 2.75, 2.5 - 0.18 * Math.abs(Math.sin(i * PI / 4)), Math.sin(a) * 2.75 - 0.1]); } tube(pts, 0.008, noir, g, 110, 4); s.guirlande = [lueur(0xffc860, 1.6), lueur(0xff6a5a, 1.4), lueur(0x7fe0ff, 1.2)]; pts.forEach((p, i) => { if (i % 4 === 3) return; maille(new THREE.SphereGeometry(0.026, 10, 8), s.guirlande[i % 3], p[0], p[1] - 0.03, p[2], g).castShadow = false; }); }
      fuite(g, 1.1, 3.4, 0.9, 0.06); fuite(g, -2.0, 3.0, 0.2, 0.06); fuite(g, 0.4, 3.5, -2.4, 0.06);
      s.maj = (t) => { s.guirlande.forEach((m, i) => { m.emissiveIntensity = (Math.sin(t * (1.1 + i * 0.3) + i * 2) > -0.6 ? 1.6 : 0.1) * (Math.sin(t * 23 + i) > 0.96 ? 0.2 : 1); }); };
      // estrade du manège
      cyl(1.25, 1.35, 0.2, T('bois', 4, 0.4), -0.5, 0.1, -1.1, g, 40); cyl(1.27, 1.27, 0.05, laiton, -0.5, 0.21, -1.1, g, 40);
      for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.28; const b = maille(new THREE.SphereGeometry(0.034, 10, 8), lueur(0xffc860, i % 3 ? 0.05 : 2.4), -0.5 + Math.cos(a) * 1.33, 0.13, -1.1 + Math.sin(a) * 1.33, g); b.castShadow = false; }
      cyl(0.03, 0.03, 0.9, laiton, -0.5, 0.66, -1.95, g);
      plancton(160, 7, 3.4, 7, g, 6, 0x8fc8e0).position.y = 1.7;
      s.nappes = [eau(12, 12, 0.06, 0.55, g, 0x145058, 0.015, 0.9)];
      s.place = V(-0.5, 0.2, -1.05);
    }

    // === 8. Grand Bassin =====================================================
    {
      const s = salle('bassin', { cam: [[-1.5, 2.7, 1.9], [2.3, 2.15, -5.6]], fov: 76, brume: 0.034, voile: 0.026, teinte: 0x063a38, hemi: [0x4fb0a4, 0x06201c, 0.8],
        cle: { p: [1, 8, -1], v: [0.4, 0, -1], c: 0x8fe8d4, i: 120, a: 0.6 }, caustiques: { p: [0, 9, 0], v: [0, 0, -1], i: 300, a: 0.95 }, second: { p: [-3.4, 8.4, -5.6], v: [0.4, 0, -2.4], c: 0x8fe8d4, i: 150, a: 0.4 }, 
        points: [[3.4, 1.75, -4.4, 0xffc27a, 9, 0.8], [-3, 1, -4, 0x2ab09c, 6], [1.6, 4.4, -4.2, 0x7fdccc, 16], [-3.6, 3.4, -7.4, 0x58c0b0, 14]] });
      const g = s.g, r = hasard(71);
      const sol = new THREE.PlaneGeometry(40, 40, 60, 60); deforme(sol, (v) => { v.z = (Tex.champ('a', (v.x + 20) * 12, (v.y + 20) * 12) - 0.5) * 1.5; });
      maille(sol, T('sable', 9, 9, { color: 0x7d8078 }), 0, 0, 0, g).rotation.x = -PI / 2;
      // gradins engloutis et colonnes
      for (let i = 0; i < 4; i++) boite(7 - i * 0.4, 0.42, 0.9, T('beton', 4, 0.6), -2.6, 0.2 + i * 0.42, -4.6 - i * 0.9, g);
      for (let i = 0; i < 4; i++) { const x = -6.6 + i * 1.75, h = i === 2 ? 1.3 : 4.6; const c = cyl(0.26, 0.3, h, T('beton', 1, 3), x, h / 2 - 0.1, -8.3, g); if (i === 2) c.rotation.z = 0.14; } boite(2.2, 0.4, 0.7, T('beton', 1, 0.3), -5.7, 4.6, -8.3, g);
      // la cabine de veille vue du dehors : un hublot éclairé et une silhouette
      const cab = new THREE.Group(); cab.position.set(3.7, 0, -5.4); cab.rotation.y = -0.55; g.add(cab);
      cyl(1.9, 2.0, 3.4, T('tole', 4, 2, { dehors: 0.8 }), 0, 1.7, -1.2, cab, 44);
      maille(new THREE.SphereGeometry(1.9, 36, 14, 0, 6.3, 0, PI / 2), T('cuivre', 4, 1, { dehors: 1 }), 0, 3.4, -1.2, cab).scale.y = 0.45;
      { const q = new THREE.Group(); q.position.z = -1.2; cab.add(q); for (const y of [0.35, 2.75, 3.38]) ceinture(q, 1.93, y); } for (let i = 0; i < 12; i++) { const a = 0.45 + i * 0.49; const m = membrure(0.11, 3.4, 0.09, Math.sin(a) * 1.93, 1.7, -1.2 + Math.cos(a) * 1.93, a, cab, { rivets: 0.24 }); m.material = fonteMer; }
      // les deux coursives qui partent de la cabine, puis le hall et la galerie des visiteurs au fond
      boyau(cab, [-1.7, 1.35, -1.5], [-13, 1.35, -1.5], { r: 1.1, sol: -0.3, halo: 0.1 }); boyau(cab, [1.7, 1.35, -1.5], [9, 1.35, -1.5], { r: 1.1, sol: -0.3 });
      batisse(g, { x0: -13, x1: -7.6, z0: -15, z1: -9.6, y0: -0.4, y1: 4.8, s: [[-12, 2.9, 1], [-10.4, 2.9, 1, 0.1], [-8.8, 2.9, 0], [-12, 1.4, 0], [-10.4, 1.4, 1], [-8.8, 1.4, 1]], e: [[-11, 2.9, 1], [-13, 2.9, 1]] });
      const hub = Tex.dessin(256, 256, (c, w, h) => {
        const q = c.createRadialGradient(w / 2, h * 0.35, 10, w / 2, h / 2, w * 0.6); q.addColorStop(0, '#ffdf9e'); q.addColorStop(0.6, '#a9662c'); q.addColorStop(1, '#2a1408');
        c.fillStyle = q; c.fillRect(0, 0, w, h); c.fillStyle = '#0a0705'; c.beginPath(); c.arc(w / 2, h * 0.5, 30, 0, 7); c.fill();
        c.beginPath(); c.moveTo(w * 0.24, h); c.quadraticCurveTo(w * 0.28, h * 0.66, w / 2, h * 0.64); c.quadraticCurveTo(w * 0.72, h * 0.66, w * 0.76, h); c.fill();
      });
      hub.emissive = new THREE.Color(0xffffff); hub.emissiveMap = hub.map; hub.emissiveIntensity = 1.2; s.hublot = hub;
      const hh = maille(new THREE.CircleGeometry(0.62, 40), hub, 0, 1.75, 0.74, cab); hh.castShadow = false;
      hublot(cab, 0, 1.75, 0.775, 0, 0.615, { k: 0.72, boulons: 18, niveau: 1, m: bronzeMer, pied: 0.09, vitre: false });
      for (let i = 0; i < 9; i++) { const b = maille(deforme(new THREE.IcosahedronGeometry(0.4 + r() * 0.8, 3), (q) => q.multiplyScalar(0.8 + Tex.champ('a', (q.x + 3) * 60 + i * 40, (q.y + q.z + 3) * 60) * 0.5)), T('roche', 1, 1), -5 + r() * 10, 0, -4.5 + r() * 4, g); b.scale.y = 0.7; }
      // l'orgue de marée : un buffet de fer, quinze tuyaux de cuivre, et Octave qui dort dessus
      {
        const q = new THREE.Group(), n = 15, ori = V(-0.64, 0.02, -3.55), ry = -0.15; q.position.copy(ori); q.rotation.y = ry; g.add(q); const cu = T('cuivre', 1, 2, { metalness: 0.72, roughness: 0.42 }), hau = (u) => 1.0 + 1.75 * Math.pow(Math.abs(u), 1.25), ray = (u) => 0.044 + 0.036 * Math.abs(u), xs = (i) => -1.16 + (i / (n - 1)) * 2.32, BY = 0.84, BZ = -0.12;
        boite(2.72, 0.8, 0.8, T('ecaille', 2.2, 0.7), 0, 0.4, -0.05, q); boite(2.84, 0.07, 0.92, cu, 0, BY - 0.02, -0.05, q); boite(2.84, 0.1, 0.92, fonte, 0, 0.05, -0.05, q); for (const x of [-1.32, -0.66, 0.66, 1.32]) boite(0.09, 0.74, 0.05, laiton, x, 0.42, 0.36, q);
        plan(0.94, 0.26, plaque('Orgue de marée', 'Kermor · 1911', 0.94, 0.26, LAITON), 0, 0.5, 0.362, 0, 0, q); for (const x of [-0.98, 0.98]) { const gr = maille(new THREE.CircleGeometry(0.2, 28), noir, x, 0.44, 0.357, q); gr.castShadow = false; tourne([[0.245, 0], [0.245, 0.012], [0.232, 0.024], [0.21, 0.026], [0.198, 0.016], [0.194, 0]], 44, laiton, x, 0.44, 0.355, q, { c: 0.003 }); for (let i = -2; i <= 2; i++) boite(0.4 * Math.sqrt(1 - (i * i) / 9), 0.018, 0.02, laiton, x, 0.44 + i * 0.066, 0.364, q); }
        const bou = []; for (let i = 0; i < n; i++) { // pied conique, bouche, corps, collerette
          const u = xs(i) / 1.16, h = hau(u), R1 = ray(u), l = new THREE.LatheGeometry([[R1 * 0.3, 0], [R1 * 0.42, 0.02], [R1, 0.2], [R1, 0.205], [R1 * 1.05, 0.21], [R1, 0.216], [R1, h - 0.03], [R1 * 1.14, h - 0.02], [R1 * 1.14, h], [R1 * 0.96, h], [R1 * 0.94, h - 0.2]].map((p) => new THREE.Vector2(p[0], p[1])), 26); maille(l, cu, xs(i), BY, BZ, q);
          const f = lueur(0xffb25a, 0.05); f.side = THREE.DoubleSide; bou.push(f); const fe = maille(new THREE.CylinderGeometry(R1 * 1.02, R1 * 1.02, 0.045, 14, 1, true, -0.75, 1.5), f, xs(i), BY + 0.262, BZ, q); fe.castShadow = false; const le = maille(new THREE.CylinderGeometry(R1 * 1.05, R1 * 1.05, 0.07, 14, 1, true, -0.8, 1.6), laiton, xs(i), BY + 0.33, BZ, q); le.scale.z = 0.9;
        }
        for (const [y, w] of [[1.42, 2.5], [2.2, 0]]) if (w) boite(w, 0.05, 0.03, cu, 0, y, BZ - 0.09, q); for (const c of [-1, 1]) { boite(0.1, 2.3, 0.12, cu, c * 1.3, BY + 1.12, BZ, q); maille(new THREE.SphereGeometry(0.1, 20, 14), laiton, c * 1.3, BY + 2.36, BZ, q); }
        for (const [nm, x, y, z, e] of [['corailrose', -1.42, 0, 0.35, 0.7], ['corailbranche', 1.45, 0, 0.3, 0.8], ['corailcerveau', 1.2, 0.82, 0.2, 0.42], ['corailrose', -1.18, 0.84, 0.18, 0.34]]) poser(q, nm, x, y, z, x * 3, e);
        tuyau(q, [[1.36, 0.3, -0.1], [1.9, 0.08, 0.2], [2.7, 0.06, 0.15], [3.3, 0.4, -0.6]], 0.05, noir); // l'air vient de la cabine
        const M = `float i = floor(h.x * ${n}.); float u = i / ${(n - 1).toFixed(1)} * 2. - 1.; float y0 = ${BY.toFixed(2)} + 1. + 1.75 * pow(abs(u), 1.25);`;
        const bu = gerbe(q, 150, 0, 0, 0, { c: 0xb8f0e2, duree: 4.2, bulle: true, taille: '(7. + 15. * position.z) * (.6 + .7 * a)', voile: '.7 * smoothstep(0., .03, a) * smoothstep(1., .85, a)', pos: `${M} return vec3(u * 1.16 + sin(a * 19. + h.y * 40.) * .07 * a, y0 + a * 3.6, ${BZ.toFixed(2)} + cos(a * 15. + h.z * 50.) * .07 * a);` });
        const loc = (i) => { const u = xs(i) / 1.16; return [xs(i), BZ - 0.3, ray(u), 0.02, Math.min(1.25, hau(u) - 0.25)]; };
        // chant : le tuyau qui sonne ; k : le souffle qui reste
        s.orgue = { p: ori.clone().add(V(Math.sin(ry) * 0.3, BY + 0.02, Math.cos(ry) * 0.3)), ry, tuyaux: [[12, 1.5], [10, 1.6], [8, 1.7], [6, 1.7], [4, 1.6], [2, 1.5]].map(([i, t]) => [...loc(i), t]), lum: V(-0.85, 1.6, -2.55), jouer(k, note, dt) { bu.userData.u.k.value += ((k > 0 ? 0.25 + 0.75 * k : 0) - bu.userData.u.k.value) * Math.min(1, dt * 2); bou.forEach((f, i) => { f.emissiveIntensity = Math.max(0.04 + 0.35 * k, f.emissiveIntensity - dt * 7); if (i === note) f.emissiveIntensity = 6; }); } };
      }
      const k1 = kelp(g, 26, -6.4, -4.2, -4.5, 1.4, 4.2, -0.2), k2 = kelp(g, 12, -0.6, 1.5, -7.0, -5.7, 4.2, -0.2), pf = banc(g, 60, (t) => [Math.sin(t * 0.12) * 3.6, 3.5 + Math.sin(t * 0.19) * 0.6, -3.4 + Math.cos(t * 0.1) * 1.8], 1.5, 1.3), rq = passant(g, 'requin', 'requin', (t) => [Math.sin(t * 0.075) * 5.4, 3.3 + Math.sin(t * 0.11) * 0.8, -4.4 + Math.cos(t * 0.075) * 1.9], 1), ra = passant(g, 'raie', 'raie', (t) => [Math.cos(t * 0.09) * 4.6, 1.5 + Math.sin(t * 0.17) * 0.5, -1.7 + Math.sin(t * 0.09) * 2.2], 1);
      for (const [n, x, y, z, ry, e] of [['rocher', -3.0, -0.3, -2.3, 0.5, 1], ['canon', 0.9, -0.15, -1.2, 2.2, 0.8], ['coffre', -0.7, 0.05, 0.3, 0.6, 1], ['corailcerveau', 1.9, 0, 0.2, 0, 1.4], ['corailbranche', -2.6, 0.1, -0.3, 0, 1.5], ['corailrose', 2.5, 0, -1.9, 0, 1.3], ['eboulis', 3.2, -0.1, -0.3, 1, 1]]) poser(g, n, x, y, z, ry, e);
      bulles(g, -0.7, 0.3, 0.3, 6, 50); bulles(g, 3.4, 0, -3.6, 7, 40);
      for (let i = 0; i < 6; i++) { const c = cone(7, 0.55 + r() * 0.7, 0x8fe8d4, -3 + i * 1.3, 7.2, -3 + r() * 3, g, 0.055); c.rotation.z = 0.16; c.rotation.x = -0.1; }
      plancton(520, 11, 6, 11, g, 10).position.set(0, 2.8, -1);
      s.maj = (t) => { k1(t); k2(t); pf(t); rq(t); ra(t); };
      s.places = [V(-0.9, 5.0, -5.6), V(0.1, 3.3, -3.0), V(1.7, 2.6, -2.6)];
    }

    // === 9. La remontée : du hall, au fond, jusqu'à la jetée ==================
    // Un caisson de fer, deux volées de marches, et sur les murs le niveau de la mer.
    {
      const H = 9.3, MER = 5.2, NIV = 6.4, { h: HV, z: ZV, marches: NM } = Carte.SALLES.puits.volee, r = hasard(203);
      const s = salle('puits', { brume: 0.07, nappe: 1.1, teinte: 0x04120f, hemi: [0x3a5e58, 0x0a100e, 0.42], cam: [[1.3, 8.7, 4.2], [-0.2, 3, -3]],
        cle: { p: [0.4, 9.05, -0.7], v: [-0.15, 0, 0.9], c: 0xa9cfe6, i: 85, a: 0.6 },
        points: [[0.95, 2.25, 3.4, 0xffc27a, 3.6, 1, [1.6, 2.36, 3.3]], [0, 6.0, -3.8, 0xffc27a, 4.4, 1, [0, 6.12, -4.42]], [-0.95, 8.4, 3.2, 0xffc27a, 3.6, 1, [-1.6, 8.5, 3.1]]] });
      const g = s.g, tl = T('tole', 4, 4), tb = T('tole', 1.6, 4), ro = T('rouille', 1, 6, { metalness: 0.4 }), cu = T('cuivre', 1, 6, { metalness: 0.7 }), gr = T('plancher', 1.2, 0.3, { metalness: 0.35 });
      plan(3.5, 9.2, T('beton', 1.6, 4), 0, 0, 0, -PI / 2, 0, g); plan(3.5, 9.2, T('tole', 1.6, 4), 0, H, 0, PI / 2, 0, g);
      for (const c of [-1, 1]) plan(9.2, H, tl, c * 1.75, H / 2, 0, 0, -c * PI / 2, g); plan(3.5, H, tb, 0, H / 2, -4.6, 0, 0, g);
      { const b = pan(3.5, NIV, T('tole', 1.6, 2.8), [[-0.9, PW, PH]]); b.position.set(0, NIV / 2, 4.6); b.rotation.y = PI; g.add(b); const h = pan(3.5, H - NIV, T('tole', 1.6, 1.3), [[0.9, PW, PH]]); h.position.set(0, (H + NIV) / 2, 4.6); h.rotation.y = PI; g.add(h); }
      // ceintures, membrures et rivets
      const lr = []; for (let i = 0; i < 7; i++) { const y = 1.15 + i * 1.2; for (const c of [-1, 1]) { boite(0.05, 0.11, 9.2, fonte, c * 1.725, y, 0, g); for (let k = 0; k < 38; k++) lr.push([c * 1.7, y, -4.45 + k * 0.24, -c, 0, 0, 0.014]); } boite(3.5, 0.11, 0.05, fonte, 0, y, -4.575, g); for (let k = 0; k < 15; k++) lr.push([-1.62 + k * 0.231, y, -4.55, 0, 0, 1, 0.014]); }
      semer(g, ['rivet', 0], fonte, lr); for (const c of [-1, 1]) for (const z of [-2.3, 0, 2.3]) membrure(0.1, H, 0.1, c * 1.75, H / 2, z, -c * PI / 2, g);
      // les deux volées : marches de tôle striée, nez de laiton, limons
      const dh = HV / NM, dz = (2 * ZV) / NM, pente = Math.atan(HV / (2 * ZV)), LG = Math.hypot(HV, 2 * ZV);
      for (const [x, c, y0] of [[0.9, -1, 0], [-0.9, 1, HV]]) {
        for (let i = 0; i < NM; i++) { const y = y0 + (i + 1) * dh, z = c * (-ZV + (i + 0.5) * dz); boite(1.6, 0.04, dz + 0.03, gr, x, y - 0.02, z, g); boite(1.6, dh, 0.02, fonte, x, y - dh / 2, z - c * dz / 2, g); boite(1.6, 0.014, 0.035, laiton, x, y + 0.002, z - c * (dz / 2 - 0.01), g); }
        for (const d of [-0.8, 0.8]) { const l = boite(0.05, 0.34, LG, fonte, x + d, y0 + HV / 2 - 0.04, 0, g); l.rotation.x = -c * pente; } const q = boite(1.6, 0.02, LG, T('tole', 0.8, 3), x, y0 + HV / 2 - 0.24, 0, g); q.rotation.x = -c * pente;
      }
      boite(3.5, 0.14, 4.6 - ZV, T('plancher', 2.4, 1.4, { metalness: 0.35 }), 0, HV - 0.07, -(4.6 + ZV) / 2, g); boite(1.72, 0.14, 4.6 - ZV, T('plancher', 1.2, 1.4, { metalness: 0.35 }), -0.89, NIV - 0.07, (4.6 + ZV) / 2, g);
      for (const x of [-1.2, 0, 1.2]) boite(0.09, 0.16, 4.6 - ZV, fonte, x, HV - 0.21, -(4.6 + ZV) / 2, g); boite(0.12, HV, 0.12, fonte, 0, HV / 2, -ZV - 0.02, g); boite(0.12, NIV, 0.12, fonte, 0, NIV / 2, ZV + 0.02, g); boite(0.12, NIV, 0.12, fonte, -0.02, NIV / 2, 4.5, g);
      // garde-corps du milieu, mains courantes des murs
      const lisse2 = (x, pts, m, e) => { for (const y of [0.98, 0.52]) for (let i = 1; i < pts.length; i++) if (m !== laiton || y > 0.9) segment(V(x, pts[i - 1][0] + y, pts[i - 1][1]), V(x, pts[i][0] + y, pts[i][1]), e, e, m, g, 8); };
      const A = [[0, 4.5], [0, ZV], [HV, -ZV]], B = [[HV, -ZV], [NIV, ZV], [NIV, 4.5]]; lisse2(0.045, A, rouilleF(), 0.02); lisse2(-0.045, B, rouilleF(), 0.02); lisse2(1.66, [[0, 3.2], [0, ZV], [HV, -ZV], [HV, -3.4]], laiton, 0.017); lisse2(-1.66, [[HV, -3.4], [HV, -ZV], [NIV, ZV], [NIV, 2.75]], laiton, 0.017);
      for (let i = 0; i <= 6; i++) { const z = ZV - (i / 6) * 2 * ZV, a = (i / 6) * HV; cyl(0.018, 0.018, 1.0, rouilleF(), 0.045, a + 0.49, z, g, 8); cyl(0.018, 0.018, 1.0, rouilleF(), -0.045, NIV - a + 0.49, z, g, 8); }
      function rouilleF() { return ro; }
      // le niveau de la mer : un filet bleu tout autour, une échelle graduée, deux plaques
      { const bl = new THREE.MeshStandardMaterial({ color: 0x1f5f86, roughness: 0.35 }); for (const c of [-1, 1]) boite(0.012, 0.08, 9.2, bl, c * 1.744, MER, 0, g); boite(3.5, 0.08, 0.012, bl, 0, MER, -4.594, g); for (const [x, z] of [[-1.695, -2.25], [1.695, -2.6]]) plan(1.25, 0.27, plaque('Niveau de la mer', 'pleine mer de vive-eau', 1.25, 0.27), x, MER + 0.26, z, 0, -Math.sign(x) * PI / 2, g).castShadow = false; }
      { const e = Tex.dessin(96, 1024, (c, w, h) => { c.fillStyle = '#e4dfc8'; c.fillRect(0, 0, w, h); const m = h / 6; c.fillStyle = '#16323a'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.font = '700 40px Barlow, sans-serif'; for (let i = 0; i < 60; i++) { const y = h - ((i + 0.5) / 10) * m; if (i % 2 === 0) c.fillRect(0, y - m / 20, i % 10 === 0 ? 40 : 26, m / 10); } for (let i = 0; i <= 5; i++) { const v = i - 2, y = h - (i + 0.2 - 0) * m; if (y < 20) continue; c.fillStyle = v === 0 ? '#1f5f86' : '#16323a'; c.fillText((v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v), 46, y); } for (let i = 0; i < 8; i++) { const x = Math.random() * w, q = c.createLinearGradient(0, 0, 0, h); q.addColorStop(0, 'rgba(110,56,24,0)'); q.addColorStop(1, 'rgba(110,56,24,.5)'); c.fillStyle = q; c.fillRect(x, 0, 3 + Math.random() * 8, h); } }); plan(0.4, 6, e, 0.78, MER - 2.2 + 3, -4.54, 0, 0, g).castShadow = false; }
      plan(0.95, 0.3, plaque('Jetée', '34 marches', 0.95, 0.3), 1.69, 1.72, 2.72, 0, -PI / 2, g).castShadow = false; plan(0.95, 0.3, plaque('Hall', 'sol glissant', 0.95, 0.3), -1.69, 8.0, 2.4, 0, PI / 2, g).castShadow = false;
      // hublots : sous la mer en bas, à fleur d'eau au milieu, à l'air libre en haut
      s.mer = { value: MER };
      const air = new THREE.ShaderMaterial({ uniforms: { t: eauU.t, mer: s.mer }, vertexShader: 'varying vec2 u; varying vec3 w; void main(){ u = uv; vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
        fragmentShader: `uniform float t, mer; varying vec2 u; varying vec3 w; float h(vec2 p){ return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
          void main(){ float x = w.x + w.z, s = mer + .035 * sin(x * 7. + t * 1.7) + .02 * sin(x * 17. - t * 2.6), d = s - w.y, r = 0.; for (float i = 0.; i < 4.; i++) r += pow(.5 + .5 * sin((x + w.y * .3) * (7. + i * 4.) + i * 2.1 + t * (.14 + i * .05)), 6.);
            vec3 mer3 = mix(vec3(.004, .030, .034), vec3(.035, .20, .19), exp(-max(d, 0.) * .55)) + vec3(.02, .13, .12) * r * .5 * exp(-max(d, 0.) * .45);
            float e = pow(max(0., sin(t * .55 + 1.)), 40.); vec3 ciel = mix(vec3(.010, .020, .032), vec3(.045, .085, .10), exp(-max(-d, 0.) * 1.6)) + vec3(.6, .5, .32) * e * .5; vec2 q = floor(w.zy * 60. + w.x * 60.); ciel += vec3(.7, .85, .9) * step(.992, h(q)) * .6;
            vec3 c = mix(ciel, mer3, smoothstep(-.012, .012, d)); c += vec3(.25, .4, .4) * exp(-abs(d) * 70.) * .5; gl_FragColor = vec4(c * 1.15 * smoothstep(.5, .42, length(u - .5)), 1.); }` });
      for (const [x, y, z, a] of [[1.75, 2.95, 0.95, -PI / 2], [1.75, 4.15, -1.25, -PI / 2], [-0.98, 5.35, -4.6, 0], [-1.75, 5.35, -1.1, PI / 2], [-1.75, 7.75, 1.2, PI / 2]]) {
        const q = new THREE.Group(); q.position.set(x, y, z); q.rotation.y = a; g.add(q); hublot(q, 0, 0, 0.03, 0, 0.335, { k: 0.42, boulons: 10, niveau: 1, charniere: true, pied: 0.03 }); const f = maille(new THREE.CircleGeometry(0.345, 36), air, 0, 0, 0.004, q); f.castShadow = f.receiveShadow = false; const v = maille(new THREE.CircleGeometry(0.33, 36), verre, 0, 0, 0.011, q); v.castShadow = false;
        for (const c of [-0.32, 0.05, 0.3]) coulure(q, c, -Math.sqrt(0.2 - c * c), 0.004, 0, 0.13, 0.5);
      }
      // colonnes montantes et câbles ; au plafond, la verrière
      tuyau(g, [[-1.56, 0, -4.38], [-1.56, 3.0, -4.38], [-1.56, 8.9, -4.38], [-1.56, 8.9, 2.0]], 0.11, ro); tuyau(g, [[-1.3, 0, -4.44], [-1.3, 9.2, -4.44]], 0.055, cu); tuyau(g, [[1.6, 8.7, -4.4], [1.6, 8.7, 4.5]], 0.07, ro);
      for (let k = 0; k < 3; k++) { const pts = []; for (let i = 0; i <= 16; i++) pts.push([1.66 - k * 0.035, 8.45 - 0.07 * Math.abs(Math.sin(i * PI / 2 + k)), -4.4 + i * 0.55]); tube(pts, 0.012, noir, g, 60, 5); }
      { const vz = -0.7, vx = 0.4; maille(new THREE.CircleGeometry(0.62, 36), lueur(0x86b4cc, 0.45), vx, H - 0.012, vz, g).rotation.x = PI / 2; { const c = tourne([[0.74, 0], [0.74, 0.025], [0.7, 0.04], [0.63, 0.05], [0.6, 0.03], [0.6, 0]], 56, fonte, vx, H, vz, g, { c: 0.005 }); c.rotation.x = PI / 2; const l = []; for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.2832; l.push([vx + Math.cos(a) * 0.68, H - 0.043, vz + Math.sin(a) * 0.68, 0, -1, 0, 0.034, i]); } semer(g, ['boulon', 1], laiton, l); } for (const a of [0, PI / 2]) { const b = boite(1.24, 0.035, 0.04, fonte, vx, H - 0.04, vz, g); b.rotation.y = a; b.castShadow = false; } }
      // lampes d'escalier
      for (const [x, y, z, a, bx, bz] of [[1.72, 2.36, 3.3, -PI / 2, -0.12, 0], [0, 6.12, -4.56, 0, 0, 0.14], [-1.72, 8.5, 3.1, PI / 2, 0.12, 0]]) { poser(g, 'applique', x, y, z, a); maille(new THREE.SphereGeometry(0.05, 12, 8), lueur(0xffc27a, 4), x + bx, y, z + bz, g).castShadow = false; }
      // sous la seconde volée, le fond du puits : c'est là que l'eau s'amasse
      poser(g, 'tonneau', -0.95, 0, 1.4, 0.5, 0.95); poser(g, 'bidon', -1.25, 0, -0.4, 1.2, 1); poser(g, 'pneu', -0.7, 0, 3.6, 0.4, 0.8);
      meubler(g, 'puits'); fuite(g, 0.55, 5.6, -4.2, HV); fuite(g, -1.35, 8.9, 0.5, HV + (HV * (0.5 + ZV)) / (2 * ZV)); fuite(g, 1.3, 8.7, 3.7, 0);
      s.nappes = [eau(3.5, 9.2, 0.03, 0.5, g, 0, 0.012, 0.7)]; s.place = V(0.9, 0, 3.4);
    }

    // === 10. La jetée : la mer, le phare et le ciel ============================
    {
      const s = salle('jetee', { contact: 0.6, voile: 0.0055, portee: 60, lointaine: true, nappe: 2.6, nappeSol: 0.2, cam: [[-3.2, 4.3, 9.5], [3.2, 2.6, -20]], fov: 58, brume: 0.0009, teinte: 0x0a1c20, hemi: [0x5a8a96, 0x0a1416, 0.5], loin: 1500, 
        cle: { p: [42, 46, -60], v: [0, 0, -12], c: 0xb8dcec, i: 1.5, a: 0.42, d: 0, loin: 170 }, points: [] });
      const g = s.g, r = hasard(97);
      s.dome = new THREE.Mesh(new THREE.SphereGeometry(1200, 48, 32), Nuances.domeMat()); s.dome.frustumCulled = false; s.dome.renderOrder = -5; g.add(s.dome);
      // grille polaire : fine près de la caméra, lâche au large
      const po = [], ix = [], NA = 480, NR = 160;
      for (let i = 0; i <= NR; i++) { const R = 1.2 + 1100 * Math.pow(i / NR, 3.4); for (let j = 0; j <= NA; j++) { const a = -PI * 1.5 + (j / NA) * PI * 2; po.push(-3.2 + Math.cos(a) * R, 0, 12 + Math.sin(a) * R); } }
      for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + NA + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
      const og = new THREE.BufferGeometry(); og.setAttribute('position', new THREE.Float32BufferAttribute(po, 3)); og.setIndex(ix);
      s.mer = new THREE.Mesh(og, Nuances.oceanMat()); s.mer.material.side = THREE.DoubleSide; s.mer.frustumCulled = false; g.add(s.mer);
      // jetée de pierre, bornes et garde-corps
      const pierre = T('beton', 2, 2), rouille = T('rouille', 1, 2, { metalness: 0.4 });
      for (let i = 0; i < 12; i++) { const z = 7 - i * 2.35, x = Math.sin(i * 0.23) * 0.5; const b = boite(2.6, 3.4, 2.28, pierre, x, -0.5 + (r() - 0.5) * 0.07, z, g); b.rotation.y = (r() - 0.5) * 0.03; if (i < 11) { cyl(0.035, 0.04, 1.05, rouille, x + 1.16, 1.7, z, g, 8); segment(V(x + 1.16, 2.18, z + 1.15), V(x + 1.16, 2.16, z - 1.15), 0.022, 0.022, rouille, g, 6); } if (i % 4 === 1) cyl(0.16, 0.2, 0.42, fonte, x - 1.0, 1.4, z, g, 14); }
      const roc = (x, y, z, t, k) => { const m = maille(deforme(new THREE.IcosahedronGeometry(t, 4), (q) => q.multiplyScalar(0.72 + Tex.champ('a', (q.x / t + 3) * 70 + k * 41, ((q.y + q.z) / t + 3) * 70) * 0.62)), T('roche', 2, 2), x, y, z, g); m.scale.y = 0.62; return m; };
      for (let i = 0; i < 18; i++) roc((i % 2 ? 2.4 : -2.7) + (r() - 0.5) * 2, -1.6 + r() * 0.5, 4 - i * 1.6, 0.8 + r() * 0.9, i);
      for (let i = 0; i < 9; i++) roc(-22 + r() * 40, -2.6, -34 - r() * 26, 2 + r() * 2.6, i + 30);
      // l'îlot et son phare
      for (let i = 0; i < 7; i++) roc(19 + (r() - 0.5) * 11, -1.2, -66 + (r() - 0.5) * 9, 3.4 + r() * 3, i + 60);
      cyl(1.25, 1.9, 15, T('carreaux', 3, 5), 19, 8.2, -66, g, 28); for (const y of [5.5, 11]) cyl(1.36 + (11 - y) * 0.045, 1.46 + (11 - y) * 0.045, 2.1, new THREE.MeshStandardMaterial({ color: 0x8a2f22, roughness: 0.8 }), 19, y, -66, g, 28);
      cyl(1.75, 1.6, 0.35, fonte, 19, 15.8, -66, g, 28); s.lanterne = lueur(0xffd890, 9); cyl(0.95, 0.95, 1.6, s.lanterne, 19, 16.8, -66, g, 20).castShadow = false; const dô = maille(new THREE.SphereGeometry(1.15, 22, 12, 0, 6.3, 0, PI / 2), fonte, 19, 17.6, -66, g); dô.castShadow = true;
      s.faisceau = new THREE.Group(); s.faisceau.position.set(19, 16.8, -66); g.add(s.faisceau);
      for (const c of [-1, 1]) { const q = cone(130, 7.5, 0xffe2a8, 0, 0, 0, s.faisceau, 0.2); q.rotation.z = (c * PI) / 2; }
      // l'océanarium, à demi noyé
      const oc = new THREE.Group(); oc.position.set(-21, 0, -40); oc.rotation.y = 0.35; g.add(oc);
      const mur2 = T('tole', 5, 2); maille(new THREE.CylinderGeometry(7, 7.4, 7, 40), mur2, 0, 1.6, 0, oc); maille(new THREE.SphereGeometry(7, 40, 16, 0, 6.3, 0, PI / 2), T('cuivre', 6, 2, { metalness: 0.6 }), 0, 5.1, 0, oc).scale.y = 0.55; boite(12, 5, 6, mur2, 10, 0.9, 1.5, oc); cyl(0.3, 0.36, 5, fonte, 0, 10, 0, oc, 10);
      s.fenetres = lueur(0xffb85c, 2.6); for (let i = 0; i < 7; i++) { const a = 0.2 + i * 0.42, f = maille(new THREE.CircleGeometry(0.5, 20), i % 3 === 1 ? noir : s.fenetres, Math.cos(a) * 7.28, 3.2, Math.sin(a) * 7.28, oc); f.rotation.y = PI / 2 - a; f.castShadow = false; }
      for (let i = 0; i < 5; i++) { const f = maille(new THREE.CircleGeometry(0.42, 20), i % 2 ? noir : s.fenetres, 5.6 + i * 2, 2.1, 4.53, oc); f.castShadow = false; }
      // l'édicule d'accès : le haut du puits, posé sur son caisson au bout de la jetée
      // (caché pour la caméra et la fin, qui regardent depuis cet endroit)
      s.facade = new THREE.Group(); g.add(s.facade); {
        const f = s.facade, cx = -0.9, Z = 7.9, LG = 10.6, HA = 3.5, y0 = 1.2, zc = Z + LG / 2, tl = T('tole', 1.6, 1.3), tc = T('tole', 4, 1.3), mur = pan(4.2, HA, tl, [[cx, PW, PH]]);
        mur.position.set(cx, y0 + HA / 2, Z); mur.rotation.y = PI; f.add(mur); for (const c of [-1, 1]) plan(LG, HA, tc, cx + c * 2.1, y0 + HA / 2, zc, 0, c * PI / 2, f); plan(4.2, HA, tl, cx, y0 + HA / 2, Z + LG, 0, 0, f);
        for (const c of [-1, 1]) { for (let i = 0; i < 7; i++) membrure(0.12, HA, 0.12, cx + c * 2.1, y0 + HA / 2, Z + 0.1 + i * (LG - 0.2) / 6, c * PI / 2, f); boite(0.22, 0.16, LG + 0.4, fonte, cx + c * 2.18, y0 + HA, zc, f); boite(0.24, HA, 0.12, fonte, cx + c * 2.02, y0 + HA / 2, Z - 0.04, f); boite(0.16, 0.12, LG, fonte, cx + c * 2.14, y0 + 1.15, zc, f); }
        boite(4.6, 0.18, 0.34, fonte, cx, y0 + HA, Z - 0.05, f); boite(4.3, 0.1, 0.1, laiton, cx, y0 + HA - 0.16, Z - 0.1, f);
        // toit en berceau, verrière et manches à air
        const to = new THREE.CylinderGeometry(2.3, 2.3, LG + 0.3, 40, 1, true, PI / 2, PI); to.scale(1, 1, 0.42); const cu = maille(to, T('cuivre', 5, 3, { metalness: 0.5, side: THREE.DoubleSide }), cx, y0 + HA + 0.06, zc, f); cu.rotation.x = PI / 2;
        const fr = new THREE.CircleGeometry(2.24, 36, 0, PI); fr.scale(1, 0.42, 1); for (const [z, a] of [[Z - 0.02, PI], [Z + LG + 0.02, 0]]) maille(fr, tl, cx, y0 + HA + 0.06, z, f).rotation.y = a;
        for (let i = 0; i < 5; i++) { const a = tourne([[2.29, -0.05], [2.33, -0.05], [2.35, -0.03], [2.35, 0.03], [2.33, 0.05], [2.29, 0.05]], 44, fonte, cx, y0 + HA + 0.06, Z + 0.05 + i * (LG - 0.1) / 4, f, { a0: 0, a1: PI, c: 0.006 }); a.scale.y = 0.42; }
        cyl(0.62, 0.66, 0.42, fonte, cx, y0 + HA + 1.05, Z + 5.2, f, 28); cyl(0.55, 0.55, 0.3, lueur(0x9fd8e0, 0.5), cx, y0 + HA + 1.36, Z + 5.2, f, 28); maille(new THREE.SphereGeometry(0.6, 28, 10, 0, 6.3, 0, PI / 2), fonte, cx, y0 + HA + 1.5, Z + 5.2, f).scale.y = 0.4;
        for (const [x, z] of [[cx + 1.2, Z + 1.5], [cx - 1.25, Z + 8.4]]) { tuyau(f, [[x, y0 + HA + 0.4, z], [x, y0 + HA + 1.7, z], [x, y0 + HA + 1.95, z - 0.3]], 0.17, T('rouille', 1, 2, { metalness: 0.4 })); const m = maille(new THREE.CylinderGeometry(0.36, 0.18, 0.4, 24, 1, true), T('rouille', 1, 1, { metalness: 0.4, side: THREE.DoubleSide }), x, y0 + HA + 2.02, z - 0.46, f); m.rotation.x = -PI / 2 + 0.3; }
        // hublots des côtés, éclairés du dedans
        const feu = lueur(0xffb85c, 1.5); for (const c of [-1, 1]) for (const z of [2.2, 5.3, 8.4]) { const d = maille(new THREE.CircleGeometry(0.36, 28), z === 5.3 && c > 0 ? noir : feu, cx + c * 2.115, y0 + 1.95, Z + z, f); d.rotation.y = c * PI / 2; d.castShadow = false; hublot(f, cx + c * 2.14, y0 + 1.95, Z + z, c * PI / 2, 0.35, { k: 0.42, boulons: 10, niveau: 1, m: bronzeMer, pied: 0.04, vitre: false }); }
        // auvent, enseigne, fanal
        boite(1.9, 0.09, 1.0, fonte, 0, 3.66, Z - 0.5, f); for (const c of [-1, 1]) segment(V(c * 0.86, 3.62, Z - 0.94), V(c * 0.86, 4.35, Z - 0.03), 0.016, 0.016, fonte, f, 6);
        const lp = poser(f, 'applique', 0.95, 3.0, 7.84, PI); lp.castShadow = false; s.fanal = lueur(0xffc27a, 5); maille(new THREE.SphereGeometry(0.06, 12, 8), s.fanal, 0.95, 3.0, 7.74, f).castShadow = false;
        plan(2.7, 0.62, plaque('Océanarium de Kermor', 'descente au hall', 2.7, 0.62), cx, 4.15, Z - 0.075, 0, PI, f).castShadow = false;
        // le caisson plonge sous l'eau ; un quai élargit la jetée devant la porte
        boite(4.9, 7, LG + 0.5, T('beton', 3, 2), cx, y0 - 3.52, zc + 0.1, f); boite(4.9, 0.62, 2.7, pierre, cx, y0 - 0.325, Z - 1.4, f); boite(4.5, 5, 2.3, T('beton', 2, 2), cx, -2.0, Z - 1.4, f);
        const po2 = [[cx - 2.3, Z - 0.25], [cx - 2.3, Z - 1.4], [cx - 2.3, Z - 2.6], [cx - 1.0, Z - 2.6]]; po2.forEach(([x, z], i) => { cyl(0.035, 0.04, 1.05, rouille, x, 1.7, z, f, 8); if (i) for (const y of [2.18, 1.75]) segment(V(x, y, z), V(po2[i - 1][0], y, po2[i - 1][1]), 0.02, 0.02, rouille, f, 6); });
        for (const c of [-1, 1]) segment(V(cx - 2.52, 1.9, Z - 1.4 + c * 0.2), V(cx - 2.52, -3, Z - 1.4 + c * 0.2), 0.022, 0.022, rouille, f, 6); for (let i = 0; i < 11; i++) segment(V(cx - 2.52, 1.2 - i * 0.36, Z - 1.6), V(cx - 2.52, 1.2 - i * 0.36, Z - 1.2), 0.016, 0.016, rouille, f, 6);
        // la coupole du hall affleure à côté, éclairée par en dessous
        const vitreSale = Tex.dessin(1024, 256, (c, w, h) => { const e = hasard(271), q = c.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#d8d8d8'); q.addColorStop(0.6, '#8a8a8a'); q.addColorStop(1, '#2a2a2a'); c.fillStyle = q; c.fillRect(0, 0, w, h); for (let i = 0; i < 24; i++) for (let j = 0; j < 4; j++) { c.fillStyle = `rgba(0,0,0,${e() * 0.42})`; c.fillRect((i * w) / 24, (j * h) / 4, w / 24, h / 4); } for (let i = 0; i < 500; i++) { c.fillStyle = `rgba(0,0,0,${e() * 0.2})`; c.beginPath(); c.ellipse(e() * w, e() * h, 2 + e() * 16, 2 + e() * 12, 0, 0, 7); c.fill(); } for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(0,0,0,${0.1 + e() * 0.2})`; c.fillRect(e() * w, e() * h * 0.7, 1 + e() * 5, 30 + e() * 120); } }).map;
        const co = new THREE.Group(); co.position.set(-9.6, -1.5, 13.5); f.add(co); cyl(4.6, 4.9, 1.6, T('beton', 6, 1), 0, -0.3, 0, co, 44); cyl(4.45, 4.45, 0.3, fonte, 0, 0.6, 0, co, 44);
        const vr = maille(new THREE.SphereGeometry(4.3, 44, 14, 0, 6.3, 0, PI / 2), new THREE.MeshStandardMaterial({ color: 0x173c38, emissive: 0x2f9a86, emissiveIntensity: 0.5, roughness: 0.16, metalness: 0.2, emissiveMap: vitreSale }), 0, 0.65, 0, co); vr.scale.y = 0.5; vr.castShadow = false;
        for (let i = 0; i < 6; i++) { const a = new THREE.TorusGeometry(4.33, 0.06, 8, 40, PI); a.scale(1, 0.5, 1); maille(a, fonte, 0, 0.66, 0, co).rotation.y = i * PI / 6; } for (const [R, y] of [[3.72, 1.09 + 0.65], [2.15, 1.87 + 0.65]]) maille(new THREE.TorusGeometry(R, 0.05, 8, 50), fonte, 0, y, 0, co).rotation.x = PI / 2; cyl(0.5, 0.6, 0.4, fonte, 0, 2.9, 0, co, 20);
        meubler(f, 'jetee', (x) => x === -0.95);
      }
      meubler(g, 'jetee', (x) => x !== -0.95);
      // mouettes de papier découpé
      const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.16, 0, 0, -0.2, 0.75, 0.16, -0.06, 0, 0, 0.16, -0.75, 0.16, -0.06, 0, 0, -0.2], 3)); ge.computeVertexNormals();
      s.oiseaux = []; for (let i = 0; i < 9; i++) { const o = new THREE.Mesh(ge, new THREE.MeshBasicMaterial({ color: 0x1b2526, side: THREE.DoubleSide })); g.add(o); s.oiseaux.push(o); }
      // p : avancement de la marée (0 pleine mer, 1 basse mer) ; aube : 0..1
      s.regler = (t, p, aube) => {
        s.mer.position.y = 0.15 - p * 1.55; const e = -0.42 + 0.3 * Math.pow(p, 3) + aube * 0.27, a = -1.42; Nuances.ciel.u.soleil.value.set(Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a));
        Nuances.ciel.u.fLune.value = 0.5 * (1 - aube * 0.8);
        const th = t * 0.55; s.faisceau.rotation.y = -th; s.faisceau.visible = aube < 0.75; const u = s.mer.material.uniforms; u.phare.value.set(Math.cos(th), Math.sin(th), aube < 0.75 ? 2.2 : 0, 0); u.posPhare.value.set(19, 0, -66);
        s.lanterne.emissiveIntensity = aube < 0.75 ? 5 + 9 * Math.pow(Math.abs(Math.cos(th - 1.95)), 60) : 0.3; s.fenetres.emissiveIntensity = 2.6 * (1 - aube);
        s.oiseaux.forEach((o, i) => { const q = t * 0.16 + i * 0.7, R = 13 + (i % 4) * 3; o.position.set(4 + Math.cos(q) * R, 8 + (i % 3) * 1.6 + Math.sin(t * 0.4 + i) * 0.6, -26 + Math.sin(q) * R); o.rotation.set(0, -q, 0.3); o.scale.set(1, 0.4 + 2.2 * Math.sin(t * 6 + i * 2), 1); });
      };
    }

    // === La cabine de veille =================================================
    const C = cabine();
    function cabine() {
      const L = 3.4, ZA = -2.2, ZB = 3.6, ZM = (ZA + ZB) / 2, ZP = -0.45, h = 2.7, PZ = ZB - ZA;
      const s = salle('cabine', { cam: [[0, 1.6, 1.4], [0, 1.5, -2]], fov: 72, brume: 0.026, voile: 0.022, nappe: 0.5, teinte: 0x031010, hemi: [0x3a6a62, 0x0c1210, 0.35],
        cle: { p: [0.1, 2.36, 0.5], v: [0.1, 0, 0.5], c: 0xffc88a, i: 52, a: 1.42 },
        second: { p: [-L - 0.22, 2.3, ZP], v: [-L - 3.1, 0.5, ZP], c: 0xe6f0d6, i: 0, a: 0.72 }, caustiques: { p: [0.2, 8.5, -6.7], v: [0.2, -0.5, -6.5], i: 210, a: 0.43 }, points: [[-L - 1.3, 2.0, ZP, 0xe6f0cf, 0], [L + 1.1, 1.7, ZP, 0xffd487, 0], [0, 1.6, -3.4, 0x2fb8a6, 3.4]] });
      const g = s.g, met = (n, x, y, z, ry, p, extra) => { const o = Modeles.creer(n, extra).objet; o.position.set(x, y, z); o.rotation.y = ry || 0; (p || g).add(o); return o; };
      Object.assign(s, { L, ZA, ZB, ZP, h });
      plan(2 * L, PZ, T('plancher', 4, 3.4, { metalness: 0.35, envMapIntensity: 0.6 }), 0, 0, ZM, -PI / 2, 0, g);
      plan(2 * L, PZ, T('tole', 3, 2.6), 0, h, ZM, PI / 2, 0, g);
      // mur percé d'un trou rond
      const mur = (larg, cx, cy, r) => {
        const f = new THREE.Shape(); f.moveTo(-larg / 2, 0); f.lineTo(larg / 2, 0); f.lineTo(larg / 2, h); f.lineTo(-larg / 2, h);
        const t = new THREE.Path(); t.absarc(cx, cy, r, 0, 6.2832, true); f.holes.push(t);
        const q = new THREE.ExtrudeGeometry(f, { depth: 0.12, bevelEnabled: false, curveSegments: 48 });
        const uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.42, uv.getY(i) * 0.42);
        return maille(q, T('tole', 1, 1), 0, 0, 0, g);
      };
      mur(2 * L, 0, 1.55, 0.98).position.set(0, 0, ZA - 0.12);
      const mg = mur(PZ, ZM - ZP, 1.12, 0.95); mg.rotation.y = PI / 2; mg.position.set(-L - 0.12, 0, ZM);
      const md = mur(PZ, ZP - ZM, 1.12, 0.95); md.rotation.y = -PI / 2; md.position.set(L + 0.12, 0, ZM);
      plan(2 * L, h, T('ecaille', 3, 1.2), 0, h / 2, ZB, 0, PI, g);
      // membrures : la cabine est un morceau de coque
      for (const c of [-1, 1]) for (const z of [-1.95, 1.05, 2.6]) membrure(0.12, h, 0.1, c * L, h / 2, z, -c * PI / 2, g);
      for (const z of [-1.95, -0.2, 1.6, 3.2]) { const m = piece(PC.membrure(0.12, 2 * L, 0.11), fonte, 0, h, z, g); m.rotation.set(PI / 2, 0, PI / 2, 'YXZ'); }
      boite(2 * L, 0.14, 0.05, T('ecaille', 5, 0.1), 0, 0.07, ZB - 0.03, g);

      // hublot
      const RH = 0.955; hublot(g, 0, 1.55, ZA, 0, RH, { boulons: 24, vis: 44 });
      tourne([[0.976, -0.05], [0.976, -0.2], [1.2, -0.2]], 72, T('rouille', 1, 1, { dehors: 1 }), 0, 1.55, ZA, g, { c: 0.01 }); // l'épaisseur du mur, côté mer
      for (const a of [-0.62, -0.24, 0.16, 3.0, 3.42, 3.78]) coulure(g, Math.cos(a) * (RH + 0.27), 1.55 + Math.sin(a) * (RH + 0.27), ZA + 0.004, 0, 0.13, 0.55 + Math.abs(Math.sin(a * 7)) * 0.35);
      s.vitre = Tex.dessin(1024, 1024, () => {}, { transparent: true, opacity: 0, depthWrite: false, roughness: 0.2, emissive: 0x9fe0d4, emissiveIntensity: 0.25 });
      const vit = maille(new THREE.CircleGeometry(0.935, 60), s.vitre, 0, 1.55, ZA - 0.05, g); vit.castShadow = vit.receiveShadow = false;
      const vv = maille(new THREE.CircleGeometry(0.935, 60), new THREE.MeshStandardMaterial({ color: 0x9fd8cc, transparent: true, opacity: 0.05, roughness: 0.03, metalness: 0.2, depthWrite: false }), 0, 1.55, ZA - 0.047, g); vv.castShadow = vv.receiveShadow = false;

      // bassin derrière la vitre
      const avantB = g.children.length;
      const fond = new THREE.Mesh(new THREE.PlaneGeometry(34, 18), new THREE.ShaderMaterial({
        uniforms: { t: eauU.t, j: (s.jour = { value: 0 }), k: (s.clarte = { value: 1 }), h: (s.hautEau = { value: 9 }) }, depthWrite: true,
        vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `uniform float t; uniform float j; uniform float k; uniform float h; varying vec2 u;
          void main(){ float hy=2.6+(u.y-.5)*18.; float x=(u.x-.5)*34.; float r=0.; for(float i=0.;i<5.;i++){ float a=x*(.5+i*.17)+(1.-u.y)*(1.2+i*.5)+i*2.7; r+=pow(.5+.5*sin(a+t*(.05+i*.02)),7.); }
            vec3 c=mix(vec3(.001,.012,.013),vec3(.008,.085,.078),smoothstep(.15,1.,u.y)); c+=vec3(.012,.085,.075)*r*smoothstep(.2,1.05,u.y)*.55; float air=smoothstep(.3,.5,hy-h); c=mix(c+vec3(.05,.16,.14)*exp(-abs(hy-h)*3.),vec3(.035,.05,.062)+vec3(.05,.05,.045)*smoothstep(.6,.0,abs(hy-h-1.)),air); c*=k; c=mix(c,vec3(.38,.5,.42)*(.4+u.y),j); gl_FragColor=vec4(c,1.); }`,
      }));
      fond.position.set(0, 2.6, -11); g.add(fond);
      { const so = new THREE.PlaneGeometry(34, 9.2, 80, 26); deforme(so, (v) => { v.z = (Tex.champ('a', (v.x + 20) * 13, (v.y + 9) * 13) - 0.5) * 0.7 + 0.035 * Math.sin(v.x * 7 + v.y * 2.4); }); maille(so, T('sable', 9, 2.6), 0, -0.55, -6.9, g).rotation.x = -PI / 2; }
      // de l'autre côté du bassin, la galerie des visiteurs et ses salles, encore allumées
      s.feux = fenetre(0xffb566, 1.7); boyau(g, [-9.5, 2.0, -10.1], [10, 2.0, -10.1], { r: 0.75, sol: -0.9, feu: s.feux }); batisse(g, { x0: -8.6, x1: -4.6, z0: -10.8, z1: -9.3, y0: -0.9, y1: 3.9, r: 0.24, feu: s.feux, s: [[-7.7, 2.2, 1], [-5.5, 2.2, 1], [-7.7, 1.2, 0], [-5.5, 1.2, 1]] });
      { const d = new THREE.Group(); d.position.set(5.7, -0.9, -9.7); g.add(d); cyl(1.9, 2.0, 4.2, T('tole', 5, 2, { dehors: 1 }), 0, 2.1, 0, d, 40); maille(new THREE.SphereGeometry(1.95, 40, 14, 0, 6.3, 0, PI / 2), T('cuivre', 5, 2, { metalness: 0.45, dehors: 1 }), 0, 4.2, 0, d).scale.y = 0.6; for (const y of [0.4, 2.2, 4.15]) ceinture(d, 1.94, y); for (const a of [-0.75, -0.25, 0.25]) lucarne(d, Math.sin(a) * 1.98, 3.2, Math.cos(a) * 1.98, a, 0.26, s.feux); }
      // un jardin de pierres, de coraux et d'épaves
      for (const [n, x, y, z, ry, e] of [['rocher', -3.6, -0.75, -6.4, 0.7, 1.25], ['rocherplat', 3.0, -0.7, -6.9, 1.2, 1.1], ['rocher', 4.6, -0.8, -8.2, 2.4, 1.8], ['rocher', -5.4, -0.9, -8.8, 3.4, 2.1], ['eboulis', 0.6, -0.6, -8.6, 0.3, 1.5], ['canon', -1.35, -0.7, -5.5, 0.9, 0.8], ['ancre', 1.75, -0.55, -5.7, -0.5, 0.95], ['coffre', 0.35, -0.55, -4.6, -0.5, 0.75], ['corailcerveau', -0.85, -0.5, -4.35, 0, 1.0], ['corailbranche', 1.35, -0.5, -4.3, 0.5, 0.9], ['corailrose', -1.75, -0.5, -4.4, 0, 1.0], ['corailrose', 2.35, -0.5, -5.1, 1.4, 1.2], ['corailbranche', -2.7, -0.5, -5.6, 2, 1.3], ['corailcerveau', 2.5, -0.45, -6.4, 1, 1.5], ['corailrose', -0.2, -0.5, -6.6, 2.6, 1.3], ['tonneau', -0.4, -0.7, -7.4, 0.6, 1]]) { const o = poser(g, n, x, y, z, ry, e); if (n === 'canon') o.rotation.z = 0.14; if (n === 'tonneau') o.rotation.set(1.3, 0.4, 0); if (n === 'ancre') o.rotation.z = 0.35; if (n === 'coffre') o.rotation.z = -0.12; }
      const k1 = kelp(g, 13, -4.6, -1.9, -7.4, -4.6, 3.6, -0.6), k2 = kelp(g, 13, 2.0, 4.8, -7.6, -4.8, 3.4, -0.6), k3 = kelp(g, 8, -1.6, 1.9, -8.8, -7.6, 3.2, -0.6);
      const pf = banc(g, 54, (t) => [Math.sin(t * 0.14) * 3.3, 1.7 + Math.sin(t * 0.21) * 0.55, -5.0 + Math.cos(t * 0.17) * 1.1], 1.15), pg = banc(g, 14, (t) => [Math.cos(t * 0.1) * 3.8, 1.0 + Math.sin(t * 0.16) * 0.4, -6.4 + Math.sin(t * 0.1) * 1.4], 1.2, 1.9);
      const raP = passant(g, 'raie', 'raie', (t) => { const k = ((t * 0.021) % 1) * 2 - 1; return [k * 9, 1.35 + 0.6 * Math.sin(k * 3 + 0.6), -4.7 - 0.5 * Math.cos(k * 3)]; }, 1), rqP = passant(g, 'requin', 'requin', (t) => { const k = ((t * 0.0135 + 0.55) % 1) * 2 - 1; return [-k * 13, 1.9 + 0.5 * Math.sin(k * 5), -6.6 + 1.0 * Math.cos(k * 4)]; }, 1);
      s.bulles = [bulles(g, 0.4, -0.2, -4.6, 5, 40), bulles(g, -2.3, -0.4, -6.1, 6, 40), bulles(g, 2.6, -0.4, -7.2, 6, 36)];
      s.rais = [-2.6, -1.1, 0.5, 1.9, 3.2].map((x, i) => { const c = cone(8, 0.5 + (i % 3) * 0.28, 0x8fe8d4, x, 6.4, -6.2 - (i % 2) * 1.2, g, 0.07); c.rotation.z = 0.12 + i * 0.02; return c; });
      s.dessous = new THREE.Mesh(new THREE.PlaneGeometry(34, 8.3, 90, 24), Nuances.dessous({ j: s.jour, k: s.clarte }, 11)); s.dessous.rotation.x = -PI / 2; s.dessous.position.set(0, 8, -6.75); s.dessous.frustumCulled = false; g.add(s.dessous);
      const viteBanc = (t) => { pf(t); pg(t); raP(t); rqP(t); s.rais.forEach((c, i) => { c.rotation.z = 0.12 + i * 0.02 + Math.sin(t * 0.13 + i) * 0.04; }); };
      s.neigeMarine = plancton(260, 7, 5, 4, g, 8); s.neigeMarine.position.set(0, 1.8, -4.6);

      // le bassin forme un groupe à part : invisible depuis les coursives, il n'y est pas calculé
      s.bassin = new THREE.Group(); s.bassin.add(...g.children.slice(avantB)); g.add(s.bassin); s.bassin.traverse((o) => { o.castShadow = false; });

      // pupitre, sous le hublot
      boite(3.5, 0.8, 0.62, T('ecaille', 2, 0.6), 0, 0.4, -1.86, g);
      const pl = boite(3.6, 0.05, 0.86, T('bois', 2.4, 0.6), 0, 0.82, -1.8, g); pl.rotation.x = 0.05;
      const cadran = (txt, x, y, z, r, teinte) => {
        const m = Tex.dessin(256, 256, (c) => {
          c.fillStyle = '#e4dcc0'; c.beginPath(); c.arc(128, 128, 128, 0, 7); c.fill(); c.strokeStyle = '#1b2a28'; c.lineWidth = 5;
          for (let i = 0; i <= 10; i++) { const a = PI * 0.75 + (i / 10) * PI * 1.5; c.beginPath(); c.moveTo(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92); c.lineTo(128 + Math.cos(a) * 114, 128 + Math.sin(a) * 114); c.stroke(); }
          c.strokeStyle = teinte; c.lineWidth = 13; c.beginPath(); c.arc(128, 128, 84, PI * 0.75, PI * 1.1); c.stroke();
          c.fillStyle = '#1b2a28'; c.textAlign = 'center'; c.font = '600 30px "Barlow", sans-serif'; c.fillText(txt, 128, 206);
          for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(70,50,20,${Math.random() * 0.13})`; c.beginPath(); c.ellipse(Math.random() * 256, Math.random() * 256, 4 + Math.random() * 22, 3 + Math.random() * 14, 0, 0, 7); c.fill(); }
        }, { emissive: 0xffe0a8, emissiveIntensity: 0.12 });
        m.emissiveMap = m.map;
        const q = new THREE.Group(); q.position.set(x, y, z); q.rotation.x = -0.55; g.add(q);
        tourne([[r * 1.3, -0.065], [r * 1.3, -0.052], [r * 1.17, -0.045], [r * 1.16, 0.006], [r * 1.12, 0.02], [r * 1.04, 0.022], [r * 0.99, 0.01], [r * 0.98, 0]], 52, laiton, 0, 0, 0, q, { c: 0.002 }); cercle(q, ['vis'], laiton, 6, r * 1.23, -0.05, r * 0.05, 0.5); { const v = maille(new THREE.CircleGeometry(r, 36), verre, 0, 0, 0.019, q); v.castShadow = false; }
        maille(new THREE.CircleGeometry(r, 36), m, 0, 0, 0.008, q).castShadow = false;
        const a = new THREE.Group(); a.position.z = 0.016; a.userData.mobile = true; q.add(a);
        const f = boite(0.008, r * 0.8, 0.004, noir, 0, r * 0.32, 0, a); f.castShadow = false;
        return (v) => { a.rotation.z = PI * 0.75 - v * PI * 1.5; };
      };
      s.cadrans = { bat: cadran('BATTERIE', -0.95, 0.98, -1.72, 0.125, '#c2452c'), mer: cadran('MARÉE', -0.63, 0.98, -1.72, 0.125, '#1f7a74'), eau: cadran('CALE', -1.27, 0.98, -1.72, 0.125, '#1f7a74') };
      // le moniteur des caméras : un vieux téléviseur
      const tv = met('televiseur', 0.18, 0.85, -1.86, 0.02); tv.scale.setScalar(1.06);
      plan(0.082, 0.024, Tex.dessin(256, 75, (c, w, h) => { c.fillStyle = '#b08a45'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2c2113'; c.lineWidth = 6; c.strokeRect(5, 5, w - 10, h - 10); c.fillStyle = '#22190e'; c.textAlign = 'center'; c.font = '46px Limelight, serif'; c.fillText('Kermor', w / 2, 53); }, { roughness: 0.45, metalness: 0.5 }), 0.418, 1.297, -1.627, 0, 0.02, g);
      s.ecran = Tex.dessin(256, 192, () => {}, { emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.15 }); s.ecran.emissiveMap = s.ecran.map;
      const bord = deforme(new THREE.PlaneGeometry(0.375, 0.292, 12, 10), (v) => { v.z = 0.01 - v.x * v.x * 0.16 - v.y * v.y * 0.2; });
      const ec = maille(bord, s.ecran, -0.0795, 0.252, 0.219, tv); ec.castShadow = false;
      met('radio', 1.3, 0.85, -1.9, -0.12); met('thermos', 0.78, 0.86, -1.72, 1.1); met('outils', -1.72, 0.85, -1.95, 0.5);
      const ta = maille(new THREE.LatheGeometry([[0, 0], [0.042, 0], [0.046, 0.1], [0.041, 0.1], [0.038, 0.012], [0, 0.012]].map((p) => new THREE.Vector2(p[0], p[1])), 28), T('porcelaine', 1, 1), 0.66, 0.86, -1.52, g); ta.castShadow = true;
      s.tabouret = met('tabouret', 0.95, 0, -0.75, 0.6);

      // la bonde où la pompe aspire : une grille de fonte, sur charnière
      { const [x, z] = [ENTREE_BONDE[0], ENTREE_BONDE[1]], puits = maille(new THREE.CircleGeometry(0.25, 30), noir, x, 0.006, z, g); puits.rotation.x = -PI / 2; puits.castShadow = false; const an = tourne([[0.33, 0], [0.33, 0.012], [0.315, 0.02], [0.27, 0.024], [0.252, 0.018], [0.25, 0]], 56, fonte, x, 0.002, z, g, { y: true, c: 0.003 }); { const l = []; for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.2832 + 0.2; l.push([x + Math.cos(a) * 0.296, 0.021, z + Math.sin(a) * 0.296, 0, 1, 0, 0.011, i]); } semer(g, ['vis'], laiton, l); } const c = new THREE.Group(); c.position.set(x - 0.26, 0.022, z); g.add(c); for (let i = -3; i <= 3; i++) boite(0.5 * Math.sqrt(1 - (i * i) / 13), 0.018, 0.026, fonte, 0.26, 0, i * 0.066, c); boite(0.026, 0.02, 0.44, fonte, 0.26, 0.002, 0, c); s.bonde = c; }
      // --- au fond : bureau, cloche et ordinateur du signal
      met('bureau', 0.56, 0, 3.16, PI).scale.setScalar(1.2);
      const pc = met('ordinateur', 0.98, 0.735, 3.16, PI);
      s.ecranPC = Tex.dessin(512, 424, () => {}, { emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.2 }); s.ecranPC.emissiveMap = s.ecranPC.map;
      maille(new THREE.PlaneGeometry(0.262, 0.215), s.ecranPC, -0.023, 0.379, 0.127, pc).castShadow = false;
      s.cloche = met('cloche', -0.08, 0.735, 3.2, PI + 0.25);
      met('casier', 2.12, 0, 3.27, PI, g, { color: 0x9fb4a8, roughness: 0.8 }).scale.setScalar(0.8); met('gilet', -0.78, 1.25, 3.55, PI); met('gilet', -1.28, 1.22, 3.55, PI + 0.06, g, { color: 0xd8c8b0 }); met('bottes', -0.98, 0, 3.36, PI + 0.1);
      for (const x of [-0.78, -1.28]) cyl(0.012, 0.012, 0.12, laiton, x, 1.84, 3.55, g, 8).rotation.x = PI / 2;
      // la pompe et son levier
      s.pompe = met('pompe', -2.42, 0, 3.12, 0.02); tuyau(g, [[-2.85, 0.62, 3.3], [-3.2, 0.62, 3.35], [-3.2, 2.4, 3.35], [-3.2, 2.4, 2.2]], 0.07);
      const lev = new THREE.Group(); lev.position.set(-1.72, 0, 2.86); g.add(lev); boite(0.14, 0.62, 0.14, T('ecaille', 0.3, 1), 0, 0.31, 0, lev); boite(0.2, 0.22, 0.2, fonte, 0, 0.7, 0, lev);
      s.levier = new THREE.Group(); s.levier.position.y = 0.72; lev.add(s.levier); segment(V(0, 0, 0), V(0, 0.42, 0), 0.016, 0.013, laiton, s.levier, 10); maille(new THREE.SphereGeometry(0.04, 18, 12), new THREE.MeshStandardMaterial({ color: 0xb3261a, roughness: 0.35 }), 0, 0.44, 0, s.levier);
      s.voyantPompe = lueur(0x58ff9a, 0.1); maille(new THREE.SphereGeometry(0.02, 12, 8), s.voyantPompe, 0.05, 0.75, -0.105, lev).castShadow = false;
      // la vanne de vapeur, son manomètre et la conduite jusqu'à la grille
      const VX = 3.02; met('vanne', VX, 1.22, 3.4, 0.0, g, { color: 0xffe2d0 }).scale.setScalar(1.15); s.volantVapeur = met('roue', VX, 1.54, 3.4); s.volantVapeur.scale.setScalar(0.72);
      tuyau(g, [[VX, 0, 3.4], [VX, 1.06, 3.4]], 0.045, T('cuivre', 1, 2, { metalness: 0.7 })); tuyau(g, [[VX + 0.16, 1.38, 3.42], [VX + 0.22, 2.5, 3.42], [VX + 0.1, 2.52, 1.2], [1.3, 2.54, -0.9], [0.95, 2.6, -1.15]], 0.04, T('cuivre', 1, 6, { metalness: 0.7 }));
      s.cadrans.pression = (() => { const q = new THREE.Group(), avant = g.children.length, f = cadran('VAPEUR', VX - 0.34, 1.62, 3.52, 0.1, '#c2452c'), o = g.children[avant]; o.rotation.set(0, PI, 0); g.add(q); return f; })();
      // tableau électrique : la lampe
      met('tableau', 2.3, 1.5, -1.97, 0.0); s.manette = new THREE.Group(); s.manette.position.set(2.57, 1.42, -1.9); g.add(s.manette); boite(0.07, 0.24, 0.07, fonte, 0, 0, 0, s.manette); const mn = new THREE.Group(); mn.position.z = 0.04; s.manette.add(mn); s.manette.bras = mn; segment(V(0, 0, 0), V(0, 0.15, 0.02), 0.013, 0.012, laiton, mn, 8); maille(new THREE.SphereGeometry(0.026, 14, 10), new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.4 }), 0, 0.16, 0.02, mn);
      // le soufflet à main de l'orgue : deux sacs de cuir sous un balancier, pour les nuits sans courant
      {
        const q = new THREE.Group(), bois = T('bois', 0.6, 0.3), cuir = T('peinture', 0.5, 0.5, { color: 0x6e3f26, roughness: 0.82, metalness: 0.02 }); q.position.set(-2.42, 0, -1.9); g.add(q);
        boite(0.54, 0.06, 0.36, fonte, 0, 0.03, 0, q); boite(0.5, 0.05, 0.32, bois, 0, 0.085, 0, q); cyl(0.028, 0.036, 0.78, laiton, 0, 0.5, 0, q, 16); boite(0.07, 0.09, 0.12, fonte, 0, 0.88, 0, q);
        const pli = []; for (let i = 0; i <= 12; i++) pli.push(new THREE.Vector2(i % 2 ? 0.112 : 0.082, i * 0.034)); const geo = new THREE.LatheGeometry(pli, 28);
        const sacs = [-1, 1].map((c) => { const o = new THREE.Group(); o.position.set(c * 0.155, 0.11, 0); q.add(o); maille(geo, cuir, 0, 0, 0, o); cyl(0.106, 0.106, 0.024, bois, 0, 0.42, 0, o, 28); return o; });
        const tiges = [-1, 1].map((c) => { const o = new THREE.Group(); q.add(o); cyl(0.009, 0.009, 0.5, laiton, c * 0.155, 0.66, 0, o, 8); return o; });
        const bras = new THREE.Group(); bras.position.y = 0.9; q.add(bras); boite(0.66, 0.035, 0.05, fonte, 0, 0, 0, bras); for (const c of [-1, 1]) { const p = cyl(0.02, 0.02, 0.3, bois, c * 0.32, 0.01, 0, bras, 14); p.rotation.x = PI / 2; for (const z of [-0.155, 0.155]) maille(new THREE.SphereGeometry(0.024, 12, 8), laiton, c * 0.32, 0.01, z, bras); }
        s.soufflet = { bras, sacs, tiges };
        tuyau(g, [[-2.42, 0.1, -2.02], [-2.42, 0.1, -2.13], [-2.42, 1.2, -2.13]], 0.03, T('cuivre', 1, 2, { metalness: 0.7 })); tuyau(g, [[-2.42, 1.46, -2.13], [-2.42, 2.36, -2.13], [-1.5, 2.36, -2.13], [-1.5, 2.36, -2.3]], 0.03, T('cuivre', 1, 3, { metalness: 0.7 }));
        s.cadrans.air = (() => { const avant = g.children.length, f = cadran('AIR', -2.42, 1.33, -2.08, 0.115, '#c2452c'); g.children[avant].rotation.set(0, 0, 0); return f; })();
      }
      // projecteurs de coursive
      s.projos = {}; for (const c of [-1, 1]) { const q = met('projecteur', c * (L - 0.24), 1.62, -1.6, -c * 2.32, g, { color: 0xcfd6c0 }); q.scale.setScalar(1.15); q.rotation.order = 'YXZ'; q.rotation.x = -0.12; // la vitre vers la coursive, par l'encadrement de la porte
        { const b = Modeles.geometrie('projecteur'); b.computeBoundingBox(); const z = b.boundingBox.min.z, y = (b.boundingBox.min.y + b.boundingBox.max.y) / 2 - 0.03, v = new THREE.Mesh(new THREE.CircleGeometry(0.078, 26), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide })), f = Creatures.faisceau(0.85, 3.4); v.position.set(0, y, z - 0.004); f.position.set(0, y, z); f.rotation.y = PI; q.add(v, f);
          q.userData.allumer = (k) => { v.visible = f.visible = k > 0.01; v.material.color.setRGB(2.6 * k, 2.4 * k, 1.9 * k); f.material.uniforms.f.value = 0.3 * k; }; q.userData.allumer(0); } segment(V(c * L, 1.45, -1.6), V(c * (L - 0.24), 1.47, -1.6), 0.025, 0.02, fonte, g, 8); s.projos[c < 0 ? 'g' : 'd'] = q; }
      // conduites et rivets
      tuyau(g, [[-L + 0.15, 0, -2.05], [-L + 0.15, 2.48, -2.05], [L - 0.15, 2.48, -2.05], [L - 0.15, 0, -2.05]], 0.06);
      tuyau(g, [[-2.9, 0, -2.1], [-2.9, 2.28, -2.1], [-1.5, 2.28, -2.1], [-1.5, h, -2.1]], 0.035, T('cuivre', 1, 4, { metalness: 0.7 }));
      tuyau(g, [[-L + 0.12, 2.42, 3.4], [-L + 0.12, 2.42, -2.0]], 0.07); tuyau(g, [[L - 0.12, 2.3, 3.4], [L - 0.12, 2.3, -2.0]], 0.05, T('cuivre', 1, 4, { metalness: 0.7 }));
      { const bande = (l, x, y, z, ry, rz, o) => { const m = piece(PC.couvrejoint(l, 0.085, o), T('tole', 1, 1), x, y, z, g); m.rotation.set(0, ry, rz || 0, 'YXZ'); m.castShadow = false; return m; };
        // couvre-joints du mur avant (de part et d'autre du hublot) et des cloisons
        for (const c of [-1, 1]) { bande(2.45, c * 1.52, 1.27, ZA, 0, PI / 2); bande(1.86, c * 2.46, 2.32, ZA, 0); bande(1.86, c * 2.46, 0.98, ZA, 0); bande(PZ - 1.9, c * L, 2.36, 1.75, -c * PI / 2); bande(1.6, c * L, 1.12, 2.78, -c * PI / 2); }
        const l = []; for (let i = 0; i < 44; i++) { const x = -3.32 + i * 0.1545; l.push([x, 0.055, ZA, 0, 0, 1, 0.012]); if (Math.abs(x) > 0.05) l.push([x, 2.63, ZA, 0, 0, 1, 0.012]); } for (const c of [-1, 1]) for (let i = 0; i < 36; i++) l.push([c * L, 2.62, -2.1 + i * 0.158, -c, 0, 0, 0.012]); semer(g, ['rivet', 0], fonte, l); }

      // grille du conduit au plafond, d'où sort Coquette
      const gr = new THREE.Group(); gr.position.set(0.95, h - 0.02, -1.15); g.add(gr);
      const tr = plan(0.86, 0.62, noir, 0, 0.005, 0, PI / 2, 0, gr); tr.receiveShadow = false;
      for (const [w, d, x, z] of [[1.0, 0.09, 0, -0.35], [1.0, 0.09, 0, 0.35], [0.09, 0.7, -0.46, 0], [0.09, 0.7, 0.46, 0]]) boite(w, 0.05, d, fonte, x, -0.01, z, gr);
      s.barreaux = new THREE.Group(); gr.add(s.barreaux);
      for (let i = 0; i < 8; i++) segment(V(-0.39 + i * 0.112, -0.02, -0.33), V(-0.39 + i * 0.112, -0.02, 0.33), 0.011, 0.011, T('rouille', 1, 1), s.barreaux, 8);
      s.jet = plancton(150, 0.8, 1.2, 0.6, g, 130, 0xb8ccc4); s.jet.position.set(0.95, 2.1, -1.15); s.jet.visible = false;

      // lampe oscillante
      const la = new THREE.Group(); la.position.set(0.1, h, 0.5); g.add(la); s.balancier = la;
      met('lampe', 0, -0.42, 0, 0, la).traverse((o) => { o.castShadow = false; });
      s.ampoule = lueur(0xffc88a, 6); maille(new THREE.SphereGeometry(0.05, 14, 10), s.ampoule, 0, -0.38, 0, la).castShadow = false;

      // écoutille bâbord : un disque d'acier qui roule devant l'ouverture
      ecoutille(g, -L, 1.12, ZP, PI / 2); ecoutille(g, L, 1.12, ZP, -PI / 2);
      const po = new THREE.Group(); g.add(po); s.porte = po;
      battant(po, T('ecaille', 1, 1), 1); const vo = met('roue', 0.17, 0, 0, 0, po); vo.rotation.z = -PI / 2; vo.scale.setScalar(1.15);
      boite(0.1, 0.07, 4.4, fonte, -L + 0.12, 0.06, 0.55, g);
      s.rouler = (k) => { po.position.set(-L + 0.14, 1.12, ZP + (1 - k) * 2.12); po.rotation.x = -(1 - k) * 2.08; };
      s.rouler(0);
      // le volant qui la commande, sur sa colonne
      met('colonne', -2.62, 0, 0.92); s.volant = met('roue', -2.62, 0.96, 0.92); s.volant.scale.setScalar(1.12);
      // écoutille tribord : tordue, coincée ouverte
      const cass = new THREE.Group(); cass.position.set(L - 0.16, 1.0, ZP + 2.12); cass.rotation.set(0.5, 0, 0.09); g.add(cass);
      battant(cass, T('rouille', 1.4, 1.4, { metalness: 0.4 }), -1);
      const pr = plan(0.72, 0.24, plaque('H.S.', 'ne ferme plus', 0.72, 0.24), L - 0.01, 2.36, ZP, 0, -PI / 2, g); pr.castShadow = false;
      const pb = plan(0.72, 0.24, plaque('Bâbord', '', 0.72, 0.24), -L + 0.01, 2.36, ZP, 0, PI / 2, g); pb.castShadow = false;
      const notice = (t, u, x, y, z, ry) => { const q = plan(0.46, 0.17, plaque(t, u, 0.46, 0.17), x, y, z, 0, ry, g); q.castShadow = false; };
      notice('Pompe', '', -1.72, 1.42, ZB - 0.02, PI); notice('Vapeur', 'tenir ouvert', VX - 0.02, 2.02, ZB - 0.02, PI); notice('Lampe', '', 2.35, 1.93, ZA + 0.02, 0); notice('Orgue', 'souffler à la main', -2.42, 1.66, ZA + 0.02, 0); notice('Signal caméras', 'marteler R', 0.98, 1.62, ZB - 0.02, PI); notice('Prise de quart', 'sonner une fois', -0.08, 1.62, ZB - 0.02, PI);
      afficher(g, 'octave', 0.52, 0.74, L - 0.008, 1.5, 2.95, -PI / 2, { penche: -0.02, coin: [1, 1] });

      // râtelier où l'on branche les accumulateurs rapportés du dehors
      { const q = new THREE.Group(); q.position.set(2.45, 0, -1.98); g.add(q); boite(0.86, 0.06, 0.4, T('ecaille', 1, 0.4), 0, 0.36, 0, q); boite(0.86, 0.5, 0.05, T('ecaille', 1, 0.6), 0, 0.6, -0.19, q); for (const c of [-1, 1]) boite(0.05, 0.36, 0.36, fonte, c * 0.4, 0.18, 0, q); s.accus = [0, 1].map((i) => { const a = accumulateur(); a.position.set(-0.2 + i * 0.4, 0.39, 0); q.add(a); a.visible = i === 0; return a; }); tube([[0.02, 0.66, -0.12], [0.1, 0.95, -0.1], [-0.05, 1.2, -0.05]], 0.012, noir, q, 16, 5); tube([[-0.1, 0.66, 0.02], [-0.22, 0.9, -0.12], [-0.12, 1.2, -0.05]], 0.012, new THREE.MeshStandardMaterial({ color: 0x8a2218, roughness: 0.6 }), q, 16, 5); }

      // l'eau qui monte, et le bateau en papier du gardien précédent
      s.niveau = eau(2 * L, PZ, 0.02, 0.6, g, 0x0c3a34, 0.01, 0.75); s.niveau.position.z = ZM;
      const bp = new THREE.Group(), pap = Tex.dessin(128, 128, (c) => { c.fillStyle = '#d9d2b4'; c.fillRect(0, 0, 128, 128); c.fillStyle = 'rgba(30,60,70,.55)'; for (let i = 0; i < 9; i++) c.fillRect(8, 12 + i * 13, 70 + ((i * 37) % 40), 2.5); }, { side: THREE.DoubleSide });
      const tri = (pts) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(pts.map((p) => [p[0] * 3 + 0.5, p[1] * 4 + p[2]]).flat(), 2)); q.computeVertexNormals(); maille(q, pap, 0, 0, 0, bp); };
      for (const c of [-1, 1]) { tri([[-0.17, 0.09, 0], [0.17, 0.09, 0], [0.07, 0, c * 0.05]]); tri([[-0.17, 0.09, 0], [0.07, 0, c * 0.05], [-0.07, 0, c * 0.05]]); tri([[-0.06, 0.03, c * 0.02], [0.06, 0.03, c * 0.02], [0, 0.17, 0]]); }
      g.add(bp); s.bateau = bp;

      // Ce qu'on peut toucher. Une pastille phosphorescente aide à trouver dans le noir.
      s.phos = new THREE.MeshBasicMaterial({ color: 0x3fd89a, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
      s.objets = [];
      const objet = (id, p, cote, o) => { const m = new THREE.Mesh(new THREE.TorusGeometry(cote || 0.1, 0.007, 8, 28), s.phos); m.position.set(...(o.anneau || p)); if (o.tourne) m.rotation.set(...o.tourne); if (cote !== 0) g.add(m); s.objets.push(Object.assign({ id, p: V(...p), portee: 1.75, large: 0.3 }, o)); };
      objet('ecoutille', [-2.62, 1.0, 0.92], 0.13, { tourne: [PI / 2, 0, 0], anneau: [-2.62, 1.04, 0.92], large: 0.42 });
      objet('ecoutille', [-L + 0.14, 1.12, ZP], 0, { porte: true, large: 0.85, portee: 1.7 });
      objet('projG', [-L + 0.24, 1.62, -1.6], 0.1, { tourne: [0, PI / 2, 0], anneau: [-L + 0.42, 1.62, -1.56], tenir: true, large: 0.48 });
      objet('projD', [L - 0.24, 1.62, -1.6], 0.1, { tourne: [0, PI / 2, 0], anneau: [L - 0.42, 1.62, -1.56], tenir: true, large: 0.36 });
      objet('soufflet', [-2.42, 0.92, -1.86], 0, { tenir: true, large: 0.42 });
      objet('rateau', [2.45, 0.62, -1.9], 0, { large: 0.45 });
      objet('ecoutille', [-3.62, 1.36, 0.62], 0, { large: 0.4 });
      objet('lampe', [2.5, 1.48, -1.92], 0.09, { anneau: [2.57, 1.48, -1.8], large: 0.36 });
      objet('moniteur', [0.12, 1.12, -1.66], 0, { large: 0.42, portee: 1.6 });
      objet('signal', [0.98, 1.02, 3.0], 0, { large: 0.4 });
      objet('cloche', [-0.16, 1.05, 3.16], 0, { large: 0.3 });
      objet('pompe', [-1.72, 0.95, 2.86], 0.07, { anneau: [-1.72, 1.16, 2.8], large: 0.36 });
      objet('vapeur', [VX, 1.45, 3.36], 0.12, { tourne: [PI / 2, 0, 0], anneau: [VX, 1.6, 3.4], tenir: true, large: 0.36 });
      s.maj = (t) => { k1(t); k2(t); k3(t); viteBanc(t); };
      return s;
    }

    // Lézardes de la vitre pendant la panne.
    const fissures = (n) => {
      const cv = C.vitre.map.image, c = cv.getContext('2d'), r = hasard(17);
      c.clearRect(0, 0, 1024, 1024);
      C.vitre.opacity = n ? 1 : 0;
      const trait = (x, y, a, l, e) => {
        c.lineWidth = e; c.beginPath(); c.moveTo(x, y);
        for (let i = 0; i < l; i++) { a += (r() - 0.5) * 0.75; x += Math.cos(a) * 24; y += Math.sin(a) * 24; c.lineTo(x, y); if (r() < 0.2 && e > 1.4) { c.stroke(); trait(x, y, a + (r() - 0.5) * 2, l * 0.55, e * 0.6); c.lineWidth = e; c.beginPath(); c.moveTo(x, y); } }
        c.stroke();
      };
      c.strokeStyle = 'rgba(214,244,236,.95)';
      for (let k = 0; k < n; k++) { const x = 380 + r() * 300, y = 350 + r() * 340; for (let i = 0; i < 6; i++) trait(x, y, (i / 6) * 6.28 + r(), 9 + k * 2, 4.2); }
      C.vitre.map.needsUpdate = true;
    };

    // Les portes de toutes les salles, une fois les décors en place.
    const portes = [];
    for (const nom in Carte.SALLES) for (const p of Carte.SALLES[nom].portes) { const s = salles[p.de], q = sas(nom === 'jetee' ? salles.jetee.facade : s.g, p, p.y === undefined ? Carte.SALLES[nom].sol : p.y, nom === 'grotte' ? T('tole', 1, 2) : null); q.espace = nom; portes.push(q); }
    // Tout ce qui ne bouge pas est soudé par matière : dix fois moins d'objets à envoyer
    // à la carte graphique. Bouge ce que la salle garde en main, ou ce que maj() déplace.
    const N3 = new THREE.Matrix3(), INV = new THREE.Matrix4(), VT = V(0, 0, 0);
    function souder(boite0, mobiles, autres) {
      const lots = new Map(); boite0.updateMatrixWorld(true); INV.copy(boite0.matrixWorld).invert();
      (function voir(o) {
        if (o !== boite0 && (!o.visible || o.userData.mobile || mobiles.has(o) || autres.includes(o))) return;
        const g = o.geometry, m = o.material;
        if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !o.children.length && o.frustumCulled && m && !Array.isArray(m) && !m.transparent && (m.isMeshStandardMaterial || m.isMeshBasicMaterial) && g.attributes.normal && g.attributes.uv) { const cle = m.uuid + o.castShadow + o.receiveShadow; if (!lots.has(cle)) lots.set(cle, []); lots.get(cle).push(o); }
        for (const c of o.children.slice()) voir(c);
      })(boite0);
      for (const l of lots.values()) {
        if (l.length < 2) continue; let nv = 0, ni = 0; for (const o of l) { const n = o.geometry.attributes.position.count; nv += n; ni += o.geometry.index ? o.geometry.index.count : n; }
        const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), X = new Uint32Array(ni); let v = 0, i = 0;
        for (const o of l) {
          const { position: p, normal: q, uv: u } = o.geometry.attributes, ix = o.geometry.index; M4.multiplyMatrices(INV, o.matrixWorld); N3.getNormalMatrix(M4);
          for (let k = 0; k < p.count; k++) { VT.fromBufferAttribute(p, k).applyMatrix4(M4).toArray(P, (v + k) * 3); VT.fromBufferAttribute(q, k).applyMatrix3(N3).normalize().toArray(N, (v + k) * 3); U[(v + k) * 2] = u.getX(k); U[(v + k) * 2 + 1] = u.getY(k); }
          if (ix) for (let k = 0; k < ix.count; k++) X[i++] = v + ix.getX(k); else for (let k = 0; k < p.count; k++) X[i++] = v + k;
          v += p.count; o.parent.remove(o);
        }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(X, 1));
        const m = new THREE.Mesh(g, l[0].material); m.castShadow = l[0].castShadow; m.receiveShadow = l[0].receiveShadow; boite0.add(m);
      }
    }
    for (const nom in salles) {
      const s = salles[nom], mobiles = new Set(), garder = (x, d) => { if (!x || typeof x !== 'object' || d > 2) return; if (x.isObject3D) { if (x !== s.g) mobiles.add(x); } else if (Array.isArray(x)) x.forEach((q) => garder(q, d + 1)); else if (Object.getPrototypeOf(x) === Object.prototype) Object.values(x).forEach((q) => garder(q, d + 1)); };
      const boites = [s.g, s.bassin, s.facade].filter(Boolean); for (const k in s) if (k !== 'g' && !boites.includes(s[k])) garder(s[k], 0);
      s.maj(0); const avant = new Map(); s.g.traverse((o) => { o.updateMatrix(); avant.set(o, o.matrix.clone()); }); s.maj(7.3); s.g.traverse((o) => { o.updateMatrix(); if (!avant.get(o).equals(o.matrix)) mobiles.add(o); });
      for (const b of boites) souder(b, mobiles, boites.filter((q) => q !== b));
    }
    return { salles, flaques, eauU, fissures, portes, accumulateur, jourCoursive, jourGerbe };
  }

  window.Decors = { creer };
})();
