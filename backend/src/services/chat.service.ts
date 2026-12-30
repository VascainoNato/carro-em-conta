import { randomUUID } from 'node:crypto';
import { ANEXO_BYTES, CLIENTE_BYTES, ANEXO_SOLTO_HORAS, LOJA_BYTES, MENSAGENS_POR_PAGINA } from '../config/chat.ts';
import { lerFormato, limparNome } from '../hooks/anexo.hook.ts';
import { semContas } from '../hooks/consulta.hook.ts';
import { ErroApi } from '../middlewares/erroApi.ts';
import { abrirDireta, apagarAnexosSoltos, apagarMensagem, bytesDaLoja, bytesDoCliente, garantirGeral, gravarGrupo, inserirAnexo, inserirMensagem, lerConversa, listarConversas, listarMensagens, listarPessoas, marcarLida, mudarParticipantes, obterAnexo, type DaEquipa, type Quem } from '../models/chat.model.ts';
import { obterConsulta } from '../models/consulta.model.ts';
import { acertarAvisosMensagem } from '../models/notificacao.model.ts';
import type { AnexoChat, Avisos, Conversa, Evento, Ficheiros, Mensagem, Pessoa, TipoAnexo } from '../types/chat.types.ts';
import type { Consulta } from '../types/consulta.types.ts';
import type { Db } from '../types/db.types.ts';
import type { ContextoContas } from '../types/sessao.types.ts';
import { avisarMensagem } from './notificacao.service.ts';

const falta = (o: string) => new ErroApi(404, 'NAO_ENCONTRADO', o);
const semConversa = () => falta('Esta conversa não existe.');
const invalido = (mensagem: string) => new ErroApi(400, 'PEDIDO_INVALIDO', mensagem);
const MEGA = 1024 * 1024;

async function daConversa(db: Db, q: Quem, id: string) {
  const c = await lerConversa(db, q, id);
  if (!c) throw semConversa();
  return c;
}
async function avisar({ db, avisos }: ContextoContas, q: Quem, conversa: string, e: Evento) {
  avisos.enviar((await lerConversa(db, q, conversa))?.participantes ?? [], e);
}

export async function pessoas({ db, avisos }: ContextoContas, q: DaEquipa): Promise<(Pessoa & { ligada: boolean })[]> {
  const lista = await listarPessoas(db, q.loja), ligadas = new Set(avisos.ligadas(lista.map(p => p.id)));
  return lista.map(p => ({ ...p, ligada: ligadas.has(p.id) }));
}
export async function conversas(db: Db, q: Quem, { quantas, aberta }: { quantas: number; aberta?: string }): Promise<Conversa[]> {
  if (q.loja) await garantirGeral(db, q.loja);
  return listarConversas(db, q, quantas, aberta);
}
export async function conversarCom({ db, avisos }: ContextoContas, q: DaEquipa, pessoa: string): Promise<{ id: string }> {
  if (pessoa === q.conta) throw invalido('Escolha outra pessoa.');
  const id = await abrirDireta(db, q, pessoa);
  if (!id) throw falta('Esta pessoa não está na loja.');
  avisos.enviar([pessoa], { tipo: 'conversas' });
  return { id };
}
/** Quem cria o grupo está sempre nele. */
export async function guardarGrupo({ db, avisos }: ContextoContas, q: DaEquipa, { nome, pessoas: escolhidas }: { nome: string; pessoas: string[] }, id?: string): Promise<{ id: string }> {
  const antes = id ? (await daConversa(db, q, id)).participantes : [];
  const grupo = await gravarGrupo(db, q, nome, id);
  if (!grupo) throw semConversa();
  await mudarParticipantes(db, q.loja, grupo, [...new Set([q.conta, ...escolhidas])]);
  await acertarAvisosMensagem(db, q.loja, grupo);
  // Quem saiu também precisa de saber, para a conversa desaparecer.
  avisos.enviar([...new Set([...antes, ...(await daConversa(db, q, grupo)).participantes])], { tipo: 'conversas' });
  return { id: grupo };
}

