import { CODIGO_MINUTOS, CONVITE_DIAS } from '../config/conta.ts';
import { somarDias } from '../config/datas.ts';
import { DIAS_PARA_NAO_RENOVAR } from '../config/lembretes.ts';
import type { Interesse } from '../types/consulta.types.ts';
import type { FuncaoEquipa } from '../types/conta.types.ts';
import type { Email } from '../types/email.types.ts';
import type { Frequencia, Mudanca, ValorAvisado, Viatura } from '../types/garagem.types.ts';
import type { TipoLembrete } from '../types/lembrete.types.ts';
import type { Notificacao } from '../types/notificacao.types.ts';
import type { Relatorio } from '../types/relatorio.types.ts';
import type { Comparacao, PedidoRecuperacao } from '../types/recuperacao.types.ts';
import type { Ponto } from '../types/processo.types.ts';
import type { PropostaPublica } from '../types/proposta.types.ts';
import type { CriteriosAviso } from '../types/zona.types.ts';
import { nomeNaGaragem, textoAno } from './garagem.hook.ts';
import { carroDe } from './processo.hook.ts';
import { MOTIVOS } from './recuperacao.hook.ts';

/** As cores do site (frontend/src/app/globals.css). */
const COR = { marinho: '#0f2747', azul: '#1a56c4', sol: '#ffc933', fundo: '#f4f6f9', cartao: '#ffffff', texto: '#14213a', suave: '#526077', linha: '#d9e0ea', claro: '#e8eef7', certo: '#1b7a43', errado: '#b3261e' };
const TITULO = "Archivo,'Helvetica Neue',Helvetica,Arial,sans-serif";
const LETRA = "'Source Sans 3','Segoe UI',Helvetica,Arial,sans-serif";

export const escapar = (t: string) => t.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

interface Modelo {
  assunto: string;
  /** A frase que aparece na lista de emails, a seguir ao assunto. */
  previa: string;
  titulo: string; intro: string;
  /** A cena do topo. Sem isto, é o stand. */
  topo?: 'garagem' | 'mercado';
  codigo?: string;
  /** Um carro: a marca na matrícula e os dados em linhas. */
  ficha?: { placa: string; linhas: [rotulo: string, valor: string][] };
  botao?: { texto: string; url: string };
  comparacoes?: Comparacao[];
  /** Texto escrito por uma pessoa, mostrado à parte para não se confundir com o nosso. */
  citacao?: { titulo: string; texto: string };
  notas: string[];
  /** Porque é que a pessoa recebeu isto. */
  motivo: string;
}

/** O código dentro de uma matrícula, como o logótipo. Fica seguido, sem espaços, para se copiar de uma vez. */
const matricula = (codigo: string, letra: 'codigo' | 'marca' = 'codigo') => `
<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto;border:3px solid ${COR.marinho};border-radius:12px;border-collapse:separate;overflow:hidden;background:#ffffff">
<tr>
<td width="44" align="center" valign="middle" bgcolor="${COR.azul}" style="width:44px;background:${COR.azul};border-radius:8px 0 0 8px;padding:8px 0"><img src="cid:estrelas" width="26" height="26" alt="" style="display:block;margin:0 auto 8px;border:0"><span style="font:700 18px/1 ${TITULO};color:#ffffff">P</span></td>
<td align="center" valign="middle" bgcolor="#ffffff" style="background:#ffffff;border-radius:0 8px 8px 0;${letra === 'codigo' ? `padding:14px 14px 14px 20px;font:700 40px/1.1 ${TITULO};letter-spacing:6px` : `padding:10px 20px;font:700 28px/1.2 ${TITULO}`};color:${COR.marinho};white-space:nowrap">${escapar(codigo)}</td>
</tr>
</table>`;

const mostrarFicha = ({ placa, linhas }: NonNullable<Modelo['ficha']>) => `<div style="padding:24px 0 20px">${matricula(placa, 'marca')}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px">${linhas.map(([rotulo, valor]) => `
<tr><td valign="top" style="border-top:1px solid ${COR.linha};padding:10px 12px 10px 0;font:400 16px/1.4 ${LETRA};color:${COR.suave}">${escapar(rotulo)}</td><td valign="top" align="right" style="border-top:1px solid ${COR.linha};padding:10px 0;font:700 16px/1.4 ${LETRA};color:${COR.texto};word-break:break-word">${escapar(valor)}</td></tr>`).join('')}
</table>`;

const ESTADO = { sim: { texto: 'Coincide', cor: COR.certo }, nao: { texto: 'Diferente', cor: COR.errado }, nada: { texto: 'Sem comparação', cor: COR.suave } };
const estado = (c: Comparacao) => ESTADO[c.certo === null ? 'nada' : c.certo ? 'sim' : 'nao'];

const quadro = (linhas: Comparacao[]) => {
  const valor = (rotulo: string, t: string) => `<td width="50%" valign="top" style="width:50%;padding:4px 8px 0 0;font:400 16px/1.4 ${LETRA};color:${COR.texto};word-break:break-word"><span style="font-size:13px;color:${COR.suave}">${rotulo}</span><br>${escapar(t)}</td>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="table-layout:fixed;margin:0 0 20px">${linhas.map(l => `
<tr><td style="border-top:1px solid ${COR.linha};padding:12px 0 0;font:700 16px/1.4 ${LETRA};color:${COR.marinho}">${escapar(l.campo)}</td><td align="right" style="border-top:1px solid ${COR.linha};padding:12px 0 0;font:700 14px/1.4 ${LETRA};color:${estado(l).cor}">${estado(l).texto}</td></tr>
<tr>${valor('Respondeu', l.resposta)}${valor('Na conta', l.conta)}</tr>
<tr><td colspan="2" height="12" style="height:12px;font-size:0;line-height:0">&nbsp;</td></tr>`).join('')}
</table>`;
};

