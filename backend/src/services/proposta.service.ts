import { randomBytes } from 'node:crypto';
import { emailProposta } from '../hooks/email.hook.ts';
import { ErroApi } from '../middlewares/erroApi.ts';
import { trancarConsulta } from '../models/processo.model.ts';
import { desativarProposta, inserirProposta, lerProposta, listarPropostas, marcarEnviada, propostaPorEnviar } from '../models/proposta.model.ts';
import { trancarQuadro } from '../models/quadro.model.ts';
import type { Conta } from '../types/conta.types.ts';
import type { Db } from '../types/db.types.ts';
import type { Correio } from '../types/email.types.ts';
import type { PedidoProposta, Proposta, PropostaPublica } from '../types/proposta.types.ts';
import type { Relatorios } from '../types/relatorio.types.ts';
import type { ContextoContas } from '../types/sessao.types.ts';
import { seguirProposta } from './atendimento.service.ts';
import { avisarConversa } from './conversaCliente.service.ts';
import { comAvisos } from './notificacao.service.ts';
import { avisarQuadro, paraPropor, passarAProposta } from './processo.service.ts';

const euros = (v: number) => `${new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 2 }).format(v)} €`;

/** Quem não pode ver a consulta também não vê as propostas dela. */
export async function propostas(db: Db, conta: Conta, id: string): Promise<Proposta[]> {
  await paraPropor(db, conta, id);
  return listarPropostas(db, id);
}

/** Cria a proposta e leva a consulta para a coluna das propostas. O email segue à parte, e só se tudo ficar gravado. */
export async function criarProposta(ctx: ContextoContas, conta: Conta, id: string, pedido: PedidoProposta): Promise<Proposta[]> {
  const pedirEmail = pedido.email ? await ctx.fila.abrirEmails() : null;
  const naConversa = await comAvisos(ctx, { email: true }, async (t, avisar) => {
    await trancarQuadro(t, conta.loja!.id, 'usar'); await trancarConsulta(t, id);
    const { linha, pode, operacao, maximo, minimo } = await paraPropor(t, conta, id), { marca, modelo, ano, km, combustivel, caixa } = linha.consulta.entrada;
    if (pode !== 'sim') throw new ErroApi(403, 'SEM_PERMISSAO', pode === 'por-aprovar' ? 'Esta consulta ainda não foi aprovada.' : 'Não pode enviar uma proposta no estado em que a consulta está.');
    if (maximo !== null && pedido.preco > maximo) throw new ErroApi(400, 'PEDIDO_INVALIDO', 'Há campos por corrigir.', [{ campo: 'preco', mensagem: `O máximo aprovado é ${euros(maximo)}.` }]);
    if (minimo !== null && (pedido.precoDe ?? pedido.preco) < minimo) throw new ErroApi(400, 'PEDIDO_INVALIDO', 'Há campos por corrigir.', [{ campo: pedido.precoDe === null ? 'preco' : 'precoDe', mensagem: `O mínimo aprovado é ${euros(minimo)}.` }]);
    const codigo = randomBytes(16).toString('hex'), nova = await inserirProposta(t, id, codigo, { ...pedido, operacao, carro: { marca, modelo, ano, km, combustivel, caixa } });
    await passarAProposta(t, avisar, conta, linha);
    const mexida = await seguirProposta(t, avisar, conta, id, { id: nova, codigo, email: pedido.email, mensagem: pedido.mensagem });
    await pedirEmail?.(t, { tipo: 'proposta', id: nova });
    return mexida;
  });
  avisarConversa(ctx, naConversa);
  await avisarQuadro(ctx, conta, id);
  return listarPropostas(ctx.db, id);
}
export async function pararProposta(db: Db, conta: Conta, id: string, proposta: string): Promise<Proposta[]> {
  await paraPropor(db, conta, id);
  await desativarProposta(db, id, proposta);
  return listarPropostas(db, id);
}

/** Para o cliente, sem sessão. Responde o mesmo a um código errado, desativado ou antigo. */
export async function abrirProposta(db: Db, codigo: string): Promise<PropostaPublica> {
  const p = await lerProposta(db, codigo);
  if (!p) throw new ErroApi(404, 'NAO_ENCONTRADO', 'Esta proposta já não está disponível.');
  return p;
}

/** Envia a proposta ao cliente, com o PDF. Se lançar um erro, a fila tenta outra vez. */
export const criarEnvioProposta = ({ db, correio, relatorios, siteUrl }: { db: Db; correio: Correio; relatorios: Relatorios; siteUrl: string }) => async (id: string, ultima: boolean) => {
  const p = await propostaPorEnviar(db, id);
  if (!p) return;
  try {
    const pdf = await relatorios.proposta(p.codigo);
    if (!pdf) return; // Desativada entretanto.
    await correio.enviar({ para: p.email, responderPara: p.proposta.contacto, ...emailProposta(p.proposta, new URL(`/proposta/${p.codigo}`, siteUrl).href), anexos: [{ nome: pdf.nome, tipo: 'application/pdf', dados: pdf.dados }] });
  } catch (e: any) {
    const codigo = e?.code ?? 'desconhecida', recusado = e?.responseCode >= 500;
    console.error(`Falha ao enviar a proposta ${id}${recusado || ultima ? ', sem mais tentativas' : ''}:`, codigo, e?.responseCode ?? '');
    // eslint-disable-next-line preserve-caught-error -- a causa traz o email do cliente, e a fila guarda o erro no banco
    if (!recusado) throw new Error(`proposta ${id}: ${codigo}`);
    return;
  }
  // Fora do "try": já seguiu, e repetir enviava-a duas vezes.
  await marcarEnviada(db, id).catch(e => console.error(`Proposta ${id} enviada, mas não ficou marcada:`, e?.code ?? 'desconhecida'));
};
