"use client";

import { useQuery, useQueryClient, type InfiniteData, type QueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { conversasCom, conversasLidas, juntarMensagem, tirarMensagem, totalPorLer } from "@/lib/chat";
import { pode } from "@/lib/permissoes";
import { abrirLigacao, obterConversas, obterPessoas } from "@/services/chat.service";
import { abrirChat, mostrarQueEscreve, mudarLigada, pararDeEscrever, tirarEnvio, useChatStore } from "@/stores/chat.store";
import type { Conversa, Evento, Mensagem, PaginaMensagens, Pessoa } from "@/types/chat.types";
import type { Conta } from "@/types/conta.types";
import type { TipoAviso } from "@/types/notificacao.types";
import { PEDIDO_CONTA, useConta } from "./useConta";
import { chaveSino } from "./useNotificacoes";
import { chaveProcessos } from "./useColunas";
import { acertarProcessos } from "./useProcesso";

export const chavesChat = (eu: string | undefined) => ({ tudo: ["chat", eu], conversas: ["chat", eu, "conversas"], pessoas: ["chat", eu, "pessoas"], mensagens: (id: string) => ["chat", eu, "mensagens", id] });
/** A conversa do endereço. Vem sempre na lista, mesmo que seja antiga. */
const abertaAgora = () => new URLSearchParams(window.location.search).get("conversa");
/** Está à frente da pessoa: vai ficar já lida, e o aviso dela não chega a ser preciso. */
const aLer = (conversa: string | undefined) => !!conversa && conversa === abertaAgora() && document.visibilityState === "visible";
/** As mais recentes. Quantas são não vai na chave: ao pedir mais, a lista cresce no mesmo sítio, e os avisos da ligação continuam a acertar nela. */
export const pedidoConversas = (conta: Conta | null) => ({ queryKey: chavesChat(conta?.id).conversas, queryFn: ({ signal }: { signal: AbortSignal }) => obterConversas({ quantas: useChatStore.getState().quantas, aberta: abertaAgora() }, signal), enabled: pode(conta, "chat:conversar"), retry: false, staleTime: 60_000, meta: { discreto: true } });
/** Só a equipa de uma loja. Um particular nunca vê quem lá trabalha. */
export const pedidoPessoas = (conta: Conta | null) => ({ queryKey: chavesChat(conta?.id).pessoas, queryFn: ({ signal }: { signal: AbortSignal }) => obterPessoas(signal), enabled: pode(conta, "chat:usar"), retry: false, staleTime: 60_000, meta: { discreto: true } });

type Paginas = InfiniteData<PaginaMensagens, number | null>;
/** Muda o que está guardado. Se houver um pedido a meio, repete-o: a resposta dele já vinha sem esta novidade. */
function mudar<T>(cliente: QueryClient, queryKey: unknown[], f: (antes: T) => T) {
  const aPedir = cliente.isFetching({ queryKey, exact: true }) > 0;
  cliente.setQueryData<T>(queryKey, (antes) => (antes === undefined ? antes : f(antes)));
  if (aPedir) void cliente.invalidateQueries({ queryKey, exact: true });
}
export function aplicarMensagem(cliente: QueryClient, eu: string, m: Mensagem) {
  const chaves = chavesChat(eu);
  // Pode trazer as contas que faltavam numa consulta que esta pessoa já abriu.
  if (m.consulta?.id && m.autor !== eu) cliente.removeQueries({ queryKey: ["consulta", eu, m.consulta.id] });
  mudar<Paginas>(cliente, chaves.mensagens(m.conversa), (d) => ({ ...d, pages: juntarMensagem(d.pages, m) }));
  if (cliente.getQueryData<Conversa[]>(chaves.conversas)?.some((c) => c.id === m.conversa)) mudar<Conversa[]>(cliente, chaves.conversas, (l) => conversasCom(l, m, eu));
  else void cliente.invalidateQueries({ queryKey: chaves.conversas });
}
export const aplicarLida = (cliente: QueryClient, eu: string, conversa: string, pessoa: string, ate: number) =>
  mudar<Conversa[]>(cliente, chavesChat(eu).conversas, (l) => conversasLidas(l, conversa, pessoa, ate, eu));
const pedirSino = (cliente: QueryClient, eu: string) => void cliente.invalidateQueries({ queryKey: chaveSino(eu) });
export function aplicarApagada(cliente: QueryClient, eu: string, conversa: string, id: number) {
  mudar<Paginas>(cliente, chavesChat(eu).mensagens(conversa), (d) => ({ ...d, pages: tirarMensagem(d.pages, id) }));
  void cliente.invalidateQueries({ queryKey: chavesChat(eu).conversas });
  // A mensagem podia ser a que deixava ver uma consulta.
  void cliente.invalidateQueries({ queryKey: ["consulta", eu] });
}
/** Cancelada, reativada ou com outro nome: o cartão e o PDF mudam, e o servidor é que sabe o que se pode ver. */
function aplicarConsulta(cliente: QueryClient, eu: string, conversa: string) {
  for (const queryKey of [chavesChat(eu).mensagens(conversa), chavesChat(eu).conversas, ["consulta", eu], ["numero", eu]]) void cliente.invalidateQueries({ queryKey });
}

/** Um aviso novo. Se a função mudou, mudam também o menu e o que se pode ver. */
function aplicarAviso(cliente: QueryClient, eu: string, assunto: TipoAviso) {
  pedirSino(cliente, eu);
  if (assunto === "funcao") for (const queryKey of [PEDIDO_CONTA.queryKey, ["consulta", eu], chavesChat(eu).pessoas]) void cliente.invalidateQueries({ queryKey });
  if (assunto === "solicitacao-fase") void cliente.invalidateQueries({ queryKey: ["solicitacoes", eu] });
  if (assunto === "solicitacao-nova" || assunto === "pedido-atribuido" || assunto === "pedido-resposta" || assunto === "pedido-encerrado") acertarProcessos(cliente, eu);
  if (assunto === "convite-aceite") void cliente.invalidateQueries({ queryKey: ["loja", eu] });
}

export function aplicarEvento(cliente: QueryClient, eu: string, e: Evento) {
  const chaves = chavesChat(eu);
  // A própria mensagem pode chegar por aqui antes da resposta ao envio: sai da espera, para não se ver duas vezes.
  if (e.tipo === "mensagem") { tirarEnvio(e.mensagem.chave); pararDeEscrever(e.mensagem.conversa); aplicarMensagem(cliente, eu, e.mensagem); }
  else if (e.tipo === "apagada") { aplicarApagada(cliente, eu, e.conversa, e.id); pedirSino(cliente, eu); }
  else if (e.tipo === "consulta") aplicarConsulta(cliente, eu, e.conversa);
  else if (e.tipo === "lida") { aplicarLida(cliente, eu, e.conversa, e.pessoa, e.ate); if (e.pessoa === eu) pedirSino(cliente, eu); }
  else if (e.tipo === "notificacao") { if (!aLer(e.conversa)) aplicarAviso(cliente, eu, e.assunto); }
  else if (e.tipo === "processo" || e.tipo === "quadro") acertarProcessos(cliente, eu);
  else if (e.tipo === "escrever") mostrarQueEscreve(e.conversa, e.pessoa);
  else if (e.tipo === "presenca") {
    const pessoas = cliente.getQueryData<Pessoa[]>(chaves.pessoas), ligadas = new Set(e.ligadas);
    // Entrou alguém que esta lista ainda não tem.
    if (pessoas && e.ligadas.some((id) => !pessoas.some((p) => p.id === id))) void cliente.invalidateQueries({ queryKey: chaves.pessoas });
    mudar<Pessoa[]>(cliente, chaves.pessoas, (l) => l.map((p) => ({ ...p, ligada: ligadas.has(p.id) })));
  } else if (e.tipo === "conversas") { void cliente.invalidateQueries({ queryKey: chaves.conversas }); void cliente.invalidateQueries({ queryKey: chaves.pessoas }); }
}

/** Mantém o chat ligado enquanto se está no painel. Só se usa na Moldura: uma ligação para todas as páginas. */
export function useLigacaoChat(ativa: boolean) {
  const cliente = useQueryClient();
  const { conta } = useConta();
  const eu = ativa && conta && pode(conta, "chat:conversar") ? conta.id : null;
  useEffect(() => {
    if (!eu) return;
    let relogio: ReturnType<typeof setTimeout> | undefined;
    abrirChat(eu);
    const fechar = abrirLigacao({
      // O que chegou enquanto não havia ligação está no servidor.
      ligou: () => { mudarLigada(true); void cliente.invalidateQueries({ queryKey: chavesChat(eu).tudo }); void cliente.invalidateQueries({ queryKey: chaveSino(eu) }); void cliente.invalidateQueries({ queryKey: chaveProcessos(eu) }); void cliente.invalidateQueries({ queryKey: ["solicitacoes", eu] }); },
      desligou: () => mudarLigada(false),
      recebeu: (e) => aplicarEvento(cliente, eu, e),
      // Perdeu o acesso, ou saiu noutra janela. Quem acabou de sair nesta já não está aqui quando o relógio toca.
      semAcesso: () => { relogio = setTimeout(() => { void cliente.invalidateQueries({ queryKey: PEDIDO_CONTA.queryKey }); }, 2000); },
    });
    return () => { clearTimeout(relogio); fechar(); mudarLigada(false); };
  }, [eu, cliente]);
}

/** Quantas mensagens faltam ler, para o menu. */
export const usePorLer = () => totalPorLer(useQuery(pedidoConversas(useConta().conta)).data);