const citar = (c: { titulo: string; texto: string }) => `<p style="margin:0 0 6px;font:700 16px/1.4 ${LETRA};color:${COR.marinho}">${escapar(c.titulo)}</p>
<div style="margin:0 0 20px;border-left:4px solid ${COR.sol};padding:2px 0 2px 14px;font:400 16px/1.5 ${LETRA};color:${COR.texto};word-break:break-word">${escapar(c.texto).replace(/\r?\n/g, '<br>')}</div>`;

const botao = ({ texto, url }: { texto: string; url: string }) => `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto 24px"><tr><td align="center" bgcolor="${COR.azul}" style="background:${COR.azul};border-radius:10px"><a href="${escapar(url)}" style="display:inline-block;padding:14px 28px;font:700 18px/1.2 ${LETRA};color:#ffffff;text-decoration:none">${escapar(texto)}</a></td></tr></table>`;

/** O modelo de todos os emails do site. Só tabelas e estilos na própria linha: é o que o Gmail e o Outlook entendem. */
export function montarEmail(m: Modelo): Email {
  const p = (t: string, estilo: string) => `<p style="margin:0;font-family:${LETRA};${estilo}">${escapar(t)}</p>`;
  const html = `<!doctype html>
<html lang="pt-PT">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapar(m.assunto)}</title>
</head>
<body style="margin:0;padding:0;background:${COR.fundo};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${escapar(m.previa)}${'&#847;&zwnj;&nbsp;'.repeat(40)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${COR.fundo}" style="background:${COR.fundo}">
<tr><td align="center" style="padding:24px 12px">
<!--[if mso]><table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;margin:0 auto">
<tr><td bgcolor="${COR.marinho}" style="background:${COR.marinho};border-radius:16px 16px 0 0;overflow:hidden;font:700 26px/1.4 ${TITULO};color:${COR.sol};text-align:center"><img src="cid:${m.topo ?? 'stand'}" width="560" alt="TabelAuto" style="display:block;width:100%;height:auto;border:0;border-radius:16px 16px 0 0"></td></tr>
<tr><td bgcolor="${COR.cartao}" style="background:${COR.cartao};border:1px solid ${COR.linha};border-top:0;border-radius:0 0 16px 16px;padding:32px 24px 28px">
<h1 style="margin:0 0 10px;font:700 28px/1.2 ${TITULO};letter-spacing:-0.5px;color:${COR.texto};text-align:center">${escapar(m.titulo)}</h1>
${p(m.intro, `font-size:18px;line-height:1.5;color:${COR.suave};text-align:center`)}
${m.codigo ? `<div style="padding:26px 0 24px">${matricula(m.codigo)}</div>` : m.ficha ? mostrarFicha(m.ficha) : '<div style="height:20px"></div>'}
${m.botao ? botao(m.botao) : ''}${m.comparacoes ? quadro(m.comparacoes) : ''}${m.citacao ? citar(m.citacao) : ''}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${COR.claro}" style="background:${COR.claro};border-radius:10px;padding:14px 18px">
${m.notas.map((n, i) => p(n, `${i ? 'padding-top:6px;' : ''}font-size:16px;line-height:1.5;color:${COR.texto}`)).join('\n')}
</td></tr></table>
</td></tr>
<tr><td align="center" style="padding:20px 24px 4px">
${p(m.motivo, `font-size:14px;line-height:1.5;color:${COR.suave};text-align:center`)}
${p('TabelAuto: quanto custa um veículo usado em Portugal.', `padding-top:8px;font-size:14px;line-height:1.5;font-weight:700;color:${COR.marinho};text-align:center`)}
</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr>
</table>
</body>
</html>`;
  const comparacoes = m.comparacoes?.map(l => `${l.campo}: ${estado(l).texto}\n  Respondeu: ${l.resposta}\n  Na conta: ${l.conta}`).join('\n');
  const citacao = m.citacao && `${m.citacao.titulo}\n${m.citacao.texto.replace(/^/gm, '> ')}`;
  const ficha = m.ficha?.linhas.map(([rotulo, valor]) => `${rotulo}: ${valor}`).join('\n');
  const texto = [m.titulo, m.intro, m.codigo, ficha, m.botao && `${m.botao.texto}: ${m.botao.url}`, comparacoes, citacao, m.notas.join('\n'), m.motivo, 'TabelAuto'].filter(Boolean).join('\n\n') + '\n';
  return { assunto: m.assunto, texto, html };
}

/** Sem nada escrito por quem pediu: o email pode ser de outra pessoa. */
export const emailCodigo = (codigo: string, registo: boolean): Email => montarEmail({
  assunto: `${codigo} é o seu código de confirmação do TabelAuto`,
  previa: `Introduza-o no site para ${registo ? 'criar a conta' : 'iniciar sessão'}. É válido durante ${CODIGO_MINUTOS} minutos.`,
  titulo: registo ? 'Falta só o código' : 'O seu código de confirmação',
  intro: registo ? 'Introduza este código no site para criar a sua conta.' : 'Introduza este código no site para iniciar sessão.',
  codigo,
  notas: [`É válido durante ${CODIGO_MINUTOS} minutos e só pode ser usado uma vez.`, 'Não o partilhe com ninguém. Nunca lho pediremos por telefone ou por mensagem.'],
  motivo: 'Recebeu este email porque alguém pediu um código com este endereço. Se não fez este pedido, ignore este email.',
});

