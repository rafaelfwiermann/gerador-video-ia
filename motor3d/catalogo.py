"""Confere se o pedido so traz o que esta em catalogo.json, numeros e cores. E a mesma lista que o programa usa."""
import json
import re
from pathlib import Path

CATALOGO = json.loads(Path(__file__).with_name("catalogo.json").read_text(encoding="utf-8"))
ACOES, OBJETOS, LUGARES = (set(CATALOGO[x]) for x in ("acoes", "objetos", "lugares"))
DIRECOES, EXPRESSOES = set(CATALOGO["direcoes"]), set(CATALOGO["expressoes"])
PESSOAS = CATALOGO["pessoas"]


class PedidoRecusado(Exception):
    pass


def _um_de(*nomes):
    return lambda v: v in nomes


def _numero(de, ate):
    return lambda v: type(v) in (int, float) and de <= v <= ate


def _sim_ou_nao(v):
    return type(v) is bool


def _ou_nada(regra):
    return lambda v: v is None or regra(v)


def _cor(v):
    return isinstance(v, str) and re.fullmatch(r"#[0-9a-f]{6}", v) is not None


def _id(v):
    return isinstance(v, str) and re.fullmatch(r"[a-z0-9][a-z0-9-]{0,47}", v) is not None


def _texto(v):
    return isinstance(v, str)


_tempo = _numero(0, 3600)
CAMPOS = dict(
    pedido=dict(
        formato=_um_de("deitado", "em_pe", "quadrado"), largura=_numero(2, 4096), altura=_numero(2, 4096), quadrosPorSegundo=_um_de(30), quadros=_numero(1, 108000), duracao=_tempo,
        lugar=_um_de(*LUGARES), neve=_sim_ou_nao, sino=_sim_ou_nao, sinoCongelado=_sim_ou_nao,
        hora=_um_de("manha", "tarde", "entardecer", "noite"), clima=_um_de("limpo", "neve", "vento", "chuva"),
        personagens=None, falas=None, acoes=None, camera=None,
    ),
    personagens=dict(
        id=_id, narra=_sim_ou_nao, corpo=_um_de("alto", "baixo"), escala=_numero(0.4, 1.6), idoso=_sim_ou_nao,
        cabelo=_um_de(*PESSOAS["cabelo"]), chapeu=_um_de("nenhum", *PESSOAS["chapeu"]), traje=_um_de(*PESSOAS["traje"]),
        bigode=_sim_ou_nao, barba=_sim_ou_nao, oculos=_sim_ou_nao, lenco=_sim_ou_nao,
        pele=_cor, cor=_cor, corClara=_cor, corDoCabelo=_cor, corDoChapeu=_cor,
    ),
    falas=dict(personagem=_id, inicio=_tempo, fim=_tempo, palavras=None),
    palavras=dict(texto=_texto, inicio=_tempo, fim=_tempo),
    acoes=dict(personagem=_ou_nada(_id), nome=_um_de(*ACOES), expressao=_ou_nada(_um_de(*EXPRESSOES)), objeto=_ou_nada(_um_de(*OBJETOS - {"sino"})), para=_ou_nada(_id), entra=_tempo, sai=_ou_nada(_tempo)),
    camera=dict(plano=_um_de("geral", "medio", "perto", "detalhe", "de_baixo"), movimento=_um_de("parada", "aproxima", "afasta", "acompanha", "gira"), alvo=_ou_nada(_id), entra=_tempo),
)  # fmt: skip


def conferir(valor, tipo="pedido"):
    """Um campo a mais, a menos ou fora da lista recusa o pedido inteiro, antes de abrir a placa de video."""
    campos = CAMPOS[tipo]
    if not isinstance(valor, dict):
        raise PedidoRecusado(f"{tipo} veio fora do formato")
    estranhos = sorted(set(valor) - set(campos))
    if estranhos:
        raise PedidoRecusado(f"o pedido trouxe o que o motor nao aceita: {', '.join(estranhos)}")
    for campo, regra in campos.items():
        if campo not in valor:
            raise PedidoRecusado(f"faltou {campo} em {tipo}")
        if regra is None:
            if not isinstance(valor[campo], list):
                raise PedidoRecusado(f"{campo} precisa ser uma lista")
            for item in valor[campo]:
                conferir(item, campo)
        elif not regra(valor[campo]):
            raise PedidoRecusado(f"{campo} em {tipo} nao esta no catalogo: {str(valor[campo])[:60]}")
