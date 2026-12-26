import { CONVITE_DIAS, CONVITE_ESPERA, CONVITES_POR_DIA, PESSOAS_POR_LOJA, TERMOS_VERSAO } from '../config/conta.ts';
import { hashToken, novoToken } from '../hooks/conta.hook.ts';
import { emailConvite } from '../hooks/email.hook.ts';
import { hashSenha } from '../hooks/senha.hook.ts';
import { demasiadosPedidos, ErroApi } from '../middlewares/erroApi.ts';
import { listarConsultasLoja } from '../models/consulta.model.ts';
import { contaPorEmail, inserirVendedor } from '../models/conta.model.ts';
import { cancelarConvite, contarEquipa, esperaDoConvite, gravarConvite, lerConvite, listarColaboradores, listarConvites, mudarAcesso } from '../models/loja.model.ts';
import type { Conta, MoradaEntrada } from '../types/conta.types.ts';
import type { Db } from '../types/db.types.ts';
import type { Convite, ConviteAberto, Equipa } from '../types/loja.types.ts';
import type { ContextoContas } from '../types/sessao.types.ts';
import { confirmarConcelho } from './conta.service.ts';
import { abrirSessao } from './sessao.service.ts';

const POR_PAGINA = 20;
const noEmail = (mensagem: string) => new ErroApi(400, 'PEDIDO_INVALIDO', 'Há campos por corrigir.', [{ campo: 'email', mensagem }]);
const semConvite = () => new ErroApi(404, 'NAO_ENCONTRADO', 'Este convite já não serve. Peça outro ao responsável da loja.');
const semColaborador = () => new ErroApi(404, 'NAO_ENCONTRADO', 'Este colaborador não existe.');

export async function equipa(db: Db, lojaId: string): Promise<Equipa> {
  const [colaboradores, convites] = await Promise.all([listarColaboradores(db, lojaId), listarConvites(db, lojaId)]);
  return { colaboradores, convites };
}

/** Convida ou reenvia. O email segue antes da resposta, para o lojista saber se falhou. */
export async function convidar({ db, correio, siteUrl }: ContextoContas, quem: Conta, email: string): Promise<Convite> {
  const loja = quem.loja!;
  if (await contaPorEmail(db, email)) throw noEmail('Este email já tem conta no CarroEmConta. Peça à pessoa outro email.');
  const [{ pessoas, hoje }, espera] = await Promise.all([contarEquipa(db, loja.id), esperaDoConvite(db, loja.id, email, CONVITE_ESPERA)]);
  if (espera) throw demasiadosPedidos('Já enviou um convite para este email.', espera);
  if (hoje >= CONVITES_POR_DIA) throw demasiadosPedidos('Já enviou demasiados convites hoje.', 86_400);
  if (espera === undefined && pessoas >= PESSOAS_POR_LOJA) throw noEmail(`A loja já tem ${PESSOAS_POR_LOJA} pessoas, que é o máximo.`);
  const token = novoToken(), convite = await gravarConvite(db, { lojaId: loja.id, email, tokenHash: hashToken(token), dias: CONVITE_DIAS });
  try {
    // Depois do "#", o token não chega ao registo de nenhum servidor.
    await correio.enviar({ para: email, ...emailConvite({ loja: loja.nome, dono: quem.nome, url: new URL(`/convite#${token}`, siteUrl).href }) });
  } catch (e: any) {
    // O erro pode trazer o email, por isso só se regista o código dele.
    console.error('Falha ao enviar o convite:', e?.code ?? 'desconhecida', e?.responseCode ?? '');
    await cancelarConvite(db, loja.id, convite.id);
    // A partir de 500, o serviço de email recusou de vez: repetir não adianta.
    throw new ErroApi(503, 'SERVICO_INDISPONIVEL', e?.responseCode >= 500 ? 'O nosso serviço de email recusou enviar para este endereço. O convite não ficou criado.' : 'Não foi possível enviar o email agora. O convite não ficou criado. Tente outra vez daqui a pouco.');
  }
  return convite;
}

export async function cancelar(db: Db, lojaId: string, id: string): Promise<null> {
  if (!await cancelarConvite(db, lojaId, id)) throw semConvite();
  return null;
}

export async function darAcesso({ db, avisos }: ContextoContas, lojaId: string, contaId: string, ativo: boolean): Promise<null> {
  if (!await mudarAcesso(db, lojaId, contaId, ativo)) throw semColaborador();
  if (!ativo) avisos.fecharConta(contaId);
  return null;
}

export async function consultasDaLoja(db: Db, lojaId: string, { colaborador, pagina }: { colaborador?: string; pagina: number }) {
  const { consultas, total } = await listarConsultasLoja(db, lojaId, colaborador, pagina, POR_PAGINA);
  return { consultas, meta: { total, pagina, paginas: Math.max(1, Math.ceil(total / POR_PAGINA)) } };
}

export async function verConvite(db: Db, token: string): Promise<ConviteAberto> {
  const c = await lerConvite(db, hashToken(token));
  if (!c) throw semConvite();
  return { loja: c.loja, convidadoPor: c.convidadoPor, email: c.email, expiraEm: c.expiraEm };
}

/** O link só foi para o email convidado: quem o abre já provou que é dele. Cria a conta com a palavra-passe escolhida e entra logo. */
export async function aceitar({ db }: ContextoContas, { token, nome, senha, morada }: { token: string; nome: string; senha: string; morada: MoradaEntrada }) {
  const c = await lerConvite(db, hashToken(token));
  if (!c) throw semConvite();
  await confirmarConcelho(db, morada);
  const id = await inserirVendedor(db, c.email, { nome, senhaHash: await hashSenha(senha), morada, termosVersao: TERMOS_VERSAO, termosAceitesEm: new Date().toISOString(), conviteId: c.id });
  // Entretanto foi cancelado, já foi usado, ou o email ganhou conta.
  if (!id) throw semConvite();
  return abrirSessao(db, id);
}
