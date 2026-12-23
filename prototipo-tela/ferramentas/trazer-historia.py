"""Refaz os quadros leves da história do sino a partir da pasta da animação (só lê de lá).
Uso: python trazer-historia.py <pasta sino-v2> [pasta de saída]
Precisa de numpy, Pillow e ffmpeg. Se os planos mudarem de lugar, ajuste as caixas abaixo:
elas dizem onde está a roupa de cada pessoa, para a troca de cor pintar só ali."""
import sys, os, subprocess, tempfile
import numpy as np
from PIL import Image

ORIGEM = sys.argv[1].rstrip('/\\') + '/'
D = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'midia', 'historias', 'sino')
CLIPE = ORIGEM + 'animacao/cena-dificil.mp4'
os.makedirs(D, exist_ok=True)
VERM, ROXO, ROXO_SOL = (343, 9, .55), (262, 315, .30), (262, 342, .30)  # matiz de, matiz até, saturação mínima
# nome no protótipo: (arquivo em quadros/, {quem: (cor, caixa em 960 x 540)})
Q = {
    's01': ('p01-nao-tocou', {'joao': (VERM, (330, 330, 460, 460))}),
    's02': ('p02-respondeu', {}),
    's03': ('p03-vinte-anos', {'joao': (VERM, (610, 370, 712, 505))}),
    's04': ('p04-eco', {}),
    's05': ('p05-abre', {'joao': (VERM, (415, 350, 520, 475))}),
    's06': ('p06-congelado', {'joao': (VERM, (180, 480, 345, 540))}),
    's07': ('p07-de-quem', {'joao': (VERM, (240, 470, 450, 540))}),
    's08': ('p08-mais-perto', {'joao': (VERM, (440, 360, 520, 445))}),
    's09': ('p09-desceu', {}),
    's10': ('p10-armado', {'joao': (VERM, (440, 230, 700, 520))}),
    's14': ('p14-freguesa', {'joao': (VERM, (315, 362, 480, 520)), 'cida': (ROXO, (540, 440, 760, 540))}),
    's14b': ('p14b-mordida', {'cida': (ROXO, (320, 430, 620, 540))}),
    's15': ('p15-guarda-o-meu', {'cida': (ROXO_SOL, (200, 130, 430, 385))}),
    's15b': ('p15b-grito', {'cida': (ROXO_SOL, (250, 130, 630, 540))}),
    's16': ('p16-preocupada', {'cida': (ROXO, (270, 130, 660, 500))}),
    's16b': ('p16b-migalha', {'cida': (ROXO, (250, 170, 690, 490))}),
    's17': ('p17-responde', {'joao': (VERM, (560, 360, 690, 490)), 'cida': (ROXO, (320, 380, 510, 540))}),
    's17b': ('p17b-resposta', {'joao': (VERM, (850, 200, 960, 510)), 'cida': (ROXO, (240, 170, 620, 540))}),
    's18': ('p18-quem-e', {'joao': (VERM, (230, 310, 450, 540)), 'cida': (ROXO, (520, 395, 800, 540))}),
}


def mascara(a,regra,cx):
    (h0,h1,s0)=regra; x=a.astype(np.float32)/255; mx=x.max(-1); mn=x.min(-1); c=mx-mn+1e-6; r,g,b=x[...,0],x[...,1],x[...,2]
    h=np.where(mx==r,((g-b)/c)%6,np.where(mx==g,(b-r)/c+2,(r-g)/c+4))*60; s=c/(mx+1e-6)
    ok=((h>=h0)&(h<=h1)) if h0<h1 else ((h>=h0)|(h<=h1)); m=ok&(s>s0)&(mx>.10); f=np.zeros_like(m); H,W=m.shape; k=W/960; x0,y0,x1,y1=[int(q*k) for q in cx]; f[y0:y1,x0:x1]=1; return (m&f)
def salva_mascara(ms,arq,tam):
    im=Image.fromarray((ms*255).astype(np.uint8)).resize(tam,Image.LANCZOS); z=Image.new('RGBA',tam,(255,255,255,0)); z.putalpha(im); z.save(arq,'WEBP',quality=20,alpha_quality=45,method=6)
