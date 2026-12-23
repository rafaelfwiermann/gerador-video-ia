/**
 * Diz à tela onde está cada peça da imagem, para a pessoa clicar e arrastar. A prévia roda presa, sem que a tela veja
 * dentro dela; por isso a conversa é por mensagem, e só com a página que contém a prévia.
 *
 * A tela manda { para: 'previa', pedido: 'pecas', numero }, e recebe
 *   { de: 'previa', numero, cena, pecas: [{ id, dentroDe, x, y, largura, altura, aparece, letra }] }
 * com as medidas em % da imagem.
 * { para: 'previa', pedido: 'experimentar', peca, estilo } muda a aparência só aqui, enquanto a pessoa arrasta.
 */
(() => {
  const PODE_EXPERIMENTAR = new Set(['left', 'top', 'bottom', 'width', 'max-width', 'visibility', 'object-position', '--tam', '--cor']);
  const semX = (id) => id.replace(/^x-/, '');
  const mil = (n) => Math.round(n * 1000) / 1000;

  function aparece(no, raiz) {
    for (let atual = no; atual && atual !== raiz; atual = atual.parentElement) {
      const { opacity, visibility } = getComputedStyle(atual);
      if (Number(opacity) < 0.05 || visibility === 'hidden') return false;
    }
    return true;
  }

  function medir(no, raiz, quadro) {
    // Foto e passos têm uma caixa por dentro; é ela que a pessoa vê.
    const visto = no.querySelector(':scope > .quadro') ?? no;
    const caixa = visto.getBoundingClientRect();
    const texto = no.classList.contains('texto') ? (no.querySelector('span') ?? no) : null;
    const estilo = texto && getComputedStyle(texto);
    return {
      id: semX(no.id),
      dentroDe: no.parentElement?.closest('.cena [id^="x-"]') ? semX(no.parentElement.closest('.cena [id^="x-"]').id) : null,
      x: mil(((caixa.left - quadro.left) / quadro.width) * 100),
      y: mil(((caixa.top - quadro.top) / quadro.height) * 100),
      largura: mil((caixa.width / quadro.width) * 100),
      altura: mil((caixa.height / quadro.height) * 100),
      aparece: aparece(visto.classList.contains('quadro') ? visto : (texto ?? no), raiz),
      letra: estilo && {
        tamanho: mil((parseFloat(estilo.fontSize) / raiz.offsetWidth) * 100),
        entrelinha: mil(parseFloat(estilo.lineHeight) / parseFloat(estilo.fontSize)) || 1.1,
        familia: estilo.fontFamily,
        peso: estilo.fontWeight,
        largura: estilo.fontStretch,
        cor: estilo.color,
        fundo: estilo.backgroundColor,
        caixaAlta: estilo.textTransform === 'uppercase',
      },
    };
  }

  function pecas() {
    const raiz = document.getElementById('root');
    const cena = [...document.querySelectorAll('.cena')].find((c) => getComputedStyle(c).visibility !== 'hidden');
    if (!raiz || !cena) return { cena: null, pecas: [] };
    const quadro = raiz.getBoundingClientRect();
    const soltas = [...document.querySelectorAll('video.bloco')].filter((v) => getComputedStyle(v).visibility !== 'hidden');
    return { cena: semX(cena.id), pecas: [...soltas, ...cena.querySelectorAll('[id^="x-"]')].map((no) => medir(no, raiz, quadro)) };
  }

  function experimentar(id, estilo) {
    const no = document.getElementById(`x-${id}`);
    if (!no || typeof estilo !== 'object' || estilo === null) return;
    for (const [nome, valor] of Object.entries(estilo)) {
      if (!PODE_EXPERIMENTAR.has(nome) || typeof valor !== 'string') continue;
      const alvo = nome === 'object-position' ? no.querySelector('img') : no;
      alvo?.style.setProperty(nome, valor);
    }
  }

  addEventListener('message', (e) => {
    if (e.source !== parent || e.data?.para !== 'previa') return;
    const { pedido, numero, peca, estilo } = e.data;
    if (pedido === 'experimentar') experimentar(String(peca), estilo);
    if (pedido === 'pecas') parent.postMessage({ de: 'previa', numero, ...pecas() }, '*');
  });
})();
