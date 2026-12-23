/**
 * Deixa a prévia fluida em vídeo longo. Só na prévia; o MP4 não passa por aqui.
 * A cada quadro, o motor acerta duas vezes todas as animações do vídeo, e cada acerto obriga o navegador a recalcular
 * a página: com 60 cenas dava menos de 1 quadro por segundo. Aqui os acertos são juntados, vale o último,
 * e a animação que já está no ponto certo não é tocada.
 */
(() => {
  const dono = Animation.prototype;
  const tempo = Object.getOwnPropertyDescriptor(dono, 'currentTime');
  const { pause, play } = dono;
  const { getAnimations } = Element.prototype;
  const aplicado = new WeakMap();
  const paradas = new WeakSet();
  const fins = new WeakMap();
  let pendentes = new Map();

  /** Depois do fim da cena nada muda: qualquer instante além dele vale o mesmo. */
  function fimDaCena(animacao) {
    let fim = fins.get(animacao);
    if (fim === undefined) {
      const clipe = animacao.effect?.target?.closest?.('[data-duration]');
      fim = clipe ? Number(clipe.dataset.duration) * 1000 + 1000 : Infinity;
      fins.set(animacao, fim);
    }
    return fim;
  }

  function aplicar() {
    const agora = pendentes;
    pendentes = new Map();
    for (const [animacao, valor] of agora) {
      const novo = typeof valor === 'number' ? Math.min(valor, fimDaCena(animacao)) : valor;
      if (paradas.has(animacao) && aplicado.get(animacao) === novo) continue;
      tempo.set.call(animacao, novo);
      aplicado.set(animacao, novo);
    }
  }

  dono.pause = function pausar() {
    if (paradas.has(this)) return;
    pause.call(this);
    paradas.add(this);
  };
  dono.play = function tocar() {
    paradas.delete(this);
    aplicado.delete(this);
    play.call(this);
  };
  Object.defineProperty(dono, 'currentTime', {
    ...tempo,
    get() {
      return pendentes.has(this) ? pendentes.get(this) : tempo.get.call(this);
    },
    set(valor) {
      if (!pendentes.size) queueMicrotask(aplicar);
      pendentes.set(this, valor);
    },
  });

  // A lista de animações nasce com a página e não muda: basta refazê-la de vez em quando, e não várias vezes por quadro.
  const VALIDADE = 1000;
  const perguntar = Document.prototype.getAnimations;
  let lista = null;
  let porPeca = null;
  let vence = 0;
  function atualizar() {
    const agora = performance.now();
    if (lista && agora < vence) return;
    lista = perguntar.call(document);
    porPeca = Map.groupBy(
      lista.filter((a) => a.effect?.target && !a.effect.pseudoElement),
      (a) => a.effect.target,
    );
    vence = document.readyState === 'loading' ? 0 : agora + VALIDADE;
  }
  Document.prototype.getAnimations = function animacoesDaPagina() {
    atualizar();
    return [...lista];
  };
  Element.prototype.getAnimations = function animacoesDaPeca(opcoes) {
    if (opcoes?.subtree) return getAnimations.call(this, opcoes);
    atualizar();
    return [...(porPeca.get(this) ?? [])];
  };
})();
