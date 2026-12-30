"""Découpe la tenue d'un gardien : un masque par matière, pour la reteindre dans le jeu.

python3 -I tenues.py assets/gwenael assets/gwenael_tenue
Rouge : bonnet. Vert : salopette. Bleu : chemise (la moitié claire porte les rayures de la marinière).
Demande : numpy, scipy, pillow.
"""
import io, json, sys
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter, median_filter

base, sortie = sys.argv[1], sys.argv[2]  # sortie.bin et sortie.json, comme les autres modèles
f = json.load(open(base + '.json')); brut = open(base + '.bin', 'rb').read()
bloc = lambda n, t: np.frombuffer(brut[f['blocs'][n][0]:sum(f['blocs'][n])], t)
P = bloc('p', np.uint16).reshape(-1, 3) / 65535 * f['e'] + np.array(f['min']); U = bloc('u', np.uint16).reshape(-1, 2) / 65535
X = bloc('x', np.uint16).reshape(-1, 3); J = bloc('j', np.uint8).reshape(-1, 4); W = bloc('w', np.uint8).reshape(-1, 4) / 255
noms = [o[0] for o in f['os']]; bras = [i for i, n in enumerate(noms) if n[:2] in ('ep', 'co', 'po')]; tete = noms.index('tete')
poids = lambda l: (W * np.isin(J, l)).sum(1)
image = Image.open(io.BytesIO(bloc('tc', np.uint8).tobytes())).convert('RGB'); T = image.width
a = np.asarray(image).astype(float) / 255
champs = np.column_stack([P, poids(bras), poids([tete])]); C = np.zeros((T, T, 5)); vu = np.zeros((T, T), bool)
q = U * T
for t in X:
    A, B, D = q[t]; x0, y0 = np.floor(np.minimum(np.minimum(A, B), D) - 1).astype(int); x1, y1 = np.ceil(np.maximum(np.maximum(A, B), D) + 1).astype(int)
    x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, T), min(y1, T); d = (B[0] - A[0]) * (D[1] - A[1]) - (D[0] - A[0]) * (B[1] - A[1])
    if abs(d) < 1e-9 or x1 <= x0 or y1 <= y0: continue
    gx, gy = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5)
    w1 = ((gx - A[0]) * (D[1] - A[1]) - (D[0] - A[0]) * (gy - A[1])) / d; w2 = ((B[0] - A[0]) * (gy - A[1]) - (gx - A[0]) * (B[1] - A[1])) / d; w0 = 1 - w1 - w2
    k = (w0 > -.1) & (w1 > -.1) & (w2 > -.1)
    if k.any(): yy, xx = (gy[k] - .5).astype(int), (gx[k] - .5).astype(int); C[yy, xx] = np.stack([w0[k], w1[k], w2[k]], 1) @ champs[t]; vu[yy, xx] = True
_, (iy, ix) = distance_transform_edt(~vu, return_indices=True); C = C[iy, ix]
H = f['e']; x, y, z, br, te = C[..., 0] / H, C[..., 1] / H, C[..., 2] / H, C[..., 3], C[..., 4]
main = (br >= .5) | (abs(x) > .125) & (y > .33)  # les mains frôlent les hanches
mx, mn = a.max(2), a.min(2); S = (mx - mn) / np.maximum(mx, 1e-6); r, g, b = a[..., 0], a[..., 1], a[..., 2]
bleu = (b > r * 1.08) & (b >= g * .98) & (S > .12)
peau = (r - g > .13) & (S > .3) & (r > .33)
clair = (mx > .46) & (S < .36)
bonnet = bleu & (y > .7) | (y > .9)
plastron = (y >= .47) & (y < .6) & (z > .015) & (abs(x) < .085) & ~clair & ~peau & (mx < .66)  # le haut de la salopette ; les bretelles restent en cuir
salop = ~main & ((y > .135) & (y < .47) & ~peau | plastron) & ~bleu
chemise = ~salop & ~bonnet & ~peau & (y > .42) & (y < .74) & (te < .5) & (clair | (br > .5) & (mx > .3) & (S < .42))
net = lambda m, n=9: gaussian_filter(median_filter(m.astype(np.uint8), n).astype(float), .8)
raies = (np.sin(y * H / .062 * 2 * np.pi) > .1)
out = np.stack([net(bonnet, 5), net(salop), net(chemise) * np.where(raies, 1., .5)], 2)
for n, m in (('bonnet', bonnet), ('salopette', salop), ('chemise', chemise)): print(n, round(m.mean() * 100, 1), '%')
tampon = io.BytesIO(); Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)).resize((512, 512), Image.LANCZOS).save(tampon, 'webp', quality=82, method=6)
open(sortie + '.bin', 'wb').write(tampon.getvalue()); json.dump({'blocs': {'tc': [0, len(tampon.getvalue())]}}, open(sortie + '.json', 'w'))
