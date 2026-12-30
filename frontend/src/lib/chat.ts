import type { AnexoChat, Conversa, Mensagem, PaginaMensagens, Pessoa, TipoAnexo, VistaConversa, VistaMensagem } from "@/types/chat.types";
import { capitalizar, comAno, formatarData, formatarDia, formatarHora, formatarNumero, iniciaisDe, nomeModelo } from "./formatar";
import { precoDaProposta } from "./preco";

const MB = 1024 * 1024;
/** Os mesmos limites da API (backend/src/config/chat.ts), para não se enviar um ficheiro que ela vai recusar. */
const MAXIMO: Record<TipoAnexo, number> = { imagem: 10 * MB, audio: 10 * MB, video: 50 * MB, documento: 20 * MB };
const TIPOS: [TipoAnexo, RegExp][] = [["imagem", /^image\/(jpeg|png|webp|heic|heif)$/], ["video", /^video\/(mp4|webm|quicktime)$/], ["documento", /^application\/(pdf|vnd\.openxmlformats-officedocument\.(wordprocessingml\.document|spreadsheetml\.sheet))$/]];
export const ACEITA = { media: "image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime", documento: ".pdf,.docx,.xlsx" };
const EXTENSOES: Record<string, TipoAnexo> = { pdf: "documento", docx: "documento", xlsx: "documento", mov: "video", mp4: "video", heic: "imagem" };

export function tipoDoFicheiro({ type, name }: { type: string; name: string }): TipoAnexo | null {
  return TIPOS.find(([, regra]) => regra.test(type))?.[0] ?? EXTENSOES[name.split(".").pop()?.toLowerCase() ?? ""] ?? null;
}
/** Null se o ficheiro serve. */
export function recusaDe(tipo: TipoAnexo | null, bytes: number): string | null {
  if (!tipo) return "Este tipo de ficheiro não é aceite. Use fotografias, vídeos, PDF, Word ou Excel.";
  return bytes > MAXIMO[tipo] ? `O ficheiro é demasiado grande. O máximo são ${MAXIMO[tipo] / MB} MB.` : null;
}
export const formatarTamanho = (b: number) => (b < MB ? `${Math.max(1, Math.round(b / 1024))} KB` : `${formatarNumero(b / MB)} MB`);

/** Junta uma mensagem nova ou troca a que já lá está. */
export function juntarMensagem(paginas: PaginaMensagens[], m: Mensagem): PaginaMensagens[] {
  if (paginas.some((p) => p.mensagens.some((x) => x.id === m.id))) return paginas.map((p) => ({ ...p, mensagens: p.mensagens.map((x) => (x.id === m.id ? m : x)) }));
  // Duas mensagens quase ao mesmo tempo podem chegar trocadas.
  return paginas.map((p, i) => (i === 0 ? { ...p, mensagens: [m, ...p.mensagens].sort((a, b) => b.id - a.id) } : p));
}
const semConteudo = (m: Mensagem): Mensagem => ({ ...m, texto: "", apagada: true, anexo: null, consulta: null, proposta: null });
export const tirarMensagem = (paginas: PaginaMensagens[], id: number) => paginas.map((p) => ({ ...p, mensagens: p.mensagens.map((m) => (m.id === id ? semConteudo(m) : m)) }));

/** A última mensagem e quantas faltam ler, sem voltar a pedir a lista. */
export const conversasCom = (lista: Conversa[], m: Mensagem, eu: string): Conversa[] => lista.map((c) => (c.id !== m.conversa || (c.ultima?.id ?? 0) >= m.id ? c : { ...c, ultima: m, porLer: c.porLer + (m.autor === eu ? 0 : 1) }));
export const conversasLidas = (lista: Conversa[], conversa: string, pessoa: string, ate: number, eu: string): Conversa[] => lista.map((c) => (c.id !== conversa ? c : {
  ...c, porLer: pessoa === eu && ate >= (c.ultima?.id ?? 0) ? 0 : c.porLer, participantes: c.participantes.map((p) => (p.id === pessoa ? { ...p, lida: Math.max(p.lida, ate) } : p)),
}));
export const totalPorLer = (lista: Conversa[] = []) => lista.reduce((n, c) => n + c.porLer, 0);

const primeiro = (nome: string) => nome.split(" ")[0];
const ANEXOS: Record<TipoAnexo, (a: AnexoChat) => string> = { imagem: () => "Fotografia", audio: () => "Áudio", video: () => "Vídeo", documento: (a) => a.nome };
function resumoDe(m: Mensagem): string {
  if (m.apagada) return "Mensagem eliminada";
  return m.texto || (m.proposta ? "Proposta" : m.consulta ? (m.consulta.resumo ? "Consulta partilhada" : "Consulta cancelada") : m.anexo ? ANEXOS[m.anexo.tipo](m.anexo) : "");
}

/** Cada pessoa tem sempre a mesma cor, em todo o lado. */
export const TONS = 5;
export const tomDe = (id: string) => [...id].reduce((s, l) => (s * 31 + l.charCodeAt(0)) % 9973, 7) % TONS;