/** Para quem trata dos pedidos. Traz dados da conta: não pode seguir na resposta. */
export function emailRecuperacao(p: PedidoRecuperacao, comparacoes: Comparacao[], { existe, novoTemConta }: { existe: boolean; novoTemConta: boolean }): Email {
  const certas = comparacoes.filter(c => c.certo).length, comparadas = comparacoes.filter(c => c.certo !== null).length;
  return montarEmail({
    assunto: `Recuperar conta: ${p.emailConta}`,
    previa: existe ? `${certas} de ${comparadas} respostas coincidem.` : 'Não existe conta com este email.',
    titulo: 'Pedido para recuperar uma conta',
    intro: existe ? `${certas} de ${comparadas} respostas coincidem com a conta ${p.emailConta}.` : `Não existe nenhuma conta com o email ${p.emailConta}.`,
    comparacoes,
    citacao: { titulo: `Motivo: ${MOTIVOS[p.motivo]}`, texto: p.mensagem },
    notas: [
      ...(novoTemConta ? [`Atenção: o email novo, ${p.emailNovo}, já tem outra conta. Cada email só pode ter uma.`] : []),
      `Ao responder, a mensagem vai para ${p.emailNovo}. Elimine o texto citado: traz dados da conta, e quem pediu pode não ser o dono.`,
      'As respostas ajudam, mas não provam quem é a pessoa. Nada foi mudado na conta.',
    ],
    motivo: 'Recebeu este email porque trata dos pedidos de recuperação do TabelAuto.',
  });
}

/** Para o email da conta. Não diz quem pediu nem o que escreveu. */
export const emailAvisoRecuperacao = (): Email => montarEmail({
  assunto: 'Pediram para recuperar a sua conta do TabelAuto',
  previa: 'Nada mudou na sua conta.',
  titulo: 'Pedido de recuperação da sua conta',
  intro: 'Recebemos um pedido para passar a sua conta do TabelAuto para outro email.',
  notas: ['Nada mudou na sua conta. O pedido será analisado por uma pessoa antes de qualquer decisão.', 'Se fez este pedido, não precisa de fazer nada. A resposta vai para o email novo que indicou.', 'Nunca partilhe os códigos que recebe neste email.'],
  motivo: 'Recebeu este email porque este endereço tem uma conta no TabelAuto.',
});

/** Segue com o PDF da consulta em anexo. Os valores ficam só no PDF. */
export const emailRelatorio = ({ titulo, carro, numero }: Pick<Relatorio, 'titulo' | 'carro'> & { numero: string }): Email => montarEmail({
  assunto: `${titulo}: ${carro}`,
  previa: 'O resultado da sua consulta segue em PDF.',
  titulo: 'O resultado da sua consulta',
  intro: `${titulo}: ${carro}. Consulta n.º ${numero}. Segue em anexo, em PDF.`,
  notas: ['Os preços são os do momento da consulta. É uma comparação com veículos à venda, não uma recomendação.', 'A consulta também fica guardada no painel da sua conta.'],
  motivo: 'Recebeu este email porque fez uma consulta com a sua conta do TabelAuto.',
});

/** O nome da loja e o de quem convida são escritos por pessoas: ficam à vista como tal. Diz logo o que a loja vai poder ver. */
export const emailConvite = ({ loja, quem, funcao, url }: { loja: string; quem: string; funcao: FuncaoEquipa; url: string }): Email => montarEmail({
  assunto: `Convite para a loja ${loja} no TabelAuto`,
  previa: `Enviado por ${quem}. É válido durante ${CONVITE_DIAS} dias.`,
  titulo: 'Convite para uma loja',
  intro: `${quem} enviou-lhe um convite para ${funcao === 'gerente' ? 'ser gerente da' : 'vender na'} loja ${loja}. Abra o convite e configure a sua conta: só precisa do nome e da morada.`,
  botao: { texto: 'Aceitar convite', url },
  notas: [`O convite é válido durante ${CONVITE_DIAS} dias e só pode ser usado uma vez. Não reencaminhe este email: quem abrir o link acede em seu nome.`, 'As consultas que fizer com esta conta ficam visíveis para o responsável e os gerentes da loja. As suas conversas privadas no chat não ficam visíveis.'],
  motivo: 'Recebeu este email porque alguém desta loja escreveu este endereço. Se não conhece a loja, ignore este email: só é criada uma conta se aceitar o convite.',
});