export async function mensagens(db: Db, q: Quem, conversa: string, antes?: number): Promise<{ mensagens: Mensagem[]; meta: { haMais: boolean } }> {
  await daConversa(db, q, conversa);
  const lista = await listarMensagens(db, q, conversa, antes, MENSAGENS_POR_PAGINA + 1);
  return { mensagens: lista.slice(0, MENSAGENS_POR_PAGINA), meta: { haMais: lista.length > MENSAGENS_POR_PAGINA } };
}

/** Primeiro grava, depois avisa: uma mensagem que alguém viu nunca se perde. */
export async function enviar(ctx: ContextoContas, q: Quem, conversa: string, m: { chave: string; texto: string; anexo?: string; consulta?: Consulta; comContas?: boolean }): Promise<Mensagem> {
  if (q.loja) await garantirGeral(ctx.db, q.loja);
  const { tipo, ativas, aberta, loja, participantes } = await daConversa(ctx.db, q, conversa);
  if (tipo === 'direta' && ativas < 2) throw invalido('Esta pessoa já não tem acesso à loja.');
  if (!aberta) throw invalido('Esta conversa terminou. Pode lê-la, mas não escrever.');
  const r = await inserirMensagem(ctx.db, q, { conversa, ...m });
  if (!r) throw invalido('Não foi possível enviar. Escolha o ficheiro novamente.');
  if (r.nova) {
    ctx.avisos.enviar(participantes, { tipo: 'mensagem', mensagem: r.mensagem });
    await avisarMensagem(ctx, { loja, autor: q.conta, conversa });
  }
  return r.mensagem;
}

/** Só para os outros da conversa, e nada fica guardado. */
export async function aEscrever(db: Db, avisos: Avisos, q: Quem, conversa: string) {
  const c = await lerConversa(db, q, conversa);
  avisos.enviar((c?.participantes ?? []).filter(p => p !== q.conta), { tipo: 'escrever', conversa, pessoa: q.conta });
}

export async function apagar(ctx: ContextoContas, q: Quem, id: number): Promise<null> {
  const m = await apagarMensagem(ctx.db, q, id);
  if (!m) throw falta('Esta mensagem não existe.');
  if (m.anexo) await ctx.ficheiros.apagar(m.loja, m.anexo);
  await acertarAvisosMensagem(ctx.db, m.loja, m.conversa);
  await avisar(ctx, q, m.conversa, { tipo: 'apagada', conversa: m.conversa, id });
  return null;
}
export async function ler(ctx: ContextoContas, q: Quem, conversa: string, ate: number): Promise<null> {
  const lida = await marcarLida(ctx.db, q, conversa, ate);
  if (lida !== undefined) {
    await acertarAvisosMensagem(ctx.db, (await daConversa(ctx.db, q, conversa)).loja, conversa);
    await avisar(ctx, q, conversa, { tipo: 'lida', conversa, pessoa: q.conta, ate: lida });
  }
  return null;
}

async function* de(b: Buffer) { yield b; }

