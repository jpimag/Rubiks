// Prépare les modèles 3D : allège, pose un squelette simple, réunit les textures
// et range chacun dans <sortie>/<nom>.json et <nom>.bin.
//   node modeles.mjs <dossier des .glb> <dossier de sortie> [noms...]
// Demande : @gltf-transform/{core,extensions,functions}, meshoptimizer, sharp.
import fs from 'fs'; import path from 'path';
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplify, dedup, dequantize, prune } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptDecoder } from 'meshoptimizer'; import sharp from 'sharp';
import { MODELES } from './recettes.mjs';

const [, , entree, sortie, ...choix] = process.argv;
await MeshoptSimplifier.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

// --- petites matrices 4x4 (colonnes d'abord, comme glTF) ---------------------
const mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++) o[c * 4 + l] = a[l] * b[c * 4] + a[4 + l] * b[c * 4 + 1] + a[8 + l] * b[c * 4 + 2] + a[12 + l] * b[c * 4 + 3]; return o; };
const pt = (m, p) => [0, 1, 2].map((l) => m[l] * p[0] + m[4 + l] * p[1] + m[8 + l] * p[2] + m[12 + l]);
const dir = (m, p) => { const q = [0, 1, 2].map((l) => m[l] * p[0] + m[4 + l] * p[1] + m[8 + l] * p[2]), n = Math.hypot(...q) || 1; return q.map((x) => x / n); };
const inv = (m) => { const [a, b, c, , d, e, f, , g, h, i, , x, y, z] = m, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, D = 1 / (a * A + b * B + c * C); const r = [A * D, (c * h - b * i) * D, (b * f - c * e) * D, 0, B * D, (a * i - c * g) * D, (c * d - a * f) * D, 0, C * D, (b * g - a * h) * D, (a * e - b * d) * D, 0]; return [...r, -(r[0] * x + r[4] * y + r[8] * z), -(r[1] * x + r[5] * y + r[9] * z), -(r[2] * x + r[6] * y + r[10] * z), 1]; };
const rot = ([rx, ry, rz]) => { const [a, b, c] = [rx, ry, rz].map((x) => (x || 0)), X = [1, 0, 0, 0, 0, Math.cos(a), Math.sin(a), 0, 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 0, 1], Y = [Math.cos(b), 0, -Math.sin(b), 0, 0, 1, 0, 0, Math.sin(b), 0, Math.cos(b), 0, 0, 0, 0, 1], Z = [Math.cos(c), Math.sin(c), 0, 0, -Math.sin(c), Math.cos(c), 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; return mul(Y, mul(X, Z)); };
const nomOs = (s) => s.replace(/^mixamorig:?/, '').replace(/(_\d+)+$/, '');

async function lire(o) {
  const d = await io.read(path.join(entree, o.src + '.glb'));
  let n = 0; for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) n += (p.getIndices() ? p.getIndices().getCount() : p.getAttribute('POSITION').getCount()) / 3;
  const r = Math.min(1, o.tri / n); await d.transform(dequantize(), dedup(), weld());
  if (r < 0.98) await d.transform(simplify({ simplifier: MeshoptSimplifier, ratio: r, error: o.erreur || 0.03 }));
  await d.transform(prune());
  const parent = new Map(), monde = new Map(), noeuds = []; const visite = (q, m, p) => { const w = mul(m, q.getMatrix()); monde.set(q, w); parent.set(q, p); noeuds.push(q); q.listChildren().forEach((c) => visite(c, w, q)); };
  const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; d.getRoot().listScenes()[0].listChildren().forEach((c) => visite(c, I, null));
  const peaux = d.getRoot().listSkins(), os = new Map(), pose = o.pose === 'scene'; // os : noeud -> matrice monde de repos
  const ref = peaux[0]; if (ref) ref.listJoints().forEach((j, i) => { const e = []; ref.getInverseBindMatrices().getElement(i, e); os.set(j, pose ? monde.get(j) : inv(e)); });
  const V = { pos: [], nor: [], uv: [], mat: [], os: [], idx: [] }, mats = [], el = [];
  for (const q of noeuds) {
    const me = q.getMesh(); if (!me) continue; const sk = q.getSkin(), js = sk && sk.listJoints();
    let M = monde.get(q), lie = null, S = null;
    if (sk) { S = js.map((j, i) => { const e = []; sk.getInverseBindMatrices().getElement(i, e); return pose ? mul(monde.get(j), e) : mul(os.get(j) || monde.get(j), e); }); }
    else if (ref) { let p = q; while (p && !os.has(p)) p = parent.get(p); if (p) { lie = p; M = mul(os.get(p), mul(inv(monde.get(p)), M)); } }
    for (const p of me.listPrimitives()) {
      const mt = p.getMaterial(), nm = mt ? mt.getName() : ''; if (o.sauf && o.sauf.some((x) => nm.includes(x) || q.getName().includes(x) || me.getName().includes(x))) continue;
      let mi = mats.indexOf(mt); if (mi < 0) mi = mats.push(mt) - 1;
      const P = p.getAttribute('POSITION'), N = p.getAttribute('NORMAL'), U = p.getAttribute('TEXCOORD_0'), J = p.getAttribute('JOINTS_0'), W = p.getAttribute('WEIGHTS_0'), b = V.pos.length, ix = p.getIndices(), k = ix ? ix.getCount() : P.getCount();
      for (let i = 0; i < P.getCount(); i++) {
        P.getElement(i, el); let a = el.slice(0, 3); let c = [0, 1, 0]; if (N) { N.getElement(i, el); c = el.slice(0, 3); }
        let w = null, m = M; if (S && J) { const jj = [], ww = []; J.getElement(i, jj); W.getElement(i, ww); w = jj.map((x, y) => [js[x], ww[y]]).filter((x) => x[1] > 0.004); m = new Array(16).fill(0); let t = 0; for (const [, y] of w) t += y; w.forEach(([x, y]) => { const s = S[js.indexOf(x)]; for (let z = 0; z < 16; z++) m[z] += (s[z] * y) / t; }); } else if (lie) w = [[lie, 1]];
        V.pos.push(pt(m, a)); V.nor.push(dir(m, c)); if (U) { U.getElement(i, el); V.uv.push([el[0], el[1]]); } else V.uv.push([0.5, 0.5]); V.mat.push(mi); V.os.push(w);
      }
      for (let i = 0; i < k; i++) V.idx.push(b + (ix ? ix.getScalar(i) : i));
    }
  }
  return { V, mats, os, parent };
}