/** Para o cliente de uma loja. O preço só está na proposta. */
export const emailProposta = (p: PropostaPublica, url: string): Email => {
  const carro = carroDe({ entrada: p.carro }), ate = p.validaAte.split('-').reverse().join('/');
  return montarEmail({
    assunto: `Proposta da loja ${p.loja}: ${carro}`,
    previa: `Enviada por ${p.vendedor}. É válida até ${ate}.`,
    titulo: `Proposta para ${p.operacao === 'comprar' ? 'comprar o seu veículo' : 'a compra de um veículo'}`,
    intro: `Olá, ${p.cliente}. ${p.vendedor}, da loja ${p.loja}, enviou-lhe uma proposta: ${carro}.`,
    botao: { texto: 'Ver a proposta', url },
    ...(p.mensagem && { citacao: { titulo: `Mensagem de ${p.vendedor}`, texto: p.mensagem } }),
    notas: [`A proposta é válida até ${ate} e também segue em anexo, em PDF.`, `Para responder à loja, responda a este email: a mensagem vai para ${p.contacto}.`],
    motivo: 'Recebeu este email porque uma loja que usa o TabelAuto indicou este endereço. Se não conhece a loja, ignore este email.',
  });
};

const DECISOES = {
  aprovada: { titulo: 'Consulta aprovada', fez: 'aprovou' }, alteracoes: { titulo: 'Alterações pedidas', fez: 'pediu alterações a' }, recusada: { titulo: 'Consulta recusada', fez: 'recusou' },
};
const PONTOS: Record<Ponto, string> = { preco: 'preço a apresentar', lucro: 'lucro pretendido', reparacao: 'reparações e despesas', iva: 'IVA sobre a margem', carro: 'dados do veículo', outro: 'outro assunto' };
/** Os valores ficam só no site: o email pode ser reencaminhado. */
function emailAvaliacao(n: Extract<Notificacao, { tipo: 'avaliacao-pedida' | 'avaliacao-decidida' }>, siteUrl: string): Email {
  const { carro, numero, caminho, mensagem } = n.dados, pontos = n.tipo === 'avaliacao-decidida' ? n.dados.pontos ?? [] : [], quem = n.pessoa ?? 'Uma pessoa da loja', pedida = n.tipo === 'avaliacao-pedida', titulo = pedida ? 'Avaliação pedida' : DECISOES[n.dados.decisao].titulo;
  return montarEmail({
    assunto: `${titulo}: ${carro}`,
    previa: `Consulta n.º ${numero}, na loja ${n.loja}.`,
    titulo,
    intro: pedida ? `${quem} pediu a sua avaliação da consulta ${numero}: ${carro}.` : `${quem} ${DECISOES[n.dados.decisao].fez} a consulta ${numero}: ${carro}.`,
    botao: { texto: 'Abrir a consulta', url: new URL(caminho, siteUrl).href },
    ...(mensagem && { citacao: { titulo: 'Mensagem', texto: mensagem } }),
    notas: [...(pontos.length ? [`O que há para alterar: ${pontos.map(p => PONTOS[p]).join(', ')}.`] : []), 'Os valores e o histórico estão na consulta e no quadro da loja.'],
    motivo: 'Recebeu este email porque faz parte desta loja no TabelAuto.',
  });
}

/** Para a equipa do TabelAuto, com o ficheiro em anexo. */
export const emailStock = (e: { id: string; loja: string; pessoa: string; email: string; ficheiro: string }): Email => montarEmail({
  assunto: `Stock da loja ${e.loja}: ${e.ficheiro}`,
  previa: `Enviado por ${e.pessoa}.`,
  titulo: 'Ficheiro de stock',
  intro: `${e.pessoa}, da loja ${e.loja}, enviou o ficheiro ${e.ficheiro}. Segue em anexo.`,
  notas: ['O ficheiro não passou por um antivírus e não ficou guardado no servidor. Abra-o com cuidado.', `Para o tratar: npm run stock -- tratar ${e.id}`, `Ao responder, a mensagem vai para ${e.email}.`],
  motivo: 'Recebeu este email porque trata dos ficheiros de stock do TabelAuto.',
});

