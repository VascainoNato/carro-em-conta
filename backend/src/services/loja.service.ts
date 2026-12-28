import { CONVITE_DIAS, CONVITE_ESPERA, CONVITES_POR_DIA, PESSOAS_POR_LOJA, TERMOS_VERSAO } from '../config/conta.ts';
import { funcoesGeridas } from '../config/permissoes.ts';
import { hashToken, novoToken } from '../hooks/conta.hook.ts';
import { emailConvite } from '../hooks/email.hook.ts';
import { metaDaPagina } from '../hooks/pagina.hook.ts';
import { demasiadosPedidos, ErroApi } from '../middlewares/erroApi.ts';
import { listarConsultasLoja } from '../models/consulta.model.ts';
import { contaPorEmail, inserirColaborador } from '../models/conta.model.ts';
import { cancelarConvite, contarEquipa, esperaDoConvite, gravarConvite, lerConvite, listarColaboradores, listarConvites, mudarAcesso, mudarFuncao, mudarLimite, quemConvidou } from '../models/loja.model.ts';
import type { Conta, FuncaoEquipa, MoradaEntrada } from '../types/conta.types.ts';
import type { Db } from '../types/db.types.ts';
import type { Convite, ConviteAberto, Equipa } from '../types/loja.types.ts';
import type { Fatia } from '../types/pagina.types.ts';
import type { ContextoContas } from '../types/sessao.types.ts';
import { confirmarConcelho } from './conta.service.ts';
import { comAvisos } from './notificacao.service.ts';
import { abrirSessao } from './sessao.service.ts';

const noEmail = (mensagem: string) => new ErroApi(400, 'PEDIDO_INVALIDO', 'Há campos por corrigir.', [{ campo: 'email', mensagem }]);
const semConvite = () => new ErroApi(404, 'NAO_ENCONTRADO', 'Este convite já não é válido. Peça outro ao responsável da loja.');
const soODono = () => new ErroApi(403, 'SEM_PERMISSAO', 'Só o responsável da loja pode convidar gerentes.');
const semColaborador = () => new ErroApi(404, 'NAO_ENCONTRADO', 'Este colaborador não existe.');

export async function equipa(db: Db, lojaId: string): Promise<Equipa> {
  const [colaboradores, convites] = await Promise.all([listarColaboradores(db, lojaId), listarConvites(db, lojaId)]);
  return { colaboradores, convites };
}

/** Convida ou reenvia. O email segue antes da resposta, para quem convida saber se falhou. */
export async function convidar({ db, correio, siteUrl }: ContextoContas, quem: Conta, { email, funcao }: { email: string; funcao: FuncaoEquipa }): Promise<Convite> {
  const loja = quem.loja!, geridas = funcoesGeridas(quem.tipo);
  if (!geridas.includes(funcao)) throw soODono();
  if (await contaPorEmail(db, email)) throw noEmail('Este email já tem conta no TabelAuto. Peça à pessoa outro email.');
  const [{ pessoas, hoje }, espera] = await Promise.all([contarEquipa(db, loja.id), esperaDoConvite(db, loja.id, email, CONVITE_ESPERA)]);
  if (espera) throw demasiadosPedidos('Já enviou um convite para este email.', espera);
  if (hoje >= CONVITES_POR_DIA) throw demasiadosPedidos('Já enviou demasiados convites hoje.', 86_400);
  if (espera === undefined && pessoas >= PESSOAS_POR_LOJA) throw noEmail(`A loja já tem ${PESSOAS_POR_LOJA} pessoas, que é o máximo.`);
  const token = novoToken(), convite = await gravarConvite(db, { lojaId: loja.id, email, funcao, quem: quem.id, geridas, tokenHash: hashToken(token), dias: CONVITE_DIAS });
  if (!convite) throw noEmail('Este email já tem um convite para gerente. Só o responsável da loja o pode mudar.');
  try {
    // Depois do "#", o token não chega ao registo de nenhum servidor.
    await correio.enviar({ para: email, ...emailConvite({ loja: loja.nome, quem: quem.nome, funcao, url: new URL(`/convite#${token}`, siteUrl).href }) });
  } catch (e: any) {
    // O erro pode trazer o email, por isso só se regista o código dele.
    console.error('Falha ao enviar o convite:', e?.code ?? 'desconhecida', e?.responseCode ?? '');
    await cancelarConvite(db, loja.id, convite.id, geridas);
    // A partir de 500, o serviço de email recusou de vez: repetir não adianta.
    throw new ErroApi(503, 'SERVICO_INDISPONIVEL', e?.responseCode >= 500 ? 'Não é possível enviar emails para este endereço. O convite não foi criado.' : 'Não foi possível enviar o email agora. O convite não foi criado. Tente novamente daqui a pouco.');
  }
  return convite;
}

