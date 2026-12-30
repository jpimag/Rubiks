"""Réduit les matières photographiées : python3 -I matieres.py <dossier source> <dossier de sortie>"""
import re, sys, io, json, os
import numpy as np
from PIL import Image
src, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True)
t = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'recettes.mjs'), encoding='utf8').read().split('MATIERES')[1]
def normale(d, p, force):
    """Normale de la source, creusée par la carte de hauteur (les photos à plat manquent de relief)."""
    n = np.asarray(Image.open(f'{src}/{d}/nor_gl.jpg').convert('RGB').resize((p, p), Image.LANCZOS), dtype=np.float32) / 127.5 - 1
    if force:
        h = np.asarray(Image.open(f'{src}/{d}/Displacement.jpg').convert('L').resize((p, p), Image.LANCZOS), dtype=np.float32) / 255
        n[..., 0] += (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * force; n[..., 1] += (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * force
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return Image.fromarray(((n + 1) * 127.5 + 0.5).clip(0, 255).astype(np.uint8))
idx = {}
for nom, d, px, force in re.findall(r"\['(\w+)', '(\w+)', (\d+), (\d+)\]", t):
    px = int(px); blocs, bouts, pos = {}, b'', 0
    for c, f, q in (('tc', 'Diffuse', 82), ('tn', 'nor_gl', 84), ('to', 'arm', 72)):
        im = normale(d, px, int(force)) if c == 'tn' else Image.open(f'{src}/{d}/{f}.jpg').convert('RGB').resize((px, px), Image.LANCZOS)
        b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=5); b = b.getvalue()
        blocs[c] = [pos, len(b)]; b += bytes((4 - len(b) % 4) % 4); bouts += b; pos += len(b)
    open(f'{out}/m_{nom}.bin', 'wb').write(bouts); idx['m_' + nom] = {'type': 'matiere', 'blocs': blocs}; print(nom, pos // 1024, 'Ko', [v[1] // 1024 for v in blocs.values()])
json.dump(idx, open(f'{out}/index_matieres.json', 'w'))
