import { setTimeout } from 'node:timers/promises';
import { CODIGO_ESPERA, CODIGO_MINUTOS, CODIGO_TENTATIVAS, CODIGOS_POR_DIA, CODIGOS_POR_HORA, PAUSA_ERROS, PAUSA_JANELA_MINUTOS, PAUSA_MINUTOS, PENDENTE_DIAS, SESSAO_DIAS } from '../config/conta.ts';
import { hashCodigo, hashToken, iguais, novoCodigo, novoToken, tratarConta } from '../hooks/conta.hook.ts';
import { emailCodigo } from '../hooks/email.hook.ts';
import { demasiadosPedidos, ErroApi } from '../middlewares/erroApi.ts';
import { contaPorEmail, contaPorId, inserirConta } from '../models/conta.model.ts';
import { contarFalha, devolverFalha, segundosDeEspera, segundosDePausa } from '../models/limite.model.ts';
import { apagarExpirados, apagarSessao, contaDaSessao, gastarTentativa, inserirEntrada, inserirSessao, lerEntrada, usarEntrada } from '../models/sessao.model.ts';
import { apagarEmailsDeClientes } from '../models/proposta.model.ts';
import { apagarPendentesAntigas } from '../models/pendente.model.ts';
import { apagarPedidosAntigos } from '../models/stands.model.ts';
import type { Conta, NovaConta, PedidoCodigo } from '../types/conta.types.ts';
import type { Db } from '../types/db.types.ts';
import type { ContextoContas } from '../types/sessao.types.ts';

const LIMITES = [{ quantos: 1, segundos: CODIGO_ESPERA }, { quantos: CODIGOS_POR_HORA, segundos: 3600 }, { quantos: CODIGOS_POR_DIA, segundos: 86_400 }];
const PAUSA = { maximo: PAUSA_ERROS, janelaMinutos: PAUSA_JANELA_MINUTOS, pausaMinutos: PAUSA_MINUTOS };

const jaPediu = (segundos: number) => demasiadosPedidos('Já pediu um código.', segundos);
const emPausa = (segundos: number) => demasiadosPedidos('Houve demasiadas tentativas erradas para este email.', segundos);
const expirado = () => new ErroApi(400, 'CODIGO_EXPIRADO', 'Este código já expirou ou já foi usado. Peça um novo.');
const esgotado = () => new ErroApi(400, 'CODIGO_ESGOTADO', 'Introduziu um código errado demasiadas vezes. Peça um novo.');
const errado = (restantes: number) => new ErroApi(400, 'CODIGO_INVALIDO', `O código está incorreto. ${restantes === 1 ? 'Resta 1 tentativa' : `Restam ${restantes} tentativas`}.`, undefined, { tentativasRestantes: restantes });
const suspensa = (loja: string) => new ErroApi(403, 'ACESSO_SUSPENSO', `O seu acesso à loja ${loja} está suspenso. Fale com o responsável da loja.`);
export const emailUsado = () => new ErroApi(400, 'PEDIDO_INVALIDO', 'Há campos por corrigir.', [{ campo: 'email', mensagem: 'Já existe uma conta com este email.' }]);

/** Segundos. */
const SEGUNDA_TENTATIVA = 3;
/** A pessoa está à espera do código: uma falha passageira tem logo uma segunda tentativa. Um endereço recusado de vez, não. */
const enviarDuasVezes = (enviar: () => Promise<unknown>) => enviar().catch(async e => {
  if (e?.responseCode >= 500) throw e;
  await setTimeout(SEGUNDA_TENTATIVA * 1000);
  return enviar();
});

/**
 * Cria um código e envia-o. Com dados, serve para criar conta; sem dados, para entrar.
 * Ao entrar, a resposta é igual com ou sem conta: só /contas e /contas/disponibilidade dizem se um email está registado.
 */
