# Détoure les animaux des planches : le papier qui touche au bord, ou enfermé entre deux bras, devient transparent.
import os, numpy as np
from PIL import Image
from scipy import ndimage as N
os.makedirs('cut',exist_ok=True)
def cut(src, box, out, seuil=20, ferme=5, trou=None, seul=True, H=1400, mini=400):
    im=Image.open('src/'+src+'.jpg').convert('RGB').crop(box); k=H/im.height; im=im.resize((round(im.width*k),H),Image.LANCZOS); a=np.asarray(im).astype(float)
    p=np.percentile(a.reshape(-1,3),90,axis=0); d=N.gaussian_filter(np.sqrt(((a-p)**2).sum(2)),1); enc=d>seuil; m=ferme*2
    f=N.binary_closing(np.pad(enc,m),iterations=ferme)[m:-m,m:-m]
    vide=~f; l,n=N.label(vide); t=np.bincount(l.ravel()); bords=set(np.unique(np.concatenate([l[0],l[-1],l[:,0],l[:,-1]])))
    fond=np.isin(l,[i for i in range(1,n+1) if i in bords or (trou and t[i]>trou)]); f=~fond
    f=N.binary_erosion(f,iterations=max(0,ferme-2))|(enc&f)
    l,n=N.label(f); t=np.bincount(l.ravel()); t[0]=0
    ok=l==t.argmax() if seul else np.isin(l,np.nonzero(t>mini)[0])
    ys,xs=np.nonzero(ok); al=np.clip(N.gaussian_filter(ok.astype(float),1.0)*1.3-0.15,0,1); b=(max(xs.min()-6,0),max(ys.min()-6,0),xs.max()+7,ys.max()+7)
    Image.fromarray(np.dstack([a,al*255]).astype('uint8'),'RGBA').crop(b).save('cut/'+out+'.png'); print(out,b)
cut('poulpe',(66,2400,1290,3560),'poulpe',ferme=4,trou=900,seuil=16)
cut('etoiles',(420,960,2200,2760),'etoile',seuil=22,ferme=4,trou=700)
cut('baudroie',(330,330,2360,1740),'baudroie',seuil=60,ferme=6)
cut('casque',(280,2080,1240,3330),'casque',seuil=48,ferme=9)
for n,b in dict(coffreA=(820,220,1560,2600),coffreB=(120,250,1010,1200),coffreC=(1480,250,2400,1430),coffreD=(80,1760,960,3560),coffreE=(1640,1380,2400,3560),coffreF=(780,2745,1540,3560)).items(): cut('coffres',b,n,ferme=5,seuil=22,H=1000)
# les deux scènes imprimées telles quelles, recadrées
im=Image.open('src/meduse.jpg').convert('RGB').rotate(4.0,Image.BICUBIC,fillcolor=(255,255,249)); im.crop((250,430,2420,2560)).resize((1000,982),Image.LANCZOS).save('src/meduse2.jpg',quality=92)
im=Image.open('src/plongeurs.jpg').convert('RGB'); im.crop((275,1300,2390,3350)).save('src/plongeurs2.jpg',quality=92)