const euros = (v: number) => `${String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, '.')} €`, plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const quanto = (c: ValorAvisado) => (c.mercado === null ? 'sem veículos suficientes para dar um preço' : `${euros(c.mercado)}${c.antes === null || c.antes === c.mercado ? '' : `, ${c.mercado > c.antes ? 'mais' : 'menos'} ${euros(Math.abs(c.mercado - c.antes))} do que no aviso anterior`}`);
const MAIS = (total: number, carros: unknown[]) => (total > carros.length ? [`E mais ${plural(total - carros.length, 'veículo', 'veículos')}, na garagem.`] : []);
function emailGaragem(n: Extract<Notificacao, { tipo: 'garagem-valor' | 'garagem-parado' }>, siteUrl: string): Email {
  const { total } = n.dados, valor = n.tipo === 'garagem-valor', titulo = valor ? 'O valor da sua garagem' : 'Veículos parados na loja', carros = plural(total, 'veículo', 'veículos');
  return montarEmail({
    assunto: valor ? `O valor de hoje: ${carros}` : `${carros} há 30 dias ou mais no stand`,
    previa: n.dados.carros[0]!.carro, titulo,
    intro: valor ? `O preço de mercado de ${total === 1 ? 'um veículo' : carros} da garagem${n.loja ? ` da loja ${n.loja}` : ''}, hoje.` : `${total === 1 ? 'Um veículo da garagem chegou' : `${total} veículos da garagem chegaram`} aos 30, 60 ou 90 dias na loja ${n.loja ?? ''}.`,
    botao: { texto: 'Abrir a garagem', url: new URL(total === 1 ? `/painel/garagem?carro=${n.dados.carros[0]!.id}` : '/painel/garagem', siteUrl).href },
    notas: [
      ...(n.tipo === 'garagem-valor' ? n.dados.carros.map(c => `${c.carro}: ${quanto(c)}.`) : n.dados.carros.map(c => `${c.carro}, há ${c.dias} dias. Preço de mercado hoje: ${c.mercado === null ? 'sem veículos suficientes' : euros(c.mercado)}.${c.precoComLucro === null ? '' : ` Para manter o lucro pretendido, o preço a anunciar é ${euros(c.precoComLucro)}.`}`)),
      ...MAIS(total, n.dados.carros), 'São preços pedidos em anúncios de veículos semelhantes, e não uma avaliação nem uma recomendação.',
    ],
    motivo: valor ? 'Recebeu este email porque pediu um aviso para este veículo. Pode mudá-lo ou desligá-lo na garagem.' : 'Recebeu este email porque gere a garagem desta loja no TabelAuto.',
  });
}
/** "subiu 6%, de 7.000 € para 7.420 €". */
const oQueMudou = ({ antes, agora }: Mudanca, escrever: (n: number) => string) => `${agora > antes ? 'subiu' : 'desceu'} ${Math.round(Math.abs(agora - antes) * 100 / antes)}%, de ${escrever(antes)} para ${escrever(agora)}`;
/** Só diz os números. Nunca diz se é boa altura para comprar ou vender. */
function emailTendencia({ dados: { total, carros } }: Extract<Notificacao, { tipo: 'garagem-tendencia' }>, siteUrl: string): Email {
  const um = total === 1 ? carros[0]! : null, quais = um ? um.carro : `${total} veículos da sua garagem`;
  return montarEmail({
    topo: 'garagem', assunto: `O mercado mudou: ${quais}`, previa: 'O que mudou no preço de mercado e nos anúncios, em 30 dias ou menos.', titulo: 'O mercado mudou',
    intro: `O preço de mercado ou o número de anúncios mudou nos últimos 30 dias: ${quais}.`,
    botao: { texto: um ? 'Abrir o veículo' : 'Abrir a garagem', url: new URL(um ? `/painel/garagem?carro=${um.id}` : '/painel/garagem', siteUrl).href },
    notas: [
      ...carros.map(c => `${c.carro}: ${[c.mercado && `o preço de mercado ${oQueMudou(c.mercado, euros)}`, c.anuncios && `o número de anúncios do mesmo modelo e ano ${oQueMudou(c.anuncios, String)}`].filter(Boolean).join('; ')}.`),
      ...MAIS(total, carros), 'São preços pedidos em anúncios. É uma comparação, não uma avaliação nem uma recomendação.',
    ],
    motivo: 'Recebeu este email porque ligou “Avisar de subidas e descidas” neste veículo. Pode desligar o aviso na garagem.',
  });
}
const porExtenso = (dia: string) => dia.split('-').reverse().join('/');
/** Só diz o que a regra diz. As fontes estão em config/lembretes.ts. */
const PRAZOS_CARRO: Record<TipoLembrete, { curto: string; texto: (dia: string) => string }> = {
  iuc: { curto: 'IUC', texto: d => `prestação do IUC até ${porExtenso(d)}. Se já pagou o ano todo, ou se não tem prestação neste mês, não precisa de fazer nada` },
  inspecao: { curto: 'inspeção', texto: d => `inspeção até ${porExtenso(d)}. Pode ser feita nos três meses anteriores` },
  seguro: { curto: 'seguro', texto: d => `o seguro renova em ${porExtenso(d)}. Para não o renovar, a lei pede um aviso por escrito à seguradora pelo menos ${DIAS_PARA_NAO_RENOVAR} dias antes, até ${porExtenso(somarDias(d, -DIAS_PARA_NAO_RENOVAR))}` },
};
function emailLembrete({ loja, dados: { total, carros } }: Extract<Notificacao, { tipo: 'garagem-lembrete' }>, siteUrl: string): Email {
  const um = total === 1 ? carros[0]! : null, quais = um ? `${PRAZOS_CARRO[um.tipo].curto}, ${um.carro}` : `${total} prazos dos seus veículos`;
  return montarEmail({
    topo: 'garagem', assunto: `Lembrete: ${quais}`, previa: 'Os prazos que estão perto.', titulo: um ? 'Um prazo está perto' : 'Há prazos perto',
    intro: `Pediu para lhe lembrarmos os prazos ${loja ? `da garagem da loja ${loja}` : 'da sua garagem'}.`,
    botao: { texto: um ? 'Abrir o veículo' : 'Abrir a garagem', url: new URL(um ? `/painel/garagem?carro=${um.id}` : '/painel/garagem', siteUrl).href },
    notas: [
      ...carros.map(c => `${c.carro}: ${PRAZOS_CARRO[c.tipo].texto(c.dia)}.`), ...(total > carros.length ? [`E mais ${plural(total - carros.length, 'prazo', 'prazos')}, na garagem.`] : []),
      'As datas são calculadas com o que indicou. As que contam são as do Portal das Finanças, da ficha de inspeção e da apólice.',
    ],
    motivo: loja ? 'Recebeu este email porque gere a garagem desta loja no TabelAuto.' : 'Recebeu este email porque ligou lembretes neste veículo. Pode desligá-los na garagem.',
  });
}
const emailEstadoStock = (n: Extract<Notificacao, { tipo: 'stock-estado' }>, siteUrl: string): Email => montarEmail({
  assunto: `Stock tratado: ${n.dados.ficheiro}`, previa: 'Os veículos já estão na garagem da loja.', titulo: 'Ficheiro tratado',
  intro: `Acabámos de tratar o ficheiro ${n.dados.ficheiro}. Os veículos estão na garagem da loja ${n.loja ?? ''}.`,
  botao: { texto: 'Abrir a garagem', url: new URL('/painel/garagem', siteUrl).href }, notas: ['Confirme os dados de cada veículo. Se algo não estiver certo, pode corrigi-lo na garagem.'],
  motivo: 'Recebeu este email porque gere a garagem desta loja no TabelAuto.',
});

