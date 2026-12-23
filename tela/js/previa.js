/**
 * A prévia tocando. Mantém uma pronta na frente e, quando o vídeo muda, prepara a nova atrás e troca de uma vez:
 * a imagem não pisca, o ponto do vídeo não se perde e, se estava tocando, continua.
 */
import { el } from './base.js';
import { naPrevia } from './servidor.js';

const quadro = () => new Promise((ok) => requestAnimationFrame(ok));
const ate = (alvo, evento, ms) =>
  new Promise((ok) => {
    alvo.addEventListener(evento, ok, { once: true });
    setTimeout(ok, ms);
  });

export class Previa extends EventTarget {
  #caixa;
  #frente = null;
  #video = '';
  #tempo = 0;
  #volume = 1;
  #ate = null;
  #vez = 0;
  #numero = 0;
  #esperando = new Map();
  #laco = 0;
  #antiga = null;
  #tocando = false;
  #trocando = false;
  #ouvirMensagem;

  constructor(caixa) {
    super();
    this.#caixa = caixa;
    this.#ouvirMensagem = (e) => {
      if (e.data?.de !== 'previa' || e.source !== this.#janela()) return;
      this.#esperando.get(e.data.numero)?.(e.data);
      this.#esperando.delete(e.data.numero);
    };
    addEventListener('message', this.#ouvirMensagem);
  }

  get tempo() {
    return this.tocando ? this.#frente.currentTime : this.#tempo;
  }
  get duracao() {
    return this.#frente?.duration || 0;
  }
  /** O que a pessoa pediu. O motor pode demorar um instante para começar, enquanto carrega o som. */
  get tocando() {
    return this.#tocando;
  }
  get pronta() {
    return this.#frente !== null;
  }
  get volume() {
    return this.#volume;
  }
  set volume(v) {
    this.#volume = v;
    if (this.#frente) this.#frente.volume = v;
  }

  /** Mostra o vídeo nesta versão. `guardarAntiga`: não joga fora a que sai, para "Ver como era". */
  async mostrar(video, versao, { guardarAntiga = false } = {}) {
    const vez = ++this.#vez;
    this.#trocando = true;
    if (video !== this.#video) this.#tempo = 0;
    this.#video = video;
    const nova = el('hyperframes-player', 'atras');
    nova.setAttribute('disable-click-to-play', '');
    nova.setAttribute('disable-fullscreen', '');
    // Sem isto, o motor borra a imagem e mostra a marca dele enquanto carrega um filme.
    nova.setAttribute('assets-loading-ui', 'none');
    nova.setAttribute('src', `${naPrevia(video)}?v=${versao}`);
    nova.inert = true;
    const pronta = ate(nova, 'ready', 20_000);
    this.#caixa.append(nova);
    await pronta;
    if (vez !== this.#vez) return void nova.remove();
    nova.volume = this.#volume;
    const onde = Math.min(this.tempo, Math.max(0, nova.duration - 0.04));
    nova.seek(onde);
    // Dois quadros: um para o motor acertar as peças, outro para a imagem chegar.
    await Promise.race([Promise.all([quadro(), quadro()]).then(quadro), new Promise((ok) => setTimeout(ok, 300))]);
    if (vez !== this.#vez) return void nova.remove();
    const velha = this.#frente;
    const tocava = this.#tocando;
    // A pessoa pode ter ido para outro ponto enquanto a nova se preparava: vale para onde ela foi.
    const agora = Math.min(tocava ? velha.currentTime : this.#tempo, Math.max(0, nova.duration - 0.04));
    if (agora !== onde) nova.seek(agora);
    this.#tempo = agora;
    this.#trocando = false;
    velha?.pause();
    this.#frente = nova;
    for (const fim of ['ended', 'playbackerror']) nova.addEventListener(fim, () => nova === this.#frente && this.parar());
    nova.classList.remove('atras');
    if (guardarAntiga && velha && !this.#antiga) {
      this.#antiga = velha;
      velha.classList.add('atras');
    } else velha?.remove();
    if (tocava) {
      nova.seek(this.#tempo);
      this.tocar({ ate: this.#ate });
    }
    this.dispatchEvent(new Event('trocou'));
    this.#avisar();
    // Com a máquina ocupada, o motor às vezes acaba de carregar depois do pedido e mostra outro ponto: confirma o certo.
    for (const ms of [250, 1000]) {
      setTimeout(() => {
        if (nova === this.#frente && !this.#tocando && !this.#trocando) nova.seek(Math.min(this.#tempo, Math.max(0, nova.duration - 0.04)));
      }, ms);
    }
  }

  get temAntiga() {
    return this.#antiga !== null;
  }
  /** Põe a versão antiga na frente, parada no instante dado, sem mexer no vídeo. */
  verAntiga(ver, instante = this.#tempo) {
    if (!this.#antiga) return;
    this.parar();
    if (ver) this.#antiga.seek(Math.min(instante, this.#antiga.duration - 0.04));
    this.#antiga.classList.toggle('atras', !ver);
    this.#frente.classList.toggle('atras', ver);
  }
  esquecerAntiga() {
    this.#antiga?.remove();
    this.#antiga = null;
    this.#frente?.classList.remove('atras');
  }

  tocar({ ate: fim = null } = {}) {
    if (!this.#frente) return;
    if (this.#tempo >= this.duracao - 0.05) this.ir(0);
    this.#ate = fim;
    this.#tocando = true;
    this.#frente.play();
    cancelAnimationFrame(this.#laco);
    const passo = () => {
      if (!this.#tocando) return;
      this.#tempo = this.#frente.currentTime;
      this.#avisar();
      if (this.#ate !== null && this.#tempo >= this.#ate) return void this.parar();
      this.#laco = requestAnimationFrame(passo);
    };
    this.#laco = requestAnimationFrame(passo);
    this.#avisar();
  }
  parar() {
    cancelAnimationFrame(this.#laco);
    this.#ate = null;
    if (this.#tocando) {
      this.#tocando = false;
      this.#tempo = this.#frente.currentTime;
      this.#frente.pause();
    }
    this.#avisar();
  }
  alternar() {
    if (this.tocando) this.parar();
    else this.tocar();
  }
  ir(instante) {
    const fim = Math.max(0, this.duracao - 0.04);
    // Durante a troca, o ponto pode estar além do fim da versão antiga: uma cena nova no final, por exemplo.
    this.#tempo = Math.max(0, this.#trocando ? instante : Math.min(instante, fim));
    this.#frente?.seek(Math.min(this.#tempo, fim));
    this.#avisar();
  }
  #avisar() {
    this.dispatchEvent(new CustomEvent('tempo', { detail: { tempo: this.tempo, tocando: this.tocando } }));
  }

  #janela() {
    return this.#frente?.shadowRoot?.querySelector('iframe')?.contentWindow ?? null;
  }
  /** Onde está cada peça da cena na tela, em % da imagem. */
  async pecas() {
    const janela = this.#janela();
    if (!janela) return { cena: null, pecas: [] };
    const numero = ++this.#numero;
    const resposta = new Promise((ok) => {
      this.#esperando.set(numero, ok);
      setTimeout(() => {
        this.#esperando.delete(numero);
        ok({ cena: null, pecas: [] });
      }, 1500);
    });
    janela.postMessage({ para: 'previa', pedido: 'pecas', numero }, '*');
    return resposta;
  }
  /** Muda a aparência só na imagem, enquanto a pessoa arrasta. */
  experimentar(peca, estilo) {
    this.#janela()?.postMessage({ para: 'previa', pedido: 'experimentar', peca, estilo }, '*');
  }

  fechar() {
    this.#vez++;
    this.parar();
    removeEventListener('message', this.#ouvirMensagem);
    this.#caixa.replaceChildren();
    this.#frente = null;
    this.#antiga = null;
  }
}
