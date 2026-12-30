"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useEffectEvent, useMemo } from "react";
import { z } from "zod";
import { COLUNAS, dadosQueSeguem, linkMeuPedido, linkSolicitacao, montarCartaoPedido, montarSolicitacao, opcoesOnde, primeiraMensagem, textoAlcance, zonasDe } from "@/lib/solicitacoes";
import { lerFiltros } from "@/lib/filtrosSolicitacoes";
import { pode } from "@/lib/permissoes";
import { regras, validar, type Erros } from "@/lib/regras";
import { listarSolicitacoes, manterSolicitacao, mudarSolicitacao, obterAlcance, obterOpcoes, obterQuadroPedidos, pedirPropostas, responderAoStand } from "@/services/solicitacao.service";
import { useAcoes, useFormulario } from "@/stores/formulario.store";
import { abrirPedido, alternarZona, avisarSolicitacoes, confirmarEnvio, escolherOnde, filtrarQuadro, pedirEncerrar, pedirResposta, reporSolicitacoes, SEM_FILTROS, useSolicitacaoStore, verColunaPedidos } from "@/stores/solicitacao.store";
import type { EntradaAvaliacao } from "@/types/avaliacao.types";
import type { Conta } from "@/types/conta.types";
import type { CampoTexto } from "@/types/ecra.types";
import type { ColunaPedidos, EstadoSolicitacao, RespostaCliente } from "@/types/solicitacao.types";
import { enderecoConversa } from "./useChat";
import { useConta } from "./useConta";
import { usePaginacao, useRecuarPagina } from "./usePaginacao";
import { usePreferencias } from "./usePreferencias";

export const chaveSolicitacoes = (conta: string | undefined) => ["solicitacoes", conta];

const chaveOpcoes = (conta: string | undefined, consulta: string | null) => [...chaveSolicitacoes(conta), "opcoes", consulta];
function useOpcoes(consulta: string | null) {
  const { conta } = useConta();
  return useQuery({ queryKey: chaveOpcoes(conta?.id, consulta), queryFn: ({ signal }) => obterOpcoes(consulta!, signal), enabled: !!consulta && pode(conta, "solicitacoes:fazer"), retry: false, staleTime: 60_000, meta: { discreto: true } }).data;
}
/** O pedido de propostas de uma consulta: o que já se fez, ou se se pode fazer. Null quando não se aplica, como numa conta de loja. */
export function usePropostasDaConsulta(consulta: string | null) {
  const data = useOpcoes(consulta);
  if (!data) return null;
  if (!data.solicitacao) return data.pode || data.faltaIntencao ? { feita: null } : null;
  const s = montarSolicitacao(data.solicitacao, new Date());
  return { feita: { stands: s.stands, estado: s.estado, href: linkSolicitacao(s.id) } };
}
/** O botão e a janela para pedir propostas a stands. Null quando não se aplica, ou se já se pediram. */
export function usePedirPropostas(consulta: string | null, entrada: EntradaAvaliacao | null) {
  const cliente = useQueryClient(), { conta } = useConta(), s = useSolicitacaoStore(), data = useOpcoes(consulta);
  const zonas = data && zonasDe(s.onde, data.zona, s.zonas);
  const alcance = useQuery({ queryKey: [...chaveSolicitacoes(conta?.id), "alcance", zonas], queryFn: ({ signal }) => obterAlcance(zonas ?? null, signal), enabled: s.aberta && !!data?.pode && zonas !== undefined, placeholderData: keepPreviousData, retry: false, staleTime: 60_000, meta: { discreto: true } });
  const envio = useMutation({ mutationFn: pedirPropostas, meta: { discreto: true }, onSuccess: () => { reporSolicitacoes(); void cliente.invalidateQueries({ queryKey: chaveSolicitacoes(conta?.id) }); } }), { reset } = envio;
  useEffect(() => reporSolicitacoes, []);
  if (!conta || !entrada || !consulta || !data || data.solicitacao || (!data.pode && !data.faltaIntencao)) return null;
  return {
    faltaIntencao: data.faltaIntencao, aberta: s.aberta, abrir: abrirPedido, fechar: () => { reset(); reporSolicitacoes(); },
    onde: s.onde, opcoes: opcoesOnde(data.zona), escolherOnde, distritos: s.onde === "escolher" ? data.zonas.map((valor) => ({ valor, rotulo: valor })) : null, escolhidos: s.zonas, alternar: alternarZona,
    alcance: zonas === undefined ? "Escolha pelo menos um distrito." : alcance.data ? textoAlcance(alcance.data.stands) : alcance.error ? "Não foi possível contar os stands. Pode enviar na mesma." : "A contar os stands…",
    marca: entrada.marca, semModelo: entrada.modelo === null, seguem: dadosQueSeguem(conta, entrada, data.prazo), contacto: { nome: conta.nome, email: conta.email }, confirmo: s.confirmo, confirmar: confirmarEnvio,
    podeEnviar: s.confirmo && zonas !== undefined && !envio.isPending, aEnviar: envio.isPending, erro: envio.error?.message ?? null,
    enviar: () => { if (s.confirmo && zonas !== undefined && !envio.isPending) envio.mutate({ consulta, zonas }); },
  };
}