// Répartit les sommets entre des segments : « un doigt suit la main ».
function peser(V, J, regles) {
  const segs = regles.segments, n = V.pos.length;
  let W = V.pos.map((p) => { const x = Math.abs(p[0]) < 0.004 ? 0 : Math.sign(p[0]); return J.map((_, j) => { let best = Infinity; for (const s of segs) if (s.os === j && (!s.cote || !x || s.cote === x)) { const a = s.a, b = s.b, ab = b.map((q, i) => q - a[i]), ap = p.map((q, i) => q - a[i]), l = ab.reduce((t, q) => t + q * q, 0) || 1e-9, t = Math.max(0, Math.min(1, ab.reduce((u, q, i) => u + q * ap[i], 0) / l)); best = Math.min(best, Math.hypot(...ab.map((q, i) => ap[i] - q * t)) / s.r); } return best === Infinity ? 0 : 1 / Math.pow(best + 0.02, 7); }); });
  const norme = (w) => { const t = w.reduce((a, b) => a + b, 0) || 1; return w.map((x) => x / t); }; W = W.map(norme);
  if (regles.force) V.pos.forEach((p, i) => { const f = regles.force(p); if (f !== undefined && f !== null) W[i] = J.map((_, j) => (j === f ? 1 : 0)); });
  // un bras collé au corps dans la sculpture d'origine : on tranche la jonction
  if (regles.tranche) { const [A, B] = regles.tranche, som = (w, l) => l.reduce((t, j) => t + w[j], 0), g = []; for (let i = 0; i < V.idx.length; i += 3) { const t = [0, 1, 2].map((q) => W[V.idx[i + q]]); if (!(t.some((w) => som(w, A) > 0.5) && t.some((w) => som(w, B) > 0.5))) g.push(V.idx[i], V.idx[i + 1], V.idx[i + 2]); } V.idx = g; }
  // lissage sur le maillage ; les sommets superposés (coutures) partagent leurs poids
  const cle = new Map(), rep = V.pos.map((p) => { const k = p.map((x) => Math.round(x * 4000)).join(); if (!cle.has(k)) cle.set(k, cle.size); return cle.get(k); }), m = cle.size, vois = Array.from({ length: m }, () => new Set());
  for (let i = 0; i < V.idx.length; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const x = rep[V.idx[i + a]], y = rep[V.idx[i + b]]; vois[x].add(y); vois[y].add(x); }
  let R = Array.from({ length: m }, () => null); rep.forEach((r, i) => (R[r] = R[r] || W[i]));
  for (let t = 0; t < (regles.lisse === undefined ? 4 : regles.lisse); t++) R = R.map((w, i) => { const s = w.map((x) => x * 1.4); let k = 1.4; for (const v of vois[i]) { k++; const q = R[v]; for (let j = 0; j < s.length; j++) s[j] += q[j]; } return s.map((x) => x / k); });
  return rep.map((r) => R[r]);
}

