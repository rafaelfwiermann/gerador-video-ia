/**
 * Vozes e desenhos prontos, guardados pelo pedido que os gerou. Pedido igual nunca é refeito:
 * ao desfazer, a versão antiga volta na mesma hora.
 */
import { join } from 'node:path';
import { Bloco, Gravacao, type Video } from '../modelo/esquema.ts';
import { gravacaoVale, impressao, pedidoDeVoz } from '../modelo/impressao.ts';
import { falas } from '../modelo/percorrer.ts';
import { blocoVale, pedidoDeAnimacao } from '../modelo/producao.ts';
import { gravarInteiro, lerJson } from './arquivos.ts';
import { caminhoSeguro } from './caminhos.ts';
import { impressaoDoArquivo } from './midias.ts';

type Grupo = 'vozes' | 'blocos';
const FORMAS = { vozes: Gravacao, blocos: Bloco };
type Pronta<G extends Grupo> = G extends 'vozes' ? Gravacao : Bloco;

const anotacao = (pasta: string, grupo: Grupo, pedido: string) => join(pasta, 'midia', grupo, `${pedido.slice(0, 32)}.json`);

export const guardarPronta = <G extends Grupo>(pasta: string, grupo: G, item: Pronta<G>): Promise<void> =>
  gravarInteiro(anotacao(pasta, grupo, item.pedido), JSON.stringify(item));

/** Só devolve se a anotação está inteira e o arquivo é o mesmo que foi gerado. */
export async function acharPronta<G extends Grupo>(pasta: string, grupo: G, pedido: string): Promise<Pronta<G> | null> {
  const lida = FORMAS[grupo].safeParse(await lerJson(anotacao(pasta, grupo, pedido)).catch(() => null));
  if (!lida.success || lida.data.pedido !== pedido) return null;
  const caminho = await caminhoSeguro(pasta, lida.data.arquivo);
  const igual = (await impressaoDoArquivo(caminho).catch(() => '')) === lida.data.sha256;
  return igual ? (lida.data as Pronta<G>) : null;
}

/** Põe no vídeo tudo que já foi feito para o conteúdo de agora. As vozes vêm antes: o desenho depende delas. */
export async function aproveitarProntas(pasta: string, video: Video): Promise<void> {
  for (const { fala } of falas(video)) {
    if (!gravacaoVale(video, fala)) fala.gravacao = (await acharPronta(pasta, 'vozes', impressao(pedidoDeVoz(video, fala)))) ?? fala.gravacao;
  }
  for (const cena of video.cenas) {
    if (cena.tipo !== 'historia_animada' || blocoVale(video, cena)) continue;
    const { animacao } = cena;
    animacao.bloco = (await acharPronta(pasta, 'blocos', impressao(pedidoDeAnimacao(video, cena)))) ?? animacao.bloco;
  }
}
