// Le dehors : ciel, relief, nuages, aéroports, oiseaux, pirates. L'avion ne bouge pas : c'est le monde qui tourne autour.
(function () {
  'use strict';
  const T = window.THREE, { F, Lot, MAT, image, panneau, texte, hasard } = window.Atelier, { PISTE, MI, borner, doux } = window.Relief, RAD = Math.PI / 180;
  const DECORS = {
    mer: { haut: '#1467c9', bas: '#9edcf5', brume: '#bfe6f3', soleil: '#fff2d2', sol: 3.1, amb: 1.0, dir: [0.5, 0.62, -0.35], nuage: '#ffffff', ombre: '#9fc4dc', herbe: '#6fae3f', foret: '#3f7f3a', roche: '#a58d74', neige: 2600, sable: '#ecd9a0', mer: '#0b86a8', cote: '#35c4c0', nuit: 0, brouillard: 0.000052 },
    neige: { haut: '#2b6fb8', bas: '#d6ebf5', brume: '#dcebf2', soleil: '#fff0dc', sol: 2.9, amb: 1.05, dir: [-0.62, 0.42, -0.4], nuage: '#ffffff', ombre: '#a9bfd6', herbe: '#7d9c5b', foret: '#2f5f48', roche: '#7b7f88', neige: 260, sable: '#b9b39d', mer: '#12587a', cote: '#3f9db0', nuit: 0, brouillard: 0.00006 },
    nuit: { haut: '#070d2c', bas: '#4a3f7a', brume: '#3a3668', soleil: '#b9c8ff', sol: 1.15, amb: 0.42, dir: [0.45, 0.5, -0.6], nuage: '#8c8fc4', ombre: '#2c2b57', herbe: '#2f4a4a', foret: '#1c3338', roche: '#4a4763', neige: 2900, sable: '#6f6a80', mer: '#0b1c40', cote: '#1f4a72', nuit: 1, brouillard: 0.00006 },
  };
  const lin = (c) => new T.Color(c);

  function construire(vol, leger) {
    const dec = DECORS[vol.def.decor], G = new T.Group(), monde = new T.Group(), relief = vol.relief; G.add(monde);
    const uni = { uHaut: { value: lin(dec.haut) }, uBas: { value: lin(dec.bas) }, uBrume: { value: lin(dec.brume) }, uSoleil: { value: lin(dec.soleil) }, uDir: { value: new T.Vector3(...dec.dir).normalize() }, uT: { value: 0 }, uSombre: { value: 0 }, uEclair: { value: 0 }, uNuit: { value: dec.nuit }, uDansNuage: { value: 0 } };
    // --- ciel ---------------------------------------------------------------------------------------
    const ciel = new T.Mesh(new T.SphereGeometry(30000, 40, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: uni,
      vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.); gl_Position = p.xyww; }',
      fragmentShader: `uniform vec3 uHaut,uBas,uBrume,uSoleil,uDir; uniform float uSombre,uEclair,uNuit,uDansNuage,uT; varying vec3 vD;
        float h(vec3 p){ p = fract(p*.3183+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
        void main(){ vec3 d = normalize(vD); float y = d.y; vec3 c = mix(uBas, uHaut, pow(clamp(y,0.,1.), .55)); c = mix(c, uBrume, exp(-max(y,0.)*9.)); if (y < 0.) c = uBrume;
          float s = max(dot(d, uDir), 0.); c += uSoleil * (pow(s, 900.)*6. + pow(s, 60.)*.35 + pow(s, 6.)*.13) * (1.-uSombre*.9);
          if (uNuit > .5) { vec3 q = floor(d*170.); float e = h(q); c += step(.9965, e) * smoothstep(.02,.3,y) * (.5+.5*sin(uT*2.+e*900.)) * vec3(.9,.93,1.); c += uSoleil * smoothstep(.9993,.9995,s)*1.3; }
          c = mix(c, vec3(.10,.115,.15)*(uNuit>.5?.35:1.), uSombre*.85); c += uEclair*vec3(.55,.55,.75); c = mix(c, uBrume*(1.-uSombre*.7), uDansNuage);
          gl_FragColor = vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }` }));
    ciel.renderOrder = -10; ciel.frustumCulled = false; monde.add(ciel);

    // --- relief : quatre grilles emboîtées, la hauteur est calculée par la carte graphique ------------
    const tb = new T.DataTexture(relief.bruit, relief.TAILLE, relief.TAILLE, T.RedFormat, T.FloatType); tb.minFilter = tb.magFilter = T.NearestFilter; tb.needsUpdate = true;
    const octets = new Uint8Array(relief.bruit.length * 4); for (let i = 0; i < relief.bruit.length; i++) { octets[i * 4] = octets[i * 4 + 1] = octets[i * 4 + 2] = relief.bruit[i] * 255; octets[i * 4 + 3] = 255; }
    const tg = new T.DataTexture(octets, relief.TAILLE, relief.TAILLE); tg.wrapS = tg.wrapT = T.RepeatWrapping; tg.minFilter = T.LinearMipmapLinearFilter; tg.magFilter = T.LinearFilter; tg.generateMipmaps = true; tg.anisotropy = 4; tg.needsUpdate = true;
    const ch = relief.chaines.slice(); while (ch.length < 4) ch.push([-1e6, 1, 0]);
    const uRel = Object.assign({ uBruit: { value: tb }, uGrain: { value: tg }, uD: { value: relief.D }, uCh: { value: ch.map((c) => new T.Vector3(...c)) }, uPos: { value: new T.Vector3() }, uH: { value: 0 }, uHerbe: { value: lin(dec.herbe) }, uForet: { value: lin(dec.foret) }, uRoche: { value: lin(dec.roche) }, uSable: { value: lin(dec.sable) }, uMer: { value: lin(dec.mer) }, uCote: { value: lin(dec.cote) }, uNeige: { value: dec.neige }, uFog: { value: dec.brouillard }, uForce: { value: dec.sol * 0.42 }, uAmb: { value: dec.amb } }, uni);
    const GLSL = `uniform highp sampler2D uBruit; uniform float uD; uniform vec3 uCh[4];
      float lire(vec2 p){ vec2 f = floor(p); vec2 w = p - f; w = w*w*(3.-2.*w); ivec2 i = ivec2(mod(f,256.)); ivec2 j = ivec2(mod(f+1.,256.)); float a = texelFetch(uBruit, i, 0).r, b = texelFetch(uBruit, ivec2(j.x,i.y), 0).r, c = texelFetch(uBruit, ivec2(i.x,j.y), 0).r, d = texelFetch(uBruit, j, 0).r; return mix(mix(a,b,w.x), mix(c,d,w.x), w.y); }
      float plat(float x, float z){ return (1.-smoothstep(700.,2200.,abs(x)))*smoothstep(-3600.,-1500.,z)*(1.-smoothstep(4300.,6500.,z)); }
      float haut(vec2 q){ float x = q.x, z = q.y; float n = lire(q/2600.+vec2(31.,7.))*.62 + lire(q/900.+vec2(3.,91.))*.27 + lire(q/260.)*.11; float bord = .12+.88*smoothstep(3500.,15000.,z)*(1.-smoothstep(uD-17000.,uD-6000.,z)); float h = (n-.5)*1500.*bord;
        for (int i=0;i<4;i++){ float f = 1.-smoothstep(uCh[i].y*.35, uCh[i].y, abs(z-uCh[i].x)); if (f>0.) { float r = 1.-abs(2.*lire(q/1900.+vec2(77.,55.))-1.); h += f*uCh[i].z*(.25+.75*r*r)+f*(n-.5)*900.; } }
        float p = max(plat(x,z), plat(x,z-uD)); return mix(h, ${PISTE.haut.toFixed(1)}, p); }`;
    const matSol = new T.ShaderMaterial({ uniforms: uRel,
      vertexShader: GLSL + `uniform vec3 uPos; uniform float uH; varying vec3 vN; varying vec3 vP; varying float vHt;
        void main(){ float pas = position.y; vec2 c = floor(uPos.xz/pas/2.)*pas*2.; vec2 q = c + vec2(position.x, position.z); float h = haut(q), e = max(pas*.6, 24.); float hx = haut(q+vec2(e,0.)), hz = haut(q+vec2(0.,e)); vN = vec3(h-hx, e, h-hz); float y = max(h, 0.); vP = vec3(q.x-uPos.x, y-uH-pas*.05*step(100.,pas), -(q.y-uPos.z)); vHt = h; vP.y -= dot(vP.xz,vP.xz)*1.1e-7; gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.); }`,
      fragmentShader: `uniform sampler2D uGrain; uniform vec3 uHerbe,uForet,uRoche,uSable,uMer,uCote,uBrume,uBas,uSoleil,uDir,uPos; uniform float uNeige,uFog,uForce,uAmb,uT,uSombre,uEclair,uNuit,uH; varying vec3 vN; varying vec3 vP; varying float vHt;
        void main(){ vec2 q = vec2(vP.x+uPos.x, uPos.z-vP.z); vec3 n = normalize(vec3(vN.x, vN.y, -vN.z)); float d = length(vP); vec3 v = vP/d; float g1 = texture(uGrain, q/5200.).r, g2 = texture(uGrain, q/900.).r, g3 = texture(uGrain, q/140.).r; vec3 c; float lum = max(dot(n,uDir),0.);
          if (vHt > 0.) { float pente = 1.-n.y; float f = smoothstep(.42,.58, g1*.55+g2*.45); c = mix(uHerbe, uForet, f)*(.72+.5*g3*mix(.6,1.,f)); c = mix(uSable*(.85+.25*g3), c, smoothstep(5.,22.,vHt+g2*8.)); c = mix(c, uRoche*(.65+.6*g3), smoothstep(.13,.3,pente+g2*.06)); c = mix(c, vec3(.93,.96,1.)*(.86+.2*g3), smoothstep(uNeige-90., uNeige+120., vHt+g2*260.-pente*520.)); c *= uSoleil*lum*uForce + mix(uBrume,uBas,.5)*.42*uAmb;
            if (uNuit>.5) { float l = smoothstep(.8,.9,g2)*mix(smoothstep(.74,.84,texture(uGrain,q/90.).r), .12, smoothstep(2500.,8000.,d)); c += l*vec3(1.6,1.0,.45)*(1.-smoothstep(200.,700.,vHt)); } }
          else { float p = smoothstep(-70.,0.,vHt); vec2 w = q/70.+uT*.05; vec3 nn = normalize(vec3(texture(uGrain,w/9.).r-.5, 5.5, texture(uGrain,w.yx/7.+.3).r-.5)); vec3 r = reflect(v, nn); float fr = pow(1.-max(-v.y,0.),4.)*.55; c = mix(uMer, uCote, p*p*.8)*(uAmb*.62+uForce*.35); c = mix(c, uBas, fr); c += uSoleil*pow(max(dot(r,uDir),0.),70.)*1.6*(1.-uSombre); c = mix(c, vec3(.95)*uAmb, smoothstep(.75,1.,p)*mix(smoothstep(.42,.58, texture(uGrain,q/160.+uT*.004).r), .4, smoothstep(900.,4200.,d))*.6); }
          c *= 1.-uSombre*.62; c += uEclair*.35; float br = 1.-exp(-d*uFog*(1.+uSombre*3.)); br = clamp(br, 0., 1.); br = max(br, smoothstep(20000.,28000.,d)); vec3 bc = mix(uBrume, vec3(.10,.115,.15)*(uNuit>.5?.35:1.), uSombre*.85); c = mix(c, bc, br); gl_FragColor = vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    const grille = (pas, n, trou) => { const p = [], ix = [], m = n / 2; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) p.push((i - m) * pas, pas, (j - m) * pas); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { if (trou && Math.abs(i + 0.5 - m) < trou && Math.abs(j + 0.5 - m) < trou) continue; const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; ix.push(a, b, c, b, d, c); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); const me = new T.Mesh(g, matSol); me.frustumCulled = false; me.renderOrder = -5; return me; };
    matSol.side = T.DoubleSide; const n = leger ? 56 : 88; for (const [pas, t] of [[34, 0], [102, n / 6 - 2], [306, n / 6 - 2], [918, n / 6 - 2]]) monde.add(grille(pas, n, t));

    // --- nuages -----------------------------------------------------------------------------------------
    const bouffee = image(128, 128, (x) => { const im = x.createImageData(128, 128), de = hasard(3), pts = Array.from({ length: 22 }, () => { const a = de() * 6.28, r = de() * 30; return [64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 14 + de() * 17]; }); for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) { let a = 0, h = 0; for (const [u, v, r] of pts) { const d = Math.hypot(i - u, j - v) / r; if (d < 1.4) { const k = Math.exp(-d * d * 2.2); a += k; h += k * (0.5 - (j - v) / r * 0.42); } } const o = (j * 128 + i) * 4, bord = 1 - doux(46, 63, Math.hypot(i - 64, j - 64)); im.data[o] = borner(h / (a || 1), 0, 1) * 255; im.data[o + 1] = im.data[o]; im.data[o + 2] = im.data[o]; im.data[o + 3] = borner((a - 0.25) * 0.75, 0, 1) * bord * 255; } x.putImageData(im, 0, 0); });
    bouffee.colorSpace = T.NoColorSpace; bouffee.generateMipmaps = true;
    const CASE = 15000, NB = leger ? 46 : 86, de = hasard(vol.graine + 5), amas = [];
    for (let i = 0; i < NB; i++) { const x = de() * CASE, z = de() * CASE, y = 1500 + Math.pow(de(), 1.6) * 2300, t = 0.7 + de() * 1.1, m = 6 + Math.floor(de() * 6), g = []; for (let k = 0; k < m; k++) { const a = de() * 6.28, r = Math.sqrt(de()) * 420 * t, b = Math.pow(de(), 1.5); g.push([Math.cos(a) * r, b * 330 * t * (1 - r / (640 * t)), Math.sin(a) * r * 0.8, (230 + de() * 260) * t * (1 - b * 0.35), 0]); } amas.push({ x, y, z, g }); }
    const speciaux = []; // orages, cendres, givre : à leur place sur la route
    vol.zones.forEach((q) => { const c = { orage: [100, 0.86], volcan: [90, 0.72], givre: [60, 0.18] }[q.t]; if (!c) return; const e = hasard(Math.round(q.z * 7)); for (let i = 0; i < (leger ? c[0] / 2 : c[0]); i++) { const r = Math.min(q.r, 5200); speciaux.push({ q, x: (e() * 2 - 1) * r, y: (q.a0 || 2500) * 0.3048 + e() * (Math.min(q.a1, 13500) - (q.a0 || 2500)) * 0.3048 * 0.92, z: (q.z + e() * q.dz) * MI, r: 520 + e() * 620, s: c[1] * (0.8 + e() * 0.3) }); } });
    const MAXN = leger ? 520 : 1150, gN = new T.InstancedBufferGeometry(); { const p = new T.PlaneGeometry(1, 1); gN.index = p.index; gN.attributes.position = p.attributes.position; gN.attributes.uv = p.attributes.uv; }
    const aP = new T.InstancedBufferAttribute(new Float32Array(MAXN * 4), 4), aS = new T.InstancedBufferAttribute(new Float32Array(MAXN * 2), 2); aP.setUsage(T.DynamicDrawUsage); aS.setUsage(T.DynamicDrawUsage); gN.setAttribute('aP', aP); gN.setAttribute('aS', aS);
    const matN = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: Object.assign({ uTex: { value: bouffee }, uClair: { value: lin(dec.nuage) }, uOmbre: { value: lin(dec.ombre) }, uFog: { value: dec.brouillard }, uDec: { value: new T.Vector3() } }, uni),
      vertexShader: 'attribute vec4 aP; attribute vec2 aS; uniform vec3 uDec; varying vec2 vU; varying float vA, vS, vD; varying vec3 vV; void main(){ vec3 w = aP.xyz + uDec; vec4 c = modelViewMatrix * vec4(w,1.); float d = length(w); vD = d; float a = aS.y; float co = cos(a), si = sin(a); vec2 o = position.xy*aP.w; vec2 r = vec2(o.x*co-o.y*si, o.x*si+o.y*co); vec3 up = normalize((modelViewMatrix*vec4(0.,1.,0.,0.)).xyz); vU = uv; vec3 di = normalize(w); vec3 dr = normalize(cross(di, vec3(0.,1.,.001))); vec3 ha = cross(dr, di); c = modelViewMatrix * vec4(w + dr*r.x + ha*r.y, 1.); vS = aS.x; vA = smoothstep(aP.w*.22+30., aP.w*.75+120., d) * (1.-smoothstep(6400.,7600.,d)*step(aS.x,.05)) * (1.-smoothstep(12000.,17000.,d)); vV = di; gl_Position = projectionMatrix * c; }',
      fragmentShader: 'uniform sampler2D uTex; uniform vec3 uClair,uOmbre,uBrume,uSoleil,uDir; uniform float uFog,uSombre,uEclair; varying vec2 vU; varying float vA,vS,vD; varying vec3 vV; void main(){ vec4 t = texture2D(uTex, vU); float a = t.a*vA*.92; if (a < .012) discard; float l = t.r; vec3 c = mix(uOmbre, uClair*1.12, smoothstep(.18,.72,l)); c += uSoleil*pow(max(dot(vV,uDir),0.),5.)*.3*(1.-t.a*.6); c = mix(c, vec3(.13,.14,.18)*(.5+l*.9), vS); c = mix(c, uBrume, (1.-exp(-vD*uFog*.9))*(1.-vS*.6)); c *= 1.-uSombre*.45*(1.-vS); c += uEclair*vec3(.7,.7,.95)*(.3+vS); gl_FragColor = vec4(c, a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }' });
    const nuages = new T.Mesh(gN, matN); nuages.frustumCulled = false; nuages.renderOrder = 5; monde.add(nuages);
    let tri = -1; const decN = new T.Vector3(), refN = { x: 0, y: 0, z: 0 };
    function rangerNuages(X, H, Z, t) {
      if (t - tri > (leger ? 0.5 : 0.28) || tri < 0) {
        tri = t; const l = []; refN.x = X; refN.y = H; refN.z = Z; const d2 = CASE / 2;
        for (const a of amas) { let x = ((a.x - X) % CASE + CASE) % CASE, z = ((a.z - Z) % CASE + CASE) % CASE; if (x > d2) x -= CASE; if (z > d2) z -= CASE; for (const g of a.g) { const px = x + g[0], py = a.y + g[1] - H, pz = -(z + g[2]); l.push([px, py, pz, g[3], 0, px * px + py * py + pz * pz]); } }
        for (const s of speciaux) { const z = s.z - Z; if (z < -6000 || z > 16000) continue; const px = s.q.x + s.x - X, py = s.y - H; l.push([px, py, -z, s.r, s.s, px * px + py * py + z * z]); }
        l.sort((a, b) => b[5] - a[5]); const s = Math.max(0, l.length - MAXN); gN.instanceCount = Math.min(MAXN, l.length); for (let i = s; i < l.length; i++) { const p = l[i]; aP.setXYZW(i - s, p[0], p[1], p[2], p[3]); aS.setXY(i - s, p[4], ((p[3] * 13) % 1) * 1.1 - 0.55); } aP.needsUpdate = aS.needsUpdate = true;
      }
      matN.uniforms.uDec.value.set(refN.x - X, refN.y - H, Z - refN.z); void decN;
    }

    // --- aéroports ---------------------------------------------------------------------------------------------
    const nuit = dec.nuit, bitume = image(256, 2048, (x) => { x.fillStyle = nuit ? '#23252f' : '#4a4d55'; x.fillRect(0, 0, 256, 2048); const d = hasard(2); for (let i = 0; i < 5000; i++) { x.fillStyle = d() < 0.5 ? '#ffffff08' : '#00000012'; x.fillRect(d() * 256, d() * 2048, 3, 9); } x.fillStyle = '#f4f1e8'; x.fillRect(8, 0, 5, 2048); x.fillRect(243, 0, 5, 2048); for (let y = 150; y < 1900; y += 44) x.fillRect(125, y, 6, 26); for (const b of [18, 2048 - 98]) for (let i = 0; i < 8; i++) if (i !== 4) x.fillRect(24 + i * 27, b, 14, 80); for (const b of [210, 2048 - 270]) { x.fillRect(62, b, 26, 62); x.fillRect(168, b, 26, 62); } x.fillStyle = '#1b1c22aa'; for (const k of [96, 146]) { x.beginPath(); x.ellipse(k + 7, 2048 - 330, 8, 170, 0, 0, 7); x.fill(); } });
    function aeroport() {
      const g = new T.Group(), L = new Lot(), Lu = new Lot(), a = hasard(8); const piste = new T.Mesh(new T.PlaneGeometry(PISTE.demi * 2, PISTE.long), new T.MeshStandardMaterial({ map: bitume, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); piste.rotation.x = -Math.PI / 2; piste.position.set(0, 0.6, -PISTE.long / 2); g.add(piste); // le seuil est au bas de la texture
      L.mettre(F.boite(70, 0.5, 900), nuit ? '#23252f' : '#565a63', { p: [150, 0.2, -1100] }).mettre(F.boite(100, 0.5, 26), nuit ? '#23252f' : '#565a63', { p: [80, 0.2, -900] }).mettre(F.boite(100, 0.5, 26), nuit ? '#23252f' : '#565a63', { p: [80, 0.2, -1400] });
      // tour de contrôle, comme sur le trajet affiché en haut de l'écran
      L.mettre(F.cyl(8, 11, 46, 20), '#f4f0e6', { p: [215, 23, -900] }).mettre(F.cyl(17, 11, 9, 20), '#ef5236', { p: [215, 50, -900] }).mettre(F.cyl(18, 17, 2, 20), '#f4f0e6', { p: [215, 55.5, -900] }).mettre(F.cyl(19, 15, 9, 20), '#ffb84a', { p: [215, 61, -900] }).mettre(F.cyl(20, 20, 2.5, 20), '#ef5236', { p: [215, 67, -900] }).mettre(F.cyl(0.6, 0.6, 26, 6), '#8f8b93', { p: [215, 81, -900] }).mettre(F.boite(14, 7, 0.4), '#e2261c', { p: [222.5, 90, -900] });
      L.mettre(F.boite(46, 16, 240), '#f4f0e6', { p: [228, 8, -1150] }).mettre(F.boite(47, 5, 236), '#2f86b8', { p: [227.4, 9, -1150] }).mettre(F.boite(54, 2, 250), '#ef5236', { p: [226, 17, -1150] });
      for (let i = 0; i < 3; i++) L.mettre(F.cyl(30, 30, 70, 20), ['#17a79f', '#ff9d3d', '#17a79f'][i], { p: [250, 0, -1380 - i * 84], r: [0, 0, Math.PI / 2] }).mettre(F.boite(0.6, 22, 44), '#dcd5c6', { p: [214, 11, -1380 - i * 84] });
      const arbre = nuit ? ['#1f3b38', '#27463f'] : dec === DECORS.neige ? ['#2f5f48', '#dbe9ef'] : ['#3f8f3a', '#5fae48']; for (let i = 0; i < (leger ? 150 : 380); i++) { const k = a() < 0.5 ? -1 : 1, x = k * (130 + a() * 480) + (k > 0 ? 190 : 0), z = 700 - a() * 4600, h = 9 + a() * 11; L.mettre(F.cone(h * 0.42, h, 7), arbre[i % 2], { p: [x, h * 0.62, z] }).mettre(F.cyl(h * 0.05, h * 0.06, h * 0.25, 5), '#6e4a28', { p: [x, h * 0.1, z] }); }
      for (let i = 0; i <= 50; i++) for (const k of [-1, 1]) Lu.mettre(F.boule(0.9, 6), '#fff0c0', { p: [k * (PISTE.demi + 3), 1.2, -i * 60] });
      for (let i = 0; i < 9; i++) for (const x of [-28, -21, -14, -7, 7, 14, 21, 28]) { if (i === 0) Lu.mettre(F.boule(1.1, 6), '#38ff66', { p: [x, 1.1, 5] }); if (i === 1) Lu.mettre(F.boule(1.1, 6), '#ff3322', { p: [x, 1.1, -PISTE.long - 5] }); }
      for (let i = 1; i < 16; i++) { Lu.mettre(F.boule(1.5, 6), '#ffffff', { p: [0, 1.5, 30 + i * 45] }); if (i === 5) for (const x of [-24, -16, -8, 8, 16, 24]) Lu.mettre(F.boule(1.4, 6), '#ffffff', { p: [x, 1.5, 30 + i * 45] }); }
      const papi = [0, 1, 2, 3].map((i) => { const m = new T.Mesh(F.boule(2.3, 10), new T.MeshBasicMaterial({ toneMapped: false })); m.position.set(-PISTE.demi - 14 - i * 9, 2.2, -330); g.add(m); return m; });
      const manche = new Lot(); manche.mettre(F.cyl(2.2, 1, 11, 12, true), '#ff6a2a', { p: [5.5, 0, 0], r: [0, 0, Math.PI / 2] }); const mv = manche.mesh(MAT.double, false); mv.position.set(-80, 12, -200); g.add(mv); L.mettre(F.cyl(0.3, 0.3, 12, 6), '#f4f0e6', { p: [-80, 6, -200] });
      const corps = L.mesh(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true }), false); g.add(corps, Lu.mesh(MAT.lum, false)); g.papi = papi; g.manche = mv; return g;
    }
    const depart = aeroport(), arrivee = aeroport(); monde.add(depart, arrivee);
    { const nom = (t, p) => { const m = panneau(texte(t.toUpperCase(), { l: 1024, h: 160, police: '900 130px Rubik', coul: '#fff3d6', bord: '#7a1f12', ep: 18 }), 130, 20, { transparent: true }); m.position.set(203.5, 30, -1150); m.rotation.y = -Math.PI / 2; p.add(m); }; nom(vol.def.de, depart); nom(vol.def.vers, arrivee); }

    // --- volcans --------------------------------------------------------------------------------------------------
    const volcans = vol.zones.filter((q) => q.t === 'volcan').map((q) => { const g = new T.Group(), L = new Lot(); L.mettre(F.tour([[3600, -200], [2300, 500], [1300, 1300], [620, 2300], [380, 2700], [300, 2600], [0.1, 2350]], 22), '#5a4a4a', { bas: '#4b5a3a' }); const m = L.mesh(new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 }), false); g.add(m); const l = new Lot(); l.mettre(F.cyl(330, 330, 20, 20), '#ff6a1a', { p: [0, 2560, 0] }); for (let i = 0; i < 5; i++) { const a = i * 1.25; l.mettre(F.tube([[Math.cos(a) * 340, 2690, Math.sin(a) * 340], [Math.cos(a) * 640, 2290, Math.sin(a) * 640], [Math.cos(a + 0.1) * 1330, 1310, Math.sin(a + 0.1) * 1330]], 34, 8), '#ff7a1a'); } g.add(l.mesh(MAT.lum, false)); monde.add(g); return { g, x: q.x > 0 ? -4300 : 4300, z: (q.z + q.dz * 0.55) * MI }; });

    // --- oiseaux --------------------------------------------------------------------------------------------------------
    const NO = 70, gO = new T.BufferGeometry(); gO.setAttribute('position', new T.Float32BufferAttribute([0, 0, -0.35, -0.12, 0, 0.3, 0.12, 0, 0.3, 0, 0, -0.1, -1.1, 0.25, 0.15, 0, 0, 0.22, 0, 0, -0.1, 0, 0, 0.22, 1.1, 0.25, 0.15], 3)); gO.computeVertexNormals();
    const oiseaux = new T.InstancedMesh(gO, new T.MeshBasicMaterial({ color: '#23212b', side: T.DoubleSide }), NO); oiseaux.frustumCulled = false; oiseaux.visible = false; monde.add(oiseaux); const oi = Array.from({ length: NO }, () => [(de() - 0.5) * 170, (de() - 0.5) * 70, (de() - 0.5) * 260, de() * 6, 1.3 + de() * 1.4]);

    // --- lumière -----------------------------------------------------------------------------------------------------------
    const soleil = new T.DirectionalLight(dec.soleil, dec.sol), ambiance = new T.HemisphereLight(dec.nuit ? '#5a66b8' : '#cfe9ff', dec.nuit ? '#2a2340' : '#c9b79a', dec.amb * 0.85); soleil.castShadow = true; const co = soleil.shadow.camera; co.left = -15; co.right = 15; co.top = 15; co.bottom = -15; co.near = 1; co.far = 70; soleil.shadow.mapSize.setScalar(leger ? 1024 : 2048); soleil.shadow.bias = -0.0006; soleil.shadow.normalBias = 0.025; G.add(soleil, soleil.target, ambiance);
    // pluie et vent, le long de l'avion
    const NP = leger ? 260 : 620, gP = new T.BufferGeometry(), pp = new Float32Array(NP * 6), pi = Array.from({ length: NP }, () => { let x, y; do { x = (Math.random() - 0.5) * 40; y = (Math.random() - 0.4) * 24; } while (Math.abs(x) < 3 && y > -2 && y < 3.6); return [x, y, Math.random() * 70 - 40, 0.7 + Math.random() * 0.6]; }); gP.setAttribute('position', new T.BufferAttribute(pp, 3));
    const pluie = new T.LineSegments(gP, new T.LineBasicMaterial({ color: '#dff1ff', transparent: true, opacity: 0.4 })); pluie.frustumCulled = false; G.add(pluie);

    const q = new T.Quaternion(), qi = new T.Quaternion(), eu = new T.Euler(0, 0, 0, 'YXZ'), dirL = new T.Vector3(), mm = new T.Matrix4(), vv = new T.Vector3(), qq = new T.Quaternion(), ee = new T.Euler(), sc = new T.Vector3();
    let eclair = 0, dansN = 0;
    // a : { x, z, alt (pieds), pit, rol, cap, v, turb } ; t : temps ; dt
    function animer(a, dt, t, vol2) {
      const X = a.x, Z = a.z, H = a.alt * 0.3048 + 2.15; eu.set(a.pit * RAD, -a.cap * RAD, -a.rol * RAD); q.setFromEuler(eu); qi.copy(q).invert(); monde.quaternion.copy(qi);
      uRel.uPos.value.set(X, 0, Z); uRel.uH.value = H; uni.uT.value = t; rangerNuages(X, H, Z, t);
      depart.position.set(-X, PISTE.haut - H, Z); arrivee.position.set(-X, PISTE.haut - H, Z - relief.D); depart.visible = Z < 16000; arrivee.visible = relief.D - Z < 26000;
      for (const v of volcans) { v.g.position.set(v.x - X, -H, Z - v.z); v.g.visible = Math.abs(v.z - Z) < 24000; }
      if (arrivee.visible) { const d = relief.D + 330 - Z, an = Math.atan2(H - 14, Math.max(d, 1)) / RAD; arrivee.papi.forEach((m, i) => m.material.color.set(an > 3.8 + i * 0.8 ? '#ffffff' : '#ff2211')); arrivee.manche.rotation.y = 0.4 + Math.sin(t) * 0.2; }
      // orage et cendres
      const mi = Z / MI; let s = 0; for (const o of vol2.zones) if (o.t === 'orage' || o.t === 'volcan') { const f = doux(-4, 1.5, mi - o.z) * (1 - doux(-1.5, 3, mi - o.z - o.dz)), h = 1 - doux(o.a1 - 300, o.a1 + 900, a.alt), l = 1 - doux(o.r, o.r + 1800, Math.abs(X - o.x)); s = Math.max(s, f * h * l * (o.t === 'orage' ? 1 : 0.75)); }
      uni.uSombre.value += (s - uni.uSombre.value) * Math.min(1, dt * 1.4); eclair = Math.max(0, eclair - dt * 3.4); uni.uEclair.value = eclair * (0.6 + 0.4 * Math.sin(t * 60));
      const som = uni.uSombre.value; soleil.intensity = dec.sol * (1 - som * 0.86) + eclair * 4; ambiance.intensity = dec.amb * 0.85 * (1 - som * 0.5) + eclair * 1.6; dansN += ((s > 0.6 ? 0.35 : 0) - dansN) * Math.min(1, dt); uni.uDansNuage.value = dansN;
      dirL.copy(uni.uDir.value).applyQuaternion(qi); soleil.position.copy(dirL).multiplyScalar(34); soleil.position.z += 1.5; soleil.target.position.set(0, 0, 1.5);
      // oiseaux
      const o = vol2.zones.find((z) => z.t === 'oiseaux' && mi > z.z - 9 && mi < z.z + z.dz + 1.5); oiseaux.visible = !!o; if (o) { const cy = (o.a0 + o.a1) / 2 * 0.3048; oi.forEach((b, i) => { ee.set(0, 2.9 + Math.sin(b[3]) * 0.2, Math.sin(t * 9 + b[3]) * 0.4); qq.setFromEuler(ee); const bat = 0.4 + Math.abs(Math.sin(t * 8 + b[3])) * 0.9; mm.compose(vv.set(o.x + b[0] * 5 - X + Math.sin(t * 0.3) * 20, cy + b[1] * 6 - H + Math.sin(t + b[3]) * 4, Z - (o.z * MI + 500 + b[2] * 3)), qq, sc.set(b[4] * 4, b[4] * 4 * bat, b[4] * 4)); oiseaux.setMatrixAt(i, mm); }); oiseaux.instanceMatrix.needsUpdate = true; }
      // filets d'eau ou de vent
      const vent = a.v / 450, op = som > 0.3 ? 0.5 : 0.1 * vent; pluie.material.opacity += (op - pluie.material.opacity) * Math.min(1, dt * 2); const L = som > 0.3 ? 2.6 : 4 * vent, vit = 20 + a.v * 0.22; pi.forEach((p, i) => { p[2] += vit * p[3] * dt; if (p[2] > 32) p[2] -= 72; pp[i * 6] = pp[i * 6 + 3] = p[0]; pp[i * 6 + 1] = p[1]; pp[i * 6 + 4] = p[1] + (som > 0.3 ? 0.5 : 0); pp[i * 6 + 2] = p[2]; pp[i * 6 + 5] = p[2] - L; }); gP.attributes.position.needsUpdate = true;
    }
    return { G, monde, animer, foudre: () => { eclair = 1; }, soleil, ambiance, dec, uni, detruire: () => { G.traverse((m) => { if (m.geometry) m.geometry.dispose(); }); tb.dispose(); tg.dispose(); } };
  }

  // L'avion des pirates, qui suit derrière la soute.
  function pirate() {
    const g = new T.Group(), L = new Lot(), n = '#3a3f4a', r = '#c22d23'; L.mettre(F.gelule(1.1, 6), n, { r: [Math.PI / 2, 0, 0], s: [1, 1, 1] }).mettre(F.boite(15, 0.22, 2.2), n, { p: [0, -0.2, 0] }).mettre(F.boite(5.4, 0.16, 1.2), n, { p: [0, 0.2, 4] }).mettre(F.boite(0.16, 2, 1.4), r, { p: [0, 1.3, 4] }).mettre(F.boule(0.75, 16), '#9adcf0', { p: [0, 0.95, -0.6], s: [0.9, 0.9, 1.5] }); for (const k of [-1, 1]) L.mettre(F.boite(2, 0.24, 2.24), r, { p: [k * 6.6, -0.2, 0] }).mettre(F.cyl(0.55, 0.45, 2, 16), r, { p: [k * 3.4, -0.2, -0.9], r: [Math.PI / 2, 0, 0] }); g.add(L.mesh(MAT.plastique, false));
    const crane = panneau(image(256, 256, (x) => { x.fillStyle = '#f8f4ea'; x.beginPath(); x.arc(128, 105, 70, 0, 7); x.fill(); x.fillRect(88, 150, 80, 48); for (const a of [0.55, -0.55]) { x.save(); x.translate(128, 205); x.rotate(a); x.beginPath(); x.roundRect(-110, -11, 220, 22, 11); x.fill(); x.restore(); } x.fillStyle = '#23252e'; for (const k of [100, 156]) { x.beginPath(); x.arc(k, 105, 20, 0, 7); x.fill(); } x.beginPath(); x.moveTo(128, 125); x.lineTo(116, 146); x.lineTo(140, 146); x.fill(); for (let i = 0; i < 4; i++) x.fillRect(100 + i * 17, 168, 4, 30); }), 1.7, 1.7, { transparent: true }); crane.position.set(0, 0.1, -4.14); crane.rotation.y = Math.PI; g.add(crane);
    const drapeau = crane.clone(); drapeau.position.set(0.1, 1.4, 4); drapeau.rotation.y = Math.PI / 2; drapeau.scale.setScalar(0.7); g.add(drapeau); const h = []; for (const k of [-1, 1]) { const m = new T.Mesh(F.boite(2.6, 0.16, 0.05), MAT.metal); m.geometry = (() => { const l = new Lot(); l.mettre(F.boite(2.6, 0.16, 0.05), '#23252e').mettre(F.boite(0.16, 2.6, 0.05), '#23252e'); return l.geometrie(); })(); m.position.set(k * 3.4, -0.2, -2); g.add(m); h.push(m); } g.helices = h; g.visible = false; return g;
  }
  // Position du pirate derrière l'avion, la même chez tout le monde.
  function placePirate(p) { const t = p.t, e = Math.max(0, 1 - t / 9), f = p.fuite || 0; return [Math.sin(t * 0.55) * 9 + e * 60, 2.2 + Math.sin(t * 0.83) * 3.2 + e * 25 - f * f * 1.6, 46 + Math.sin(t * 0.31) * 7 + e * 90 + f * 9]; }
  window.Monde = { construire, pirate, placePirate, DECORS };
})();
