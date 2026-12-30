"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo } from "react";
import { avaliacaoPara, montarPedido, montarSimulacao, opcoesPessoas } from "@/lib/pedidos";
import { pode } from "@/lib/permissoes";
import { linkSolicitacao } from "@/lib/solicitacoes";
import { mudarNoEndereco } from "@/lib/endereco";
import { obterEquipa } from "@/services/loja.service";
import { aceitarPedido, atribuirPedido, desistirPedido, listarPorAvaliar, obterPedido, responderPedido, usarSimulacao } from "@/services/pedido.service";
import { adiarSimulacao, avisarPedidos, confirmarDesistir, escolherResponsavel, marcarAceite, usePedidosStore } from "@/stores/pedidos.store";
import type { AvisoPedidos, PedidoAberto, RespostaPedido } from "@/types/pedido.types";
import type { Operacao } from "@/types/simulacao.types";
import { chaveProcessos } from "./useColunas";
import { enderecoConversa } from "./useChat";
import { useConta } from "./useConta";
import { chaveConsultas } from "./useConsultaGuardada";

export const chavePedidos = (conta: string | undefined) => ["pedidos", conta];
/** O pedido aberto fica no endereço, para as notificações e os emails o abrirem. */
export const abrirPedido = (id: string) => mudarNoEndereco({ pedido: id }, true);
export const fecharPedido = () => mudarNoEndereco({ pedido: null });

/** Um pedido de cliente. Só vem o contacto se a loja o estiver a tratar. */
export function usePedido(id: string | null) {
  const { conta } = useConta();
  return useQuery({ queryKey: [...chavePedidos(conta?.id), "um", id], queryFn: ({ signal }) => obterPedido(id!, signal), enabled: !!id && pode(conta, "solicitacoes:atender"), retry: false, meta: { discreto: true } });
}
function useMudarPedido<T>(fazer: (v: T) => Promise<unknown>, { aviso, fica = false, depois }: { aviso: (v: T) => AvisoPedidos; /** A janela continua aberta. */ fica?: boolean; depois?: (v: T) => void }) {
  const cliente = useQueryClient(), { conta } = useConta();
  // O quadro e as listas de consultas também mostram a que pedido cada uma responde.
  const atualizar = () => Promise.all([chavePedidos(conta?.id), chaveProcessos(conta?.id), chaveConsultas(conta?.id), ["consulta", conta?.id]].map((queryKey) => cliente.invalidateQueries({ queryKey })));
  return useMutation({
    mutationFn: fazer, meta: { discreto: true }, onError: () => { void atualizar(); },
    onSuccess: async (_, v) => { if (!fica) fecharPedido(); depois?.(v); avisarPedidos(aviso(v)); await atualizar(); },
  });
}
export const useResponder = () => useMudarPedido(({ id, estado }: { id: string; estado: RespostaPedido }) => responderPedido({ id, estado }), { aviso: ({ id, estado }) => (estado === "ignorada" ? { texto: "Pedido retirado da lista. O cliente não é avisado.", desfazer: id } : { texto: "O pedido voltou à lista." }) });
/** A loja responde ao cliente com uma das simulações que fez. */
const useUsar = () => useMudarPedido(usarSimulacao, { aviso: () => ({ texto: "Resposta iniciada. O cliente já sabe que a sua loja está a tratar do pedido." }), fica: true });