export async function cancelar(db: Db, quem: Conta, id: string): Promise<null> {
  if (!await cancelarConvite(db, quem.loja!.id, id, funcoesGeridas(quem.tipo))) throw semConvite();
  return null;
}

export async function darAcesso({ db, avisos }: ContextoContas, quem: Conta, contaId: string, ativo: boolean): Promise<null> {
  if (!await mudarAcesso(db, quem.loja!.id, contaId, ativo, funcoesGeridas(quem.tipo))) throw semColaborador();
  if (!ativo) avisos.fecharConta(contaId);
  return null;
}

export async function darLimite(db: Db, quem: Conta, contaId: string, limite: number | null): Promise<null> {
  if (!await mudarLimite(db, quem.loja!.id, contaId, limite, funcoesGeridas(quem.tipo))) throw semColaborador();
  return null;
}

/** A pessoa fica a saber, no site e por email. Vale logo: a função lê-se do banco em cada pedido. */
export async function darFuncao(ctx: ContextoContas, quem: Conta, contaId: string, funcao: FuncaoEquipa): Promise<null> {
  const loja = quem.loja!.id;
  return comAvisos(ctx, { email: true }, async (t, avisar) => {
    const r = await mudarFuncao(t, loja, contaId, funcao);
    if (!r) throw semColaborador();
    if (r.mudou) await avisar({ tipo: 'funcao', dados: { funcao }, para: [contaId], loja, sobre: quem.id, email: true });
    return null;
  });
}

export async function consultasDaLoja(db: Db, lojaId: string, { colaborador, ...f }: { colaborador?: string } & Fatia) {
  const { consultas, total } = await listarConsultasLoja(db, lojaId, colaborador, f);
  return { consultas, meta: metaDaPagina(total, f) };
}

export async function verConvite(db: Db, token: string): Promise<ConviteAberto> {
  const c = await lerConvite(db, hashToken(token));
  if (!c) throw semConvite();
  return { loja: c.loja, convidadoPor: c.convidadoPor, email: c.email, funcao: c.funcao, expiraEm: c.expiraEm };
}

/** O link só foi para o email convidado: quem o abre já provou que é dele. Cria a conta com a função do convite e entra logo, sem código. */
export async function aceitar(ctx: ContextoContas, { token, nome, morada }: { token: string; nome: string; morada: MoradaEntrada }) {
  const { db } = ctx, c = await lerConvite(db, hashToken(token));
  if (!c) throw semConvite();
  await confirmarConcelho(db, morada);
  const id = await comAvisos(ctx, { email: false }, async (t, avisar) => {
    const nova = await inserirColaborador(t, c.email, { nome, morada, termosVersao: TERMOS_VERSAO, termosAceitesEm: new Date().toISOString(), conviteId: c.id });
    // Entretanto foi cancelado, já foi usado, ou o email ganhou conta.
    if (!nova) throw semConvite();
    const { loja, contas } = await quemConvidou(t, c.id);
    await avisar({ tipo: 'convite-aceite', dados: { funcao: c.funcao }, para: contas, loja, sobre: nova });
    return nova;
  });
  return abrirSessao(db, id);
}
