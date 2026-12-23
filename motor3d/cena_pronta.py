"""Monta a cena: quem fica onde, o que passa de mao em mao, o sino, a bola de neve, o clima e a camera.

So recebe itens do catalogo, ja conferidos. Tudo comeca no instante da palavra.
"""
from itertools import permutations
from math import exp, pi, sin

import numpy as np
from atuacao import Ator, atuar, balanco_da_sineta
from engine.camera import Shot
from engine.core import V, ease, lerp, roll, rot, unit, up
from engine.scene import Scene
from formas import bola, cor, mola
from lugares import LUGARES, noite_na_vila
from objetos import ALTURA_DO_SINO, NA_MAO, baguete, bola_neve, corda, ondas, poeira, ponta_do_badalo, poste_do_sino, restos_da_bola, sineta, sino, torroes

ESPACO, RAIO = 2.2, 1.55
LUZ = dict(manha="noon", tarde="sol", entardecer="dusk", noite="night")


def em_ordem(elenco, acoes):
    """Quem toca o sino fica a direita, quem sai da bola fica a esquerda, e quem troca objeto fica lado a lado."""
    def de(*nomes):
        return {a["personagem"] for a in acoes if a["nome"] in nomes}

    direita, esquerda = de("toca_sino", "sino_preso"), de("bola_estoura")
    pares = [(a["personagem"], a["para"]) for a in acoes if a["nome"] == "entrega" and a["para"]]
    ids = [p["id"] for p in elenco]

    def custo(ordem):
        lugar = {ids[n]: i for i, n in enumerate(ordem)}
        fora = sum(len(ids) - 1 - lugar[i] for i in direita if i in lugar) + sum(lugar[i] for i in esquerda if i in lugar)
        longe = sum(abs(lugar[a] - lugar[b]) - 1 for a, b in pares if a in lugar and b in lugar)
        return 10 * fora + 5 * longe + sum(abs(n - i) for i, n in enumerate(ordem)) * 0.01

    return [elenco[n] for n in min(permutations(range(len(elenco))), key=custo)]


