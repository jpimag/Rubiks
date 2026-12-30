// Shaders : houle de Gerstner, océan, ciel à diffusion atmosphérique, brume et
// lumière diffusée, ombres de contact, murs ruisselants, gouttes.
(function () {
  'use strict';
  const temps = { value: 0 }, niveau = { value: -9 }; // niveau : hauteur de l'eau dans la salle dessinée

  // Somme de vagues de Gerstner : renvoie le déplacement et la normale.
  const GERSTNER = `
    vec3 gerstner(vec2 p, float t, float amp, float ech, out vec3 n) {
      vec3 d = vec3(0.); n = vec3(0., 1., 0.);
      vec4 o[5]; // direction (x, z), longueur d'onde, poids
      o[0] = vec4(.86, .51, 2.30, 1.); o[1] = vec4(-.42, .91, 1.37, .62); o[2] = vec4(.97, -.24, .83, .38);
      o[3] = vec4(-.78, -.63, .55, .22); o[4] = vec4(.2, -.98, .37, .13);
      for (int i = 0; i < 5; i++) {
        float k = 6.2832 / (o[i].z * ech), a = amp * o[i].w, q = min(.75, .32 / (k * amp * 2.4 + .001));
        float f = k * dot(o[i].xy, p) - sqrt(9.8 * k) * t * .55, c = cos(f), s = sin(f);
        d.xz += o[i].xy * q * a * c; d.y += a * s;
        n.xz -= o[i].xy * k * a * c; n.y -= q * k * a * s;
      }
      n = normalize(n); return d;
    }`;
  const RIDES = `
    float bosse(vec2 p, float t) { return sin(p.x * 7. + t * 1.3 + sin(p.y * 4.7 - t * .8) * 1.5) + sin(p.y * 8.3 - t * 1.7 + sin(p.x * 5.9 + t * .6) * 1.3) + .5 * sin((p.x - p.y) * 17. + t * 2.6); }
    vec2 rides(vec2 p, float t) { float e = .02, h = bosse(p, t); return vec2(bosse(p + vec2(e, 0.), t) - h, bosse(p + vec2(0., e), t) - h) / e; }`;

  // Eau des salles : matériau standard, donc lumières, ombres portées et reflets,
  // dont on déplace les sommets et dont on perturbe la normale.
  function eau(alpha, teinte, amp, ech) {
    const m = new THREE.MeshStandardMaterial({ color: teinte || 0x0c2f2b, roughness: 0.09, metalness: 0, transparent: true, opacity: alpha, depthWrite: false, envMapIntensity: 1.8, side: THREE.DoubleSide });
    const u = { uT: temps, uAmp: { value: amp }, uEch: { value: ech || 1 }, uPas: { value: new THREE.Vector4(0, 0, 0, 0) } };
    m.userData.u = u;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = 'uniform float uT, uAmp, uEch; varying vec3 vMonde; varying float vCrete;\n' + GERSTNER + '\n' + sh.vertexShader
        .replace('#include <beginnormal_vertex>', 'vec3 gN; vec3 gP = (modelMatrix * vec4(position, 1.)).xyz; vec3 gD = gerstner(gP.xz, uT, uAmp, uEch, gN); vec3 objectNormal = vec3(gN.x, -gN.z, gN.y);')
        .replace('#include <begin_vertex>', 'vec3 transformed = position + vec3(gD.x, -gD.z, gD.y); vMonde = gP + gD; vCrete = gD.y / max(uAmp, .0001);');
      sh.fragmentShader = 'uniform float uT, uAmp, uEch; uniform vec4 uPas; varying vec3 vMonde; varying float vCrete;\n' + RIDES + '\n' + sh.fragmentShader
        .replace('#include <normal_fragment_maps>', `
          vec2 rd = rides(vMonde.xz, uT) * .011;
          float rp = distance(vMonde.xz, uPas.xy); // ronds dans l'eau autour de qui marche
          rd += normalize(vMonde.xz - uPas.xy + 1e-4) * cos(rp * 24. - uT * 11.) * exp(-rp * 1.5) * uPas.z * .5;
          normal = normalize(normal + (viewMatrix * vec4(-rd.x, 0., -rd.y, 0.)).xyz);`)
        .replace('#include <opaque_fragment>', `
          float fr = pow(1. - abs(dot(normal, normalize(vViewPosition))), 4.);
          float ec = smoothstep(1.15, 1.9, vCrete) * .35 * smoothstep(.012, .03, uAmp) + exp(-rp * 3.2) * uPas.z * .22;
          outgoingLight += ec * (reflectedLight.directDiffuse * 5. + vec3(.02, .035, .032));
          diffuseColor.a = clamp(mix(diffuseColor.a, .96, fr) + ec, 0., 1.);
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'eau-kermor';
    return m;
  }

  // La surface vue d'en dessous : un disque de ciel au-dessus de soi, plus loin un miroir
  // qui renvoie le fond, et au bout la brume de l'eau, sans bord visible.
  // u : { j jour, k clarté } ; fin : distance où elle se fond dans l'eau
  function dessous(u, fin) {
    return new THREE.ShaderMaterial({ uniforms: { uT: temps, j: u.j, k: u.k, uF: { value: fin } }, side: THREE.DoubleSide,
      vertexShader: `uniform float uT; varying vec3 vMonde, vN;\n${GERSTNER}\nvoid main(){ vec3 n, p = (modelMatrix * vec4(position, 1.)).xyz, d = gerstner(p.xz, uT, .07, 1.7, n); vMonde = p + d; vN = n; gl_Position = projectionMatrix * viewMatrix * vec4(vMonde, 1.); }`,
      fragmentShader: `uniform float uT, j, k, uF; varying vec3 vMonde, vN;\n${RIDES}
        void main(){ vec3 v = vMonde - cameraPosition; float d = length(v); v /= d; vec2 r = rides(vMonde.xz * .8, uT) * .02 + rides(vMonde.xz * .23, uT * .6) * .03; vec3 n = normalize(vN + vec3(r.x, 0., r.y));
          float c = abs(dot(v, n)), s = 1.33 * sqrt(max(0., 1. - c * c)), dehors = smoothstep(1.04, .86, s), brille = pow(max(0., 1. - abs(s - .98) * 5.), 3.);
          vec3 fond = vec3(.012, .066, .060) * (.6 + .5 * n.x + .5 * n.z), ciel = vec3(.10, .27, .26) * (.75 + .6 * dot(n.xz, vec2(.6, -.8)));
          vec3 col = mix(fond, ciel, dehors) + vec3(.10, .26, .23) * brille; float a = smoothstep(.0, 1., d / uF);
          col = mix(col, vec3(.047, .205, .182), a * a); col *= k; col = mix(col, vec3(.38, .5, .42) * 1.25, j); gl_FragColor = vec4(col, 1.); }` });
  }
  // Algues : tout le massif ondule d'une seule pièce. onde = [phase, hauteur au-dessus du pied, souplesse]
  function onduler(m) {
    m.onBeforeCompile = (sh) => { sh.uniforms.uT = temps; sh.vertexShader = 'uniform float uT; attribute vec3 onde;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { float p = onde.x, h = onde.y; transformed.x += (sin(uT * .5 + p + h * .55) * .06 + sin(uT * .23 + p * .3) * .05) * h; transformed.z += cos(uT * .41 + p * 1.7 + h * .45) * .05 * h;
        transformed.y += sin(uT * 1.1 + p * 5. + h * 4.) * onde.z * .12; transformed.x += cos(uT * .9 + p * 3. + h * 5.) * onde.z * .10; }`); };
    m.customProgramCacheKey = () => 'algue-kermor'; return m;
  }

  // --- murs ruisselants -----------------------------------------------------------
  // Sur les parois, des filets d'eau descendent en serpentant et laissent une
  // traînée brillante ; au sol, l'humidité stagne par plaques.
  // Elles ont aussi vécu : grandes taches, coulures, dépôts laissés par les marées,
  // algues au pied des murs et arêtes écaillées (attribut « usure », voir pieces.js).
  const grain = { value: null }, relief = { value: null }, photoRouille = { value: null }, fin = { value: 1 }; // fin : 0 quand la qualité est basse
  // v : coulures 0-1, laisse de mer 0-1, dehors 0-1, arêtes 0-1, co couleur des coulures, ar des arêtes nues, r relief fin
  function mouiller(m, force, v) {
    v = Object.assign({ coulures: 0, laisse: 1, dehors: 0, aretes: 0, co: 0x5a2a12, ar: 0x6d6f6a, r: 0.5 }, v);
    const u = { uT: temps, uNiv: niveau, uMouille: { value: force }, uG: grain, uRe: relief, uFin: fin, uVx: { value: new THREE.Vector4(v.coulures, v.laisse, v.dehors, v.aretes) }, uCo: { value: new THREE.Color(v.co) }, uAr: { value: new THREE.Color(v.ar) }, uRel: { value: v.r } };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = 'attribute float usure; varying float vUs; varying vec3 vPm; varying vec3 vNm;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPm = (modelMatrix * vec4(transformed, 1.)).xyz; vNm = mat3(modelMatrix) * objectNormal; vUs = usure - 4. * floor((usure + 1.5) / 4.);');
      sh.fragmentShader = `uniform float uT, uMouille, uNiv, uFin, uRel; uniform sampler2D uG, uRe; uniform vec4 uVx; uniform vec3 uCo, uAr; varying float vUs; varying vec3 vPm; varying vec3 vNm;
        float hm(float n){ return fract(sin(n * 91.345) * 47453.545); }
        float hm2(vec2 p){ p = fract(p * vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
        float nm(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hm2(i), hm2(i + vec2(1., 0.)), f.x), mix(hm2(i + vec2(0., 1.)), hm2(i + vec2(1., 1.)), f.x), f.y); }
        // x : épaisseur d'eau, y : pente latérale, z : traînée mouillée
        vec3 filet(vec2 p, float larg, float vit, float g){
          float c = floor(p.x / larg), a = hm(c + g); if (a > .62) return vec3(0.);
          float x = (fract(p.x / larg) - .5) * larg, y = p.y;
          float cx = (nm(vec2(y * 2.3, c * 7.1 + g)) - .5) * larg * .55 + sin(y * 5.1 + c) * larg * .06, d = x - cx;
          float w = larg * (.05 + .05 * hm(c * 3.7 + g)), tr = exp(-d * d / (w * w * 2.6));
          float ph = fract(y * (.35 + a * .3) + uT * vit * (.5 + a) + a * 9.), go = smoothstep(.0, .05, ph) * smoothstep(.34, .05, ph);
          float e = tr * (.28 + go); return vec3(e, -d / w * e, tr * (.5 + .5 * go)); }\n` + sh.fragmentShader
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          vec3 Nm = normalize(vNm); float paroi = smoothstep(.75, .35, abs(Nm.y)), solM = smoothstep(.75, .95, Nm.y);
          vec2 qm = vec2(abs(Nm.x) > abs(Nm.z) ? vPm.z : vPm.x, vPm.y), qv = abs(Nm.y) > .7 ? vPm.xz : qm;
          { vec4 G1 = texture2D(uG, qv * .19 + .13), G2 = texture2D(uG, qv * 1.55);
            diffuseColor.rgb *= (.58 + .84 * G1.r) * (.76 + .48 * G2.g); roughnessFactor = clamp(roughnessFactor * (.78 + .44 * G2.g), .05, 1.);
            if (uVx.x > .01) { // ce qui a coulé des rivets, des joints et du plafond
              float cb = texture2D(uG, vec2(qm.x * .9 + .37, qm.y * .035)).r * .55 + texture2D(uG, vec2(qm.x * 3.1, qm.y * .055 + .5)).r * .45, co = smoothstep(.52, .78, cb) * paroi * (.35 + .65 * G2.r) * uVx.x;
              diffuseColor.rgb = mix(diffuseColor.rgb, uCo * (.35 + 1.1 * G2.g), co * .7); roughnessFactor = mix(roughnessFactor, .82, co * .6); }
            if (uVx.y > .01) { // chaque grande marée a laissé sa ligne de sel, et de la vase au-dessous
              float lim = 1.05 + .03 * sin(qm.x * .83) + .02 * sin(qm.x * 2.1 + 1.3) + .02 * (G2.r - .5), hy = vPm.y, vase = paroi * smoothstep(lim, lim - .03, hy) * (.35 + .5 * smoothstep(lim, .1, hy)) * uVx.y;
              diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.46, .56, .42) + vec3(.003, .006, .0035), vase);
              float l = 0.; for (int i = 0; i < 4; i++) { float d = hy - lim + float(i * i) * .055 + float(i) * .06; l += exp(-d * d * 9000.) * (1. - .2 * float(i)) + .35 * smoothstep(-.05, 0., d) * step(d, 0.) * (1. - .2 * float(i)); }
              diffuseColor.rgb += vec3(.085, .086, .07) * l * smoothstep(.3, .75, G2.g) * paroi * uVx.y;
              float al = paroi * smoothstep(.55, .0, hy + (G1.r - .5) * .9) * smoothstep(.4, .62, G2.r) * uVx.y; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.016, .034, .012) * (.4 + 1.2 * G2.g), al * .85); }
            if (uVx.z > .01) { // sous la mer depuis des années : un gazon d'algues et de coquillages
              float al = smoothstep(.36, .62, G1.r * .55 + G2.r * .45 + .2 * Nm.y); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.02, .04, .018), vec3(.09, .085, .06), smoothstep(.6, .9, G2.a)) * (.4 + 1.3 * G2.g), al * .82 * uVx.z); roughnessFactor = mix(roughnessFactor, .95, al * uVx.z); }
            float ar = smoothstep(.4, 1., vUs + (G2.g - .5) * 1.2) * uVx.w, cr = clamp(-vUs, 0., 1.); diffuseColor.rgb = mix(diffuseColor.rgb, uAr * (.7 + .6 * G2.g), ar * .75) * (1. - .5 * cr); roughnessFactor = mix(roughnessFactor, .42, ar * .6); }
          float zone = smoothstep(.38, .62, nm(qm * vec2(.8, .22) + 3.7)), presM = smoothstep(9., 3., length(vViewPosition));
          vec3 fm = (filet(qm, .21, .22, 1.) + filet(qm + 3.3, .13, .34, 40.) * .7) * paroi * zone * uMouille;
          float flaque = solM * smoothstep(.46, .68, nm(vPm.xz * 1.15) * .7 + nm(vPm.xz * 3.1) * .3) * uMouille;
          float li = vPm.y - uNiv, bande = smoothstep(.10 + .22 * nm(qm * vec2(2.6, .7)), 0., li) * step(-.05, li); // l'eau remonte un peu dans les murs
          float hum = clamp(fm.z + paroi * zone * .30 + flaque + bande * paroi, 0., 1.) * min(1., uMouille * 4.);
          diffuseColor.rgb *= 1. - .45 * hum; roughnessFactor = mix(roughnessFactor, .07, clamp(fm.x * 1.3 + fm.z * .45 + flaque * .92, 0., .96));`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { vec3 tm = abs(Nm.x) > abs(Nm.z) ? vec3(0., 0., 1.) : vec3(1., 0., 0.), t1 = abs(Nm.y) > .7 ? vec3(1., 0., 0.) : tm, t2 = abs(Nm.y) > .7 ? vec3(0., 0., 1.) : vec3(0., 1., 0.);
            if (uFin > .5) { vec2 d = (texture2D(uRe, qv * 1.55).xy * 2. - 1.) * .55 + (texture2D(uRe, qv * 6.3 + .37).xy * 2. - 1.) * .6 * smoothstep(5., .8, length(vViewPosition)); normal = normalize(normal + (viewMatrix * vec4(t1 * d.x + t2 * d.y, 0.)).xyz * uRel); }
            normal = normalize(mix(normal, normalize((viewMatrix * vec4(Nm, 0.)).xyz) * faceDirection, clamp(fm.x * .8 + flaque * .85, 0., .9)) - (viewMatrix * vec4(tm, 0.)).xyz * fm.y * .55 * presM); }`);
    };
    m.customProgramCacheKey = () => 'mouille-kermor';
    return m;
  }

  // --- métaux qui ont vécu ----------------------------------------------------------
  // Une matière sans dessin à plaquer : tout se lit dans le volume de la pièce, donc rien
  // ne s'étire ni ne se répète. Fonderie grenue, oxyde par plaques et dans les creux,
  // arêtes polies par les mains.
  // o : seuil (0-1, plus bas = plus rongé), ox couleur de l'oxyde, vif métal nu, r relief, e échelle, photo : rouille photographiée
  function patine(m, o) {
    o = Object.assign({ seuil: 0.62, ox: 0x3f6a58, vif: 0xd9b26a, r: 0.5, e: 1, photo: false, poli: 1, dehors: 0 }, o);
    const u = { uG: grain, uRe: relief, uRo: photoRouille, uFin: fin, uPa: { value: new THREE.Vector4(o.seuil, o.r, o.poli, o.e) }, uOx: { value: new THREE.Color(o.ox) }, uVif: { value: new THREE.Color(o.vif) }, uDe: { value: o.dehors } };
    m.userData.patine = u;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = 'attribute float usure; varying float vUs; varying vec3 vPo, vNo;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        { float k = floor((usure + 1.5) / 4.); vUs = usure - 4. * k; vPo = position; vNo = normal;
          #ifdef USE_INSTANCING
            vPo = (instanceMatrix * vec4(position, 1.)).xyz; vNo = mat3(instanceMatrix) * normal;
          #endif
          vPo += vec3(k * .371, k * .713, k * .537); }`);
      sh.fragmentShader = `uniform sampler2D uG, uRe, uRo; uniform float uFin, uDe; uniform vec4 uPa; uniform vec3 uOx, uVif; uniform mat3 normalMatrix; varying float vUs; varying vec3 vPo, vNo;
        vec2 cotes(vec3 p, float i){ return i < .5 ? p.zy : i < 1.5 ? p.xz : p.xy; }
        vec3 axP; // grand axe, second axe, part du second
        void axes(vec3 b){ float a = b.x > b.y ? (b.x > b.z ? 0. : 2.) : (b.y > b.z ? 1. : 2.), c = a < .5 ? (b.y > b.z ? 1. : 2.) : a < 1.5 ? (b.x > b.z ? 0. : 2.) : (b.x > b.y ? 0. : 1.), u = a < .5 ? b.x : a < 1.5 ? b.y : b.z, v = c < .5 ? b.x : c < 1.5 ? b.y : b.z; axP = vec3(a, c, uFin > .5 ? v / (u + v) : 0.); } // qualité basse : une seule projection
        vec4 trois(sampler2D s, vec3 p){ vec3 X = dFdx(p), Y = dFdy(p); vec4 a = textureGrad(s, cotes(p, axP.x), cotes(X, axP.x), cotes(Y, axP.x)); return axP.z < .03 ? a : mix(a, textureGrad(s, cotes(p, axP.y), cotes(X, axP.y), cotes(Y, axP.y)), axP.z); }\n` + sh.fragmentShader
        .replace('#include <map_fragment>', `#include <map_fragment>
          vec3 bP = normalize(vNo); bP *= bP; bP *= bP; axes(bP); vec3 pP = vPo * uPa.w;
          vec4 g1P = trois(uG, pP * .8), g2P = trois(uG, pP * 4.1 + .3); float crP = clamp(-vUs, 0., 1.), saP = clamp(vUs, 0., 1.);
          float oxP = smoothstep(uPa.x, uPa.x + .16, g1P.r * .58 + g2P.r * .42 + crP * .3 - saP * .1 + uDe * .22), viP = smoothstep(.45, 1.05, saP + (g2P.g - .5) * .9) * (1. - oxP * .75) * uPa.z;
          diffuseColor.rgb *= (.72 + .56 * g2P.g) * (.8 + .4 * g1P.r) * (1. - .55 * crP);
          diffuseColor.rgb = mix(diffuseColor.rgb, ${o.photo ? 'trois(uRo, pP * .9).rgb * (.45 + .7 * g2P.g)' : 'uOx * (.45 + 1.1 * g2P.g)'}, oxP); diffuseColor.rgb = mix(diffuseColor.rgb, uVif * (.75 + .5 * g2P.g), viP * .8);`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          roughnessFactor = clamp(mix(mix(roughnessFactor * (.72 + .62 * g2P.g) + .16 * g2P.b, .93, oxP), .26, viP * .7), .05, 1.);`)
        .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
          metalnessFactor = mix(metalnessFactor, .08, oxP);`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          if (uFin > .5) { vec3 q = pP * 4.1 + .3, X = dFdx(q), Y = dFdy(q), v = vec3(0.); for (int i = 0; i < 2; i++) { float k = i == 0 ? axP.x : axP.y, w = i == 0 ? 1. - axP.z : axP.z; vec2 a = (textureGrad(uRe, cotes(q, k), cotes(X, k), cotes(Y, k)).xy * 2. - 1.) * w; v += k < .5 ? vec3(0., a.y, a.x) : k < 1.5 ? vec3(a.x, 0., a.y) : vec3(a.x, a.y, 0.); }
            normal = normalize(normal + (normalMatrix * v) * uPa.y * (.55 + .9 * oxP) * (1. - viP * .7)); }`);
    };
    m.customProgramCacheKey = () => 'patine-' + (o.photo ? 'p' : 'c');
    return m;
  }

  // --- ombres de contact ------------------------------------------------------------
  // Occlusion ambiante lue dans la profondeur : les recoins et les pieds foncent.
  const plein = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  const occlusion = () => new THREE.ShaderMaterial({
    depthTest: false, uniforms: { prof: { value: null }, pInv: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() }, ech: { value: new THREE.Vector2(1, 1) } }, vertexShader: plein,
    fragmentShader: `uniform sampler2D prof; uniform mat4 pInv; uniform vec2 px, ech; varying vec2 u;
      vec3 lieu(vec2 q){ vec4 h = pInv * vec4(vec3(q, texture2D(prof, q).r) * 2. - 1., 1.); return h.xyz / h.w; }
      void main(){ vec3 p = lieu(u); if (-p.z > 17.) { gl_FragColor = vec4(1., -p.z, 0., 1.); return; }
        vec3 a = lieu(u + vec2(px.x, 0.)) - p, b = p - lieu(u - vec2(px.x, 0.)), c = lieu(u + vec2(0., px.y)) - p, d = p - lieu(u - vec2(0., px.y));
        vec3 n = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(d.z) ? c : d));
        float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), s = 0.; vec2 R = min(ech * .42 / -p.z, vec2(.16));
        for (int i = 0; i < 12; i++) { float k = (float(i) + .5) / 12., g = float(i) * 2.39996 + j * 6.2832; vec3 v = lieu(u + vec2(cos(g), sin(g)) * R * sqrt(k)) - p; float l = length(v); s += max(dot(v, n) / (l + .001) - .14, 0.) * smoothstep(.62, .08, l); }
        float o = pow(clamp(1. - s * .21, 0., 1.), 1.5); gl_FragColor = vec4(mix(o, 1., smoothstep(8., 16., -p.z)), -p.z, 0., 1.); }`,
  });
  const lisser = () => new THREE.ShaderMaterial({ // flou qui respecte les arêtes
    depthTest: false, uniforms: { a: { value: null }, d: { value: new THREE.Vector2() } }, vertexShader: plein,
    fragmentShader: 'uniform sampler2D a; uniform vec2 d; varying vec2 u; void main(){ vec2 c = texture2D(a, u).rg; float s = c.r, w = 1.; for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec2 q = texture2D(a, u + d * float(i)).rg; float k = exp(-float(i * i) * .13) * step(abs(q.g - c.g), .06 + c.g * .045); s += q.r * k; w += k; } gl_FragColor = vec4(s / w, c.g, 0., 1.); }',
  });

  // --- objectif mouillé, chaleur, obscurité : morceaux du rendu final -----------------
  const OBJECTIF = `
    vec2 gouttes(vec2 p, float t){ vec2 s = vec2(0.);
      for (int c = 0; c < 2; c++) { float e = c == 0 ? 5.5 : 11.; vec2 q = p * vec2(e, e * .8); q.y += c == 0 ? t * .09 * (1. + floor(mod(q.x, 3.))) : 0.;
        vec2 i = floor(q), f = fract(q) - .5; float r1 = h(i + 7.7), r2 = h(i + 19.3), vie = fract(r1 * 9. + t * (.03 + r2 * .05));
        vec2 k = f - (vec2(r1, r2) - .5) * .5; k.y *= .82; float ra = (.09 + .2 * r2) * smoothstep(0., .12, vie) * smoothstep(1., .7, vie) * step(.42, r1), l = length(k);
        if (ra > .004) s += -k * (1. - smoothstep(ra * .55, ra, l)) * (c == 0 ? .34 : .2); }
      return s; }`;

  // --- ciel -------------------------------------------------------------------
  // Diffusion simple (Rayleigh + Mie) intégrée le long du regard, pour le soleil
  // et la lune, dans une petite texture relue par le ciel et par la mer.
  const CARTE = `
    vec2 versCarte(vec3 d) { float e = asin(clamp(d.y, -1., 1.)) / 1.5708; return vec2(atan(d.z, d.x) / 6.28318 + .5, .5 + .5 * sign(e) * sqrt(abs(e))); }`;
  const ciel = {
    u: { soleil: { value: new THREE.Vector3(0, -1, 0) }, lune: { value: new THREE.Vector3(0.45, 0.4, -0.8).normalize() }, fSoleil: { value: 13 }, fLune: { value: 0.5 } },
    rt: null, scene: null,
  };
  function preparerCiel() {
    ciel.rt = new THREE.WebGLRenderTarget(256, 128, { type: THREE.HalfFloatType, generateMipmaps: false, depthBuffer: false, wrapS: THREE.RepeatWrapping });
    ciel.scene = new THREE.Scene();
    ciel.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: ciel.u, depthTest: false,
      vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `
        uniform vec3 soleil, lune; uniform float fSoleil, fLune; varying vec2 u;
        const float RT = 6360., RA = 6420., HR = 8., HM = 1.2; // en kilomètres
        const vec3 BR = vec3(5.8e-3, 13.5e-3, 33.1e-3); const float BM = 11e-3;
        vec2 bord(vec3 o, vec3 d, float r) { float b = dot(o, d), c = dot(o, o) - r * r, h = b * b - c; if (h < 0.) return vec2(1e5, -1e5); h = sqrt(h); return vec2(-b - h, -b + h); }
        vec2 colonne(vec3 p, vec3 l) { // épaisseur optique vers l'astre
          vec2 s = bord(p, l, RA); float ds = s.y / 6.; vec2 o = vec2(0.);
          for (int i = 0; i < 6; i++) { float h = length(p + l * ds * (float(i) + .5)) - RT; if (h < -2.) return vec2(1e3); h = max(h, 0.); o += exp(-h / vec2(HR, HM)) * ds; }
          return o; }
        vec3 diffuser(vec3 d, vec3 l, float force) {
          vec3 o = vec3(0., RT + .05, 0.); float fin = bord(o, d, RA).y; vec2 g = bord(o, d, RT - .3); if (g.x > 0.) fin = min(fin, g.x);
          float ds = fin / 14., mu = dot(d, l), gg = .76; vec2 od = vec2(0.); vec3 sR = vec3(0.), sM = vec3(0.);
          for (int i = 0; i < 14; i++) {
            vec3 p = o + d * ds * (float(i) + .5); vec2 h = exp(-max(length(p) - RT, 0.) / vec2(HR, HM)) * ds; od += h;
            vec2 c = colonne(p, l) + od; vec3 a = exp(-(BR * c.x + BM * 1.1 * c.y)); sR += h.x * a; sM += h.y * a; }
          float pR = .0597 * (1. + mu * mu), pM = .1194 * (1. - gg * gg) * (1. + mu * mu) / ((2. + gg * gg) * pow(1. + gg * gg - 2. * gg * mu, 1.5));
          return force * (sR * BR * pR + sM * BM * pM); }
        void main() {
          float a = (u.x - .5) * 6.28318, v = u.y * 2. - 1., e = sign(v) * v * v * 1.5708; e = max(e, -.02);
          vec3 d = vec3(cos(e) * cos(a), sin(e), cos(e) * sin(a));
          vec3 c = diffuser(d, soleil, fSoleil) + diffuser(d, lune, fLune) * vec3(.72, .92, 1.1);
          gl_FragColor = vec4(c + vec3(.0012, .0030, .0036), 1.); }`,
    })));
  }

  const domeMat = () => new THREE.ShaderMaterial({
    uniforms: { carte: { value: ciel.rt.texture }, soleil: ciel.u.soleil, lune: ciel.u.lune, t: temps }, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D carte; uniform vec3 soleil, lune; uniform float t; varying vec3 d; ${CARTE}
      float h3(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
      void main(){ vec3 r = normalize(d); vec3 c = texture2D(carte, versCarte(r)).rgb; float lum = dot(c, vec3(.3,.6,.1));
        vec3 g = floor(r * 210.); float e = h3(g); c += vec3(.8,.95,1.) * step(.9975, e) * (.35 + .3 * sin(t * 2. + e * 900.)) * smoothstep(.12, .0, lum) * smoothstep(.02, .3, r.y);
        float m = dot(r, lune); float cr = .72 + .45 * n3(r * 95.); c += vec3(.95,1.02,1.) * smoothstep(.99945, .99955, m) * cr * 1.7 * smoothstep(.02, -.12, soleil.y);
        c += vec3(1.,.78,.5) * smoothstep(.99955, .99975, dot(r, soleil)) * 26. * smoothstep(-.01, .02, r.y);
        // nuages en bancs, éclairés par le ciel qui les entoure et par l'astre
        vec2 q = r.xz / max(r.y + .12, .05); float nu = n3(vec3(q * 1.1 + t * .008, 1.)) * .55 + n3(vec3(q * 2.7 - t * .011, 5.)) * .3 + n3(vec3(q * 6.1, 9.)) * .15; nu = smoothstep(.47, .78, nu) * smoothstep(.0, .16, r.y);
        vec3 bo = c * .55 + texture2D(carte, versCarte(normalize(vec3(r.x, .06, r.z)))).rgb * .75 + vec3(.5,.62,.66) * .10 * pow(max(m, 0.), 6.);
        c = mix(c, bo, nu * .82); gl_FragColor = vec4(c, 1.); }`,
  });

  // Océan : grille polaire, houle, reflets du ciel calculé, écume, perspective aérienne.
  const oceanMat = () => new THREE.ShaderMaterial({
    uniforms: { carte: { value: ciel.rt.texture }, soleil: ciel.u.soleil, lune: ciel.u.lune, t: temps, phare: { value: new THREE.Vector4(0, 0, 0, 0) }, posPhare: { value: new THREE.Vector3() }, oeil: { value: new THREE.Vector3() } },
    vertexShader: `uniform float t; varying vec3 w; varying vec3 n; varying float cr; ${GERSTNER}
      void main(){ vec4 p = modelMatrix * vec4(position, 1.); float loin = smoothstep(260., 30., length(p.xz)); vec3 n2; vec3 a = gerstner(p.xz, t, .34 * loin, 6.5, n); vec3 b = gerstner(p.zx * vec2(1., -1.) + 7., t * .9, .13 * loin, 2.1, n2);
        p.xyz += a + b; n = normalize(vec3(n.xz + n2.xz, 1.).xzy); cr = (a.y + b.y) / .47; w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: `uniform sampler2D carte; uniform vec3 soleil, lune, posPhare, oeil; uniform vec4 phare; uniform float t; varying vec3 w; varying vec3 n; varying float cr; ${CARTE} ${RIDES}
      float eclat(vec3 r, vec3 l, float k){ return pow(max(dot(r, l), 0.), k); }
      void main(){ vec3 v = normalize(oeil - w); float D = distance(oeil, w), pr = 1. / (1. + D * .03);
        vec2 q = rides(w.xz * .55, t) * .020 + rides(w.zx * 1.7 + 3., t * 1.3) * .010; vec3 N = normalize(n - vec3(q.x, 0., q.y) * (.35 + pr));
        vec3 r = reflect(-v, N); r.y = abs(r.y); float F = .02 + .98 * pow(1. - max(dot(N, v), 0.), 5.);
        vec3 refl = texture2D(carte, versCarte(r)).rgb; vec3 zen = texture2D(carte, versCarte(vec3(0., 1., 0.))).rgb;
        vec3 fond = vec3(.012, .075, .068) * (zen * 5. + .012) + vec3(.02, .16, .13) * max(cr, 0.) * zen * 5.;
        vec3 c = mix(fond, refl, F);
        c += vec3(.75,.95,1.) * (eclat(r, lune, 240.) * 1.6 + eclat(r, lune, 24.) * .05) * step(.0, lune.y);
        c += vec3(1.,.62,.32) * (eclat(r, soleil, 320.) * 22. + eclat(r, soleil, 26.) * .5) * smoothstep(-.05, .03, soleil.y);
        vec3 lp = w - posPhare; float ld = length(lp.xz); float f = pow(max(dot(normalize(lp.xz), phare.xy), 0.), 900.) + pow(max(-dot(normalize(lp.xz), phare.xy), 0.), 900.); c += vec3(1.,.82,.5) * f * phare.z / (1. + ld * .02) * (.15 + F);
        float e = bosse(w.xz * 1.9, t * .5) * .16 + bosse(w.zx * 4.3, t * .7) * .1; float ec = smoothstep(.55, 1.05, cr + e) * smoothstep(120., 12., D); c = mix(c, (zen * 6. + vec3(.02,.03,.032)) * .7, ec * .75);
        vec3 hor = texture2D(carte, versCarte(normalize(vec3(-v.x, .012, -v.z)))).rgb; c = mix(c, hor, 1. - exp(-D * .0042)); gl_FragColor = vec4(c, 1.); }`,
  });

  // --- brume et lumière diffusée ---------------------------------------------------
  // Un bruit doux qui se répète sans couture : quatre motifs, un par canal.
  function bruitBrume() {
    const N = 128, d = new Uint8Array(N * N * 4), g = (n, k) => { const t = new Float32Array(n * n); let s = 7919 * (k + 1) + n; for (let i = 0; i < t.length; i++) { s = (s * 16807) % 2147483647; t[i] = s / 2147483647; } return t; };
    for (let k = 0; k < 4; k++) {
      const oct = [4, 8, 16, 32].map((n) => [n, g(n, k)]), v = new Float32Array(N * N); let mn = 9, mx = -9;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let a = 0, p = 0.53; for (const [n, t] of oct) { const u = (x / N) * n, w = (y / N) * n, x0 = u | 0, y0 = w | 0, l = (q) => q * q * (3 - 2 * q), fx = l(u - x0), fy = l(w - y0), x1 = (x0 + 1) % n, y1 = (y0 + 1) % n; a += p * ((t[y0 * n + x0] * (1 - fx) + t[y0 * n + x1] * fx) * (1 - fy) + (t[y1 * n + x0] * (1 - fx) + t[y1 * n + x1] * fx) * fy); p *= 0.5; } v[y * N + x] = a; mn = Math.min(mn, a); mx = Math.max(mx, a); }
      for (let i = 0; i < v.length; i++) d[i * 4 + k] = Math.round(((v[i] - mn) / (mx - mn)) * 255);
    }
    const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
  }
  // On avance le long de chaque rayon. L'air chargé d'eau éteint ce qui est derrière lui
  // (loi de Beer-Lambert) et renvoie vers l'œil une part de chaque lampe, surtout quand
  // elle est face à nous (fonction de phase à deux lobes). La carte d'ombre dit à chaque
  // pas si l'air est éclairé : les silhouettes découpent de vrais faisceaux.
  // Résultat : rvb = lumière diffusée, a = ce qui passe de la lumière d'arrière-plan.
  function volumetrie() {
    const v3 = () => new THREE.Vector3();
    return new THREE.ShaderMaterial({
      depthTest: false,
      uniforms: {
        nappe: { value: 0 }, sol: { value: 0 }, prof: { value: null }, bruit: { value: bruitBrume() }, inv: { value: new THREE.Matrix4() }, oeil: { value: v3() }, t: temps, nb: { value: 14 }, dens: { value: 0.04 }, port: { value: 16 }, amb: { value: v3() },
        lP: { value: [v3(), v3()] }, lD: { value: [v3(), v3()] }, lC: { value: [v3(), v3()] }, lA: { value: [new THREE.Vector2(), new THREE.Vector2()] },
        lM: { value: [new THREE.Matrix4(), new THREE.Matrix4()] }, o0: { value: null }, o1: { value: null },
        pP: { value: [0, 1, 2, 3, 4].map(v3) }, pC: { value: [0, 1, 2, 3, 4].map(v3) },
      },
      vertexShader: plein,
      fragmentShader: `
        #include <packing>
        uniform sampler2D prof, bruit, o0, o1; uniform mat4 inv; uniform vec3 oeil, amb; uniform float t, dens, nappe, sol, port; uniform int nb;
        uniform vec3 lP[2], lD[2], lC[2]; uniform vec2 lA[2]; uniform mat4 lM[2]; uniform vec3 pP[5], pC[5]; varying vec2 u;
        float hg(float c, float g){ float k = 1. + g * g - 2. * g * c; return (1. - g * g) / (12.566 * k * sqrt(k)); }
        float phase(float c){ return .72 * hg(c, .68) + .28 * hg(c, -.22); } // gouttelettes : fort vers l'avant, un peu vers l'arrière
        float jour(sampler2D o, mat4 M, vec3 x){ vec4 s = M * vec4(x, 1.); s.xyz /= s.w; if (s.x < 0. || s.x > 1. || s.y < 0. || s.y > 1. || s.z > 1.) return 1.; return step(s.z - .0015, unpackRGBAToDepth(texture2D(o, s.xy))); }
        float brume(vec3 x){ // des bancs qui dérivent, plus denses au ras du sol
          vec2 a = texture2D(bruit, x.xz * .085 + vec2(t * .0065, -t * .0042) + x.y * .031).rg, b = texture2D(bruit, x.zy * vec2(.17, .23) + vec2(-t * .0085, t * .0058) + x.x * .043).ba;
          float n = a.x * .5 + b.x * .3 + a.y * b.y * .5, h = max(x.y - sol, 0.);
          return .35 + 1.5 * smoothstep(.22, .86, n) + nappe * exp(-h * 2.1) * (.25 + 1.5 * smoothstep(.3, .8, a.y * .6 + b.y * .4)); }
        vec3 lampe(int i, vec3 x, vec3 r, float ombre){ vec3 v = x - lP[i]; float d = length(v); v /= d; float c = smoothstep(lA[i].x, mix(lA[i].y, 1., .7), dot(v, lD[i])); return lC[i] * (c * ombre * phase(dot(v, -r)) * exp(-dens * d) / (pow(d, 1.7) + .06) * smoothstep(0., 1.7, d)); }
        void main(){
          float z = texture2D(prof, u).r; vec4 h = inv * vec4(vec3(u, z) * 2. - 1., 1.); vec3 r = h.xyz / h.w - oeil; float L0 = length(r), L = min(L0, port); r = normalize(r);
          float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), T = 1., a = 0.; vec3 s = vec3(0.);
          for (int i = 0; i < 28; i++) { if (i >= nb) break; // des pas courts près de l'œil, plus longs au loin
            float b = pow(float(i + 1) / float(nb), 1.4) * L, ds = b - a; vec3 x = oeil + r * (a + j * ds); a = b;
            float k = dens * brume(x), e = exp(-k * ds); vec3 l = amb;
            if (lC[0].g > 0.) l += lampe(0, x, r, jour(o0, lM[0], x));
            if (dot(lC[1], vec3(1.)) > 0.) l += lampe(1, x, r, jour(o1, lM[1], x));
            s += l * T * (1. - e); T *= e; }
          for (int i = 0; i < 5; i++) { if (dot(pC[i], vec3(1.)) <= 0.) continue; // halo d'une petite lampe : l'intégrale exacte, sans bord visible
            vec3 q = oeil - pP[i]; float b = dot(r, q), hh = sqrt(max(dot(q, q) - b * b, 0.) + .075), D = length(q);
            s += pC[i] * (dens * .0796 * 1.35 * exp(-dens * D)) * (atan((L0 + b) / hh) - atan(b / hh)) / hh; }
          gl_FragColor = vec4(min(s, vec3(8.)), T); }`,
    });
  }
  // Flou croisé qui respecte les arêtes : la brume ne bave pas d'un objet sur l'autre.
  const lisserBrume = () => new THREE.ShaderMaterial({
    depthTest: false, uniforms: { a: { value: null }, prof: { value: null }, d: { value: new THREE.Vector2() }, pf: { value: new THREE.Vector2() } }, vertexShader: plein,
    fragmentShader: `uniform sampler2D a, prof; uniform vec2 d, pf; varying vec2 u; float dist(vec2 q){ return pf.y / (texture2D(prof, q).r * 2. - 1. + pf.x); }
      void main(){ float c = dist(u); vec4 s = texture2D(a, u); float w = 1.; for (int i = -4; i <= 4; i++) { if (i == 0) continue; vec2 q = u + d * float(i); float g = dist(q), k = exp(-float(i * i) * .1) / (1. + pow(abs(g - c) / (.08 + c * .05), 2.) * 6.); s += texture2D(a, q) * k; w += k; } gl_FragColor = s / w; }`,
  });

  // --- diffusion dans l'objectif et dans l'air ---------------------------------------
  // L'image est réduite de moitié en moitié, puis remontée : chaque lumière s'étale
  // d'autant moins fort qu'on s'en éloigne, sans seuil ni bord.
  const reduire = () => new THREE.ShaderMaterial({
    depthTest: false, uniforms: { a: { value: null }, d: { value: new THREE.Vector2() }, pre: { value: 0 } }, vertexShader: plein,
    fragmentShader: `uniform sampler2D a; uniform vec2 d; uniform float pre; varying vec2 u;
      vec3 l(float x, float y){ vec3 c = texture2D(a, u + d * vec2(x, y)).rgb; float m = c.r + c.g + c.b; return m >= 0. && m < 1e5 ? min(c, vec3(24.)) : vec3(0.); }
      vec4 g(vec3 a, vec3 b, vec3 c, vec3 e, float k){ vec3 m = (a + b + c + e) * .25; float w = pre > .5 ? k / (1. + max(m.r, max(m.g, m.b))) : k; return vec4(m * w, w); }
      void main(){ vec3 A = l(-2., 2.), B = l(0., 2.), C = l(2., 2.), D = l(-2., 0.), E = l(0., 0.), F = l(2., 0.), G = l(-2., -2.), H = l(0., -2.), I = l(2., -2.);
        vec4 s = g(l(-1., 1.), l(1., 1.), l(-1., -1.), l(1., -1.), .5) + g(A, B, D, E, .125) + g(B, C, E, F, .125) + g(D, E, G, H, .125) + g(E, F, H, I, .125); gl_FragColor = vec4(s.rgb / s.a, 1.); }`,
  });
  const remonter = () => new THREE.ShaderMaterial({
    depthTest: false, uniforms: { a: { value: null }, b: { value: null }, d: { value: new THREE.Vector2() }, k: { value: 0.6 } }, vertexShader: plein,
    fragmentShader: `uniform sampler2D a, b; uniform vec2 d; uniform float k; varying vec2 u; vec3 l(float x, float y){ return texture2D(b, u + d * vec2(x, y)).rgb; }
      void main(){ vec3 s = l(0., 0.) * .25 + (l(1., 0.) + l(-1., 0.) + l(0., 1.) + l(0., -1.)) * .125 + (l(1., 1.) + l(-1., 1.) + l(1., -1.) + l(-1., -1.)) * .0625; gl_FragColor = vec4(mix(texture2D(a, u).rgb, s, k), 1.); }`,
  });

  window.Nuances = { temps, niveau, eau, dessous, onduler, mouiller, patine, grain, relief, photoRouille, fin, occlusion, lisser, OBJECTIF, ciel, preparerCiel, domeMat, oceanMat, volumetrie, lisserBrume, reduire, remonter };
})();