/** O pedido do endereço: veio da lista, do mapa, do quadro ou de uma notificação. */
export function usePedidoAberto() {
  const { conta } = useConta(), id = useSearchParams().get("pedido"), gere = pode(conta, "solicitacoes:gerir"), { responsavel, aDesistir, aceite } = usePedidosStore();
  const { data, error } = usePedido(id), equipa = useQuery({ queryKey: ["loja", conta?.id, "equipa"], queryFn: ({ signal }) => obterEquipa(signal), enabled: !!id && gere, retry: false, meta: { discreto: true } });
  const responder = useResponder();
  const aceitar = useMudarPedido(aceitarPedido, { aviso: () => ({ texto: "Pedido aceite. O cliente já sabe que a sua loja vai tratar dele." }), fica: true, depois: ({ id: qual }) => marcarAceite(qual) }), usar = useUsar();
  const atribuir = useMudarPedido(atribuirPedido, { aviso: () => ({ texto: "O pedido passou para outra pessoa, que já foi avisada." }) });
  const desistir = useMudarPedido(desistirPedido, { aviso: () => ({ texto: "A loja deixou de tratar o pedido. O cliente foi avisado." }) });
  const envios = [responder, aceitar, atribuir, desistir, usar], ocupado = envios.some((e) => e.isPending), repor = () => { for (const e of envios) e.reset(); };
  // Cada pedido começa sem nada escolhido.
  useEffect(() => { escolherResponsavel(null); confirmarDesistir(false); marcarAceite(null); }, [id]);
  const pedido = useMemo(() => (data ? montarPedido(data, new Date()) : null), [data]), a = data?.atendimento, atual = a?.responsavel?.id ?? null, escolhido = responsavel ?? (a ? atual : conta?.id) ?? "", trata = !!a && atual === conta?.id, fazer = (f: () => void) => () => { if (!ocupado) { repor(); f(); } };
  // Simular não compromete a loja: antes de aceitar, faz-se quem gere; depois, só quem trata do pedido.
  const podeSimular = !!data && !a?.consulta && (data.estado === "enviada" ? gere : trata);
  return {
    aberto: !!id, pedido, /** Acabou de se aceitar: pergunta-se o que fazer a seguir. */ acabouDeAceitar: !!a && aceite === id, trata, contacto: data?.contacto ?? null, erro: data ? null : error?.message ?? null, falha: envios.find((e) => e.error)?.error?.message ?? null, ocupado, fechar: () => { repor(); fecharPedido(); },
    /** Quem gere escolhe quem trata. */
    quem: gere && data?.estado !== "ignorada" ? { valor: escolhido, opcoes: opcoesPessoas(equipa.data?.colaboradores ?? [], conta, a?.responsavel ?? null), mudar: escolherResponsavel } : null,
    responder: !a && id && data ? fazer(() => responder.mutate({ id, estado: data.estado === "ignorada" ? "enviada" : "ignorada" })) : null,
    aceitar: !a && gere && id && data?.estado === "enviada" ? fazer(() => aceitar.mutate({ id, responsavel: escolhido })) : null,
    atribuir: a && gere && id && escolhido && escolhido !== atual ? fazer(() => atribuir.mutate({ id, responsavel: escolhido })) : null, /** Já há uma consulta de quem o tratava. */ comConsulta: !!a?.consulta,
    simular: podeSimular ? avaliacaoPara(data) : null, simulacoes: useMemo(() => { const agora = new Date(); return podeSimular ? data.simulacoes.map((s) => montarSimulacao(s, data, agora)) : []; }, [data, podeSimular]),
    usar: (consulta: string) => { if (id) fazer(() => usar.mutate({ id, consulta }))(); },
    /** A consulta com que a loja respondeu. */ consulta: data && a?.consulta ? avaliacaoPara(data, a.consulta) : null,
    conversa: a?.conversa ? enderecoConversa(a.conversa) : null,
    desistir: a && id ? { aConfirmar: aDesistir, pedir: () => confirmarDesistir(true), voltar: () => confirmarDesistir(false), confirmar: fazer(() => desistir.mutate(id)) } : null,
  };
}

/** Os que a loja aceitou e ainda esperam pela consulta, por cima do quadro. */
export function usePorAvaliar() {
  const { conta } = useConta(), aviso = usePedidosStore((s) => s.aviso), gere = pode(conta, "solicitacoes:gerir");
  const { data } = useQuery({ queryKey: [...chavePedidos(conta?.id), "por-avaliar"], queryFn: ({ signal }) => listarPorAvaliar(signal), enabled: pode(conta, "solicitacoes:atender"), retry: false, refetchOnWindowFocus: true, meta: { discreto: true } });
  useEffect(() => () => avisarPedidos(null), []);
  const linhas = useMemo(() => { const agora = new Date(); return (data ?? []).map((p) => montarPedido(p, agora)); }, [data]);
  return { aviso: aviso?.texto ?? null, linhas: linhas.map((p) => ({ ...p, quem: gere ? p.responsavel : null, abrir: () => abrirPedido(p.id) })) };
}

/** O pedido de que a consulta é uma simulação ou a resposta: vem no endereço, de passo em passo, ou com a simulação que se abriu. */
export function usePedidoDaConsulta(operacao: Operacao, daConsulta?: string) {
  const { aCarregar: semConta } = useConta(), noEndereco = useSearchParams().get("pedido"), id = noEndereco ?? daConsulta ?? null, { data, error, isPending, isLoading } = usePedido(id);
  // Se o endereço não bater certo com o pedido, vale o que está escrito no endereço.
  const p = data && data.operacao !== operacao && data.estado !== "ignorada" ? data : null;
  // Enquanto não se sabe de quem é a sessão, o pedido ainda nem começou a vir.
  return { pedido: p, aCarregar: isLoading || (!!id && semConta), vista: p ? { ...montarPedido(p, new Date()), cliente: p.contacto?.nome ?? p.nome } : null, erro: noEndereco && !p && !isPending ? error?.message ?? "Este pedido já não está disponível." : null };
}

/** No resultado: se esta consulta é uma simulação, pergunta-se se a loja quer responder com ela. */
export function useSimulacao(pedido: PedidoAberto | null, consulta: string | null) {
  const usar = useUsar(), adiada = usePedidosStore((s) => s.adiada), { conta } = useConta();
  useEffect(() => () => adiarSimulacao(null), []);
  if (!pedido || !consulta || !pedido.simulacoes.some((s) => s.id === consulta)) return null;
  return {
    adiada: adiada === consulta, adiar: () => adiarSimulacao(consulta), retomar: () => adiarSimulacao(null), porAceitar: !pedido.atendimento, aEnviar: usar.isPending, erro: usar.error?.message ?? null,
    usar: () => { if (!usar.isPending) usar.mutate({ id: pedido.id, consulta }); },
    voltar: pode(conta, "solicitacoes:gerir") ? linkSolicitacao(pedido.id) : `/painel/quadro?pedido=${pedido.id}`,
  };
}
