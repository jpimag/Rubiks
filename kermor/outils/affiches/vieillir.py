# une affiche neuve -> une affiche collée depuis trente ans dans un couloir humide
import sys, numpy as np
from PIL import Image
from scipy import ndimage as N
W,H=832,1180
P=lambda f,m='RGB':np.asarray(Image.open('mat/'+f).convert(m).resize((1180,1180),Image.LANCZOS)).astype(float)/255
froisse=P('Paper005_1K-JPG_NormalGL.jpg'); froisse2=P('Paper003_1K-JPG_NormalGL.jpg'); fibre=P('Paper005_1K-JPG_Color.jpg')
def bruit(r,e,oc=5):
    o=np.zeros((H,W)); a=1; s=0
    for i in range(oc):
        n=max(2,int(H/e*2**i)); g=r.random((n+3,int(n*W/H)+4)); z=N.zoom(g,(H/n,H/n),order=3)[:H,:W]; o+=z*a; s+=a; a*=.5
    o/=s; return np.clip((o-o.mean())/o.std()*.17+.5,0,1)
S=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
Y,X=np.mgrid[0:H,0:W].astype(float)
def plis():  # pliée en huit avant d'être collée
    o=np.zeros((H,W)); n=np.zeros((H,W,2))
    for a,p in [('x',.5),('y',.25),('y',.5),('y',.75)]:
        d=(X-W*p) if a=='x' else (Y-H*p); o=np.maximum(o,np.exp(-(d/2.4)**2)); n[...,0 if a=='x' else 1]+=np.sign(d)*np.exp(-np.abs(d)/9)*.30
    return o,n
