"""Desenha uma cena e grava bloco.mp4 na pasta atual, sem som e sem legenda.

Entrada (JSON): {"pedido": PedidoDeAnimacao, "largura": 640, "altura": 360, "amostras": 2}
Saida: uma linha "QUADRO n total" de tempos em tempos. Erro que a pessoa entende sai como "ERRO: ...".

O pedido so tem dados. Nada dele e executado: quem monta a cena e sempre cena_pronta.py.
"""
import json
import subprocess
import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI))

from isolamento import travar  # noqa: E402

CAMPOS = {
    "formato", "largura", "altura", "quadrosPorSegundo", "quadros", "duracao",
    "lugar", "hora", "clima", "cenario", "personagens", "falas", "acoes", "camera",
}  # fmt: skip


class PedidoRecusado(Exception):
    pass


def conferir(pedido):
    """So entram os campos conhecidos. Um campo a mais (como codigo) recusa o pedido inteiro."""
    estranhos = sorted(set(pedido) - CAMPOS)
    if estranhos:
        raise PedidoRecusado(f"o pedido trouxe o que o motor nao aceita: {', '.join(estranhos)}")


def principal():
    # No Windows, a entrada nao vem em UTF-8 sozinha.
    entrada = json.loads(sys.stdin.buffer.read().decode("utf-8"))
    pedido, largura, altura = entrada["pedido"], entrada["largura"], entrada["altura"]
    conferir(pedido)
    total = pedido["quadros"]

    # Tudo que precisa de arquivo ou de outro programa abre antes da trava.
    from cena_pronta import montar
    from engine.renderer import Renderer

    comando = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "rawvideo", "-pixel_format", "bgr24"]
    comando += ["-s", f"{largura}x{altura}", "-r", str(pedido["quadrosPorSegundo"]), "-i", "-"]
    comando += ["-c:v", "libx264", "-preset", "veryfast", "-crf", "16", "-g", "30", "-threads", "4"]
    comando += ["-vf", "scale=out_color_matrix=bt709,format=yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"]
    comando += ["-movflags", "+faststart", "bloco.mp4"]
    video = subprocess.Popen(comando, stdin=subprocess.PIPE)
    travar([AQUI])

    try:
        desenhista = Renderer(montar(pedido, largura / altura), largura, altura, entrada["amostras"])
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
    except PedidoRecusado as erro:
        print(f"ERRO: {erro}", file=sys.stderr)
        sys.exit(3)