const QUANDO: Record<NonNullable<Interesse['prazo']>, string> = { imediato: 'De imediato', '1-mes': 'Até 1 mês', '3-meses': 'Até 3 meses', 'sem-data': 'Sem data' };
const quemPede = (d: { nome?: string; concelho: string }) => `${d.nome ?? 'Um particular'}, de ${d.concelho}`;
/** Para quem trata dos pedidos na loja. Só diz o primeiro nome: o contacto só aparece no site, depois de aceitar. */
const emailSolicitacao = ({ dados: d, loja }: Extract<Notificacao, { tipo: 'solicitacao-nova' }>, siteUrl: string): Email => montarEmail({
  topo: 'mercado', assunto: `Pedido de cliente: ${d.operacao} ${d.carro}`, previa: `${quemPede(d)}, quer receber propostas.`, titulo: 'Nova solicitação na sua zona',
  intro: `${quemPede(d)}, iniciou uma solicitação de ${d.operacao === 'comprar' ? 'compra' : 'venda'} na zona da loja ${loja ?? ''}: ${d.carro}.`,
  ficha: { placa: d.marca, linhas: linhasDe([['Veículo', d.carro], ['O particular quer', maiuscula(d.operacao)], ['Concelho', d.concelho], ['Quando', d.prazo && QUANDO[d.prazo]]]) },
  botao: { texto: 'Ver o pedido', url: new URL(`/painel/mercado?ver=solicitacoes&pedido=${d.solicitacao}`, siteUrl).href },
  notas: ['O nome completo e o contacto da pessoa só são mostrados a quem aceitar o pedido, no site.', 'Para deixar de receber estes emails, desligue-os em Editar conta, nas Preferências. Os pedidos continuam a aparecer no site.'],
  motivo: `Recebeu este email porque trata dos pedidos de clientes da loja ${loja ?? ''} no TabelAuto.`,
});
const contrario = (o: 'comprar' | 'vender') => (o === 'comprar' ? 'vender' : 'comprar');
/** Para quem ficou com o pedido. O contacto do cliente só está no site: o email pode ser reencaminhado. */
const emailAtribuido = ({ dados: d, loja, pessoa }: Extract<Notificacao, { tipo: 'pedido-atribuido' }>, siteUrl: string): Email => montarEmail({
  topo: 'mercado', assunto: `Pedido de cliente para tratar: ${d.carro}`, previa: `Um particular de ${d.concelho} espera uma proposta da loja ${loja ?? ''}.`, titulo: 'Tem um pedido para tratar',
  intro: `${pessoa ?? 'Quem gere a loja'} deu-lhe um pedido de cliente: ${d.operacao} ${d.carro}.`,
  ficha: { placa: d.marca, linhas: linhasDe([['Veículo', d.carro], ['O particular quer', maiuscula(d.operacao)], ['A loja vai', maiuscula(contrario(d.operacao))], ['Concelho', d.concelho], ['Quando', d.prazo && QUANDO[d.prazo]]]) },
  botao: { texto: 'Abrir o pedido', url: new URL(`/painel/quadro?pedido=${d.solicitacao}`, siteUrl).href },
  notas: ['O nome e o email do cliente estão no pedido, no site.', 'O cliente é avisado quando a proposta seguir.'],
  motivo: `Recebeu este email porque trabalha na loja ${loja ?? ''} no TabelAuto.`,
});
/** Para o particular. Só nas fases em que há algo de novo para ele: o stand aceitou, ou enviou uma proposta. O preço só está na proposta. */
const emailFase = ({ dados: d, loja }: Extract<Notificacao, { tipo: 'solicitacao-fase' }>, siteUrl: string): Email => {
  const proposta = d.fase === 'proposta', stand = /^stand\b/i.test(loja ?? '') ? loja! : `stand ${loja ?? ''}`.trim(); // Muitos já têm "Stand" no nome.
  return montarEmail({
    topo: 'mercado', assunto: proposta ? `Proposta do ${stand}: ${d.carro}` : `O ${stand} recebeu o seu pedido`, previa: `${maiuscula(d.operacao)} ${d.carro}.`, titulo: proposta ? 'Tem uma proposta' : 'Pedido recebido',
    intro: proposta ? `O ${stand} enviou-lhe uma proposta: ${d.operacao} ${d.carro}.` : `O ${stand} recebeu a sua solicitação e vai tratar dela: ${d.operacao} ${d.carro}.`,
    botao: proposta && d.codigo ? { texto: 'Ver a proposta', url: new URL(`/proposta/${d.codigo}`, siteUrl).href } : { texto: 'Abrir os meus pedidos', url: new URL(`/painel/consultas?aba=pedidos&pedido=${d.solicitacao}`, siteUrl).href },
    notas: proposta ? ['Ver a proposta não o obriga a nada. Para responder ao stand, abra “Consultas” e “Os meus pedidos”, no site.', 'O TabelAuto não participa no negócio e não recomenda nenhum stand.'] : ['Este stand passou a ver o seu nome e o seu email, como autorizou ao enviar o pedido.', 'Pode acompanhar cada stand em “Os meus pedidos”.'],
    motivo: 'Recebeu este email porque pediu propostas a stands com a sua conta do TabelAuto.',
  });
};
/** Para quem trata do pedido na loja. O nome do cliente só está no site. */
const emailResposta = ({ dados: d, loja }: Extract<Notificacao, { tipo: 'pedido-resposta' }>, siteUrl: string): Email => montarEmail({
  topo: 'mercado', assunto: `O cliente quer falar consigo: ${d.carro}`, previa: 'Já pode responder-lhe no chat.', titulo: 'O cliente quer falar consigo',
  intro: `O cliente a quem enviou uma proposta quer falar com a loja ${loja ?? ''}: ${d.operacao} ${d.carro}.`,
  botao: { texto: 'Abrir a conversa', url: new URL(`/painel/chat?conversa=${d.conversa}`, siteUrl).href },
  notas: ['Querer falar não é aceitar o preço da proposta.', 'O cliente vê o nome de quem está na conversa. Nunca vê as contas da loja.'],
  motivo: `Recebeu este email porque trata dos pedidos de clientes da loja ${loja ?? ''} no TabelAuto.`,
});
const emailPergunta = ({ dados: d }: Extract<Notificacao, { tipo: 'solicitacao-pergunta' }>, siteUrl: string): Email => montarEmail({
  topo: 'mercado', assunto: `Ainda quer ${d.operacao}? ${d.carro}`, previa: 'A sua solicitação aos stands continua ativa.', titulo: 'Ainda tem interesse?',
  intro: `Há ${d.dias} dias que a sua solicitação está ativa: ${d.operacao} ${d.carro}.`,
  botao: { texto: 'Abrir a solicitação', url: new URL(`/painel/mercado?ver=solicitacoes&pedido=${d.solicitacao}`, siteUrl).href },
  notas: ['Se ainda tem interesse, não precisa de fazer nada: a solicitação continua ativa. Também pode pausá-la ou encerrá-la.', 'Nunca encerramos uma solicitação por si.'],
  motivo: 'Recebeu este email porque pediu propostas a stands com a sua conta do TabelAuto.',
});

