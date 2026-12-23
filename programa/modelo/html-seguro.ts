/**
 * Cena em HTML escrita por IA é código. Aqui entra só desenho: HTML e CSS, sem script e sem internet.
 * É a primeira barreira; a segunda é a regra de conteúdo (CSP) da página montada, que bloqueia a rede.
 */
const ETIQUETAS = new Set(
  ('div span p h1 h2 h3 h4 b i em strong small sup sub br hr ul ol li figure figcaption section header footer img style ' +
    'table thead tbody tr th td svg g path circle ellipse rect line polyline polygon text tspan defs lineargradient ' +
    'radialgradient stop clippath mask use symbol pattern filter fegaussianblur feoffset feblend femerge femergenode ' +
    'fecolormatrix feturbulence fedisplacementmap fedropshadow feflood fecomposite').split(' '),
);

const enderecoLocal = (valor: string) => /^midia\/[A-Za-z0-9._/-]+$/.test(valor) && !valor.includes('..');

/** Arquivos de midia/ que o código usa. Vale para src e para url() do CSS. */
export const arquivosDoHtml = (codigo: string): string[] => [...new Set(codigo.match(/(?<![\w/.-])midia\/[A-Za-z0-9._/-]+/g) ?? [])];

export function problemasDoHtml(codigo: string): string[] {
  const erros = new Set<string>();
  // Sem comentários e sem barra invertida, não há como esconder um nome proibido.
  if (codigo.includes('<!')) erros.add('tire os comentários e declarações "<!"');
  if (codigo.includes('\\')) erros.add('tire a barra invertida "\\"; escreva o caractere direto');
  if (codigo.includes('/*')) erros.add('tire os comentários "/*" do CSS');

  const etiquetas = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:\s+[^<>"'=/\s]+(?:\s*=\s*(?:"[^"]*"|'[^']*'))?)*)\s*\/?>/g;
  const resto = codigo.replace(etiquetas, (_tudo, _fecha: string, nome: string, atributos: string) => {
    if (!ETIQUETAS.has(nome.toLowerCase())) erros.add(`a etiqueta <${nome}> não é permitida`);
    for (const [, chave = '', a, b] of atributos.matchAll(/([^\s=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'))?/g)) {
      const valor = (a ?? b ?? '').trim();
      const c = chave.toLowerCase();
      if (c.startsWith('on')) erros.add(`o atributo ${chave} não é permitido`);
      if (c.startsWith('data-') || c === 'srcset' || c === 'srcdoc') erros.add(`o atributo ${chave} não é permitido`);
      if (c === 'id' && !/^(?!root$|x-)[a-zA-Z][\w-]*$/.test(valor)) erros.add(`o id "${valor}" não é permitido`);
      if (c === 'src' && !enderecoLocal(valor)) erros.add('src só aceita arquivos de midia/');
      if (c.endsWith('href') && !/^#[\w-]+$/.test(valor)) erros.add('href só aceita uma referência interna como #forma');
      if (c === 'style' && /[{}]/.test(valor)) erros.add('style não pode ter chaves');
      if (c === 'style' && valor.includes('&')) erros.add('style não pode ter "&"');
    }
    return ' ';
  });
  if (/<(?=[a-zA-Z/?])/.test(resto)) erros.add('há uma etiqueta mal escrita; use aspas em todos os atributos');

  for (const [, , endereco = ''] of codigo.matchAll(/url\(\s*(["']?)([^)]*?)\1\s*\)/gi)) {
    if (!enderecoLocal(endereco) && !/^#[\w-]+$/.test(endereco)) erros.add('url() só aceita arquivos de midia/');
  }
  if (/@(import|font-face|namespace|scope|charset)/i.test(codigo)) erros.add('@import e @font-face não são permitidos');
  if (/(image-set|expression)\s*\(|javascript:/i.test(codigo)) erros.add('há um comando de CSS não permitido');
  for (const [, css = ''] of codigo.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)) {
    if (css.includes('&')) erros.add('o CSS não pode ter "&"');
    if (/(["'])[^"']*[{}][^"']*\1/.test(css)) erros.add('o CSS não pode ter chaves dentro de aspas');
    let fundo = 0;
    for (const letra of css) {
      if (letra === '{') fundo++;
      if (letra === '}' && --fundo < 0) break;
    }
    if (fundo !== 0) erros.add('as chaves { } do CSS não fecham direito');
  }
  if ((codigo.match(/<style/gi) ?? []).length !== (codigo.match(/<\/style>/gi) ?? []).length) {
    erros.add('há um <style> sem fechar');
  }
  return [...erros];
}
