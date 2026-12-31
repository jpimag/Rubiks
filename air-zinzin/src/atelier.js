// Atelier : petites pièces 3D assemblées en gros morceaux colorés, pour peu d'appels de dessin.
(function () {
  'use strict';
  const T = window.THREE, cache = new Map(), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), S = new T.Vector3(), C = new T.Color(), N3 = new T.Matrix3();
  const garde = (cle, f) => { let g = cache.get(cle); if (!g) { g = f(); if (g.index) g = g.toNonIndexed(); cache.set(cle, g); } return g; };

  // Boîte aux arêtes arrondies.
  function ronde(w, h, d, r, n) {
    return garde(`r${w},${h},${d},${r},${n}`, () => {
      r = Math.min(r, w / 2, h / 2, d / 2); n = n || 2; const g = new T.BoxGeometry(1, 1, 1, n * 2 + 1, n * 2 + 1, n * 2 + 1).toNonIndexed(), p = g.attributes.position, no = g.attributes.normal, v = new T.Vector3(), c = new T.Vector3(), dim = [w / 2 - r, h / 2 - r, d / 2 - r];
      const etire = (x, a) => { const k = Math.round((x + 0.5) * (n * 2 + 1)); return k <= n ? -a - r + (r * k) / n * 1 : a + (r * (k - n - 1)) / n; };
      for (let i = 0; i < p.count; i++) {
        v.set(etire(p.getX(i), dim[0]), etire(p.getY(i), dim[1]), etire(p.getZ(i), dim[2])); c.set(Math.max(-dim[0], Math.min(dim[0], v.x)), Math.max(-dim[1], Math.min(dim[1], v.y)), Math.max(-dim[2], Math.min(dim[2], v.z))); v.sub(c);
        if (v.lengthSq() < 1e-12) v.set(no.getX(i), no.getY(i), no.getZ(i)); v.normalize(); no.setXYZ(i, v.x, v.y, v.z); p.setXYZ(i, c.x + v.x * r, c.y + v.y * r, c.z + v.z * r);
      }
      return g;
    });
  }
  const F = {
    ronde, boite: (w, h, d) => garde(`b${w},${h},${d}`, () => new T.BoxGeometry(w, h, d)),
    boule: (r, n) => garde(`s${r},${n}`, () => new T.SphereGeometry(r, n || 20, Math.round((n || 20) * 0.7))),
    demi: (r, n) => garde(`h${r},${n}`, () => new T.SphereGeometry(r, n || 20, 10, 0, Math.PI * 2, 0, Math.PI / 2)),
    cyl: (a, b, h, n, ouvert) => garde(`c${a},${b},${h},${n},${ouvert}`, () => new T.CylinderGeometry(a, b, h, n || 18, 1, !!ouvert)),
    gelule: (r, h, n) => garde(`g${r},${h},${n}`, () => new T.CapsuleGeometry(r, h, 6, n || 14)),
    tore: (r, t, a, n) => garde(`t${r},${t},${a},${n}`, () => new T.TorusGeometry(r, t, 8, n || 24, a || Math.PI * 2)),
    disque: (r, n) => garde(`d${r},${n}`, () => new T.CircleGeometry(r, n || 24)),
    plan: (w, h) => garde(`p${w},${h}`, () => new T.PlaneGeometry(w, h)),
    tour: (pts, n) => garde('l' + pts + n, () => new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), n || 24)),
    cone: (r, h, n) => garde(`k${r},${h},${n}`, () => new T.ConeGeometry(r, h, n || 16)),
  };
  // Tube le long d'une courbe passant par des points.
  F.tube = (pts, r, n) => garde('u' + pts + r, () => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), n || pts.length * 5, r, 8));
  // Forme plate découpée puis épaissie.
  F.extrude = (cle, forme, ep, biseau) => garde('x' + cle, () => { const g = new T.ExtrudeGeometry(forme(), { depth: ep, bevelEnabled: !!biseau, bevelSize: biseau || 0, bevelThickness: biseau || 0, bevelSegments: 2, curveSegments: 10 }); g.translate(0, 0, -ep / 2); return g; });

  // Un lot rassemble des pièces ; mesh() en fait un seul objet.
  class Lot {
    constructor() { this.l = []; this.n = 0; }
    // o : { p: [x, y, z], r: [rx, ry, rz], s: échelle ou [sx, sy, sz], fin: couleur du bas (dégradé) }
    mettre(g, couleur, o) {
      o = o || {}; P.set(...(o.p || [0, 0, 0])); Q.setFromEuler(E.set(...(o.r || [0, 0, 0]))); const s = o.s === undefined ? 1 : o.s; if (typeof s === 'number') S.set(s, s, s); else S.set(...s);
      const m = new T.Matrix4().compose(P, Q, S); if (this.base) m.premultiply(this.base); if (g.index) g = g.toNonIndexed(); this.l.push([g, m, couleur, o.bas]); this.n += g.attributes.position.count; return this;
    }
    dans(m, f) { const a = this.base; this.base = a ? a.clone().multiply(m) : m; f(this); this.base = a; return this; }
    geometrie() {
      const n = this.n, p = new Float32Array(n * 3), no = new Float32Array(n * 3), c = new Float32Array(n * 3), uv = new Float32Array(n * 2), v = new T.Vector3(), c2 = new T.Color(); let k = 0;
      for (const [g, m, coul, bas] of this.l) {
        const a = g.attributes.position, b = g.attributes.normal, u = g.attributes.uv; N3.getNormalMatrix(m); C.set(coul); const inv = m.determinant() < 0; let y0 = 1e9, y1 = -1e9;
        if (bas !== undefined) { c2.set(bas); for (let i = 0; i < a.count; i++) { const y = a.getY(i); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
        for (let i0 = 0; i0 < a.count; i0++) {
          const i = inv ? i0 - (i0 % 3) + (2 - (i0 % 3)) : i0;
          v.fromBufferAttribute(a, i).applyMatrix4(m); p[k * 3] = v.x; p[k * 3 + 1] = v.y; p[k * 3 + 2] = v.z;
          v.fromBufferAttribute(b, i).applyMatrix3(N3).normalize(); no[k * 3] = v.x; no[k * 3 + 1] = v.y; no[k * 3 + 2] = v.z;
          let f = 1; if (bas !== undefined) f = (a.getY(i) - y0) / (y1 - y0 || 1);
          c[k * 3] = C.r * f + c2.r * (1 - f); c[k * 3 + 1] = C.g * f + c2.g * (1 - f); c[k * 3 + 2] = C.b * f + c2.b * (1 - f);
          if (u) { uv[k * 2] = u.getX(i); uv[k * 2 + 1] = u.getY(i); } k++;
        }
      }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(no, 3)); g.setAttribute('color', new T.BufferAttribute(c, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); return g;
    }
    mesh(mat, ombre) { const m = new T.Mesh(this.geometrie(), mat || MAT.plastique); if (ombre !== false) { m.castShadow = ombre !== 'recoit'; m.receiveShadow = true; } return m; }
  }
  const MAT = {
    plastique: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.48, metalness: 0 }),
    mat: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 }),
    metal: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.75 }),
    lum: new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    double: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: T.DoubleSide }),
    verre: new T.MeshStandardMaterial({ color: 0xcfeaf5, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.13, depthWrite: false, side: T.DoubleSide }),
  };
  // Image dessinée. f(ctx, largeur, hauteur)
  function image(l, h, f, o) { const c = document.createElement('canvas'); c.width = l; c.height = h; const x = c.getContext('2d'); f(x, l, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.redessiner = () => { x.clearRect(0, 0, l, h); f(x, l, h); t.needsUpdate = true; }; if (o && o.repete) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...o.repete); } return t; }
  function panneau(tex, w, h, o) { o = o || {}; const m = new T.Mesh(new T.PlaneGeometry(w, h), o.eclaire ? new T.MeshStandardMaterial({ map: tex, transparent: !!o.transparent, roughness: 0.7 }) : new T.MeshBasicMaterial({ map: tex, transparent: !!o.transparent, toneMapped: false })); return m; }
  const texte = (t, o) => { o = Object.assign({ l: 256, h: 128, fond: null, coul: '#fff', police: '700 72px Rubik' }, o); return image(o.l, o.h, (x, l, h) => { if (o.fond) { x.fillStyle = o.fond; x.beginPath(); x.roundRect(4, 4, l - 8, h - 8, o.rayon || 18); x.fill(); } x.font = o.police; x.textAlign = 'center'; x.textBaseline = 'middle'; const li = String(t).split('\n'); li.forEach((s, i) => { const y = h / 2 + (i - (li.length - 1) / 2) * (o.inter || h / li.length) + 4; if (o.bord) { x.strokeStyle = o.bord; x.lineWidth = o.ep || 12; x.lineJoin = 'round'; x.strokeText(s, l / 2, y, l - 12); } x.fillStyle = o.coul; x.fillText(s, l / 2, y, l - 12); }); }); };
  const hasard = window.Relief.hasard;
  window.Atelier = { F, Lot, MAT, image, panneau, texte, hasard };
})();
