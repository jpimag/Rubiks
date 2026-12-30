"""Prépare la pêcheuse : ôte la cornée opaque et les mèches transparentes. python3 -I pecheuse.py entree.glb sortie.glb"""
import sys, numpy as np, trimesh
from PIL import Image
s = trimesh.load(sys.argv[1])
for g, m in s.geometry.items():
    im = np.asarray(m.visual.material.baseColorTexture.convert('RGBA')); h, w = im.shape[:2]
    if m.visual.material.name == 'eyesmouth':
        lab = trimesh.graph.connected_component_labels(m.face_adjacency, node_count=len(m.faces)); garde = np.ones(len(m.faces), bool)
        for k in range(lab.max() + 1):
            f = lab == k; v = m.vertices[m.faces[f]].reshape(-1, 3)
            if v[:, 2].min() > 1.93 and v[:, 1].min() < -0.0555: garde[f] = False  # devant l'iris
            elif v[:, 2].min() > 1.93: print('oeil', f.sum(), v.min(0).round(3), im[((1 - m.visual.uv[m.faces[f]][:, :, 1].mean(1)) * h).astype(int) % h, (m.visual.uv[m.faces[f]][:, :, 0].mean(1) * w).astype(int) % w].mean(0).round())
        m.update_faces(garde)
    if m.visual.material.name in ('hair', 'brows_lashes'):
        b = np.array([[1/3, 1/3, 1/3], [.6, .2, .2], [.2, .6, .2], [.2, .2, .6]]); uv = np.einsum('kj,fjc->fkc', b, m.visual.uv[m.faces])
        a = im[((1 - uv[..., 1]) * h).astype(int) % h, (uv[..., 0] * w).astype(int) % w, 3].mean(1); print(m.visual.material.name, len(a), (a > 90).sum()); m.update_faces(a > 90)
    if m.visual.material.name == 'clothes':  # l'élastique blanc du chignon
        lab = trimesh.graph.connected_component_labels(m.face_adjacency, node_count=len(m.faces)); garde = np.ones(len(m.faces), bool)
        for k in range(lab.max() + 1):
            v = m.vertices[m.faces[lab == k]].reshape(-1, 3)
            if v[:, 1].min() > 0.1 and v[:, 2].min() > 1.8: garde[lab == k] = False
        if not garde.all(): print('élastique', (~garde).sum()); m.update_faces(garde)
    if m.visual.material.name == 'headhands':  # une calotte sombre sous les mèches : sans elle, le crâne se voit derrière
        c = m.triangles_center; k = (abs(c[:, 0]) < 0.083) & ((c[:, 1] > 0.05) & (c[:, 2] > 1.85) | (c[:, 1] > 0.0) & (c[:, 2] > 2.02))
        q = m.submesh([k], append=True); q.vertices = q.vertices + q.vertex_normals * 0.006
        q.visual = trimesh.visual.TextureVisuals(uv=np.full((len(q.vertices), 2), 0.5), material=trimesh.visual.material.PBRMaterial(name='calotte', baseColorTexture=Image.new('RGB', (64, 64), (20, 15, 13)), metallicFactor=0.0, roughnessFactor=0.8)); calotte = q; tete = g
    m.remove_unreferenced_vertices(); m.visual.material.alphaMode = 'OPAQUE'
noeud = next(n for n in s.graph.nodes_geometry if s.graph[n][1] == tete); s.add_geometry(calotte, node_name='calotte', geom_name='calotte', transform=s.graph[noeud][0])
s.export(sys.argv[2])