const FEITO: Record<EstadoSolicitacao, string> = { aberta: "Solicitação retomada.", pausada: "Solicitação pausada. Os stands deixam de a ver até a retomar.", encerrada: "Solicitação encerrada." };
function useMudar() {
  const cliente = useQueryClient(), { conta } = useConta(), atualizar = () => cliente.invalidateQueries({ queryKey: chaveSolicitacoes(conta?.id) });
  return useMutation({ mutationFn: mudarSolicitacao, meta: { discreto: true }, onSuccess: async (_, { estado }) => { await atualizar(); pedirEncerrar(null); avisarSolicitacoes(FEITO[estado]); }, onError: () => { void atualizar(); } });
}
/** O histórico dos pedidos desta pessoa, com os que decorrem primeiro. O endereço diz qual destacar, quando se chega de um aviso. */
export function useSolicitacoes() {
  const cliente = useQueryClient(), { conta } = useConta(), aviso = useSolicitacaoStore((s) => s.aviso), endereco = useSearchParams(), destaque = endereco.get("pedido"), filtros = lerFiltros(endereco), { pagina, porPagina, mudarPagina, mudarPorPagina } = usePaginacao("solicitacoes", JSON.stringify(filtros));
  const { data, error, refetch, isPlaceholderData } = useQuery({ queryKey: [...chaveSolicitacoes(conta?.id), "lista", filtros, pagina, porPagina], queryFn: ({ signal }) => listarSolicitacoes({ ...filtros, pagina, porPagina }, signal), enabled: pode(conta, "solicitacoes:fazer"), placeholderData: keepPreviousData, retry: false, meta: { discreto: true } });
  const mudar = useMudar(), manter = useMutation({ mutationFn: manterSolicitacao, meta: { discreto: true }, onSuccess: async () => { await cliente.invalidateQueries({ queryKey: chaveSolicitacoes(conta?.id) }); avisarSolicitacoes("A solicitação continua aberta."); } });
  useRecuarPagina(pagina, data?.paginas, mudarPagina);
  useEffect(() => reporSolicitacoes, []);
  const linhas = useMemo(() => { const agora = new Date(); return data?.itens.map((s) => montarSolicitacao(s, agora)) ?? null; }, [data]), ocupado = mudar.isPending || manter.isPending;
  return {
    aviso, ocupado, filtros, comFiltros: Object.keys(filtros).length > 0, aMudar: isPlaceholderData, erro: data ? null : error?.message ?? null, falha: (mudar.error ?? manter.error)?.message ?? null, repetir: () => { void refetch(); },
    paginacao: { pagina, paginas: data?.paginas ?? 1, total: data?.total ?? 0, porPagina, mudarPagina, mudarPorPagina },
    linhas: linhas?.map((s) => ({ ...s, destacada: s.id === destaque, mudar: () => { if (s.mudarPara && !ocupado) mudar.mutate({ id: s.id, estado: s.mudarPara }); }, manter: () => { if (!ocupado) manter.mutate(s.id); }, encerrar: () => pedirEncerrar({ id: s.id, nome: s.nome }) })) ?? null,
  };
}
export function useEncerrar() {
  const alvo = useSolicitacaoStore((s) => s.aEncerrar), { mutate, isPending, error, reset } = useMudar();
  return { aberta: !!alvo, nome: alvo?.nome ?? "", negocio: !!alvo?.negocio, aEncerrar: isPending, erro: error?.message ?? null, encerrar: () => { if (alvo && !isPending) mutate({ id: alvo.id, estado: "encerrada" }); }, fechar: () => { reset(); pedirEncerrar(null); } };
}