/** O que se mostra de cada pessoa. Numa conversa com um cliente, os nomes vêm com ela: nenhum dos lados vê a lista de pessoas do outro. */
type Nome = Pick<Pessoa, "id" | "nome" | "suspensa" | "ligada">;
export const pessoasDe = (c: Conversa | undefined, equipa: Pessoa[]): Nome[] => c?.cliente?.pessoas.map(({ id, nome }) => ({ id, nome, suspensa: false, ligada: false })) ?? equipa;
/** Se esta pessoa é o cliente, e não alguém da loja. */
export const souCliente = (c: Conversa | undefined, eu: string) => !!c?.cliente?.pessoas.some((p) => p.id === eu && p.cliente);
/** "Vender: Renault Clio de 2018". */
export const assuntoDe = (c: Conversa | undefined) => (c?.cliente ? `${capitalizar(c.cliente.operacao)}: ${comAno(nomeModelo(c.cliente.carro), c.cliente.carro)}` : null);

const outroDe = (c: Conversa, eu: string) => c.participantes.find((p) => p.id !== eu)?.id;
export function nomeDaConversa(c: Conversa, pessoas: Nome[], eu: string): string {
  if (c.cliente) return souCliente(c, eu) ? c.cliente.stand : c.cliente.cliente;
  if (c.tipo === "geral") return "Toda a loja";
  return c.tipo === "grupo" ? c.nome ?? "Grupo" : pessoas.find((p) => p.id === outroDe(c, eu))?.nome ?? "Conta eliminada";
}
export function montarConversa(c: Conversa, equipa: Pessoa[], eu: string, agora: Date): VistaConversa {
  const pessoas = pessoasDe(c, equipa);
  const nome = nomeDaConversa(c, pessoas, eu), m = c.ultima, autor = m && pessoas.find((p) => p.id === m.autor);
  const quem = !m ? "" : m.autor === eu ? "Eu: " : c.tipo !== "direta" && autor ? `${primeiro(autor.nome)}: ` : "";
  return {
    id: c.id, nome, tipo: c.tipo, iniciais: iniciaisDe(nome), porLer: c.porLer, assunto: assuntoDe(c), tom: tomDaConversa(c, eu),
    ligada: c.tipo === "direta" && !!pessoas.find((p) => p.id === outroDe(c, eu))?.ligada,
    resumo: m ? quem + resumoDe(m) : "Ainda sem mensagens",
    quando: !m ? "" : new Date(m.criadaEm).toDateString() === agora.toDateString() ? formatarHora(m.criadaEm) : formatarDia(m.criadaEm, agora),
  };
}
/** Null num grupo da loja, que tem um ícone. */
export const tomDaConversa = (c: Conversa, eu: string) => (c.tipo === "direta" ? tomDe(outroDe(c, eu) ?? "") : c.tipo === "cliente" ? tomDe(c.id) : null);
/** A que teve a última mensagem primeiro. */
export const porOrdem = (lista: Conversa[]) => [...lista].sort((a, b) => (b.ultima?.id ?? 0) - (a.ultima?.id ?? 0) || (a.tipo === "geral" ? -1 : b.tipo === "geral" ? 1 : 0));

/** As mensagens da mais antiga para a mais nova, com o dia por cima da primeira de cada um. */
export function montarMensagens(paginas: PaginaMensagens[], c: Conversa, equipa: Pessoa[], eu: string, agora: Date, url: (id: string) => string): VistaMensagem[] {
  const pessoas = pessoasDe(c, equipa), lista = paginas.flatMap((p) => p.mensagens).reverse();
  // Quem está suspenso não pode ler: não conta para o visto.
  const lidas = c.participantes.filter((p) => p.id !== eu && !pessoas.find((x) => x.id === p.id)?.suspensa).map((p) => p.lida), ate = lidas.length ? Math.min(...lidas) : 0;
  return lista.map((m, i) => {
    const dia = formatarDia(m.criadaEm, agora), anterior = lista[i - 1], novoDia = !anterior || formatarDia(anterior.criadaEm, agora) !== dia;
    const minha = m.autor === eu, seguida = !novoDia && anterior.autor === m.autor, nome = pessoas.find((p) => p.id === m.autor)?.nome ?? "Conta eliminada";
    return {
      id: m.id, minha, seguida, autor: !minha && c.tipo !== "direta" ? { nome, iniciais: iniciaisDe(nome), tom: tomDe(m.autor ?? "") } : null, texto: m.texto, hora: formatarHora(m.criadaEm), dia: novoDia ? dia : null, apagada: m.apagada, lida: minha && m.id <= ate,
      anexo: m.anexo && { ...m.anexo, url: url(m.anexo.id), tamanho: formatarTamanho(m.anexo.bytes) }, consulta: m.consulta?.resumo ?? null, consultaAbre: !m.consulta?.id ? "nao" : c.cliente && !minha ? "outro-lado" : "sim", consultaCancelada: !!m.consulta && !m.consulta.resumo,
      proposta: m.proposta && { preco: precoDaProposta(m.proposta), validade: `Válida até ${formatarData(m.proposta.validaAte)}`, href: m.proposta.codigo && `/proposta/${m.proposta.codigo}` },
    };
  });
}
