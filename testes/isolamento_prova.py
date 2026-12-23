"""Roda um ataque de prova atras da trava do motor, para mostrar que ela segura. So os testes usam isto."""
import sys
from pathlib import Path

MOTOR = Path(__file__).resolve().parents[1] / "motor3d"
sys.path.insert(0, str(MOTOR))
from isolamento import travar  # noqa: E402

# O que um defeito do motor teria a mao.
import ctypes, os, shutil, socket, subprocess, urllib.request  # noqa: E401, E402, F401

ataque = compile(sys.stdin.buffer.read().decode("utf-8"), "ataque", "exec")
travar([MOTOR])
try:
    exec(ataque, {"ctypes": ctypes, "os": os, "shutil": shutil, "socket": socket, "subprocess": subprocess, "urllib": urllib, "sys": sys, "MOTOR": MOTOR})
    print("PASSOU")
except Exception as erro:
    # urllib embrulha a recusa em outro erro.
    print("BARRADO" if "nao e permitido" in str(erro) else "OUTRO ERRO", repr(erro))
