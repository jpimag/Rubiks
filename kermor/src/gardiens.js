// Les gardiens de nuit : au choix au vestiaire, visibles au menu, à l'aube et des autres joueurs.
// modele : le corps emprunté quand il n'a pas le sien ; veil et torche : où pendent ses lampes ;
// dos : les mains croisées dans le dos, il porte tout derrière lui.
(function () {
  'use strict';
  const EQUIPAGE = {
    yann: { nom: 'Yann', metier: 'l’électricien', mot: 'Il connaît chaque fusible de Kermor. Les fusibles aussi le connaissent.', teinte: 0xffffff, couleur: '#6f8cf0', taille: 1, regl: { roughness: 1 } },
    soizic: { nom: 'Soizic', metier: 'l’égoutière', mot: 'Descendue une seule fois dans les conduits. Elle n’en parle pas.', teinte: 0xf2d24a, couleur: '#e8c94a', taille: 1, regl: { roughness: 0.55 } },
    titouan: { nom: 'Titouan', metier: 'le pompier', mot: 'Appelé pour une fuite, en 1994. La fuite court toujours.', teinte: 0xffffff, couleur: '#ff7a4d', taille: 0.98, regl: { roughness: 1 } },
    gwenael: { nom: 'Gwenaël', metier: 'le vieux marin', mot: 'Il a vu Lison du temps où elle tournait sur le manège.', teinte: 0xffffff, couleur: '#7fd0d8', taille: 1.02, regl: { roughness: 0.85 } },
    malo: { modele: 'gwenael', nom: 'Malo', metier: 'le jumeau en ciré', mot: 'Le jumeau de Gwenaël. Il met son ciré les jours de beau temps, au cas où.', teinte: 0xffffff, couleur: '#f0b72e', taille: 1.02, regl: { roughness: 0.42, tenue: { bonnet: 0xc2860c, salopette: 0xc08208, chemise: 0x3b4650 } } },
    ronan: { modele: 'gwenael', nom: 'Ronan', metier: 'le jumeau en marinière', mot: 'L’autre jumeau de Gwenaël. Ils sont trois. Ils n’en parlent pas.', teinte: 0xffffff, couleur: '#e2574c', taille: 1.02, regl: { roughness: 0.9, tenue: { bonnet: 0xa81e1a, salopette: 0x1d2f52, chemise: 0xe4e0d0, raie: 0x1a2c55 } } },
    statue: { modele: 'gwenael', nom: 'La Statue', metier: 'le marin de bronze', mot: 'Elle regardait la mer, sur le port. Ce matin, le socle est vide.', teinte: 0xffffff, couleur: '#69c7a2', taille: 1.05, regl: { metalness: 0.6, roughness: 0.62, tenue: 'bronze' } },
    goulven: { nom: 'Goulven', metier: 'le gardien de phare', mot: 'Il a éteint son phare en 1991. Certaines nuits, le phare se rallume.', teinte: 0xffffff, couleur: '#93a9e6', taille: 1, regl: { roughness: 0.95 }, veil: [0.075, 0.06, 0.172], torche: [-0.09, 1.17, 0.13], dos: true },
    fanch: { nom: 'Fañch', metier: 'le patron pêcheur', mot: 'Son chalut a remonté Coquette. Il l’a rendue à la mer. Elle est revenue.', teinte: 0xffffff, couleur: '#c9a184', taille: 1, regl: { roughness: 0.95 }, veil: [0.13, 0.02, 0.21] },
    maiwenn: { nom: 'Maïwenn', metier: 'la pêcheuse à pied', mot: 'Trente ans de grèves. Elle sait quand la mer ment.', teinte: 0xffffff, couleur: '#9fd07a', taille: 1, regl: { roughness: 0.9, side: 2, shadowSide: 1 }, veil: [0.07, 0.07, 0.098] },
  };
  const ORDRE = Object.keys(EQUIPAGE), PI = Math.PI;

  function etiquette(texte, couleur, s) {
    const c = s ? s.material.map.image : document.createElement('canvas'), g = c.getContext('2d'); c.width = 512; c.height = 96;
    g.font = '600 52px Barlow, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 10; g.strokeStyle = 'rgba(0,16,15,.85)'; g.strokeText(texte, 256, 50, 500); g.fillStyle = couleur; g.fillText(texte, 256, 50, 500);
    if (s) { s.material.map.needsUpdate = true; return s; }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, fog: false })); s.scale.set(0.8, 0.15, 1); return s;
  }

  function creer(qui, surnom) {
    const e = EQUIPAGE[qui] || EQUIPAGE.yann, h = Modeles.humain(e.modele || (EQUIPAGE[qui] ? qui : 'yann'), Object.assign({ color: e.teinte }, e.regl)), art = Creatures.articuler(h, { ecart: 0.1, amplitude: 0.5, pas: 4.1, penche: 0.08, souffle: 0.012 });
    const G = new THREE.Group(), pivot = new THREE.Group(), tag = etiquette(surnom || e.nom, e.couleur); G.add(pivot); pivot.add(h.objet); G.add(tag); h.objet.scale.setScalar(e.taille);
    const lampe = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 8), new THREE.MeshStandardMaterial({ color: 0x111111, emissive: e.teinte === 0xffffff ? e.couleur : 0xffe27a, emissiveIntensity: 1.2 })); lampe.position.set(...(e.veil || [0.09, 0.1, 0.14])); h.haut.add(lampe); // veilleuse de gilet, visible dans le noir
    // la torche que l'on voit aux autres : le boîtier, le verre et le faisceau
    const to = new THREE.Group(), bo = Modeles.creer('torche').objet; bo.castShadow = false; to.add(bo); const ve = new THREE.Mesh(new THREE.CircleGeometry(0.05, 18), new THREE.MeshBasicMaterial({ color: 0xfff1d2, fog: false })); ve.position.set(0, 0.03, 0.22); to.add(ve);
    const fa = Creatures.faisceau(0.62, 2.6); fa.position.set(0, 0.03, 0.2); to.add(fa); G.add(to); to.visible = false; if (e.dos) to.scale.setScalar(0.55); // accrochée au manteau
    let chute = 0, allure = 0, vx = 0, vz = 0, cap = 0, neuf = true;
    return {
      objet: G, tag, qui, nommer(n) { etiquette(n || e.nom, e.couleur, tag); }, neuf() { neuf = true; chute = allure = 0; },
      // j : la fiche du gardien ; renvoie true quand un pied touche le sol
      anime(t, dt, j, sol) {
        if (neuf) { vx = j.x; vz = j.z; cap = j.yaw; neuf = false; }
        const k = Math.min(1, dt * 14), ax = vx, az = vz; vx += (j.x - vx) * k; vz += (j.z - vz) * k;
        const d = Math.hypot(vx - ax, vz - az), v = d / Math.max(dt, 1e-3); allure += (Math.min(1, v / 1.6) - allure) * Math.min(1, dt * 9);
        // les hanches suivent la marche, la tête suit le regard
        const vise = j.yaw, ec = Math.atan2(Math.sin(vise - cap), Math.cos(vise - cap)), lib = allure > 0.15 || j.moniteur ? 0 : 0.55; if (Math.abs(ec) > lib) cap += (ec - Math.sign(ec) * lib) * Math.min(1, dt * 9);
        chute += ((j.debout ? 0 : 1) - chute) * Math.min(1, dt * (j.debout ? 2.4 : 5));
        G.position.set(vx, sol || 0, vz); to.visible = !!(j.torche && j.debout && j.lieu && j.lieu !== 'cabine' && !j.cache && !j.accu); to.position.set(...(e.torche || [-0.2, 1.14, 0.42])); to.rotation.x = -(j.pit || 0); G.rotation.y = cap + PI; pivot.rotation.x = -1.5 * chute; pivot.position.y = 0.16 * chute; pivot.position.z = 0.8 * chute;
        art.pose(!j.debout ? 'debout' : j.moniteur ? 'assis' : j.aide !== null && j.aide !== undefined ? 'secourt' : j.projo || j.vapeur || j.oeuvre || j.accu || to.visible || j.geste > t ? 'tient' : 'debout');
        const pas = art.avance(d); art.anime(t, dt, j.debout ? allure : 0, Math.max(-1, Math.min(1, ec)), j.debout ? j.pit || 0 : 0);
        tag.position.set(0, 2.02 * (1 - chute) + 0.55 * chute, 0); lampe.material.emissiveIntensity = j.debout ? 1.2 : 1.6 + 1.6 * Math.sin(t * 6);
        return pas && allure > 0.2;
      },
    };
  }
  window.Gardiens = { EQUIPAGE, ORDRE, creer };
})();