class CenaPronta:
    def __init__(self, pedido, aspecto):
        self.pedido, self.neve = pedido, pedido["neve"]
        acoes = sorted(pedido["acoes"], key=lambda a: a["entra"])
        agem = {a["personagem"] for a in acoes}
        # O narrador so aparece se tiver uma acao.
        elenco = em_ordem([p for p in pedido["personagens"] if not p["narra"] or p["id"] in agem][:6], acoes)
        ids = [p["id"] for p in elenco]
        bolas = [a for a in acoes if a["nome"].startswith("bola_")]
        de_dentro = next((a["personagem"] for a in bolas if a["nome"] == "bola_estoura" and a["personagem"] in ids), None)
        # A bola ocupa um lugar a esquerda, a nao ser que alguem saia de dentro dela.
        vagas = len(elenco) + (1 if bolas and de_dentro is None else 0)
        primeiro = -(vagas - 1) / 2 * ESPACO
        folga = 0.55 if bolas else 0.0
        xs = [primeiro + i * ESPACO + folga * (i > 0) for i in range(vagas)]
        self.atores = [Ator(p, x, pedido) for p, x in zip(elenco, xs[vagas - len(elenco) :])]
        self.largura = xs[-1] - xs[0] if xs else 0.0
        # Logo depois da borda do quadro aberto: por onde se entra e sai.
        self.beira = max((3.05 if pedido["sino"] else 2.7 if pedido["lugar"] == "padaria" else PLANOS["geral"][1]) * aspecto, self.largura / 2 + 1.35) + 0.75

        self.bola = None
        if bolas:
            estoura = next((a["entra"] for a in bolas if a["nome"] == "bola_estoura"), None)
            chega = next((a["entra"] for a in bolas if a["nome"] == "bola_chega"), None)
            parou = chega if chega is not None else estoura - 1.3
            if estoura is not None and estoura < parou + 0.35:
                parou = estoura - 0.9
            self.bola = dict(parou=parou, estoura=estoura, x=xs[0], quem=next((a for a in self.atores if a.id == de_dentro), None))
        self._agendar(acoes)

        self.sino = None
        if pedido["sino"]:
            self.sino = V((xs[-1] if xs else 0.0) + 1.25, ALTURA_DO_SINO, 0.0)
            self.corda = self.sino + V(-0.12, 0, 0.30)
        self.toques = [a["entra"] for a in acoes if a["nome"] == "toca_sino"]
        self.puxoes = [a for ator in self.atores for a in ator.acoes if a["nome"] == "sino_preso"]
        self.gelado = pedido["sinoCongelado"]

    def _agendar(self, acoes):
        por_id = {a.id: a for a in self.atores}
        filas = {a.id: [] for a in self.atores}
        for a in acoes:
            if a["personagem"] not in filas:
                continue
            if a["nome"] == "entrega":
                outro = por_id.get(a["para"]) or min((o for o in self.atores if o.id != a["personagem"]), key=lambda o: abs(o.x - por_id[a["personagem"]].x), default=None)
                a = dict(a, para=outro.id if outro else None)
                if outro:
                    filas[outro.id].append(dict(a, personagem=outro.id, para=a["personagem"], nome="recebe", expressao=None))
            filas[a["personagem"]].append(a)
        for ator in self.atores:
            ator.agendar(sorted(filas[ator.id], key=lambda a: a["entra"]), self.pedido["duracao"])
        self._passar_objetos(sorted((a for f in filas.values() for a in f if a["objeto"] and a["nome"] != "recebe"), key=lambda a: a["entra"]), por_id)
        self.sinetas = [(ator, a) for ator in self.atores for a in ator.acoes if a["nome"] == "toca_sineta"]
        for ator in self.atores:
            ator.reagir = ator.reacoes(self.atores)
            ator.ensaiar_caras(self.atores, self.bola)

    def _passar_objetos(self, acoes, por_id):
        self.trocas = []
        for a in acoes:
            ator, t, objeto = por_id[a["personagem"]], a["entra"], a["objeto"]
            tem = ator.tem(t)
            if tem is None or tem[0] != objeto:
                # Ja estava com o objeto desde o comeco, a nao ser que tivesse outro na mao.
                ator.posse.append((-9.0 if not ator.posse else t - 0.30, objeto, False))
            if a["nome"] == "morde":
                ator.posse.append((t, objeto, True))
            if a["nome"] == "entrega" and a["para"]:
                mordido = ator.tem(t)[1]
                ator.posse.append((t + 0.24, None, False))
                por_id[a["para"]].posse.append((t + 0.24, objeto, mordido))
                self.trocas.append((t + 0.24, ator, por_id[a["para"]]))
        for ator in self.atores:
            ator.posse.sort(key=lambda p: p[0])

    # ---------- desenho ----------
    def mundo(self, m):
        LUGARES[self.pedido["lugar"]](m, self.neve, self.largura)
        if self.pedido["lugar"] == "vila" and self.pedido["hora"] == "noite":
            # O arranjo sai do que se fala na cena: o mesmo pedido desenha sempre igual.
            noite_na_vila(m, sum(len(p["texto"]) for f in self.pedido["falas"] for p in f["palavras"]) % 3)
        if self.sino is not None:
            poste_do_sino(m, self.sino, self.neve)

    def animar(self, m, t):
        em_cena = {}
        for ator in self.atores:
            feito = atuar(m, t, ator, self)
            if feito:
                em_cena[ator.id] = feito
        for ator in self.atores:
            if ator.id in em_cena and ator.tem(t):
                self._na_mao(m, t, ator, *em_cena[ator.id], em_cena)
        if self.sino is not None:
            self._sino(m, t, em_cena)
        if self.bola:
            self._bola(m, t)
        for ator, a in self.sinetas:
            if ator.id in em_cena and t > a["de"]:
                p = em_cena[ator.id][1]["maos"][ator.mao_ocupada]
                for k in range(3):
                    ondas(m, p + V(0, -0.3, 0.3), t - a["de"] - 0.22 * k, vel=0.8, n=1, esp=0.035, vida=0.6, r0=0.34, tinta="#ff9d5c")
        for ator in self.atores:
            for a in ator.acoes:
                if a["nome"] == "grita" and ator.id in em_cena:
                    ondas(m, em_cena[ator.id][1]["cab"] + V(0, -0.15, 1.0), t - a["de"], vel=1.6, n=3, passo=0.14, esp=0.04, vida=0.7, r0=0.45, tinta="#ff9d5c")
        self._ar(m, t)

    def _na_mao(self, m, t, ator, c, pontos, em_cena):
        objeto, mordido = ator.tem(t)
        p, d, s = pontos["maos"][ator.mao_ocupada], c.eixo_no_mundo, ator.visual.escala
        # Na troca, o objeto escorrega de uma mao para a outra em vez de saltar.
        for quando, dono, novo in self.trocas:
            q = t - quando
            if novo is ator and 0 <= q < 0.16 and dono.id in em_cena:
                p = lerp(em_cena[dono.id][1]["maos"][dono.mao_ocupada], p, ease(0, 0.16, q))
        A = rot(c.yaw)
        if objeto == "pao":
            baguete(m, p - d * 0.42 * s, d, 1.35 * s, mordida=mordido)
            quando = next((q for q, _, foi in ator.posse if foi), None)
            if quando is not None and 0 < t - quando < 1.2:
                for i in range(6):       # farelos
                    q = ((t - quando) * 1.3 + i / 6) % 1
                    bola(m, pontos["cab"] + A @ V(0.05 * (i - 2.5), -0.30 - 1.2 * q * q, 0.58) * s, 0.022, cor("#d88434"), esp=0, n=7, mm=5)
        elif objeto == "sineta":
            b = sum(balanco_da_sineta(a, t) for dono, a in self.sinetas if dono is ator)
            x = unit(np.cross(d, A[:, 2]))
            sineta(m, p, np.column_stack((x, d, np.cross(x, d))), 0.95 * s, 0.5 * b)
        else:
            NA_MAO[objeto](m, p, A, s)

    def _sino(self, m, t, em_cena):
        ang = 0.0 if self.gelado else sum(0.45 * sin(2 * pi * 0.85 * (t - q)) * exp(-0.55 * (t - q)) * ease(0, 0.15, t - q) for q in self.toques if t >= q)
        tremor = 0.0
        for a in self.puxoes:
            s = t - a["de"]
            if 0 < s < a["ate"] - a["de"]:
                tremor = 0.02 * sin(2 * pi * 13 * s)
            for n, quando in enumerate((0.25, 0.7)):      # cada puxao so arranca lascas
                q = s - quando
                if 0 < q < 0.9:
                    for i in range(6):
                        g = np.random.default_rng(i + 7 * n)
                        p = self.sino + V(-0.6 + 0.24 * i, -0.42 + 0.6 * q - 5.5 * q * q, 0.55 + 0.15 * g.random()) + V(g.normal(0, 0.5), 0, 0.5 * g.random()) * q
                        bola(m, p, 0.035 + 0.03 * g.random(), cor("#cfeaff"), esp=0.010, n=8, mm=6)
        sino(m, self.sino, ang, self.gelado, badalo=-1.4 * ang, tremor=tremor)
        ini = self.sino + V(0, -0.35, 0) if self.gelado else ponta_do_badalo(self.sino, ang)
        fim = V(self.corda[0], 1.35, self.corda[2])
        # A corda passa pela mao de quem a segura.
        puxa = next((em_cena[x.id][1]["maos"][1] for x in self.atores if x.id in em_cena and any(a["nome"] in ("toca_sino", "sino_preso") and a["de"] - 0.16 <= t < a["ate"] for a in x.acoes)), None)
        if puxa is None:
            corda(m, ini, fim + V(0.35 * ang, 0, 0), 0.03 * sin(1.3 * t))
        else:
            corda(m, ini, puxa)
            corda(m, puxa, V(puxa[0], min(1.35, puxa[1] - 0.45), puxa[2]), 0.04)
        for q in self.toques:
            if not self.gelado:
                ondas(m, self.sino + V(0, 0.35, 0.2), t - q - 0.06, vel=2.3, normal=(0, 0.05, 1), n=3, passo=0.24, esp=0.055, vida=1.1, r0=1.0)

    def _bola(self, m, t):
        """Vem da esquerda a 17 por segundo, freia em 0,62 s, treme e estoura."""
        b = self.bola
        falta = b["parou"] - t
        freio, v = 0.62, 17.0
        dist = 0.0 if falta <= 0 else v * freio / 2 * (falta / freio) ** 2 if falta < freio else v * freio / 2 + v * (falta - freio)
        chao = V(b["x"], 0, 0.1)
        e = -1.0 if b["estoura"] is None else t - b["estoura"]
        s = -falta
        if e < 0 and dist < 24:
            perto = 0.0 if b["estoura"] is None else ease(-0.45, 0, e)
            achata = 0.15 * mola(s, 2.6, 5.5) if s >= 0 else 0.0
            balanca = 0.13 * sin(2 * pi * 1.5 * s) * exp(-3.2 * s) if s > 0 else 0.0
            r = RAIO * (1 + 0.06 * ease(-0.22, 0, e) * (b["estoura"] is not None))
            c = chao + V(-dist + 0.05 * perto * sin(47 * t), r * (0.94 - max(0, achata)) + 0.03 * perto * sin(39 * t + 1), 0)
            bola_neve(m, c, r, roll(dist / RAIO + 0.35 + balanca) @ rot(0.4), max(0, achata))
        if dist < 24 and s < 0:
            for i in range(6):
                poeira(m, chao + V(-dist - 0.6 - 0.9 * i, 0.1, 0), 0.10 + 0.12 * i, 1.2 + 0.12 * i, 26, i, 0.6)
        for i in range(9):      # neve que espirra na freada
            q = b["parou"] - 0.56 + i * 0.062
            poeira(m, chao + V(0.9, 0.15, 0.5 * (-1) ** i), t - q, 0.95 - 0.05 * i, 24, 2 * i, 0.55, vida=0.9)
        torroes(m, chao + V(1.0, 0.4, 0.3), s + 0.32, 16, 2.6, 12, 0.12)
        if e >= 0:
            restos_da_bola(m, chao, ease(0, 0.25, e))
            torroes(m, chao + V(0, 1.5, 0), e + 0.02, 44, 4.2, 21, 0.19)
            poeira(m, chao + V(-0.6, 1.2, 0.3), e, 1.9, 90, 31, 0.8, vida=0.85)
            poeira(m, chao + V(0.8, 0.3, -0.3), e, 1.6, 40, 32, 0.45, vida=1.1)
            m.uniforms["flash"] = 0.16 * exp(-12 * e)
            m.uniforms["burst"] = tuple(chao + 1.5 * up)

    def _ar(self, m, t):
        clima = self.pedido["clima"]
        if self.pedido["lugar"] == "dentro":
            return
        if clima == "neve":
            m.air.snow(m.eye, t + 40.0, count=480, span=18)
        elif clima in ("chuva", "vento"):
            chuva = clima == "chuva"
            a, b, c, d = np.random.default_rng(77).random((4, 420 if chuva else 90))
            lado = 15.0
            anda = V(-1.5, -19, 0) if chuva else V(7.5, -0.6, 0.4)
            base = np.stack((a, b, c), 1) * lado + t * anda
            if not chuva:
                base[:, 1] += 0.5 * np.sin(3 * t + 9 * d)
            for j in range(5 if chuva else 1):      # cada gota e um risco de cinco pontos
                p = base + anda * 0.0035 * j
                m.air.emit(m.eye + (p - m.eye) % lado - lado / 2, 0.011 if chuva else 0.03 + 0.03 * d, 0.42 if chuva else 0.7, 0, d)