const parteDoResumo = (titulo: string, total: number, linhas: string[]) => (total ? [`${titulo}: ${linhas.join('; ')}${total > linhas.length ? `; e mais ${total - linhas.length}` : ''}.`] : []);
const emailResumo = ({ dados: d, loja }: Extract<Notificacao, { tipo: 'resumo-semanal' }>, siteUrl: string): Email => montarEmail({
  assunto: `Resumo da semana: ${loja ?? 'a sua loja'}`, previa: 'A garagem da loja e o mercado da sua zona.', titulo: 'Resumo da semana',
  intro: `A garagem da loja ${loja ?? ''} e o mercado da sua zona (${d.zona}).`,
  botao: { texto: 'Abrir o Mercado', url: new URL('/painel/mercado', siteUrl).href },
  notas: [
    ...parteDoResumo('Há 30 dias ou mais no stand', d.parados.total, d.parados.carros.map(c => `${c.carro}, ${c.dias} dias`)),
    ...parteDoResumo('Anunciados acima do preço de mercado', d.acima.total, d.acima.carros.map(c => `${c.carro}, a ${euros(c.anunciado)} (mercado: ${euros(c.mercado)})`)),
    ...parteDoResumo('Saem do mercado mais depressa na zona', d.depressa.length, d.depressa.map(c => `${c.carro}, ${plural(c.dias, 'dia', 'dias')}`)),
    'São contas feitas com anúncios. Sair do mercado não quer dizer que o veículo foi vendido.',
  ],
  motivo: 'Recebeu este email porque gere esta loja no TabelAuto. Pode desligá-lo em “Editar conta”, nas preferências.',
});

const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const NOMES: Record<string, string> = { hibrido: 'Híbrido', eletrico: 'Elétrico', gpl: 'GPL', automatica: 'Automática' }, nomeDe = (t: string) => NOMES[t] ?? maiuscula(t);
const quilometros = (n: number) => `${String(n).replace(/\B(?=(\d{3})+$)/g, '.')} km`;
/** As linhas sem valor não aparecem. */
const linhasDe = (l: [string, string | false | null | undefined][]) => l.filter((x): x is [string, string] => !!x[1]);

