"""Réduit les matières photographiées : python3 -I matieres.py <dossier source> <dossier de sortie>"""
import re, sys, io, json, os
from PIL import Image
src, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True)
t = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'recettes.mjs'), encoding='utf8').read().split('MATIERES')[1]
idx = {}
for nom, d, px in re.findall(r"\['(\w+)', '(\w+)', (\d+)\]", t):
    px = int(px); blocs, bouts, pos = {}, b'', 0
    for c, f, q, p in (('tc', 'Diffuse', 78, px), ('tn', 'nor_gl', 76, px), ('to', 'arm', 66, px // 2)):
        b = io.BytesIO(); Image.open(f'{src}/{d}/{f}.jpg').convert('RGB').resize((p, p), Image.LANCZOS).save(b, 'WEBP', quality=q, method=5); b = b.getvalue()
        blocs[c] = [pos, len(b)]; b += bytes((4 - len(b) % 4) % 4); bouts += b; pos += len(b)
    open(f'{out}/m_{nom}.bin', 'wb').write(bouts); idx['m_' + nom] = {'type': 'matiere', 'blocs': blocs}; print(nom, pos // 1024, 'Ko')
json.dump(idx, open(f'{out}/index_matieres.json', 'w'))
