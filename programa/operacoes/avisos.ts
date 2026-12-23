/** Consertar um aviso com um clique, ou dizer que está bom assim. */
import * as z from 'zod';
import { CONSERTOS } from '../consertos.ts';
import { ErroDoPedido } from '../erros.ts';
import type { Trabalho } from '../fila.ts';
import type { Video } from '../modelo/esquema.ts';
import { impressao } from '../modelo/impressao.ts';
import { problemas, type Problema } from '../verificacao.ts';
import { ParaMudar, respostaDoVideo } from './comum.ts';
import { operacao } from './tipos.ts';
import { gerarVozes, produzirTudo } from './trabalhos.ts';

const Aviso = z.string().min(1).max(200).describe('o id que vem em verificar');

function achar(video: Video, id: string): Problema {
  const achado = problemas(video).find((p) => p.id === id);
  if (achado) return achado;
  throw new ErroDoPedido('nao_encontrado', 'Este aviso não existe mais: talvez já tenha sido resolvido.', 'Use verificar para ver os avisos de agora.');
}

export const operacoesDeAviso = [
  operacao({
    quem: 'todos',
    so_leitura: false,
    nome: 'consertar_aviso',
    titulo: 'Consertar um aviso',
    descricao:
      'Faz o conserto que o aviso oferece no campo "conserto" de verificar. Com aviso "todos", arruma de uma vez tudo que impede o MP4 e tem conserto. Mudança na hora se desfaz com desfazer; voz, foto e desenho viram um trabalho.',
    entrada: z.strictObject({ ...ParaMudar, aviso: Aviso }),
    async fazer(ctx, { video: id, versaoLida, aviso }) {
      const lido = await ctx.guarda.ler(id);
      const alvo = aviso === 'todos' ? problemas(lido).filter((p) => p.nivel === 'arrumar' && p.conserto) : [achar(lido, aviso)];
      const semConserto = alvo.find((p) => !p.conserto);
      if (semConserto) throw new ErroDoPedido('invalido', `Este aviso precisa de uma escolha: ${semConserto.texto}`, semConserto.resolver);
      const video = await ctx.guarda.alterar(id, { versaoLida, autor: ctx.autor, descricao: `Consertou: ${alvo.map((p) => p.conserto).join(', ')}`.slice(0, 300) }, (v) => {
        for (const p of alvo) CONSERTOS[p.codigo]?.mudar?.(v, p);
      });
      const gerar = new Set(alvo.map((p) => CONSERTOS[p.codigo]?.gerar));
      let trabalho: Trabalho | null = null;
      if (gerar.has('tudo')) trabalho = produzirTudo(ctx, video);
      else if (gerar.has('vozes')) ({ trabalho } = gerarVozes(ctx, video));
      return respostaDoVideo(ctx, video, { feito: alvo.map((p) => p.id), ...(trabalho ? { trabalho } : {}) });
    },
  }),
  operacao({
    quem: 'pessoa',
    so_leitura: false,
    nome: 'aceitar_aviso',
    titulo: 'Deixar um aviso como está',
    descricao: 'A pessoa viu o aviso e está bom assim. Só vale para avisos "olhar". Se o motivo do aviso mudar, ele volta. Só a tela pode pedir.',
    entrada: z.strictObject({ ...ParaMudar, aviso: Aviso, aceito: z.boolean().default(true) }),
    async fazer(ctx, { video: id, versaoLida, aviso, aceito }) {
      const video = await ctx.guarda.alterar(id, { versaoLida, autor: ctx.autor, descricao: aceito ? 'Aceitou um aviso' : 'Voltou a mostrar um aviso' }, (v) => {
        const p = achar(v, aviso);
        if (p.nivel === 'arrumar') throw new ErroDoPedido('invalido', `Este ponto impede o MP4 e precisa ser arrumado: ${p.texto}`, p.resolver);
        v.avisosAceitos = v.avisosAceitos.filter((a) => a.aviso !== aviso);
        if (aceito) v.avisosAceitos.push({ aviso, marca: impressao(p.texto) });
      });
      return respostaDoVideo(ctx, video);
    },
  }),
];
