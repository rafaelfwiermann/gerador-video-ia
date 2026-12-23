"""Roda um codigo de prova contra as barreiras do motor. Uso: isolamento_prova.py leitura|trava < codigo

leitura: so a primeira barreira (o codigo e lido antes de rodar).
trava: pula a primeira e roda o codigo solto, para provar que a segunda segura sozinha.
"""
import sys
from pathlib import Path

MOTOR = Path(__file__).resolve().parents[1] / "motor3d"
sys.path.insert(0, str(MOTOR))
from isolamento import CodigoRecusado, rodar, travar  # noqa: E402

codigo = sys.stdin.buffer.read().decode("utf-8")
if sys.argv[1] == "leitura":
    try:
        nomes = rodar(codigo)
        print("PASSOU", nomes["cena"](2) if "cena" in nomes else "")
    except CodigoRecusado as erro:
        print("RECUSADO", erro)
else:
    # O que um ataque teria a mao se a primeira barreira falhasse.
    import ctypes, os, shutil, socket, subprocess, urllib.request  # noqa: E401, F401

    preparado = compile(codigo, "ataque", "exec")
    travar([MOTOR])
    try:
        exec(preparado, {"ctypes": ctypes, "os": os, "shutil": shutil, "socket": socket, "subprocess": subprocess, "urllib": urllib, "sys": sys, "MOTOR": MOTOR})
        print("PASSOU")
    except PermissionError as erro:
        print("BARRADO", erro)
    except Exception as erro:
        # urllib embrulha a recusa em outro erro.
        print("BARRADO" if "nao e permitido" in str(erro) else "OUTRO ERRO", repr(erro))
