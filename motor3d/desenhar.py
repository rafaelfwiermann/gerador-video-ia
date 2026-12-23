"""Desenha uma cena e grava bloco.mp4 na pasta atual, sem som e sem legenda.

Entrada (JSON): {"pedido": PedidoDeAnimacao, "largura": 640, "altura": 360, "amostras": 2}
Saida: uma linha "QUADRO n total" de tempos em tempos. Erro que a pessoa entende sai como "ERRO: ...".
"""
import json
import subprocess
import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI))

from isolamento import CodigoRecusado, rodar, travar  # noqa: E402


class Pedido:
    """O que o codigo de uma cena recebe: os dados e atalhos para nunca digitar segundos."""

    def __init__(self, dados, aspecto):
        self.dados = dados
        self.duracao = dados["quadros"] / dados["quadrosPorSegundo"]
        self.aspecto = aspecto
        self.falas = dados["falas"]
        self.personagens = dados["personagens"]
        self.acoes = dados["acoes"]

    def quando(self, palavra, vez=1, fim=False):
        """Instante em que a palavra comeca (ou termina)."""
        from cena_pronta import simples

        limpa = lambda w: "".join(c for c in simples(w) if c.isalnum())  # noqa: E731
        ditas = [w for f in self.falas for w in f["palavras"] if limpa(w["texto"]) == limpa(palavra)]
        if len(ditas) < vez:
            raise ValueError(f'ninguem diz "{palavra}" nesta cena')
        return ditas[vez - 1]["fim" if fim else "inicio"]

    def pronta(self):
        """A cena que o programa montaria sozinho, para mudar so uma parte."""
        from cena_pronta import montar

        return montar(self.dados, self.aspecto)


def principal():
    # No Windows, a entrada nao vem em UTF-8 sozinha.
    entrada = json.loads(sys.stdin.buffer.read().decode("utf-8"))
    pedido, largura, altura = entrada["pedido"], entrada["largura"], entrada["altura"]
    total = pedido["quadros"]

    # Tudo que precisa de arquivo ou de outro programa abre antes da trava.
    import cena_pronta  # noqa: F401
    from engine.renderer import Renderer
    from engine.scene import Scene

    comando = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "rawvideo", "-pixel_format", "bgr24"]
    comando += ["-s", f"{largura}x{altura}", "-r", str(pedido["quadrosPorSegundo"]), "-i", "-"]
    comando += ["-c:v", "libx264", "-preset", "veryfast", "-crf", "16", "-g", "30", "-threads", "4"]
    comando += ["-vf", "scale=out_color_matrix=bt709,format=yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"]
    comando += ["-movflags", "+faststart", "bloco.mp4"]
    video = subprocess.Popen(comando, stdin=subprocess.PIPE)
    travar([AQUI])

    try:
        dados = Pedido(pedido, largura / altura)
        if pedido["codigo"]:
            fazer = rodar(pedido["codigo"]).get("cena")
            if not callable(fazer):
                raise CodigoRecusado('o codigo precisa criar uma funcao "cena(p)" que devolve uma Scene')
            cena = fazer(dados)
        else:
            cena = dados.pronta()
        if not isinstance(cena, Scene) or round(cena.length * cena.fps) != total:
            raise CodigoRecusado("a cena precisa ser uma Scene com length igual a p.duracao")
        desenhista = Renderer(cena, largura, altura, entrada["amostras"])
        for f in range(total):
            video.stdin.write(desenhista.draw(f).tobytes())
            if f % 10 == 0:
                print("QUADRO", f, total, flush=True)
    finally:
        video.stdin.close()
        falhou = video.wait()
    if falhou:
        raise RuntimeError("o FFmpeg nao conseguiu gravar o bloco")


if __name__ == "__main__":
    try:
        principal()
    except (CodigoRecusado, PermissionError) as erro:
        print(f"ERRO: O código da cena foi recusado: {erro}", file=sys.stderr)
        sys.exit(3)