PL,PN=plis()
nx=(froisse[:H,:W,0]-.5)*2+PN[...,0]+(froisse2[:H,:W,0]-.5)*.9; ny=(froisse[:H,:W,1]-.5)*2-PN[...,1]+(froisse2[:H,:W,1]-.5)*.9
def fais(nom,k,coin,tirage):
    r=np.random.default_rng(k); a=np.asarray(Image.open('brut/'+nom+'.png').convert('RGB').resize((W,H),Image.LANCZOS)).astype(float)/255
    a=np.dstack([N.shift(a[...,c],s,order=1,mode='nearest') for c,s in enumerate([(0,.7),(0,0),(.5,-.6)])]) # repérage imparfait
    b1,b2,b3,b4=bruit(r,430),bruit(r,120),bruit(r,26,3),bruit(r,7,2)
    papier=np.array([.86,.80,.66])*(.86+.28*(fibre[:H,:W].mean(2)/fibre.mean()-.5+.0))[...,None]
    a=a*.93+.03; a*= (.93+.14*b4)[...,None]               # grain de l'encre
    g=a.mean(2,keepdims=True); a=a*.86+g*.09+papier*.05*1.0  # l'encre a passé
    # encre partie sur les plis et les arêtes du froissé
    arete=np.clip(np.hypot(nx,ny)-.30,0,1); us=np.clip(S(.42,1.05,PL*(.30+1.15*b3))*.9+S(.34,.72,arete+(b2-.5)*.5)*.75+S(.80,.93,b2)*.8,0,1); a=a*(1-us[...,None]*.78)+papier*us[...,None]*.78
    # le jour qui rase les plis
    a*=np.clip(1+(-nx*.30+ny*.34),.55,1.35)[...,None]
    # l'eau est montée : auréoles emboîtées, brunes au bord
    for q,h0 in enumerate(r.uniform(.60,.93,3)):
        ligne=H*h0+(b1-.5)*H*.34+(b2-.5)*60; d=Y-ligne; bord=np.exp(-np.clip(d,0,None)/5)*(d>0)+.35*np.exp(-np.clip(d,0,None)/38)*(d>0); a*=1-(bord*[.30,.24,.20][q])[...,None]*np.array([.45,.75,1.0]); a*=1-((d>0)*.05)[...,None]*np.array([.7,.8,1.0])
    # crasse, moisissures en semis, coins sombres
    a*=(1-.42*S(.52,.86,b1)*(.4+.6*b3))[...,None]*np.array([1,.985,.93])
    m=np.zeros((H,W)); 
    for _ in range(9):
        cx,cy=r.uniform(0,W),H*r.beta(3,1.3)
        for _ in range(int(r.integers(12,46))): x,y=int(cx+r.normal(0,46)),int(cy+r.normal(0,46)); 0<=x<W and 0<=y<H and m.__setitem__((y,x),max(m[y,x],r.uniform(.4,1)*r.choice([6,14,34])))
    m=np.clip(N.gaussian_filter(m,1.6)*1.1,0,1); a=a*(1-m[...,None]*.7)+np.array([.10,.11,.075])*m[...,None]*.7
    v=np.minimum(np.minimum(X,W-X),np.minimum(Y,H-Y)); a*=(1-.30*np.exp(-v/36)*(.5+b2))[...,None]
    # rouille des quatre clous
    for cx,cy in [(24,24),(W-24,24),(24,H-24),(W-24,H-24)]:
        dx,dy=X-cx,Y-cy; h=np.exp(-(np.hypot(dx,dy)/(13+9*b3))**2)+.55*np.exp(-(dx/(4+3*b2))**2)*np.exp(-np.clip(dy,0,None)/(60+50*b1))*(dy>0); h=np.clip(h,0,1)*.8; a=a*(1-h[...,None])+np.array([.33,.155,.06])*(.6+.6*b4[...,None])*h[...,None]
    # bords usés, un coin arraché, une ou deux déchirures : on voit la tranche blanche du papier
    bd=np.minimum(np.minimum(X,W-1-X),np.minimum(Y,H-1-Y))-(1.2+3.5*S(.5,.95,b3)+10*S(.80,.96,b2))
    if coin:
        cx,cy,l=coin; dx=X if cx==0 else W-1-X; dy=Y if cy==0 else H-1-Y; c=(dx*r.uniform(.8,1.1)+dy*r.uniform(.75,1.05)-l+(b2-.5)*95+(b3-.5)*26)*.72; bd=np.minimum(bd,c)
    for _ in range(tirage):
        c=int(r.integers(0,3)); p=r.uniform(.2,.8); L=r.uniform(60,190)
        if c==0: s,t=X-W*p,Y
        elif c==1: s,t=Y-H*p,X
        else: s,t=Y-H*p,W-1-X
        s=s+(b2-.5)*52-t*.18; ouv=np.clip(1-t/L,0,1)*5; bd=np.minimum(bd,np.where(t<L,np.abs(s)-ouv,99))
    fib=S(4.6,.8,bd-2.6*b3); a=a*(1-fib[...,None]*.85)+np.array([.83,.79,.69])*(.8+.3*b4[...,None])*fib[...,None]*.85
    al=S(-.6,.8,bd); a=np.clip(a,0,1)
    im=Image.fromarray((np.dstack([a,al])*255).round().astype('uint8'),'RGBA'); im.save('fini/'+nom+'.webp',quality=80,method=6,alpha_quality=80,exact=True); im.save('fini/'+nom+'.png')
import os; os.makedirs('fini',exist_ok=True)
C=dict(kermor=(11,(1,0,150),2),gelee=(23,(0,1,120),1),manege=(37,(1,1,170),2),octave=(41,(0,0,110),1),scaphandre=(59,(1,1,105),2),etoiles=(67,(0,1,190),1))
if __name__=='__main__':
    for n in (sys.argv[1:] or C): fais(n,*C[n]); print(n,os.path.getsize('fini/'+n+'.webp')//1024,'Ko')
    z=np.sqrt(np.clip(1-np.clip(nx*.8,-.8,.8)**2-np.clip(ny*.8,-.8,.8)**2,.05,1)); Image.fromarray((np.dstack([nx*.75+.5,ny*.75+.5,z*.5+.5]).clip(0,1)*255).astype('uint8')).resize((416,590),Image.LANCZOS).save('fini/relief.webp',quality=84,method=6); print('relief',os.path.getsize('fini/relief.webp')//1024,'Ko')
    # et les ranger dans le jeu : python3 vieillir.py ; RANGER=<dossier assets>
    A=os.environ.get('RANGER')
    if A:
        import json
        for n,c in [(k,'tc') for k in C]+[('relief','tn')]:
            b=open('fini/'+n+'.webp','rb').read(); open(A+'/a_'+n+'.bin','wb').write(b); json.dump({'type':'affiche','blocs':{c:[0,len(b)]}},open(A+'/a_'+n+'.json','w'))