async function image(tex, px, defaut) { if (!tex || !tex.getImage()) return null; return sharp(Buffer.from(tex.getImage())).removeAlpha().resize(px, px, { fit: 'fill' }).toColourspace('srgb').raw().toBuffer(); }

async function atlas(o, V, mats) {
  const n = mats.length, g = Math.ceil(Math.sqrt(n)), T = o.tex || 1024, c = Math.floor(T / g), vide = () => Buffer.alloc(T * T * 3); const A = { c: vide(), n: vide(), o: vide(), e: vide() }; let em = false, nm = false; const st = [];
  for (let k = 0; k < n; k++) {
    const m = mats[k], X = (k % g) * c, Y = Math.floor(k / g) * c; let f = [1, 1, 1], em1 = [0, 0, 0], me = 0, ro = 0.8, b = null, no = null, or = null, ei = null, ao = null;
    if (m) { f = m.getBaseColorFactor().slice(0, 3); me = m.getMetallicFactor(); ro = m.getRoughnessFactor(); em1 = m.getEmissiveFactor(); b = await image(m.getBaseColorTexture(), c); no = await image(m.getNormalTexture(), c); or = await image(m.getMetallicRoughnessTexture(), c); ei = await image(m.getEmissiveTexture(), c); ao = await image(m.getOcclusionTexture(), c); }
    const aj = (o.materiaux || {})[m ? m.getName() : ''] || {}; if (aj.couleur) f = aj.couleur; if (aj.metal !== undefined) { me = aj.metal; or = null; } if (aj.rug !== undefined) { ro = aj.rug; or = null; }
    const srgb = (x) => Math.pow(Math.max(0, x), 1 / 2.2), fs = f.map((x) => (b ? srgb(x) : srgb(x))); if (no) nm = true; if (ei || em1.some((x) => x > 0)) em = em || !!(ei || em1.some((x) => x > 0.02));
    for (let y = 0; y < c; y++) for (let x = 0; x < c; x++) {
      const i = (y * c + x) * 3, j = ((Y + y) * T + X + x) * 3; for (let q = 0; q < 3; q++) {
        A.c[j + q] = Math.min(255, (b ? b[i + q] : 255) * fs[q]); A.n[j + q] = no ? no[i + q] : q === 2 ? 255 : 128;
        A.o[j + q] = q === 0 ? (ao ? ao[i] : 255) : q === 1 ? (or ? or[i + 1] : 255) * ro : (or ? or[i + 2] : 255) * me; A.e[j + q] = (ei ? ei[i + q] : 255) * srgb(em1[q]);
      }
    }
    st.push([X / T, Y / T, c / T]);
  }
  const m = 1.5 / c; // chaque triangle est ramené dans sa case
  for (let i = 0; i < V.idx.length; i += 3) { const t = [V.idx[i], V.idx[i + 1], V.idx[i + 2]]; for (const v of t) if (!V.fait) V.fait = new Set(); const libres = t.filter((v) => !V.fait.has(v)); if (!libres.length) continue; const mu = Math.floor(t.reduce((a, v) => a + (V.brut ? V.brut[v][0] : V.uv[v][0]), 0) / 3), mv = Math.floor(t.reduce((a, v) => a + (V.brut ? V.brut[v][1] : V.uv[v][1]), 0) / 3); if (!V.brut) V.brut = V.uv.map((q) => q.slice()); for (const v of libres) { const [X, Y, s] = st[V.mat[v]], u = Math.max(m, Math.min(1 - m, V.brut[v][0] - mu)), w = Math.max(m, Math.min(1 - m, V.brut[v][1] - mv)); V.uv[v] = [X + u * s, Y + w * s]; V.fait.add(v); } }
  const out = {}, W = (b, q, px) => sharp(b, { raw: { width: T, height: T, channels: 3 } }).resize(px, px).webp({ quality: q, effort: 5 }).toBuffer();
  out.c = await W(A.c, o.qc || 82, T); if (nm && !o.sansRelief) out.n = await W(A.n, 80, o.texN || T); if (mats.some((q) => q && (q.getMetallicRoughnessTexture() || q.getOcclusionTexture())) || n > 1) out.o = await W(A.o, 70, Math.round(T / 2)); if (em) out.e = await W(A.e, 78, Math.round(T / 2));
  const u = mats[0]; out.metal = u ? u.getMetallicFactor() : 0; out.rug = u ? u.getRoughnessFactor() : 0.8; return out;
}