export async function pedirCodigo({ db, correio, segredo }: ContextoContas, email: string, dados: NovaConta | null = null): Promise<PedidoCodigo> {
  const existe = await contaPorEmail(db, email) !== undefined;
  if (existe && dados) throw emailUsado();
  const [pausa, espera] = await Promise.all([segundosDePausa(db, email), segundosDeEspera(db, 'entrada', email, LIMITES)]);
  if (pausa) throw emPausa(Math.max(pausa, espera));
  if (espera) throw jaPediu(espera);

  const codigo = novoCodigo();
  const entradaId = await inserirEntrada(db, { email, codigoHash: hashCodigo(segredo, email, codigo), dados, minutos: CODIGO_MINUTOS });
  if (!entradaId) throw jaPediu(CODIGO_ESPERA);
  // Não espera pelo envio: a demora denunciava quem tem conta. O erro pode trazer o email, por isso só se regista o código dele.
  if (existe || dados) enviarDuasVezes(() => correio.enviar({ para: email, ...emailCodigo(codigo, dados !== null) })).catch(e => console.error('Falha ao enviar o código:', e?.code ?? 'desconhecida', e?.responseCode ?? ''));
  return { entradaId, expiraEmSegundos: CODIGO_MINUTOS * 60, reenviarEmSegundos: CODIGO_ESPERA };
}

/** Confirma o código, cria a conta se for um registo e abre a sessão. Um pedido sem conta responde como um código errado. */
export async function entrar({ db, segredo }: ContextoContas, entradaId: string, codigo: string): Promise<{ token: string; conta: Conta }> {
  const e = await lerEntrada(db, entradaId);
  if (!e) throw expirado(); // Os pedidos são apagados ao fim de um dia.
  const [pausa, existente] = await Promise.all([segundosDePausa(db, e.email), contaPorEmail(db, e.email)]);
  if (pausa) throw emPausa(pausa);
  const gastas = await gastarTentativa(db, entradaId, CODIGO_TENTATIVAS);
  if (!gastas) throw (await lerEntrada(db, entradaId))?.aberta ? esgotado() : expirado();

  const falha = await contarFalha(db, e.email, PAUSA);
  if (!falha) throw emPausa(await segundosDePausa(db, e.email) || 1);
  if (!iguais(e.codigo_hash, hashCodigo(segredo, e.email, codigo)) || !(e.dados || existente)) {
    if (falha.parou) throw emPausa(PAUSA_MINUTOS * 60);
    throw gastas < CODIGO_TENTATIVAS ? errado(CODIGO_TENTATIVAS - gastas) : esgotado();
  }
  await devolverFalha(db, e.email);
  if (!await usarEntrada(db, entradaId)) throw expirado();
  // O email pode ter ganho conta depois de este código ser pedido.
  const id = !e.dados ? existente : await inserirConta(db, e.email, e.dados);
  if (!id) throw emailUsado();
  return abrirSessao(db, id);
}

/** Usar só depois de confirmar quem é: com o código ou com o link do convite. */
export async function abrirSessao(db: Db, id: string): Promise<{ token: string; conta: Conta }> {
  const linha = await contaPorId(db, id);
  // Só aqui, com a pessoa já confirmada: antes disso, dizia a qualquer um quem está suspenso.
  if (linha.suspensa_em) throw suspensa(linha.loja_nome);
  const token = novoToken();
  await inserirSessao(db, hashToken(token), id, SESSAO_DIAS);
  return { token, conta: tratarConta(linha) };
}

export async function lerSessao(db: Db, token: string): Promise<Conta | null> {
  const id = await contaDaSessao(db, hashToken(token));
  const linha = id && await contaPorId(db, id);
  return linha ? tratarConta(linha) : null;
}

/** A conta, se ainda existir e não estiver suspensa. */
export async function contaComAcesso(db: Db, id: string): Promise<Conta | null> {
  const linha = await contaPorId(db, id);
  return linha && !linha.suspensa_em ? tratarConta(linha) : null;
}

export async function sair({ db, avisos }: ContextoContas, token: string) {
  await apagarSessao(db, hashToken(token));
  avisos.fecharSessao(hashToken(token));
}
export async function limparExpirados(db: Db) {
  await apagarExpirados(db);
  await apagarEmailsDeClientes(db);
  await apagarPedidosAntigos(db);
  await apagarPendentesAntigas(db, PENDENTE_DIAS);
}