/** Confirma um aviso do mercado acabado de criar, com o que a pessoa escolheu. */
export function emailAvisoCriado(a: CriteriosAviso, siteUrl: string): Email {
  const carro = carroDe({ entrada: { marca: a.marca, modelo: a.modelo, ano: null } });
  return montarEmail({
    topo: 'mercado', assunto: `Aviso criado: ${carro}`, previa: `Procuramos anúncios novos em ${a.zona}, todos os dias.`, titulo: 'Aviso criado',
    intro: `Todos os dias procuramos anúncios novos deste veículo: ${carro}.`,
    ficha: { placa: a.marca, linhas: linhasDe([['Veículo', a.modelo ? carro : `${carro}, todos os modelos`], ['Zona', a.zona], ['Ano', maiuscula(textoAno({ ano: null, anoMin: a.anoMin ?? undefined, anoMax: a.anoMax ?? undefined }))], ['Quilómetros', a.kmMax !== null && `Até ${quilometros(a.kmMax)}`], ['Preço', a.precoMax !== null && `Até ${euros(a.precoMax)}`], ['Combustível', a.combustivel && nomeDe(a.combustivel)], ['Caixa', a.caixa && nomeDe(a.caixa)]]) },
    botao: { texto: 'Ver os seus avisos', url: new URL('/painel/mercado', siteUrl).href },
    notas: ['Quando aparecerem anúncios novos, recebe uma notificação no site, no máximo uma por dia. Os anúncios que já existiam não contam.', 'Para deixar de os receber, elimine o aviso em “Os seus avisos”, no Mercado.'],
    motivo: 'Recebeu este email porque criou um aviso com a sua conta do TabelAuto.',
  });
}

const CADA: Record<Frequencia, string> = { semanal: 'todas as semanas', mensal: 'todos os meses', trimestral: 'de três em três meses' };
/** Confirma um carro acabado de pôr na garagem. O que o stand pagou e quer ganhar fica só no site: o email pode ser reencaminhado. */
export function emailNaGaragem(v: Pick<Viatura, 'id' | 'nome' | 'marca' | 'modelo' | 'ano' | 'anoMin' | 'anoMax' | 'km' | 'combustivel' | 'caixa' | 'aviso' | 'loja' | 'atual'>, loja: string | null, siteUrl: string): Email {
  const carro = nomeNaGaragem(v), nome = v.nome ?? carro;
  return montarEmail({
    topo: 'garagem', assunto: `Na garagem: ${nome}`, previa: v.atual ? `Preço de mercado hoje: ${euros(v.atual.mercado)}.` : 'O veículo ficou guardado.', titulo: 'O veículo está na garagem',
    intro: `${nome} já está ${loja ? `na garagem da loja ${loja}` : 'na sua garagem'}.`,
    ficha: { placa: v.marca, linhas: linhasDe([['Veículo', carroDe({ entrada: { ...v, ano: null } })], ['Ano', maiuscula(textoAno(v)).replace(/^De (\d{4})$/, '$1')], ['Quilómetros', v.km !== null && quilometros(v.km)], ['Combustível', v.combustivel && nomeDe(v.combustivel)], ['Caixa', v.caixa && nomeDe(v.caixa)], ['No stand desde', v.loja?.entradaEm.split('-').reverse().join('/')], ['Preço de mercado hoje', v.atual ? euros(v.atual.mercado) : 'Ainda sem veículos suficientes']]) },
    botao: { texto: 'Abrir o veículo', url: new URL(`/painel/garagem?carro=${v.id}`, siteUrl).href },
    notas: [v.aviso ? `Vai receber o preço de mercado deste veículo ${CADA[v.aviso]}. Pode mudar ou desligar o aviso na garagem.` : 'Este veículo não tem aviso do preço. Pode ligá-lo na garagem.', 'O preço vem de anúncios de veículos semelhantes. Não é uma avaliação nem uma recomendação.'],
    motivo: `Recebeu este email porque pôs um veículo na garagem com a sua conta do TabelAuto.`,
  });
}

/** Os avisos do sino que também seguem por email. Null se este só aparece no site. */
export function emailAviso(n: Notificacao, siteUrl: string): Email | null {
  const { pessoa, loja } = n;
  if (n.tipo === 'avaliacao-pedida' || n.tipo === 'avaliacao-decidida') return emailAvaliacao(n, siteUrl);
  if (n.tipo === 'garagem-valor' || n.tipo === 'garagem-parado') return emailGaragem(n, siteUrl);
  if (n.tipo === 'garagem-tendencia') return emailTendencia(n, siteUrl);
  if (n.tipo === 'garagem-lembrete') return emailLembrete(n, siteUrl);
  if (n.tipo === 'stock-estado') return emailEstadoStock(n, siteUrl);
  if (n.tipo === 'resumo-semanal') return emailResumo(n, siteUrl);
  if (n.tipo === 'solicitacao-nova') return emailSolicitacao(n, siteUrl);
  if (n.tipo === 'pedido-atribuido') return emailAtribuido(n, siteUrl);
  if (n.tipo === 'solicitacao-fase') return emailFase(n, siteUrl);
  if (n.tipo === 'pedido-resposta') return n.dados.resposta === 'falar' ? emailResposta(n, siteUrl) : null;
  if (n.tipo === 'solicitacao-pergunta') return emailPergunta(n, siteUrl);
  if (n.tipo !== 'funcao') return null;
  const { dados } = n;
  const gerente = dados.funcao === 'gerente', funcao = gerente ? 'gerente' : 'vendedor';
  return montarEmail({
    assunto: `Agora é ${funcao} na loja ${loja}`,
    previa: 'A sua função na loja mudou.',
    titulo: `Agora é ${funcao}`,
    intro: `${pessoa} mudou a sua função na loja ${loja} para ${funcao}.`,
    botao: { texto: 'Abrir o painel', url: new URL('/painel', siteUrl).href },
    notas: [gerente ? 'Já pode convidar vendedores e ver as consultas de toda a loja.' : 'Deixa de ver as consultas dos colegas e de gerir a equipa. As suas consultas continuam na sua conta.'],
    motivo: 'Recebeu este email porque faz parte desta loja no TabelAuto.',
  });
}