/** Um particular diz em que conversa é, porque o ficheiro fica na pasta dessa loja. */
async function ondeGuardar(db: Db, q: Quem, conversa?: string): Promise<DaEquipa> {
  if (q.loja) return { conta: q.conta, loja: q.loja };
  if (!conversa) throw semConversa();
  const { loja, aberta } = await daConversa(db, q, conversa);
  if (!aberta) throw invalido('Esta conversa terminou. Pode lê-la, mas não escrever.');
  return { conta: q.conta, loja };
}
/** Guarda, confere o que o ficheiro é mesmo e só então o aceita. */
export async function receberAnexo({ db, ficheiros }: ContextoContas, q: Quem, { tipo, nome, conversa }: { tipo: TipoAnexo; nome: string; conversa?: string }, dados: AsyncIterable<Buffer>, /** O tamanho que o pedido diz ter. */ anunciado = 0): Promise<AnexoChat> {
  const maximo = ANEXO_BYTES[tipo], grande = () => new ErroApi(413, 'PEDIDO_INVALIDO', `O ficheiro é demasiado grande. O máximo são ${maximo / MEGA} MB.`);
  // Recusa já, sem esperar pelo resto. O tamanho verdadeiro mede-se ao guardar.
  if (anunciado > maximo) throw grande();
  const onde = await ondeGuardar(db, q, conversa), { loja } = onde, usado = await bytesDaLoja(db, loja);
  if (!q.loja && await bytesDoCliente(db, loja, q.conta) + anunciado > CLIENTE_BYTES) throw invalido(`Já enviou muitos ficheiros a este stand. O máximo são ${CLIENTE_BYTES / MEGA} MB.`);
  if (usado >= LOJA_BYTES) throw invalido(q.loja ? 'O espaço da loja para ficheiros está cheio. Elimine mensagens com vídeos ou documentos.' : 'Este stand não pode receber mais ficheiros agora. Escreva-lhe uma mensagem.');
  const id = randomUUID(), bytes = await ficheiros.guardar(loja, id, dados, maximo);
  if (bytes === null) throw grande();
  try {
    const formato = lerFormato(tipo, await ficheiros.ler(loja, id));
    if (!formato) throw invalido('Este tipo de ficheiro não é aceite.');
    return await inserirAnexo(db, onde, { id, tipo, nome: limparNome(nome, formato.extensao), mime: formato.mime, bytes });
  } catch (e) {
    await ficheiros.apagar(loja, id);
    throw e;
  }
}
export async function abrirAnexo({ db, ficheiros }: ContextoContas, q: Quem, id: string): Promise<AnexoChat & { caminho: string }> {
  const a = await obterAnexo(db, q, id);
  if (!a) throw falta('Este ficheiro já não existe.');
  return { ...a.anexo, caminho: ficheiros.caminho(a.loja, id) };
}

/** Envia o resumo da consulta e o PDF dela. Só as próprias, e com o resultado que está guardado. Sem contas, quem recebe nunca vê o lucro: nem no cartão, nem no PDF, nem ao abri-la. */
export async function partilharConsulta(ctx: ContextoContas, q: Quem, sessao: string, conversa: string, { chave, consulta, texto, comContas: pedidas }: { chave: string; consulta: string; texto: string; comContas: boolean }): Promise<Mensagem> {
  // A um cliente, o que a loja paga e ganha nunca segue, peça o site o que pedir.
  const { tipo } = await daConversa(ctx.db, q, conversa), comContas = pedidas && !(tipo === 'cliente' && q.loja);
  const c = await obterConsulta(ctx.db, { contaId: q.conta, daLoja: null, noChat: null }, consulta);
  if (!c) throw falta('Esta consulta já não existe.');
  // Sem o resultado inteiro guardado, abri-la refaz os preços com os de hoje: o que se enviou e o que se abria não batiam certo.
  if (!comContas && !c.consulta.visto) throw invalido('Esta consulta é antiga e só pode seguir com as contas. Para as esconder, faça-a novamente.');
  const pdf = await ctx.relatorios.criar(consulta, { sessao }, comContas).catch((e: any) => { console.error('Falha ao criar o PDF para o chat:', e?.code ?? 'desconhecida'); return null; });
  if (!pdf) throw new ErroApi(503, 'SERVICO_INDISPONIVEL', 'Não foi possível preparar o PDF. Tente novamente.');
  const anexo = await receberAnexo(ctx, q, { tipo: 'documento', nome: pdf.nome, conversa }, de(pdf.dados));
  const resumo: Consulta & { visto?: unknown } = { ...(comContas ? c.consulta : semContas(c.consulta)) };
  if (tipo === 'cliente') resumo.nome = null;
  delete resumo.visto; // O resultado inteiro lê-se na consulta; aqui só vai o que o cartão mostra.
  return enviar(ctx, q, conversa, { chave, texto, anexo: anexo.id, consulta: resumo, comContas });
}

export async function limparAnexos(db: Db, ficheiros: Ficheiros) {
  for (const a of await apagarAnexosSoltos(db, ANEXO_SOLTO_HORAS)) await ficheiros.apagar(a.loja, a.id);
}
