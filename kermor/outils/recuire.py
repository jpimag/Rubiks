"""Reconstruit un modèle numérisé : moins de triangles, texture et relief recalculés.

python3 -I recuire.py entree.glb sortie.glb triangles texture [recette]
Demande : numpy, scipy, trimesh, xatlas, fast-simplification, pillow.
"""
import sys
import numpy as np, trimesh, xatlas, fast_simplification
from scipy.spatial import cKDTree
from scipy.ndimage import distance_transform_edt
from PIL import Image

entree, sortie, NB, TX = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
recette = sys.argv[5] if len(sys.argv) > 5 else ''
rng = np.random.default_rng(3)
sc = trimesh.load(entree)
P, N, C, V, F, base = [], [], [], [], [], 0
for nom in sc.graph.nodes_geometry:
    M, g = sc.graph[nom]
    m = sc.geometry[g].copy(); m.apply_transform(M)
    if recette in ('poisson', 'mire', 'poulpe') and getattr(m.visual.material, 'name', '') == 'Material.001':
        continue  # la mire de couleurs posée à côté de l'animal
    if recette == 'poisson':  # on ne garde que la tête et le début du corps
        m.update_faces(m.triangles_center[:, 0] < -0.35); m.remove_unreferenced_vertices()
    if recette == 'poulpe':  # le manteau, la tête et le haut des bras, dressés : le reste est animé dans le jeu
        m.update_faces(m.triangles_center[:, 0] > 1.1); m.remove_unreferenced_vertices()
        m.apply_transform(np.array([[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 0, 1]], float))
    mat = m.visual.material
    img = getattr(mat, 'baseColorTexture', None)
    fac = np.array(getattr(mat, 'baseColorFactor', None) if getattr(mat, 'baseColorFactor', None) is not None else [255] * 4, float)[:3] / 255
    n = int(1.5e6 * m.area / max(1e-9, sum(x.area for x in sc.geometry.values())) * (3 if recette in ('poisson', 'poulpe') else 1)) + 20000
    pts, fi = trimesh.sample.sample_surface(m, n, seed=3)
    b = trimesh.triangles.points_to_barycentric(m.triangles[fi], pts)
    vn = (m.vertex_normals[m.faces[fi]] * b[:, :, None]).sum(1)
    if img is not None and m.visual.uv is not None:
        a = np.asarray(img.convert('RGB')); h, w = a.shape[:2]
        uv = (m.visual.uv[m.faces[fi]] * b[:, :, None]).sum(1)
        c = a[np.clip(((1 - uv[:, 1]) % 1) * h, 0, h - 1).astype(int), np.clip((uv[:, 0] % 1) * w, 0, w - 1).astype(int)] * fac
    else:
        c = np.tile(fac * 255, (len(pts), 1))
    P.append(pts); N.append(vn); C.append(c); V.append(m.vertices); F.append(m.faces + base); base += len(m.vertices)
P, N, C = np.concatenate(P), np.concatenate(N), np.concatenate(C)
m = trimesh.Trimesh(np.concatenate(V), np.concatenate(F), process=False)
m.merge_vertices(merge_tex=True, merge_norm=True)
v, f = fast_simplification.simplify(m.vertices.astype(np.float32), m.faces.astype(np.int32), target_reduction=max(0, 1 - NB / len(m.faces)))
s = trimesh.Trimesh(v, f, process=True)
gros = s.split(only_watertight=False, repair=False)
if len(gros) > 1:
    A = max(x.area for x in gros); s = trimesh.util.concatenate([x for x in gros if x.area > A * 0.004])
vn = s.vertex_normals.copy()
at = xatlas.Atlas(); at.add_mesh(s.vertices.astype(np.float32), s.faces.astype(np.uint32), vn.astype(np.float32))
po = xatlas.PackOptions(); po.resolution = TX; po.padding = 3; at.generate(pack_options=po)
vm, idx, uv = at[0]
pos, nor = s.vertices[vm], vn[vm]
print(entree.split('/')[-1], len(m.faces), '->', len(idx), 'triangles, atlas', at.width, at.height)
masque = np.zeros((TX, TX), bool); Pt = np.zeros((TX, TX, 3), np.float32); Nt = np.zeros_like(Pt); Tt = np.zeros_like(Pt); Bt = np.zeros_like(Pt)
q = np.column_stack([uv[:, 0] * TX, uv[:, 1] * TX])
for t in idx:
    a, b, c = q[t]; x0, y0 = np.floor(np.minimum(np.minimum(a, b), c) - 1).astype(int); x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c) + 1).astype(int)
    x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, TX), min(y1, TX)
    d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
    if abs(d) < 1e-9 or x1 <= x0 or y1 <= y0: continue
    X, Y = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5)
    w1 = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / d; w2 = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / d; w0 = 1 - w1 - w2
    k = (w0 > -.12) & (w1 > -.12) & (w2 > -.12)
    if not k.any(): continue
    W = np.stack([w0[k], w1[k], w2[k]], 1); yy, xx = (Y[k] - .5).astype(int), (X[k] - .5).astype(int)
    e1, e2 = pos[t[1]] - pos[t[0]], pos[t[2]] - pos[t[0]]; du, dv = q[t[1]] - q[t[0]], q[t[2]] - q[t[0]]
    T = (e1 * dv[1] - e2 * du[1]) / d; B = (e2 * du[0] - e1 * dv[0]) / d
    masque[yy, xx] = True; Pt[yy, xx] = W @ pos[t]; Nt[yy, xx] = W @ nor[t]; Tt[yy, xx] = T; Bt[yy, xx] = B
ar = cKDTree(P); d, i = ar.query(Pt[masque], k=3, workers=-1)
w = 1 / (d + 1e-9); w /= w.sum(1, keepdims=True)
col = np.zeros((TX, TX, 3)); col[masque] = (C[i] * w[:, :, None]).sum(1)
nn = (N[i] * w[:, :, None]).sum(1); n0 = Nt[masque]; n0 /= np.linalg.norm(n0, axis=1, keepdims=True) + 1e-9
T = Tt[masque]; T = T - n0 * (T * n0).sum(1, keepdims=True); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9
B = np.cross(n0, T); B *= np.sign((B * Bt[masque]).sum(1, keepdims=True))
# convention glTF : le vert du relief pointe vers le haut de la texture (v décroissant dans l'image)
tn = np.column_stack([(nn * T).sum(1), -(nn * B).sum(1), np.clip((nn * n0).sum(1), .2, None)]); tn /= np.linalg.norm(tn, axis=1, keepdims=True) + 1e-9
rel = np.zeros((TX, TX, 3)); rel[:] = (128, 128, 255); rel[masque] = tn * 127.5 + 127.5
_, (iy, ix) = distance_transform_edt(~masque, return_indices=True); col, rel = col[iy, ix], rel[iy, ix]
mk = lambda a: Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
out = trimesh.Trimesh(pos, idx, vertex_normals=nor, process=False)
out.visual = trimesh.visual.TextureVisuals(uv=np.column_stack([uv[:, 0], 1 - uv[:, 1]]), material=trimesh.visual.material.PBRMaterial(name='recuit', baseColorTexture=mk(col), normalTexture=mk(rel), metallicFactor=0., roughnessFactor=.8))
out.export(sortie)
