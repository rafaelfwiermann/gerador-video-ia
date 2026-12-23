"""Folha de quadros: cada acao do catalogo antes, durante e depois da palavra. Serve para olhar, nao entra em video.

Uso: python -I motor3d/folha.py PASTA [nomes...]     nomes: acoes, "lugares", "pessoas", "objetos" ou "boca"
"""
import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI))

from catalogo import CATALOGO, conferir  # noqa: E402
from cena_pronta import montar  # noqa: E402
from engine.renderer import Renderer  # noqa: E402
from PIL import Image, ImageDraw, ImageFont  # noqa: E402

LARGURA, ALTURA, PALAVRA = 480, 270, 1.6
# Instantes em relacao a palavra: preparo, a palavra, gesto e reacao.
INSTANTES = (-0.5, -0.15, 0.0, 0.12, 0.35, 0.7, 1.2, 2.2)
PADRAO = dict(narra=False, corpo="alto", escala=1.0, idoso=False, cabelo="curto", chapeu="nenhum", traje="camisa", bigode=False, barba=False, oculos=False, lenco=False,
              pele="#e0a87c", cor="#2f7f9e", corClara="#d5e6ec", corDoCabelo="#3b2430", corDoChapeu="#c8553d")  # fmt: skip
PADEIRO = dict(PADRAO, id="joao", traje="avental", chapeu="padeiro", bigode=True, lenco=True, pele="#cf8f62", cor="#d8322e", corClara="#fff3dc", corDoCabelo="#dcd8e2", corDoChapeu="#ffb52e")
FREGUESA = dict(PADRAO, id="cida", corpo="baixo", idoso=True, traje="casaco", chapeu="lenco", oculos=True, pele="#f6c39c", cor="#8a3fa8", corClara="#ffd9ef", corDoCabelo="#f1eef7", corDoChapeu="#ffc42e")
PESSOAS = [
    dict(PADRAO, id="homem", barba=True, traje="listrada", corDoCabelo="#5a3421"),
    dict(PADRAO, id="mulher", corpo="baixo", escala=1.16, cabelo="longo", traje="vestido", cor="#d8322e", corClara="#f7d6d5", pele="#8a5236", corDoCabelo="#251a22"),
    dict(PADRAO, id="idoso", escala=0.96, idoso=True, cabelo="careca", bigode=True, oculos=True, traje="casaco", cor="#6b8f3f", corClara="#dfe7d5", corDoCabelo="#dcd8e2", pele="#ffd9b8"),
    dict(PADRAO, id="menino", corpo="baixo", escala=0.8, chapeu="bone", traje="listrada", cor="#f0b429", corClara="#fff6e0", corDoChapeu="#2f6fa8"),
    dict(PADRAO, id="menina", corpo="baixo", escala=0.8, cabelo="trancas", traje="vestido", cor="#3f8f5a", corClara="#dcebe0", corDoCabelo="#c4552b", pele="#ffd9b8"),
    dict(PADRAO, id="outra", corpo="baixo", escala=1.16, cabelo="cacheado", lenco=True, cor="#d9772b", corClara="#f8e3d3", pele="#c98d62"),
]


def pedido(personagens, acoes, plano="geral", **mais):
    base = dict(formato="deitado", largura=1920, altura=1080, quadrosPorSegundo=30, quadros=150, duracao=5.0, lugar="padaria", neve=True, sino=False, sinoCongelado=False, hora="tarde", clima="limpo",
                personagens=personagens, falas=[], acoes=acoes, camera=[dict(plano=plano, movimento="parada", alvo=None, entra=0)])  # fmt: skip
    return base | mais


def acao(quem, nome, entra=PALAVRA, objeto=None, para=None, sai=None):
    return dict(personagem=quem, nome=nome, expressao=None, objeto=objeto, para=para, entra=entra, sai=sai)


def cena_da_acao(nome):
    dois = [PADEIRO, FREGUESA]
    objeto = CATALOGO["acoes"][nome].get("objeto")
    if nome == "bola_estoura":
        return pedido(dois, [acao(None, "bola_chega", 0.75), acao("cida", nome)], clima="neve")
    if nome == "bola_chega":
        return pedido([PADEIRO], [acao(None, nome)], clima="neve")
    if nome in ("toca_sino", "sino_preso"):
        return pedido([PADEIRO], [acao("joao", nome)], sino=True, sinoCongelado=nome == "sino_preso")
    if nome == "entrega":
        return pedido(dois, [acao("joao", nome, objeto="pao", para="cida")], "medio")
    if nome == "segura":
        return pedido(dois, [acao("joao", nome, objeto="pao"), acao("cida", nome, objeto="flor")], "medio")
    quem = "cida" if nome in ("morde", "toca_sineta", "escuta", "grita", "bravo") else "joao"
    return pedido(dois, [acao(quem, nome, objeto=objeto, para="cima" if nome in ("aponta", "olha") else None)], "geral" if nome in ("chega", "sai", "festa") else "medio")


