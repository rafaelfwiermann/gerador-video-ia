"""Roda o codigo de uma cena sem deixar que ele alcance o resto do computador.

Duas barreiras:
1. O codigo e lido antes de rodar. So passa o que esta na lista: contas, funcoes, numpy, math e o motor.
2. Uma trava do proprio Python (audit hook), que nao pode ser desligada, recusa internet, outros programas e
   qualquer arquivo que nao seja do proprio motor ou do Python. Vale para tudo que rodar depois dela.

Nao e uma parede do sistema operacional: um defeito em uma biblioteca nativa poderia passar por ela.
"""
import ast
import builtins
import os
import sys

MODULOS = {"math", "numpy"}
DO_MOTOR = {"core", "camera", "characters", "characters.presets", "animation", "environments", "effects", "lighting", "scene"}
PARTES = {"engine", *(f"engine.{m}" for m in DO_MOTOR)}

FUNCOES = """abs all any bool dict divmod enumerate filter float int isinstance len list map max min pow range
reversed round set frozenset slice sorted str sum tuple zip print True False None
ValueError KeyError IndexError ZeroDivisionError Exception""".split()

# Portas do numpy para arquivos, memoria e codigo nativo, e atributos que levam ao interpretador.
PROIBIDOS = set("""ctypeslib ctypes lib f2py testing distutils core load save savez savez_compressed loadtxt savetxt genfromtxt
fromfile tofile fromregex memmap DataSource dump dumps setfield data base format format_map frombuffer from_dlpack
f_globals f_locals f_builtins f_back f_code gi_frame cr_frame ag_frame tb_frame gi_code func_globals mro
Path cv gl Image ImageColor ImageDraw ImageFont sys os""".split())

NOS_PROIBIDOS = (ast.Global, ast.Nonlocal, ast.AsyncFunctionDef, ast.AsyncFor, ast.AsyncWith, ast.Await, ast.With, ast.Delete)


class CodigoRecusado(Exception):
    pass


def conferir(codigo):
    """Le o codigo sem rodar e recusa o que nao esta na lista. Devolve a arvore pronta para compilar."""
    try:
        arvore = ast.parse(codigo, "cena")
    except SyntaxError as erro:
        raise CodigoRecusado(f"linha {erro.lineno}: o Python nao entendeu o codigo ({erro.msg})") from None

    def recusar(no, motivo):
        raise CodigoRecusado(f"linha {getattr(no, 'lineno', '?')}: {motivo}")

    for no in ast.walk(arvore):
        if isinstance(no, NOS_PROIBIDOS):
            recusar(no, f"{type(no).__name__} nao e permitido em uma cena")
        if isinstance(no, ast.Import):
            for nome in no.names:
                if nome.name not in MODULOS:
                    recusar(no, f"nao da para usar o modulo {nome.name}")
        if isinstance(no, ast.ImportFrom):
            if no.level or (no.module not in MODULOS and no.module not in PARTES):
                recusar(no, f"nao da para usar o modulo {no.module}")
            for nome in no.names:
                if nome.name == "*" or nome.name.startswith("_") or nome.name in PROIBIDOS:
                    recusar(no, f"nao da para trazer {nome.name}")
        if isinstance(no, ast.Attribute) and (no.attr.startswith("_") or no.attr in PROIBIDOS):
            recusar(no, f"nao da para usar .{no.attr}")
        if isinstance(no, ast.Name) and no.id.startswith("__"):
            recusar(no, f"nao da para usar {no.id}")
        if isinstance(no, (ast.FunctionDef, ast.ClassDef)) and no.name.startswith("__"):
            recusar(no, f"nao da para criar {no.name}")
    return arvore


def rodar(codigo):
    """Roda o codigo conferido e devolve os nomes que ele criou."""
    arvore = conferir(codigo)

    def importar(nome, globais=None, locais=None, trazer=(), nivel=0):
        if nivel or (nome not in MODULOS and nome not in PARTES):
            raise CodigoRecusado(f"nao da para usar o modulo {nome}")
        return builtins.__import__(nome, globais, locais, trazer, 0)

    permitido = {n: getattr(builtins, n) for n in FUNCOES if hasattr(builtins, n)}
    permitido["__import__"] = importar
    permitido["__build_class__"] = builtins.__build_class__
    nomes = {"__builtins__": permitido, "__name__": "cena"}
    exec(compile(arvore, "cena", "exec"), nomes)
    return nomes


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
                raise PermissionError("A cena tentou abrir um arquivo. Isso nao e permitido.")
        elif evento in _SO_LER:
            if not do_motor(args[0] if args and args[0] is not None else "."):
                raise PermissionError("A cena tentou listar uma pasta. Isso nao e permitido.")
        elif evento.startswith(_BARRADOS):
            raise PermissionError(f"A cena tentou usar {evento}. Isso nao e permitido.")

    sys.addaudithook(vigia)
