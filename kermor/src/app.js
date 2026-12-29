// Affichage, commandes et déroulement de « Minuit à Kermor ».
(function () {
  'use strict';
  const K = window.Kermor, EQUIPE = K.EQUIPE, X = window.Textes, $ = (i) => document.getElementById(i);
  const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI;
  const borne = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t;

  // --- sauvegarde ------------------------------------------------------------
  const memo = { nuit: 1, finie: false, grande: false, faites: [], volume: 80, sens: 100, qualite: 'auto', doux: matchMedia('(prefers-reduced-motion: reduce)').matches, radio: true, dernier: null };
  try { Object.assign(memo, JSON.parse(localStorage.getItem('kermor') || '{}')); } catch (e) { /* stockage indisponible */ }
  if (!Array.isArray(memo.faites)) memo.faites = [];
  // sauvegardes d'avant le choix libre des marées
  if (!memo.faites.length) { for (let i = 1; i < memo.nuit; i++) memo.faites.push(i); if (memo.finie) memo.faites.push(5); if (memo.grande) memo.faites.push(6); }
  const garder = () => { try { localStorage.setItem('kermor', JSON.stringify(memo)); } catch (e) { /* idem */ } };

  // --- écrans ----------------------------------------------------------------
  const ECRANS = ['charge', 'menu', 'marees', 'intro', 'pause', 'mort', 'gagne', 'carnet', 'options', 'libre'];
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
  let vol, occ, lisse, blanc, act, R, scene, camera, D, vueNom = null, rig, rt = {}, post, postScene, postCam, quad, mats, caus, echelle = 1, bet = {};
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
    rig = { proj: new THREE.SpotLight(0xffffff, 0, 0, 0.6, 0.45, 1.5), hemi: new THREE.HemisphereLight(0xffffff, 0x000000, 0.4), cle: new THREE.SpotLight(0xffffff, 0, 0, 1, 0.65, 1.6), caus: new THREE.SpotLight(0xa8f0dc, 0, 0, 0.9, 0.4, 1.4), pts: [0, 1, 2].map(() => new THREE.PointLight(0xffffff, 0, 0, 1.7)) };
    rig.cle.castShadow = true; rig.cle.shadow.mapSize.set(1024, 1024); rig.cle.shadow.camera.near = 0.15; rig.cle.shadow.camera.far = 16; rig.cle.shadow.bias = -0.0008; rig.cle.shadow.normalBias = 0.02;
    rig.proj.castShadow = true; rig.proj.shadow.camera.near = 0.2; rig.proj.shadow.camera.far = 16; rig.proj.shadow.bias = -0.0009; rig.proj.shadow.normalBias = 0.02;
    rig.caus.map = caus.rt.texture;
    scene.add(rig.proj, rig.proj.target, rig.hemi, rig.cle, rig.cle.target, rig.caus, rig.caus.target, ...rig.pts);

    Nuances.preparerCiel();
    vol = Nuances.volumetrie(); occ = Nuances.occlusion(); lisse = Nuances.lisser(); blanc = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blanc.needsUpdate = true;
    postScene = new THREE.Scene(); postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; postScene.add(quad);
    const vs = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }';
    mats = {
      clair: new THREE.ShaderMaterial({ uniforms: { a: { value: null } }, vertexShader: vs, depthTest: false, fragmentShader: 'uniform sampler2D a; varying vec2 u; void main(){ vec3 c=min(texture2D(a,u).rgb,vec3(12.)); float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(.75,2.4,l),1.); }' }),
      flou: new THREE.ShaderMaterial({ uniforms: { a: { value: null }, d: { value: new THREE.Vector2() } }, vertexShader: vs, depthTest: false, fragmentShader: 'uniform sampler2D a; uniform vec2 d; varying vec2 u; void main(){ vec3 c=texture2D(a,u).rgb*.2; for(int i=1;i<6;i++){ float k=float(i); float w=.18*exp(-k*k*.09); c+=(texture2D(a,u+d*k*1.4).rgb+texture2D(a,u-d*k*1.4).rgb)*w; } gl_FragColor=vec4(c*.82,1.); }' }),
      fin: new THREE.ShaderMaterial({
        uniforms: { a: { value: null }, b: { value: null }, v: { value: null }, vk: { value: 1 }, o: { value: null }, ok: { value: 0 }, obs: { value: 0 }, vue: { value: 0 }, gout: { value: 0 }, chal: { value: new THREE.Vector3() }, t: { value: 0 }, cam: { value: 0 }, neige: { value: 0 }, hyp: { value: 0 }, nuit: { value: 1 }, sous: { value: 0 }, eclair: { value: 0 }, res: { value: new THREE.Vector2(1, 1) } },
        vertexShader: vs, depthTest: false,
        fragmentShader: `uniform sampler2D a,b,v,o; uniform float vk,ok,obs,vue,gout,t,cam,neige,hyp,nuit,sous,eclair; uniform vec2 res; uniform vec3 chal; varying vec2 u;
          float h(vec2 p){ p=fract(p*vec2(443.897,441.423)); p+=dot(p,p.yx+19.19); return fract((p.x+p.y)*p.x); }
          ${Nuances.OBJECTIF}
          vec3 tm(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
          void main(){ vec2 p=u, q=u-.5; float r2=dot(q,q);
            p=.5+q*(1.+cam*(r2*.17-.03));
            float bande=step(.985-neige*.35,h(vec2(floor(p.y*38.),floor(t*17.)))); p.x+=(cam*.004+neige*.09)*bande*(h(vec2(floor(p.y*120.),floor(t*31.)))-.5)*2.;
            p.y+=neige*.05*sin(t*37.);
            float an=atan(q.y,q.x), l=length(q); p+=hyp*vec2(cos(an),sin(an))*sin(l*34.-t*5.)*.013*smoothstep(.02,.4,l); p+=hyp*.012*vec2(sin(t*2.+q.y*9.),cos(t*1.7+q.x*8.));
            p+=sous*.012*vec2(sin(u.y*17.+t*4.),cos(u.x*14.+t*3.));
            vec2 pe=p, as=vec2(res.x/res.y,1.); if(gout>.01) p+=gouttes(u*as,t)*gout; // gouttes sur l'objectif ou buée sur la visière
            if(chal.z>.01){ float dc=length((u-chal.xy)*as); p+=chal.z*.0055*vec2(sin(u.y*74.-t*21.)+sin(u.y*33.+u.x*41.-t*14.),cos(u.x*63.+t*12.)*.6)*smoothstep(.6,0.,dc); } // air brûlant
            float ca=.0011+cam*.0016+neige*.006+hyp*.006; vec2 d=q*ca*4.;
            vec3 c=vec3(texture2D(a,p+d).r,texture2D(a,p).g,texture2D(a,p-d).b); if(ok>0.){ float oc=texture2D(o,p).r; c*=mix(1.,mix(oc,1.,smoothstep(.5,2.2,max(c.r,max(c.g,c.b)))),ok); }
            c+=texture2D(b,p).rgb*(.75+hyp*1.4)+texture2D(v,p).rgb*vk;
            c=mix(c,vec3(.02,.13,.12)*(.4+c.g),sous*.65);
            c+=vec3(.08,.30,.27)*hyp*(.12+.6*r2);
            c=tm(c*(1.25+cam*.55)*nuit*mix(1.,mix(.45,1.1,vue),obs)); c=pow(c,vec3(1./2.2));
            float g=h(u*res*.5+fract(t)*91.)-.5; float lum=dot(c,vec3(.3,.6,.1));
            // dans le noir, l'œil perd les couleurs et ne garde que des masses bleutées
            { float ba=obs*(1.-smoothstep(.10,.42,lum)); c=mix(c,vec3(lum)*vec3(.58,.86,1.02),ba*.85); c=max(c-ba*(.012+.03*r2),0.); c*=1.-ba*.35*smoothstep(.02,.3,r2); }
            vec3 tube=mix(vec3(lum),c,.34)*vec3(.80,1.06,.96); tube*=.90+.10*sin(p.y*res.y*1.6); tube+=.02*smoothstep(.0,.04,abs(fract(p.y*.5-t*.09)-.5)-.46);
            c=mix(c,tube,cam); c+=g*(.045+cam*.075)*mix(1.,clamp(lum*9.+.16,0.,1.),obs); c=mix(c,vec3(h(u*res*.33+t*7.))*vec3(.7,.86,.8),clamp(neige,0.,1.)*.8);
            c*=1.-smoothstep(.13,.62,r2)*(.78+cam*.2); if(cam>.5){ vec2 e=abs(pe-.5); c*=1.-smoothstep(.49,.503,max(e.x,e.y)); }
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
    rt.a.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
    const dv = q === 'haute' ? 2 : q === 'basse' ? 4 : 3, wv = Math.max(1, Math.round(W / dv)), hv = Math.max(1, Math.round(H / dv));
    rt.v = new THREE.WebGLRenderTarget(wv, hv, Object.assign({ depthBuffer: false }, o)); rt.w = new THREE.WebGLRenderTarget(wv, hv, Object.assign({ depthBuffer: false }, o));
    if (q !== 'basse') for (const k of ['o', 'p']) rt[k] = new THREE.WebGLRenderTarget(W >> 1 || 1, H >> 1 || 1, Object.assign({ depthBuffer: false }, o));
    vol.uniforms.nb.value = q === 'haute' ? 26 : q === 'basse' ? 9 : 15;
    const om = q === 'haute' ? 2048 : q === 'basse' ? 512 : 1024;
    for (const l of [rig.cle, rig.proj]) if (l.shadow.mapSize.x !== om) { l.shadow.mapSize.set(om, om); if (l.shadow.map) { l.shadow.map.dispose(); l.shadow.map = null; } }
    camera.aspect = w / h; mats.fin.uniforms.res.value.set(W, H);
    R.shadowMap.needsUpdate = true;
  }
  function lumiereVolumique(s) {
    const k = s.volume === undefined ? 1 : s.volume; mats.fin.uniforms.vk.value = k; mats.fin.uniforms.v.value = rt.v.texture;
    if (!k) return;
    const u = vol.uniforms; u.nappe.value = s.nappe || 0; u.prof.value = rt.a.depthTexture; u.inv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); u.oeil.value.copy(camera.position);
    [rig.cle, rig.proj].forEach((l, i) => {
      u.lP.value[i].copy(l.position); u.lD.value[i].copy(l.target.position).sub(l.position).normalize(); u.lC.value[i].set(l.color.r, l.color.g, l.color.b).multiplyScalar(l.intensity * (i ? 0.02 : 0.011));
      u.lA.value[i].set(Math.cos(l.angle), Math.cos(l.angle * (1 - l.penumbra))); u.lM.value[i].copy(l.shadow.matrix); u['o' + i].value = l.shadow.map ? l.shadow.map.texture : blanc;
    });
    rig.pts.forEach((l, i) => { u.pP.value[i].copy(l.position); u.pC.value[i].set(l.color.r, l.color.g, l.color.b).multiplyScalar(l.intensity); });
    passe(vol, rt.v); const f = mats.flou.uniforms;
    f.a.value = rt.v.texture; f.d.value.set(0.75 / rt.v.width, 0); passe(mats.flou, rt.w); f.a.value = rt.w.texture; f.d.value.set(0, 0.75 / rt.v.height); passe(mats.flou, rt.v);
  }
  // Ombres de contact : calculées à demi-résolution, puis lissées sans baver sur les arêtes.
  function contact(s) {
    const f = mats.fin.uniforms; f.ok.value = rt.o ? (s.contact === undefined ? 0.9 : s.contact) : 0; if (!rt.o) { f.o.value = blanc; return; }
    const u = occ.uniforms; u.prof.value = rt.a.depthTexture; u.pInv.value.copy(camera.projectionMatrixInverse); u.px.value.set(1 / rt.o.width, 1 / rt.o.height); u.ech.value.set(camera.projectionMatrix.elements[0] / 2, camera.projectionMatrix.elements[5] / 2);
    passe(occ, rt.o); const l = lisse.uniforms; l.a.value = rt.o.texture; l.d.value.set(1 / rt.o.width, 0); passe(lisse, rt.p); l.a.value = rt.p.texture; l.d.value.set(0, 1 / rt.o.height); passe(lisse, rt.o); f.o.value = rt.o.texture;
  }
  const passe = (m, cible) => { quad.material = m; R.setRenderTarget(cible); R.render(postScene, postCam); };
  function rendre(t) {
    const s = D.salles[vueNom];
    if (s.caustiques) { caus.u.t.value = t; R.setRenderTarget(caus.rt); R.render(caus.sc, postCam); }
    if (vueNom === 'jetee') { R.setRenderTarget(Nuances.ciel.rt); R.render(Nuances.ciel.scene, postCam); }
    rig.proj.shadow.autoUpdate = rig.proj.intensity > 0.01;
    R.setRenderTarget(rt.a); R.render(scene, camera);
    lumiereVolumique(s); contact(s);
    mats.clair.uniforms.a.value = rt.a.texture; passe(mats.clair, rt.b);
    const f = mats.flou.uniforms, px = 1 / rt.b.width, py = 1 / rt.b.height;
    for (const k of [1, 2.2]) { f.a.value = rt.b.texture; f.d.value.set(px * k, 0); passe(mats.flou, rt.c); f.a.value = rt.c.texture; f.d.value.set(0, py * k); passe(mats.flou, rt.b); }
    const u = mats.fin.uniforms; u.a.value = rt.a.texture; u.b.value = rt.b.texture; u.t.value = t % 100; passe(mats.fin, null);
  }

  // Les reflets d'ambiance éclairent tout, même lampe éteinte : on les coupe avec elle.
  let refletsMat = [], reflet = 1;
  function recenser() { const vus = new Map(); scene.traverse((o) => { for (const m of [].concat(o.material || [])) if (m.isMeshStandardMaterial) vus.set(m, m.envMapIntensity); }); refletsMat = [...vus]; }
  function refleter(k) { if (Math.abs(k - reflet) < 0.004) return; reflet = k; for (const [m, v] of refletsMat) m.envMapIntensity = v * k; }

  function choisirVue(nom) {
    if (vueNom === nom) return;
    if (vueNom) D.salles[vueNom].g.visible = false;
    vueNom = nom; if (nom !== 'cabine') refleter(1);
    const s = D.salles[nom]; s.g.visible = true;
    scene.fog.color.set(s.teinte); scene.fog.density = s.brume; scene.background.set(s.teinte);
    rig.hemi.color.set(s.hemi[0]); rig.hemi.groundColor.set(s.hemi[1]); rig.hemi.intensity = s.hemi[2];
    rig.cle.position.set(...s.cle.p); rig.cle.target.position.set(...s.cle.v); rig.cle.color.set(s.cle.c); rig.cle.intensity = s.cle.i; rig.cle.angle = s.cle.a; rig.cle.decay = s.cle.d === undefined ? 1.6 : s.cle.d;
    rig.cle.shadow.camera.far = s.cle.loin || 16; rig.cle.shadow.camera.near = s.cle.loin ? 4 : 0.15; rig.cle.shadow.camera.updateProjectionMatrix();
    const o = s.second; rig.proj.intensity = o ? o.i : 0; if (o) { rig.proj.position.set(...o.p); rig.proj.target.position.set(...o.v); rig.proj.color.set(o.c); rig.proj.angle = o.a; }
    const c = s.caustiques; rig.caus.intensity = c ? c.i : 0; if (c) { rig.caus.position.set(...c.p); rig.caus.target.position.set(...c.v); rig.caus.angle = c.a; }
    rig.pts.forEach((p, i) => { const q = s.points[i]; p.intensity = q ? q[4] : 0; if (q) { p.position.set(q[0], q[1], q[2]); p.color.set(q[3]); } });
  }

  // --- état d'affichage --------------------------------------------------------
  const vis = { yaw: 0, pit: 0, cy: 0, cp: 0, porte: 0, lampe: 1, projG: 0, projD: 0, neige: 0, secousse: 0, noir: 1, jet: 0, attaque: null, eau: 0.05, eclair: 0, gvit: 0, pasMax: 0.05, grille: 0, coup: 0, finale: null, vue: 0, gout: 0, buee: 0, penche: {}, gp: V(-0.9, 5, -5.6), amb: 3 };
  let temps = 0, dernier = 0;

  const SCENE = { porte: 'cabine', seuil: 'cabine' }, tourner = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  function placer(nomVue, t, dt) {
    const s = D.salles[nomVue], e = partie && partie.etat, menu = ecran === 'menu' || !e;
    for (const k in bet) bet[k].objet.visible = false;
    for (const f of D.flaques) if (f.parent === s.g) f.material.userData.u.uPas.value.z = 0;
    if (vis.attaque) return attaque(t, dt);
    const g = bet.gelee, nage = (x, y, z, ry, ech, eclat, allure) => { g.objet.visible = true; g.objet.position.set(x, y, z); g.objet.rotation.set(0, ry, 0); g.objet.scale.setScalar(ech); g.u.eclat.value = eclat; g.u.k.value = 0; g.anime(t, dt, allure); };
    if (menu) { if (nomVue === 'cabine') nage(0.75 + Math.sin(t * 0.13) * 0.5, 1.95 + Math.sin(t * 0.21) * 0.22, -4.3 + Math.sin(t * 0.09) * 0.4, Math.sin(t * 0.1) * 0.4, 1, 0.9, 0.2); return; }
    const lc = K.ou(e, 'coquette'), lg = K.ou(e, 'gelee'); let leurre = null;
    if (nomVue === 'galerie') for (const q in s.vitrines) { const a = act.acteurs[q], v = s.vitrines[q], c = !a.dort || a.salle !== 'galerie' || a.mode !== 'pause' ? 3.62 : 1.42; v.position.y += borne(c - v.position.y, -dt * 1.5, dt * 2.2); }
    for (const nom in act.acteurs) {
      const a = act.acteurs[nom], b = bet[nom], g = EQUIPE.includes(nom) ? e.equipe[EQUIPE.indexOf(nom)] : null;
      if (a.mode === 'absent' || (SCENE[a.salle] || a.salle) !== nomVue || (nom === 'coquette' && !(e.niveaux.coquette > 0))) continue;
      if (g) { const q = g.penche && g.lieu === 'porte' ? 1 : 0; vis.penche[nom] = mix(vis.penche[nom] || 0, q, Math.min(1, dt * (q ? 1.8 : 6))); }
      const pl = g && a.salle === 'porte' ? vis.penche[nom] : 0, colle = nom === 'lison' && a.salle === 'seuil' ? borne(e.lison.colere / 5, 0, 1) * 0.5 : -0.62 * pl, fixe = a.mode === 'pause';
      if (g) b.pose(a.mode === 'poste' ? (g.coup > 0.3 && e.ecoutille ? 'frappe' : pl > 0.25 ? 'penche' : 'guette') : a.salle === 'atelier' && fixe ? 'penche' : a.y > 0.1 ? 'debout' : 'guette');
      if (nom === 'lison') b.pose(a.salle === 'seuil' ? 'seuil' : a.salle === 'grotte' && fixe && a.y > 0.1 ? 'repos' : 'debout');
      b.objet.visible = true; b.objet.position.set(a.x - colle, a.y, a.z); b.objet.rotation.set(0, a.cap, 0); if (g) b.objet.scale.set(...b.taille); else b.objet.scale.setScalar(nom === 'lison' && a.salle === 'seuil' ? 1.1 : nom === 'coquette' ? 0.85 : 1);
      b.anime(t, dt, a.allure, tourner(Math.atan2(camera.position.x - a.x, camera.position.z - a.z) - a.cap));
      if (nom === 'lison') leurre = b.lumiere;
      if (a.y < 0.1) for (const f of D.flaques) if (f.parent === s.g) f.material.userData.u.uPas.value.set(a.x, a.z, 0.12 + a.allure * 0.75, 0);
    }
    if (nomVue === 'cabine') {
      // Coquette descend par la grille, la secoue, se débat dans la vapeur
      const q = lc === 'grille' ? 1 : 0; vis.grille += borne(q - vis.grille, -dt * 2.6, dt * 0.8);
      s.barreaux.visible = vis.grille < 0.25;
      if (vis.grille > 0.01) { const c = bet.coquette, ag = e.vapeur ? 1 : 0.28 + 0.3 * Math.max(0, Math.sin(t * 1.9)); c.objet.visible = true; c.objet.position.set(0.95 + Math.sin(t * 29) * 0.012 * ag, mix(3.45, 2.66, vis.grille) + Math.sin(t * 9) * 0.012, -1.15); c.objet.rotation.set(PI / 2, 0, Math.sin(t * 5) * 0.05); c.objet.scale.setScalar(0.72); if (q !== vis.grille) c.avance(dt * 0.8); c.anime(t, dt, q === vis.grille ? 0 : 1, 0, ag); }
      const av = vis.gvit; vis.gvit += ((lg === 'vitre' ? 1 : 0) - vis.gvit) * Math.min(1, dt * 1.1);
      if (vis.gvit > 0.02) nage(Math.sin(t * 0.4) * 0.1, mix(-1.4, 1.72, vis.gvit) + Math.sin(t * 0.8) * 0.04, mix(-5, -3.12, vis.gvit), Math.sin(t * 0.2) * 0.15, 1.02, 0.75 + e.gelee.emprise * 1.1, borne(Math.abs(vis.gvit - av) / dt * 2, 0, 1));
    }
    if (nomVue === 'bassin' && lg !== 'vitre' && e.niveaux.gelee > 0) nage(vis.gp.x + Math.sin(t * 0.3) * 0.25, vis.gp.y + Math.sin(t * 0.5) * 0.18, vis.gp.z, t * 0.05, 1.15, 0.8 + e.gelee.i * 0.25, vis.gallure || 0);
    if (leurre) { rig.pts[1].position.copy(leurre); rig.pts[1].color.set(0xffd487); rig.pts[1].intensity = nomVue === 'cabine' ? mix(1.5, 3.6, vis.lampe) : 3; }
    else { const q = s.points[1]; if (nomVue !== 'cabine' && q) { rig.pts[1].position.set(q[0], q[1], q[2]); rig.pts[1].color.set(q[3]); rig.pts[1].intensity = q[4]; } }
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
    const h = EQUIPE.includes(a.par), F = h ? [1.7, 0.98, 1.44 - bet[a.par].haut, 'attaque'] : { lison: [1.9, 1.1, 0.1, 'attaque'], coquette: [1.7, 0.92, 0.74], gelee: [1.6, 0.95, 1.16] }[a.par], b = bet[a.par], d = mix(F[0], F[1], q);
    b.objet.visible = true; if (h) b.objet.scale.set(...b.taille); else b.objet.scale.setScalar(1);
    b.objet.position.copy(camera.position).addScaledVector(f, d); b.objet.position.y = F[2] + (1 - q) * -0.35;
    b.objet.rotation.set(0, vis.yaw, 0); rig.proj.intensity = 0; if (F[3]) b.pose(F[3]); b.anime(t, undefined, 0, 0); b.peur(doux ? 0.5 : q, doux ? t * 0.2 : t); if (b.u) b.u.eclat.value = 0.24;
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
      camera.position.set(p[0], p[1], p[2]); camera.lookAt(c[0], c[1], c[2]); if (vis.finale === null) camera.rotation.y += Math.sin(t * 0.24) * 0.1 - (camera.aspect > 1 ? 0.17 : 0); else camera.rotation.y += 0.16 - vis.finale * 0.035;
      if (camera.aspect < 0.9 && vis.finale === null) camera.rotation.x -= 0.34; // le plan occupe le bas de l'écran
    }
    if (vis.secousse > 0) { const q = vis.secousse * 0.028; camera.rotation.x += (Math.random() - 0.5) * q; camera.rotation.y += (Math.random() - 0.5) * q; camera.rotation.z += (Math.random() - 0.5) * q * 1.6; vis.secousse = Math.max(0, vis.secousse - dt * 1.8); }
    // sur écran étroit, on élargit pour garder la scène lisible
    if (camera.aspect < 1.25) fov = Math.min(100, 2 * Math.atan(Math.tan((fov * PI) / 360) * Math.min(1.75, 1.25 / camera.aspect)) * 180 / PI);
    camera.fov = fov; camera.far = s.loin || 60; camera.updateProjectionMatrix();
  }

  function animerCabine(t, dt) {
    const s = D.salles.cabine, e = partie && ecran !== 'menu' ? partie.etat : null, a = Math.min(1, dt * 9);
    const lum = e ? e.lampe && !e.panne : true, entre = e && !e.fin && e.equipe.some((q) => q.penche && q.lieu === 'porte'), vacille = lum && ((entre && Math.sin(t * 31) * Math.sin(t * 13.7) > -0.1) || Math.sin(t * 1.7) * Math.sin(t * 11.3) > 0.93 || (e && e.eau > 60 && Math.random() < 0.06)) ? 0.35 : 1;
    vis.lampe += ((lum ? 1 : 0) - vis.lampe) * Math.min(1, dt * 16);
    const L = vis.lampe * vacille;
    rig.cle.intensity = (ecran === 'menu' ? 9 : s.cle.i) * L; s.ampoule.emissiveIntensity = 0.05 + 6 * L;
    // lampe éteinte : presque rien, puis l'œil s'habitue un peu
    rig.hemi.intensity = mix(0.006, 0.85, L); refleter(mix(0.02, 1, L)); s.clarte.value = mix(0.10, 1, L); s.neigeMarine.material.uniforms.c.value.setRGB(0.34, 0.69, 0.6).multiplyScalar(mix(0.05, 1, L));
    vis.vue = L > 0.5 ? 0 : Math.min(1, vis.vue + dt / 9);
    const bal = Math.sin(t * 1.15) * 0.05; s.balancier.rotation.set(Math.sin(t * 0.9) * 0.03, 0, bal);
    rig.cle.position.set(0.1 + Math.sin(bal) * 0.3, 2.3, -0.2); rig.cle.target.position.set(0.1 + bal * 7, 0, -0.35 + Math.sin(t * 0.9) * 0.2);
    // écoutille
    const v = e && e.ecoutille ? 1 : 0, av = vis.porte; vis.porte += borne(v - vis.porte, -dt * 2.4, dt * 2.4); if (av !== vis.porte) s.rouler(vis.porte * vis.porte * (3 - 2 * vis.porte));
    vis.coup = Math.max(0, vis.coup - dt * 4); s.porte.position.x = -2.16 + Math.sin(t * 90) * 0.022 * vis.coup;
    if (!vis.attaque) {
      vis.projG += ((e && e.projecteur === 'g' ? 1 : 0) - vis.projG) * a; vis.projD += ((e && e.projecteur === 'd' ? 1 : 0) - vis.projD) * a;
      const f = Math.sin(t * 47) > 0.9 ? 0.6 : 1, c = vis.projD > vis.projG ? 1 : -1, pj = Math.max(vis.projD, vis.projG);
      rig.proj.position.set(c * 2.52, 2.28, -0.45 + 0.35 * -c * 0.4); rig.proj.target.position.set(c * 4.6, 0.75, -0.45); rig.proj.color.set(c < 0 ? 0xe6f0cf : 0xd6f0e4); rig.proj.angle = 0.78; rig.proj.intensity = pj < 0.01 ? 0 : 30 * pj * f;
      rig.pts[0].position.set(c * 2.62, 1.9, -0.1); rig.pts[0].color.copy(rig.proj.color); rig.pts[0].intensity = 2.2 * pj * f;
      if (e && K.ou(e, 'coquette') === 'grille' && !e.projecteur) { rig.pts[0].position.set(0.7, 2.12, -0.55); rig.pts[0].color.set(0xffb890); rig.pts[0].intensity = 0.35 + 0.75 * L; }
      if (!(e && K.ou(e, 'lison') === 'seuil')) { rig.pts[1].intensity = s.jourP || 0; }
    }
    const g = vis.gvit; rig.pts[2].intensity = mix(0.05, 2.2, L) + g * mix(0.7, 3.5 + (e ? e.gelee.emprise * 7 : 0), 0.12 + 0.88 * L); rig.pts[2].position.set(0, 1.6, mix(-3.4, -2.55, g)); rig.pts[2].color.set(g > 0.3 ? 0x74dccc : 0x2fb8a6);
    if (ecran === 'menu') rig.pts[2].intensity = 5;
    s.jour.value += ((partie && partie.aube ? 1 : 0) - s.jour.value) * Math.min(1, dt * 0.7);
    // eau et bateau
    const h = e ? 0.02 + (e.eau / 100) * 1.2 : 0.02; if (!vis.attaque) vis.eau += (h - vis.eau) * Math.min(1, dt * 2);
    s.niveau.position.y = vis.eau; s.niveau.material.userData.u.uAmp.value = vis.attaque ? 0.05 : 0.006 + borne(vis.eau, 0, 1) * 0.03 + (e && e.pompe ? 0.006 : 0);
    s.bateau.position.set(-0.55 + Math.sin(t * 0.11) * 0.45, Math.max(0.02, vis.eau) + Math.sin(t * 1.6) * 0.008, -0.72 + Math.cos(t * 0.09) * 0.3); s.bateau.rotation.set(Math.sin(t * 1.3) * 0.05, t * 0.07, Math.sin(t * 1.7) * 0.06);
    if (e) { s.cadrans.bat(e.batterie / 100); s.cadrans.mer(K.maree(e)); s.cadrans.eau(e.eau / 100); s.ecran.emissiveIntensity = e.panne ? 0 : (0.5 + Math.sin(t * 30) * 0.05) * mix(0.16, 1, L); }
    vis.jet = e && e.vapeur ? 0.75 + 0.25 * Math.sin(t * 40) : Math.max(0, vis.jet - dt * 0.9); s.jet.visible = vis.jet > 0.01; if (s.jet.visible) { s.jet.material.uniforms.c.value.setRGB(vis.jet * 0.13, vis.jet * 0.145, vis.jet * 0.14); s.jet.scale.set(1 + (1 - vis.jet) * 1.6, 1 + (1 - vis.jet) * 0.8, 1 + (1 - vis.jet) * 1.6); }
  }

  // --- boucle ------------------------------------------------------------------
  let lent = 0, compte = 0, somme = 0, cadence = 0;
  function boucle(ms) {
    requestAnimationFrame(boucle);
    const brut = (ms - dernier) / 1000; dernier = ms;
    if (document.hidden) return;
    const dt = borne(brut, 0.001, vis.pasMax); temps += dt;
    if (ecran === 'jeu' && partie && !partie.etat.fin) jouer(dt);
    if (ecran === 'menu' && (vis.amb -= dt) < 0) { vis.amb = 3 + Math.random() * 6; ambiance(0, 1, 0.5); }
    const e = partie && partie.etat, cam = ecran === 'jeu' && e && e.moniteur && !vis.attaque;
    const sonar = cam && e.cam === 'conduits', nom = vis.finale !== null ? 'jetee' : cam && !sonar ? e.cam : 'cabine';
    const visible = ecran === 'jeu' || ecran === 'menu' || (ecran === 'gagne' && false);
    if (!visible) { mats.fin.uniforms.nuit.value = 0; }
    else {
      choisirVue(nom); cadrer(nom, temps, dt);
      D.eauU.t.value = temps; D.salles[nom].maj(temps);
      if (vis.finale !== null) vis.finale += dt;
      if (nom === 'jetee') { D.salles.jetee.regler(temps, vis.finale !== null ? 1 : K.maree ? 1 - K.maree(e) : 0, vis.finale === null ? 0 : borne(vis.finale / 7.5, 0, 1)); D.salles.jetee.mer.material.uniforms.oeil.value.copy(camera.position); const j = vis.finale === null ? 0 : borne(vis.finale / 7.5, 0, 1); rig.cle.color.setRGB(mix(0.5, 1, j), mix(0.72, 0.72, j), mix(0.85, 0.46, j)); rig.cle.intensity = mix(0.9, 2.6, j); rig.hemi.intensity = mix(0.35, 1.5, j); if (j) rig.cle.position.set(12, 12 + j * 14, -90); }
      if (D.salles[nom].phare) { const a = temps * 2.3, p = D.salles[nom].second.p; rig.proj.target.position.set(p[0] + Math.cos(a) * 3, p[1] - 0.75, p[2] + Math.sin(a) * 3); }
      if (nom === 'cabine') animerCabine(temps, dt); else if (D.salles[nom].alarme) { const k = 0.5 + 0.5 * Math.sin(temps * 3); D.salles[nom].alarme.emissiveIntensity = 0.5 + 6 * k; rig.pts[0].intensity = 1 + 5 * k; }
      if (nom === 'bassin') D.salles.bassin.hublot.emissiveIntensity = e.lampe ? 1.3 : 0.05;
      placer(nom, temps, dt);
      const u = mats.fin.uniforms;
      vis.neige = Math.max(cam ? 0.03 + (e.eau > 60 ? 0.16 : 0) : 0, vis.neige - dt * 2.6);
      vis.noir += (1 - vis.noir) * Math.min(1, dt * 1.6);
      // buée et gouttes : caméras exposées, cabine noyée, vapeur lâchée
      vis.buee = e && e.vapeur ? Math.min(1, vis.buee + dt * 0.5) : Math.max(0, vis.buee - dt * 0.09);
      const go = vis.finale !== null ? 0 : cam ? ({ jetee: 0.75, babord: 0.4, tribord: 0.4, tunnel: 0.3, hall: 0.22, grotte: 0.35 }[nom] || 0) + (e.eau > 60 ? 0.35 : 0) : vis.buee * 0.55 + (vis.attaque && vis.attaque.par === 'mer' ? 0.8 : 0);
      vis.gout += (go - vis.gout) * Math.min(1, dt * 3); u.gout.value = sonar ? 0 : vis.gout;
      if (nom === 'cabine' && vis.jet > 0.01) { const q = V(0.95, 2.1, -1.15).project(camera); u.chal.value.set(q.x * 0.5 + 0.5, q.y * 0.5 + 0.5, q.z < 1 ? vis.jet : 0); } else u.chal.value.z = 0;
      u.obs.value = nom === 'cabine' && ecran === 'jeu' && !vis.attaque ? 1 - borne(vis.lampe, 0, 1) : 0; u.vue.value = vis.vue;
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
    partie = { nuit, niveaux, etat: K.create({ nuit, niveaux, graine: (Math.random() * 1e9) | 0, dernier: memo.dernier }), radio: niveaux || !memo.radio ? [] : (X.radio[nuit - 1] || []).slice(), aube: false, ambiance: 4 }; act.remettre();
    Object.assign(vis, { yaw: 0, pit: 0, cy: 0, cp: 0, porte: 0, lampe: 1, neige: 0, noir: 0, attaque: null, sous: 0, eau: 0.05, gvit: 0, eclair: 0, jet: 0, grille: 0, coup: 0, finale: null, vue: 0, gout: 0, buee: 0, penche: {} }); if (D.salles.galerie.vitrines) for (const q in D.salles.galerie.vitrines) D.salles.galerie.vitrines[q].position.y = 1.42; vis.gp.copy(D.salles.bassin.places[0]);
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
    K.purger(e, tenuVap && e.niveaux.coquette > 0);
    for (const ev of K.step(e, dt)) evenement(ev, e);
    const c = K.ou(e, 'coquette'); const lieux = { lison: e.lison.lieu, coquette: c.startsWith('conduit') ? 'conduit' : c }, eveil = {}; for (const q of e.equipe) { lieux[q.nom] = q.lieu; eveil[q.nom] = q.eveil; } act.maj(lieux, dt, e.niveaux, eveil);
    if (e.gelee.i < 3) { const q = D.salles.bassin.places[e.gelee.i], d = vis.gp.distanceTo(q); vis.gallure = borne(d, 0, 1); vis.gp.lerp(q, Math.min(1, dt * 0.55)); }
    // radio
    if (partie.radio.length && e.t >= partie.radio[0][0]) { const l = partie.radio.shift(); direRadio(l[1]); }
    if (radioFin && temps > radioFin) cacherRadio();
    // ambiance
    partie.ambiance -= dt; if (partie.ambiance <= 0) { const p = e.t / e.duree; partie.ambiance = (1.3 + Math.random() * 4.2) * (1 - 0.35 * p); ambiance(p, partie.nuit, 1); }
    const cab = !e.moniteur, seuil = K.ou(e, 'lison') === 'seuil', tri = K.ou(e, 'lison') === 'tribord';
    const cam = e.moniteur ? e.cam : null, dehors = cam === 'jetee', noye = cam === 'bassin' || cam === 'tunnel' || cam === 'conduits';
    Son.niveau('mer', dehors ? 0.05 : noye ? 0.16 : 0.32 + 0.24 * K.maree(e), 0.3); Son.niveau('large', dehors ? 0.75 : 0, 0.25); Son.niveau('sousmarin', noye ? 0.6 : 0, 0.2);
    Son.niveau('clapot', cab ? 0.1 + borne(e.eau, 0, 100) * 0.0055 : 0.05, 0.3); Son.niveau('vent', e.panne ? 0.42 : cam === 'conduits' ? 0.4 : 0.13, 0.8);
    Son.niveau('lampe', e.lampe && cab ? 0.16 : 0); Son.niveau('neige', e.moniteur ? 0.1 + vis.neige * 0.6 : 0); Son.niveau('fuite', e.vapeur ? 0.6 : 0, 0.05);
    Son.niveau('pompe', e.pompe ? 0.5 : 0); Son.niveau('projo', e.projecteur ? 0.6 : 0); Son.niveau('gratte', K.ou(e, 'coquette') === 'grille' ? (e.vapeur ? 0.8 : 0.5) : 0);
    Son.niveau('chant', seuil ? 0.5 : tri ? 0.09 : 0, 0.4); Son.niveau('gelee', e.gelee.i >= 3 ? 0.35 + e.gelee.emprise * 0.8 : 0, 0.5);
    const entrant = e.equipe.some((q) => q.penche && q.lieu === 'porte');
    Son.niveau('coeur', Math.max(e.gelee.emprise, entrant ? 1 : 0, seuil ? e.lison.colere / 6 : 0, e.eau > 75 ? 0.6 : 0, e.panne ? 0.8 : 0) * 0.8, 0.3); Son.niveau('menu', 0);
    majHud(e);
  }

  // Tirage pondéré d'un bruit lointain ; plus la nuit avance, plus il inquiète.
  function ambiance(p, n, vol) {
    const l = [['goutte', 3], ['grincement', 3.2], ['coque', 2], ['tuyau', 1.6], ['bois', 1.3], ['chaine', 1.1], ['charniere', 1], ['claque', 0.4 + p], ['baleine', 0.8], ['vitre', 0.5 + p], ['corne', 0.25], ['manege', n > 1 ? 0.45 : 0.1], ['galop', n > 2 ? 0.7 : 0], ['murmure', (n > 2 ? 0.2 : 0.05) + p * 0.8]];
    let x = Math.random() * l.reduce((a, q) => a + q[1], 0), nom = l[0][0]; for (const q of l) if ((x -= q[1]) < 0) { nom = q[0]; break; }
    if (nom === 'corne') Son.jouer(nom, 0.18 * vol); else Son.jouer(nom, (0.35 + Math.random() * 0.6) * vol, Math.random() * 1.8 - 0.9);
  }
  // Un pas entendu selon l'endroit : dans la coursive voisine, au micro d'une caméra, ou au loin.
  const LOINTAIN = { babord: 0.34, atelier: 0.15, hall: 0.07, galerie: 0.04, tribord: 0.34, tunnel: 0.13, grotte: 0.05 };
  function surPas(nom, salle, a) {
    if (ecran !== 'jeu' || !partie) return;
    const e = partie.etat, pres = salle === 'porte' || salle === 'seuil', g = nom === 'lison' ? 0.75 : -0.75;
    let k = pres ? borne(1.15 - (Math.abs(a.x) - 3.3) / 5, 0.3, 1) : LOINTAIN[salle] || 0.05, pan = g;
    if (e.moniteur && e.cam === salle) { k = 0.42; pan = borne(a.x * 0.12, -0.6, 0.6); }
    if (EQUIPE.includes(nom)) { Son.jouer('pas', k * 0.9, pan); if (a.y < 0.1 && k > 0.1) Son.jouer('plouf', k, pan); } else if (k > 0.06) Son.jouer('patte', k * 0.8, pan);
  }

  function evenement(ev, e) {
    const vu = (...l) => { if (e.moniteur && l.includes(e.cam)) vis.neige = Math.max(vis.neige, 0.42); };
    switch (ev.type) {
      case 'plongeurBouge': case 'lisonBouge': vu(ev.de, ev.lieu); break;
      case 'plongeurEveil': memo.dernier = ev.nom; garder(); Son.jouer('reveil', e.moniteur && e.cam === 'galerie' ? 1 : 0.35); vu('galerie'); break;
      case 'lisonSeuil': if (Math.random() < 0.6) Son.jouer('grincement', 0.8, 0.7); break;
      case 'plongeurPorte': Son.jouer('haleine', 0.6, -0.75); if (Math.random() < 0.5) Son.jouer('grincement', 0.7, -0.7); break;
      case 'plongeurEntre': Son.jouer('haleine', 1.3, -0.5); Son.jouer('charniere', 0.9, -0.6); if (!memo.doux) vis.secousse = Math.max(vis.secousse, 0.22); alerte('Quelqu’un se penche à bâbord : fermez l’écoutille !'); break;
      case 'plongeurFrappe': Son.jouer('coup', 1); vis.coup = 1; if (!memo.doux) vis.secousse = Math.max(vis.secousse, 0.16); break;
      case 'plongeurRepart': Son.jouer('charniere', 0.6, -0.7); break;
      case 'lisonRepart': Son.jouer('cliquetis', 0.8); break;
      case 'coquetteBouge': if (ev.noeud) Son.jouer('cliquetis', 0.3); vu('atelier'); break;
      case 'coquetteFuit': Son.jouer('crabe'); Son.jouer('galop', 0.9, 0.3); break;
      case 'geleeBouge': vu('bassin'); break;
      case 'eauHaute': alerte('L’eau atteint les câbles : tout consomme davantage'); Son.jouer('refus'); break;
      case 'pompeSec': Son.jouer('levier'); majCommandes(); break;
      case 'pressionVide': Son.jouer('refus'); tenuVap = false; alerte('Plus de pression : laissez-la remonter'); break;
      case 'panne': Son.jouer('panne'); tenuProj = tenuVap = false; cacherRadio(); partie.radio = []; alerte('Plus de courant'); majCommandes(); break;
      case 'fissure': D.fissures(ev.n); Son.jouer('fissure'); vis.secousse = memo.doux ? 0 : 0.5; break;
      case 'attaque': Son.silence(); Son.jouer('attaque', ev.par); if (ev.par === 'mer') Son.jouer('fissure'); tenuProj = tenuVap = false; vis.attaque = { par: ev.par, t: 0 }; e.moniteur = false; vis.neige = 0; vis.gvit = 0; cacherRadio(); $('hud').hidden = true; for (const k in bet) bet[k].objet.visible = false; break;
      case 'basseMer': gagner(); break;
    }
  }

  function gagner() {
    const p = partie; p.aube = true; p.etat.moniteur = false; p.etat.panne = false; vis.gvit = 0; tenuProj = tenuVap = false; Son.silence(); Son.niveau('mer', 0.3); Son.niveau('large', 0.7, 1.6); Son.jouer('cloche'); Son.jouer('mouettes'); $('hud').hidden = true; cacherRadio();
    if (!p.niveaux && !memo.faites.includes(p.nuit)) memo.faites.push(p.nuit);
    if (!p.niveaux) { if (p.nuit < 5) memo.nuit = Math.max(memo.nuit, p.nuit + 1); else if (p.nuit === 5) memo.finie = true; else memo.grande = true; garder(); }
    // la mer se retire : on sort voir le jour se lever sur la jetée
    setTimeout(() => { if (partie === p && ecran === 'jeu') { vis.noir = 0; vis.finale = 0; } }, 2400);
    const page = () => {
      if (partie !== p || ecran !== 'jeu') return;
      const f = $('g-page'); f.textContent = ''; f.className = 'feuille'; f.hidden = false;
      const par = (t) => { const q = document.createElement('p'); q.textContent = t; f.append(q); };
      $('g-titre').textContent = 'Basse mer'; $('g-suite').hidden = false;
      if (p.niveaux) { f.hidden = true; $('g-suite').hidden = true; $('g-titre').textContent = 'Marée libre tenue'; }
      else if (p.nuit === 5) { f.className = 'feuille plaque'; f.textContent = X.finale[0]; const s = document.createElement('small'); s.textContent = X.finale[1]; f.append(s); $('g-titre').textContent = 'Au matin, derrière la vitre'; $('g-suite').textContent = 'Affronter la grande marée'; }
      else if (p.nuit === 6) { X.finGrande.forEach(par); $('g-titre').textContent = 'Fin'; $('g-suite').hidden = true; }
      else { X.pages[p.nuit - 1].forEach(par); $('g-suite').textContent = 'Marée ' + (p.nuit + 1); }
      vis.noir = 0; vis.finale = null; montrer('gagne');
    };
    p.passer = page; setTimeout(page, 11800);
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
    $('c-vapeur').style.setProperty('--k', e.pression / 100); $('c-vapeur').classList.toggle('on', e.vapeur); $('c-vapeur').classList.toggle('vide', e.bloquee); $('c-pompe').classList.toggle('alerte', e.eau > 55 && !e.pompe);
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
  const PLAN = [['galerie', 8, 12, 92, 46, 'Galerie'], ['hall', 8, 72, 92, 46, 'Hall'], ['atelier', 8, 132, 92, 46, 'Atelier'], ['babord', 70, 200, 66, 34, 'Bâbord'], ['grotte', 240, 12, 92, 54, 'Grotte'], ['tunnel', 240, 82, 92, 74, 'Tunnel'], ['tribord', 204, 200, 66, 34, 'Tribord'], ['bassin', 170, 66, 54, 0, 'Bassin'], ['conduits', 124, 136, 92, 32, 'Sonar'], ['jetee', 124, -30, 92, 30, 'Jetée']];
  $('plan').innerHTML = '<path class="lien" d="M100 110h12v18h116v-10h12M170 0v14M54 58v14M54 118v14M54 178v39h16M136 217h68M286 66v16M286 156v61h-16"/>' + PLAN.map(([s, x, y, w, h, n]) => `<g class="s" data-s="${s}" tabindex="0" role="button" aria-label="${K.SALLES[s]}">` + (s === 'bassin' ? `<circle cx="${x}" cy="${y}" r="${w}"/><text x="${x}" y="${y + 4}">${n}</text>` : `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4"${s === 'conduits' ? ' stroke-dasharray="5 4"' : ''}/><text x="${x + w / 2}" y="${y + h / 2 + 5}">${n}</text>`) + '</g>').join('') + '<g class="vous"><circle cx="170" cy="217" r="25"/><text x="170" y="221">Vous</text></g>';
  const allerCam = (s) => { const e = partie && partie.etat; if (!e || !e.moniteur || e.cam === s) return; e.cam = s; vis.neige = 0.75; Son.jouer('canal'); majCommandes(); };
  $('plan').addEventListener('click', (ev) => { const g = ev.target.closest('.s'); if (g) allerCam(g.dataset.s); });
  $('plan').addEventListener('keydown', (ev) => { const g = ev.target.closest('.s'); if (g && ev.key === 'Enter') allerCam(g.dataset.s); });

  // sonar des conduits
  const BRANCHES = [[[279, 210], [279, 330], [150, 330]], [[469, 110], [469, 32], [640, 32]]], NOEUDS = [[84, 80], [279, 210], [469, 110], [556, 330], [360, 392], [160, 330], [626, 32]], CONDUIT = [[70, 80], [190, 80], [190, 210], [400, 210], [400, 110], [560, 110], [560, 330], [360, 330], [360, 400]], sc = $('sonar').getContext('2d');
  let echo = 0;
  function dessinerSonar(t) {
    const e = partie.etat, c = sc; c.clearRect(0, 0, 720, 460); c.lineJoin = c.lineCap = 'round';
    const tous = [CONDUIT, ...BRANCHES], tr = (l, s) => { c.lineWidth = l; c.strokeStyle = s; c.beginPath(); for (const q of tous) q.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke(); };
    tr(46, '#2f8a80'); tr(40, '#04211f');
    const ph = (t * 0.42) % 1, [x0, y0] = CONDUIT[CONDUIT.length - 1]; c.save(); c.beginPath(); for (const q of tous) for (let i = 1; i < q.length; i++) { const a = q[i - 1], b = q[i]; c.rect(Math.min(a[0], b[0]) - 20, Math.min(a[1], b[1]) - 20, Math.abs(a[0] - b[0]) + 40, Math.abs(a[1] - b[1]) + 40); } c.clip();
    for (let i = 0; i < 3; i++) { const r = ((ph + i / 3) % 1) * 620; c.strokeStyle = `rgba(92,224,204,${0.75 * (1 - r / 620)})`; c.lineWidth = 7; c.beginPath(); c.arc(x0, y0, r, 0, 7); c.stroke(); } c.restore();
    c.fillStyle = '#e6efe2'; c.font = '600 28px Barlow, sans-serif'; c.textAlign = 'left'; c.fillText('Atelier', 48, 46); c.fillText('Grille de la cabine', 396, 414);
    if (e.niveaux.coquette > 0) { const [x, y] = NOEUDS[e.coquette.noeud], d = Math.hypot(x - x0, y - y0), a = Math.min(...[0, 1, 2].map((i) => Math.abs(((ph + i / 3) % 1) * 620 - d))); if (a < 16) echo = 1; echo *= 0.965; c.fillStyle = `rgba(255,106,74,${echo})`; for (let i = 0; i < 9; i++) { const q = i * 0.7 + t * 0.4, r = i ? 15 : 0; c.beginPath(); c.ellipse(x + Math.cos(q) * r, y + Math.sin(q) * r * 0.7, i ? 4 : 11, i ? 4 : 9, 0, 0, 7); c.fill(); } }
  }

  // --- commandes -----------------------------------------------------------------
  let tenuProj = false, tenuVap = false;
  const cote = () => (vis.yaw > 0.22 ? 'g' : vis.yaw < -0.22 ? 'd' : 'g');
  function commande(c) {
    const e = partie && partie.etat; if (ecran !== 'jeu' || !e || e.fin) return;
    if (!K.bascule(e, c)) { Son.jouer('refus'); if (c === 'pompe' && !e.panne) alerte('La cabine est déjà sèche'); return; }
    if (c === 'ecoutille') Son.jouer('porte'); else if (c === 'moniteur') { Son.jouer('ecran'); vis.neige = 0.8; tenuProj = false; } else Son.jouer('levier');
    majCommandes();
  }
  function vapeur(v) { const e = partie && partie.etat; if (!v) { tenuVap = false; return; } if (tenuVap || ecran !== 'jeu' || !e || e.fin || e.panne || !(e.niveaux.coquette > 0)) return; if (e.bloquee) { Son.jouer('refus'); alerte('La pression remonte…'); return; } tenuVap = true; Son.jouer('vapeur'); }
  function projo(v) { const e = partie && partie.etat; if (v && (ecran !== 'jeu' || !e || e.fin || e.panne || e.moniteur)) return; if (v !== tenuProj) { tenuProj = v; if (v) { Son.jouer('clic'); if (Math.abs(vis.yaw) < 0.22) vis.cy = 1; } } }
  document.querySelectorAll('#commandes button').forEach((b) => {
    const tenir = { projecteur: projo, vapeur }[b.dataset.c];
    if (tenir) { b.addEventListener('pointerdown', (ev) => { ev.preventDefault(); tenir(true); }); for (const n of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(n, () => tenir(false)); b.addEventListener('contextmenu', (ev) => ev.preventDefault()); }
    else b.addEventListener('click', () => { commande(b.dataset.c); b.blur(); });
  });
  const TOUCHES = { f: 'ecoutille', l: 'lampe', p: 'pompe', ' ': 'moniteur' }, fleche = { g: 0, d: 0 };
  addEventListener('keydown', (ev) => {
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const k = ev.key.toLowerCase();
    if (ecran === 'jeu' || ecran === 'intro') Son.demarrer();
    if (k === 'escape') { if (ecran === 'jeu') pause(); else if (ecran === 'pause') reprendre(); else if (ecran === 'carnet' || ecran === 'options') montrer(retour); else if (ecran === 'libre' || ecran === 'marees') montrer('menu'); return; }
    if (ecran === 'intro' && (k === ' ' || k === 'enter')) { ev.preventDefault(); lancer(); return; }
    if (ecran !== 'jeu') return;
    if (partie && partie.aube) { if ((k === ' ' || k === 'enter') && vis.finale > 1.5) partie.passer(); return; }
    if (k === 'arrowleft') fleche.g = 1; else if (k === 'arrowright') fleche.d = 1; else if (k === 'd') projo(true); else if (k === 'v') { if (!ev.repeat) vapeur(true); }
    else if (TOUCHES[k]) { ev.preventDefault(); if (!ev.repeat) commande(TOUCHES[k]); }
  });
  addEventListener('keyup', (ev) => { const k = ev.key.toLowerCase(); if (k === 'd') projo(false); if (k === 'v') vapeur(false); if (k === 'arrowleft') fleche.g = 0; if (k === 'arrowright') fleche.d = 0; });
  setInterval(() => { if (ecran === 'jeu' && (fleche.g || fleche.d)) viser(vis.cy + (fleche.g - fleche.d) * 0.05 * (memo.sens / 100), vis.cp); }, 16);
  const viser = (y, p) => { vis.cy = borne(y, -1.12, 1.12); vis.cp = borne(p, -0.3, 0.32); };
  // souris : regarder vers les bords tourne la tête ; doigt : glisser
  let doigt = null;
  addEventListener('pointermove', (ev) => {
    if (ecran !== 'jeu' || !partie || partie.etat.moniteur) return;
    if (ev.pointerType === 'mouse') { if (tenuProj && ev.buttons) return; const x = ev.clientX / innerWidth * 2 - 1, y = ev.clientY / innerHeight * 2 - 1; const s = memo.sens / 100, q = Math.sign(x) * Math.pow(borne(Math.abs(x) * (0.75 + 0.35 * s), 0, 1), 1.25); viser(-q * 1.12, -y * 0.2); }
    else if (doigt && doigt.id === ev.pointerId) { viser(doigt.y + (ev.clientX - doigt.x0) / innerWidth * 2.6 * (memo.sens / 100), doigt.p + (ev.clientY - doigt.y0) / innerHeight * 0.8); }
  });
  $('vue').addEventListener('pointerdown', (ev) => { Son.demarrer(); if (partie && partie.aube && vis.finale > 1.5) partie.passer(); if (ev.pointerType !== 'mouse') doigt = { id: ev.pointerId, x0: ev.clientX, y0: ev.clientY, y: vis.cy, p: vis.cp }; });
  addEventListener('pointerup', () => (doigt = null)); addEventListener('pointercancel', () => (doigt = null));

  function pause() { if (!partie || partie.etat.fin) return; tenuProj = tenuVap = false; montrer('pause'); Son.pause(true); }
  function reprendre() { Son.pause(false); montrer('jeu'); }
  document.addEventListener('visibilitychange', () => { if (document.hidden && ecran === 'jeu') pause(); });
  addEventListener('blur', () => { projo(false); vapeur(false); fleche.g = fleche.d = 0; });

  const NOMS = { galerie: 'Les scaphandriers', lison: 'Lison', coquette: 'Coquette', gelee: 'Dame Gelée' };
  // --- menus -----------------------------------------------------------------------
  function menu() {
    partie = null; Son.pause(false); Son.silence(); Son.niveau('menu', 0.6, 1.2); Son.niveau('mer', 0.3, 1);
    vis.attaque = null; vis.gvit = 0; vis.noir = 0; vis.sous = 0; D.fissures(0); D.salles.cabine.rouler(0); vis.porte = 0; vis.finale = null; D.salles.cabine.barreaux.visible = true;
    $('m-continuer').textContent = 'Jouer la marée ' + memo.nuit;
    montrer('menu');
  }
  // Toutes les marées sont ouvertes, dans n'importe quel ordre.
  function marees() {
    const l = $('liste-marees'); l.textContent = '';
    X.marees.forEach(([titre, texte], i) => {
      const n = i + 1, b = document.createElement('button'), q = K.NUITS[i], qui = Object.keys(NOMS).filter((k) => q[k] > 0).map((k) => NOMS[k]);
      b.type = 'button'; b.className = 'maree'; for (const [balise, contenu] of [['b', n], ['strong', titre], ['span', texte], ['i', (memo.faites.includes(n) ? 'Tenue · ' : '') + (qui.length === 4 ? 'Tout le monde' : qui.join(', '))]]) { const x = document.createElement(balise); x.textContent = contenu; b.append(x); }
      b.addEventListener('click', () => { Son.demarrer(); Son.jouer('clic'); memo.nuit = n; garder(); commencer(n); }); l.append(b);
    });
    montrer('marees');
  }
  function carnet(d) {
    retour = d; const c = $('carnet'); c.textContent = '';
    for (const [n, nom, txt, conseil] of X.carnet) { const a = document.createElement('article'), ok = true; const h = document.createElement('h3'), p = document.createElement('p'); h.textContent = ok ? nom : '…'; p.textContent = txt; a.append(h, p); if (ok) { const q = document.createElement('p'); q.textContent = conseil; a.append(q); } c.append(a); }
    const a = document.createElement('article'), h = document.createElement('h3'), p = document.createElement('p'); h.textContent = 'Commandes'; p.textContent = 'Souris ou flèches : regarder. Espace : moniteur. F : écoutille. D (maintenu) : projecteur. L : lampe. P : pompe. V (maintenu) : vapeur. Échap : pause. Sur téléphone : glisser pour regarder, boutons en bas.'; a.append(h, p); p.style.cssText = 'color:inherit;font-weight:400'; c.append(a);
    montrer('carnet');
  }
  function options(d) { retour = d; $('o-volume').value = memo.volume; $('o-sens').value = memo.sens; $('o-qualite').value = memo.qualite; $('o-doux').checked = memo.doux; $('o-radio').checked = memo.radio; montrer('options'); }
  const clic = (id, f) => $(id).addEventListener('click', () => { Son.demarrer(); Son.volume(memo.volume / 100); Son.jouer('clic'); f(); });
  clic('m-continuer', () => commencer(memo.nuit)); clic('m-marees', marees); clic('s-menu', menu); clic('m-libre', () => montrer('libre'));
  clic('m-carnet', () => carnet('menu')); clic('m-options', () => options('menu')); clic('p-reprendre', reprendre); clic('p-carnet', () => carnet('pause')); clic('p-options', () => options('pause')); clic('p-menu', menu);
  clic('d-encore', () => commencer(partie.nuit, partie.niveaux)); clic('d-menu', menu); clic('g-suite', () => commencer(partie.nuit + 1)); clic('g-menu', menu); clic('b-pause', pause); clic('l-menu', menu); clic('r-couper', () => { if (partie) partie.radio = []; cacherRadio(); });
  document.querySelectorAll('.retour').forEach((b) => b.addEventListener('click', () => montrer(retour)));
  $('e-intro').addEventListener('click', () => ecran === 'intro' && lancer());
  $('o-volume').addEventListener('input', (e) => { memo.volume = +e.target.value; Son.volume(memo.volume / 100); garder(); }); $('o-sens').addEventListener('input', (e) => { memo.sens = +e.target.value; garder(); });
  $('o-qualite').addEventListener('change', (e) => { memo.qualite = e.target.value; echelle = 1; garder(); taille(); }); $('o-doux').addEventListener('change', (e) => { memo.doux = e.target.checked; Son.doux(memo.doux); garder(); }); $('o-radio').addEventListener('change', (e) => { memo.radio = e.target.checked; garder(); });
  $('o-plein').addEventListener('click', () => { const d = document; try { const p = d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* refusé */ } });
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
    for (const q of EQUIPE) bet[q] = Creatures.scaphandre({ qui: q }); bet.lison = Creatures.baudroie(); bet.coquette = Creatures.crabe(); bet.gelee = Creatures.meduse();
    for (const k in bet) scene.add(bet[k].objet);
    act = Acteurs.creer(bet, surPas); recenser();
    // premier rendu de chaque salle, pour qu'aucune ne saccade en jeu
    const noms = Object.keys(D.salles);
    for (let i = 0; i < noms.length; i++) { choisirVue(noms[i]); cadrer(noms[i], 0, 0.02); if (noms[i] === 'jetee') D.salles.jetee.regler(0, 0, 0); for (const k in bet) bet[k].objet.position.set(0, 0, 0); rendre(0); R.clear(); await pas(0.8 + (0.2 * (i + 1)) / noms.length, 'On ferme les écoutilles…'); }
    Son.doux(memo.doux); menu(); dernier = performance.now(); requestAnimationFrame(boucle);
  }
  // accès réservé aux tests automatiques
  window.__kermor = { get e() { return partie && partie.etat; }, vis, memo, act: () => act, bet, get D() { return D; }, commencer, lancer, viser, commande, evenement, get ecran() { return ecran; }, get cadence() { return cadence; }, get temps() { return temps; }, get echelle() { return echelle; }, K };
  demarrer().catch((e) => { console.error(e); $('ch-texte').textContent = 'Le jeu n’a pas pu démarrer : ' + e.message; });
})();