const RESPONDIDO: Record<Exclude<RespostaCliente, "falar">, string> = { recusar: "O stand já sabe que não tem interesse.", confirmar: "Negócio confirmado.", "ainda-nao": "O stand já sabe que o negócio ainda não está feito. A conversa continua." };
interface Escrito { mensagem: string }
const VAZIO: Escrito = { mensagem: "" }, SEM_ERROS: Erros<Escrito> = {}, FALAR = z.object({ mensagem: regras.texto(1, 1000, "Escreva uma mensagem para o stand.") });
/** Responder a um stand. Falar abre a conversa, com uma primeira mensagem que se pode mudar; confirmar o negócio pergunta, a seguir, pelos outros stands. */
export function useResponderStand() {
  const cliente = useQueryClient(), router = useRouter(), { conta } = useConta(), alvo = useSolicitacaoStore((s) => s.aResponder), { loja, escrito, erros, setEscrito, setErros, falhar, limpar } = useFormulario(VAZIO, SEM_ERROS);
  const falar = alvo?.resposta === "falar", comecar = useEffectEvent(() => { limpar(); if (alvo) setEscrito({ mensagem: primeiraMensagem(alvo) }); });
  useEffect(() => { if (falar) comecar(); }, [falar, alvo?.atendimento]);
  const { mutate, isPending, error, reset } = useMutation({
    mutationFn: responderAoStand, meta: { discreto: true },
    onSuccess: async (s, { atendimento, resposta }) => {
      const conversa = s.respostas.find((r) => r.id === atendimento)?.conversa;
      await cliente.invalidateQueries({ queryKey: chaveSolicitacoes(conta?.id) });
      pedirResposta(null);
      if (resposta === "falar") { if (conversa) router.push(enderecoConversa(conversa)); return; }
      if (resposta === "confirmar" && s.estado !== "encerrada") pedirEncerrar({ id: s.id, nome: montarSolicitacao(s, new Date()).nome, negocio: true });
      avisarSolicitacoes(RESPONDIDO[resposta]);
    },
    onError: () => { void cliente.invalidateQueries({ queryKey: chaveSolicitacoes(conta?.id) }); },
  });
  function enviar() {
    if (!alvo || isPending) return;
    if (!falar) return mutate(alvo);
    const { dados, erros: e } = validar(FALAR, escrito);
    if (dados) mutate({ ...alvo, ...dados }); else falhar(e);
  }
  useAcoes(loja, { alterar: (campo, valor) => { setEscrito({ [campo as "mensagem"]: valor }); setErros(SEM_ERROS); }, avancar: enviar });
  const campo: CampoTexto | null = falar ? { id: "mensagem", rotulo: "A sua primeira mensagem", valor: escrito.mensagem, area: true, erro: erros.mensagem, ajuda: "Pode mudar o texto antes de o enviar." } : null;
  return { alvo, loja, campo, aEnviar: isPending, erro: error?.message ?? null, enviar, fechar: () => { reset(); pedirResposta(null); } };
}