const HUM = ['bassin', 'torse', 'poitrine', 'tete', 'epG', 'coG', 'poG', 'epD', 'coD', 'poD', 'haG', 'geG', 'piG', 'haD', 'geD', 'piD'], PERE = { torse: 'bassin', poitrine: 'torse', tete: 'poitrine', epG: 'poitrine', coG: 'epG', poG: 'coG', epD: 'poitrine', coD: 'epD', poD: 'coD', haG: 'bassin', geG: 'haG', piG: 'geG', haD: 'bassin', geD: 'haD', piD: 'geD' };
const MIX = { Hips: 'bassin', Spine: 'torse', Spine1: 'poitrine', Spine2: 'poitrine', Neck: 'tete', Head: 'tete', LeftShoulder: 'poitrine', RightShoulder: 'poitrine', LeftArm: 'epD', LeftForeArm: 'coD', LeftHand: 'poD', RightArm: 'epG', RightForeArm: 'coG', RightHand: 'poG', LeftUpLeg: 'haD', LeftLeg: 'geD', LeftFoot: 'piD', RightUpLeg: 'haG', RightLeg: 'geG', RightFoot: 'piG' }; // G = x négatif : la droite du personnage, tourné vers +z

fs.mkdirSync(sortie, { recursive: true });
for (const o of MODELES) {
  if (choix.length && !choix.includes(o.nom)) continue;
  const { V, mats, os, parent } = await lire(o);
  if (o.montrer) { console.log(o.nom, [...os].map(([j, m]) => nomOs(j.getName()) + ' ' + m.slice(12, 15).map((x) => +x.toFixed(3))).join(' | ')); }
  // redresser, mettre à l'échelle, poser au sol
  let R = rot(o.tourne || [0, 0, 0]);
  const parNom = (n) => { for (const [j, m] of os) if (nomOs(j.getName()) === n) return m.slice(12, 15); return null; };
  if (o.type === 'mixamo') { const s = (a, b) => a.map((x, i) => x - b[i]), u = (v) => { const n = Math.hypot(...v); return v.map((x) => x / n); }, X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const y = u(s(parNom('Head'), parNom('Hips'))), x0 = u(s(parNom('LeftUpLeg'), parNom('RightUpLeg'))), z = u(X(x0, y)), x = X(y, z); R = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, 0, 0, 0, 1]; }
  V.pos = V.pos.map((p) => pt(R, p)); V.nor = V.nor.map((p) => dir(R, p));
  if (o.coupe) { const garde = []; for (let i = 0; i < V.idx.length; i += 3) { const c = [0, 1, 2].map((q) => (V.pos[V.idx[i]][q] + V.pos[V.idx[i + 1]][q] + V.pos[V.idx[i + 2]][q]) / 3); if (o.coupe(c, mats[V.mat[V.idx[i]]] ? mats[V.mat[V.idx[i]]].getName() : '')) garde.push(V.idx[i], V.idx[i + 1], V.idx[i + 2]); } V.idx = garde; }
  const vus = new Set(V.idx), boite = () => { const a = [Infinity, Infinity, Infinity], b = a.map((x) => -x); for (const i of vus) V.pos[i].forEach((x, q) => { a[q] = Math.min(a[q], x); b[q] = Math.max(b[q], x); }); return [a, b]; };
  let [a, b] = boite(); const dim = b.map((x, i) => x - a[i]), ax = { x: 0, y: 1, z: 2 }[(o.taille || ['y'])[0]], k = (o.taille ? o.taille[1] : dim[1]) / dim[ax]; const cen = o.origine === 'centre' ? [0, 1, 2].map((q) => (a[q] + b[q]) / 2) : o.origine === 'brut' ? [0, 0, 0] : [(a[0] + b[0]) / 2, a[1], (a[2] + b[2]) / 2];
  const T = (p) => p.map((x, q) => (x - cen[q]) * k + ((o.decale || [0, 0, 0])[q])); V.pos = V.pos.map(T); const Tj = (m) => T(pt(R, m));
  if (o.deforme) for (let i = 0; i < V.pos.length; i++) { const q = o.deforme(V.pos[i], V.nor[i]); V.pos[i] = q[0]; V.nor[i] = q[1]; }
  // squelette
  let J = null, W = null;
  if (o.type === 'mixamo') {
    J = HUM.map((n) => { const m = Object.keys(MIX).find((x) => MIX[x] === n && parNom(x)); return { n, p: PERE[n], x: Tj(parNom(m)) }; });
    const vers = (j) => { let q = j; while (q) { const n = MIX[nomOs(q.getName())]; if (n) return HUM.indexOf(n); q = parent.get(q); } return 0; };
    W = V.os.map((w) => { const r = J.map(() => 0); (w || []).forEach(([j, y]) => (r[vers(j)] += y)); return r; });
  } else if (o.type === 'humain') {
    const H = k * dim[1]; J = HUM.map((n) => { const s = n.endsWith('G') ? -1 : 1, base = { G: n.slice(0, -1), D: n.slice(0, -1) }[n.slice(-1)], q = o.os[n] || o.os[base]; return { n, p: PERE[n], x: [q[0] * (o.os[n] ? 1 : s) * H, q[1] * H, q[2] * H] }; });
    const j = Object.fromEntries(J.map((q, i) => [q.n, i])), x = (n) => J[j[n]].x, seg = [], mi = (p, q) => p.map((v, i) => (v + q[i]) / 2), r = Object.assign({ tronc: 0.1, tete: 0.1, bras: 0.045, jambe: 0.06 }, o.rayons);
    seg.push({ os: j.bassin, a: x('bassin'), b: mi(x('bassin'), x('torse')), r: r.tronc * H }, { os: j.torse, a: x('torse'), b: mi(x('torse'), x('poitrine')), r: r.tronc * H }, { os: j.poitrine, a: x('poitrine'), b: mi(x('poitrine'), x('tete')), r: r.tronc * H }, { os: j.tete, a: x('tete').map((v, i) => v + (i === 1 ? 0.05 * H : 0)), b: x('tete').map((v, i) => v + (i === 1 ? 0.14 * H : 0)), r: r.tete * H });
    for (const c of ['G', 'D']) { const s = c === 'G' ? -1 : 1, bout = x('po' + c).map((v, i) => v + (v - x('co' + c)[i]) * 0.7), pied = x('pi' + c).map((v, i) => v + (i === 2 ? 0.07 * H : i === 1 ? -0.04 * H : 0)); for (const [n, p, q, ra] of [['ep', x('ep' + c), x('co' + c), r.bras], ['co', x('co' + c), x('po' + c), r.bras], ['po', x('po' + c), bout, r.bras], ['ha', x('ha' + c), x('ge' + c), r.jambe], ['ge', x('ge' + c), x('pi' + c), r.jambe], ['pi', x('pi' + c), pied, r.jambe]]) seg.push({ os: j[n + c], a: p, b: q, r: ra * H, cote: s }); }
    W = peser(V, J, { segments: seg, lisse: o.lisse, tranche: o.tranche && [['coG', 'poG', 'coD', 'poD'].map((n) => j[n]), ['bassin', 'torse', 'poitrine', 'haG', 'haD'].map((n) => j[n])], force: o.force && ((p) => { const n = o.force(p.map((v) => v / H)); return n ? j[n] : null; }) });
  } else if (o.type === 'os') {
    const parRole = (r) => { const [n, rang] = r.split(':'); for (const [j, m] of os) { const x = m.slice(12, 15); if (o.vers(nomOs(j.getName()), x) === n + (rang === '2' ? '2' : '') && new RegExp('^leg\\d_' + (rang === '2' ? 3 : 1)).test(nomOs(j.getName()))) return x; } return null; };
    J = o.os.map(([n, p, x]) => ({ n, p, x: typeof x === 'string' ? Tj(x.includes(':') ? parRole(n.replace(/2$/, '') + x.slice(x.indexOf(':'))) : parNom(x)) : x }));
    if (o.vers) { const L = J.map((q) => q.n), vers = (q0) => { let q = q0; while (q) { const n = o.vers(nomOs(q.getName()), (os.get(q) || []).slice(12, 15)); if (n) return L.indexOf(n); q = parent.get(q); } return 0; }; W = V.os.map((w) => { const r = J.map(() => 0); (w || []).forEach(([j, y]) => (r[vers(j)] += y)); return r; }); }
    else W = o.poids(V.pos, J).map((w) => w);
  }
  const tx = await atlas(o, V, mats);
  // compactage des sommets utilisés
  const corr = new Map(), ordre = []; for (const i of V.idx) if (!corr.has(i)) { corr.set(i, ordre.length); ordre.push(i); }
  [a, b] = boite(); const e = Math.max(...b.map((x, i) => x - a[i])) || 1, n = ordre.length, P = new Uint16Array(n * 3), N = new Int8Array(n * 3), U = new Uint16Array(n * 2), Ix = n > 65535 ? new Uint32Array(V.idx.length) : new Uint16Array(V.idx.length);
  ordre.forEach((v, i) => { for (let q = 0; q < 3; q++) { P[i * 3 + q] = Math.round(((V.pos[v][q] - a[q]) / e) * 65535); N[i * 3 + q] = Math.round(V.nor[v][q] * 127); } for (let q = 0; q < 2; q++) U[i * 2 + q] = Math.round(Math.max(0, Math.min(1, V.uv[v][q])) * 65535); }); V.idx.forEach((v, i) => (Ix[i] = corr.get(v)));
  const f = { type: J ? 'peau' : 'fixe', n, i: V.idx.length, min: a.map((x) => +x.toFixed(5)), e: +e.toFixed(6), metal: tx.o ? 1 : tx.metal, rug: tx.o ? 1 : tx.rug, blocs: {} }, morceaux = [['p', P], ['m', N], ['u', U], ['x', Ix]];
  if (J) { const jn = J.map((q) => q.n); f.os = J.map((q) => [q.n, q.p ? jn.indexOf(q.p) : -1, ...q.x.map((v) => +v.toFixed(4))]); const S = new Uint8Array(n * 4), Q = new Uint8Array(n * 4); ordre.forEach((v, i) => { const l = W[v].map((w, j) => [w, j]).sort((x, y) => y[0] - x[0]).slice(0, 4), t = l.reduce((s, x) => s + x[0], 0) || 1; let reste = 255; l.forEach(([w, j], z) => { S[i * 4 + z] = j; const h = z ? Math.round((w / t) * 255) : 0; Q[i * 4 + z] = h; reste -= h; }); Q[i * 4] = Math.max(0, reste); }); morceaux.push(['j', S], ['w', Q]); }
  const tampons = morceaux.map(([c, t]) => [c, Buffer.from(t.buffer, t.byteOffset, t.byteLength)]); for (const c of ['c', 'n', 'o', 'e']) if (tx[c]) tampons.push(['t' + c, tx[c]]);
  let pos = 0; const bouts = []; for (const [c, t] of tampons) { const z = (4 - (t.length % 4)) % 4; f.blocs[c] = [pos, t.length]; bouts.push(t, Buffer.alloc(z)); pos += t.length + z; }
  fs.writeFileSync(path.join(sortie, o.nom + '.bin'), Buffer.concat(bouts)); fs.writeFileSync(path.join(sortie, o.nom + '.json'), JSON.stringify(f));
  console.log(o.nom.padEnd(12), String(V.idx.length / 3).padStart(6), 'triangles', String(Math.round(pos / 1024)).padStart(5), 'Ko', 'boîte', a.map((x) => x.toFixed(2)).join(','), '→', b.map((x) => x.toFixed(2)).join(','));
}