prova=[]
def trinta(a,m):
    y=a.astype(np.float32).mean(-1,keepdims=True)*1.3; b=np.array([.3,1.,.5])*y; return np.where(m[...,None],np.clip(b,0,255),a).astype(np.uint8)
for n,(f,ms) in Q.items():
    p = ORIGEM + 'quadros/' + f + '.jpg'
    if not os.path.exists(p): print('falta', os.path.basename(p)); continue
    im=Image.open(p).convert('RGB').resize((960,540),Image.LANCZOS); im.save(f'{D}/{n}.webp',quality=80,method=6); im.resize((256,144),Image.LANCZOS).save(f'{D}/{n}_m.webp',quality=66,method=6); a=np.asarray(im); t=np.zeros(a.shape[:2],bool)
    for quem,(regra,cx) in ms.items(): m=mascara(a,regra,cx); t|=m; salva_mascara(m,f'{D}/{n}_{quem}.webp',(480,270))
    prova.append(Image.fromarray(trinta(a,t)).resize((384,216)))
# clipe em folhas de quadros: 15 por segundo, 5x4 por folha
def pegar(w,h,fps,ini,dur):
    b=subprocess.run(['ffmpeg','-v','error','-ss',str(ini),'-t',str(dur),'-i',CLIPE,'-vf',f'fps={fps},scale={w}:{h}:flags=lanczos','-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True).stdout; return np.frombuffer(b,np.uint8).reshape(-1,h,w,3)
q=pegar(800,450,15,0,8.03)[:120]; print('quadros',len(q))
def caixas(t):
    if t<2.2: return {'joao':(430,230,700,520)}
    if t<3.12: return {'joao':(440,330,780,540)}
    if t<3.55: return {}
    if t<5.9: return {'joao':(230,280,450,540),'cida':(470,50,640,240)}
    return {'joao':(220,225,430,520),'cida':(430,270,770,530)}
for k in range(0,len(q),20):
    F=Image.new('RGB',(4000,1800)); M={x:np.zeros((1800,4000),bool) for x in('joao','cida')}
    for i,a in enumerate(q[k:k+20]):
        x,y=i%5*800,i//5*450; F.paste(Image.fromarray(a),(x,y)); t=np.zeros(a.shape[:2],bool)
        for quem,cx in caixas((k+i)/15).items(): m=mascara(a,VERM if quem=='joao' else ROXO,cx); M[quem][y:y+450,x:x+800]=m; t|=m
        if (k+i)%6==0: prova.append(Image.fromarray(trinta(a,t)).resize((384,216)))
    F.save(f'{D}/duelo{k//20}.webp',quality=66,method=5)
    for quem,m in M.items():
        if m.any(): salva_mascara(m,f'{D}/duelo{k//20}_{quem}.webp',(1600,720))
Image.fromarray(q[45]).resize((960,540),Image.LANCZOS).save(f'{D}/s10s.webp',quality=80); Image.fromarray(q[45]).resize((256,144)).save(f'{D}/s10s_m.webp',quality=66)
m=mascara(q[45],VERM,(440,330,780,540)); salva_mascara(m,f'{D}/s10s_joao.webp',(480,270))
# minis do clipe: um quadro representativo
for n,i in(('duelo_a',18),('duelo_b',104)): Image.fromarray(q[i]).resize((256,144),Image.LANCZOS).save(f'{D}/{n}_m.webp',quality=66)
p=pegar(320,180,12,3.6,4.4); F=Image.new('RGB',(2560,180*((len(p)+7)//8))); [F.paste(Image.fromarray(a),(i%8*320,i//8*180)) for i,a in enumerate(p)]; F.save(f'{D}/previa.webp',quality=60,method=6); print('previa',len(p))
c=8; S=Image.new('RGB',(384*c,216*((len(prova)+c-1)//c))); [S.paste(x,(i%c*384,i//c*216)) for i,x in enumerate(prova)]; PROVA = os.path.join(tempfile.gettempdir(), 'prova-cores.jpg'); S.save(PROVA,quality=80); print('confira a troca de cor em', PROVA)
print(sum(os.path.getsize(f'{D}/{f}') for f in os.listdir(D))//1024,'KB',max(os.path.getsize(f'{D}/{f}') for f in os.listdir(D))//1024,'KB maior')
