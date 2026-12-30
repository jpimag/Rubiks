// Modèles et matières photographiées, rangés dans la page elle-même.
// Modeles.creer(nom) -> { objet, os, mat } ; Modeles.humain(nom) -> pantin articulé.
(function () {
  'use strict';
  const V = (x, y, z) => new THREE.Vector3(x, y, z), BAS = V(0, -1, 0);
  let fiches = {}, octets = null; const images = {}, geos = {}, mats = {};

  function base64(t) {
    if (Uint8Array.fromBase64) return Uint8Array.fromBase64(t);
    const o = new Uint8Array(Math.floor((t.length * 3) / 4) - (t.endsWith('==') ? 2 : t.endsWith('=') ? 1 : 0)), pas = 1 << 20;
    for (let i = 0, k = 0; i < t.length; i += pas) { const s = atob(t.slice(i, i + pas)); for (let j = 0; j < s.length; j++) o[k++] = s.charCodeAt(j); }
    return o;
  }
  const bloc = (f, c) => (f.blocs[c] ? octets.subarray(f.blocs[c][0], f.blocs[c][0] + f.blocs[c][1]) : null);
  const vue = (f, c, T) => { const b = bloc(f, c); return b && new T(b.slice().buffer); };

  function decoder(b) {
    const blob = new Blob([b], { type: 'image/webp' });
    const parImage = () => new Promise((ok, non) => { const i = new Image(), u = URL.createObjectURL(blob); i.onload = () => { URL.revokeObjectURL(u); ok(i); }; i.onerror = () => non(new Error('image illisible')); i.src = u; });
    return window.createImageBitmap ? createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }).catch(parImage) : parImage();
  }

  async function preparer(progres) {
    const j = document.getElementById('modeles-index'), d = document.getElementById('modeles-donnees');
    fiches = JSON.parse(j.textContent); octets = base64(d.textContent.trim()); d.remove();
    const l = []; for (const n in fiches) for (const c of ['tc', 'tn', 'to', 'te']) if (fiches[n].blocs[c]) l.push([n, c]);
    let fait = 0;
    await Promise.all(l.map(async ([n, c]) => {
      const t = new THREE.Texture(await decoder(bloc(fiches[n], c)));
      t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (c === 'tc' || c === 'te') t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
      images[n + c] = t; progres(++fait / l.length);
    }));
  }

  function geometrie(nom) {
    if (geos[nom]) return geos[nom];
    const f = fiches[nom], g = new THREE.BufferGeometry(), p = vue(f, 'p', Uint16Array), m = vue(f, 'm', Int8Array), u = vue(f, 'u', Uint16Array), P = new Float32Array(f.n * 3), N = new Float32Array(f.n * 3), U = new Float32Array(f.n * 2);
    for (let i = 0; i < f.n; i++) { for (let q = 0; q < 3; q++) { P[i * 3 + q] = f.min[q] + (p[i * 3 + q] / 65535) * f.e; N[i * 3 + q] = m[i * 3 + q] / 127; } U[i * 2] = u[i * 2] / 65535; U[i * 2 + 1] = u[i * 2 + 1] / 65535; }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    g.setIndex(new THREE.BufferAttribute(vue(f, 'x', f.n > 65535 ? Uint32Array : Uint16Array), 1));
    // Une normale nulle donne des points noirs : on la remplace par celle de la face.
    { const X = g.index.array, a = V(0, 0, 0), b = V(0, 0, 0), c = V(0, 0, 0), nul = (i) => Math.abs(N[i * 3]) + Math.abs(N[i * 3 + 1]) + Math.abs(N[i * 3 + 2]) < 0.3; for (let i = 0; i < X.length; i += 3) for (let q = 0; q < 3; q++) { const k = X[i + q]; if (!nul(k)) continue; a.fromArray(P, X[i] * 3); b.fromArray(P, X[i + 1] * 3).sub(a); c.fromArray(P, X[i + 2] * 3).sub(a); b.cross(c); if (b.lengthSq() > 0) b.normalize().toArray(N, k * 3); else N[k * 3 + 1] = 1; } }
    if (f.os) { g.setAttribute('skinIndex', new THREE.BufferAttribute(vue(f, 'j', Uint8Array), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(vue(f, 'w', Uint8Array), 4, true)); }
    return (geos[nom] = g);
  }

  // Vêtements reteints : un masque dit où sont le bonnet (rouge), la salopette (vert) et la
  // chemise (bleu, avec les rayures). On garde les plis de la photo, on change la couleur.
  const lin = (c) => new THREE.Color(c);
  function reteindre(m, nom, q) {
    if (q === 'bronze') { // la photo ne sert plus que de relief : creux sombres, bosses vert-de-gris
      m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        { float l = pow(clamp(dot(diffuseColor.rgb, vec3(.2126, .7152, .0722)) / .5, 0., 1.), .7), c = fract(sin(dot(floor(vMapUv * 90.), vec2(12.9, 78.2))) * 43758.5) * .12;
          diffuseColor.rgb = mix(vec3(.035, .04, .026), mix(vec3(.11, .085, .035), vec3(.07, .185, .14), smoothstep(.18, .75, l + c)), smoothstep(.0, .5, l + c)); }`); };
      m.customProgramCacheKey = () => 'bronze'; return;
    }
    const masque = images[nom + '_tenuetc']; masque.colorSpace = THREE.NoColorSpace; const u = { tenueM: { value: masque }, tBonnet: { value: lin(q.bonnet) }, tSalopette: { value: lin(q.salopette) }, tChemise: { value: lin(q.chemise) }, tRaie: { value: lin(q.raie === undefined ? q.chemise : q.raie) } };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.fragmentShader = 'uniform sampler2D tenueM; uniform vec3 tBonnet, tSalopette, tChemise, tRaie;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        { vec3 q = texture2D(tenueM, vMapUv).rgb; float l = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722));
          diffuseColor.rgb = mix(diffuseColor.rgb, tBonnet * min(1.7, l / .15), smoothstep(.3, .7, q.r));
          diffuseColor.rgb = mix(diffuseColor.rgb, tSalopette * min(1.7, l / .085), smoothstep(.3, .7, q.g));
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(tRaie, tChemise, smoothstep(.62, .84, q.b)) * min(1.25, l / .45), smoothstep(.16, .4, q.b)); }`);
    };
    m.customProgramCacheKey = () => 'tenue';
  }

  // extra : réglages en plus (color, roughness, metalness, emissiveIntensity, side, tenue…)
  function matiere(nom, extra) {
    const cle = nom + JSON.stringify(extra || {}); if (mats[cle]) return mats[cle];
    const f = fiches[nom], im = (c) => images[nom + c], o = { map: im('tc'), metalness: f.metal || 0, roughness: f.rug === undefined ? 0.8 : f.rug };
    if (im('tn')) { o.normalMap = im('tn'); o.normalScale = new THREE.Vector2(1, -1); }
    if (im('to')) { o.roughnessMap = o.metalnessMap = o.aoMap = im('to'); o.metalness = o.roughness = 1; }
    if (im('te')) { o.emissiveMap = im('te'); o.emissive = 0xffffff; o.emissiveIntensity = 1; }
    const { tenue, ...reste } = extra || {}, m = mats[cle] = new THREE.MeshStandardMaterial(Object.assign(o, reste)); if (tenue) reteindre(m, nom, tenue);
    return m;
  }

  function creer(nom, extra) {
    const f = fiches[nom], g = geometrie(nom), mat = matiere(nom, extra); let m;
    if (!f.os) { m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return { objet: m, mat }; }
    m = new THREE.SkinnedMesh(g, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
    const os = {}, bones = f.os.map(([n]) => (os[n] = new THREE.Bone())), inv = f.os.map((o) => new THREE.Matrix4().makeTranslation(-o[2], -o[3], -o[4]));
    f.os.forEach(([n, p, x, y, z], i) => { const q = f.os[p]; bones[i].name = n; bones[i].position.set(x - (q ? q[2] : 0), y - (q ? q[3] : 0), z - (q ? q[4] : 0)); if (q) bones[p].add(bones[i]); });
    const G = new THREE.Group(); G.add(bones[0], m); m.bind(new THREE.Skeleton(bones, inv), new THREE.Matrix4());
    return { objet: G, os, mat, mesh: m };
  }
  const repos = (nom, os) => { const o = fiches[nom].os.find((q) => q[0] === os); return V(o[2], o[3], o[4]); };

  // Un corps humain dont les membres pendent droit au repos : chaque articulation est
  // un groupe qu'on fait tourner, l'os suit avec la correction de sa pose d'origine.
  function humain(nom, extra) {
    const f = fiches[nom], g = geometrie(nom), mat = matiere(nom, extra), P = {}; f.os.forEach((o) => (P[o[0]] = V(o[2], o[3], o[4])));
    const mesh = new THREE.SkinnedMesh(g, mat); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
    const G = new THREE.Group(), bones = {}, noeud = (parent, pos, os, q) => { const c = new THREE.Group(), b = new THREE.Bone(); c.position.copy(pos); parent.add(c); c.add(b); if (q) b.quaternion.copy(q); b.name = os; bones[os] = b; return c; };
    const vers = (a, b) => { const d = P[b].clone().sub(P[a]); return { l: d.length(), q: new THREE.Quaternion().setFromUnitVectors(d.normalize(), BAS) }; };
    const jg = ['G', 'D'].map((c) => ({ a: vers('ha' + c, 'ge' + c), b: vers('ge' + c, 'pi' + c) })), h = jg[0].a.l + jg[0].b.l + P.piG.y + (P.bassin.y - P.haG.y);
    const corps = noeud(G, V(0, h, 0), 'bassin'), buste = noeud(corps, P.torse.clone().sub(P.bassin), 'torse'), haut = noeud(buste, P.poitrine.clone().sub(P.torse), 'poitrine'), tete = noeud(haut, P.tete.clone().sub(P.poitrine), 'tete');
    const bras = [], jambes = [];
    ['G', 'D'].forEach((c, i) => {
      const s = i ? 1 : -1, a = vers('ep' + c, 'co' + c), b = vers('co' + c, 'po' + c), ep = noeud(haut, P['ep' + c].clone().sub(P.poitrine), 'ep' + c, a.q), co = noeud(ep, V(0, -a.l, 0), 'co' + c, b.q), po = noeud(co, V(0, -b.l, 0), 'po' + c, b.q); bras.push({ ep, co, po, s });
      const u = jg[i], ha = noeud(corps, P['ha' + c].clone().sub(P.bassin), 'ha' + c, u.a.q), ge = noeud(ha, V(0, -u.a.l, 0), 'ge' + c, u.b.q), pi = noeud(ge, V(0, -u.b.l, 0), 'pi' + c); jambes.push({ ha, ge, pi, s });
    });
    G.add(mesh); mesh.bind(new THREE.Skeleton(f.os.map((o) => bones[o[0]]), f.os.map((o) => new THREE.Matrix4().makeTranslation(-o[2], -o[3], -o[4]))), new THREE.Matrix4());
    return { objet: G, mesh, mat, corps, buste, haut, tete, bras, jambes, h, repos: P, l1: jg[0].a.l, l2: jg[0].b.l };
  }

  window.Modeles = { preparer, creer, humain, matiere, repos, geometrie, image: (n) => images[n], a: (n) => !!fiches[n] };
})();