const pedidoQuadro = (conta: Conta | null | undefined, filtros = SEM_FILTROS) => ({ queryKey: [...chaveSolicitacoes(conta?.id), "quadro", filtros], queryFn: ({ signal }: { signal: AbortSignal }) => obterQuadroPedidos(filtros, signal), enabled: pode(conta, "solicitacoes:fazer"), retry: false, refetchOnWindowFocus: true, meta: { discreto: true } });

/** No painel vêm primeiro os que esperam por uma resposta da pessoa. Os terminados ficam só no quadro. */
const NO_PAINEL: ColunaPedidos[] = ["proposta", "conversa", "avaliacao", "espera"], QUANTOS = 3;
/** Os pedidos a decorrer, para o painel. Null enquanto não se sabe, ou quando não há nada a mostrar: numa conta de loja, ou se a pessoa não quer pedir propostas. */
export function usePedidosPainel() {
  const { conta } = useConta(), { data, dataUpdatedAt } = useQuery(pedidoQuadro(conta)), { stands } = usePreferencias();
  if (!data) return null;
  const agora = new Date(dataUpdatedAt), todos = NO_PAINEL.flatMap((id) => data.colunas.find((c) => c.id === id)?.cartoes ?? []);
  if (!todos.length && stands?.valor !== "perguntar") return null;
  return { total: todos.length, linhas: todos.slice(0, QUANTOS).map((c) => { const p = montarCartaoPedido(c, agora); return { ...p, href: linkMeuPedido(p.solicitacao) }; }) };
}

/** Na página de uma proposta: o que a pessoa que a pediu pode responder ao stand. Null para todos os outros, e nas propostas que já foram substituídas por outra. */
export function useRespostaDaProposta(codigo: string) {
  const { conta } = useConta(), { data, dataUpdatedAt } = useQuery(pedidoQuadro(conta)), aviso = useSolicitacaoStore((s) => s.aviso);
  useEffect(() => reporSolicitacoes, []);
  const c = data?.colunas.flatMap((x) => x.cartoes).find((x) => x.resposta?.proposta?.codigo === codigo), p = c && montarCartaoPedido(c, new Date(dataUpdatedAt));
  return { semSessao: conta === null, aviso, meu: p?.resposta ? { solicitacao: p.solicitacao, nome: p.nome, operacao: p.operacao, resposta: { ...p.resposta, /** Já está aberta. */ proposta: null } } : null };
}
/** O quadro dos pedidos: um cartão por cada stand que respondeu. Não se arrasta, porque quem muda a fase é o que cada um faz. */
export function useMeusPedidos() {
  const { conta } = useConta(), { aviso, coluna, filtros } = useSolicitacaoStore(), comFiltros = !!(filtros.operacao || filtros.dias), destaque = useSearchParams().get("pedido");
  const { data, dataUpdatedAt, error, refetch, isPlaceholderData } = useQuery({ ...pedidoQuadro(conta, filtros), placeholderData: keepPreviousData });
  useEffect(() => reporSolicitacoes, []);
  const colunas = useMemo(() => { const agora = new Date(dataUpdatedAt); return data?.colunas.map((c) => ({ id: c.id, ...COLUNAS[c.id], cartoes: c.cartoes.map((x) => montarCartaoPedido(x, agora)) })) ?? null; }, [data, dataUpdatedAt]);
  const comDestaque = colunas?.find((c) => c.cartoes.some((x) => x.solicitacao === destaque)), comPedidos = colunas?.find((c) => c.cartoes.length);
  return {
    aviso, erro: data ? null : error?.message ?? null, repetir: () => { void refetch(); }, destaque, colunas, aMudar: isPlaceholderData, filtros, filtrar: filtrarQuadro,
    /** Sem nenhum pedido: ainda não fez o primeiro, ou os filtros escondem-nos. */ vazio: !colunas || comPedidos ? null : comFiltros ? "filtros" as const : "primeiro" as const, limpar: () => filtrarQuadro(SEM_FILTROS),
    aVer: coluna ?? comDestaque?.id ?? comPedidos?.id ?? "espera", verColuna: verColunaPedidos,
  };
}