# ---------- camera ----------
# Altura do centro da imagem e metade da altura vista, por enquadramento.
PLANOS = dict(geral=(1.65, 2.25), medio=(1.88, 1.62),perto=(2.0, 0.95), detalhe=(2.1, 0.64), de_baixo=(1.85, 1.75))


def filmar(pedido, cena, aspecto):
    """Uma tomada para cada mudanca de camera. Em tela em pe, a camera recua ate os personagens caberem."""
    n, fps = pedido["quadros"], pedido["quadrosPorSegundo"]
    tomadas = {}
    for c in sorted(pedido["camera"], key=lambda c: c["entra"]):
        tomadas[min(round(c["entra"] * fps), max(0, n - 2))] = c
    if 0 not in tomadas:
        # Mudanca que chega antes de meio segundo vale desde o comeco: um plano de poucos quadros so pisca.
        primeira = min(tomadas, default=n)
        tomadas[0] = tomadas.pop(primeira) if primeira < fps / 2 else dict(plano="geral", movimento="aproxima", alvo=None)
    inicios = sorted(tomadas)
    metade = cena.largura / 2 + 1.35
    luz = "gelo" if pedido["clima"] == "chuva" and pedido["hora"] != "noite" else LUZ[pedido["hora"]]
    planos = []
    for i, f in enumerate(inicios):
        c = tomadas[f]
        de, ate = f / fps, (inicios[i + 1] if i + 1 < len(inicios) else n) / fps
        altura, meia = PLANOS[c["plano"]]
        if pedido["lugar"] == "padaria" and c["plano"] == "geral":
            altura, meia = 2.1, 2.7      # sobe um pouco para a placa aparecer
        fechado = c["plano"] in ("perto", "detalhe")
        alvo = next((a for a in cena.atores if c["alvo"] == a.id), None)
        if alvo is None and fechado and c["alvo"] != "sino" and cena.atores:
            # Sem alvo, o plano fechado procura quem fala ou age primeiro nele.
            alvo = next((a for a in cena.atores if any(x["fim"] > de and x["inicio"] < ate for x in a.falas) or any(de <= x["de"] < ate for x in a.acoes)), cena.atores[0])
        usa_sino = cena.sino is not None and any(de - 0.5 <= x["entra"] < ate and x["nome"] in ("toca_sino", "sino_preso") for x in pedido["acoes"])
        x, largura = 0.0, metade
        if alvo and c["plano"] != "geral":
            x, largura = alvo.x, 1.0
            altura = alvo.cabeca - 0.02 if fechado else alvo.cabeca * 0.80
            meia = meia * (0.6 + 0.4 * alvo.cabeca / 2.14)
        if c["alvo"] == "sino" and cena.sino is not None:
            # De perto, cabem o sino e o rosto de quem esta embaixo dele.
            x, altura, largura, meia = cena.sino[0] - (0.55 if fechado else 0.9), 3.05 if fechado else 2.7, 1.7, max(meia, 2.05 if fechado else 3.0)
        elif cena.sino is not None and (c["plano"] == "geral" or usa_sino and not fechado):
            x, altura, largura, meia = cena.sino[0] / 2 - 0.2, 2.75, metade + 1.1, max(meia, 3.05)
        if cena.bola and c["plano"] in ("geral", "medio") and alvo is None:
            meia, largura = max(meia, 2.3), max(largura, metade + 0.7)
        fov = 38
        distancia = max(meia, largura / aspecto) / np.tan(np.deg2rad(fov / 2))
        olho_y = 0.45 if c["plano"] == "de_baixo" else altura + 0.30
        perto, longe = dict(aproxima=(1.08, 0.94), afasta=(0.94, 1.10)).get(c["movimento"], (1.0, 0.985))
        gira = dict(gira=(-0.42, 0.42), acompanha=(-0.12, 0.12)).get(c["movimento"], (-0.05, 0.03))
        chaves = []
        for t, k, a in ((de - 0.4, perto, gira[0]), (ate + 0.4, longe, gira[1])):
            d = distancia * k
            chaves.append((t, (x + d * sin(a), olho_y, d * np.cos(a)), (x, altura, 0), fov))
        planos.append(Shot(f"plano{i}", de, chaves, light=luz, shadow=((0, 0, -3), 20)))
    return planos


def montar(pedido, aspecto):
    cena = CenaPronta(pedido, aspecto)
    return Scene(
        length=pedido["quadros"] / pedido["quadrosPorSegundo"],
        shots=filmar(pedido, cena, aspecto),
        world=cena.mundo,
        animate=cena.animar,
        cast=tuple(a.visual.spec for a in cena.atores),
        signs=("", "", "PADARIA" if pedido["lugar"] == "padaria" else ""),
    )