def quadros(p, instantes, amostras=2):
    conferir(p)
    r = Renderer(montar(p, LARGURA / ALTURA), LARGURA, ALTURA, amostras)
    fotos = [Image.fromarray(r.draw(min(p["quadros"] - 1, max(0, round(t * 30))))[:, :, ::-1].copy()) for t in instantes]
    r.ctx.release()
    return fotos


def folha(fotos, textos, titulo, arquivo, colunas=4):
    fonte = ImageFont.truetype(str(AQUI / "engine/fonts/Fredoka.ttf"), 22)
    linhas = -(-len(fotos) // colunas)
    tela = Image.new("RGB", (colunas * (LARGURA + 8) + 8, 48 + linhas * (ALTURA + 38)), "#1d2230")
    d = ImageDraw.Draw(tela)
    d.text((14, 10), titulo, "#ffffff", fonte)
    for i, (foto, texto) in enumerate(zip(fotos, textos)):
        x, y = 8 + i % colunas * (LARGURA + 8), 46 + i // colunas * (ALTURA + 38)
        tela.paste(foto, (x, y))
        d.text((x + 6, y + ALTURA + 3), texto, "#ffd257" if texto == "NA PALAVRA" else "#c9d1e0", fonte)
    tela.save(arquivo, quality=90)


def principal():
    pasta = Path(sys.argv[1])
    pasta.mkdir(parents=True, exist_ok=True)
    nomes = sys.argv[2:] or [*CATALOGO["acoes"], "lugares", "pessoas", "objetos", "boca"]
    for nome in nomes:
        if nome == "lugares":
            for hora in ("manha", "tarde", "entardecer", "noite"):
                for neve in (False, True):
                    fotos = [quadros(pedido([PESSOAS[0], PESSOAS[1]], [], lugar=x, neve=neve, hora=hora, clima="neve" if neve else "limpo"), [1.0])[0] for x in CATALOGO["lugares"]]
                    folha(fotos, list(CATALOGO["lugares"]), f"Lugares: {hora}{', com neve' if neve else ''}", pasta / f"lugares-{hora}{'-neve' if neve else ''}.jpg")
        elif nome == "pessoas":
            juntos = [quadros(pedido(PESSOAS[i : i + 3], [], "medio", lugar="campo", neve=False), [1.0])[0] for i in (0, 3)] + [quadros(pedido([PADEIRO, FREGUESA], [], "medio"), [1.0])[0]]
            folha(juntos, ["homem, mulher, idoso", "menino, menina, mulher", "padeiro e freguesa"], "Personagens feitos por dados", pasta / "pessoas.jpg", 3)
        elif nome == "boca":
            ditas = ("bala", "mel", "vi", "bolo", "uva", "chuva", "pão", "feliz")
            palavras = [dict(texto=x, inicio=0.5 + 0.5 * i, fim=0.9 + 0.5 * i) for i, x in enumerate(ditas)]
            falando = pedido([FREGUESA], [], "detalhe", lugar="campo", neve=False, falas=[dict(personagem="cida", inicio=0.5, fim=4.4, palavras=palavras)])
            fotos = quadros(falando, [w["inicio"] + k for w in palavras for k in (0.08, 0.28)])
            folha(fotos, [f"{x}: {parte}" for x in ditas for parte in ("comeco", "fim")], "Boca acompanhando os sons", pasta / "boca.jpg")
        elif nome == "objetos":
            nas_maos = [x for x in CATALOGO["objetos"] if x != "sino"]
            fotos = [quadros(pedido([PESSOAS[5]], [acao("outra", "segura", objeto=x)], "medio", lugar="campo", neve=False), [2.2])[0] for x in nas_maos]
            folha(fotos, nas_maos, "Objetos de mao", pasta / "objetos.jpg", 3)
        else:
            textos = ["NA PALAVRA" if t == 0 else f"{abs(t):.2f} s {'antes' if t < 0 else 'depois'}".replace(".", ",") for t in INSTANTES]
            folha(quadros(cena_da_acao(nome), [PALAVRA + t for t in INSTANTES]), textos, f"{nome.replace('_', ' ')}: {CATALOGO['acoes'][nome]['descricao']}", pasta / f"{nome}.jpg")
        print(nome, flush=True)


if __name__ == "__main__":
    principal()
