// Affichage, commandes et déroulement de « Minuit à Kermor ».
(function () {
  'use strict';
  const K = window.Kermor, X = window.Textes, $ = (i) => document.getElementById(i);
  const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI;
  const borne = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t;

  // --- sauvegarde ------------------------------------------------------------
  const memo = { nuit: 1, finie: false, grande: false, volume: 80, sens: 100, qualite: 'auto', doux: matchMedia('(prefers-reduced-motion: reduce)').matches, radio: true };
  try { Object.assign(memo, JSON.parse(localStorage.getItem('kermor') || '{}')); } catch (e) { /* stockage indisponible */ }
  const garder = () => { try { localStorage.setItem('kermor', JSON.stringify(memo)); } catch (e) { /* idem */ } };

  // --- écrans ----------------------------------------------------------------
  const ECRANS = ['charge', 'menu', 'intro', 'pause', 'mort', 'gagne', 'carnet', 'options', 'libre'];
  let clavier = false;
  addEventListener('keydown', () => (clavier = true), true); addEventListener('pointerdown', () => (clavier = false), true);
  let ecran = 'charge', retour = 'menu', partie = null, perso = null;
  function montrer(nom) {
    ecran = nom;
    ECRANS.forEach((e) => ($('e-' + e).hidden = e !== nom));
    $('hud').hidden = nom !== 'jeu';
    const f = document.querySelector('#e-' + nom + ' .fort');
    if (f && clavier) f.focus({ preventScroll: true });
  }

  // --- rendu -----------------------------------------------------------------
  let R, scene, camera, D, vueNom = null, rig, rt = {}, post, postScene, postCam, quad, mats, caus, echelle = 1, bet = {};
  function preparerRendu() {
    R = new THREE.WebGLRenderer({ canvas: $('vue'), antialias: false, powerPreference: 'high-performance' });
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.autoClear = true;
    scene = new THREE.Scene(); scene.background = new THREE.Color(0x020a0a); scene.fog = new THREE.FogExp2(0x04110f, 0.07);
    camera = new THREE.PerspectiveCamera(68, 1, 0.05, 60); camera.rotation.order = 'YXZ';

    // reflets : petit décor d'environnement calculé
    const env = new THREE.Scene(), bo = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
      vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec3 p; void main(){ vec3 c=mix(vec3(.01,.025,.024),vec3(.05,.13,.12),smoothstep(-.3,1.,p.y)); c+=vec3(1.5,1.0,.55)*smoothstep(.93,.99,dot(p,normalize(vec3(.2,.9,.3)))); c+=vec3(.12,.42,.38)*smoothstep(.8,.96,dot(p,normalize(vec3(0.,.15,-1.)))); gl_FragColor=vec4(c,1.); }' }));
    env.add(bo);
    const pm = new THREE.PMREMGenerator(R); scene.environment = pm.fromScene(env, 0.03).texture; pm.dispose();

    // caustiques projetées par une lampe
    caus = { rt: new THREE.WebGLRenderTarget(256, 256, { generateMipmaps: false }), sc: new THREE.Scene(), u: { t: { value: 0 } } };
    caus.sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: caus.u, depthTest: false,
      vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: 'uniform float t; varying vec2 u; void main(){ vec2 p=u*22.; vec2 i=p; float c=1.; for(int n=0;n<4;n++){ float k=t*.5*(1.-3.5/float(n+3)); i=p+vec2(cos(k-i.x)+sin(k+i.y),sin(k-i.y)+cos(k+i.x)); c+=1./length(vec2(p.x/(sin(i.x+k)/.008),p.y/(cos(i.y+k)/.008))); } c=1.2-pow(c/4.,1.4); float v=pow(abs(c),7.); float d=smoothstep(.5,.25,length(u-.5)); gl_FragColor=vec4(vec3(clamp(v,0.,1.))*d,1.); }' })));

    // jeu de lumières fixe
    rig = { hemi: new THREE.HemisphereLight(0xffffff, 0x000000, 0.4), cle: new THREE.SpotLight(0xffffff, 0, 0, 1, 0.65, 1.6), caus: new THREE.SpotLight(0xa8f0dc, 0, 0, 0.9, 0.4, 1.4), pts: [0, 1, 2].map(() => new THREE.PointLight(0xffffff, 0, 0, 1.7)) };
    rig.cle.castShadow = true; rig.cle.shadow.mapSize.set(1024, 1024); rig.cle.shadow.camera.near = 0.15; rig.cle.shadow.camera.far = 16; rig.cle.shadow.bias = -0.0008; rig.cle.shadow.normalBias = 0.02;
    rig.caus.map = caus.rt.texture;
    scene.add(rig.hemi, rig.cle, rig.cle.target, rig.caus, rig.caus.target, ...rig.pts);

    postScene = new THREE.Scene(); postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; postScene.add(quad);
    const vs = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }';
    mats = {
      clair: new THREE.ShaderMaterial({ uniforms: { a: { value: null } }, vertexShader: vs, depthTest: false, fragmentShader: 'uniform sampler2D a; varying vec2 u; void main(){ vec3 c=min(texture2D(a,u).rgb,vec3(12.)); float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(.75,2.4,l),1.); }' }),
      flou: new THREE.ShaderMaterial({ uniforms: { a: { value: null }, d: { value: new THREE.Vector2() } }, vertexShader: vs, depthTest: false, fragmentShader: 'uniform sampler2D a; uniform vec2 d; varying vec2 u; void main(){ vec3 c=texture2D(a,u).rgb*.2; for(int i=1;i<6;i++){ float k=float(i); float w=.18*exp(-k*k*.09); c+=(texture2D(a,u+d*k*1.4).rgb+texture2D(a,u-d*k*1.4).rgb)*w; } gl_FragColor=vec4(c*.82,1.); }' }),
      fin: new THREE.ShaderMaterial({
        uniforms: { a: { value: null }, b: { value: null }, t: { value: 0 }, cam: { value: 0 }, neige: { value: 0 }, hyp: { value: 0 }, nuit: { value: 1 }, sous: { value: 0 }, eclair: { value: 0 }, res: { value: new THREE.Vector2(1, 1) } },
        vertexShader: vs, depthTest: false,
        fragmentShader: `uniform sampler2D a,b; uniform float t,cam,neige,hyp,nuit,sous,eclair; uniform vec2 res; varying vec2 u;
          float h(vec2 p){ p=fract(p*vec2(443.897,441.423)); p+=dot(p,p.yx+19.19); return fract((p.x+p.y)*p.x); }
          vec3 tm(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
          void main(){ vec2 p=u, q=u-.5; float r2=dot(q,q);
            p=.5+q*(1.+cam*(r2*.17-.03));
            float bande=step(.985-neige*.35,h(vec2(floor(p.y*38.),floor(t*17.)))); p.x+=(cam*.004+neige*.09)*bande*(h(vec2(floor(p.y*120.),floor(t*31.)))-.5)*2.;
            p.y+=neige*.05*sin(t*37.);
            float an=atan(q.y,q.x), l=length(q); p+=hyp*vec2(cos(an),sin(an))*sin(l*34.-t*5.)*.013*smoothstep(.02,.4,l); p+=hyp*.012*vec2(sin(t*2.+q.y*9.),cos(t*1.7+q.x*8.));
            p+=sous*.012*vec2(sin(u.y*17.+t*4.),cos(u.x*14.+t*3.));
            float ca=.0011+cam*.0016+neige*.006+hyp*.006; vec2 d=q*ca*4.;
            vec3 c=vec3(texture2D(a,p+d).r,texture2D(a,p).g,texture2D(a,p-d).b)+texture2D(b,p).rgb*(.75+hyp*1.4);
            c=mix(c,vec3(.02,.13,.12)*(.4+c.g),sous*.65);
            c+=vec3(.08,.30,.27)*hyp*(.12+.6*r2);
            c=tm(c*(1.25+cam*.55)*nuit); c=pow(c,vec3(1./2.2));
            float g=h(u*res*.5+fract(t)*91.)-.5; float lum=dot(c,vec3(.3,.6,.1));
            vec3 tube=mix(vec3(lum),c,.34)*vec3(.80,1.06,.96); tube*=.90+.10*sin(p.y*res.y*1.6); tube+=.02*smoothstep(.0,.04,abs(fract(p.y*.5-t*.09)-.5)-.46);
            c=mix(c,tube,cam); c+=g*(.045+cam*.075); c=mix(c,vec3(h(u*res*.33+t*7.))*vec3(.7,.86,.8),clamp(neige,0.,1.)*.8);
            c*=1.-smoothstep(.13,.62,r2)*(.78+cam*.2); if(cam>.5){ vec2 e=abs(p-.5); c*=1.-smoothstep(.49,.503,max(e.x,e.y)); }
            c=mix(c,vec3(.88,1.,.95),eclair); gl_FragColor=vec4(c,1.); }`,
      }),
    };
    addEventListener('resize', taille); taille();
  }
  function taille() {
    const w = innerWidth, h = innerHeight, q = memo.qualite;
    const pr = (q === 'basse' ? 0.6 : Math.min(devicePixelRatio || 1, q === 'haute' ? 2 : 1.35)) * echelle;
    R.setPixelRatio(1); R.setSize(Math.max(2, Math.round(w * pr)), Math.max(2, Math.round(h * pr)), false);
    const W = R.domElement.width, H = R.domElement.height;
    for (const k in rt) rt[k].dispose();
    const o = { type: THREE.HalfFloatType, generateMipmaps: false };
    rt = { a: new THREE.WebGLRenderTarget(W, H, Object.assign({ samples: q === 'basse' ? 0 : 4 }, o)), b: new THREE.WebGLRenderTarget(W >> 2 || 1, H >> 2 || 1, Object.assign({ depthBuffer: false }, o)), c: new THREE.WebGLRenderTarget(W >> 2 || 1, H >> 2 || 1, Object.assign({ depthBuffer: false }, o)) };
    camera.aspect = w / h; mats.fin.uniforms.res.value.set(W, H);
    R.shadowMap.needsUpdate = true;
  }
  const passe = (m, cible) => { quad.material = m; R.setRenderTarget(cible); R.render(postScene, postCam); };
  function rendre(t) {
    const s = D.salles[vueNom];
    if (s.caustiques) { caus.u.t.value = t; R.setRenderTarget(caus.rt); R.render(caus.sc, postCam); }
    R.setRenderTarget(rt.a); R.render(scene, camera);
    mats.clair.uniforms.a.value = rt.a.texture; passe(mats.clair, rt.b);
    const f = mats.flou.uniforms, px = 1 / rt.b.width, py = 1 / rt.b.height;
    for (const k of [1, 2.2]) { f.a.value = rt.b.texture; f.d.value.set(px * k, 0); passe(mats.flou, rt.c); f.a.value = rt.c.texture; f.d.value.set(0, py * k); passe(mats.flou, rt.b); }
    const u = mats.fin.uniforms; u.a.value = rt.a.texture; u.b.value = rt.b.texture; u.t.value = t % 100; passe(mats.fin, null);
  }

  function choisirVue(nom) {
    if (vueNom === nom) return;
    if (vueNom) D.salles[vueNom].g.visible = false;
    vueNom = nom;
    const s = D.salles[nom]; s.g.visible = true;
    scene.fog.color.set(s.teinte); scene.fog.density = s.brume; scene.background.set(s.teinte);
    rig.hemi.color.set(s.hemi[0]); rig.hemi.groundColor.set(s.hemi[1]); rig.hemi.intensity = s.hemi[2];
    rig.cle.position.set(...s.cle.p); rig.cle.target.position.set(...s.cle.v); rig.cle.color.set(s.cle.c); rig.cle.intensity = s.cle.i; rig.cle.angle = s.cle.a;
    const c = s.caustiques; rig.caus.intensity = c ? c.i : 0; if (c) { rig.caus.position.set(...c.p); rig.caus.target.position.set(...c.v); rig.caus.angle = c.a; }
    rig.pts.forEach((p, i) => { const q = s.points[i]; p.intensity = q ? q[4] : 0; if (q) { p.position.set(q[0], q[1], q[2]); p.color.set(q[3]); } });
  }

  // --- état d'affichage --------------------------------------------------------
  const vis = { yaw: 0, pit: 0, cy: 0, cp: 0, porte: 0, lampe: 1, projG: 0, projD: 0, neige: 0, secousse: 0, noir: 1, jet: 0, attaque: null, eau: 0.05, eclair: 0, gvit: 0, pasMax: 0.05 };
  let temps = 0, dernier = 0;

  function placer(nomVue, t, dt) {
    const s = D.salles[nomVue], e = partie && partie.etat, menu = ecran === 'menu' || !e;
    for (const k in bet) bet[k].objet.visible = false;
    const pose = (b, p, ry, po, ech) => { b.objet.visible = true; b.objet.position.copy(p); b.objet.rotation.set(0, ry || 0, 0); b.objet.scale.setScalar(ech || 1); if (po) b.pose(po); b.anime(t); };
    const vers = (p) => Math.atan2(camera.position.x - p.x, camera.position.z - p.z);
    let leurre = null;
    if (vis.attaque) return attaque(t, dt);
    if (menu) { if (nomVue === 'cabine') { const p = V(0.75 + Math.sin(t * 0.13) * 0.5, 1.95 + Math.sin(t * 0.21) * 0.22, -4.3 + Math.sin(t * 0.09) * 0.4); pose(bet.gelee, p, Math.sin(t * 0.1) * 0.4, null, 1); bet.gelee.u.eclat.value = 0.9; bet.gelee.u.k.value = 0; } return; }
    const la = K.ou(e, 'anselme'), ll = K.ou(e, 'lison'), lc = K.ou(e, 'coquette'), lg = K.ou(e, 'gelee');
    const PA = { galerie: ['debout', 0], hall: ['guette', null], atelier: ['penche', null], babord: ['marche', null] };
    if (la === nomVue) pose(bet.anselme, s.place, PA[la][1] === null ? vers(s.place) * 0.8 : PA[la][1], PA[la][0]);
    if (nomVue === 'cabine' && la === 'porte') { pose(bet.anselme, s.placeA, PI / 2 + 0.1, e.anselme.coup > 0.4 ? 'frappe' : 'guette'); }
    if (ll === nomVue) { pose(bet.lison, s.place, ll === 'grotte' ? 0.75 : vers(s.place) * 0.7, ll === 'grotte' ? 'repos' : 'debout'); leurre = bet.lison.lumiere; }
    if (nomVue === 'cabine' && ll === 'seuil') { const k = borne(e.lison.colere / 5, 0, 1); pose(bet.lison, V(s.placeL.x - 0.1 - k * 0.55, 0.02, s.placeL.z), -PI / 2 + 0.3, 'seuil', 1.12); leurre = bet.lison.lumiere; }
    if (nomVue === 'cabine' && lc === 'grille') { pose(bet.coquette, V(0.95, 2.66 + Math.sin(t * 9) * 0.012, -1.15), 0, null, 0.72); bet.coquette.objet.rotation.set(PI / 2, 0, Math.sin(t * 5) * 0.05); }
    s.barreaux && (s.barreaux.visible = lc !== 'grille');
    if (nomVue === 'bassin' && lg !== 'vitre' && (e.niveaux.gelee || 0) > 0) { const q = s.places[e.gelee.i]; pose(bet.gelee, V(q.x + Math.sin(t * 0.3) * 0.25, q.y + Math.sin(t * 0.5) * 0.18, q.z), t * 0.05, null, 1.15); bet.gelee.u.eclat.value = 0.8 + e.gelee.i * 0.25; bet.gelee.u.k.value = 0; }
    if (nomVue === 'cabine') {
      const cible = lg === 'vitre' ? 1 : 0; vis.gvit += (cible - vis.gvit) * Math.min(1, dt * 1.1);
      if (vis.gvit > 0.02) { pose(bet.gelee, V(Math.sin(t * 0.4) * 0.1, mix(-1.4, 1.72, vis.gvit) + Math.sin(t * 0.8) * 0.04, mix(-5, -3.12, vis.gvit)), Math.sin(t * 0.2) * 0.15, null, 1.02); bet.gelee.u.eclat.value = 0.75 + e.gelee.emprise * 1.1; bet.gelee.u.k.value = 0; }
    }
    if (leurre) { rig.pts[1].position.copy(leurre); rig.pts[1].color.set(0xffd487); rig.pts[1].intensity = nomVue === 'cabine' ? 3.6 : 3; }
    else { const q = s.points[1]; if (nomVue !== 'cabine') { rig.pts[1].position.set(q[0], q[1], q[2]); rig.pts[1].color.set(q[3]); rig.pts[1].intensity = q[4]; } }
  }

  // L'attaque : la créature traverse la cabine jusqu'au joueur.
  function attaque(t, dt) {
    const a = vis.attaque; a.t += dt;
    const k = borne(a.t / 0.34, 0, 1), q = 1 - Math.pow(1 - k, 3), doux = memo.doux;
    camera.position.set(0, 1.32, 1.0);
    const f = V(-Math.sin(vis.yaw), 0, -Math.cos(vis.yaw));
    if (a.par === 'mer') {
      vis.eau = Math.min(2.7, vis.eau + dt * (0.5 + a.t * 1.5)); vis.sous = borne((vis.eau - 1.2) * 3, 0, 1);
      if (!doux) vis.secousse = 0.6; if (a.t > 2.7) finir(); return;
    }
    const F = { anselme: [1.7, 0.98, -0.43, 'attaque'], lison: [1.9, 1.1, 0.1, 'attaque'], coquette: [1.7, 0.92, 0.74], gelee: [1.6, 0.95, 1.16] }[a.par], b = bet[a.par], d = mix(F[0], F[1], q);
    b.objet.visible = true; b.objet.scale.setScalar(1);
    b.objet.position.copy(camera.position).addScaledVector(f, d); b.objet.position.y = F[2] + (1 - q) * -0.35;
    b.objet.rotation.set(0, vis.yaw, 0); if (F[3]) b.pose(F[3]); b.anime(t); b.peur(doux ? 0.5 : q, doux ? t * 0.2 : t); if (b.u) b.u.eclat.value = 0.24;
    rig.pts[0].position.copy(camera.position).addScaledVector(f, -0.05); rig.pts[0].position.y += 0.35; rig.pts[0].color.set(0xeaf6e6); rig.pts[0].intensity = doux ? 0.9 : 1.5 + Math.sin(t * 70) * 0.9;
    if (!doux) { vis.secousse = 1; vis.eclair = a.t < 0.07 ? 0.5 : 0; }
    if (a.t > 1.25) finir();
  }
  function finir() {
    const par = vis.attaque.par; vis.attaque = null; vis.noir = 0; vis.sous = 0; vis.secousse = 0; vis.eclair = 0; Son.silence();
    const m = X.morts[par]; $('d-titre').textContent = m[0]; $('d-texte').textContent = m[1]; $('d-conseil').textContent = m[2];
    for (const k in bet) if (bet[k].u) bet[k].u.k.value = 0;
    montrer('mort');
  }

  function cadrer(nom, t, dt) {
    const s = D.salles[nom], [p, c] = s.cam;
    let fov = s.fov;
    if (nom === 'cabine') {
      const menu = ecran === 'menu' || !partie;
      const cy = menu ? 0.1 + Math.sin(t * 0.1) * 0.05 : vis.cy, cp = menu ? 0.06 : vis.cp;
      if (!vis.attaque) { const a = 1 - Math.exp(-dt * 7.5); vis.yaw += (cy - vis.yaw) * a; vis.pit += (cp - vis.pit) * a; }
      camera.position.set(p[0], p[1] + Math.sin(t * 1.1) * 0.006, p[2]);
      camera.rotation.set(vis.pit, vis.yaw, Math.sin(t * 0.7) * 0.002);
      if (menu) camera.position.z = 0.35;
    } else {
      camera.position.set(p[0], p[1], p[2]); camera.lookAt(c[0], c[1], c[2]); camera.rotation.y += Math.sin(t * 0.24) * 0.1 - (camera.aspect > 1 ? 0.17 : 0);
      if (camera.aspect < 0.9) camera.rotation.x -= 0.34; // le plan occupe le bas de l'écran
    }
    if (vis.secousse > 0) { const q = vis.secousse * 0.028; camera.rotation.x += (Math.random() - 0.5) * q; camera.rotation.y += (Math.random() - 0.5) * q; camera.rotation.z += (Math.random() - 0.5) * q * 1.6; vis.secousse = Math.max(0, vis.secousse - dt * 1.8); }
    // sur écran étroit, on élargit pour garder la scène lisible
    if (camera.aspect < 1.25) fov = Math.min(100, 2 * Math.atan(Math.tan((fov * PI) / 360) * Math.min(1.75, 1.25 / camera.aspect)) * 180 / PI);
    camera.fov = fov; camera.updateProjectionMatrix();
  }

  function animerCabine(t, dt) {
    const s = D.salles.cabine, e = partie && ecran !== 'menu' ? partie.etat : null, a = Math.min(1, dt * 9);
    const lum = e ? e.lampe && !e.panne : true, vacille = lum && (Math.sin(t * 1.7) * Math.sin(t * 11.3) > 0.93 || (e && e.eau > 60 && Math.random() < 0.06)) ? 0.35 : 1;
    vis.lampe += ((lum ? 1 : 0) - vis.lampe) * Math.min(1, dt * 16);
    const L = vis.lampe * vacille;
    rig.cle.intensity = (ecran === 'menu' ? 9 : s.cle.i) * L; s.ampoule.emissiveIntensity = 0.05 + 6 * L;
    rig.hemi.intensity = mix(0.13, 0.85, L);
    const bal = Math.sin(t * 1.15) * 0.05; s.balancier.rotation.set(Math.sin(t * 0.9) * 0.03, 0, bal);
    rig.cle.position.set(0.1 + Math.sin(bal) * 0.3, 2.3, -0.2); rig.cle.target.position.set(0.1 + bal * 7, 0, -0.35 + Math.sin(t * 0.9) * 0.2);
    // écoutille
    const v = e && e.ecoutille ? 1 : 0, av = vis.porte; vis.porte += borne(v - vis.porte, -dt * 2.4, dt * 2.4); if (av !== vis.porte) s.rouler(vis.porte * vis.porte * (3 - 2 * vis.porte));
    if (!vis.attaque) {
      vis.projG += ((e && e.projecteur === 'g' ? 1 : 0) - vis.projG) * a; vis.projD += ((e && e.projecteur === 'd' ? 1 : 0) - vis.projD) * a;
      const f = Math.sin(t * 47) > 0.9 ? 0.6 : 1;
      if (vis.projD > vis.projG) { rig.pts[0].position.set(2.75, 2.25, -0.25); rig.pts[0].color.set(0xd6f0e4); rig.pts[0].intensity = 7 * vis.projD * f; }
      else { rig.pts[0].position.set(-2.62, 2.2, -0.2); rig.pts[0].color.set(0xe6f0cf); rig.pts[0].intensity = 7 * vis.projG * f; }
      if (e && K.ou(e, 'coquette') === 'grille' && !e.projecteur) { rig.pts[0].position.set(0.7, 2.12, -0.55); rig.pts[0].color.set(0xffb890); rig.pts[0].intensity = 0.35 + 0.75 * L; }
      if (!(e && K.ou(e, 'lison') === 'seuil')) { rig.pts[1].intensity = s.jourP || 0; }
    }
    const g = vis.gvit; rig.pts[2].intensity = 2.2 + g * (3.5 + (e ? e.gelee.emprise * 7 : 0)); rig.pts[2].position.set(0, 1.6, mix(-3.4, -2.55, g)); rig.pts[2].color.set(g > 0.3 ? 0x74dccc : 0x2fb8a6);
    if (ecran === 'menu') rig.pts[2].intensity = 5;
    s.jour.value += ((partie && partie.aube ? 1 : 0) - s.jour.value) * Math.min(1, dt * 0.7);
    // eau et bateau
    const h = e ? 0.02 + (e.eau / 100) * 1.2 : 0.02; if (!vis.attaque) vis.eau += (h - vis.eau) * Math.min(1, dt * 2);
    s.niveau.position.y = vis.eau;
    s.bateau.position.set(-0.55 + Math.sin(t * 0.11) * 0.45, Math.max(0.02, vis.eau) + Math.sin(t * 1.6) * 0.008, -0.72 + Math.cos(t * 0.09) * 0.3); s.bateau.rotation.set(Math.sin(t * 1.3) * 0.05, t * 0.07, Math.sin(t * 1.7) * 0.06);
    if (e) { s.cadrans.bat(e.batterie / 100); s.cadrans.mer(K.maree(e)); s.cadrans.eau(e.eau / 100); s.ecran.emissiveIntensity = e.panne ? 0 : 0.5 + Math.sin(t * 30) * 0.05; }
    vis.jet = Math.max(0, vis.jet - dt * 0.8); s.jet.visible = vis.jet > 0.01; if (s.jet.visible) { s.jet.material.uniforms.c.value.setRGB(vis.jet, vis.jet * 1.05, vis.jet); s.jet.scale.set(1 + (1 - vis.jet) * 1.6, 1 + (1 - vis.jet) * 0.8, 1 + (1 - vis.jet) * 1.6); }
  }

  // --- boucle ------------------------------------------------------------------
  let lent = 0, compte = 0, somme = 0, cadence = 0;
  function boucle(ms) {
    requestAnimationFrame(boucle);
    const brut = (ms - dernier) / 1000; dernier = ms;
    if (document.hidden) return;
    const dt = borne(brut, 0.001, vis.pasMax); temps += dt;
    if (ecran === 'jeu' && partie && !partie.etat.fin) jouer(dt);
    const e = partie && partie.etat, cam = ecran === 'jeu' && e && e.moniteur && !vis.attaque;
    const sonar = cam && e.cam === 'conduits', nom = cam && !sonar ? e.cam : 'cabine';
    const visible = ecran === 'jeu' || ecran === 'menu' || (ecran === 'gagne' && false);
    if (!visible) { mats.fin.uniforms.nuit.value = 0; }
    else {
      choisirVue(nom); cadrer(nom, temps, dt);
      D.eauU.t.value = temps; D.salles[nom].maj(temps);
      if (nom === 'cabine') animerCabine(temps, dt); else if (D.salles[nom].alarme) { const k = 0.5 + 0.5 * Math.sin(temps * 3); D.salles[nom].alarme.emissiveIntensity = 0.5 + 6 * k; rig.pts[0].intensity = 1 + 5 * k; }
      if (nom === 'bassin') D.salles.bassin.hublot.emissiveIntensity = e.lampe ? 1.3 : 0.05;
      placer(nom, temps, dt);
      for (const f of D.flaques) { f.material.uniforms.L.value.copy(rig.cle.position); f.material.uniforms.Lc.value.copy(rig.cle.color).multiplyScalar(rig.cle.intensity * 0.012); }
      const u = mats.fin.uniforms;
      vis.neige = Math.max(cam ? 0.03 + (e.eau > 60 ? 0.16 : 0) : 0, vis.neige - dt * 2.6);
      vis.noir += (1 - vis.noir) * Math.min(1, dt * 1.6);
      u.cam.value = cam ? 1 : 0; u.neige.value = sonar ? 0 : Math.min(1, vis.neige); u.hyp.value = e && ecran === 'jeu' && !vis.attaque ? e.gelee.emprise : 0;
      u.nuit.value = vis.noir * (sonar ? 0.06 : 1); u.sous.value = vis.sous || 0; u.eclair.value = vis.eclair;
      if (ecran === 'jeu' || ecran === 'menu') rendre(temps);
      if (sonar) dessinerSonar(temps);
    }
    // résolution adaptative
    if (visible && brut < 0.5) { somme += brut; if (++compte >= 50) { cadence = 50 / somme; if (memo.qualite === 'auto') { if (cadence < 38 && echelle > 0.45 && ++lent >= 2) { echelle *= 0.82; lent = 0; taille(); } else if (cadence >= 38) lent = 0; } compte = 0; somme = 0; } }
  }

  // --- partie ------------------------------------------------------------------
  function commencer(nuit, niveaux) {
    partie = { nuit, niveaux, etat: K.create({ nuit, niveaux, graine: (Math.random() * 1e9) | 0 }), radio: niveaux || !memo.radio ? [] : (X.radio[nuit - 1] || []).slice(), aube: false, ambiance: 4 };
    Object.assign(vis, { yaw: 0, pit: 0, cy: 0, cp: 0, porte: 0, lampe: 1, neige: 0, noir: 0, attaque: null, sous: 0, eau: 0.05, gvit: 0, eclair: 0, jet: 0 });
    D.salles.cabine.rouler(0); D.fissures(0); D.salles.cabine.jour.value = 0; cacherRadio();
    const m = niveaux ? ['Marée libre', 'À vos risques.'] : X.marees[nuit - 1];
    $('i-num').textContent = niveaux ? 'Kermor' : 'Marée ' + nuit; $('i-titre').textContent = m[0]; $('i-texte').textContent = m[1];
    montrer('intro'); Son.silence(); Son.jouer('corne', 0.7);
    const id = (partie.id = Math.random());
    setTimeout(() => { if (partie && partie.id === id && ecran === 'intro') lancer(); }, 3400);
  }
  function lancer() { $('h-nuit').textContent = partie.niveaux ? 'Marée libre' : 'Marée ' + partie.nuit; montrer('jeu'); majCommandes(); alerte(''); document.activeElement && document.activeElement.blur(); }

  function jouer(dt) {
    const e = partie.etat;
    e.regard = -vis.yaw * 180 / PI;
    if (tenuProj && !e.moniteur) K.projeter(e, cote()); else K.projeter(e, null);
    for (const ev of K.step(e, dt)) evenement(ev, e);
    // radio
    if (partie.radio.length && e.t >= partie.radio[0][0]) { const l = partie.radio.shift(); direRadio(l[1]); }
    if (radioFin && temps > radioFin) cacherRadio();
    // ambiance
    partie.ambiance -= dt; if (partie.ambiance <= 0) { partie.ambiance = 3 + Math.random() * 7; Son.jouer(Math.random() < 0.62 ? 'goutte' : 'coque'); }
    const cab = !e.moniteur, seuil = K.ou(e, 'lison') === 'seuil', tri = K.ou(e, 'lison') === 'tribord';
    Son.niveau('mer', 0.34 + 0.2 * K.maree(e) + e.eau * 0.002); Son.niveau('lampe', e.lampe && cab ? 0.22 : 0); Son.niveau('neige', e.moniteur ? 0.14 + vis.neige * 0.7 : 0);
    Son.niveau('pompe', e.pompe ? 0.55 : 0); Son.niveau('projo', e.projecteur ? 0.6 : 0); Son.niveau('gratte', K.ou(e, 'coquette') === 'grille' ? 0.5 : 0);
    Son.niveau('chant', seuil ? 0.5 : tri ? 0.09 : 0, 0.4); Son.niveau('gelee', e.gelee.i >= 3 ? 0.35 + e.gelee.emprise * 0.8 : 0, 0.5);
    Son.niveau('coeur', Math.max(e.gelee.emprise, seuil ? e.lison.colere / 6 : 0, e.eau > 75 ? 0.6 : 0, e.panne ? 0.8 : 0) * 0.8, 0.3); Son.niveau('menu', 0);
    majHud(e);
  }

  function evenement(ev, e) {
    const vu = (salle) => { if (e.moniteur && e.cam === salle) vis.neige = 1.1; };
    const prox = { galerie: 0.12, hall: 0.18, atelier: 0.3, babord: 0.62, porte: 1 };
    switch (ev.type) {
      case 'anselmeBouge': Son.jouer('marche', prox[ev.lieu], -0.75); ['galerie', 'hall', 'atelier', 'babord'].forEach(vu); break;
      case 'anselmeRepart': Son.jouer('coup'); setTimeout(() => ecran === 'jeu' && Son.jouer('marche', 0.55, -0.8), 1700); break;
      case 'lisonBouge': Son.jouer('cliquetis', 0.7); ['grotte', 'tunnel', 'tribord'].forEach(vu); break;
      case 'lisonRepart': Son.jouer('cliquetis', 0.8); break;
      case 'coquetteBouge': if (ev.i > 1) Son.jouer('cliquetis', 0.3); break;
      case 'coquetteFuit': Son.jouer('crabe'); break;
      case 'geleeBouge': vu('bassin'); break;
      case 'eauHaute': alerte('L’eau atteint les câbles : tout consomme davantage'); Son.jouer('refus'); break;
      case 'pompeSec': Son.jouer('levier'); majCommandes(); break;
      case 'vapeur': Son.jouer('vapeur'); vis.jet = 1; vis.secousse = memo.doux ? 0 : 0.25; break;
      case 'vapeurVide': Son.jouer('refus'); alerte('La pression n’est pas revenue'); break;
      case 'panne': Son.jouer('panne'); tenuProj = false; cacherRadio(); partie.radio = []; alerte('Plus de courant'); majCommandes(); break;
      case 'fissure': D.fissures(ev.n); Son.jouer('fissure'); vis.secousse = memo.doux ? 0 : 0.5; break;
      case 'attaque': Son.silence(); Son.jouer('attaque', ev.par); if (ev.par === 'mer') Son.jouer('fissure'); tenuProj = false; vis.attaque = { par: ev.par, t: 0 }; e.moniteur = false; vis.neige = 0; vis.gvit = 0; cacherRadio(); $('hud').hidden = true; for (const k in bet) bet[k].objet.visible = false; break;
      case 'basseMer': gagner(); break;
    }
  }

  function gagner() {
    const p = partie; p.aube = true; p.etat.moniteur = false; p.etat.panne = false; vis.gvit = 0; tenuProj = false; Son.silence(); Son.niveau('mer', 0.3); Son.jouer('cloche'); Son.jouer('mouettes'); $('hud').hidden = true; cacherRadio();
    if (!p.niveaux) { if (p.nuit < 5) memo.nuit = Math.max(memo.nuit, p.nuit + 1); else if (p.nuit === 5) memo.finie = true; else memo.grande = true; garder(); }
    setTimeout(() => {
      if (partie !== p) return;
      const f = $('g-page'); f.textContent = ''; f.className = 'feuille'; f.hidden = false;
      const par = (t) => { const q = document.createElement('p'); q.textContent = t; f.append(q); };
      $('g-titre').textContent = 'Basse mer'; $('g-suite').hidden = false;
      if (p.niveaux) { f.hidden = true; $('g-suite').hidden = true; $('g-titre').textContent = 'Marée libre tenue'; }
      else if (p.nuit === 5) { f.className = 'feuille plaque'; f.textContent = X.finale[0]; const s = document.createElement('small'); s.textContent = X.finale[1]; f.append(s); $('g-titre').textContent = 'Au matin, derrière la vitre'; $('g-suite').textContent = 'Affronter la grande marée'; }
      else if (p.nuit === 6) { X.finGrande.forEach(par); $('g-titre').textContent = 'Fin'; $('g-suite').hidden = true; }
      else { X.pages[p.nuit - 1].forEach(par); $('g-suite').textContent = 'Marée ' + (p.nuit + 1); }
      vis.noir = 0; montrer('gagne');
    }, 5600);
  }

  // --- tableau de bord ----------------------------------------------------------
  let radioFin = 0, tFrappe = 0, tAlerte = 0;
  function direRadio(t) { $('radio').hidden = false; const p = $('r-texte'); let i = 0; clearInterval(tFrappe); p.textContent = ''; Son.jouer('radio', t.length / 5); tFrappe = setInterval(() => { if (ecran !== 'jeu') return; i += 2; p.textContent = t.slice(0, i); if (i >= t.length) clearInterval(tFrappe); }, 34); radioFin = temps + 4.4 + t.length * 0.045; }
  function cacherRadio() { $('radio').hidden = true; radioFin = 0; clearInterval(tFrappe); }
  function alerte(t) { const a = $('alerte'); clearTimeout(tAlerte); if (!t) { a.className = ''; return; } a.textContent = t; a.className = 'vu'; tAlerte = setTimeout(() => (a.className = ''), 3200); }
  const chemin = (() => { let d = 'M0 6'; for (let x = 4; x <= 200; x += 4) d += ` L${x} ${(6 + (1 - (1 + Math.cos((PI * x) / 200)) / 2) * 42).toFixed(1)}`; return d; })();
  const el = {}; ['h-reste', 'h-bat', 'h-eau', 'b-bat', 'b-eau'].forEach((i) => (el[i] = $(i)));
  const pips = [...$('h-pips').children], [courbe, fait] = document.querySelectorAll('#j-mer path'), point = document.querySelector('#j-mer circle');
  courbe.setAttribute('d', chemin); fait.setAttribute('d', chemin); fait.setAttribute('pathLength', '1');
  const ecrire = (n, t) => { if (n.textContent !== t) n.textContent = t; };
  function majHud(e) {
    const p = borne(e.t / e.duree, 0, 1), mn = Math.ceil(((1 - p) * 372) / 4) * 4;
    ecrire(el['h-reste'], 'Basse mer dans ' + (mn / 60 | 0) + ' h ' + String(mn % 60).padStart(2, '0'));
    fait.style.strokeDasharray = p + ' 2'; point.setAttribute('cx', p * 200); point.setAttribute('cy', 6 + (1 - K.maree(e)) * 42);
    ecrire(el['h-bat'], Math.ceil(e.batterie) + ' %'); el['b-bat'].style.transform = `scaleX(${e.batterie / 100})`; el['h-bat'].parentNode.classList.toggle('bas', e.batterie < 20);
    ecrire(el['h-eau'], Math.round(e.eau) + ' %'); el['b-eau'].style.transform = `scaleX(${e.eau / 100})`; el['h-eau'].parentNode.classList.toggle('bas', e.eau > 60);
    const n = K.appareils(e); pips.forEach((q, i) => (q.className = i < n ? 'on' : ''));
    $('c-vapeur').style.setProperty('--k', e.vapeurPrete > 0 ? 1 - e.vapeurPrete / K.RECHARGE_VAPEUR : 0); $('c-pompe').classList.toggle('alerte', e.eau > 55 && !e.pompe);
    $('c-projecteur').classList.toggle('on', !!e.projecteur);
  }
  function majCommandes() {
    const e = partie && partie.etat; if (!e) return;
    for (const c of ['ecoutille', 'moniteur', 'lampe', 'pompe']) { const b = $('c-' + c); b.classList.toggle('on', e[c]); b.setAttribute('aria-pressed', e[c]); }
    document.querySelectorAll('#commandes button').forEach((b) => (b.disabled = e.panne)); $('c-projecteur').disabled = e.panne || e.moniteur;
    $('c-vapeur').hidden = !(e.niveaux.coquette > 0); $('moniteur').hidden = !e.moniteur; $('hud').classList.toggle('moni', e.moniteur); $('vue').classList.toggle('noir', e.moniteur && e.cam === 'conduits'); $('m-nom').textContent = K.SALLES[e.cam]; $('sonar').hidden = e.cam !== 'conduits'; $('m-etat').textContent = e.cam === 'conduits' ? 'Écho actif' : 'En direct';
    document.querySelectorAll('#plan .s').forEach((g) => { g.classList.toggle('on', g.dataset.s === e.cam); g.setAttribute('aria-pressed', g.dataset.s === e.cam); });
  }

  // plan de l'océanarium
  const PLAN = [['galerie', 8, 12, 92, 46, 'Galerie'], ['hall', 8, 72, 92, 46, 'Hall'], ['atelier', 8, 132, 92, 46, 'Atelier'], ['babord', 70, 200, 66, 34, 'Bâbord'], ['grotte', 240, 12, 92, 54, 'Grotte'], ['tunnel', 240, 82, 92, 74, 'Tunnel'], ['tribord', 204, 200, 66, 34, 'Tribord'], ['bassin', 170, 66, 54, 0, 'Bassin'], ['conduits', 124, 136, 92, 32, 'Sonar']];
  $('plan').innerHTML = '<path class="lien" d="M54 58v14M54 118v14M54 178v39h16M136 217h68M286 66v16M286 156v61h-16"/>' + PLAN.map(([s, x, y, w, h, n]) => `<g class="s" data-s="${s}" tabindex="0" role="button" aria-label="${K.SALLES[s]}">` + (s === 'bassin' ? `<circle cx="${x}" cy="${y}" r="${w}"/><text x="${x}" y="${y + 4}">${n}</text>` : `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4"${s === 'conduits' ? ' stroke-dasharray="5 4"' : ''}/><text x="${x + w / 2}" y="${y + h / 2 + 5}">${n}</text>`) + '</g>').join('') + '<g class="vous"><circle cx="170" cy="217" r="25"/><text x="170" y="221">Vous</text></g>';
  const allerCam = (s) => { const e = partie && partie.etat; if (!e || !e.moniteur || e.cam === s) return; e.cam = s; vis.neige = 0.75; Son.jouer('canal'); majCommandes(); };
  $('plan').addEventListener('click', (ev) => { const g = ev.target.closest('.s'); if (g) allerCam(g.dataset.s); });
  $('plan').addEventListener('keydown', (ev) => { const g = ev.target.closest('.s'); if (g && ev.key === 'Enter') allerCam(g.dataset.s); });

  // sonar des conduits
  const CONDUIT = [[70, 80], [190, 80], [190, 210], [400, 210], [400, 110], [560, 110], [560, 330], [360, 330], [360, 400]], sc = $('sonar').getContext('2d');
  const long = CONDUIT.slice(1).map((p, i) => Math.hypot(p[0] - CONDUIT[i][0], p[1] - CONDUIT[i][1])), tot = long.reduce((a, b) => a + b);
  function surConduit(k) { let d = k * tot; for (let i = 0; i < long.length; i++) { if (d <= long[i]) { const q = d / long[i]; return [mix(CONDUIT[i][0], CONDUIT[i + 1][0], q), mix(CONDUIT[i][1], CONDUIT[i + 1][1], q)]; } d -= long[i]; } return CONDUIT[CONDUIT.length - 1]; }
  let echo = 0;
  function dessinerSonar(t) {
    const e = partie.etat, c = sc; c.clearRect(0, 0, 720, 460); c.lineJoin = c.lineCap = 'round';
    const tr = (l, s) => { c.lineWidth = l; c.strokeStyle = s; c.beginPath(); CONDUIT.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke(); };
    tr(46, '#2f8a80'); tr(40, '#04211f');
    const ph = (t * 0.42) % 1, [x0, y0] = CONDUIT[CONDUIT.length - 1]; c.save(); c.beginPath(); CONDUIT.forEach((p) => c.rect(p[0] - 21, p[1] - 21, 42, 42)); for (let i = 1; i < CONDUIT.length; i++) { const a = CONDUIT[i - 1], b = CONDUIT[i]; c.rect(Math.min(a[0], b[0]) - 20, Math.min(a[1], b[1]) - 20, Math.abs(a[0] - b[0]) + 40, Math.abs(a[1] - b[1]) + 40); } c.clip();
    for (let i = 0; i < 3; i++) { const r = ((ph + i / 3) % 1) * 620; c.strokeStyle = `rgba(92,224,204,${0.75 * (1 - r / 620)})`; c.lineWidth = 7; c.beginPath(); c.arc(x0, y0, r, 0, 7); c.stroke(); } c.restore();
    c.fillStyle = '#e6efe2'; c.font = '600 28px Barlow, sans-serif'; c.textAlign = 'left'; c.fillText('Atelier', 48, 46); c.fillText('Grille de la cabine', 396, 414);
    if (e.niveaux.coquette > 0) { const k = [0.03, 0.28, 0.52, 0.78, 1][e.coquette.i], [x, y] = surConduit(k), d = Math.hypot(x - x0, y - y0), a = Math.min(...[0, 1, 2].map((i) => Math.abs(((ph + i / 3) % 1) * 620 - d))); if (a < 16) echo = 1; echo *= 0.965; c.fillStyle = `rgba(255,106,74,${echo})`; for (let i = 0; i < 9; i++) { const q = i * 0.7 + t * 0.4, r = i ? 15 : 0; c.beginPath(); c.ellipse(x + Math.cos(q) * r, y + Math.sin(q) * r * 0.7, i ? 4 : 11, i ? 4 : 9, 0, 0, 7); c.fill(); } }
  }

  // --- commandes -----------------------------------------------------------------
  let tenuProj = false;
  const cote = () => (vis.yaw > 0.22 ? 'g' : vis.yaw < -0.22 ? 'd' : 'g');
  function commande(c) {
    const e = partie && partie.etat; if (ecran !== 'jeu' || !e || e.fin) return;
    if (c === 'vapeur') { if (e.niveaux.coquette > 0) K.vapeur(e).forEach((v) => evenement(v, e)); return; }
    if (!K.bascule(e, c)) { Son.jouer('refus'); if (c === 'pompe' && !e.panne) alerte('La cabine est déjà sèche'); return; }
    if (c === 'ecoutille') Son.jouer('porte'); else if (c === 'moniteur') { Son.jouer('ecran'); vis.neige = 0.8; tenuProj = false; } else Son.jouer('levier');
    majCommandes();
  }
  function projo(v) { const e = partie && partie.etat; if (v && (ecran !== 'jeu' || !e || e.fin || e.panne || e.moniteur)) return; if (v !== tenuProj) { tenuProj = v; if (v) { Son.jouer('clic'); if (Math.abs(vis.yaw) < 0.22) vis.cy = 1; } } }
  document.querySelectorAll('#commandes button').forEach((b) => {
    if (b.dataset.c === 'projecteur') { b.addEventListener('pointerdown', (ev) => { ev.preventDefault(); projo(true); }); for (const n of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(n, () => projo(false)); b.addEventListener('contextmenu', (ev) => ev.preventDefault()); }
    else b.addEventListener('click', () => { commande(b.dataset.c); b.blur(); });
  });
  const TOUCHES = { f: 'ecoutille', l: 'lampe', p: 'pompe', v: 'vapeur', ' ': 'moniteur' }, fleche = { g: 0, d: 0 };
  addEventListener('keydown', (ev) => {
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const k = ev.key.toLowerCase();
    if (ecran === 'jeu' || ecran === 'intro') Son.demarrer();
    if (k === 'escape') { if (ecran === 'jeu') pause(); else if (ecran === 'pause') reprendre(); else if (ecran === 'carnet' || ecran === 'options') montrer(retour); else if (ecran === 'libre') montrer('menu'); return; }
    if (ecran === 'intro' && (k === ' ' || k === 'enter')) { ev.preventDefault(); lancer(); return; }
    if (ecran !== 'jeu') return;
    if (k === 'arrowleft') fleche.g = 1; else if (k === 'arrowright') fleche.d = 1; else if (k === 'd') projo(true);
    else if (TOUCHES[k]) { ev.preventDefault(); if (!ev.repeat) commande(TOUCHES[k]); }
  });
  addEventListener('keyup', (ev) => { const k = ev.key.toLowerCase(); if (k === 'd') projo(false); if (k === 'arrowleft') fleche.g = 0; if (k === 'arrowright') fleche.d = 0; });
  setInterval(() => { if (ecran === 'jeu' && (fleche.g || fleche.d)) viser(vis.cy + (fleche.g - fleche.d) * 0.05 * (memo.sens / 100), vis.cp); }, 16);
  const viser = (y, p) => { vis.cy = borne(y, -1.12, 1.12); vis.cp = borne(p, -0.3, 0.32); };
  // souris : regarder vers les bords tourne la tête ; doigt : glisser
  let doigt = null;
  addEventListener('pointermove', (ev) => {
    if (ecran !== 'jeu' || !partie || partie.etat.moniteur) return;
    if (ev.pointerType === 'mouse') { if (tenuProj && ev.buttons) return; const x = ev.clientX / innerWidth * 2 - 1, y = ev.clientY / innerHeight * 2 - 1; const s = memo.sens / 100, q = Math.sign(x) * Math.pow(borne(Math.abs(x) * (0.75 + 0.35 * s), 0, 1), 1.25); viser(-q * 1.12, -y * 0.2); }
    else if (doigt && doigt.id === ev.pointerId) { viser(doigt.y + (ev.clientX - doigt.x0) / innerWidth * 2.6 * (memo.sens / 100), doigt.p + (ev.clientY - doigt.y0) / innerHeight * 0.8); }
  });
  $('vue').addEventListener('pointerdown', (ev) => { Son.demarrer(); if (ev.pointerType !== 'mouse') doigt = { id: ev.pointerId, x0: ev.clientX, y0: ev.clientY, y: vis.cy, p: vis.cp }; });
  addEventListener('pointerup', () => (doigt = null)); addEventListener('pointercancel', () => (doigt = null));

  function pause() { if (!partie || partie.etat.fin) return; tenuProj = false; montrer('pause'); Son.pause(true); }
  function reprendre() { Son.pause(false); montrer('jeu'); }
  document.addEventListener('visibilitychange', () => { if (document.hidden && ecran === 'jeu') pause(); });
  addEventListener('blur', () => { projo(false); fleche.g = fleche.d = 0; });

  // --- menus -----------------------------------------------------------------------
  function menu() {
    partie = null; Son.pause(false); Son.silence(); Son.niveau('menu', 0.6, 1.2); Son.niveau('mer', 0.3, 1);
    vis.attaque = null; vis.gvit = 0; vis.noir = 0; vis.sous = 0; D.fissures(0); D.salles.cabine.rouler(0); vis.porte = 0; D.salles.cabine.barreaux.visible = true;
    $('m-continuer').textContent = memo.nuit > 1 ? 'Continuer : marée ' + memo.nuit : 'Prendre la veille'; $('m-nouvelle').hidden = memo.nuit === 1; $('m-grande').hidden = !memo.finie; $('m-libre').hidden = !memo.finie;
    montrer('menu');
  }
  function carnet(d) {
    retour = d; const c = $('carnet'); c.textContent = '';
    for (const [n, nom, txt, conseil] of X.carnet) { const a = document.createElement('article'), ok = memo.nuit >= n || (partie && partie.nuit >= n); if (!ok) a.className = 'secret'; const h = document.createElement('h3'), p = document.createElement('p'); h.textContent = ok ? nom : '…'; p.textContent = ok ? txt : 'Page collée par l’humidité. Elle s’ouvrira à la marée ' + n + '.'; a.append(h, p); if (ok) { const q = document.createElement('p'); q.textContent = conseil; a.append(q); } c.append(a); }
    const a = document.createElement('article'), h = document.createElement('h3'), p = document.createElement('p'); h.textContent = 'Commandes'; p.textContent = 'Souris ou flèches : regarder. Espace : moniteur. F : écoutille. D (maintenu) : projecteur. L : lampe. P : pompe. V : vapeur. Échap : pause. Sur téléphone : glisser pour regarder, boutons en bas.'; a.append(h, p); p.style.cssText = 'color:inherit;font-weight:400'; c.append(a);
    montrer('carnet');
  }
  function options(d) { retour = d; $('o-volume').value = memo.volume; $('o-sens').value = memo.sens; $('o-qualite').value = memo.qualite; $('o-doux').checked = memo.doux; $('o-radio').checked = memo.radio; montrer('options'); }
  const clic = (id, f) => $(id).addEventListener('click', () => { Son.demarrer(); Son.volume(memo.volume / 100); Son.jouer('clic'); f(); });
  clic('m-continuer', () => commencer(memo.nuit)); clic('m-nouvelle', () => { memo.nuit = 1; garder(); commencer(1); }); clic('m-grande', () => commencer(6)); clic('m-libre', () => montrer('libre'));
  clic('m-carnet', () => carnet('menu')); clic('m-options', () => options('menu')); clic('p-reprendre', reprendre); clic('p-carnet', () => carnet('pause')); clic('p-options', () => options('pause')); clic('p-menu', menu);
  clic('d-encore', () => commencer(partie.nuit, partie.niveaux)); clic('d-menu', menu); clic('g-suite', () => commencer(partie.nuit + 1)); clic('g-menu', menu); clic('b-pause', pause); clic('l-menu', menu); clic('r-couper', () => { if (partie) partie.radio = []; cacherRadio(); });
  document.querySelectorAll('.retour').forEach((b) => b.addEventListener('click', () => montrer(retour)));
  $('e-intro').addEventListener('click', () => ecran === 'intro' && lancer());
  $('o-volume').addEventListener('input', (e) => { memo.volume = +e.target.value; Son.volume(memo.volume / 100); garder(); }); $('o-sens').addEventListener('input', (e) => { memo.sens = +e.target.value; garder(); });
  $('o-qualite').addEventListener('change', (e) => { memo.qualite = e.target.value; echelle = 1; garder(); taille(); }); $('o-doux').addEventListener('change', (e) => { memo.doux = e.target.checked; Son.doux(memo.doux); garder(); }); $('o-radio').addEventListener('change', (e) => { memo.radio = e.target.checked; garder(); });
  $('o-plein').addEventListener('click', () => { const d = document; try { const p = d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* refusé */ } });
  const NOMS = { anselme: 'Anselme', lison: 'Lison', coquette: 'Coquette', gelee: 'Dame Gelée' };
  $('l-reglages').innerHTML = Object.keys(NOMS).map((k) => `<label for="l-${k}">${NOMS[k]} <output id="v-${k}">10</output></label><input id="l-${k}" type="range" min="0" max="20" value="10">`).join('');
  Object.keys(NOMS).forEach((k) => $('l-' + k).addEventListener('input', (e) => ($('v-' + k).textContent = e.target.value)));
  clic('l-go', () => { perso = {}; Object.keys(NOMS).forEach((k) => (perso[k] = +$('l-' + k).value)); perso.eau = 1.05; commencer(5, perso); });

  // --- démarrage ---------------------------------------------------------------------
  async function demarrer() {
    const pas = (k, t) => { $('ch-barre').style.transform = `scaleX(${k})`; if (t) $('ch-texte').textContent = t; return new Promise((r) => setTimeout(r, 0)); };
    await pas(0.02);
    if (document.fonts) { try { await Promise.all(['40px Limelight', '600 20px Barlow', '20px Kalam'].map((f) => document.fonts.load(f))); } catch (e) { /* polices de secours */ } }
    try { preparerRendu(); } catch (e) { console.error(e); $('ch-texte').textContent = 'Votre navigateur n’a pas pu ouvrir la 3D (WebGL). Dans Firefox, activez l’accélération matérielle dans les paramètres, puis rechargez la page.'; return; }
    await Tex.preparer((k) => { $('ch-barre').style.transform = `scaleX(${0.05 + k * 0.6})`; });
    await pas(0.68, 'On réveille les pensionnaires…');
    D = Decors.creer(scene);
    await pas(0.78);
    bet.anselme = Creatures.scaphandre(); bet.lison = Creatures.baudroie(); bet.coquette = Creatures.crabe(); bet.gelee = Creatures.meduse();
    for (const k in bet) scene.add(bet[k].objet);
    // premier rendu de chaque salle, pour qu'aucune ne saccade en jeu
    const noms = Object.keys(D.salles);
    for (let i = 0; i < noms.length; i++) { choisirVue(noms[i]); cadrer(noms[i], 0, 0.02); for (const k in bet) bet[k].objet.position.set(0, 0, 0); rendre(0); R.clear(); await pas(0.8 + (0.2 * (i + 1)) / noms.length, 'On ferme les écoutilles…'); }
    Son.doux(memo.doux); menu(); dernier = performance.now(); requestAnimationFrame(boucle);
  }
  // accès réservé aux tests automatiques
  window.__kermor = { get e() { return partie && partie.etat; }, vis, memo, commencer, lancer, viser, commande, evenement, get ecran() { return ecran; }, get cadence() { return cadence; }, get temps() { return temps; }, get echelle() { return echelle; }, K };
  demarrer().catch((e) => { console.error(e); $('ch-texte').textContent = 'Le jeu n’a pas pu démarrer : ' + e.message; });
})();
