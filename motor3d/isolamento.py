"""Segunda protecao do motor: depois de tudo aberto, o processo que desenha perde o acesso ao resto do computador.

O motor nao executa nada que venha do video. Mesmo assim, uma trava do proprio Python (audit hook), que nao pode
ser desligada, recusa internet, outros programas e qualquer arquivo que nao seja do motor ou do Python.
Nao e uma parede do sistema operacional: um defeito em uma biblioteca nativa poderia passar por ela.
"""
import os
import sys

# Tudo que um programa usaria para sair da propria caixa.
_BARRADOS = ("socket.", "subprocess.", "os.", "shutil.", "ctypes.", "winreg.", "_winapi.", "urllib.", "http.", "ftplib.", "smtplib.",
             "tempfile.", "pty.", "signal.", "mmap.", "msvcrt.", "webbrowser.", "sqlite3.", "glob.", "pathlib.", "sys.addaudithook",
             "sys.setprofile", "sys.settrace", "cpython.run", "gc.")
_SO_LER = ("os.listdir", "os.scandir")


def travar(pastas_do_motor):
    """Fecha as portas. Depois disto, nem este arquivo consegue abrir: chame quando tudo o mais ja estiver aberto."""
    pastas = tuple(os.path.normcase(os.path.realpath(p)) + os.sep for p in (*pastas_do_motor, sys.prefix, sys.base_prefix))
    real, minusculo, juntar = os.path.realpath, os.path.normcase, os.fspath
    escrita = os.O_WRONLY | os.O_RDWR | os.O_CREAT | os.O_TRUNC | os.O_APPEND
    dentro = [False]

    def do_motor(caminho):
        if isinstance(caminho, int):
            return False
        if isinstance(caminho, bytes):
            caminho = os.fsdecode(caminho)
        # Descobrir o caminho verdadeiro tambem passa pela trava.
        dentro[0] = True
        try:
            return (minusculo(real(juntar(caminho))) + os.sep).startswith(pastas)
        finally:
            dentro[0] = False

    def vigia(evento, args):
        if dentro[0]:
            return
        if evento == "open":
            caminho, modo, opcoes = args
            if (isinstance(modo, str) and set(modo) & set("wax+")) or (opcoes or 0) & escrita or not do_motor(caminho):
                raise PermissionError("O motor tentou abrir um arquivo de fora. Isso nao e permitido.")
        elif evento in _SO_LER:
            if not do_motor(args[0] if args and args[0] is not None else "."):
                raise PermissionError("O motor tentou listar uma pasta de fora. Isso nao e permitido.")
        elif evento.startswith(_BARRADOS):
            raise PermissionError(f"O motor tentou usar {evento}. Isso nao e permitido.")

    sys.addaudithook(vigia)
