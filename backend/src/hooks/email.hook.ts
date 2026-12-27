import { CODIGO_MINUTOS, CONVITE_DIAS } from '../config/conta.ts';
import type { Email } from '../types/email.types.ts';
import type { Relatorio } from '../types/relatorio.types.ts';
import type { Comparacao, PedidoRecuperacao } from '../types/recuperacao.types.ts';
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
  codigo?: string;
  botao?: { texto: string; url: string };
  comparacoes?: Comparacao[];
  /** Texto escrito por uma pessoa, mostrado à parte para não se confundir com o nosso. */
  citacao?: { titulo: string; texto: string };
  notas: string[];
  /** Porque é que a pessoa recebeu isto. */
  motivo: string;
}

/** O código dentro de uma matrícula, como o logótipo. Fica seguido, sem espaços, para se copiar de uma vez. */
const matricula = (codigo: string) => `
<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto;border:3px solid ${COR.marinho};border-radius:12px;border-collapse:separate;overflow:hidden;background:#ffffff">
<tr>
<td width="44" align="center" valign="middle" bgcolor="${COR.azul}" style="width:44px;background:${COR.azul};border-radius:8px 0 0 8px;padding:8px 0"><img src="cid:estrelas" width="26" height="26" alt="" style="display:block;margin:0 auto 8px;border:0"><span style="font:700 18px/1 ${TITULO};color:#ffffff">P</span></td>
<td align="center" valign="middle" bgcolor="#ffffff" style="background:#ffffff;border-radius:0 8px 8px 0;padding:14px 14px 14px 20px;font:700 40px/1.1 ${TITULO};letter-spacing:6px;color:${COR.marinho};white-space:nowrap">${escapar(codigo)}</td>
</tr>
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
<tr><td bgcolor="${COR.marinho}" style="background:${COR.marinho};border-radius:16px 16px 0 0;overflow:hidden;font:700 26px/1.4 ${TITULO};color:${COR.sol};text-align:center"><img src="cid:stand" width="560" alt="TabelAuto" style="display:block;width:100%;height:auto;border:0;border-radius:16px 16px 0 0"></td></tr>
<tr><td bgcolor="${COR.cartao}" style="background:${COR.cartao};border:1px solid ${COR.linha};border-top:0;border-radius:0 0 16px 16px;padding:32px 24px 28px">
<h1 style="margin:0 0 10px;font:700 28px/1.2 ${TITULO};letter-spacing:-0.5px;color:${COR.texto};text-align:center">${escapar(m.titulo)}</h1>
${p(m.intro, `font-size:18px;line-height:1.5;color:${COR.suave};text-align:center`)}
${m.codigo ? `<div style="padding:26px 0 24px">${matricula(m.codigo)}</div>` : '<div style="height:20px"></div>'}
${m.botao ? botao(m.botao) : ''}${m.comparacoes ? quadro(m.comparacoes) : ''}${m.citacao ? citar(m.citacao) : ''}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${COR.claro}" style="background:${COR.claro};border-radius:10px;padding:14px 18px">
${m.notas.map((n, i) => p(n, `${i ? 'padding-top:6px;' : ''}font-size:16px;line-height:1.5;color:${COR.texto}`)).join('\n')}
</td></tr></table>
</td></tr>
<tr><td align="center" style="padding:20px 24px 4px">
${p(m.motivo, `font-size:14px;line-height:1.5;color:${COR.suave};text-align:center`)}
${p('TabelAuto: quanto custa um carro usado em Portugal.', `padding-top:8px;font-size:14px;line-height:1.5;font-weight:700;color:${COR.marinho};text-align:center`)}
</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr>
</table>
</body>
</html>`;
  const comparacoes = m.comparacoes?.map(l => `${l.campo}: ${estado(l).texto}\n  Respondeu: ${l.resposta}\n  Na conta: ${l.conta}`).join('\n');
  const citacao = m.citacao && `${m.citacao.titulo}\n${m.citacao.texto.replace(/^/gm, '> ')}`;
  const texto = [m.titulo, m.intro, m.codigo, m.botao && `${m.botao.texto}: ${m.botao.url}`, comparacoes, citacao, m.notas.join('\n'), m.motivo, 'TabelAuto'].filter(Boolean).join('\n\n') + '\n';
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
  notas: ['Os preços são os do momento da consulta. É uma comparação com carros à venda, não uma recomendação.', 'A consulta também fica guardada no painel da sua conta.'],
  motivo: 'Recebeu este email porque fez uma consulta com a sua conta do TabelAuto.',
});

/** O nome da loja e o do dono são escritos por pessoas: ficam à vista como tal. Diz logo o que o lojista vai poder ver. */
export const emailConvite = ({ loja, dono, url }: { loja: string; dono: string; url: string }): Email => montarEmail({
  assunto: `Convite para a loja ${loja} no TabelAuto`,
  previa: `Enviado por ${dono}. É válido durante ${CONVITE_DIAS} dias.`,
  titulo: 'Convite para uma loja',
  intro: `${dono} enviou-lhe um convite para vender na loja ${loja}. Abra o convite e configure a sua conta: só precisa do nome e da morada.`,
  botao: { texto: 'Aceitar convite', url },
  notas: [`O convite é válido durante ${CONVITE_DIAS} dias e só pode ser usado uma vez. Não reencaminhe este email: quem abrir o link acede em seu nome.`, 'As consultas que fizer com esta conta ficam visíveis para o responsável da loja. As suas conversas privadas no chat não ficam visíveis.'],
  motivo: 'Recebeu este email porque o responsável desta loja escreveu este endereço. Se não conhece a loja, ignore este email: só é criada uma conta se aceitar o convite.',
});
