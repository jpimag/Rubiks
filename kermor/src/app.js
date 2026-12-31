// Affichage, commandes et déroulement de « Minuit à Kermor ».
(function () {
  'use strict';
  const K = window.Kermor, EQUIPE = K.EQUIPE, X = window.Textes, GA = window.Gardiens, CA = window.Carte, EL = window.EnLigne, $ = (i) => document.getElementById(i);
  const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI;
  const borne = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t;
  const VERSION = 15; // deux jeux de versions différentes ne se relient pas

  // --- sauvegarde ------------------------------------------------------------
  const memo = { nuit: 1, finie: false, grande: false, faites: [], volume: 80, sens: 100, qualite: 'auto', doux: matchMedia('(prefers-reduced-motion: reduce)').matches, maintien: false, radio: true, dernier: null, qui: 'yann', surnom: '', pages: [], xp: null, classement: [], enligne: null };
  try { Object.assign(memo, JSON.parse(localStorage.getItem('kermor') || '{}')); } catch (e) { /* stockage indisponible */ }
  if (!Array.isArray(memo.faites)) memo.faites = [];
  if (!Array.isArray(memo.pages)) memo.pages = [];
  if (!Object.prototype.hasOwnProperty.call(GA.EQUIPAGE, memo.qui)) memo.qui = 'yann';
  // anciennes sauvegardes : l'expérience s'appelait « points », et une veille partait de 1000 points
  // (c : centièmes de pour cent). « palmares », le tout premier barème, est gardé tel quel, sans être lu.
  if (!(typeof memo.xp === 'number' && memo.xp >= 0 && isFinite(memo.xp))) memo.xp = memo.points >= 0 && isFinite(memo.points) ? Math.round(memo.points) : 0;
  memo.classement = (Array.isArray(memo.classement) ? memo.classement : []).map((q) => (q && q.u === undefined && q.c >= 0 ? Object.assign(K.compte(q.c / 2, true), { n: q.n, m: q.m, d: q.d }) : q)).map((q) => (q && q.pas >= 0 ? { p: q.total, u: q.pas, n: q.n, m: q.m, d: q.d } : q)).filter((q) => q && [q.p, q.u, q.m, q.d].every((x) => typeof x === 'number' && isFinite(x)) && Array.isArray(q.n));
  if (!memo.enligne || typeof memo.enligne.pseudo !== 'string' || typeof memo.enligne.sel !== 'string' || typeof memo.enligne.empreinte !== 'string') memo.enligne = null;
  if (!EQUIPE.includes(memo.dernier)) memo.dernier = null;
  // sauvegardes d'avant le choix libre des marées
  if (!memo.faites.length) { for (let i = 1; i < memo.nuit; i++) memo.faites.push(i); if (memo.finie) memo.faites.push(5); if (memo.grande) memo.faites.push(6); }
  const garder = () => { try { localStorage.setItem('kermor', JSON.stringify(memo)); } catch (e) { /* idem */ } };

  // --- écrans ----------------------------------------------------------------
  const ECRANS = ['charge', 'connexion', 'menu', 'coop', 'marees', 'intro', 'pause', 'mort', 'gagne', 'carnet', 'options', 'libre', 'vestiaire', 'palmares'];
  let clavier = false;
  addEventListener('keydown', () => (clavier = true), true); addEventListener('pointerdown', () => (clavier = false), true);
  let ecran = 'charge', retour = 'menu', partie = null, perso = null;
  let sansLigne = false; // le serveur ne répond pas : on joue quand même, jusqu'au prochain lancement
  function montrer(nom) {
    if (nom === 'menu' && EL.adresse && !memo.enligne && !sansLigne) { nom = 'connexion'; connexion(); }
    ecran = nom;
    ECRANS.forEach((e) => ($('e-' + e).hidden = e !== nom));
    $('hud').hidden = nom !== 'jeu' || !!vis.attaque || !!(partie && partie.aube);
    if (nom !== 'jeu') { relacher(); lacherSouris(); }
    const f = document.querySelector('#e-' + nom + ' .fort');
    if (f && clavier) f.focus({ preventScroll: true });
  }

  // --- rendu -----------------------------------------------------------------
  let toile, vol, occ, lisse, blanc, act, R, scene, camera, D, vueNom = null, rig, rt = {}, post, postScene, postCam, quad, mats, caus, echelle = 1, retailler = false, bet = {};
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
    rig = { proj: new THREE.SpotLight(0xffffff, 0, 0, 0.6, 0.45, 1.5), hemi: new THREE.HemisphereLight(0xffffff, 0x000000, 0.4), cle: new THREE.SpotLight(0xffffff, 0, 0, 1, 0.65, 1.6), caus: new THREE.SpotLight(0xa8f0dc, 0, 0, 0.9, 0.4, 1.4), app: new THREE.SpotLight(0xffffff, 0, 0, 0.6, 0.5, 1.5), pts: [0, 1, 2, 3, 4].map(() => new THREE.PointLight(0xffffff, 0, 0, 1.7)) };
    rig.cle.castShadow = true; rig.cle.shadow.mapSize.set(1024, 1024); rig.cle.shadow.camera.near = 0.15; rig.cle.shadow.camera.far = 16; rig.cle.shadow.bias = -0.0008; rig.cle.shadow.normalBias = 0.02;
    rig.proj.castShadow = true; rig.proj.shadow.camera.near = 0.2; rig.proj.shadow.camera.far = 16; rig.proj.shadow.bias = -0.0009; rig.proj.shadow.normalBias = 0.02;
    rig.caus.map = caus.rt.texture;
    // le verre strié d'une lampe torche ou d'un projecteur
    { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 256; const q = g.createRadialGradient(128, 128, 0, 128, 128, 128); for (const [k, v] of [[0, 255], [0.16, 240], [0.24, 175], [0.3, 205], [0.5, 150], [0.58, 172], [0.72, 104], [0.9, 40], [1, 0]]) q.addColorStop(k, `rgb(${v},${v},${v})`); g.fillStyle = q; g.fillRect(0, 0, 256, 256); g.globalCompositeOperation = 'multiply'; for (let i = 0; i < 26; i++) { const a = i * 2.4, d = 20 + ((i * 37) % 90); g.fillStyle = `rgba(150,150,150,${0.1 + (i % 4) * 0.07})`; g.beginPath(); g.ellipse(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 5 + (i % 5) * 4, 4 + (i % 3) * 3, a, 0, 7); g.fill(); } rig.proj.map = new THREE.CanvasTexture(c); }
    toile = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color() } }, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 1., 1.); }', fragmentShader: 'uniform vec3 c; void main(){ gl_FragColor = vec4(c, 1.); }', depthWrite: false })); toile.frustumCulled = false; toile.visible = false; toile.renderOrder = -900; scene.add(toile);
    scene.add(camera); scene.add(rig.app, rig.app.target, rig.proj, rig.proj.target, rig.hemi, rig.cle, rig.cle.target, rig.caus, rig.caus.target, ...rig.pts);

    Nuances.preparerCiel();
    vol = Nuances.volumetrie(); occ = Nuances.occlusion(); lisse = Nuances.lisser(); blanc = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blanc.needsUpdate = true;
    postScene = new THREE.Scene(); postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; postScene.add(quad);
    const vs = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }';
    mats = {
      lisserBrume: Nuances.lisserBrume(), reduire: Nuances.reduire(), remonter: Nuances.remonter(),
      fin: new THREE.ShaderMaterial({
        uniforms: { a: { value: null }, b: { value: null }, v: { value: null }, pf: { value: new THREE.Vector2(1, 1) }, pv: { value: new THREE.Vector2(1, 1) }, o: { value: null }, prof: { value: null }, ok: { value: 0 }, obs: { value: 0 }, vue: { value: 0 }, gout: { value: 0 }, chal: { value: new THREE.Vector3() }, t: { value: 0 }, cam: { value: 0 }, neige: { value: 0 }, hyp: { value: 0 }, nuit: { value: 1 }, sous: { value: 0 }, eclair: { value: 0 }, res: { value: new THREE.Vector2(1, 1) } },
        vertexShader: vs, depthTest: false,
        fragmentShader: `uniform sampler2D a,b,v,o; uniform vec2 pf,pv; uniform sampler2D prof; uniform float ok,obs,vue,gout,t,cam,neige,hyp,nuit,sous,eclair; uniform vec2 res; uniform vec3 chal; varying vec2 u;
          float h(vec2 p){ p=fract(p*vec2(443.897,441.423)); p+=dot(p,p.yx+19.19); return fract((p.x+p.y)*p.x); }
          ${Nuances.OBJECTIF}
          float dist(vec2 q){ return pf.y/(texture2D(prof,q).r*2.-1.+pf.x); }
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
            if(!(c.r+c.g+c.b<1e5)) c=texture2D(b,p).rgb;
            { // la brume, calculée en petit : on la reprend chez le voisin qui est à la même distance
              float z0=dist(p); vec2 g=p*pv-.5, i=floor(g), f=g-i; vec4 s=vec4(0.); float w=0.;
              for(int k=0;k<4;k++){ vec2 e=vec2(mod(float(k),2.),floor(float(k)*.5)), q=(i+e+.5)/pv; float z=dist(q), m=((e.x>.5?f.x:1.-f.x)*(e.y>.5?f.y:1.-f.y)+.02)/(.02+abs(z-z0)/z0); s+=texture2D(v,q)*m; w+=m; }
              s/=w; c=c*s.a+s.rgb; }
            c=mix(c,texture2D(b,p).rgb,.10+hyp*.22);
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
    for (const k in rt) [].concat(rt[k]).forEach((c) => c && c.dispose());
    const o = { type: THREE.HalfFloatType, generateMipmaps: false };
    rt = { a: new THREE.WebGLRenderTarget(W, H, Object.assign({ samples: q === 'basse' ? 0 : 4 }, o)), m: [], n: [] };
    for (let i = 0, a = W, b = H; i < 7 && Math.min(a, b) > 5; i++) { a = Math.max(1, a >> 1); b = Math.max(1, b >> 1); const c = () => new THREE.WebGLRenderTarget(a, b, Object.assign({ depthBuffer: false }, o)); rt.m.push(c()); rt.n.push(i ? c() : null); }
    rt.a.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
    const dv = q === 'haute' ? 2 : q === 'basse' ? 4 : 3, wv = Math.max(1, Math.round(W / dv)), hv = Math.max(1, Math.round(H / dv));
    rt.v = new THREE.WebGLRenderTarget(wv, hv, Object.assign({ depthBuffer: false }, o)); rt.w = new THREE.WebGLRenderTarget(wv, hv, Object.assign({ depthBuffer: false }, o));
    if (q !== 'basse') for (const k of ['o', 'p']) rt[k] = new THREE.WebGLRenderTarget(W >> 1 || 1, H >> 1 || 1, Object.assign({ depthBuffer: false }, o));
    vol.uniforms.nb.value = q === 'haute' ? 26 : q === 'basse' ? 9 : 15; Nuances.fin.value = q === 'basse' || echelle < 0.6 ? 0 : 1;
    const om = q === 'haute' ? 2048 : q === 'basse' ? 512 : 1024;
    for (const l of [rig.cle, rig.proj]) if (l.shadow.mapSize.x !== om) { l.shadow.mapSize.set(om, om); if (l.shadow.map) { l.shadow.map.dispose(); l.shadow.map = null; } }
    camera.aspect = w / h; mats.fin.uniforms.res.value.set(W, H);
    R.shadowMap.needsUpdate = true;
  }
  // La brume de la salle regardée. pv : ce qu'il en reste quand on est dans un passage.
  function lumiereVolumique(s, pv) {
    const u = vol.uniforms, F = mats.fin.uniforms, h = rig.hemi, E = camera.projectionMatrix.elements; F.v.value = rt.v.texture; F.pf.value.set(E[10], E[14]); F.pv.value.set(rt.v.width, rt.v.height);
    u.dens.value = (s.voile === undefined ? s.brume * 0.72 : s.voile) * pv; u.nappe.value = s.nappe === undefined ? 0.8 : s.nappe; u.sol.value = s.nappeSol || 0; u.port.value = s.portee || 16; u.prof.value = rt.a.depthTexture; u.inv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); u.oeil.value.copy(camera.position);
    u.amb.value.set(h.color.r + h.groundColor.r, h.color.g + h.groundColor.g, h.color.b + h.groundColor.b).multiplyScalar(h.intensity * 0.3);
    [rig.cle, rig.proj].forEach((l, i) => {
      u.lP.value[i].copy(l.position); u.lD.value[i].copy(l.target.position).sub(l.position).normalize(); u.lC.value[i].set(l.color.r, l.color.g, l.color.b).multiplyScalar(!i && s.lointaine ? 0 : l.intensity * (i ? 0.42 : 1));
      u.lA.value[i].set(Math.cos(l.angle), Math.cos(l.angle * (1 - l.penumbra))); u.lM.value[i].copy(l.shadow.matrix); u['o' + i].value = l.shadow.map ? l.shadow.map.texture : blanc;
    });
    // seules les lampes que l'on voit ont un halo ; les autres ne sont là que pour déboucher les ombres
    rig.pts.forEach((l, i) => { if (l.userData.ou) u.pP.value[i].fromArray(l.userData.ou); else u.pP.value[i].copy(l.position); u.pC.value[i].set(l.color.r, l.color.g, l.color.b).multiplyScalar(l.intensity * (l.userData.halo || 0)); });
    passe(vol, rt.v); const f = mats.lisserBrume.uniforms; f.prof.value = rt.a.depthTexture; f.pf.value.copy(F.pf.value);
    f.a.value = rt.v.texture; f.d.value.set(1 / rt.v.width, 0); passe(mats.lisserBrume, rt.w); f.a.value = rt.w.texture; f.d.value.set(0, 1 / rt.v.height); passe(mats.lisserBrume, rt.v);
  }
  // Les lumières débordent un peu autour d'elles, à toutes les échelles.
  function deborder() {
    const n = rt.m.length, r = mats.reduire.uniforms, m = mats.remonter.uniforms; let src = rt.a;
    for (let i = 0; i < n; i++) { r.a.value = src.texture; r.d.value.set(1 / src.width, 1 / src.height); r.pre.value = i ? 0 : 1; passe(mats.reduire, rt.m[i]); src = rt.m[i]; }
    for (let i = n - 2; i >= 1; i--) { m.a.value = rt.m[i].texture; m.b.value = src.texture; m.d.value.set(1 / src.width, 1 / src.height); passe(mats.remonter, rt.n[i]); src = rt.n[i]; }
    mats.fin.uniforms.b.value = src.texture;
  }
  // Ombres de contact : calculées à demi-résolution, puis lissées sans baver sur les arêtes.
  function contact(s) {
    const f = mats.fin.uniforms; f.ok.value = rt.o ? (s.contact === undefined ? 0.9 : s.contact) : 0; if (!rt.o) { f.o.value = blanc; return; }
    const u = occ.uniforms; u.prof.value = rt.a.depthTexture; u.pInv.value.copy(camera.projectionMatrixInverse); u.px.value.set(1 / rt.o.width, 1 / rt.o.height); u.ech.value.set(camera.projectionMatrix.elements[0] / 2, camera.projectionMatrix.elements[5] / 2);
    passe(occ, rt.o); const l = lisse.uniforms; l.a.value = rt.o.texture; l.d.value.set(1 / rt.o.width, 0); passe(lisse, rt.p); l.a.value = rt.p.texture; l.d.value.set(0, 1 / rt.o.height); passe(lisse, rt.o); f.o.value = rt.o.texture;
  }
  const passe = (m, cible) => { quad.material = m; R.setRenderTarget(cible); R.render(postScene, postCam); };
  // Générateur calé : tout ce qui est électrique s'éteint dans les salles. Restent la mer,
  // les torches et ce qui brille par soi-même (userData.secours).
  const NATUREL = { tunnel: 0.13, bassin: 0.3, jetee: 1, grotte: 0.05, puits: 0.05 };
  function eteindre(nom) {
    const F = vis.F, n = NATUREL[nom] || 0.03, fond = scene.background.clone(), nue = scene.fog.color.clone(), l = [rig.hemi, rig.cle, rig.caus, ...rig.pts], avant = l.map((q) => q.intensity); if (F > 0.995 || nom === 'cabine' || GROUPES[nom]) return () => {};
    rig.hemi.intensity *= mix(Math.max(n, 0.045), 1, F); scene.background.multiplyScalar(mix(n, 1, F)); scene.fog.color.multiplyScalar(mix(n, 1, F)); rig.cle.intensity *= mix(n, 1, F); rig.caus.intensity *= mix(Math.max(n, 0.12), 1, F); for (const q of rig.pts) if (!q.userData.secours) q.intensity *= mix(nom === 'jetee' ? 1 : nom === 'tunnel' || nom === 'bassin' ? 0.08 : 0.015, 1, F);
    return () => { l.forEach((q, i) => (q.intensity = avant[i])); scene.background.copy(fond); scene.fog.color.copy(nue); };
  }
  // Les ampoules et les rais des lampes suivent. Certaines sont animées par leur salle :
  // on repart de la dernière valeur que la salle a écrite.
  const ampoules = {};
  function eclats(nom) { for (const q of ampoules[nom] || []) { const v = q.o[q.c]; if (v !== q.ecrit) q.base = v; q.ecrit = q.o[q.c] = q.base * vis.F; } }
  function recenserAmpoules() {
    const vus = new Map(); for (const nom of ['atelier', 'hall', 'galerie', 'tunnel', 'grotte', 'puits', 'jetee']) { const l = new Set(); D.salles[nom].g.traverse((o) => { for (const m of [].concat(o.material || [])) { let x = null; if (m.isMeshStandardMaterial && !m.userData.secours && m.emissiveIntensity > 0 && m.emissive.getHex()) x = [m, 'emissiveIntensity']; else if (nom !== 'tunnel' && m.uniforms && m.uniforms.f && m.uniforms.h) x = [m.uniforms.f, 'value']; if (x) { if (!vus.has(m)) vus.set(m, { o: x[0], c: x[1], base: x[0][x[1]], ecrit: null }); l.add(vus.get(m)); } } }); ampoules[nom] = [...l]; }
  }
  function preparerVue(nom, t) {
    if (D.salles[nom].caustiques) { caus.u.t.value = t; R.setRenderTarget(caus.rt); R.render(caus.sc, postCam); }
    if (nom === 'jetee') { R.setRenderTarget(Nuances.ciel.rt); R.render(Nuances.ciel.scene, postCam); }
    rig.proj.shadow.autoUpdate = rig.proj.intensity > 0.01;
  }
  function rendre(t, po) {
    const s = D.salles[vueNom], rallumer = eteindre(vueNom); preparerVue(vueNom, t); R.setRenderTarget(rt.a);
    if (po) { // la salle suivante est déjà là : on n'efface que la profondeur, et le fond remplit le reste
      const bg = scene.background; toile.material.uniforms.c.value.copy(bg); toile.visible = true; scene.background = null; R.autoClear = false; R.clearDepth(); R.render(scene, camera); R.autoClear = true; scene.background = bg; toile.visible = false;
    } else R.render(scene, camera);
    // dans le passage, la brume des deux salles s'efface pour ne pas sauter au seuil
    let pv = 1; if (po) { const e = CA.dansPorte(po.p, camera.position.x, camera.position.z), k = borne((e.prof + 0.9) / (CA.SEUIL + 0.9), 0, 1); if (e.ecart < 1) pv = 1 - 0.7 * k * k * (3 - 2 * k); }
    lumiereVolumique(s, pv); contact(s); rallumer();
    deborder();
    const u = mats.fin.uniforms; u.a.value = rt.a.texture; u.prof.value = rt.a.depthTexture; u.t.value = t % 100; passe(mats.fin, null);
  }

  // Les reflets d'ambiance éclairent tout, même lampe éteinte : on les coupe avec elle.
  let refletsMat = [], reflet = 1;
  // Un objet arrivé après coup : ses matières rejoignent celles dont on baisse les reflets.
  function reflechir(o) { if (refletsMat) o.traverse((q) => { for (const m of [].concat(q.material || [])) if (m.isMeshStandardMaterial && !refletsMat.some((r) => r[0] === m)) { refletsMat.push([m, m.envMapIntensity]); m.envMapIntensity *= reflet; } }); }
  function recenser() { const vus = new Map(); scene.traverse((o) => { for (const m of [].concat(o.material || [])) if (m.isMeshStandardMaterial) vus.set(m, m.envMapIntensity); }); refletsMat = [...vus]; }
  function refleter(k) { if (Math.abs(k - reflet) < 0.004) return; reflet = k; for (const [m, v] of refletsMat) m.envMapIntensity = v * k; }

  // La cabine et ses coursives se voient ensemble ; les autres salles, une par une.
  const COURSIVES = ['cabine', 'babord', 'tribord'], GROUPES = { cabine: COURSIVES, babord: COURSIVES, tribord: COURSIVES };
  // a_pied : on s'y promène ; les lumières de la salle baissent, la torche prend le relais.
  let aPied = false;
  function choisirVue(nom, a_pied) {
    if (vueNom === nom && aPied === !!a_pied) return;
    if (vueNom) for (const q of GROUPES[vueNom] || [vueNom]) D.salles[q].g.visible = false;
    vueNom = nom; aPied = !!a_pied; if (nom !== 'cabine') refleter(aPied ? 0.4 : 1); for (const q of GROUPES[nom] || [nom]) D.salles[q].g.visible = true;
    const s = D.salles[nom], k = aPied && nom !== 'cabine' ? 0.5 : 1;
    scene.fog.color.set(s.teinte); scene.fog.density = s.brume * (s.voile === undefined ? 0.55 : 1); scene.background.set(s.teinte);
    rig.hemi.color.set(s.hemi[0]); rig.hemi.groundColor.set(s.hemi[1]); rig.hemi.intensity = s.hemi[2] * k * (k < 1 ? 0.7 : 1);
    rig.cle.position.set(...s.cle.p); rig.cle.target.position.set(...s.cle.v); rig.cle.color.set(s.cle.c); rig.cle.intensity = s.cle.i * k; rig.cle.angle = s.cle.a; rig.cle.decay = s.cle.d === undefined ? 1.6 : s.cle.d;
    rig.cle.shadow.camera.far = s.cle.loin || 16; rig.cle.shadow.camera.near = s.cle.loin ? 4 : 0.15; rig.cle.shadow.camera.updateProjectionMatrix();
    rig.proj.intensity = rig.app.intensity = 0;
    const c = s.caustiques; rig.caus.intensity = c ? c.i : 0; if (c) { rig.caus.position.set(...c.p); rig.caus.target.position.set(...c.v); rig.caus.angle = c.a; }
    rig.pts.forEach((p, i) => { const q = s.points[i]; p.distance = 0; p.intensity = q ? q[4] * k : 0; p.userData.halo = (q && q[5]) || 0; p.userData.ou = (q && q[6]) || null; if (q) { p.position.set(q[0], q[1], q[2]); p.color.set(q[3]); } });
  }

  // Les deux projecteurs mobiles : la torche d'abord (elle porte des ombres), puis la
  // seconde lampe de la salle, puis la torche d'un équipier.
  const TORCHE = { c: 0xfff1d2, i: 62, a: 0.5 };
  function braquer(l, o) { if (!o) { l.intensity = 0; return; } l.position.set(...o.p); l.target.position.set(...o.v); l.color.set(o.c); l.angle = o.a; l.intensity = o.i; }
  function faisceaux(nom, pied, t) {
    const s = D.salles[nom], e = etat(), L = nom === 'cabine' ? mix(0.12, 1, vis.lampe) : nom === 'jetee' ? 1 : mix(NATUREL[nom] || 0, 1, vis.F); let sec = null; const w = nom === 'cabine' ? vis.hors : 1, q = nom === 'cabine' ? D.salles[vu.x < 0 ? 'babord' : 'tribord'] : s;
    if (q.second && w > 0.02) { const o = q.second; sec = { p: o.p, v: o.v, c: o.c, a: o.a, i: o.i * (pied ? 0.45 : 1) * w * L }; if (q.phare) { const a = t * 2.3; sec.v = [o.p[0] + Math.cos(a) * 3, o.p[1] - 0.75, o.p[2] + Math.sin(a) * 3]; } }
    let mienne = null, autre = null;
    if (pied && eclaire()) { const f = camera.getWorldDirection(V(0, 0, 0)), d = V(f.z, 0, -f.x).normalize().multiplyScalar(-0.2), tr = Math.sin(t * 37) * Math.sin(t * 5.3) > 0.97 ? 0.55 : 1; mienne = Object.assign({}, TORCHE, { i: TORCHE.i * tr, p: [camera.position.x + d.x + f.x * 0.62, camera.position.y - 0.2 + f.y * 0.62, camera.position.z + d.z + f.z * 0.62], v: [camera.position.x + f.x * 5, camera.position.y + f.y * 5 - 0.1, camera.position.z + f.z * 5] }); }
    if (e && ecran === 'jeu') for (const j of e.joueurs) if (j.id !== moi.id && j.torche && j.debout && !j.cache && (j.lieu !== 'cabine' || (e.gene.cale && !j.moniteur)) && CA.espace(j.lieu) === CA.espace(nom)) { const y = CA.sol(j.lieu, j.x, j.z) + 1.2, fx = -Math.sin(j.yaw) * Math.cos(j.pit), fz = -Math.cos(j.yaw) * Math.cos(j.pit); autre = Object.assign({}, TORCHE, { p: [j.x + fx * 0.35, y, j.z + fz * 0.35], v: [j.x + fx * 5, y + Math.sin(j.pit) * 5, j.z + fz * 5] }); }
    const l = [mienne, nom === 'cabine' && w < 0.02 ? null : sec, autre].filter(Boolean);
    if (nom === 'cabine' && e && (vis.projG > 0.01 || vis.projD > 0.01)) braquer(rig.app, l[0]); // le projecteur de coursive garde la première place
    else { braquer(rig.proj, l[0]); braquer(rig.app, l[1]); }
  }

  // --- état d'affichage --------------------------------------------------------
  const vis = { yaw: 0, pit: 0, porte: 0, lampe: 1, projG: 0, projD: 0, neige: 0, secousse: 0, noir: 1, jet: 0, attaque: null, eau: 0.05, eclair: 0, gvit: 0, pasMax: 0.05, grille: 0, coup: 0, finale: null, vue: 0, gout: 0, buee: 0, penche: {}, gp: V(-0.9, 5, -5.6), amb: 3, tube: 0, eauVive: 1, viveLa: 0, sol: 0, pas: 0, bal: 0, levier: 0, vapeur: 0, ebloui: 0, glace: 0, crue: 0.02, cloche: 0, assise: 0, image: 0, plan: 0.3, hors: 0, souffle: 1, epuise: false, haut: 0, rateau: 0, volet: 0, courant: 1, F: 1, reprise: 0, octo: 0, octA: 0, orgT: 0, orgI: 0, tuyau: -1, frappe: -9, soufT: -9, orgVu: 1, heurt: 0, mani: 0, manette: 1, course: 0 };
  let temps = 0, dernier = 0;
  // le joueur devant cet écran
  const moi = { id: 0, x: 0, z: 1.3, tenu: null, vise: null, esp: 'cabine', lieu: 'cabine', torche: true, lecture: null };
  const cale = () => !!(partie && partie.etat.gene.cale);
  // la torche sert dehors, et dans la cabine quand le générateur a calé
  const eclaire = () => { const j = fiche(); return !!(moi.torche && (moi.lieu !== 'cabine' || cale()) && !assis() && j && j.debout && !j.cache && partie && !partie.aube); };
  const dehorsMoi = () => moi.lieu !== 'cabine';
  const vu = { esp: 'cabine', x: 0 }; // d'où l'on regarde : chez soi, ou à travers une porte
  const HAUT = 1.6, VITESSE = 2.9, PAS_DEHORS = 2.5, COURSE = 3.9, CORPS = 0.27, CHAISE = [0.1, -1.02];
  const etat = () => partie && partie.etat;
  const fiche = () => partie && K.joueur(partie.etat, moi.id);
  const assis = () => { const j = fiche(); return !!(j && j.moniteur); };
  const enJeu = () => !!partie && !partie.etat.fin && (ecran === 'jeu' || (!!S.role && (ecran === 'pause' || ((ecran === 'options' || ecran === 'carnet') && retour === 'pause'))));

  // Où vient un son, pour celui qui l'écoute : côté (-1 à 1) et force (0 à 1).
  const LIEU = { porte: [-3.4, -0.45], seuil: [3.4, -0.45], grille: [0.95, -1.15], pompe: [-2.4, 3.1], volant: [-2.62, 0.92], lampe: [2.5, -1.9], vapeur: [3.02, 3.4], signal: [0.98, 3.1], cloche: [-0.1, 3.15], moniteur: [0.15, -1.8], hublot: [0, -2.2], bonde: K.ENTREES.bonde, bab: [-7, -0.45], tri: [7, -0.45] };
  // Ce qui se passe dans un autre espace que le sien n'arrive qu'étouffé.
  function oreille(l, esp) {
    const loin = (esp || 'cabine') !== moi.esp; if (loin) return { pan: 0, k: [1, 0.3, 0.14, 0.07, 0.04, 0.03][Math.min(5, CA.ecart(moi.lieu, esp || 'cabine'))] };
    const p = typeof l === 'string' ? LIEU[l] : l, dx = p[0] - moi.x, dz = p[1] - moi.z, d = Math.hypot(dx, dz) || 0.01, y = assis() ? 0 : vis.yaw;
    return { pan: borne(((dx * Math.cos(y) - dz * Math.sin(y)) / Math.max(d, 0.6)) * 0.85, -0.9, 0.9), k: 1 / (1 + Math.pow(d / 5, 2) * 0.7) };
  }
  const bruit = (nom, l, k) => { const o = oreille(l); Son.jouer(nom, (k || 1) * o.k, o.pan); };

  const tourner = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  function placer(nomVue, t, dt) {
    const s = D.salles[nomVue], e = etat(), menu = accueille() || !e;
    for (const k in bet) bet[k].objet.visible = false;
    const ici = CA.espace(nomVue), flaque = (x, z, k) => { const g = ici === 'cabine' && Math.abs(x) > 3.45 ? D.salles[x < 0 ? 'babord' : 'tribord'].g : D.salles[ici].g; for (const f of D.flaques) if (f.parent === g) f.material.userData.u.uPas.value.set(x, z, k, 0); };
    for (const f of D.flaques) f.material.userData.u.uPas.value.z = 0;
    if (nomVue === moi.esp && !assis() && !menu && vis.bal > 0.1) flaque(moi.x, moi.z, 0.35 * vis.bal);
    objetsEpars(nomVue, t);
    equipage(nomVue, t, dt);
    if (vis.attaque) return attaque(t, dt);
    const g = bet.gelee, nage = (x, y, z, ry, ech, eclat, allure) => { g.objet.visible = true; g.objet.position.set(x, y, z); g.objet.rotation.set(0, ry, 0); g.objet.scale.setScalar(ech); g.u.eclat.value = eclat; g.u.k.value = 0; g.anime(t, dt, allure); };
    if (menu) { if (nomVue === 'cabine' && ecran === 'menu') nage(0.75 + Math.sin(t * 0.13) * 0.5, 1.95 + Math.sin(t * 0.21) * 0.22, -4.9 + Math.sin(t * 0.09) * 0.4, Math.sin(t * 0.1) * 0.4, 1, 0.9, 0.2); return; }
    const lc = K.ou(e, 'coquette'), lg = K.ou(e, 'gelee'); let leurre = null;
    if (nomVue === 'galerie') {
      for (const q in s.vitrines) { const a = act.acteurs[q], v = s.vitrines[q], c = !a.dort || a.salle !== 'galerie' || a.mode !== 'pause' ? 3.62 : 1.42; v.position.y += borne(c - v.position.y, -dt * 1.5, dt * 2.2); }
      s.niveauVive(vis.eauVive, vis.tube);
    }
    for (const nom in act.acteurs) {
      const a = act.acteurs[nom], b = bet[nom], g = EQUIPE.includes(nom) ? e.equipe[EQUIPE.indexOf(nom)] : null;
      if (a.mode === 'absent' || CA.espace(a.salle) !== ici || (nom === 'coquette' && !(e.niveaux.coquette > 0))) continue;
      if (g) { const q = g.penche && g.lieu === 'porte' ? 1 : 0; vis.penche[nom] = mix(vis.penche[nom] || 0, q, Math.min(1, dt * (q ? 1.8 : 6))); }
      const pl = g && a.salle === 'porte' ? vis.penche[nom] : 0, colle = nom === 'lison' && a.salle === 'seuil' ? borne(e.lison.colere / 5, 0, 1) * 0.6 : -1.0 * pl, fixe = a.mode === 'pause';
      const eb = g && e.projG && (g.lieu === 'porte' || g.lieu === 'babord') ? g.ebloui || 0 : 0;
      if (g) b.pose(eb > 0.08 && a.mode !== 'sort' ? 'ebloui' : a.mode === 'chasse' ? 'frappe' : a.mode === 'poste' ? (g.coup > 0.3 && e.ecoutille ? 'frappe' : pl > 0.25 ? 'penche' : 'guette') : a.salle === 'atelier' && fixe ? 'penche' : a.y > 0.1 ? 'debout' : 'guette');
      if (nom === 'lison') b.pose(a.salle === 'seuil' ? 'seuil' : a.salle === 'grotte' && fixe && a.y > 0.1 ? 'repos' : 'debout');
      b.objet.visible = true; b.objet.position.set(a.x - colle - eb * 0.22 + (eb ? Math.sin(t * 37) * 0.008 * eb : 0), a.y, a.z); b.objet.rotation.set(0, a.cap + (eb ? Math.sin(t * 5.3) * 0.14 * eb : 0), 0); if (g) b.objet.scale.set(...b.taille); else b.objet.scale.setScalar(nom === 'lison' && a.salle === 'seuil' ? 1.1 : nom === 'coquette' ? 0.85 : 1);
      b.anime(t, dt, a.allure, tourner(Math.atan2(camera.position.x - a.x, camera.position.z - a.z) - a.cap));
      if (nom === 'lison') leurre = b.lumiere;
      if (a.y < 0.1) flaque(a.x, a.z, 0.12 + a.allure * 0.75);
    }
    // La Vive : dans son tube, ou en pleine course
    if (e.niveaux.vive > 0) {
      const b = bet.vive, c = e.vive.course > 0 ? Acteurs.course(K.avance(e), K.VIVE.trajet) : null;
      if (c && CA.espace(c.salle) === ici) {
        const x = c.salle === 'porte' && vis.porte > 0.5 ? Math.min(c.x, -4.1) : c.x;
        b.objet.visible = true; b.objet.position.set(x, 0, c.z); b.objet.rotation.set(0, c.cap, 0); b.objet.scale.set(...b.taille); b.pose('debout'); b.anime(t, dt, 1, 0);
        flaque(x, c.z, 1);
      } else if (!c && nomVue === 'galerie' && vis.viveLa <= 0) {
        const i = e.vive.i, p = Acteurs.LIEUX.galerie.tube, cap = Math.atan2(camera.position.x - p[0], camera.position.z - p[1]);
        b.objet.visible = true; b.objet.position.set(p[0] + (i > 3 ? Math.sin(t * 43) * 0.006 : 0), 0.33 + 0.05 * vis.eauVive * Math.sin(t * 0.7), p[1]); b.objet.scale.set(...b.taille);
        b.objet.rotation.set(0, cap * (i < 2 ? 0.2 : 1), 0); b.pose(i > 3 ? 'frappe' : i > 1 ? 'guette' : 'debout'); b.anime(t, dt, 0, i < 2 ? 0 : Math.sin(t * 0.5) * 0.1);
      }
    }
    if (nomVue === 'cabine') {
      // Coquette descend par la grille, la secoue, se débat dans la vapeur
      const q = lc === 'grille' ? 1 : 0; vis.grille += borne(q - vis.grille, -dt * 2.6, dt * 0.8);
      s.barreaux.visible = vis.grille < 0.25;
      if (vis.grille > 0.01) { const c = bet.coquette, ag = e.vapeur ? 1 : 0.28 + 0.3 * Math.max(0, Math.sin(t * 1.9)); c.objet.visible = true; c.objet.position.set(0.95 + Math.sin(t * 29) * 0.012 * ag, mix(3.6, 2.78, vis.grille) + Math.sin(t * 9) * 0.012, -1.15); c.objet.rotation.set(PI / 2, 0, Math.sin(t * 5) * 0.05); c.objet.scale.setScalar(0.72); if (q !== vis.grille) c.avance(dt * 0.8); c.anime(t, dt, q === vis.grille ? 0 : 1, 0, ag); }
      const av = vis.gvit; vis.gvit += ((lg === 'vitre' ? 1 : 0) - vis.gvit) * Math.min(1, dt * 1.1);
      if (vis.gvit > 0.02) nage(Math.sin(t * 0.4) * 0.1, mix(-1.4, 1.72, vis.gvit) + Math.sin(t * 0.8) * 0.04, mix(-5.6, -3.72, vis.gvit), Math.sin(t * 0.2) * 0.15, 1.02, 0.75 + e.gelee.emprise * 1.1, borne(Math.abs(vis.gvit - av) / dt * 2, 0, 1));
    }
    if (nomVue === 'bassin' && lg !== 'vitre' && e.niveaux.gelee > 0) nage(vis.gp.x + Math.sin(t * 0.3) * 0.25, vis.gp.y + Math.sin(t * 0.5) * 0.18, vis.gp.z, t * 0.05, 1.15, 0.8 + e.gelee.i * 0.25, vis.gallure || 0);
    octave(nomVue, e, t, dt);
    if (leurre) { rig.pts[1].userData.secours = true; rig.pts[1].userData.halo = 1; rig.pts[1].userData.ou = null; rig.pts[1].position.copy(leurre); rig.pts[1].color.set(0xffd487); rig.pts[1].intensity = nomVue === 'cabine' ? mix(1.5, 3.6, vis.lampe) : mix(1.2, 3, vis.F); }
    else { const q = s.points[1]; rig.pts[1].userData.halo = (q && nomVue !== 'cabine' && q[5]) || 0; rig.pts[1].userData.ou = (q && q[6]) || null; if (nomVue !== 'cabine' && q) { rig.pts[1].position.set(q[0], q[1], q[2]); rig.pts[1].color.set(q[3]); rig.pts[1].intensity = q[4] * (aPied ? 0.5 : 1); } }
  }

  // Octave dort sur l'orgue. Réveillé, il traverse le bassin, se plaque au hublot, puis
  // passe les bras par la bonde de la pompe.
  const HAUTY = V(0, 1, 0), DQ = new THREE.Quaternion(), OP = V(0, 0, 0), OD = V(0, 0, 0);
  function octave(nomVue, e, t, dt) {
    const o = bet.octave, [e1, e2] = K.OCTAVE.etapes.map((q) => q[1]), S = D.salles.bassin.orgue; let l = K.ou(e, 'octave'), a = K.approche(e), rentre = false;
    // rendormi en chemin, il rentre à la nage : on le voit repartir au lieu de disparaître
    if (l !== 'orgue') vis.octA = a; else if (vis.octA > 0) { vis.octA = Math.max(0, vis.octA - dt * (vis.octA > e2 ? 0.9 : 0.42)); if (vis.octA > 0) { a = vis.octA; l = a < e1 ? 'bassin' : a < e2 ? 'vitre' : 'bonde'; rentre = true; } }
    if (nomVue === 'bassin') {
      S.jouer(e.orgue.k, vis.tuyau, dt); vis.tuyau = -1; const p = rig.pts[4]; p.position.copy(S.lum); p.color.set(0xffbe78); p.intensity = 1.2 + 6 * Math.min(1, e.orgue.k * 1.6); p.distance = 7;
      if (l === 'bonde') return; o.objet.visible = true; o.objet.scale.setScalar(1);
      if (l === 'orgue') { o.pose('dort', S); o.objet.position.copy(S.p); o.objet.rotation.set(0, S.ry, 0); }
      else if (l === 'bassin') {
        const k = a / e1, q = 1 - k, C = [0.7, 4.0, -2.5], W = [3.15, 1.78, -4.5]; for (const [i, c] of ['x', 'y', 'z'].entries()) { OP[c] = q * q * S.p[c] + 2 * q * k * C[i] + k * k * W[i]; OD[c] = 2 * q * (C[i] - S.p[c]) + 2 * k * (W[i] - C[i]); }
        if (rentre) OD.negate(); o.pose('nage'); o.objet.position.copy(OP); DQ.setFromUnitVectors(HAUTY, OD.normalize()); o.objet.quaternion.identity().slerp(DQ, borne(k * 5, 0, 1));
      } else { o.pose('vitre', { z: 0.2, tour: a * 5 }); o.objet.position.set(3.15, 1.75, -4.5); o.objet.rotation.set(0, PI - 0.55, 0); }
      o.anime(t, dt); return;
    }
    if (nomVue !== 'cabine') return;
    const B = D.salles.cabine.bonde, but = l === 'bonde' && !rentre ? borne((a - e2) / (1 - e2) / 0.75, 0, 1) : 0; vis.octo += borne(but - vis.octo, -dt * 1.6, dt * 0.8); B.rotation.z = Math.min(1, vis.octo * 7) * 1.95 + (vis.octo > 0.02 && vis.octo < 0.12 ? Math.sin(t * 50) * 0.08 : 0);
    if (l === 'vitre') { const u = (a - e1) / (e2 - e1), c = 1 - 2 * u; o.objet.visible = true; o.pose('vitre', { z: 0.2, tour: 1.4 * c }); o.objet.scale.setScalar(1); o.objet.position.set(0.25 * c + 1.75 * c * c * c, 1.52 + Math.sin(t * 0.7) * 0.05, -2.58); o.objet.rotation.set(0, 0, 0); o.anime(t, dt); }
    else if (vis.octo > 0.01) { o.objet.visible = true; o.pose('bonde', { k: vis.octo }); o.objet.scale.setScalar(1); o.objet.position.set(K.ENTREES.bonde[0], 0, K.ENTREES.bonde[1]); o.objet.rotation.set(0, 0.3, 0); o.anime(t, dt); }
  }
  // La berceuse de l'orgue, écrite pour le jeu. Quand le souffle manque, elle ralentit et baisse.
  const BERCEUSE = [0, 3, 7, 5, 3, 2, 0, -2, 0, 3, null, null, 5, 7, 10, 8, 7, 5, 3, 2, 3, 0, null, null, 7, 8, 7, 3, 5, 3, 2, 3, 5, 2, null, null, 0, 3, 2, 0, -2, -5, -4, -2, 0, 0, null, null];
  // Les notes se posent un peu d'avance sur l'horloge du son : le rythme reste juste même
  // quand l'image saccade. Muet, l'orgue reprend sa berceuse au début.
  function chanter(e) {
    const k = e.orgue.k, j = borne(k / 0.55, 0, 1), h = Son.heure() === null ? temps : Son.heure(); if (k <= 0) { vis.orgT = 0; vis.orgI = 0; return; }
    if (vis.orgT < h - 0.05 || vis.orgT > h + 2) vis.orgT = h + 0.02;
    const la = assis() && e.cam === 'bassin', v = la ? 0.62 : e.niveaux.octave > 0 ? (assis() ? 0.05 : moi.esp === 'cabine' ? (k < K.ORGUE.faible ? 0.17 : 0.1) : { tunnel: 0.2, grotte: 0.06, puits: 0.05 }[moi.esp] || 0.025) : 0;
    while (vis.orgT < h + 0.16) {
      const i = vis.orgI++ % BERCEUSE.length, n = BERCEUSE[i], dans = Math.max(0, vis.orgT - h); vis.orgT += mix(0.72, 0.17, j); if (n === null) continue; vis.tuyau = ((n + 5) * 11) % 15;
      if (v) Son.jouer('orgue', [n, j, v, i % 3 === 0, dans], la ? 0 : oreille('hublot').pan * (moi.esp === 'cabine' ? 1 : 0));
    }
  }

  // Étoiles de mer collées à l'objectif. Leur place se déduit des règles ; celle qui
  // disparaît avant son heure a été décollée : elle tombe.
  let collees = [];
  const doux3 = (k) => { const q = borne(k, 0, 1); return q * q * (3 - 2 * q); };
  // unité (demi-hauteur utile) et centre de l'image, en pixels : le plan en cache une partie
  const objectif = () => { const w = innerWidth, h = innerHeight; return h > w * 1.1 ? { u: w * 0.62, x: w * 0.52, y: h * 0.3 } : { u: h * 0.5, x: Math.min(w * 0.5, w - h * 0.62), y: h * 0.5 }; };
  function placeEtoile(q) {
    const A = K.ETOILES, a = 1 - doux3(q.t / A.arrive), d = doux3(-q.reste / A.part), t = q.t, v = q.a + 2.2;
    return { x: q.x + Math.cos(q.a) * a * 2.7 + Math.cos(v) * d * 2.9 + Math.sin(t * 0.21 + q.a) * 0.05, y: q.y + Math.sin(q.a) * a * 2.0 + Math.sin(v) * d * 2.2 + Math.cos(t * 0.17 + q.a) * 0.04, a: q.a + Math.sin(t * 0.13) * 0.25 + (d - a) * 0.8, marche: a > 0.02 || d > 0 };
  }
  function objectifs(cam, t, dt) {
    const e = etat(), l = cam && e ? e.etoiles.l.filter((q) => q.cam === cam && q.t > 0) : [], O = objectif(), D0 = 0.3, H = D0 * Math.tan((camera.fov * PI) / 360), px = (2 * H) / innerHeight;
    for (const c of collees) {
      const q = l.find((o) => o.id === c.id); if (c.id === null || q) continue;
      if (c.chute === undefined) { if (cam && cam === c.cam && c.reste > 0.3 && e && e.etoiles.l.every((o) => o.id !== c.id)) { c.chute = 0; Son.jouer('lache', 0.9, borne(c.p.x * 0.4, -0.5, 0.5)); } else c.id = null; }
      if (c.id !== null) { c.chute += dt; if (c.chute > 1.2 || cam !== c.cam) { c.id = null; } }
      if (c.id === null) { c.objet.visible = false; continue; }
      const k = c.chute; pose(c, c.p.x + k * 0.12, c.p.y - 0.25 * k - 2.6 * k * k, c.p.a + k * 1.7, 1 + k * 0.5); c.anime(t, dt, { graine: c.graine, chute: true, leves: 5 });
    }
    for (const q of l) {
      let c = collees.find((o) => o.id === q.id); if (!c) { c = collees.find((o) => o.id === null) || collees.find((o) => o.chute !== undefined); if (!c) continue; Object.assign(c, { id: q.id, cam: q.cam, chute: undefined, coups: q.coups, coup: 0, graine: q.a * 7 }); c.robe(q.sorte); }
      if (q.coups > c.coups) { c.coup = 1; Son.jouer('decolle', 0.55 + 0.45 * q.coups / K.MARTEAU.etoile, borne(q.x * 0.4, -0.5, 0.5)); } c.coups = q.coups; c.coup = Math.max(0, c.coup - dt * 3.2);
      c.p = placeEtoile(q); c.r = q.r; c.reste = q.reste; pose(c, c.p.x, c.p.y, c.p.a + Math.sin(t * 40) * 0.05 * c.coup, 1); c.anime(t, dt, { graine: c.graine, marche: c.p.marche, leves: Math.ceil(q.coups / K.MARTEAU.etoile * 5), coup: c.coup });
    }
    function pose(c, x, y, a, z) { c.objet.visible = true; c.objet.position.set((O.x + x * O.u - innerWidth / 2) * px * z, -(O.y - y * O.u - innerHeight / 2) * px * z, -D0 * z - c.r * O.u * px * 0.13); c.objet.rotation.set(0, 0, a); c.objet.scale.setScalar(c.r * O.u * px); }
  }
  // L'étoile sous le doigt ou la souris ; sans position, la première venue.
  function etoileEn(x, y) {
    const e = etat(); if (!e || !assis() || e.gene.cale || e.signal.k <= 0.2) return null; const O = objectif(), l = e.etoiles.l.filter((q) => q.cam === e.cam && q.t > 0.2 && q.reste > -1.5); if (x === undefined) return l.sort((a, b) => b.coups - a.coups)[0] || null;
    let m = null, d = 1; for (const q of l) { const c = placeEtoile(q), v = Math.hypot(x - O.x - c.x * O.u, y - O.y + c.y * O.u) / (q.r * O.u * 0.86); if (v < d) { d = v; m = q; } } return m;
  }
  function decoller(q) { if (!q) return; machine = 'etoile'; cogner('etoile', q.id); }

  // Accumulateurs, pages retrouvées, commandes des salles et portes étanches.
  const sacs = [], feuilles = {};
  function objetsEpars(nomVue, t) {
    const e = etat(), ici = CA.espace(nomVue); let n = 0; const mettre = (x, y, z, ry, p, prof) => { const o = sacs[n++]; if (!o) return; if (o.parent !== (p || scene)) (p || scene).add(o); o.visible = true; o.position.set(x, y, z); o.rotation.set(0, ry, 0); o.userData.flotte(prof || 0, t); };
    if (e) { for (const a of e.accus) if (CA.espace(a.lieu) === ici) { const p = CA.SALLES[ici].accus[a.i]; if (p) mettre(p[0], p[1], p[2], p[3] === undefined ? a.id * 1.7 : p[3], null, eauDans(a.lieu) - p[1]); } for (const j of e.joueurs) if (j.accu && j.id !== moi.id && CA.espace(j.lieu) === ici && gard[j.nom] && j.debout) { const dos = (GA.EQUIPAGE[j.nom] || {}).dos, q = dos ? -0.38 : 0.34; mettre(j.x - Math.sin(j.yaw) * q, (dos ? 0.72 : 0.92) + CA.sol(j.lieu, j.x, j.z), j.z - Math.cos(j.yaw) * q, j.yaw); } }
    while (n < sacs.length) sacs[n++].visible = false;
    for (const l in feuilles) { const f = feuilles[l]; f.visible = l === ici && !memo.pages.includes(l); if (f.visible) f.material.emissiveIntensity = 0.22 + 0.1 * Math.sin(t * 2); }
    if (!e) return; const A = D.salles.atelier, G = D.salles.galerie, M = D.salles.grotte;
    vis.volet += borne((e.clapet > 0 ? 1 : e.oeuvres.clapet) - vis.volet, -0.03, 0.05); A.volet(vis.volet); A.manivelle.rotation.z = -vis.volet * 1.2; G.manivelle.rotation.y = e.oeuvres.tube * 14; M.manivelle.rotation.set(PI / 2, e.oeuvres.manege * 14, 0); M.temoin.emissiveIntensity = e.manege > 0 ? 4 : 0.1 + 3 * e.oeuvres.manege;
  }
  // Une porte s'ouvre dès que quelqu'un s'en approche.
  function animerPortes(nomVue, dt) {
    const e = etat(), ici = CA.espace(nomVue), l = [];
    if (e) { if (ici === moi.esp) l.push([moi.x, moi.z, 1.9]); for (const j of e.joueurs) if (j.id !== moi.id && CA.espace(j.lieu) === ici) l.push([j.x, j.z, 1.5]); for (const n in act.acteurs) { const a = act.acteurs[n]; if (a.mode !== 'absent' && !a.dort && a.mode !== 'poste' && CA.espace(a.salle) === ici) l.push([a.x, a.z, 1.35]); } if (e.vive.course > 0) { const c = Acteurs.course(K.avance(e), K.VIVE.trajet); if (c && CA.espace(c.salle) === ici) l.push([c.x, c.z, 2.4]); } }
    for (const p of D.portes) { if (p.espace !== ici) { if (p.k) p.regler(0); p.but = 0; continue; } const but = l.some(([x, z, d]) => Math.hypot(x - p.p.x, z - p.p.z) < d) ? 1 : 0; if (but !== p.but && ici === moi.esp && !assis() && enJeu()) { const o = oreille([p.p.x, p.p.z], ici); Son.jouer('glisse', o.k * (but ? 0.8 : 0.6), o.pan); } p.but = but; if (p.k !== but) p.regler(borne(p.k + (but ? dt * 2.9 : -dt * 1.7), 0, 1)); }
  }

  // Les autres gardiens dans la cabine, et la ligne de présentation du salon.
  function equipage(nomVue, t, dt) {
    for (const q in gard) gard[q].objet.visible = false;
    if (vis.finale !== null && nomVue === 'jetee') { aube(t, dt); return; }
    if (nomVue !== 'cabine' && accueille()) return;
    if (ecran === 'menu' || ecran === 'vestiaire') { // le gardien choisi, au menu et devant la glace du vestiaire
      const g = gard[memo.qui], v = ecran === 'vestiaire'; g.objet.visible = v || camera.aspect > 1.15; g.tag.visible = false;
      g.anime(t, dt, v ? { x: -1.0, z: 0.55, yaw: -0.6 + (t - vis.glace) * 0.42, pit: 0.02, debout: true, geste: 0 } : { x: 1.02, z: -1.32, yaw: 2.45 + 0.12 * Math.sin(t * 0.3), pit: 0.03, debout: true, geste: 0 }); return;
    }
    if (ecran === 'coop') {
      const l = S.role ? S.membres : [{ id: 0, qui: memo.qui }], large = camera.aspect > 1.15;
      l.forEach((m, i) => { const g = gard[m.qui]; if (!g) return; g.objet.visible = large; g.tag.visible = !!S.role; g.tag.material.opacity = 0.9; g.anime(t, dt, { x: l.length > 1 ? -1.75 + i * 0.44 : -1.0, z: l.length > 1 ? 1.0 + (i % 2) * 0.7 : 0.55, yaw: 0.12 + 0.35 * Math.sin(t * 0.35 + i), pit: 0.05, debout: true, geste: 0 }); });
      return;
    }
    const e = etat(); if (!e || !S.role || ecran === 'menu') return;
    for (const j of e.joueurs) {
      const g = gard[j.nom]; if (!g || (j.id === moi.id && (!assis() || nomVue !== 'babord' && nomVue !== 'tribord')) || CA.espace(j.lieu) !== CA.espace(nomVue) || j.cache) continue;
      g.objet.visible = true; g.tag.visible = !assis(); g.tag.material.opacity = nomVue === 'cabine' ? mix(0.3, 0.9, vis.lampe) : 0.8;
      if (g.anime(t, dt, j, CA.sol(j.lieu, j.x, j.z)) && !assis()) { const o = oreille([j.x, j.z], CA.espace(j.lieu)); Son.jouer('soi', 1.2 * o.k, o.pan); if (profondeur(j.lieu, j.x, j.z) > 0.05) Son.jouer('plouf', 0.5 * o.k, o.pan); }
    }
  }

  // Au matin, l'équipe est sortie sur la jetée et regarde le jour se lever.
  function aube(t, dt) {
    const l = partie ? partie.etat.joueurs : []; l.forEach((j, i) => { const g = gard[j.nom]; if (!g) return; g.objet.visible = true; g.tag.visible = l.length > 1; g.tag.material.opacity = 0.8; const [x, z] = AUBE[i % AUBE.length]; g.anime(t, dt, { x, z, yaw: 0.05 - 0.1 * i + 0.06 * Math.sin(t * 0.4 + i), pit: 0.02, debout: true, geste: 0 }, CA.sol('jetee', x, z)); });
  }
  const AUBE = [[1.0, 2.4], [0.2, 1.7], [1.9, 1.5], [-0.6, 2.7]];
  const accueille = () => ecran === 'menu' || ecran === 'coop' || ecran === 'vestiaire';

  // L'attaque : la créature traverse la cabine jusqu'au joueur.
  const VIENT = { lison: 'seuil', coquette: 'grille', gelee: 'hublot', octave: 'bonde' };
  function attaque(t, dt) {
    const a = vis.attaque; a.t += dt;
    const k = borne(a.t / 0.34, 0, 1), q = 1 - Math.pow(1 - k, 3), doux = memo.doux;
    if (a.par === 'mer') {
      camera.position.set(moi.x, HAUT - vis.sol * 1.2, moi.z); vis.eau = Math.min(2.9, vis.eau + dt * (0.5 + a.t * 1.6)); vis.sous = borne((vis.eau - camera.position.y + 0.1) * 4, 0, 1);
      if (!doux) vis.secousse = 0.6; if (a.t > 2.7) finir(); return;
    }
    // on se tourne vers elle ; dos au mur ou trop près, la vue recule d'un pas
    const loin = a.lieu && a.lieu !== 'cabine', q0 = act.acteurs[a.par];
    if (a.cap === undefined && loin) { const c = a.par === 'vive' ? courseP && { x: courseP[0], z: courseP[1] } : q0 && CA.espace(q0.salle) === moi.esp ? q0 : null; a.cap = c && Math.hypot(c.x - moi.x, c.z - moi.z) > 0.2 ? Math.atan2(moi.x - c.x, moi.z - c.z) : vis.yaw + PI; }
    if (a.cap === undefined) { const p = LIEU[VIENT[a.par] || 'porte']; a.cap = Math.atan2(moi.x - p[0], moi.z - p[1]); if (Math.hypot(moi.x - p[0], moi.z - p[1]) < 0.5) a.cap = vis.yaw; }
    vis.yaw += tourner(a.cap - vis.yaw) * Math.min(1, dt * 16); vis.pit += (0.02 - vis.pit) * Math.min(1, dt * 12);
    const f = V(-Math.sin(vis.yaw), 0, -Math.cos(vis.yaw)), C = D.salles.cabine; let libre = 0;
    if (loin) { const passe = (d) => { const x = moi.x + f.x * d, z = moi.z + f.z * d, q = CA.buter(moi.esp, { x, z }, 0.12, {}); return Math.hypot(q.x - x, q.z - z) < 0.02; }; while (libre < 1.7 && passe(libre + 0.1)) libre += 0.1; let r = 0; while (r < Math.max(0, 1.5 - libre) && passe(-r - 0.1)) r += 0.1; camera.position.set(moi.x, HAUT + vis.haut, moi.z).addScaledVector(f, -r); }
    else {
    while (libre < 1.7 && Math.abs(moi.x + f.x * libre) < C.L - 0.12 && moi.z + f.z * libre > C.ZA + 0.1 && moi.z + f.z * libre < C.ZB - 0.1) libre += 0.1;
    camera.position.set(moi.x, HAUT, moi.z).addScaledVector(f, -Math.max(0, 1.5 - libre)); camera.position.x = borne(camera.position.x, -C.L + 0.2, C.L - 0.2); camera.position.z = borne(camera.position.z, C.ZA + 0.2, C.ZB - 0.2);
    }
    const h = EQUIPE.includes(a.par) || a.par === 'vive', F = h ? [1.7, { vive: 1.05, firmin: 1.0 }[a.par] || 0.86, HAUT + (a.par === 'firmin' ? 0.12 : 0.26) - bet[a.par].haut, 'attaque'] : { lison: [1.9, 1.15, 0.36, 'attaque'], coquette: [1.7, 0.98, 1.0], gelee: [1.6, 0.98, 1.42], octave: [2.1, 1.02, 1.56, 'attaque'] }[a.par], b = bet[a.par], d = mix(F[0], F[1], q);
    b.objet.visible = true; if (h) b.objet.scale.set(...b.taille); else b.objet.scale.setScalar(1);
    b.objet.position.copy(camera.position).addScaledVector(f, d); b.objet.position.y = F[2] + (1 - q) * -0.35 + (loin ? vis.haut : 0);
    b.objet.rotation.set(0, vis.yaw, 0); if (F[3]) b.pose(F[3]); b.anime(t, undefined, 0, 0); b.peur(doux ? 0.5 : q, doux ? t * 0.2 : t); if (b.u) b.u.eclat.value = 0.24;
    rig.pts[0].position.copy(camera.position).addScaledVector(f, -0.05); rig.pts[0].position.y += 0.35; rig.pts[0].color.set(0xeaf6e6); rig.pts[0].intensity = (doux ? 0.9 : 1.5 + Math.sin(t * 70) * 0.9) * (a.par === 'coquette' || a.par === 'gelee' ? 0.4 : a.par === 'octave' ? 0.42 : 1); rig.pts[0].userData.secours = true;
    if (!doux) { vis.secousse = 1; vis.eclair = a.t < 0.07 ? 0.5 : 0; }
    if (a.t > 1.25) finir();
  }
  function finir() {
    const { par, survie, lieu, vu } = vis.attaque; vis.attaque = null; vis.noir = 0; vis.sous = 0; vis.secousse = 0; vis.eclair = 0;
    for (const k in bet) if (bet[k].u) bet[k].u.k.value = 0;
    if (survie) { vis.sol = 1; if (ecran === 'jeu') montrer('jeu'); return; } // pris, mais les autres tiennent encore
    perdu(par, lieu, vu);
  }
  // la dernière chose que l'on a vue : l'image qui vient d'être rendue, recadrée
  function photo() { const v = $('vue'), c = $('d-photo'), r = Math.min(v.width / c.width, v.height / c.height), l = c.width * r, h = c.height * r; vis.attaque.vu = true; c.getContext('2d').drawImage(v, (v.width - l) / 2, (v.height - h) / 2, l, h, 0, 0, c.width, c.height); }
  // D'abord qui nous a eu, et comment l'éviter ; puis, sur « Continuer », les points.
  function perdu(par, lieu, vu) {
    const a = (o, k) => Object.prototype.hasOwnProperty.call(o, k), h = !!lieu && lieu !== 'cabine' && a(X.dehors, par), m = h ? X.dehors[par] : a(X.morts, par) ? X.morts[par] : X.morts.mer, f = a(X.morts, par) ? X.fiches[par] : X.fiches.mer;
    Son.silence(); $('d-titre').textContent = m[0]; $('d-texte').textContent = m[1]; $('d-par').textContent = f[0]; $('d-fiche').textContent = h ? f[2] || f[0] + X.fiches.dehors : f !== X.fiches.mer && partie && partie.etat && partie.etat.panne ? X.fiches.noir : f[1]; $('d-photo').hidden = !vu;
    $('e-mort').classList.add('carte'); $('d-points').hidden = true; roles(); montrer('mort'); carteT = performance.now(); grain();
  }
  let carteT = 0;
  const carteVue = () => ecran === 'mort' && $('e-mort').classList.contains('carte');
  // un temps mort au début : on martelait peut-être encore une touche
  function suite() { if (!carteVue() || performance.now() - carteT < 700) return; $('e-mort').classList.remove('carte'); $('e-mort').scrollTop = 0; decompte('d-points'); if (clavier && !$('d-encore').hidden) $('d-encore').focus({ preventScroll: true }); }
  // L'eau brouille l'image : des filets couchés, corail sur noir. Immobile si l'on a demandé de la douceur.
  function grain() {
    if (!carteVue()) return; const c = $('d-neige'), g = c.getContext('2d'), W = c.width, H = c.height; g.clearRect(0, 0, W, H);
    for (let i = 0; i < 420; i++) { const y = (Math.random() * H) | 0, l = 6 + Math.random() * Math.random() * 90, x = Math.random() * (W + 60) - 60, v = Math.random(); g.fillStyle = v > 0.94 ? `rgba(120,190,176,${0.05 + Math.random() * 0.1})` : `rgba(${150 + v * 80},${34 + v * 40},${24 + v * 30},${0.05 + Math.random() * Math.random() * 0.34})`; g.fillRect(x, y, l, 1); }
    if (!memo.doux && !matchMedia('(prefers-reduced-motion:reduce)').matches) setTimeout(grain, 70);
  }

  function cadrer(nom, t, dt, pied) {
    const s = D.salles[nom], [p, c] = (camera.aspect < 0.9 && s.droit) || s.cam; // droit : cadrage d'un téléphone tenu debout
    let fov = pied ? 72 : s.fov;
    if (nom === 'cabine' || pied) {
      if (vis.attaque && vis.attaque.par !== 'mer') camera.rotation.set(vis.pit, vis.yaw, 0);
      else if (ecran === 'vestiaire' && camera.aspect < 1.15) { camera.position.set(0.05, 1.3, -1.35); camera.lookAt(-1.0, 0.2, 0.55); fov = 52; }
      else if (ecran === 'coop' || ecran === 'vestiaire') { camera.position.set(0.15, 1.45, -1.05); camera.rotation.set(-0.06, PI - 0.18 + Math.sin(t * 0.2) * 0.02, 0); fov = 52; }
      else if (ecran === 'menu' || !partie) { camera.position.set(0, HAUT + Math.sin(t * 1.1) * 0.006, 0.55); camera.rotation.set(0.05, 0.1 + Math.sin(t * 0.1) * 0.05, 0); }
      else {
        // debout, ou couché sur le côté quand on est à terre
        vis.haut += (CA.sol(moi.lieu, moi.x, moi.z) - vis.haut) * Math.min(1, dt * 12);
        const so = vis.sol, y = vis.haut + mix(HAUT + Math.sin(vis.pas * PI) * 0.028 * vis.bal * (vis.court ? 1.9 : 1), Math.max(0.3, profondeur(moi.lieu, moi.x, moi.z) + 0.12), so);
        camera.position.set(moi.x + Math.cos(vis.yaw) * Math.sin(vis.pas * PI * 0.5) * 0.016 * vis.bal, y + Math.sin(t * 1.1) * 0.006, moi.z + Math.sin(vis.yaw) * -Math.sin(vis.pas * PI * 0.5) * 0.016 * vis.bal);
        camera.rotation.set(vis.pit + so * 0.18, vis.yaw, so * 0.95 + Math.sin(t * 0.7) * 0.002);
      }
    } else {
      camera.position.set(p[0], p[1], p[2]); camera.lookAt(c[0], c[1], c[2]); if (vis.finale === null) camera.rotation.y += Math.sin(t * 0.24) * (nom === 'galerie' ? 0.05 : 0.1) - (camera.aspect > 1 ? 0.17 + Math.max(0, vis.plan - 0.3) * 1.7 : 0); // le plan cache la droite de l'image
      else camera.rotation.y += 0.16 - vis.finale * 0.035;
      if (camera.aspect < 0.9 && vis.finale === null) camera.rotation.x -= 0.34; // le plan occupe le bas de l'écran
    }
    if (vis.secousse > 0) { const q = vis.secousse * 0.028; camera.rotation.x += (Math.random() - 0.5) * q; camera.rotation.y += (Math.random() - 0.5) * q; camera.rotation.z += (Math.random() - 0.5) * q * 1.6; vis.secousse = Math.max(0, vis.secousse - dt * 1.8); }
    // sur écran étroit, on élargit pour garder la scène lisible
    if (camera.aspect < 1.25) fov = Math.min(100, 2 * Math.atan(Math.tan((fov * PI) / 360) * Math.min(1.75, 1.25 / camera.aspect)) * 180 / PI);
    camera.fov = fov; camera.far = s.loin || 60; camera.updateProjectionMatrix();
  }

  // Les deux écrans de la cabine : téléviseur du moniteur et ordinateur du signal.
  function petitsEcrans(s, e) {
    const c = s.ecranPC.map.image.getContext('2d'), g = e ? e.signal : { k: 1, panne: false }, mort = e && !K.courant(e), etatS = mort ? 0 : !g.panne ? 1 : g.k > 0 ? 2 : 3, coul = ['#000', '#7dffb0', '#ffc04a', '#ff5a3c'][etatS];
    c.fillStyle = mort ? '#000' : '#04110a'; c.fillRect(0, 0, 512, 424);
    if (!mort) {
      c.fillStyle = coul; c.textAlign = 'left'; c.font = '600 30px monospace'; c.fillText('KERMOR  CAMERAS', 34, 60); c.fillRect(34, 76, 444, 3);
      c.font = '600 58px monospace'; c.fillText(['', 'SIGNAL OK', 'SIGNAL ' + Math.round(g.k * 100) + ' %', 'IMAGE NOIRE'][etatS], 34, 158);
      for (let i = 0; i < 12; i++) { c.globalAlpha = i < Math.round(g.k * 12) ? 1 : 0.18; c.fillRect(34 + i * 37, 192, 27, 58); } c.globalAlpha = 1;
      if (etatS > 1) { if (Math.sin(temps * 9) > -0.4) { c.fillRect(34, 290, 444, 92); c.fillStyle = '#04110a'; c.font = '600 46px monospace'; c.textAlign = 'center'; c.fillText('MARTELEZ  R', 256, 352); } if (g.r > 0) { c.fillStyle = '#04110a'; c.fillRect(30, 286, 452, 100); c.strokeStyle = coul; c.lineWidth = 5; c.strokeRect(36, 292, 440, 88); c.fillStyle = coul; c.fillRect(46, 302, 420 * g.r, 68); c.fillStyle = g.r > 0.5 ? '#04110a' : coul; c.font = '600 44px monospace'; c.textAlign = 'center'; c.fillText('RELANCE ' + Math.round(g.r * 100) + ' %', 256, 352); } }
      else { c.font = '600 26px monospace'; c.fillText('> veille en cours' + (Math.sin(temps * 5) > 0 ? '_' : ''), 34, 330); }
      c.fillStyle = 'rgba(0,0,0,.22)'; for (let y = 0; y < 424; y += 5) c.fillRect(0, y, 512, 2);
    }
    s.ecranPC.map.needsUpdate = true;
    if (e && e.moniteur) {
      const q = s.ecran.map.image.getContext('2d'); q.fillStyle = '#10302c'; q.fillRect(0, 0, 256, 192);
      for (let i = 0; i < 260; i++) { q.fillStyle = `rgba(190,235,215,${Math.random() * 0.4})`; q.fillRect(Math.random() * 256, Math.random() * 192, 2 + Math.random() * 7, 2); }
      q.fillStyle = `rgba(0,0,0,${1 - e.signal.k})`; q.fillRect(0, 0, 256, 192); q.fillStyle = '#e6efe2'; q.font = '600 22px Barlow, sans-serif'; q.textAlign = 'left'; q.fillText(K.SALLES[e.cam] || '', 14, 176, 228); s.ecran.map.needsUpdate = true;
    }
  }

  function animerCabine(t, dt) {
    const s = D.salles.cabine, salon = accueille(), e = partie && !salon ? partie.etat : null, a = Math.min(1, dt * 9);
    const lum = e ? K.eclairee(e) : true, entre = e && !e.fin && e.equipe.some((q) => q.penche && q.lieu === 'porte'), vacille = lum && ((entre && Math.sin(t * 31) * Math.sin(t * 13.7) > -0.1) || Math.sin(t * 1.7) * Math.sin(t * 11.3) > 0.93 || (e && e.eau > 60 && Math.random() < 0.06)) ? 0.35 : 1;
    vis.lampe += ((lum ? 1 : 0) - vis.lampe) * Math.min(1, dt * 16);
    const L = vis.lampe * vacille * mix(1, vis.F, vis.courant);
    rig.cle.intensity = (ecran === 'menu' ? 16 : s.cle.i) * L; s.ampoule.emissiveIntensity = 0.05 + 6 * L;
    // lampe éteinte : presque rien, puis l'œil s'habitue un peu
    rig.hemi.intensity = mix(0.006, 0.85, L); refleter(mix(0.02, 1, L)); s.clarte.value = mix(0.10, 1, L); s.feux.emissiveIntensity = mix(0.02, 1.7, L); s.neigeMarine.material.uniforms.c.value.setRGB(0.34, 0.69, 0.6).multiplyScalar(mix(0.05, 1, L));
    vis.vue = L > 0.5 ? 0 : Math.min(1, vis.vue + dt / 9);
    const bal = Math.sin(t * 1.15) * 0.05; s.balancier.rotation.set(Math.sin(t * 0.9) * 0.03, 0, bal);
    rig.cle.position.set(s.cle.p[0] + Math.sin(bal) * 0.3, s.cle.p[1], s.cle.p[2]); rig.cle.target.position.set(s.cle.p[0] + bal * 7, 0, s.cle.p[2] + Math.sin(t * 0.9) * 0.2); rig.cle.color.set(s.cle.c); rig.cle.angle = s.cle.a;
    // les accumulateurs sur leur râtelier : le second n'est là que juste après un branchement
    vis.rateau = Math.max(0, vis.rateau - dt); s.accus[1].visible = vis.rateau > 0; rig.caus.intensity = s.caustiques.i * mix(0.07, 1, L); for (const c of s.rais) c.material.uniforms.f.value = 0.07 * mix(0.1, 1, L); { const m = e ? K.maree(e) : 1; s.dessous.position.y = mix(2.35, 7.5, Math.min(1, m * 1.25)); s.hautEau.value = s.dessous.position.y; }
    // écoutille et son volant
    const v = e && e.ecoutille ? 1 : 0, av = vis.porte; vis.porte += borne(v - vis.porte, -dt * 2.4, dt * 2.4); if (av !== vis.porte) { s.rouler(vis.porte * vis.porte * (3 - 2 * vis.porte)); s.volant.rotation.y = vis.porte * 7; }
    vis.coup = Math.max(0, vis.coup - dt * 4); s.porte.position.x = -s.L + 0.14 + Math.sin(t * 90) * 0.022 * vis.coup;
    // les autres commandes bougent avec ce qu'elles commandent
    vis.levier += ((e && e.pompe ? 1 : 0) - vis.levier) * a; s.levier.rotation.x = mix(-0.45, 0.75, vis.levier); s.voyantPompe.emissiveIntensity = e && e.pompe ? 4 : 0.1; s.pompe.position.y = e && e.pompe ? Math.sin(t * 60) * 0.0022 : 0;
    vis.manette += ((!e || e.lampe ? 1 : 0) - vis.manette) * Math.min(1, dt * 14); s.manette.bras.rotation.x = mix(2.5, 0.4, vis.manette); // la manette suit l'interrupteur, pas l'ampoule
    vis.vapeur += ((e && e.vapeur ? 1 : 0) - vis.vapeur) * a; s.volantVapeur.rotation.y = vis.vapeur * 2.6;
    vis.cloche = Math.max(0, vis.cloche - dt * 0.45); s.cloche.rotation.z = Math.sin(t * 9) * 0.11 * vis.cloche;
    vis.assise += ((e && e.joueurs.some((q) => q.moniteur) ? 1 : 0) - vis.assise) * Math.min(1, dt * 6); s.tabouret.position.set(mix(0.95, CHAISE[0], vis.assise), 0, mix(-0.75, CHAISE[1], vis.assise));
    s.phos.opacity = e ? (e.attente ? 0.35 + 0.25 * Math.sin(t * 3) : mix(0.42, 0.05, L)) : 0;
    if (!vis.attaque) {
      vis.projG += ((e && e.projG ? 1 : 0) - vis.projG) * a; vis.projD += ((e && e.projD ? 1 : 0) - vis.projD) * a;
      const f = Math.sin(t * 47) > 0.9 ? 0.6 : 1, c = vis.projD > vis.projG ? 1 : -1, pj = Math.max(vis.projD, vis.projG), autre = Math.min(vis.projD, vis.projG), dc = autre > 0.05 ? -c : c;
      rig.proj.position.set(c * (s.L + 0.16), 1.8, s.ZP - 0.72); rig.proj.target.position.set(c * (s.L + 2.3), 1.05, s.ZP + 0.35); s.projos.g.userData.allumer(vis.projG * f * (1 + vis.ebloui)); s.projos.d.userData.allumer(vis.projD * f); { const eb = c < 0 && e && e.projG ? Math.max(0, ...e.equipe.map((q) => (q.lieu === 'porte' || q.lieu === 'babord' ? q.ebloui || 0 : 0))) : 0; vis.ebloui += (eb - vis.ebloui) * Math.min(1, dt * 8); } rig.proj.color.set(c < 0 ? (vis.ebloui > 0.02 ? 0xfff6dc : 0xe6f0cf) : 0xd6f0e4); rig.proj.angle = 0.8; rig.proj.intensity = pj < 0.01 ? 0 : (c < 0 ? 52 + 60 * vis.ebloui : 34) * pj * f;
      rig.pts[0].position.set(dc * (s.L + 0.5), 1.9, s.ZP); rig.pts[0].color.copy(rig.proj.color); rig.pts[0].intensity = (autre > 0.05 ? 9 * autre : 2.4 * pj) * f;
      if (e && K.ou(e, 'coquette') === 'grille' && !e.projG && !e.projD) { rig.pts[0].position.set(0.7, 2.12, -0.55); rig.pts[0].color.set(0xffb890); rig.pts[0].intensity = 0.35 + 0.75 * L; }
      if (!(e && ['seuil', 'tribord'].includes(K.ou(e, 'lison')))) rig.pts[1].intensity = 0;
      if (ecran === 'coop' || ecran === 'vestiaire') { rig.pts[0].position.set(-1.6, 2.1, -1.0); rig.pts[0].color.set(0xffd2a0); rig.pts[0].intensity = 7; }
    }
    coursives(t, dt, L);
    const g = vis.gvit; if (vis.hors < 0.5) rig.pts[2].intensity = mix(0.05, 2.6, L) + g * mix(0.7, 3.5 + (e ? e.gelee.emprise * 7 : 0), 0.12 + 0.88 * L); if (vis.hors < 0.5) { rig.pts[2].distance = 0; rig.pts[2].position.set(0, 1.6, mix(-3.4, -2.75, g)); rig.pts[2].color.set(g > 0.3 ? 0x74dccc : 0x2fb8a6); }
    if (ecran === 'menu') rig.pts[2].intensity = 5;
    s.jour.value += ((partie && partie.aube ? 1 : 0) - s.jour.value) * Math.min(1, dt * 0.7);
    // eau et bateau
    const h = e ? 0.02 + (e.eau / 100) * 1.2 : 0.02; if (!vis.attaque) vis.eau += (h - vis.eau) * Math.min(1, dt * 2);
    s.niveau.position.y = vis.eau; s.niveau.material.userData.u.uAmp.value = vis.attaque ? 0.05 : 0.006 + borne(vis.eau, 0, 1) * 0.03 + (e && e.pompe ? 0.006 : 0);
    s.bateau.position.set(0.3 + Math.sin(t * 0.11) * 0.9, Math.max(0.02, vis.eau) + Math.sin(t * 1.6) * 0.008, 1.2 + Math.cos(t * 0.09) * 0.8); s.bateau.rotation.set(Math.sin(t * 1.3) * 0.05, t * 0.07, Math.sin(t * 1.7) * 0.06);
    if (e) { s.cadrans.bat(e.batterie / 100); s.cadrans.mer(K.maree(e)); s.cadrans.eau(e.eau / 100); s.cadrans.pression(e.pression / 100); s.cadrans.air(e.niveaux.octave > 0 ? e.orgue.k : 1); }
    s.ecran.emissiveIntensity = e && e.moniteur ? 0.7 + Math.sin(t * 30) * 0.05 : 0; s.ecranPC.emissiveIntensity = e && !K.courant(e) ? 0 : mix(0.3, 0.9, L);
    if ((vis.image -= dt) < 0) { vis.image = 0.16; petitsEcrans(s, e); }
    vis.jet = e && e.vapeur ? 0.75 + 0.25 * Math.sin(t * 40) : Math.max(0, vis.jet - dt * 0.9); s.jet.visible = vis.jet > 0.01; if (s.jet.visible) { s.jet.material.uniforms.c.value.setRGB(vis.jet * 0.13, vis.jet * 0.145, vis.jet * 0.14); s.jet.scale.set(1 + (1 - vis.jet) * 1.6, 1 + (1 - vis.jet) * 0.8, 1 + (1 - vis.jet) * 1.6); }
  }

  // Les plafonniers des coursives sont sur le même circuit que la lampe. Vus de la
  // cabine, deux d'entre eux suffisent ; dehors, la lampe à ombres passe au plafond de la coursive.
  function coursives(t, dt, L) {
    const x = ecran === 'jeu' && vu.esp === 'cabine' && !assis() ? vu.x : 0, c = x < 0 ? -1 : 1, k = borne((Math.abs(x) - 3.9) / 1.3, 0, 1); vis.hors = k * k * (3 - 2 * k); D.jourCoursive.value = mix(0.1, 1, L);
    const N = [-1, 1].map((q) => { const s = D.salles[q < 0 ? 'babord' : 'tribord'], v = [0, 1, 2].map((i) => s.neon(i, t) * mix(0.012, 1, L)); s.neons.forEach((m, i) => (m.emissiveIntensity = 3.4 * v[i])); s.alarme.emissiveIntensity = (0.4 + (3 + 3 * Math.sin(t * 2.3)) * mix(0.2, 1, L)) * mix(0.03, 1, vis.courant); return v; }), w = vis.hors;
    D.salles.cabine.bassin.visible = w < 0.98;
    for (const q of [-1, 1]) { // le plafonnier voisin de l'écoutille, puis le plus lointain
      const s = D.salles[q < 0 ? 'babord' : 'tribord'], p = rig.pts[q < 0 ? 3 : 4], loin = w > 0.5 && q !== c, sx = loin ? D.salles[c < 0 ? 'babord' : 'tribord'] : s, i = loin ? 2 : 0, v = N[(loin ? c : q) < 0 ? 0 : 1][i];
      p.position.set(sx.lampes[i], 1.98, s.ZP || -0.45); p.color.set(sx.teintes); p.userData.halo = 0.5; p.distance = w > 0.5 ? 6 : 3.3; p.intensity = v * (w > 0.5 ? 3.4 : 3.0); const ec = temps - sx.eclat; if (ec >= 0 && ec < 0.22 && !loin) { p.position.set(sx.xe, 1.7, 0.35); p.color.set(0xffd9a0); p.intensity = 7 * Math.random() * mix(0.25, 1, L); }
    }
    if (w > 0.02 && !vis.attaque) {
      const s = D.salles[c < 0 ? 'babord' : 'tribord'], v = N[c < 0 ? 0 : 1][1];
      rig.hemi.intensity = mix(rig.hemi.intensity, mix(0.012, 0.24, L), w);
      if (w > 0.5) { rig.cle.position.set(...s.cle.p); rig.cle.target.position.set(...s.cle.v); rig.cle.color.set(s.cle.c); rig.cle.angle = s.cle.a; rig.cle.intensity = s.cle.i * (0.35 + 0.65 * v) * mix(0, 1, L) * (w * 2 - 1); rig.pts[2].position.set(0.1, 2.1, 0.5); rig.pts[2].color.set(0xffc88a); rig.pts[2].distance = 7; rig.pts[2].intensity = 9 * L; }
      else rig.cle.intensity *= 1 - w * 2;
    }
    for (const n of ['babord', 'tribord']) { const s = D.salles[n]; if (s.creve) { s.creve = false; if (moi.esp === 'cabine' && enJeu()) { const o = oreille([s.xe, 0.35]); Son.jouer('gresille', o.k * 0.7, o.pan); } } }
  }

  // Tout ce qui habille une salle avant de la dessiner : lumières, eau, pensionnaires.
  function dresser(nom, pied, dt) {
    const e = etat(); for (const q of rig.pts) q.userData.secours = false; inonder(nom); for (const q of GROUPES[nom] || [nom]) { D.salles[q].mort = vis.courant < 0.5; D.salles[q].maj(temps); } // sans courant, plus d'étincelles
    { const L = nom === 'cabine' ? vis.lampe * vis.F : mix(NATUREL[nom] || 0, 1, vis.F); D.jourGerbe.value = mix(eclaire() ? 0.2 : 0.035, 1, L); }
    if (nom === 'jetee') { D.salles.jetee.regler(temps, vis.finale !== null ? 1 : 1 - K.maree(e), vis.finale === null ? 0 : borne(vis.finale / 7.5, 0, 1)); D.salles.jetee.mer.material.uniforms.oeil.value.copy(camera.position); const j = vis.finale === null ? 0 : borne(vis.finale / 7.5, 0, 1); rig.cle.color.setRGB(mix(0.5, 1, j), mix(0.72, 0.72, j), mix(0.85, 0.46, j)); rig.cle.intensity = mix(0.9, 2.6, j); rig.hemi.intensity = mix(0.35, 1.5, j); if (j) rig.cle.position.set(12, 12 + j * 14, -90); }
    if (nom === 'jetee') { D.salles.jetee.facade.visible = pied; if (pied) { rig.hemi.intensity *= 1.5; rig.pts[0].position.set(0.95, 3.0, 7.2); rig.pts[0].color.set(0xffc27a); rig.pts[0].intensity = 9 * vis.F; rig.pts[0].distance = 12; rig.pts[0].userData.halo = 1; } }
    if (nom === 'cabine') animerCabine(temps, dt); else if (D.salles[nom].alarme) { D.salles.cabine.bassin.visible = false; const k = 0.5 + 0.5 * Math.sin(temps * 3), s = D.salles[nom], v = [0, 1, 2].map((i) => s.neon(i, temps)); vis.hors = 0; D.jourCoursive.value = 1; s.alarme.emissiveIntensity = 0.5 + 6 * k; rig.pts[0].intensity = 1 + 5 * k; s.neons.forEach((m, i) => (m.emissiveIntensity = 3.4 * v[i])); rig.cle.intensity = s.cle.i * (0.4 + 0.6 * v[1]); rig.pts[1].intensity = 2.2 * v[0]; const ec = temps - s.eclat; if (ec < 0.22) { rig.pts[3].position.set(s.xe, 1.7, 0.35); rig.pts[3].color.set(0xffd9a0); rig.pts[3].intensity = 7 * Math.random(); } else rig.pts[3].intensity = 0; }
    if (nom === 'atelier') { const ec = temps - (D.salles.atelier.eclat || -9); rig.pts[3].position.set(3.3, 2.7, 2.2); rig.pts[3].color.set(0xffd9a0); rig.pts[3].intensity = ec < 0.22 ? 7 * Math.random() : 0; }
    if (nom === 'bassin') D.salles.bassin.hublot.emissiveIntensity = K.eclairee(e) ? 1.3 : 0.05;
    if (nom === 'hall') groupe(e, temps);
    if (nom !== 'cabine' && !GROUPES[nom]) { refleter((pied ? 0.4 : 1) * mix(NATUREL[nom] || 0.05, 1, vis.F)); eclats(nom); if (pied) vis.vue = vis.F > 0.5 ? 0 : Math.min(1, vis.vue + dt / 9); }
    faisceaux(nom, pied, temps); placer(nom, temps, dt);
  }

  // Le générateur : il tremble et fume, ses voyants disent s'il tourne.
  function groupe(e, t) {
    const s = D.salles.hall, c = !!(e && e.gene.cale), q = e ? e.oeuvres.gene : 0, f = 1 - vis.F, m = c ? q * 0.6 * (Math.sin(t * 19) > 0.2 ? 1 : 0) : 1 + 1.6 * f; s.moteur(t, m); { const but = q * 24; if (but < vis.mani - 8) vis.mani %= 2 * PI; vis.mani += (but - vis.mani) * 0.3; s.manivelle.rotation.z = -vis.mani; }
    s.voyantV.emissiveIntensity = c ? 0.05 : 3 * vis.F; s.voyantR.emissiveIntensity = c ? 2.4 + 2.4 * Math.sin(t * 5) : f > 0.05 ? 3 : 0.08; s.fumee.material.uniforms.k.value += ((c ? q * 1.2 : 0.42 + f) - s.fumee.material.uniforms.k.value) * 0.05;
    const l = rig.pts[3]; l.position.set(4.35, 1.72, 4.25); l.color.set(c ? 0xff4a26 : 0xffc890); l.intensity = c ? 1.5 + 1.1 * Math.sin(t * 5) : 2.6; l.distance = c ? 5 : 4.5; l.userData.secours = c;
  }

  // Toutes les salles communiquent : l'eau y monte et y baisse comme dans la cabine.
  // crue : hauteur commune ; chaque salle garde au moins ses flaques.
  const FLAQUE = { atelier: 0.055, hall: 0.07, galerie: 0.045, tunnel: 0.035, grotte: 0.06, puits: 0.03 };
  const eauDans = (lieu) => { const z = CA.zone(lieu); if (z === 'cabine') return vis.eau; if (z === 'jetee') return -9; if (z === 'babord' || z === 'tribord') return Math.max(0.09 + 0.09 * (partie ? K.maree(partie.etat) : 0.5), vis.crue); return Math.max(FLAQUE[z] || 0, vis.crue); };
  const profondeur = (lieu, x, z) => Math.max(0, eauDans(lieu) - CA.sol(lieu, x, z));
  function inonder(nom) {
    const h = nom === 'jetee' || nom === 'bassin' ? -9 : eauDans(nom); Nuances.niveau.value = h;
    for (const q of GROUPES[nom] || [nom]) {
      const s = D.salles[q]; if (!s.nappes) continue; const y = eauDans(q), k = borne(y / 1.1, 0, 1);
      for (const m of s.nappes) { m.position.y = y; const f = m.material; if (f.userData.a === undefined) f.userData.a = f.opacity; f.opacity = mix(f.userData.a, 0.86, k); f.userData.u.uAmp.value = 0.008 + 0.026 * k + (nom === 'grotte' ? 0.005 : 0); }
      s.nappeSol = y;
    }
    if (h > -9) for (const p of D.portes) if (p.espace === CA.espace(nom)) { const y = eauDans(p.de) - p.y0; p.mare.visible = p.k > 0.004 && y > 0.02 && nom !== 'grotte'; if (p.mare.visible) { p.mare.position.y = y; p.mare.material.userData.u.uAmp.value = 0.008 + 0.02 * borne(y, 0, 1); p.mare.material.opacity = mix(0.45, 0.86, borne(y / 1.1, 0, 1)); } }
    if (nom === 'puits') D.salles.puits.mer.value = 5.35 - 1.55 * (1 - K.maree(etat()));
  }

  // --- voir à travers une porte ouverte --------------------------------------------
  // La salle suivante est dessinée d'abord, avec ses propres lumières et depuis le même
  // regard reporté de l'autre côté du passage ; la salle où l'on est vient par-dessus,
  // percée à l'endroit de la porte. On franchit donc le seuil sans rien voir changer.
  const COUPE = new THREE.Plane(), K4 = new THREE.Vector4(), Q4 = new THREE.Vector4(); let ouverte = null;
  function percee() {
    if (ouverte) { ouverte.ouvrir(0); ouverte = null; } let m = null, md = 13;
    for (const p of D.portes) { if (p.espace !== moi.esp || p.k < 0.004) continue; const x = camera.position.x, z = camera.position.z, e = CA.dansPorte(p.p, x, z), d = Math.hypot(x - p.p.x, z - p.p.z); if (e.prof < CA.SEUIL && d < md && cadrePorte(p)) { md = d; m = p; } }
    return m;
  }
  // Rectangle de l'image où tombe l'ouverture ; rien si elle est hors champ.
  const cadreP = new THREE.Vector4();
  function cadrePorte(p) {
    camera.updateMatrixWorld(); const W = rt.a.width, H = rt.a.height, n = p.p.n; let x0 = 1, x1 = -1, y0 = 1, y1 = -1, derriere = 0;
    for (const l of [-CA.SEUIL, 0.15]) for (const c of [-0.62, 0.62]) for (const y of [0, 2.2]) { K4.set(p.p.x + n[1] * c + n[0] * l, p.y0 + y, p.p.z - n[0] * c + n[1] * l, 1).applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix); if (K4.w < 0.06) { derriere++; continue; } const x = K4.x / K4.w, v = K4.y / K4.w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
    if (derriere === 8) return false; if (derriere) { x0 = y0 = -1; x1 = y1 = 1; } x0 = Math.max(x0, -1); y0 = Math.max(y0, -1); x1 = Math.min(x1, 1); y1 = Math.min(y1, 1); if (x1 - x0 < 0.002 || y1 - y0 < 0.002) return false;
    const a = Math.floor((x0 * 0.5 + 0.5) * W), b = Math.floor((y0 * 0.5 + 0.5) * H); cadreP.set(a, b, Math.min(W, Math.ceil((x1 * 0.5 + 0.5) * W) + 1) - a, Math.min(H, Math.ceil((y1 * 0.5 + 0.5) * H) + 1) - b); return true;
  }
  function voirAutreSalle(po, dt) {
    const p = po.p, nom = CA.espace(p.vers), a = CA.traverser(p, camera.position.x, camera.position.z), j = D.portes.find((o) => o.p === a.porte), x = camera.position.x, y = camera.position.y, z = camera.position.z, ry = camera.rotation.y, loin = camera.far; cadrePorte(po);
    j.regler(po.k); j.ouvrir(2); torcheMain.visible = sacMain.visible = false;
    camera.position.set(a.x, y - po.y0 + j.y0, a.z); camera.rotation.y = ry + a.tour; camera.far = D.salles[nom].loin || 60; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); vu.esp = nom; vu.x = a.x;
    choisirVue(nom, true); dresser(nom, true, dt);
    // on coupe au ras du seuil : ni l'envers du mur ni ce qui est dehors ne doit gêner
    const n = a.porte.n, s = CA.SEUIL; COUPE.normal.set(n[0], 0, n[1]); COUPE.constant = -(n[0] * (a.porte.x - n[0] * s) + n[1] * (a.porte.z - n[1] * s)); COUPE.applyMatrix4(camera.matrixWorldInverse);
    if (COUPE.constant < -0.09) { const M = camera.projectionMatrix.elements; K4.set(COUPE.normal.x, COUPE.normal.y, COUPE.normal.z, COUPE.constant); Q4.set((Math.sign(K4.x) + M[8]) / M[0], (Math.sign(K4.y) + M[9]) / M[5], -1, (1 + M[10]) / M[14]); K4.multiplyScalar(2 / K4.dot(Q4)); M[2] = K4.x; M[6] = K4.y; M[10] = K4.z + 1; M[14] = K4.w; }
    const rallumer = eteindre(nom); preparerVue(nom, temps); rt.a.scissor.copy(cadreP); rt.a.scissorTest = true; R.setRenderTarget(rt.a); R.render(scene, camera); rt.a.scissorTest = false; rallumer();
    j.ouvrir(0); vu.esp = moi.esp; vu.x = moi.x; camera.position.set(x, y, z); camera.rotation.y = ry; camera.far = loin; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
    choisirVue(moi.esp, true); po.ouvrir(1); ouverte = po;
  }

  // --- boucle ------------------------------------------------------------------
  let lent = 0, compte = 0, somme = 0, cadence = 0;
  function boucle(ms) {
    requestAnimationFrame(boucle);
    const brut = (ms - dernier) / 1000; dernier = ms;
    if (document.hidden) return;
    if (retailler) { retailler = false; taille(); } // avant de dessiner : changer de taille efface l'image
    R.info.autoReset = false; R.info.reset(); // les compteurs couvrent l'image entière
    const dt = borne(brut, 0.001, vis.pasMax); temps += dt;
    if (ecran === 'jeu') deplacer(dt);
    // à plusieurs, la veille suit la vraie horloge : une image lente ne la ralentit pas
    if (enJeu()) { let r = S.role ? borne(brut, 0.001, 0.5) : dt; while (r > 0 && enJeu()) { jouer(Math.min(r, 0.05)); r -= 0.05; } }
    if (ecran === 'jeu') { viserObjet(dt); majMarteau(dt); }
    if (accueille() && (vis.amb -= dt) < 0) { vis.amb = 3 + Math.random() * 6; ambiance(0, 1, 0.5); }
    const e = etat(), cam = ecran === 'jeu' && e && assis() && !vis.attaque && vis.finale === null;
    const sonar = cam && e.cam === 'conduits', nom = vis.finale !== null ? 'jetee' : cam && !sonar ? e.cam : e && ecran === 'jeu' ? moi.esp : 'cabine', pied = ecran === 'jeu' && !!e && !cam && vis.finale === null;
    const visible = ecran === 'jeu' || accueille();
    if (!visible) { mats.fin.uniforms.nuit.value = 0; }
    else {
      { const g = e && ecran === 'jeu' ? e.gene : null, c = g && g.cale ? 0 : 1; vis.courant += (c - vis.courant) * Math.min(1, dt * (c ? 9 : 14)); vis.reprise = Math.max(0, vis.reprise - dt); const mou = g && !g.cale && !e.attente && e.niveaux.gene > 0 && g.k * g.tenue < K.GENE.alerte; vis.F = vis.courant * (vis.reprise > 0 && Math.sin(temps * 43) * Math.sin(temps * 17) > -0.15 ? 0.3 : mou && Math.sin(temps * 21) * Math.sin(temps * 6.3) > 0.25 ? 0.38 : 1); }
      choisirVue(nom, pied); cadrer(nom, temps, dt, pied); D.eauU.t.value = temps; vu.esp = moi.esp; vu.x = moi.x;
      if (vis.finale !== null) vis.finale += dt;
      { const h = 0.02 + (e ? e.eau : 0) * 0.012, d = h - vis.crue; vis.crue += Math.abs(d) > 0.3 ? d : d * Math.min(1, dt * 1.6); if (moi.esp !== 'cabine' && !vis.attaque) vis.eau = vis.crue; }
      animerPortes(nom, dt); const po = pied && !vis.attaque ? percee() : null; if (po) voirAutreSalle(po, dt);
      dresser(nom, pied, dt); mains(pied, temps, dt); objectifs(cam && !sonar ? e.cam : null, temps, dt);
      const u = mats.fin.uniforms, sig = cam ? (e.gene.cale ? 0 : e.signal.k) : 1;
      vis.neige = Math.max(cam ? 0.03 + (e.eau > 60 ? 0.16 : 0) + (1 - sig) * 0.22 : 0, vis.neige - dt * 2.6);
      vis.noir += (1 - vis.noir) * Math.min(1, dt * 1.6);
      // buée et gouttes : caméras exposées, cabine noyée, vapeur lâchée
      vis.buee = e && e.vapeur ? Math.min(1, vis.buee + dt * 0.5) : Math.max(0, vis.buee - dt * 0.09);
      const go = vis.finale !== null ? 0 : pied && nom !== 'cabine' ? { jetee: 0.5, tunnel: 0.12, puits: 0.1 }[nom] || 0 : cam ? ({ jetee: 0.75, babord: 0.4, tribord: 0.4, tunnel: 0.3, hall: 0.22, grotte: 0.35 }[nom] || 0) + (e.eau > 60 ? 0.35 : 0) : vis.buee * 0.55 + (vis.attaque && vis.attaque.par === 'mer' ? 0.8 : 0);
      vis.gout += (go - vis.gout) * Math.min(1, dt * 3); u.gout.value = sonar ? 0 : vis.gout;
      if (nom === 'cabine' && vis.jet > 0.01) { const q = V(0.95, 2.1, -1.15).project(camera); u.chal.value.set(q.x * 0.5 + 0.5, q.y * 0.5 + 0.5, q.z < 1 ? vis.jet : 0); } else u.chal.value.z = 0;
      { const nuitN = nom === 'cabine' ? 1 - borne(vis.lampe, 0, 1) : pied && nom !== 'jetee' ? (1 - vis.F) * (1 - (NATUREL[nom] || 0)) * 0.9 : 0, ob = ecran === 'jeu' && !vis.attaque ? nuitN * (eclaire() ? 0.35 : 1) : 0; u.obs.value = pied && dehorsMoi() ? u.obs.value + (ob - u.obs.value) * Math.min(1, dt * 5) : ob; } u.vue.value = vis.vue;
      const j = fiche(); u.cam.value = cam ? 1 : 0; u.neige.value = sonar ? 0 : Math.min(1, vis.neige); u.hyp.value = j && ecran === 'jeu' && !vis.attaque ? j.emprise : 0;
      // le signal qui meurt : l'image s'éteint, la neige reste un peu
      u.nuit.value = vis.noir * (sonar ? 0.06 : 1) * Math.pow(sig, 1.5) * mix(1, 0.55, vis.sol); u.sous.value = vis.sous || 0; u.eclair.value = vis.eclair;
      rendre(temps, po);
      if (vis.attaque && !vis.attaque.vu && vis.attaque.t > (vis.attaque.par === 'mer' ? 1.7 : 0.8)) photo();
      if (sonar) dessinerSonar(temps);
      $('sonar').style.opacity = sig;
    }
    // résolution adaptative
    if (visible && brut < 0.5) { somme += brut; if (++compte >= 50) { cadence = 50 / somme; if (memo.qualite === 'auto') { if (cadence < 38 && echelle > 0.45 && ++lent >= 2) { echelle *= 0.82; lent = 0; retailler = true; } else if (cadence >= 38) lent = 0; } compte = 0; somme = 0; } }
  }

  // --- partie ------------------------------------------------------------------
  // direct : sans carton de titre (on recommence la même marée)
  let numero = 0;
  function commencer(nuit, niveaux, direct) {
    if (S.role === 'invite') return;
    const joueurs = S.role ? S.membres.map((m) => ({ id: m.id, nom: m.qui })) : [{ id: 0, nom: memo.qui }];
    installer({ nuit, niveaux, num: ++numero, etat: K.create({ nuit, niveaux, graine: (Math.random() * 1e9) | 0, dernier: memo.dernier, attente: true, joueurs }) }, direct);
    diffuser(annonce(direct));
  }
  const annonce = (direct) => ({ t: 'partie', nuit: partie.nuit, niveaux: partie.niveaux || null, num: partie.num, direct: !!direct, e: K.photo(partie.etat) });
  function installer(p, direct) {
    partie = Object.assign({ radio: p.niveaux || !memo.radio ? [] : (X.radio[p.nuit - 1] || []).slice(), aube: false, ambiance: 4, bip: 0 }, p); act.remettre(); fermerPage();
    const rang = Math.max(0, partie.etat.joueurs.findIndex((j) => j.id === moi.id));
    Object.assign(moi, { x: [0.1, -1.1, 1.3, -0.4][rang], z: [1.2, 1.5, 1.6, 2.1][rang], tenu: null, vise: null, esp: 'cabine', lieu: 'cabine', torche: true }); $('fente').hidden = true;
    Object.assign(vis, { hors: 0, souffle: 1, epuise: false, haut: 0, rateau: 0, volet: 0, court: false, yaw: 0, pit: 0, porte: 0, lampe: 1, neige: 0, noir: 0, attaque: null, sous: 0, eau: 0.05, gvit: 0, eclair: 0, jet: 0, grille: 0, coup: 0, finale: null, vue: 0, gout: 0, buee: 0, penche: {}, tube: 0, eauVive: 1, viveLa: 0, sol: 0, bal: 0, pas: 0, courant: 1, F: 1, reprise: 0, octo: 0, octA: 0, orgT: 0, orgI: 0, tuyau: -1, frappe: -9, soufT: -9, orgVu: 1, heurt: 0, mani: 0, manette: 1, course: 0 }); $('accueil').classList.remove('court'); for (const q in D.salles.galerie.vitrines) D.salles.galerie.vitrines[q].position.y = 1.42; vis.gp.copy(D.salles.bassin.places[0]);
    D.salles.cabine.rouler(0); D.fissures(0); D.salles.cabine.jour.value = 0; cacherRadio(); retenir(); baptiser(); for (const q in gard) gard[q].neuf();
    partie.id = Math.random(); Son.pause(false); Son.silence();
    if (direct) { lancer(); return; }
    const m = p.niveaux ? ['Marée libre', 'À vos risques.'] : X.marees[p.nuit - 1], id = partie.id;
    $('i-num').textContent = p.niveaux ? 'Kermor' : 'Marée ' + p.nuit; $('i-titre').textContent = m[0]; $('i-texte').textContent = m[1];
    montrer('intro'); Son.jouer('corne', 0.7);
    setTimeout(() => { if (partie && partie.id === id && ecran === 'intro') lancer(); }, 3400);
  }
  function lancer() { $('h-nuit').textContent = partie.niveaux ? 'Marée libre' : 'Marée ' + partie.nuit; if (matchMedia('(pointer: coarse)').matches) enDoigt(true); montrer('jeu'); accueil(); majMoniteur(); alerte(''); document.activeElement && document.activeElement.blur(); }

  // Une tranche de veille. L'hôte (ou le joueur seul) applique les règles ; un invité
  // prolonge simplement ce que l'hôte lui a dit.
  let courseSalle = null, courseP = null;
  function jouer(dt) {
    const e = partie.etat, j = K.joueur(e, moi.id);
    if (j) { const dx = -moi.x, dz = -2.2 - moi.z, face = !vis.attaque && Math.abs(tourner(Math.atan2(-dx, -dz) - vis.yaw)) < 0.49; Object.assign(j, { x: moi.x, z: moi.z, yaw: vis.yaw, pit: vis.pit, face: face && moi.lieu === 'cabine', torche: moi.torche }); if (j.lieu !== moi.lieu) K.placer(e, moi.id, moi.lieu); }
    if (S.role === 'invite') { if (!e.attente && e.niveaux.octave > 0) { const o = e.orgue, n = K.niveau(e, 'octave'); if (n > 0 && o.k > 0) o.k = borne(o.k + (o.souffle ? dt / (e.gene.cale ? K.ORGUE.main : K.ORGUE.plein) : -dt / K.ORGUE.vide(n)), 0.004, 0.999); if (e.octave.reste > 0) e.octave.reste = Math.max(0.01, e.octave.reste - dt); } for (const q of e.etoiles.l) { q.t += dt; q.reste -= dt; } if (!e.attente) { e.t = Math.min(e.duree - 0.01, e.t + dt); if (e.vive.course > 0) e.vive.course = Math.max(0.01, e.vive.course - dt); if (e.signal.panne && !e.gene.cale) e.signal.k = Math.max(0, e.signal.k - dt / K.SIGNAL.chute); } }
    else emettre(K.step(e, dt), e);
    if (!partie) return;
    synchroniser(dt); ecouter(e);
    if (e.fin) return;
    if (S.role === 'invite') act.suivre(dt); else mettreEnScene(e, dt); if (!partie || e.fin) return;
    if (e.gelee.i < 3) { const q = D.salles.bassin.places[e.gelee.i], d = vis.gp.distanceTo(q); vis.gallure = borne(d, 0, 1); vis.gp.lerp(q, Math.min(1, dt * 0.55)); }
    // La Vive : l'eau de son tube, puis sa course, pas après pas
    const co = e.vive.course > 0; vis.viveLa = co ? 3 : Math.max(0, vis.viveLa - dt); vis.tube += borne((vis.viveLa > 0.6 ? 1 : 0) - vis.tube, -dt * 1.2, dt * 5); vis.eauVive += borne((co ? 0 : 1 - e.vive.i / K.VIVE.crans) - vis.eauVive, -dt * (co ? 3 : 0.22), dt * 0.5);
    if (co) { const k = K.avance(e), q = Acteurs.course(k, K.VIVE.trajet); if (q) { if (q.salle === courseSalle && bet.vive.avance(Math.hypot(q.x - courseP[0], q.z - courseP[1]))) { const o = CA.espace(q.salle) === moi.esp ? oreille([q.x, q.z], moi.esp) : oreille('bab'), la = assis() && e.cam === q.salle, pr = CA.espace(q.salle) === moi.esp && dehorsMoi(); Son.jouer('course', la ? 0.8 : pr ? 0.3 + 0.7 * o.k : dehorsMoi() ? 0.25 : 0.07 + 0.85 * Math.pow(k, 1.7), la ? 0 : o.pan); } courseSalle = q.salle; courseP = [q.x, q.z]; } } else courseSalle = null;
    // radio
    if (partie.radio.length && !e.attente && e.t >= partie.radio[0][0]) { const l = partie.radio.shift(); direRadio(l[1]); }
    if (radioFin && temps > radioFin) cacherRadio();
    // ambiance
    partie.ambiance -= dt; if (partie.ambiance <= 0) { const p = e.t / e.duree; partie.ambiance = (1.3 + Math.random() * 4.2) * (1 - 0.35 * p); ambiance(p, partie.nuit, 1); }
    chanter(e);
    const cab = !assis(), seuil = K.ou(e, 'lison') === 'seuil', tri = K.ou(e, 'lison') === 'tribord';
    const cam = cab ? (moi.esp === 'cabine' ? null : moi.esp) : e.cam, dehors = cam === 'jetee', noye = cam === 'bassin' || cam === 'tunnel' || cam === 'conduits', o = {};
    for (const l of ['seuil', 'tri', 'grille', 'pompe', 'vapeur', 'hublot', 'lampe', 'signal']) o[l] = oreille(l);
    Son.niveau('mer', dehors ? 0.05 : noye ? 0.16 : 0.32 + 0.24 * K.maree(e), 0.3); Son.niveau('large', dehors ? 0.75 : 0, 0.25); Son.niveau('sousmarin', noye ? 0.6 : 0, 0.2);
    Son.niveau('clapot', cab ? 0.1 + borne(e.eau, 0, 100) * 0.0055 : 0.05, 0.3); Son.niveau('vent', e.panne ? 0.42 : cam === 'conduits' ? 0.4 : 0.13, 0.8);
    Son.niveau('lampe', K.eclairee(e) && cab && moi.esp === 'cabine' ? 0.16 : 0); Son.niveau('neige', cab ? (e.moniteur && moi.esp === 'cabine' ? 0.05 * oreille('moniteur').k : 0) : (e.gene.cale ? 0.02 : 0.1) + vis.neige * 0.6); Son.niveau('fuite', e.vapeur ? (moi.esp === 'cabine' ? 0.35 : 0) + 0.35 * o.vapeur.k : 0, 0.05, o.vapeur.pan);
    Son.niveau('pompe', e.pompe ? (moi.esp === 'cabine' ? 0.2 : 0.02) + 0.4 * o.pompe.k : 0, 0.15, o.pompe.pan); Son.niveau('projo', (e.projG || e.projD) && moi.esp === 'cabine' ? 0.5 + 0.4 * vis.ebloui : 0, 0.15, oreille(e.projG ? 'porte' : 'seuil').pan); Son.niveau('gratte', K.ou(e, 'coquette') === 'grille' ? (e.vapeur ? 0.8 : 0.5) * (moi.esp === 'cabine' ? 1 : 0.1) : 0, 0.15, o.grille.pan);
    { const l = act.acteurs.lison, pres = dehorsMoi() && e.niveaux.lison > 0 && CA.espace(l.salle) === moi.esp ? oreille([l.x, l.z], moi.esp) : null; Son.niveau('chant', pres ? 0.12 + 0.4 * pres.k : seuil ? 0.3 * (moi.esp === 'cabine' ? 1 : 0.2) + 0.25 * o.seuil.k : tri ? 0.09 : 0, 0.4, pres ? pres.pan : seuil ? o.seuil.pan : o.tri.pan); } Son.niveau('gelee', e.gelee.i >= 3 ? 0.35 + (j ? j.emprise : 0) * 0.8 : 0, 0.5, o.hublot.pan);
    { const ici = moi.esp === 'hall' && cab, q = ici ? oreille([4.7, 4.5], 'hall') : null, c = !cab && e.cam === 'hall'; Son.niveau('groupe', e.gene.cale ? 0 : (ici ? 0.08 + 0.55 * q.k : c ? 0.2 : { atelier: 0.05, galerie: 0.05, tunnel: 0.05, puits: 0.06 }[moi.esp] || 0) * (vis.F < 0.6 ? 0.35 : 1), 0.06, ici ? q.pan : 0); }
    { const l = K.ou(e, 'octave'), b = l === 'bonde' && moi.esp === 'cabine'; Son.niveau('ventouses', b ? 0.3 + 0.4 * oreille('bonde').k : l === 'vitre' && moi.esp === 'cabine' ? 0.35 : 0, 0.3, oreille(b ? 'bonde' : 'hublot').pan); }
    const entrant = moi.lieu === 'cabine' && e.equipe.some((q) => q.penche && q.lieu === 'porte');
    // dehors, le cœur bat plus fort quand on est traqué, et dès que quelque chose approche
    let peur = 0; if (dehorsMoi() && j && j.debout) { if ([...e.equipe, e.lison, e.coquette].some((q) => q.traque === moi.id)) peur = 1; else for (const n in act.acteurs) { const a = act.acteurs[n]; if (!a.dort && a.mode !== 'absent' && CA.espace(a.salle) === moi.esp && (n !== 'coquette' || e.niveaux.coquette > 0) && (n !== 'lison' || e.niveaux.lison > 0)) peur = Math.max(peur, borne(1 - Math.hypot(a.x - moi.x, a.z - moi.z) / 7, 0, 0.8)); } }
    Son.niveau('coeur', Math.max(peur, j ? j.emprise : 0, entrant ? 1 : 0, co ? K.avance(e) : 0, seuil ? e.lison.colere / 6 : 0, moi.lieu === 'cabine' ? K.approche(e) * 0.95 : 0, e.eau > 75 ? 0.6 : 0, e.panne ? (e.repit > 0 ? 0.55 : 0.9) : 0, j && !j.debout ? 0.7 : 0) * 0.8, 0.3); Son.niveau('menu', 0);
    // l'ordinateur appelle tant que le signal n'est pas rétabli
    if (e.signal.panne && K.courant(e) && (partie.bip -= dt) <= 0) { partie.bip = e.signal.k > 0 ? 3.4 : 2; Son.jouer('bip', e.signal.k > 0 ? 2 : 3, o.signal.pan); }
    vis.sol += ((j && !j.debout ? 1 : 0) - vis.sol) * Math.min(1, dt * (j && !j.debout ? 8 : 3));
    majHud(e, j);
  }

  const emettre = (l, e) => { if (!l.length) return; if (e.fin) for (const ev of l) if (ev.type === 'basseMer' || (ev.type === 'attaque' && !ev.survie)) ev.bilan = bilan(e); diffuser({ t: 'ev', num: partie.num, l }); for (const ev of l) evenement(ev, e); };
  // Chez l'hôte (ou seul) : où va chacun, et qui voit qui.
  const allures = new Map();
  function mettreEnScene(e, dt) {
    const c = K.ou(e, 'coquette'), lieux = { lison: e.lison.lieu, coquette: c.startsWith('conduit') ? 'conduit' : c }, eveil = {}, ev = [], proies = [];
    for (const q of e.equipe) { lieux[q.nom] = q.lieu; eveil[q.nom] = q.eveil; }
    for (const j of e.joueurs) { const a = allures.get(j.id) || { x: j.x, z: j.z, v: 0 }, d = Math.hypot(j.x - a.x, j.z - a.z); a.v += ((d > 1 ? 0 : d / dt) - a.v) * Math.min(1, dt * 5); a.x = j.x; a.z = j.z; allures.set(j.id, a); if (!e.attente && j.debout) proies.push({ id: j.id, lieu: j.lieu, x: j.x, z: j.z, torche: !!j.torche, cache: !!j.cache, vite: a.v }); }
    const ordres = { traquer: (n, id) => K.traquer(e, n, id, ev), mener: (n, l) => K.mener(e, n, l, ev), attraper: (n, id) => K.attraper(e, n, id, ev), debusquer: (n, id) => { K.cacher(e, id, false); return K.attraper(e, n, id, ev); } };
    act.maj(lieux, dt, e.attente ? {} : e.niveaux, eveil, proies, ordres);
    // La Vive n'évite personne : qui est sur son chemin est emporté
    if (e.vive.course > 0) { const q = Acteurs.course(K.avance(e), K.VIVE.trajet); if (q) for (const p of proies) if (p.lieu !== 'cabine' && CA.espace(p.lieu) === CA.espace(q.salle) && Math.hypot(p.x - q.x, p.z - q.z) < 0.85) { K.cacher(e, p.id, false); K.attraper(e, 'vive', p.id, ev); break; } }
    emettre(ev, e);
  }

  // Les bruits des commandes viennent de leur état : on entend aussi celles des autres.
  let entendu = {};
  const retenir = () => { const e = etat(); entendu = { ecoutille: e.ecoutille, lampe: e.lampe, souffle: e.orgue.souffle, tours: e.oeuvres.gene, relance: e.signal.r || 0, pompe: e.pompe, vapeur: e.vapeur, projG: e.projG, projD: e.projD, assis: assis(), cam: e.cam }; };
  function ecouter(e) {
    const a = entendu; retenir(); const b = entendu; if (e.panne) { if (a.assis && !b.assis) majMoniteur(); return; }
    if (a.ecoutille !== b.ecoutille) { bruit('volant', 'volant', 1.2); const o = oreille('porte'); Son.jouer('porte', moi.esp === 'cabine' ? 0.6 + 0.4 * o.k : 0.3, o.pan); }
    if (a.lampe !== b.lampe) bruit('levier', 'lampe', 1); if (a.pompe !== b.pompe) bruit('levier', 'pompe', 1); if (b.vapeur && !a.vapeur) bruit('vapeur', 'vapeur', 1);
    if (b.tours > a.tours + 0.01) { const o = oreille([4.7, 4.5], 'hall'); Son.jouer('toux', [moi.esp === 'hall' ? 0.45 + 0.55 * o.k : 0.12, b.tours], o.pan); }
    if (b.relance > a.relance + 0.01) { const o = oreille('signal'); Son.jouer('tape', [moi.esp === 'cabine' ? 0.5 + 0.5 * o.k : 0.08, b.relance], o.pan); }
    if (b.souffle && !a.souffle) Son.jouer('soufflerie', assis() && moi.tenu === 'souffle' ? 1 : 0.4, 0);
    if ((b.projG && !a.projG) || (b.projD && !a.projD)) Son.jouer('clic');
    if (a.assis !== b.assis) { Son.jouer('ecran'); vis.neige = 0.8; majMoniteur(); if (!b.assis && ecran === 'jeu' && moi.lieu === 'cabine') { moi.x = CHAISE[0]; moi.z = CHAISE[1] + 0.12; capturer(); } }
    else if (b.assis && a.cam !== b.cam) { vis.neige = 0.75; Son.jouer('canal'); majMoniteur(); }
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
    if (!partie || !enJeu()) return;
    const e = partie.etat, pres = salle === 'porte' || salle === 'seuil';
    const memes = CA.espace(salle) === moi.esp && !assis(), op = memes ? oreille([a.x, a.z], moi.esp) : null;
    let k = memes ? 0.2 + 0.85 * op.k : dehorsMoi() ? oreille([0, 0], CA.espace(salle)).k * 0.8 : pres ? borne(1.15 - (Math.abs(a.x) - 4.4) / 5, 0.3, 1) : LOINTAIN[salle] || 0.05, pan = memes ? op.pan : oreille(['tribord', 'tunnel', 'grotte', 'seuil'].includes(salle) ? 'tri' : 'bab').pan;
    if (assis() && e.cam === salle) { k = 0.42; pan = borne(a.x * 0.12, -0.6, 0.6); }
    if (EQUIPE.includes(nom)) { Son.jouer('pas', k * 0.9, pan); if (a.y < 0.1 && k > 0.1) Son.jouer('plouf', k, pan); } else if (k > 0.06) Son.jouer('patte', k * 0.8, pan);
  }

  const nomDe = (id) => { const m = S.membres.find((q) => q.id === id), j = etat() && K.joueur(etat(), id); return (m && m.surnom) || (GA.EQUIPAGE[(m && m.qui) || (j && j.nom)] || { nom: 'Quelqu’un' }).nom; };
  function evenement(ev, e) {
    const vu = (...l) => { if (assis() && l.includes(e.cam)) vis.neige = Math.max(vis.neige, 0.42); }, bab = oreille('porte'), tremble = (k) => { if (!memo.doux) vis.secousse = Math.max(vis.secousse, k); };
    switch (ev.type) {
      case 'cloche': e.attente = false; vis.cloche = 1; { const o = oreille('cloche'); Son.jouer('cloche1', 1, o.pan); } setTimeout(() => partie && Son.jouer('corne', 0.4), 900); accueil(); alerte(K.ACCU.nombre + ' accumulateurs cachés dans les salles'); break;
      case 'plongeurBouge': case 'lisonBouge': vu(ev.de, ev.lieu); break;
      case 'repere': if (ev.id === moi.id) { Son.jouer('repere', 1, 0); alerte(({ lison: 'Lison', coquette: 'Coquette' }[ev.nom] || ev.nom[0].toUpperCase() + ev.nom.slice(1)) + ' vous a vu : courez, ou cachez-vous'); tremble(0.15); } break;
      case 'saccage': { const o = oreille(ev.par === 'octave' ? 'bonde' : ev.par === 'coquette' ? 'grille' : ev.par === 'lison' ? 'seuil' : 'porte'); Son.jouer('claque', 0.4 + 0.6 * o.k, o.pan); Son.jouer('fissure'); alerte('La cabine était vide : ' + (ev.par === 'octave' ? 'Octave a noyé la pompe' : ev.eau ? 'La Vive y a fait entrer la mer' : ev.perte ? 'on l’a saccagée, batterie −' + ev.perte + ' %' : 'on l’a saccagée')); if (moi.lieu === 'cabine') tremble(0.4); break; }
      case 'oeuvre': { const p = CA.SALLES[K.OEUVRES[ev.nom].lieu].oeuvre.p, o = oreille([p[0], p[2]], K.OEUVRES[ev.nom].lieu); if (ev.nom === 'gene' && ev.cale) vis.reprise = 1.3; Son.jouer(ev.nom === 'gene' ? (ev.cale ? 'demarrage' : 'siphon') : ev.nom === 'tube' ? 'siphon' : ev.nom === 'manege' ? 'manege' : 'claque', 0.25 + 0.75 * o.k, o.pan); alerte({ tube: 'Le tube de La Vive est plein', clapet: 'Conduits fermés : Coquette ne passe plus pendant une minute', manege: 'Le manège tourne : Lison y retourne', gene: ev.cale ? 'Le générateur est reparti : batterie +' + K.GENE.regain + ' %' : 'Le plein est fait : le générateur tient de nouveau' }[ev.nom]); if (moi.tenu === 'oeuvre') relacher(); break; }
      case 'oeuvreFinie': alerte(ev.nom === 'clapet' ? 'Le clapet des conduits s’est rouvert' : 'Le manège s’est arrêté'); break;
      case 'geneFaiblit': Son.jouer('gresille', 0.5, 0); alerte('Le générateur s’essouffle, dans le hall'); break;
      case 'geneCale': { const o = oreille([4.7, 4.5], 'hall'); Son.jouer('calage', 0.35 + 0.65 * o.k, o.pan); if (moi.tenu === 'souffle' || moi.tenu === 'projG' || moi.tenu === 'projD') relacher(); alerte('Le générateur a calé : allez le relancer, au fond du hall'); cacherRadio(); majMoniteur(); break; }
      case 'orgueFaible': if (!e.panne) alerte(e.gene.cale ? 'L’orgue s’essouffle : au moniteur, sa commande marche encore' : 'L’orgue s’essouffle : remplissez-le au moniteur, caméra du bassin'); break;
      case 'etoileColle': if (assis() && e.cam === ev.cam) Son.jouer('colle', 0.8, 0); break;
      case 'octaveEveil': Son.jouer('eveil', assis() && e.cam === 'bassin' ? 1 : 0.55, oreille('hublot').pan); vu('bassin'); alerte('L’orgue s’est tu : Octave est en route. ' + (e.panne ? '' : e.gene.cale ? 'Vite, au moniteur : le bouton marche encore' : 'Remplissez-le vite, au moniteur')); break;
      case 'octavePasse': vu('bassin'); if (moi.esp === 'cabine') { if (ev.lieu === 'vitre') Son.jouer('vitre', 1, oreille('hublot').pan); else { Son.jouer('claque', 0.5, oreille('bonde').pan); tremble(0.2); } } break;
      case 'octaveRendort': Son.jouer('baleine', 0.7, oreille('hublot').pan); vu('bassin'); alerte('L’orgue rejoue : Octave retourne dormir'); break;
      case 'prise': if (ev.id === moi.id) { Son.jouer('levier'); alerte('Rapportez-le au râtelier, sous le tableau électrique'); } break;
      case 'branche': bruit('retabli', 'lampe', 1); vis.rateau = 6; alerte('Batterie : +' + K.ACCU.gain + ' %'); break;
      case 'plongeurEveil': if (S.role !== 'invite') { memo.dernier = ev.nom; garder(); } Son.jouer('reveil', assis() && e.cam === 'galerie' ? 1 : 0.35); vu('galerie'); break;
      case 'lisonSeuil': if (Math.random() < 0.6) bruit('grincement', 'seuil', 1); break;
      case 'plongeurPorte': Son.jouer('haleine', 0.6, bab.pan); if (Math.random() < 0.5) Son.jouer('grincement', 0.7, bab.pan); break;
      case 'plongeurEntre': Son.jouer('haleine', 1.3, bab.pan); Son.jouer('charniere', 0.9, bab.pan); tremble(0.22); break;
      case 'plongeurFrappe': Son.jouer('coup', 0.6 + 0.4 * bab.k, bab.pan); vis.coup = 1; tremble(0.16); break;
      case 'plongeurRepart': Son.jouer('charniere', 0.6, bab.pan); break;
      case 'plongeurEbloui': Son.jouer('ebloui', ev.de === 'porte' ? 1 + bab.k : 0.7, bab.pan); Son.jouer('charniere', 0.5, bab.pan); vu(ev.de, ev.lieu); alerte(ev.nom[0].toUpperCase() + ev.nom.slice(1) + (ev.nom === 'odile' ? ' recule, éblouie' : ' recule, ébloui')); break;
      case 'viveBouge': { const la = assis() && e.cam === 'galerie'; Son.jouer('siphon', la ? 0.9 : 0.12 + ev.i * 0.05, la ? 0.5 : oreille('bab').pan); vu('galerie'); break; }
      case 'viveSort': { const la = assis() && e.cam === 'galerie'; Son.jouer('ouverture', la ? 1 : 0.62, la ? 0.4 : oreille('bab').pan); vu('galerie'); tremble(la ? 0.4 : 0.08); break; }
      case 'vivePasse': vu(ev.de, ev.lieu); if (ev.lieu === 'babord') Son.jouer('cri', 0.95, bab.pan); break;
      case 'viveCogne': Son.jouer('choc', 0.7 + 0.3 * bab.k, bab.pan); vis.coup = 1.6; tremble(0.8); alerte('La Vive s’est écrasée sur l’écoutille : de l’eau est entrée'); break;
      case 'signalFaiblit': partie.bip = 0; alerte('Les caméras faiblissent : martelez R sur l’ordinateur, au fond'); majMoniteur(); break;
      case 'signalPerdu': majMoniteur(); break;
      case 'signalRetabli': { const o = oreille('signal'); Son.jouer('touche', 1, o.pan); Son.jouer('retabli', 1, o.pan); vis.neige = 0.7; majMoniteur(); break; }
      case 'lisonRepart': Son.jouer('cliquetis', oreille('seuil').pan); break;
      case 'coquetteBouge': if (ev.noeud) Son.jouer('cliquetis', oreille('grille').pan * 0.5); vu('atelier'); break;
      case 'coquetteFuit': { const o = oreille('grille'); Son.jouer('crabe', 1, o.pan); Son.jouer('galop', 0.9, o.pan); break; }
      case 'geleeBouge': vu('bassin'); break;
      case 'eauHaute': if (!e.panne) alerte('L’eau atteint les câbles : tout consomme davantage'); Son.jouer('refus'); break;
      case 'pompeSec': alerte('La cabine est sèche'); break;
      case 'pressionVide': Son.jouer('refus'); if (moi.tenu === 'vapeur') relacher(); alerte('Plus de pression : laissez-la remonter'); break;
      case 'panne': Son.jouer('panne'); relacher(); cacherRadio(); partie.radio = []; majMoniteur(); alerte('Plus de courant : ils rentrent chez eux. Cachez-vous, ils vont revenir'); tremble(0.2); break;
      case 'retour': Son.jouer('corne', 0.7); Son.jouer('murmure', 1, -0.4); alerte('Ils reviennent'); break;
      case 'fissure': D.fissures(ev.n); Son.jouer('fissure'); tremble(0.5); break;
      case 'releve': { const l = K.joueur(e, ev.id); if (ev.id === moi.id) { vis.sol = 1; Son.jouer('releve', 1, 0); alerte('Vous êtes de nouveau debout'); } else if (l) { Son.jouer('releve', 1, oreille([l.x, l.z], CA.espace(l.lieu)).pan); alerte(nomDe(ev.id) + ' est de nouveau debout'); } break; }
      case 'attaque': pris(ev, e); break;
      case 'basseMer': e.fin = { gagne: true }; noter(ev, e); gagner(); break;
    }
  }
  // Quelqu'un est attrapé. Seul, ou dernier debout : la veille est perdue.
  function pris(ev, e) {
    const mienne = ev.id === moi.id || ev.id === null || ev.id === undefined, l = K.joueur(e, ev.id);
    if (!ev.survie) { e.fin = { gagne: false, par: ev.par }; noter(ev, e); Son.silence(); }
    if (!mienne) {
      if (ev.survie) { const o = l ? oreille([l.x, l.z], CA.espace(l.lieu)) : oreille('porte'); Son.jouer('cri', 0.35 + 0.35 * o.k, o.pan); Son.jouer('chute', o.k, o.pan); if (!memo.doux) vis.secousse = Math.max(vis.secousse, 0.3); alerte(nomDe(ev.id) + ' est à terre' + (l && l.lieu !== 'cabine' ? ', ' + OU[CA.zone(l.lieu)] : '') + ' : allez l’aider'); return; }
      const id = partie.id; vis.noir = 0; Son.jouer('attaque', ev.par); setTimeout(() => { if (partie && partie.id === id) perdu(ev.par, ev.lieu); }, 1100); return;
    }
    Son.jouer('attaque', ev.par); if (ev.par === 'mer') Son.jouer('fissure');
    relacher(); fermerPage(); $('fente').hidden = true; vis.attaque = { par: ev.par, t: 0, survie: !!ev.survie, lieu: ev.lieu }; vis.neige = 0; if (ev.par === 'gelee') vis.gvit = 0; cacherRadio(); majMoniteur(); $('hud').hidden = true;
    if (l) Object.assign(l, { debout: false, moniteur: false });
    if (ev.survie) $('t-par').textContent = ', pris par ' + (X.fiches[ev.par] || X.fiches.mer)[0];
    if (ecran !== 'jeu') { vis.attaque = null; if (ev.survie) vis.sol = 1; else perdu(ev.par, ev.lieu); }
  }

  // --- points, expérience et palmarès --------------------------------------------------
  // L'hôte compte et envoie son décompte avec la dernière nouvelle ; un invité le vérifie.
  // Les points font le classement, un par marée. La marée libre n'y entre pas : chacun y règle
  // sa difficulté. L'expérience s'additionne d'une veille à l'autre et donne les grades.
  const nombre = (x) => Math.round(x).toLocaleString('fr-FR'), part = (pas) => (pas / K.PAS).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' %', rangDe = (p) => { let i = 0; while (X.grades[i + 1] && p >= X.grades[i + 1][0]) i++; return i; };
  // ce qu'il restait dans la batterie à la fin : l'expérience le compte déjà
  const restait = (b) => { const l = b.xp.lignes.find((q) => q[0] === 'batterie'); return l ? borne(Math.round(l[1]), 0, 100) : 0; };
  const bilan = (e) => Object.assign(K.points(e), { xp: K.experience(e, !!partie.niveaux) });
  function lireBilan(b) {
    const x = b && typeof b === 'object' && b.xp; if (!x || typeof x !== 'object' || !Array.isArray(x.lignes) || ![b.pas, x.coef, x.total, x.part].every(fini)) return null;
    const l = x.lignes.slice(0, 12).filter((q) => Array.isArray(q) && Object.prototype.hasOwnProperty.call(X.gestes, q[0]) && fini(q[1]) && fini(q[2])).map((q) => [q[0], borne(q[1], 0, 9999), borne(Math.round(q[2]), 0, 99999)]);
    return Object.assign(K.compte(b.pas, b.gagne === true), { xp: { lignes: l, coef: borne(x.coef, 0, 9), total: borne(Math.round(x.total), 0, 9999), part: borne(x.part, 0, 1) } });
  }
  function noter(ev, e) {
    if (partie.bilan) return; const b = partie.bilan = lireBilan(ev.bilan) || bilan(e), avant = rangDe(memo.xp); memo.xp += b.xp.total; b.monte = rangDe(memo.xp) > avant; b.place = 0;
    if (b.gagne && !partie.niveaux) {
      const noms = S.role ? S.membres.map((m) => m.surnom || GA.EQUIPAGE[m.qui].nom) : [net(memo.surnom) || GA.EQUIPAGE[memo.qui].nom], q = { p: b.total, u: b.pas, r: restait(b), n: noms, m: partie.nuit, d: Date.now() }; if (memo.enligne) q.j = memo.enligne.pseudo;
      const l = memo.classement.filter((o) => o.m === q.m).concat(q).sort((a, c) => c.p - a.p || a.d - c.d).slice(0, 20);
      memo.classement = memo.classement.filter((o) => o.m !== q.m).concat(l); b.place = l.indexOf(q) + 1;
      if (EL.adresse) mettreEnLigne(b, q);
    }
    garder();
  }
  const poser = (balise, classe, texte, parent) => { const x = document.createElement(balise); if (classe) x.className = classe; if (texte !== undefined) x.textContent = texte; if (parent) parent.append(x); return x; };
  function decompte(ou) {
    const c = $(ou), p = partie, b = p && p.bilan; c.hidden = !b; c.textContent = ''; if (!b) return; const x = b.xp;
    const tot = poser('p', 'total', undefined, c), v = poser('b', '', nombre(b.total), tot); tot.append(b.total > 1 ? ' points' : ' point');
    poser('p', 'calcul', nombre(K.DEPART) + ' au départ, ' + nombre(b.pas) + ' en moins pour ' + part(b.pas) + ' de batterie utilisée en tout, recharges comprises. ' + (b.gagne ? 'Il en restait ' + restait(b) + ' %. ' : '') + (!b.gagne ? 'Marée perdue : le reste ne compte pas.' : p.niveaux ? 'La marée libre n’entre pas au palmarès.' : b.place ? (b.place === 1 ? 'Meilleur score' : b.place + 'e score') + ' de la marée ' + p.nuit + '.' : ''), c);
    if (b.ligne) (b.noeud = poser('p', 'ligne', b.ligne, c)).setAttribute('role', 'status');
    poser('p', 'xp', '+ ' + nombre(x.total) + ' d’expérience', c);
    const l = poser('dl', '', undefined, c); for (const [k, n, q] of x.lignes) { const d = poser('div', '', undefined, l); poser('dt', '', X.gestes[k] + (k === 'temps' ? ' : ' + heures(x.part * 240, 240) : k === 'tenue' ? '' : k === 'batterie' ? ' : ' + n + ' %' : ' × ' + n), d); poser('dd', '', '+' + nombre(q), d); }
    if (x.coef !== 1) { const d = poser('div', 'coef', undefined, l); poser('dt', '', p.niveaux ? 'Difficulté de vos réglages' : 'Difficulté de la marée', d); poser('dd', '', '× ' + String(x.coef).replace('.', ','), d); }
    const i = rangDe(memo.xp), s = X.grades[i + 1]; if (b.monte) poser('p', 'monte', 'Nouveau grade : ' + X.grades[i][1], c);
    poser('p', 'cumul', nombre(memo.xp) + ' d’expérience en tout' + (b.monte ? '' : ' (' + X.grades[i][1] + ')') + (s ? ', encore ' + nombre(s[0] - memo.xp) + ' pour devenir ' + s[1] + '.' : '.'), c);
    if (b.monte) Son.jouer('releve', 0.8, 0);
    // le total descend de 10 000, comme pendant la veille
    if (memo.doux || !b.gagne) return; const t0 = performance.now(), pas = () => { const k = borne((performance.now() - t0) / 1100, 0, 1); v.textContent = nombre(K.DEPART + (b.total - K.DEPART) * (1 - Math.pow(1 - k, 3))); if (k < 1 && v.isConnected) requestAnimationFrame(pas); }; pas();
  }
  // --- classement en ligne -----------------------------------------------------------
  // Chaque envoi donne le meilleur score de chaque marée : ce qu'une coupure a retenu part donc au suivant.
  const rangEn = (n) => (n === 1 ? '1er' : nombre(n) + 'e');
  let envoi = Promise.resolve();
  function envoyer() {
    const faire = async () => {
      const c = memo.enligne, l = {}; if (!c) throw new Error('inconnu');
      for (const q of memo.classement) if (q.j === c.pseudo && (!l[q.m] || q.u < l[q.m][0])) l[q.m] = [q.u, borne(q.n.length, 1, 4), q.d].concat(q.r >= 0 ? borne(Math.round(q.r), 0, 100) : []);
      try { return await EL.envoyer(c, l); } catch (e) { if (e.message === 'inconnu' && memo.enligne === c) { memo.enligne = null; garder(); } throw e; }
    };
    return (envoi = envoi.then(faire, faire));
  }
  function mettreEnLigne(b, q) {
    if (!memo.enligne) { b.ligne = 'Sans connexion, ce score n’est pas dans le classement en ligne.'; return; }
    b.ligne = 'Envoi au classement en ligne…';
    envoyer().then((voir) => { const { total, moi } = voir(q.m); return moi ? 'En ligne : ' + rangEn(moi.rang) + ' sur ' + nombre(total) + ' à la marée ' + q.m + (moi.points > q.p ? ', avec votre record de ' + nombre(moi.points) + ' points.' : '.') : ''; }).catch((e) => (e.message === 'inconnu' ? 'Il faut vous reconnecter : retournez au menu.' : 'Le classement en ligne ne répond pas : le score partira plus tard.')).then((t) => { b.ligne = t; if (b.noeud) b.noeud.textContent = t; });
  }
  // La connexion : sans compte, le menu ne s'ouvre pas.
  const cx = { neuf: true, sur: false, vu: false }, pal = { ligne: false, suite: 0 };
  const gronder = (id, t) => { const e = $(id); e.textContent = t || ''; e.hidden = !t; };
  function connexion() {
    $('cx-titre').textContent = cx.neuf ? 'Créer mon pseudo' : 'Me connecter'; $('cx-valider').textContent = cx.neuf ? 'Créer et jouer' : 'Me connecter'; $('cx-autre').textContent = cx.neuf ? 'J’ai déjà un pseudo' : 'Créer un pseudo';
    $('cx-mot').textContent = cx.neuf ? 'Choisissez un surnom : tout le monde le verra dans le classement. Inventez un code juste pour ce jeu, jamais un vrai mot de passe : ce classement entre amis n’est pas protégé. Retenez-le bien, il ne se récupère pas.' : 'Entrez le pseudo et le code secret que vous avez choisis.';
    $('cx-code').autocomplete = cx.neuf ? 'new-password' : 'current-password'; const p = $('cx-pseudo'); if (!p.value) p.value = memo.surnom;
    if (!cx.vu) { cx.vu = true; EL.repond().then((oui) => { if (!oui) muet(); }); }
  }
  const muet = () => { gronder('cx-erreur', EL.ERREURS.reseau); $('cx-sans').hidden = false; };
  // Les scores faits avant d'avoir un pseudo lui reviennent ; ceux d'un autre joueur de l'appareil, non.
  function entrer(c) {
    memo.enligne = c; memo.surnom = c.pseudo; cx.neuf = cx.sur = false; $('cx-code').value = ''; for (const q of memo.classement) if (!q.j) q.j = c.pseudo;
    garder(); envoyer().catch(() => 0); montrer('menu');
  }
  async function valider() {
    const b = $('cx-valider'), p = $('cx-pseudo').value.trim(), code = $('cx-code').value.trim(); if (b.disabled) return; gronder('cx-erreur');
    if (net(p) !== p || p.length < 4) { $('cx-pseudo').focus(); return gronder('cx-erreur', EL.ERREURS.pseudo); }
    if (code.length < 4) { $('cx-code').focus(); return gronder('cx-erreur', EL.ERREURS.code); }
    b.disabled = true; try { entrer(await (cx.neuf ? EL.inscrire : EL.connecter)(p, code)); } catch (e) { if (e.message in EL.ERREURS && e.message !== 'reseau') gronder('cx-erreur', EL.dire(e.message)); else muet(); } b.disabled = false;
  }
  function sortir() { memo.enligne = null; memo.surnom = ''; cx.sur = false; $('cx-pseudo').value = ''; garder(); montrer('menu'); }
  async function effacer() { if (!cx.sur) { cx.sur = true; return voirCompte(); } gronder('pa-erreur'); try { await EL.effacer(memo.enligne); cx.neuf = true; sortir(); } catch (e) { if (e.message === 'inconnu') sortir(); else gronder('pa-erreur', EL.dire(e.message)); } }
  function voirCompte() {
    const m = memo.enligne; $('pa-moi').hidden = !pal.ligne; $('pa-qui').textContent = m ? 'Connecté : ' + m.pseudo : 'Vous jouez sans connexion : vos scores restent sur cet appareil.';
    $('pa-entrer').hidden = !!m; $('pa-quitter').hidden = $('pa-effacer').hidden = !m; $('pa-effacer').textContent = cx.sur ? 'Oui, supprimer mon pseudo et mes scores' : 'Supprimer mon pseudo';
  }

  function palmares(tri) {
    const i = rangDe(memo.xp), s = X.grades[i + 1], g = $('pa-grade'), t = $('pa-tri'), e = $('pa-grades'), suite = ++pal.suite;
    g.firstElementChild.textContent = X.grades[i][1] + ' : ' + nombre(memo.xp) + ' d’expérience'; g.querySelector('i').style.transform = `scaleX(${s ? (memo.xp - X.grades[i][0]) / (s[0] - X.grades[i][0]) : 1})`; g.lastElementChild.textContent = s ? 'Encore ' + nombre(s[0] - memo.xp) + ' pour devenir ' + s[1] : 'Le plus haut grade de Kermor';
    e.textContent = ''; X.grades.forEach(([n, nom], k) => { const li = poser('li', k < i ? 'fait' : k === i ? 'ici' : '', undefined, e); if (k === i) li.setAttribute('aria-current', 'step'); poser('b', '', nom, li); poser('span', '', nombre(n), li); });
    if (!t.firstChild) X.marees.forEach((m, k) => { poser('option', '', k + 1 + '. ' + m[0], t).value = k + 1; });
    if (tri) t.value = tri; const l = pal.ligne, m = +t.value, f = $('pa-lignes');
    $('pa-onglets').hidden = !EL.adresse; $('pa-ici').setAttribute('aria-pressed', !l); $('pa-tous').setAttribute('aria-pressed', l); g.hidden = e.hidden = l; voirCompte(); gronder('pa-erreur');
    $('pa-col').textContent = l ? 'Joueur' : 'Équipe'; $('pa-avis').textContent = l ? 'Le meilleur score de chaque joueur, gardé chez textdb.dev. C’est un carnet public : on y trouve les pseudos et les scores, rien d’autre sur vous.' : 'Ce palmarès est gardé dans ce navigateur, sur cet appareil.';
    const tableau = (q, vide) => { f.textContent = ''; for (const [rang, nom, pas, p, moi, r0] of q) { const r = poser('tr', moi ? 'amoi' : '', undefined, f); poser('td', 'rang', nombre(rang), r); poser('td', '', nom, r); const bt = poser('td', '', undefined, r); if (r0 >= 0) poser('b', '', borne(Math.round(r0), 0, 100) + ' %', bt); poser('small', '', part(pas) + ' utilisés', bt); poser('td', 'pts', nombre(p), r); } $('pa-vide').textContent = vide; $('pa-vide').hidden = !!q.length; f.parentNode.hidden = !q.length; };
    if (!l) tableau(memo.classement.filter((q) => q.m === m).sort((a, c) => c.p - a.p || a.d - c.d).slice(0, 10).map((q, k) => [k + 1, q.n.slice(0, 4).map((x) => String(x).slice(0, 20)).join(', '), q.u, q.p, false, q.r]), 'Personne n’a encore tenu cette marée.');
    else {
      const a = memo.enligne && memo.enligne.pseudo, rangee = (rang, nom, q, moi) => [rang, nom + (q.nombre > 1 ? ' (à ' + q.nombre + ')' : ''), K.DEPART - q.points, q.points, moi, q.reste]; tableau([], 'Chargement…');
      EL.lire(m, a).then((d) => { if (suite !== pal.suite) return; const o = d.haut.map((q, k) => rangee(k + 1, q.pseudo, q, !!d.moi && d.moi.rang === k + 1)); if (d.moi && d.moi.rang > o.length) o.push(rangee(d.moi.rang, a, d.moi, true)); tableau(o, 'Personne n’a encore tenu cette marée. La première place est libre.'); }, (x) => { if (suite === pal.suite) tableau([], EL.dire(x.message)); });
    }
    if (ecran !== 'palmares') montrer('palmares');
  }

  const OU = { cabine: 'dans la cabine', babord: 'à bâbord', tribord: 'à tribord', atelier: 'dans l’atelier', hall: 'dans le hall', galerie: 'dans la galerie', tunnel: 'dans le tunnel', grotte: 'dans la grotte', puits: 'dans l’escalier', jetee: 'sur la jetée' };
  function gagner() {
    const p = partie; p.aube = true; fermerPage(); $('fente').hidden = true; relacher(); lacherSouris(); for (const j of p.etat.joueurs) { j.moniteur = false; j.debout = true; } p.etat.panne = p.etat.moniteur = false; vis.gvit = 0; vis.attaque = null; vis.sol = 0; Son.silence(); Son.niveau('mer', 0.3); Son.niveau('large', 0.7, 1.6); Son.jouer('cloche'); Son.jouer('mouettes'); cacherRadio(); majMoniteur(); montrer('jeu');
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
      vis.noir = 0; vis.finale = null; roles(); montrer('gagne'); decompte('g-points');
    };
    p.passer = page; setTimeout(page, 11800);
  }

  // --- tableau de bord ----------------------------------------------------------
  let radioFin = 0, tFrappe = 0, tAlerte = 0;
  function direRadio(t) { $('radio').hidden = false; const p = $('r-texte'); let i = 0; clearInterval(tFrappe); p.textContent = ''; Son.jouer('radio', t.length / 5); tFrappe = setInterval(() => { if (!enJeu()) return; i += 2; p.textContent = t.slice(0, i); if (i >= t.length) clearInterval(tFrappe); }, 34); radioFin = temps + 4.4 + t.length * 0.045; }
  function cacherRadio() { $('radio').hidden = true; radioFin = 0; clearInterval(tFrappe); }
  function alerte(t) { const a = $('alerte'); clearTimeout(tAlerte); if (!t) { a.className = ''; return; } a.textContent = t; a.className = 'vu'; tAlerte = setTimeout(() => (a.className = ''), 3400); }
  const chemin = (() => { let d = 'M0 6'; for (let x = 4; x <= 200; x += 4) d += ` L${x} ${(6 + (1 - (1 + Math.cos((PI * x) / 200)) / 2) * 42).toFixed(1)}`; return d; })();
  const el = {}; ['h-reste', 'h-bat', 'h-eau', 'b-bat', 'b-eau', 'm-etat', 'h-gene', 'h-orgue', 'b-orgue', 'h-points', 'h-tient', 'h-mouv', 'c-bat', 'c-eau', 'l-gene', 'l-orgue', 'h-air'].forEach((i) => (el[i] = $(i)));
  const pips = [...$('h-pips').children], [courbe, fait] = document.querySelectorAll('#j-mer path'), point = document.querySelector('#j-mer circle');
  courbe.setAttribute('d', chemin); fait.setAttribute('d', chemin); fait.setAttribute('pathLength', '1');
  const ecrire = (n, t) => { if (n.textContent !== t) n.textContent = t; };
  let equipeVue = '';
  // Batterie et eau. L'autonomie se lit dans la même horloge que la marée : on compare
  // d'un coup d'œil « vide dans 3 h 20 » et « basse mer dans 2 h 40 ».
  const jau = { conso: 0, eau: 0, t: 0, sens: 0, tient: true };
  const heures = (s, duree) => { const m = Math.max(10, Math.round(((s / duree) * 372) / 10) * 10); return ((m / 60) | 0) + ' h ' + String(m % 60).padStart(2, '0'); };
  function jauges(e) {
    const dt = temps - jau.t; if (dt > 0.5 || dt < 0) { const d = e.eau - jau.eau; if (dt > 0 && dt < 1.5) jau.sens = d > 0.12 ? 1 : d < -0.12 ? -1 : 0; jau.eau = e.eau; jau.t = temps; const c = K.consommation(e); jau.conso = Math.abs(c - jau.conso) > 0.25 ? c : jau.conso + (c - jau.conso) * 0.6; }
    const vide = e.batterie / Math.max(0.01, jau.conso), reste = e.duree - e.t; jau.tient = vide > reste * (jau.tient ? 1 : 1.08);
    ecrire(el['h-bat'], Math.ceil(e.batterie) + ' %'); el['b-bat'].style.transform = `scaleY(${borne(e.batterie / 100, 0, 1)})`;
    ecrire(el['h-points'], nombre(K.points(e).reste)); ecrire(el['h-tient'], e.panne ? 'à plat' : e.attente && e.batterie > 99 ? 'pleine' : jau.tient ? 'tient la nuit' : 'vide : ' + heures(vide, e.duree));
    el['c-bat'].classList.toggle('bas', e.batterie < 20 || e.panne); el['c-bat'].classList.toggle('juste', !e.attente && !jau.tient);
    ecrire(el['h-eau'], Math.round(e.eau) + ' %'); el['b-eau'].style.transform = `translateY(${(60 - 0.56 * borne(e.eau, 0, 100)).toFixed(2)}px)`;
    ecrire(el['h-mouv'], e.eau > 60 && jau.sens >= 0 ? 'câbles noyés' : jau.sens > 0 ? 'monte' : jau.sens < 0 ? 'baisse' : 'stable'); el['c-eau'].classList.toggle('bas', e.eau > 60); el['c-eau'].dataset.sens = jau.sens;
    const g = e.gene, mou = !g.cale && g.k * g.tenue < K.GENE.alerte; ecrire(el['h-gene'], g.cale ? 'calé' : mou ? 'faiblit' : 'tourne'); el['l-gene'].hidden = !(e.niveaux.gene > 0); el['l-gene'].className = g.cale ? 'gene cale' : mou ? 'gene mou' : 'gene';
    { const o = e.orgue, bas = o.k <= K.ORGUE.faible; el['l-orgue'].hidden = !(g.cale && e.niveaux.octave > 0 && !e.panne) || assis(); ecrire(el['h-air'], o.k <= 0 ? 'muet' : Math.ceil(o.k * 100) + ' %'); el['l-orgue'].className = o.k <= 0 ? 'gene cale' : bas ? 'gene mou' : 'gene'; }
  }
  function majHud(e, j) {
    const p = borne(e.t / e.duree, 0, 1), mn = Math.ceil(((1 - p) * 372) / 4) * 4;
    ecrire(el['h-reste'], e.attente ? 'La cloche n’a pas sonné' : 'Basse mer dans ' + (mn / 60 | 0) + ' h ' + String(mn % 60).padStart(2, '0'));
    fait.style.strokeDasharray = p + ' 2'; point.setAttribute('cx', p * 200); point.setAttribute('cy', 6 + (1 - K.maree(e)) * 42);
    jauges(e);
    if (j && j.moniteur) for (const [c, g] of planEt) { const oui = e.etoiles.l.some((q) => q.cam === c && q.t > 0 && q.reste > 0) ? 'inline' : 'none'; if (g.style.display !== oui) g.style.display = oui; }
    if (j && j.moniteur) {
      if (vis.eteint !== e.gene.cale) majMoniteur();
      const o = e.orgue, oui = e.niveaux.octave > 0, bas = o.k <= K.ORGUE.faible, tient = moi.tenu === 'souffle';
      vis.orgVu += (o.k - vis.orgVu) * (Math.abs(o.k - vis.orgVu) > 0.5 ? 1 : 0.25); $('orgue').hidden = !(oui && (e.gene.cale || e.cam === 'bassin'));
      el['plan-orgue'].style.display = oui ? '' : 'none'; el['plan-orgue'].style.strokeDasharray = o.k + ' 2'; el['plan-orgue'].classList.toggle('bas', bas);
      el['b-orgue'].style.strokeDasharray = vis.orgVu + ' 2'; $('orgue').classList.toggle('bas', bas); $('orgue').classList.toggle('tenu', tient);
      ecrire(el['h-orgue'], o.k >= 0.995 ? 'plein' : e.octave.reste > 0 ? 'Octave est sorti !' : $('hud').classList.contains('doigt') ? 'toucher et garder appuyé' : 'cliquer et garder enfoncé');
    }
    const n = K.appareils(e); pips.forEach((q, i) => (q.className = i < n ? 'on' : ''));
    if (j && j.moniteur) ecrire(el['m-etat'], e.gene.cale ? 'Sans générateur, seul l’orgue répond' : !e.signal.panne ? (e.cam === 'conduits' ? 'Écho actif' : e.etoiles.l.some((q) => q.cam === e.cam && q.t > 1.4 && q.reste > 0) ? ($('hud').classList.contains('doigt') ? 'Vue bouchée : tapotez l’étoile' : 'Vue bouchée : martelez X, ou cliquez sur l’étoile') : 'En direct') : e.signal.k > 0 ? 'Signal faible : ' + Math.round(e.signal.k * 100) + ' %' : 'Signal perdu : martelez R sur l’ordinateur, au fond');
    const terre = !!(j && !j.debout) && !vis.attaque; $('terre').hidden = !terre;
    if (terre) ecrire($('terre').lastElementChild, j.releve > 0 ? 'On vous relève : ' + Math.round(j.releve * 100) + ' %' : 'Un autre gardien peut vous relever en restant près de vous.');
    if (S.role) {
      const cle = e.joueurs.map((q) => q.id + ':' + q.debout + ':' + nomDe(q.id) + CA.zone(q.lieu) + !!q.accu).join('|');
      if (cle !== equipeVue) { equipeVue = cle; const l = $('equipe'); l.textContent = ''; for (const q of e.joueurs) { const li = document.createElement('li'); li.style.setProperty('--c', (GA.EQUIPAGE[q.nom] || GA.EQUIPAGE.yann).couleur); li.textContent = nomDe(q.id) + (q.id === moi.id ? ' (vous)' : '') + (q.debout ? '' : ' : à terre') + (q.lieu !== 'cabine' ? ', ' + OU[CA.zone(q.lieu)] : '') + (q.accu ? ', accumulateur en main' : ''); li.className = q.debout ? '' : 'terre'; l.append(li); } }
    }
    $('equipe').hidden = !S.role;
    // dehors : souffle, torche, ce que l'on porte
    const de = dehorsMoi() || e.gene.cale || (j && j.accu) || vis.souffle < 0.98; $('dehors').hidden = !de || !j || !j.debout || j.moniteur || !!vis.attaque;
    if (de && j) { $('b-souffle').style.transform = `scaleX(${vis.souffle})`; $('b-souffle').classList.toggle('vide', vis.epuise); ecrire($('d-torche'), j.cache ? 'Caché, torche éteinte' : moi.torche ? 'Torche allumée' : 'Torche éteinte'); $('d-torche').parentNode.hidden = !dehorsMoi() && !e.gene.cale; $('d-accu').hidden = !j.accu; }
    $('b-courir').hidden = $('b-torche').hidden = !$('hud').classList.contains('doigt') || assis() || !j || !j.debout; $('b-torche').hidden = $('b-torche').hidden || (!dehorsMoi() && !e.gene.cale); ecrire($('b-torche'), moi.torche ? 'Éteindre la torche' : 'Allumer la torche'); ecrire($('b-courir'), doigtCourt ? 'Marcher' : 'Courir'); $('hud').classList.toggle('lit', !!moi.lecture);
    if (assis() && S.role) { const g = $('plan-gens'), c2 = e.joueurs.filter((q) => q.id !== moi.id && q.lieu !== 'cabine').map((q) => q.id + CA.zone(q.lieu)).join(); if (g && g.dataset.c !== c2) { g.dataset.c = c2; g.innerHTML = e.joueurs.filter((q) => q.id !== moi.id && q.lieu !== 'cabine').map((q, i) => { const r = PLAN.find((p) => p[0] === (q.lieu === 'puits' ? 'jetee' : CA.zone(q.lieu))); return r ? `<circle cx="${r[1] + 12 + i * 16}" cy="${r[2] + 11}" r="6" fill="${GA.EQUIPAGE[q.nom] ? GA.EQUIPAGE[q.nom].couleur : '#fff'}" stroke="#04201f"/>` : ''; }).join(''); } }
  }
  let tLieu = 0;
  function annoncer(t) { const q = $('lieu'); q.textContent = t; q.className = 'vu'; clearTimeout(tLieu); tLieu = setTimeout(() => (q.className = ''), 2200); }
  // Passer du poste de surveillance à la cabine, et retour.
  function majMoniteur() {
    const e = etat(); if (!e) return; const a = assis();
    $('moniteur').hidden = $('b-lever').hidden = !a; $('hud').classList.toggle('moni', a); vis.eteint = a && e.gene.cale; $('hud').classList.toggle('eteint', vis.eteint); $('vue').classList.toggle('noir', a && e.cam === 'conduits');
    $('m-nom').textContent = vis.eteint ? 'Écran éteint' : K.SALLES[e.cam]; $('sonar').hidden = e.cam !== 'conduits';
    document.querySelectorAll('#plan .s').forEach((g) => { g.classList.toggle('on', g.dataset.s === e.cam); g.setAttribute('aria-pressed', g.dataset.s === e.cam); });
    if (a) { if (moi.tenu !== 'souffle') relacher(); lacherSouris(); mesurerPlan(); } // l'image qui change ne fait pas lâcher le bouton de l'orgue
  }
  const mesurerPlan = () => { const l = $('plan').getBoundingClientRect().width; if (l) vis.plan = l / innerWidth; };
  addEventListener('resize', mesurerPlan);

  // plan de l'océanarium
  const PLAN = [['galerie', 8, 12, 92, 46, 'Galerie'], ['hall', 8, 72, 92, 46, 'Hall'], ['atelier', 8, 132, 92, 46, 'Atelier'], ['babord', 70, 200, 66, 34, 'Bâbord'], ['grotte', 240, 12, 92, 54, 'Grotte'], ['tunnel', 240, 82, 92, 74, 'Tunnel'], ['tribord', 204, 200, 66, 34, 'Tribord'], ['bassin', 170, 66, 54, 0, 'Bassin'], ['conduits', 124, 136, 92, 32, 'Sonar'], ['jetee', 124, -30, 92, 30, 'Jetée']];
  $('plan').innerHTML = '<path class="lien" d="M100 110h12v18h116v-10h12M170 0v14M54 58v14M54 118v14M54 178v39h16M136 217h68M286 66v16M286 156v61h-16"/>' + PLAN.map(([s, x, y, w, h, n]) => `<g class="s" data-s="${s}" tabindex="0" role="button" aria-label="${K.SALLES[s]}">` + (s === 'bassin' ? `<circle cx="${x}" cy="${y}" r="${w}"/><text x="${x}" y="${y + 4}">${n}</text>` : `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4"${s === 'conduits' ? ' stroke-dasharray="5 4"' : ''}/><text x="${x + w / 2}" y="${y + h / 2 + 5}">${n}</text>`) + (s === 'conduits' ? '' : `<path class="et" transform="translate(${s === 'bassin' ? x : x + w - 11} ${s === 'bassin' ? y - 26 : y + 11})" d="M0-7.5 2.1-2.6 7.1-2.3 3.3 1 4.4 6.1 0 3.4-4.4 6.1-3.3 1-7.1-2.3-2.1-2.6Z"/>`) + '</g>').join('') + '<circle id="plan-orgue" cx="170" cy="66" r="47" pathLength="1" transform="rotate(-90 170 66)"/><g class="vous"><circle cx="170" cy="217" r="25"/><text x="170" y="221">Vous</text></g><g id="plan-gens"></g>';
  el['plan-orgue'] = $('plan-orgue'); const planEt = [...document.querySelectorAll('#plan .s')].map((g) => [g.dataset.s, g.querySelector('.et')]).filter((q) => q[1]);
  const allerCam = (c) => { const e = etat(); if (e && assis() && e.cam !== c && K.SALLES[c]) faire('cam', c); };
  const camSuivante = (d) => { const l = PLAN.map((q) => q[0]), i = l.indexOf(etat().cam); allerCam(l[(i + d + l.length) % l.length]); };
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

  // --- gestes ------------------------------------------------------------------------
  // Un geste agit sur les règles. Chez un invité, il est appliqué tout de suite à
  // l'écran et envoyé à l'hôte, dont la réponse fait foi.
  const GESTES = {
    bascule: (e, id, q) => K.bascule(e, q),
    tenir: (e, id, q) => K.tenir(e, id, q),
    asseoir: (e, id, q) => K.asseoir(e, id, !!q),
    cam: (e, id, q) => { const j = K.joueur(e, id); if (!j || !j.moniteur || e.gene.cale || !Object.prototype.hasOwnProperty.call(K.SALLES, q)) return false; e.cam = q; j.souffle = false; return true; },
    sonner: (e) => { if (!K.sonner(e)) return false; publier({ type: 'cloche' }); return true; },
    prendre: (e, id, q) => { if (!K.prendre(e, id, q)) return false; publier({ type: 'prise', id }); return true; },
    brancher: (e, id) => { if (!K.brancher(e, id)) return false; publier({ type: 'branche', id }); return true; },
    cacher: (e, id, q) => K.cacher(e, id, !!q),
    decoller: (e, id, q) => K.decoller(e, id, q),
    frapper: (e, id, q) => (q === 'gene' || q === 'signal') && K.frapper(e, id, q),
  };
  // seul ou hôte, un fait est aussitôt raconté à tous ; un invité attend la nouvelle de l'hôte
  const publier = (ev) => { if (S.role === 'invite') return; diffuser({ t: 'ev', num: partie.num, l: [ev] }); evenement(ev, partie.etat); };
  function faire(a, q) {
    const e = etat(); if (!e || e.fin) return false;
    if (S.role === 'invite') {
      if (a === 'sonner' && (!e.attente || K.absents(e).length)) return false;
      if (a !== 'sonner') { if (!GESTES[a](e, moi.id, q)) return false; S.fige[a === 'bascule' ? q : a === 'decoller' ? 'etoiles' : a] = temps + 0.45; }
      S.L.envoyer({ t: 'fait', num: partie.num, a, q }); return true;
    }
    return GESTES[a](e, moi.id, q);
  }

  // Ce que propose un objet : [texte, geste, tenir ?, avancement]
  function proposition(o, e) {
    const j = fiche() || {};
    switch (o.id) {
      case 'aide': return ['Relever ' + nomDe(o.qui), 'aide', true, o.releve];
      case 'sortir': return ['Sortir de la cachette', 'sortir'];
      case 'fermer': return ['Reposer la page', 'fermer'];
      case 'page': return ['Lire la page', 'page'];
      case 'accu': return j.accu ? ['Vous portez déjà un accumulateur'] : ['Prendre l’accumulateur', 'prendre'];
      case 'cachette': return e.joueurs.some((q) => q.id !== moi.id && q.cache && q.lieu === moi.lieu) ? ['Il y a déjà quelqu’un dedans'] : ['Se cacher dans ' + o.nom, 'cacher'];
      case 'oeuvre': if (e.panne) return ['Plus de courant']; if (o.nom === 'gene') return e.gene.cale ? ['Relancer le générateur', 'marteau', false, e.oeuvres.gene, 'E', 'gene'] : K.utile(e, 'gene') ? ['Refaire le plein du générateur', 'marteau', false, e.oeuvres.gene, 'E', 'gene'] : ['Le générateur tourne rond']; return o.nom === 'tube' ? (e.vive.course > 0 ? ['Le tube est ouvert'] : ['Remplir le tube de La Vive', 'oeuvre', true, e.oeuvres.tube]) : o.nom === 'clapet' ? (e.clapet > 0 ? ['Conduits fermés, encore ' + Math.ceil(e.clapet) + ' s'] : ['Fermer le clapet des conduits', 'oeuvre', true, e.oeuvres.clapet]) : e.manege > 0 ? ['Le manège tourne, encore ' + Math.ceil(e.manege) + ' s'] : ['Relancer le manège pour rappeler Lison', 'oeuvre', true, e.oeuvres.manege];
    }
    if (o.id !== 'rateau' && e.panne) return ['Plus de courant'];
    if (o.id === 'moniteur' && e.joueurs.some((q) => q.moniteur)) return ['Le poste est occupé'];
    if (o.id === 'moniteur' && e.gene.cale && e.niveaux.octave > 0) return ['Écran éteint : remplir l’orgue', 'moniteur'];
    if (e.gene.cale && ['projG', 'projD', 'moniteur', 'signal'].includes(o.id)) return ['Sans courant : relancez le générateur, dans le hall'];
    switch (o.id) {
      case 'rateau': return !j.accu ? ['Râtelier : rapportez ici un accumulateur'] : e.panne ? ['Trop tard : plus de courant'] : ['Brancher l’accumulateur (+' + K.ACCU.gain + ' %)', 'brancher'];
      case 'ecoutille': return [e.ecoutille ? 'Ouvrir l’écoutille' : 'Fermer l’écoutille', 'ecoutille'];
      case 'projG': return ['Éblouir les scaphandriers, à bâbord', 'projG', true];
      case 'projD': return ['Éclairer la coursive tribord', 'projD', true];
      case 'lampe': return [e.gene.cale ? (e.lampe ? 'Interrupteur sur arrêt (sans courant)' : 'Interrupteur sur marche (sans courant)') : e.lampe ? 'Couper la lampe' : 'Rallumer la lampe', 'lampe'];
      case 'pompe': return e.pompe ? ['Couper la pompe', 'pompe'] : e.eau <= 1 ? ['Pompe : la cabine est sèche'] : ['Lancer la pompe', 'pompe'];
      case 'vapeur': return e.bloquee ? ['La pression remonte…', null, false, e.pression / 100] : ['Lâcher la vapeur', 'vapeur', true, e.pression / 100];
      case 'moniteur': return ['S’asseoir au moniteur', 'moniteur'];
      case 'signal': return e.signal.panne ? ['Rétablir les caméras', 'marteau', false, e.signal.r, 'R', 'signal'] : ['Signal des caméras : correct'];
      case 'cloche': { if (!e.attente) return ['La veille est commencée']; const l = K.absents(e); return l.length ? ['Il manque ' + l.map((q) => (q.id === moi.id ? 'vous' : nomDe(q.id))).join(' et ') + ' : tout le monde doit être dans la cabine'] : ['Sonner la cloche et prendre la veille', 'cloche']; }
    }
    return ['']; 
  }
  let appui = false;
  // L'objet le plus proche du centre du regard, à portée de main.
  function viserObjet() {
    const e = etat(), j = fiche(), inv = $('invite'), ag = $('b-agir'); let mieux = null, note = 1;
    if (e && j && j.debout && !j.moniteur && !e.fin && !vis.attaque) {
      const O = camera.position, f = camera.getWorldDirection(V(0, 0, 0)), voir = (o, p) => {
        const dx = p.x - O.x, dy = p.y - O.y, dz = p.z - O.z, plat = Math.hypot(dx, dz); if (plat > o.portee) return;
        const l = dx * f.x + dy * f.y + dz * f.z; if (l < 0.05) return;
        const ec = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - l * l)), n = ec / (o.large + plat * 0.12) + plat * 0.05; if (n < note) { note = n; mieux = o; }
      };
      if (moi.tenu === 'projG' || moi.tenu === 'projD') mieux = moi.objet; // on peut regarder la porte tout en tenant le projecteur
      else if (moi.lecture) mieux = { id: 'fermer' }; else if (j.cache) mieux = { id: 'sortir' };
      else {
        const S0 = CA.SALLES[moi.esp];
        if (moi.esp === 'cabine') { for (const o of D.salles.cabine.objets) voir(o, o.p); }
        else {
          for (const a of e.accus) if (a.lieu === moi.lieu) { const p = S0.accus[a.i]; voir({ id: 'accu', accu: a.id, portee: 1.75, large: 0.4 }, V(p[0], p[1] + 0.15, p[2])); }
          for (const c of S0.cachettes) voir({ id: 'cachette', c, nom: c.nom, portee: 2, large: 0.75 }, V(c.x, 1.2, c.z));
          if (S0.oeuvre) { const p = S0.oeuvre.p; voir({ id: 'oeuvre', nom: S0.oeuvre.id, p: V(...p), portee: 1.9, large: 0.5 }, V(...p)); }
          if (feuilles[moi.esp] && feuilles[moi.esp].visible) voir({ id: 'page', portee: 1.8, large: 0.32 }, feuilles[moi.esp].position);
        }
        for (const q of e.joueurs) if (!q.debout && q.id !== moi.id && q.lieu === moi.lieu) voir({ id: 'aide', qui: q.id, releve: q.releve, portee: 1.7, large: 0.75 }, V(q.x, 0.4 + CA.sol(q.lieu, q.x, q.z), q.z));
      }
    }
    moi.vise = mieux; $('viseur').className = mieux ? 'vise' : ''; $('accueil').classList.toggle('cede', !!mieux && mieux.id === 'cloche'); // la fiche laisse voir la cloche
    const p = mieux ? proposition(mieux, e) : null, doigts = $('hud').classList.contains('doigt');
    inv.hidden = !p; ag.hidden = !p || !doigts;
    if (p) {
      ecrire(inv.firstElementChild, p[4] || 'E'); ecrire(inv.children[1], p[0] + (p[2] ? ' (maintenir)' : '')); inv.classList.toggle('non', !p[1]); inv.style.setProperty('--k', p[3] || 0);
      ecrire(ag, p[0]); ag.disabled = !p[1];
    }
    // ce que l'on tient se lâche si l'on s'éloigne ou si l'on regarde ailleurs trop loin
    if (moi.tenu === 'souffle') { if (!assis() || !e || e.panne || !(e.gene.cale || e.cam === 'bassin') || e.orgue.k >= 1 || fini1(j)) relacher(); } else if (moi.tenu) { const o = moi.tenu === 'aide' ? e && K.joueur(e, moi.aide) : moi.objet; const x = o && (o.p ? o.p.x : o.x), z = o && (o.p ? o.p.z : o.z); if (!o || !j || !j.debout || (moi.tenu === 'aide' && o.debout) || Math.hypot(x - moi.x, z - moi.z) > 2.1 || (moi.tenu === 'vapeur' && e.bloquee) || (moi.tenu === 'oeuvre' && (e.panne || moi.objet.nom !== (CA.SALLES[moi.esp].oeuvre || {}).id))) relacher(); }
  }
  function appuyer() {
    const e = etat(); if (ecran !== 'jeu' || !e || e.fin || vis.attaque || appui) return;
    if (assis()) { faire('asseoir', false); return; }
    const o = moi.vise; if (!o) return; const p = proposition(o, e), g = p[1];
    if (!g) { if (temps - vis.frappe > 1.2) Son.jouer('refus'); return; } // l'élan des derniers coups ne se fait pas gronder
    appui = true;
    if (g === 'ecoutille' || g === 'lampe' || g === 'pompe') { if (!faire('bascule', g)) Son.jouer('refus'); }
    else if (g === 'moniteur') { if (!faire('asseoir', true)) Son.jouer('refus'); }
    else if (g === 'marteau') { machine = 'objet'; cogner(p[5]); } else if (g === 'cloche') faire('sonner');
    else if (g === 'prendre') { if (!faire('prendre', o.accu)) Son.jouer('refus'); } else if (g === 'brancher') { if (!faire('brancher')) Son.jouer('refus'); }
    else if (g === 'cacher') { if (faire('cacher', true)) { Object.assign(moi, { x: o.c.x, z: o.c.z, abri: o.c }); viser(o.c.cap, 0); vis.noir = 0.1; Son.jouer('charniere', 0.5, 0); $('fente').hidden = false; } else Son.jouer('refus'); }
    else if (g === 'sortir') quitterCachette(true); else if (g === 'page') lirePage(moi.esp); else if (g === 'fermer') fermerPage();
    else if (g === 'aide') { moi.tenu = 'aide'; moi.aide = o.qui; faire('tenir', { aide: o.qui, projo: null, vapeur: false, oeuvre: null }); }
    else { moi.tenu = g; moi.objet = o; faire('tenir', { oeuvre: g === 'oeuvre' ? o.nom : null, projo: g === 'projG' ? 'g' : g === 'projD' ? 'd' : null, vapeur: g === 'vapeur', aide: null, souffle: false }); }
  }
  // --- marteler : la manivelle, l'ordinateur, les étoiles de mer ---
  // Un appui, un coup. Avec l'option « maintenir », on garde la touche et les coups partent
  // seuls. « machine » dit ce que l'on tient alors : 'objet', 'etoile' ou rien.
  let machine = null, relais = 0;
  function cogner(quoi, id) {
    if (!(quoi === 'etoile' ? faire('decoller', id) : faire('frapper', quoi))) return;
    vis.frappe = temps; vis.heurt = 1; relais = 0.15; if (!memo.doux) vis.secousse = Math.max(vis.secousse, quoi === 'gene' ? 0.16 : 0.07);
  }
  function majMarteau(dt) {
    const e = etat(), j = fiche(), m = $('mart'), doigts = $('hud').classList.contains('doigt'); let k = -1, x = innerWidth / 2, y = innerHeight / 2, cle = 'E', quoi = null, id, plusieurs = false;
    vis.heurt = Math.max(0, vis.heurt - dt * 7);
    if (e && j && ecran === 'jeu' && !e.fin && !vis.attaque && j.debout) {
      if (assis()) { const q = etoileEn(); if (q && q.t > 1.2 && q.reste > 0) { const O = objectif(), c = placeEtoile(q); quoi = 'etoile'; id = q.id; k = q.coups / K.MARTEAU.etoile; x = O.x + c.x * O.u; y = O.y - c.y * O.u; cle = 'X'; } }
      else if (moi.tenu === 'projG') { const l = e.equipe.filter((q) => q.ebloui > 0 && (q.lieu === 'porte' || q.lieu === 'babord')); if (l.length) { quoi = 'phare'; y = innerHeight * 0.76; plusieurs = l.length > 1; k = Math.max(...l.map((q) => q.ebloui)); } }
      else if (moi.vise) { const p = proposition(moi.vise, e); if (p[1] === 'marteau') { quoi = p[5]; k = p[3]; cle = p[4]; } }
    }
    if (memo.maintien && machine && quoi && (machine === 'etoile') === (quoi === 'etoile') && (relais -= dt) <= 0) cogner(quoi, id);
    if (m.hidden !== !quoi) m.hidden = !quoi; $('invite').classList.toggle('mart', !!quoi && quoi !== 'etoile'); $('invite').classList.toggle('tu', quoi === 'phare'); if (!quoi) return;
    m.style.left = x + 'px'; m.style.top = y + 'px'; m.style.setProperty('--h', vis.heurt.toFixed(2)); m.style.setProperty('--k', borne(k, 0, 1).toFixed(3)); const vif = j.elan > 0.55; m.classList.toggle('vif', vif || quoi === 'phare'); m.classList.toggle('doigt', doigts && quoi !== 'phare'); m.classList.toggle('phare', quoi === 'phare');
    ecrire(m.children[1], cle); ecrire(m.children[2], quoi === 'phare' ? 'Gardez la lumière sur ' + (plusieurs ? 'eux' : 'lui') : vif ? 'Plein élan !' : doigts ? (memo.maintien ? 'Gardez le doigt appuyé' : 'Touchez vite, plusieurs fois') : memo.maintien ? 'Maintenez' : 'Martelez');
  }
  function relacher() { appui = false; machine = null; if (!moi.tenu) return; moi.tenu = null; if (etat() && fiche()) faire('tenir', { projo: null, vapeur: false, aide: null, oeuvre: null, souffle: false }); }
  // L'orgue se remplit d'une seule façon : au moniteur, en gardant son bouton enfoncé.
  // Quand l'hôte a lâché pour nous (l'orgue est plein), on ne tient plus rien.
  const fini1 = (j) => !!j && !j.souffle && (S.fige.tenir || 0) < temps && temps - vis.soufT > (S.role === 'invite' ? 1.5 : 0.25); // un invité laisse à sa demande le temps d’arriver
  function souffler() { const e = etat(); if (moi.tenu || !e || e.fin || !assis() || !(e.gene.cale || e.cam === 'bassin') || !(e.niveaux.octave > 0) || e.orgue.k >= 0.995) return; vis.soufT = temps; moi.tenu = 'souffle'; faire('tenir', { souffle: true }); }
  function quitterCachette(moiMeme) { if (moiMeme) faire('cacher', false); $('fente').hidden = true; const c = moi.abri; moi.abri = null; if (c && c.devant) { moi.x = c.devant[0]; moi.z = c.devant[1]; } Son.jouer('charniere', 0.4, 0); }
  // Les pages du carnet perdu : une par salle, gardées d'une partie à l'autre.
  function lirePage(l) { const q = X.trouvailles[l]; if (!q) return; if (!memo.pages.includes(l)) { memo.pages.push(l); garder(); } moi.lecture = l; const f = $('lecture'); f.hidden = false; f.classList.toggle('cote', $('hud').classList.contains('doigt')); f.textContent = ''; for (const t of q) { const p = document.createElement('p'); p.textContent = t; f.append(p); } const n = document.createElement('small'); n.textContent = 'Page ' + memo.pages.length + ' sur ' + Object.keys(X.trouvailles).length; f.append(n); Son.jouer('papier'); }
  function fermerPage() { moi.lecture = null; $('lecture').hidden = true; }

  // --- marcher et regarder --------------------------------------------------------------
  const basculerTorche = () => { if (!dehorsMoi() && !cale()) return; moi.torche = !moi.torche; Son.jouer('levier'); };
  const touches = {}, manche = { x: 0, z: 0, id: null }; let doigt = null, capture = false, volontaire = false, echecs = 0, bord = { x: 0, y: 0 }, glisse = null;
  const viser = (y, p) => { vis.yaw = y; vis.pit = borne(p, -1.15, 1.2); };
  let doigtCourt = false, arretCourse = 0;
  function deplacer(dt) {
    const e = etat(), j = fiche(); if (!e || !j || e.fin || vis.attaque || j.moniteur) return;
    // le souffle : cinq secondes de course, sept pour le reprendre
    vis.souffle = borne(vis.souffle + (vis.court && vis.bal > 0.3 ? -dt / 5 : dt / 7), 0, 1); if (vis.souffle <= 0 && !vis.epuise) { vis.epuise = true; Son.jouer('essouffle', 0.8, 0); } if (vis.souffle > 0.35) vis.epuise = false; vis.court = false;
    if (!j.cache && moi.abri) quitterCachette(false);
    const s = memo.sens / 100; if (touches.tg || touches.td) viser(vis.yaw + ((touches.tg ? 1 : 0) - (touches.td ? 1 : 0)) * 2.2 * s * dt, vis.pit);
    if (!capture && !doigt && (bord.x || bord.y)) viser(vis.yaw - bord.x * 2.6 * s * dt, vis.pit - bord.y * 1.3 * s * dt); // souris non capturée : les bords font tourner la tête
    let x = (touches.d ? 1 : 0) - (touches.g ? 1 : 0) + manche.x, z = (touches.r ? 1 : 0) - (touches.a ? 1 : 0) + manche.z; const l = Math.hypot(x, z);
    if (l > 0.1) arretCourse = temps + 1.5; if (vis.epuise || temps > arretCourse) doigtCourt = false; // au doigt, la course s'arrête avec la marche
    if (!j.debout || l < 0.08) { vis.bal += (0 - vis.bal) * Math.min(1, dt * 8); return; }
    if (l > 1) { x /= l; z /= l; }
    if (j.cache || (moi.lecture && l > 0.3 && (fermerPage(), false))) { vis.bal += (0 - vis.bal) * Math.min(1, dt * 8); return; }
    vis.court = !!(touches.court || doigtCourt) && l > 0.4 && !vis.epuise && !moi.tenu;
    const de = dehorsMoi(), v = (vis.court ? COURSE : de ? PAS_DEHORS : VITESSE) * (1 - 0.42 * borne(profondeur(moi.lieu, moi.x, moi.z) / 0.9, 0, 1)) * (moi.tenu ? 0.3 : 1) * (j.accu ? 0.88 : 1) * dt, c = Math.cos(vis.yaw), n = Math.sin(vis.yaw), ax = moi.x, az = moi.z;
    moi.x += (x * c + z * n) * v; moi.z += (z * c - x * n) * v; buter(e); const lieu = CA.lieuDe(moi.esp, moi.x); if (lieu !== moi.lieu) { moi.lieu = lieu; annoncer(CA.NOMS[lieu]); if (lieu === 'cabine' || moi.tenu) relacher(); } const po = CA.franchie(moi.esp, moi.x, moi.z); if (po) { changerDeSalle(po); return; }
    const d = Math.hypot(moi.x - ax, moi.z - az), p = vis.pas; vis.pas += d * 1.35; vis.bal += (Math.min(1, d / Math.max(v, 1e-4)) - vis.bal) * Math.min(1, dt * 8);
    if (e.attente && vis.pas > 4) $('accueil').classList.add('court'); // le mot d'accueil se fait petit dès qu'on se promène
    if (Math.floor(vis.pas) !== Math.floor(p)) { Son.jouer('soi', vis.court ? 1.2 : 0.8); const pr = profondeur(moi.lieu, moi.x, moi.z); if (pr > 0.03) Son.jouer('plouf', 0.2 + borne(pr, 0, 0.7) + (vis.court ? 0.2 : 0), 0); }
  }
  function buter(e) {
    const ronds = [], T0 = D.salles.cabine.tabouret.position; if (moi.esp === 'cabine') ronds.push([T0.x, T0.z, 0.2]);
    for (const q of e.joueurs) if (q.id !== moi.id && q.debout && !q.cache && CA.espace(q.lieu) === moi.esp) ronds.push([q.x, q.z, 0.2]);
    CA.buter(moi.esp, moi, CORPS, { ferme: vis.porte > 0.3, ronds });
  }
  // On franchit un sas : un battement de noir, et l'on ressort de l'autre côté, tourné comme il faut.
  function changerDeSalle(p) {
    const a = CA.traverser(p, moi.x, moi.z), q = a.porte, d = a.tour, P = D.portes.find((o) => o.p === p), Q = D.portes.find((o) => o.p === q);
    relacher(); moi.esp = CA.espace(a.lieu); moi.lieu = a.lieu; moi.x = a.x; moi.z = a.z; vis.yaw += d; if (doigt) doigt.y += d; if (glisse) glisse.y += d; vis.haut += Q.y0 - P.y0; Q.but = 1; Q.regler(Math.max(P.k, 0.6));
    annoncer(CA.NOMS[a.lieu]); const e = etat(), j = fiche(); if (j) Object.assign(j, { x: moi.x, z: moi.z }); if (e && j && S.role !== 'invite') K.placer(e, moi.id, moi.lieu);
  }
  // Ce que l'on tient, au bord de l'image : la torche à droite, l'accumulateur devant soi.
  let torcheMain = null, sacMain = null;
  function mains(pied, t, dt) {
    const j = fiche(), ok = pied && !vis.attaque && j && j.debout; if (!torcheMain) return;
    torcheMain.visible = !!(ok && eclaire()); sacMain.visible = !!(ok && j.accu); const b = Math.sin(vis.pas * PI) * 0.012 * vis.bal, c = Math.cos(vis.pas * PI * 0.5) * 0.01 * vis.bal, co = vis.court ? 2 : 1;
    torcheMain.position.set(0.3 + c * co, -0.31 + b * co + Math.sin(t * 1.1) * 0.003, -0.52); sacMain.position.set(-Math.min(0.37, 0.34 * camera.aspect) - c * co, -0.57 + b * co, -0.8);
  }

  // La souris est capturée au clic ; si la page l'interdit, on regarde en la glissant.
  const vue = $('vue');
  function capturer() { if (capture || $('hud').classList.contains('doigt') || !vue.requestPointerLock || ecran !== 'jeu' || assis()) return; try { const p = vue.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { echecs++; } }
  function lacherSouris() { if (document.pointerLockElement) { volontaire = true; document.exitPointerLock(); } bord = { x: 0, y: 0 }; }
  let libere = -9999; document.addEventListener('pointerlockerror', () => { if (performance.now() - libere > 2000) echecs++; });
  document.addEventListener('pointerlockchange', () => {
    const oui = document.pointerLockElement === vue; if (oui) echecs = 0; else libere = performance.now();
    if (!oui && capture && !volontaire && ecran === 'jeu' && partie && !partie.aube && !vis.attaque) { capture = false; pause(); }
    capture = oui; volontaire = false; if (ecran === 'jeu') accueil();
  });
  const enDoigt = (o) => { if ($('hud').classList.contains('doigt') !== o) { $('hud').classList.toggle('doigt', o); accueil(); } };
  // Après un doigt, le navigateur imite une souris : on ignore ce faux mouvement.
  let touche = -9999; for (const n of ['pointerdown', 'pointerup']) addEventListener(n, (ev) => { if (ev.pointerType !== 'mouse') { touche = performance.now(); bord = { x: 0, y: 0 }; } }, true);
  addEventListener('mousemove', (ev) => {
    if (performance.now() - touche < 1000) return;
    vue.style.cursor = ecran === 'jeu' && partie && assis() && ev.target === vue && etoileEn(ev.clientX, ev.clientY) ? 'pointer' : '';
    if (ecran !== 'jeu' || !partie || assis() || vis.attaque) return;
    if (capture) { const s = 0.0022 * (memo.sens / 100); viser(vis.yaw - borne(ev.movementX, -260, 260) * s, vis.pit - borne(ev.movementY, -260, 260) * s); return; }
    if (glisse) { const s = 0.0042 * (memo.sens / 100); viser(glisse.y + (ev.clientX - glisse.x0) * s, glisse.p + (ev.clientY - glisse.y0) * s); if (Math.hypot(ev.clientX - glisse.x0, ev.clientY - glisse.y0) > 7) glisse.bouge = true; bord = { x: 0, y: 0 }; return; }
    if (Math.abs(ev.movementX) < 200) viser(vis.yaw - ev.movementX * 0.0022 * (memo.sens / 100), vis.pit - ev.movementY * 0.0022 * (memo.sens / 100)); // sans capture, le regard suit quand même
    const z = (v) => Math.sign(v) * Math.pow(Math.max(0, Math.abs(v) - 0.86) / 0.14, 1.4); bord = { x: z((ev.clientX / innerWidth) * 2 - 1), y: ev.target === vue ? z((ev.clientY / innerHeight) * 2 - 1) : 0 };
  });
  document.addEventListener('mouseleave', () => (bord = { x: 0, y: 0 }));
  vue.addEventListener('pointerdown', (ev) => {
    Son.demarrer(); if (partie && partie.aube) { if (vis.finale > 1.5) partie.passer(); return; }
    if (ecran === 'jeu' && partie && assis() && !vis.attaque && !ev.button) { const q = etoileEn(ev.clientX, ev.clientY); if (q) { ev.preventDefault(); decoller(q); } return; }
    if (ecran !== 'jeu' || !partie || assis()) return;
    if (ev.pointerType === 'mouse') {
      enDoigt(false); if (ev.button) return;
      if (capture) appuyer(); else { capturer(); glisse = { x0: ev.clientX, y0: ev.clientY, y: vis.yaw, p: vis.pit, t: temps }; }
      return;
    }
    enDoigt(true); ev.preventDefault();
    if (ev.clientX < innerWidth * 0.45 && manche.id === null) { manche.id = ev.pointerId; manche.x0 = ev.clientX; manche.y0 = ev.clientY; const m = $('manche'); m.hidden = false; m.style.left = ev.clientX + 'px'; m.style.top = ev.clientY + 'px'; m.firstElementChild.style.transform = ''; }
    else if (!doigt) doigt = { id: ev.pointerId, x0: ev.clientX, y0: ev.clientY, y: vis.yaw, p: vis.pit };
  });
  addEventListener('pointermove', (ev) => {
    if (ev.pointerId === manche.id) { let x = (ev.clientX - manche.x0) / 52, z = (ev.clientY - manche.y0) / 52; const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } manche.x = x; manche.z = z; $('manche').firstElementChild.style.transform = `translate(${x * 40}px,${z * 40}px)`; }
    else if (doigt && doigt.id === ev.pointerId) { const s = 0.0062 * (memo.sens / 100); viser(doigt.y - (ev.clientX - doigt.x0) * s, doigt.p - (ev.clientY - doigt.y0) * s); }
  });
  const leve = (ev) => {
    if (ev.pointerId === manche.id) { manche.id = null; manche.x = manche.z = 0; $('manche').hidden = true; } else if (doigt && doigt.id === ev.pointerId) doigt = null;
    else if (ev.pointerType === 'mouse') { const g = glisse; glisse = null; if (g && !g.bouge && !capture && echecs) { appuyer(); } relacher(); }
  };
  addEventListener('pointerup', leve); addEventListener('pointercancel', leve);
  { const b = $('b-agir'); b.addEventListener('pointerdown', (ev) => { ev.preventDefault(); Son.demarrer(); appuyer(); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, relacher); b.addEventListener('contextmenu', (ev) => ev.preventDefault()); }
  { const b = $('b-courir'); b.addEventListener('click', () => { doigtCourt = !doigtCourt && !vis.epuise; arretCourse = temps + 3; }); $('b-torche').addEventListener('click', basculerTorche); }
  vue.addEventListener('contextmenu', (ev) => ev.preventDefault());
  { const b = $('b-souffler'); b.addEventListener('pointerdown', (ev) => { if (ev.button) return; ev.preventDefault(); Son.demarrer(); try { b.setPointerCapture(ev.pointerId); } catch (_) { /* le doigt est déjà parti */ } souffler(); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, relacher); b.addEventListener('contextmenu', (ev) => ev.preventDefault()); }
  $('b-lever').addEventListener('click', () => { if (assis()) faire('asseoir', false); });

  // Touches physiques : ZQSD sur un clavier français, WASD ailleurs.
  const CODES = { KeyW: 'a', KeyS: 'r', KeyA: 'g', KeyD: 'd', ArrowUp: 'a', ArrowDown: 'r', ArrowLeft: 'tg', ArrowRight: 'td' };
  const saisie = (ev) => /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target && ev.target.tagName);
  addEventListener('keydown', (ev) => {
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const k = ev.key.toLowerCase(); if (ecran === 'jeu' || ecran === 'intro') Son.demarrer();
    if (k === 'escape') { if (ev.repeat) return; if (ecran === 'jeu') { if (assis()) faire('asseoir', false); else pause(); } else if (ecran === 'pause') reprendre(true); else if (ecran === 'carnet' || ecran === 'options') montrer(retour); else if (ecran === 'libre' || ecran === 'marees') retourMenu(); else if (ecran === 'coop') quitterSalon(); else if (ecran === 'vestiaire') quitterVestiaire(); else if (ecran === 'palmares') montrer('menu'); return; }
    if (saisie(ev)) return;
    if (carteVue() && (k === ' ' || k === 'enter')) { ev.preventDefault(); if (!ev.repeat) suite(); return; }
    if (ecran === 'intro' && (k === ' ' || k === 'enter')) { ev.preventDefault(); lancer(); return; }
    if (ecran !== 'jeu' || !partie) return;
    if (!capture && !ev.repeat && echecs < 4) capturer(); // la première touche de jeu reprend la souris
    if (partie.aube) { if ((k === ' ' || k === 'enter') && vis.finale > 1.5) partie.passer(); return; }
    if (assis()) {
      if (ev.repeat) return;
      if (k === 'x') { ev.preventDefault(); decoller(etoileEn()); }
      else if (k === ' ') ev.preventDefault(); // ni se lever ni appuyer sur un bouton par mégarde
      else if (k === 'e') { ev.preventDefault(); if (ev.target && ev.target.blur) ev.target.blur(); faire('asseoir', false); }
      else if (k === 'arrowright' || k === 'arrowdown') { ev.preventDefault(); camSuivante(1); } else if (k === 'arrowleft' || k === 'arrowup') { ev.preventDefault(); camSuivante(-1); }
      return;
    }
    const c = CODES[ev.code] || (k.startsWith('arrow') ? CODES['Arrow' + k[5].toUpperCase() + k.slice(6)] : null);
    if (c) { ev.preventDefault(); touches[c] = true; return; }
    if (ev.key === 'Shift') touches.court = true;
    if (k === 'f') { if (!ev.repeat) basculerTorche(); return; }
    if (k === 'e' || k === ' ' || k === 'enter') { ev.preventDefault(); if (!ev.repeat) appuyer(); }
    else if (k === 'r' && !ev.repeat && moi.vise && moi.vise.id === 'signal') { appuyer(); }
  });
  addEventListener('keyup', (ev) => { const k = ev.key.toLowerCase(), c = CODES[ev.code]; if (c) touches[c] = false; if (ev.key === 'Shift') touches.court = false; if (k === 'e' || k === ' ' || k === 'enter' || k === 'r') relacher(); if (k === 'x') machine = null; });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { machine = null; });
  // au doigt, l'anneau se touche aussi
  $('mart').addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); if (assis()) decoller(etoileEn(ev.clientX, ev.clientY) || etoileEn()); else appuyer(); });
  for (const n of ['pointerup', 'pointercancel']) $('mart').addEventListener(n, relacher);
  const toutLacher = () => { for (const k in touches) touches[k] = false; manche.id = null; manche.x = manche.z = 0; $('manche').hidden = true; doigt = glisse = null; doigtCourt = false; bord = { x: 0, y: 0 }; relacher(); };
  addEventListener('blur', toutLacher);

  function pause() { const e = etat(); if (!e || e.fin || vis.attaque) return; toutLacher(); $('p-coop').hidden = !S.role; $('p-coop').textContent = S.role ? 'La veille continue pendant la pause.' + (S.code ? ' Code de la partie : ' + S.code : '') : ''; $('p-menu').textContent = S.role === 'hote' ? 'Arrêter cette marée' : S.role ? 'Quitter la partie' : 'Quitter vers le menu'; montrer('pause'); if (!S.role) Son.pause(true); }
  // Par la touche Échap, on ne redemande pas la souris tout de suite : le navigateur la
  // rendrait au relâchement de cette même touche, et la pause reviendrait aussitôt.
  function reprendre(parEchap) { Son.pause(false); montrer('jeu'); accueil(); majMoniteur(); if (parEchap !== true) capturer(); }

  // Le mot d'accueil, tant que la cloche n'a pas sonné.
  function accueil() {
    const e = etat(), a = $('accueil'); a.hidden = !(e && e.attente); if (a.hidden) return;
    $('ac-touches').textContent = $('hud').classList.contains('doigt') ? 'Pouce gauche : marcher. Pouce droit : regarder. Un bouton apparaît devant chaque objet.' : (capture ? '' : 'Cliquez dans l’image pour regarder à la souris. ') + 'ZQSD (ou WASD) : marcher. Maj : courir. F : torche, dehors. E ou clic : utiliser ce que vous visez (à marteler sur le générateur et l’ordinateur). Échap : pause.';
    $('ac-tous').hidden = !S.role;
    const c = $('ac-code'); c.hidden = !(S.role === 'hote' && S.code); c.textContent = ''; if (!c.hidden) { const s = document.createElement('strong'); s.textContent = S.code; c.append('Code pour vous rejoindre : ', s); }
  }

  // --- à plusieurs ----------------------------------------------------------------------
  // role : null (seul), 'hote' ou 'invite'. membres : [{ id, qui, surnom, L }].
  const S = { role: null, H: null, L: null, code: null, membres: [], suite: 1, fige: {}, envoi: 0, rang: 0, recu: 0, manuel: null };
  const net = (t) => String(t || '').replace(/[^\p{L}\p{N} '’._-]/gu, '').trim().slice(0, 20);
  const fini = (x) => typeof x === 'number' && isFinite(x);
  const diffuser = (m, vite) => { if (S.role === 'hote') for (const q of S.membres) if (q.L) q.L.envoyer(m, vite); };
  const liste = () => S.membres.map((m) => ({ id: m.id, qui: m.qui, surnom: m.surnom }));
  const presenter = () => { diffuser({ t: 'equipe', l: liste() }); baptiser(); salon(); };
  function baptiser() { for (const m of S.membres) if (gard[m.qui]) gard[m.qui].nommer(m.surnom); equipeVue = ''; }
  // Chacun son gardien : si le vôtre est pris, vous recevez le premier libre.
  const libre = (qui) => { const pris = S.membres.map((m) => m.qui); return GA.EQUIPAGE[qui] && Object.prototype.hasOwnProperty.call(GA.EQUIPAGE, qui) && !pris.includes(qui) ? qui : GA.ORDRE.find((q) => !pris.includes(q)); };
  const dire = (t, mal) => { const p = $('co-etat'); p.textContent = t || ''; p.className = mal ? 'mal' : ''; };

  function synchroniser(dt) {
    if (!S.role || (S.envoi -= dt) > 0) return; S.envoi = 0.075; const e = partie.etat, j = K.joueur(e, moi.id);
    if (S.role === 'hote') diffuser({ t: 'etat', num: partie.num, n: ++S.rang, e: K.photo(e), a: act.photo() }, true);
    else if (j) S.L.envoyer({ t: 'moi', num: partie.num, x: moi.x, z: moi.z, y: vis.yaw, p: vis.pit, f: !!j.face, l: moi.lieu, o: !!moi.torche }, true);
  }

  // --- côté hôte
  function devenirHote() {
    S.role = 'hote'; S.membres = [{ id: 0, qui: memo.qui, surnom: net(memo.surnom) }]; moi.id = 0; S.suite = 1;
    S.H = Reseau.heberger({ code(c) { if (c) S.code = c; dire(c ? '' : 'Le service de rendez-vous a coupé, on le rappelle…', !c); salon(); accueil(); }, arrive: accueillirInvite });
  }
  function accueillirInvite(L) {
    let m = null;
    L.surFerme = () => { if (!m) return; S.membres = S.membres.filter((q) => q !== m); const n = m.surnom || GA.EQUIPAGE[m.qui].nom; if (partie) { K.retirer(partie.etat, m.id); alerte(n + ' a quitté la partie'); } presenter(); };
    L.surMessage = (d) => {
      if (!m) {
        if (d.t !== 'bonjour') return;
        if (d.v !== VERSION || S.membres.length >= K.MAXI) { L.envoyer({ t: 'refus', m: d.v !== VERSION ? 'version' : 'plein' }); setTimeout(() => L.fermer(), 800); return; }
        m = { id: S.suite++, qui: libre(d.qui), surnom: net(d.surnom), L }; S.membres.push(m);
        if (partie) K.ajouter(partie.etat, { id: m.id, nom: m.qui });
        L.envoyer({ t: 'bienvenue', id: m.id, l: liste() }); presenter();
        if (partie && !partie.etat.fin && !partie.aube) L.envoyer(annonce(true));
        S.manuel = null; if ($('co-manuel').open) setTimeout(preparerManuel, 50); $('co-m-sort').value = $('co-m-entre').value = ''; Son.jouer('releve', 0.7, 0); if (partie) alerte((m.surnom || GA.EQUIPAGE[m.qui].nom) + ' entre dans la cabine');
        return;
      }
      // rien de ce qui arrive n'est cru sur parole : types, bornes et gestes connus seulement
      const e = etat(); if (!e || e.fin || d.num !== partie.num) return; const j = K.joueur(e, m.id); if (!j) return;
      if (d.t === 'moi') { if ([d.x, d.z, d.y, d.p].every(fini) && Object.prototype.hasOwnProperty.call(CA.NOMS, d.l)) { if (d.l !== j.lieu && j.debout) K.placer(e, m.id, d.l); if (j.lieu === d.l) [j.x, j.z] = CA.borner(d.l, d.x, d.z); j.torche = !!d.o; j.yaw = d.y % (2 * PI); j.pit = borne(d.p, -1.3, 1.3); j.face = !!d.f; } }
      else if (d.t === 'fait' && Object.prototype.hasOwnProperty.call(GESTES, d.a)) { let q = d.q; if (d.a === 'tenir') q = q && typeof q === 'object' ? { projo: q.projo === 'g' || q.projo === 'd' ? q.projo : null, vapeur: !!q.vapeur, aide: Number.isInteger(q.aide) ? q.aide : null, oeuvre: typeof q.oeuvre === 'string' ? q.oeuvre : null, souffle: q.souffle === true } : {}; GESTES[d.a](e, m.id, q); }
    };
  }

  // --- côté invité
  function devenirInvite(L) {
    let pret = false; S.role = 'invite'; S.L = L; S.code = null; S.membres = []; S.recu = 0;
    L.surFerme = () => { if (S.L !== L) return; const m = S.motif; quitterReseau(); if (partie) { Son.silence(); Son.pause(false); } partie = null; vis.attaque = null; vis.finale = null; ouvrirSalon(); dire(m || 'La liaison avec l’hôte est coupée.', true); };
    L.surMessage = (d) => {
      if (d.t === 'refus') { S.motif = Reseau.erreur(new Error(d.m)); return; }
      if (d.t === 'bienvenue' && fini(d.id)) { moi.id = d.id; pret = true; }
      if ((d.t === 'bienvenue' || d.t === 'equipe') && Array.isArray(d.l)) { S.membres = d.l.slice(0, K.MAXI).filter((m) => m && fini(m.id) && Object.prototype.hasOwnProperty.call(GA.EQUIPAGE, m.qui)).map((m) => ({ id: m.id, qui: m.qui, surnom: net(m.surnom) })); baptiser(); dire(''); salon(); return; }
      if (!pret) return;
      if (d.t === 'partie') { const nuit = borne(d.nuit | 0, 1, 6), niveaux = d.niveaux && typeof d.niveaux === 'object' ? d.niveaux : undefined, n = { nuit, niveaux, num: d.num, etat: K.create({ nuit, attente: true, joueurs: [] }) }; S.recu = 0; S.fige = {}; fondre(n.etat, d.e); installer(n, d.direct); return; }
      if (d.t === 'choix') { if (partie) { partie = null; Son.silence(); Son.pause(false); vis.attaque = null; vis.finale = null; } ouvrirSalon(); return; }
      if (!partie || d.num !== partie.num) return;
      if (d.t === 'etat' && d.n > S.recu) { S.recu = d.n; if (!partie.etat.fin) { fondre(partie.etat, d.e); act.recevoir(d.a); } }
      else if (d.t === 'ev' && Array.isArray(d.l)) for (const ev of d.l) if (ev && typeof ev.type === 'string' && partie) evenement(ev, partie.etat);
    };
    L.envoyer({ t: 'bonjour', v: VERSION, qui: memo.qui, surnom: net(memo.surnom) });
  }
  // Fond l'état de l'hôte dans le nôtre, sauf les gestes qu'on vient de faire.
  function fondre(e, r) {
    if (!r || typeof r !== 'object') return; const g = (k) => (S.fige[k] || 0) > temps, tours = e.oeuvres.gene, relance = e.signal.r;
    for (const k in e) {
      if (k === 'rnd' || k === 'fin' || k === 'joueurs' || (k === 'accus' && (g('prendre') || !Array.isArray(r[k]))) || r[k] === undefined || typeof r[k] !== typeof e[k] || g(k)) continue;
      if (k === 'cam' && !Object.prototype.hasOwnProperty.call(K.SALLES, r.cam)) continue;
      if (k === 'etoiles') { if (Array.isArray(r.etoiles.l)) e.etoiles = { proch: 9, l: r.etoiles.l.slice(0, K.ETOILES.maxi).filter((q) => q && [q.id, q.x, q.y, q.r, q.a, q.t, q.reste, q.coups, q.sorte].every(fini)) }; continue; }
      e[k] = r[k];
    }
    // on martèle : nos derniers coups ne sont pas encore revenus de l'hôte, l'anneau ne recule pas
    if (g('frapper')) { if (K.utile(e, 'gene')) e.oeuvres.gene = Math.max(e.oeuvres.gene, tours); if (e.signal.panne) e.signal.r = Math.max(e.signal.r || 0, relance || 0); }
    if (!Array.isArray(r.joueurs)) return; const vieux = K.joueur(e, moi.id);
    e.joueurs = r.joueurs.slice(0, K.MAXI).filter((j) => j && fini(j.id) && fini(j.x) && fini(j.z) && fini(j.yaw) && Object.prototype.hasOwnProperty.call(CA.NOMS, j.lieu));
    const j = K.joueur(e, moi.id); if (j && vieux) { if (g('asseoir')) j.moniteur = vieux.moniteur; if (g('tenir')) { j.projo = vieux.projo; j.vapeur = vieux.vapeur; j.aide = vieux.aide; j.oeuvre = vieux.oeuvre; j.souffle = vieux.souffle; } if (g('cacher')) j.cache = vieux.cache; if (g('prendre') || g('brancher')) j.accu = vieux.accu; }
  }

  // --- salon
  function quitterReseau() { const { H, L } = S; Object.assign(S, { role: null, H: null, L: null, code: null, membres: [], fige: {}, manuel: null, motif: null }); moi.id = 0; if (H) { H.fermer(); } if (L) L.fermer(); }
  function ouvrirSalon() { Son.niveau('menu', 0.5, 1.2); Son.niveau('mer', 0.3, 1); vis.noir = 0; montrer('coop'); salon(); }
  function salon() {
    const mien = (S.role && (S.membres.find((m) => m.id === moi.id) || {}).qui) || memo.qui, x = GA.EQUIPAGE[mien] || GA.EQUIPAGE.yann;
    $('co-moi').style.setProperty('--c', x.couleur); $('co-moi').firstElementChild.textContent = x.nom; $('co-moi').lastElementChild.textContent = x.metier; $('co-changer').hidden = !!S.role;
    const n = $('co-nom'); if (document.activeElement !== n) n.value = memo.surnom; n.disabled = !!S.role; n.hidden = $('co-l-nom').hidden = !!memo.enligne;
    $('co-choix').hidden = !!S.role; $('co-salon').hidden = !S.role; $('co-marees').parentNode.hidden = S.role !== 'hote'; $('co-menu').textContent = S.role === 'hote' ? 'Fermer la partie' : S.role ? 'Quitter la partie' : 'Menu';
    const t = $('co-grand'); t.textContent = '';
    if (S.role === 'hote') { if (S.code) { const s = document.createElement('strong'); s.textContent = S.code; t.append('Donnez ce code à vos amis :', s); } else t.textContent = 'Partie ouverte sans code court. Utilisez les codes à copier.'; }
    else if (S.role) t.textContent = 'Vous êtes reliés. L’hôte choisit la marée, la partie s’ouvrira toute seule.';
    const l = $('co-liste'); l.textContent = ''; for (const m of S.membres) { const li = document.createElement('li'); li.style.setProperty('--c', GA.EQUIPAGE[m.qui].couleur); li.textContent = (m.surnom || GA.EQUIPAGE[m.qui].nom) + (m.id === moi.id ? ' (vous)' : ''); l.append(li); }
    const d = $('co-manuel'); d.hidden = S.role === 'invite';
    $('co-m-texte').textContent = S.role === 'hote' ? 'Vous invitez : envoyez votre code à une seule personne. Elle vous renvoie le sien : collez-le à droite. Recommencez pour chaque ami.' : 'On vous invite : collez à droite le code reçu et validez. Renvoyez ensuite à l’hôte celui qui apparaît à gauche. Pour inviter, ouvrez d’abord une partie.';
  }
  // Le vestiaire : on choisit son gardien et son surnom, seul ou avant de se relier.
  let retourV = 'menu';
  function vestiaire(d) { if (d) retourV = d; vis.noir = 0; casiers(); const n = $('ve-nom'); if (document.activeElement !== n) n.value = memo.surnom; n.parentNode.hidden = !!memo.enligne; gard[memo.qui].neuf(); vis.glace = temps; montrer('vestiaire'); }
  function casiers() {
    const g = $('ve-gardiens'); $('ve-mot').textContent = GA.EQUIPAGE[memo.qui].mot;
    if (!g.firstChild) for (const q of GA.ORDRE) { const x = GA.EQUIPAGE[q], b = poser('button', '', x.nom, g); b.type = 'button'; b.dataset.q = q; b.setAttribute('role', 'radio'); b.style.setProperty('--c', x.couleur); poser('small', '', x.metier, b); b.addEventListener('click', () => { if (memo.qui === q) return; memo.qui = q; garder(); Son.demarrer(); Son.jouer('charniere', 0.3, 0); gard[q].neuf(); vis.glace = temps; casiers(); }); }
    for (const b of g.children) b.setAttribute('aria-checked', b.dataset.q === memo.qui);
  }
  const quitterVestiaire = () => (retourV === 'coop' ? ouvrirSalon() : montrer('menu'));
  async function preparerManuel() { if (S.role !== 'hote' || S.manuel || S.prepare) return; const H = S.H; S.prepare = true; dire('Préparation du code…'); try { const m = await S.H.offreManuelle(); if (S.H !== H) { m.abandonner(); return; } S.manuel = m; $('co-m-sort').value = m.texte; dire(''); } catch (e) { dire(Reseau.erreur(e), true); } finally { S.prepare = false; } }
  async function ouvrirPartie() {
    if (S.role) return; if (!Reseau.possible()) { dire(Reseau.erreur(new Error('webrtc')), true); return; }
    devenirHote(); const H = S.H; salon(); dire('On demande un code…');
    try { await H.ouvrir(); } catch (e) { if (S.H !== H) return; dire(Reseau.erreur(e), true); $('co-manuel').open = true; preparerManuel(); }
    if (S.H === H && $('co-manuel').open) preparerManuel();
  }
  let enCours = false;
  async function rejoindre() {
    if (S.role || enCours) return; enCours = true; $('co-entrer').disabled = true; dire('On cherche la cabine…');
    try { const L = await Reseau.rejoindre($('co-code').value); if (ecran !== 'coop' || S.role) L.fermer(); else { devenirInvite(L); dire('Relié. On vous présente à l’équipe…'); salon(); } } catch (e) { dire(Reseau.erreur(e), true); if (e.message === 'injoignable') $('co-manuel').open = true; }
    enCours = false; $('co-entrer').disabled = false;
  }
  async function validerManuel() {
    const t = $('co-m-entre').value; if (!t.trim()) return;
    try {
      if (S.role === 'hote') { if (!S.manuel) return; dire('On relie vos deux jeux…'); const m = S.manuel; await m.accepter(t); setTimeout(() => { if (S.manuel === m) { dire(Reseau.erreur(new Error('bloque')), true); S.manuel = null; m.abandonner(); preparerManuel(); } }, 16000); }
      else { dire('Préparation de votre réponse…'); const r = await Reseau.repondreManuel(t); $('co-m-sort').value = r.texte; dire('Envoyez le code de gauche à l’hôte. La liaison se fera dès que l’hôte l’aura collé.'); const L = await r.ouvert; if (S.role || ecran !== 'coop') { L.fermer(); return; } devenirInvite(L); salon(); }
    } catch (e) { dire(Reseau.erreur(e), true); }
  }
  function quitterSalon() { quitterReseau(); dire(''); $('co-m-sort').value = $('co-m-entre').value = ''; menu(); }
  // Fin de marée : l'hôte choisit la suite, les invités attendent.
  function roles() { const inv = S.role === 'invite'; document.querySelectorAll('.patience').forEach((p) => (p.hidden = !inv)); $('d-encore').hidden = inv; if (inv) $('g-suite').hidden = true; const t = S.role === 'hote' ? 'Choisir une autre marée' : inv ? 'Quitter la partie' : 'Menu'; $('d-menu').textContent = $('g-menu').textContent = t; }
  function retourMenu() {
    if (S.role === 'hote') { partie = null; Son.pause(false); Son.silence(); vis.attaque = null; vis.finale = null; vis.sol = 0; vis.gvit = 0; diffuser({ t: 'choix' }); ouvrirSalon(); }
    else { if (S.role) quitterReseau(); menu(); }
  }
  // Page cachée : seul, la veille se met en pause ; l'hôte, lui, continue pour les autres.
  let horloge = 0;
  document.addEventListener('visibilitychange', () => { horloge = performance.now(); if (document.hidden && ecran === 'jeu' && !S.role) pause(); if (document.hidden) toutLacher(); });
  setInterval(() => { if (!document.hidden || S.role !== 'hote' || !enJeu()) return; const t = performance.now(); let r = borne((t - horloge) / 1000, 0, 3); horloge = t; while (r > 0 && enJeu()) { const d = Math.min(r, 0.05); temps += d; jouer(d); r -= 0.05; } }, 120);
  addEventListener('pagehide', () => quitterReseau());

  const NOMS = { galerie: 'Les scaphandriers', vive: 'La Vive', lison: 'Lison', coquette: 'Coquette', gelee: 'Dame Gelée', octave: 'Octave' }, REGLAGES = Object.assign({}, NOMS, { gene: 'Pannes du générateur', etoile: 'Étoiles de mer' });
  // --- menus -----------------------------------------------------------------------
  function menu() {
    partie = null; Son.pause(false); Son.silence(); Son.niveau('menu', 0.6, 1.2); Son.niveau('mer', 0.3, 1);
    vis.attaque = null; vis.gvit = 0; vis.noir = 0; vis.sous = 0; vis.sol = 0; D.fissures(0); D.salles.cabine.rouler(0); vis.porte = 0; vis.finale = null; D.salles.cabine.barreaux.visible = true;
    $('m-continuer').textContent = 'Jouer la marée ' + memo.nuit;
    montrer('menu');
  }
  // La marée libre se règle seul, ou par l'hôte pour toute l'équipe.
  function libreMenu() { $('l-menu').textContent = S.role ? 'Retour au salon' : 'Menu'; $('l-coop').hidden = !S.role; $('l-go').textContent = S.role ? 'Lancer pour toute l’équipe' : 'Prendre la veille'; montrer('libre'); }
  // Toutes les marées sont ouvertes, dans n'importe quel ordre.
  function marees() {
    const l = $('liste-marees'); l.textContent = ''; $('s-menu').textContent = S.role ? 'Retour au salon' : 'Menu';
    X.marees.forEach(([titre, texte], i) => {
      const n = i + 1, b = document.createElement('button'), q = K.NUITS[i], qui = Object.keys(NOMS).filter((k) => q[k] > 0).map((k) => NOMS[k]);
      b.type = 'button'; b.className = 'maree'; for (const [balise, contenu] of [['b', n], ['strong', titre], ['span', texte], ['i', (memo.faites.includes(n) ? 'Tenue · ' : '') + (qui.length === Object.keys(NOMS).length ? 'Tout le monde' : qui.join(', '))]]) { const x = document.createElement(balise); x.textContent = contenu; b.append(x); }
      b.addEventListener('click', () => { Son.demarrer(); Son.jouer('clic'); memo.nuit = n; garder(); commencer(n); }); l.append(b);
    });
    montrer('marees');
  }
  function carnet(d) {
    retour = d; const c = $('carnet'); c.textContent = '';
    for (const [, nom, txt, conseil] of X.carnet) { const a = document.createElement('article'), h = document.createElement('h3'), p = document.createElement('p'), q = document.createElement('p'); h.textContent = nom; p.textContent = txt; q.textContent = conseil; a.append(h, p, q); c.append(a); }
    const a = document.createElement('article'), h = document.createElement('h3'), p = document.createElement('p'); h.textContent = 'Commandes'; p.textContent = 'ZQSD (WASD) ou flèches haut et bas : marcher. Souris ou flèches gauche et droite : regarder. Maj : courir. F : torche, hors de la cabine ou générateur calé. E ou clic : utiliser l’objet visé, à maintenir pour les projecteurs, la vapeur, les commandes des salles et relever quelqu’un. R : la touche de l’ordinateur. Au moniteur : clic sur le plan ou flèches pour changer de caméra, E pour se lever, bouton de l’orgue à garder enfoncé (caméra du bassin), X ou clics répétés pour décoller une étoile de mer. Échap : pause. Sur téléphone : pouce gauche pour marcher, pouce droit pour regarder.'; a.append(h, p); p.style.cssText = 'color:inherit;font-weight:400'; c.append(a);
    { const b = document.createElement('article'), t = document.createElement('h3'), l = Object.keys(X.trouvailles); t.textContent = 'Pages retrouvées : ' + memo.pages.length + ' sur ' + l.length; b.append(t); for (const k of l) { const q = document.createElement('p'); q.className = 'trouvee'; q.textContent = memo.pages.includes(k) ? X.trouvailles[k].join(' ') : 'Il en manque une ' + OU[k] + '.'; b.append(q); } c.append(b); }
    const k = $('credits'); if (!k.firstChild) {
      const ligne = (t, u, r) => { const x = document.createElement('p'); if (u) { const l = document.createElement('a'); l.href = u; l.target = '_blank'; l.rel = 'noopener noreferrer'; l.textContent = t; x.append(l, r); } else x.textContent = t; k.append(x); };
      ligne('Tous ces modèles ont été modifiés pour le jeu : allégés, retexturés, articulés, assemblés.');
      for (const [t, au, li, id] of X.credits) ligne(t, 'https://sketchfab.com/3d-models/' + id, ', par ' + au + ' (' + li + ')');
      ligne('Poly Haven', 'https://polyhaven.com', ' : téléviseur, tabouret, lampes, bureau, bottes, gilet, outils, thermos, bidon, caisse, bouée, bancs, caisse enregistreuse, horloge, maquette de navire, bronzes, coquillage, valises, poubelle, fauteuil roulant, rayonnages, chariot, étau, perceuse, escabeau, compresseur, armoire électrique, plafonniers, lance, tonneaux, torche, rochers, coffre, canon, pneus et photographies de surfaces (CC0)');
      ligne('CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/deed.fr', ' : réutilisation permise en citant l’auteur');
    }
    montrer('carnet');
  }
  function options(d) { retour = d; $('o-volume').value = memo.volume; $('o-sens').value = memo.sens; $('o-qualite').value = memo.qualite; $('o-doux').checked = memo.doux; $('o-maintien').checked = memo.maintien; $('o-radio').checked = memo.radio; montrer('options'); }
  const clic = (id, f) => $(id).addEventListener('click', () => { Son.demarrer(); Son.volume(memo.volume / 100); Son.jouer('clic'); f(); });
  clic('m-continuer', () => commencer(memo.nuit)); clic('m-marees', marees); clic('s-menu', () => (S.role ? ouvrirSalon() : menu())); clic('m-libre', libreMenu); clic('co-libre', libreMenu); clic('s-libre', libreMenu);
  clic('m-coop', () => { dire(''); ouvrirSalon(); }); clic('co-ouvrir', ouvrirPartie); clic('co-entrer', rejoindre); clic('co-marees', marees); clic('co-menu', quitterSalon); clic('co-m-valider', validerManuel);
  $('co-code').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') rejoindre(); }); for (const i of ['co-nom', 've-nom']) $(i).addEventListener('input', (ev) => { memo.surnom = net(ev.target.value); garder(); });
  clic('m-vestiaire', () => vestiaire('menu')); clic('co-changer', () => vestiaire('coop')); clic('ve-ok', quitterVestiaire); clic('m-palmares', () => palmares(memo.classement.reduce((a, q) => (q.d > a.d ? q : a), { m: 1, d: 0 }).m)); clic('pa-menu', () => montrer('menu')); $('pa-tri').addEventListener('change', () => palmares()); clic('pa-ici', () => { pal.ligne = false; palmares(); }); clic('pa-tous', () => { pal.ligne = true; cx.sur = false; palmares(); }); clic('pa-entrer', () => { sansLigne = false; montrer('menu'); }); clic('pa-quitter', () => { cx.neuf = false; sortir(); }); clic('pa-effacer', effacer);
  clic('cx-autre', () => { cx.neuf = !cx.neuf; gronder('cx-erreur'); connexion(); }); clic('cx-sans', () => { sansLigne = true; montrer('menu'); }); clic('cx-voir', () => { const c = $('cx-code'), v = c.type === 'password'; c.type = v ? 'text' : 'password'; $('cx-voir').textContent = v ? 'Cacher' : 'Afficher'; $('cx-voir').setAttribute('aria-pressed', v); });
  $('cx-form').addEventListener('submit', (ev) => { ev.preventDefault(); valider(); }); if (EL.adresse && memo.enligne) envoyer().catch(() => 0); $('ve-nom').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') quitterVestiaire(); }); $('co-manuel').addEventListener('toggle', () => $('co-manuel').open && preparerManuel());
  clic('co-m-copier', () => { const t = $('co-m-sort'); t.select(); const ok = () => dire('Code copié. Collez-le dans un message.'); try { navigator.clipboard.writeText(t.value).then(ok, () => { document.execCommand('copy'); ok(); }); } catch (e) { document.execCommand('copy'); ok(); } });
  clic('m-carnet', () => carnet('menu')); clic('m-options', () => options('menu')); clic('p-reprendre', () => reprendre()); clic('p-carnet', () => carnet('pause')); clic('p-options', () => options('pause')); clic('p-menu', retourMenu);
  clic('d-suite', suite); clic('d-encore', () => commencer(partie.nuit, partie.niveaux, true)); clic('d-menu', retourMenu); clic('g-suite', () => commencer(partie.nuit + 1)); clic('g-menu', retourMenu); clic('b-pause', pause); clic('l-menu', () => (S.role ? ouvrirSalon() : menu())); clic('r-couper', () => { if (partie) partie.radio = []; cacherRadio(); });
  document.querySelectorAll('.retour').forEach((b) => b.addEventListener('click', () => { if (retour === 'pause' && !partie) retourMenu(); else montrer(retour); }));
  $('e-intro').addEventListener('click', () => { if (ecran === 'intro') { lancer(); capturer(); } });
  $('o-volume').addEventListener('input', (e) => { memo.volume = +e.target.value; Son.volume(memo.volume / 100); garder(); }); $('o-sens').addEventListener('input', (e) => { memo.sens = +e.target.value; garder(); });
  $('o-qualite').addEventListener('change', (e) => { memo.qualite = e.target.value; echelle = 1; garder(); taille(); }); $('o-doux').addEventListener('change', (e) => { memo.doux = e.target.checked; Son.doux(memo.doux); garder(); }); $('o-maintien').addEventListener('change', (e) => { memo.maintien = e.target.checked; garder(); }); $('o-radio').addEventListener('change', (e) => { memo.radio = e.target.checked; garder(); });
  $('o-plein').addEventListener('click', () => { const d = document; try { const p = d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* refusé */ } });
  $('l-reglages').innerHTML = Object.keys(REGLAGES).map((k) => `<label for="l-${k}">${REGLAGES[k]} <output id="v-${k}">10</output></label><input id="l-${k}" type="range" min="0" max="20" value="10">`).join('');
  Object.keys(REGLAGES).forEach((k) => $('l-' + k).addEventListener('input', (e) => ($('v-' + k).textContent = e.target.value)));
  clic('l-go', () => { perso = {}; Object.keys(REGLAGES).forEach((k) => (perso[k] = +$('l-' + k).value)); perso.eau = 1.05; memo.libre = Object.assign({}, perso); garder(); commencer(5, perso); });
  if (memo.libre && typeof memo.libre === 'object') Object.keys(REGLAGES).forEach((k) => { const v = memo.libre[k]; if (fini(v)) $('l-' + k).value = $('v-' + k).textContent = borne(Math.round(v), 0, 20); });

  // --- démarrage ---------------------------------------------------------------------
  // Un gardien n'est monté que lorsqu'il sert : dix corps d'un coup pèseraient pour rien.
  const gard = {};
  for (const q of GA.ORDRE) Object.defineProperty(gard, q, { configurable: true, enumerable: false, get() { const g = GA.creer(q); Object.defineProperty(gard, q, { value: g, enumerable: true }); g.objet.visible = false; scene.add(g.objet); reflechir(g.objet); return g; } });
  async function demarrer() {
    const pas = (k, t) => { $('ch-barre').style.transform = `scaleX(${k})`; if (t) $('ch-texte').textContent = t; return new Promise((r) => setTimeout(r, 0)); };
    await pas(0.02);
    if (document.fonts) { try { await Promise.all(['40px Limelight', '600 20px Barlow', '20px Kalam'].map((f) => document.fonts.load(f))); } catch (e) { /* polices de secours */ } }
    try { preparerRendu(); } catch (e) { console.error(e); $('ch-texte').textContent = 'Votre navigateur n’a pas pu ouvrir la 3D (WebGL). Dans Firefox, activez l’accélération matérielle dans les paramètres, puis rechargez la page.'; return; }
    await Modeles.preparer((k) => { $('ch-barre').style.transform = `scaleX(${0.05 + k * 0.4})`; });
    await Tex.preparer((k) => { $('ch-barre').style.transform = `scaleX(${0.45 + k * 0.2})`; });
    await pas(0.68, 'On réveille les pensionnaires…');
    // moins de triangles sur un téléphone ou en qualité basse : les formes restent, les détails s'allègent
    Pieces.reglage.leger = memo.qualite === 'basse' || (memo.qualite !== 'haute' && matchMedia('(pointer: coarse)').matches);
    D = Decors.creer(scene);
    await pas(0.76);
    for (const q of EQUIPE) bet[q] = Creatures.scaphandre({ qui: q }); bet.vive = Creatures.vive(); bet.lison = Creatures.baudroie(); bet.coquette = Creatures.crabe(); bet.gelee = Creatures.meduse(); bet.octave = Creatures.pieuvre(); collees = [0, 1, 2, 3].map(() => { const o = Creatures.etoile(); o.objet.visible = false; o.objet.traverse((q) => { q.castShadow = q.receiveShadow = false; }); camera.add(o.objet); return Object.assign(o, { id: null }); });
    for (const k in bet) scene.add(bet[k].objet);
    gard[memo.qui].objet.visible = true;
    for (let i = 0; i < 6; i++) { const o = D.accumulateur(); o.visible = false; scene.add(o); sacs.push(o); }
    for (const l in CA.SALLES) for (const [x, y, z, ry] of CA.SALLES[l].pages) { const m = Tex.dessin(150, 200, (c) => { c.fillStyle = '#d9cfae'; c.fillRect(0, 0, 150, 200); c.fillStyle = 'rgba(40,52,70,.7)'; for (let i = 0; i < 13; i++) c.fillRect(14, 18 + i * 13, 80 + ((i * 29) % 42), 2.4); c.fillStyle = 'rgba(110,80,30,.25)'; c.beginPath(); c.arc(112, 160, 24, 0, 7); c.fill(); }, { side: THREE.DoubleSide, emissive: 0xffe2a0, emissiveIntensity: 0.25 }); m.emissiveMap = m.map; const f = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.26), m); f.position.set(x, y + 0.012, z); f.rotation.set(-PI / 2, 0, ry); f.visible = false; scene.add(f); feuilles[l] = f; }
    torcheMain = Modeles.creer('torche', { color: 0x8a8a86 }).objet; torcheMain.rotation.set(0.06, PI + 0.1, 0.1); torcheMain.scale.setScalar(0.56); torcheMain.castShadow = false; sacMain = D.accumulateur(); sacMain.scale.setScalar(0.8); sacMain.rotation.set(0.1, 0.42, 0.03); sacMain.traverse((o) => { o.castShadow = false; }); for (const o of [torcheMain, sacMain]) { o.visible = false; camera.add(o); }
    act = Acteurs.creer(bet, surPas); recenser(); recenserAmpoules();
    // premier rendu de chaque salle, pour qu'aucune ne saccade en jeu
    const noms = Object.keys(D.salles);
    for (let i = 0; i < noms.length; i++) { choisirVue(noms[i]); rig.proj.intensity = rig.app.intensity = 1; torcheMain.visible = sacMain.visible = sacs[0].visible = i === 0; for (const l in feuilles) feuilles[l].visible = i === 0; cadrer(noms[i], 0, 0.02); if (noms[i] === 'jetee') D.salles.jetee.regler(0, 0, 0); for (const k in bet) bet[k].objet.position.set(0, 0, 0); rendre(0); R.clear(); await pas(0.8 + (0.2 * (i + 1)) / noms.length, 'On ferme les écoutilles…'); }
    for (const q in gard) gard[q].objet.visible = false; torcheMain.visible = sacMain.visible = false;
    Son.doux(memo.doux); menu(); dernier = performance.now(); requestAnimationFrame(boucle);
  }
  // accès réservé aux tests automatiques
  window.__kermor = { collees: () => collees, get infos() { return { appels: R.info.render.calls, triangles: R.info.render.triangles, textures: R.info.memory.textures }; }, get e() { return etat(); }, get partie() { return partie; }, vis, memo, moi, S, act: () => act, bet, gard, get D() { return D; }, get camera() { return camera; }, commencer, lancer, CA, changerDeSalle, viser, faire, appuyer, relacher, evenement, jouer, get ecran() { return ecran; }, get cadence() { return cadence; }, get temps() { return temps; }, get echelle() { return echelle; }, K };
  demarrer().catch((e) => { console.error(e); $('ch-texte').textContent = 'Le jeu n’a pas pu démarrer : ' + e.message; });
})();
