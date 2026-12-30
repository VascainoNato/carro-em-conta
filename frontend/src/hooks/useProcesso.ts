"use client";

import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { formatarEuros } from "@/lib/formatar";
import { pode } from "@/lib/permissoes";
import { montarPontos, textoPreco } from "@/lib/preco";
import { decisoesDe, estadoDe, montarCartao, montarEvento, nomeDaAcao } from "@/lib/processos";
import { agirNoProcesso, obterProcesso } from "@/services/processo.service";
import { abrirJanelaProcesso, abrirJanelaProposta, avisarQuadro, semJanela, useQuadroStore } from "@/stores/quadro.store";
import type { Acao, DetalheProcesso, PedidoAcao } from "@/types/processo.types";
import { chaveProcessos, useColunas } from "./useColunas";
import { mensagemDe } from "./useCodigo";
import { useConta } from "./useConta";
import { chaveConsultas } from "./useConsultaGuardada";
import { montarConsulta } from "./useConsultas";

export const chaveDetalhe = (contaId: string | undefined, id: string | null) => [...chaveProcessos(contaId), "um", id];
/** O estado também aparece nas listas de consultas. */
export function acertarProcessos(cliente: QueryClient, contaId: string | undefined) {
  for (const queryKey of [chaveProcessos(contaId), chaveConsultas(contaId), ["loja", contaId, "consultas"], ["loja", contaId, "desempenho"], ["pedidos", contaId]]) void cliente.invalidateQueries({ queryKey });
}

export function useDetalhe(id: string | null) {
  const { conta } = useConta();
  return useQuery({ queryKey: chaveDetalhe(conta?.id, id), queryFn: ({ signal }) => obterProcesso(id!, signal), enabled: id !== null && pode(conta, "processos:usar"), retry: false, meta: { discreto: true } });
}

const AVISOS: Record<Exclude<Acao, "mover">, string> = {
  pedir: "Avaliação pedida. O gerente recebe um aviso.", devolver: "Alterações pedidas. Quem fez a consulta recebe um aviso.", aceitar: "Alterações aceites. A consulta ficou aprovada.", aprovar: "Consulta aprovada. Quem a fez recebe um aviso.", recusar: "Consulta recusada. Quem a fez recebe um aviso.",
  propor: "A consulta passou a proposta. Nada foi enviado ao cliente.", fechar: "Negócio feito.", perder: "Negócio perdido. O motivo ficou registado.",
};
/** Envia uma ação. Se outra pessoa mudou a consulta entretanto, o ecrã atualiza-se e diz-se porquê. */
export function useAgir() {
  const cliente = useQueryClient(), contaId = useConta().conta?.id, { colunas } = useColunas();
  const envio = useMutation({
    mutationFn: ({ id, ...pedido }: PedidoAcao & { id: string }) => agirNoProcesso(id, pedido), meta: { discreto: true },
    onMutate: () => avisarQuadro(null),
    onSuccess: (d, { id, acao, coluna }) => { cliente.setQueryData<DetalheProcesso>(chaveDetalhe(contaId, id), d); abrirJanelaProcesso(null); avisarQuadro(acao === "mover" ? `A consulta passou para ${colunas.find((c) => c.id === coluna)?.nome ?? "outra coluna"}.` : AVISOS[acao]); },
    onSettled: () => acertarProcessos(cliente, contaId),
  });
  /** Só para quando a pessoa já escolheu o destino, ao arrastar ou com "Mover para". Faz logo o que não precisa de mais nada; para o resto, abre a janela. */
  const pedir = (id: string, versao: number, acoes: Acao[], coluna?: string) => { if (envio.isPending) return; envio.reset(); if (semJanela(acoes)) envio.mutate({ id, versao, acao: acoes[0], ...(coluna && { coluna }) }); else abrirJanelaProcesso({ id, acoes }); };
  return { pedir, enviar: envio.mutate, reporErro: envio.reset, aEnviar: envio.isPending, erro: envio.error, mensagem: mensagemDe(envio.error) };
}

/** O estado de uma consulta, por cima do resultado. Null para quem não está numa loja, ou se a consulta não for dela. */
export function useProcesso(id: string | null) {
  const { data, dataUpdatedAt } = useDetalhe(id), { aEnviar, mensagem } = useAgir(), aviso = useQuadroStore((s) => s.aviso), { colunas } = useColunas();
  useEffect(() => () => { avisarQuadro(null); abrirJanelaProcesso(null); abrirJanelaProposta(null); }, []);
  if (!data || !id) return null;
  const agora = new Date(dataUpdatedAt), { processo: p, valorInicial } = data, vista = montarConsulta(data.consulta, agora), c = montarCartao(data, vista, agora, colunas);
  const valor = "valor" in data.consulta ? data.consulta.valor : null, abrir = (acoes: Acao[]) => { if (!aEnviar) abrirJanelaProcesso({ id, acoes }); }, decisoes = decisoesDe(p.acoes), devolvida = p.estado === "alteracoes" ? data.eventos.find((e) => e.acao === "devolver") : undefined,
    // Quem fez a consulta e também decide na loja dá-a por perdida: recusar é para as dos outros.
    outras = p.acoes.filter((a) => !decisoes.includes(a) && !(devolvida && (a === "aceitar" || a === "pedir")) && !(a === "recusar" && data.propria && p.acoes.includes("perder")));
  return {
    id, estado: estadoDe(p.estado, p.passo), autor: data.propria ? null : c.autor, desde: p.estado === "consulta" ? null : c.quando, notas: c.notas, desfecho: c.desfecho?.mensagem ?? null, aEnviar, erro: mensagem, aviso,
    /** O que quem fez a consulta quer apresentar, enquanto se decide. */ indicado: p.posicao && ["avaliacao", "alteracoes"].includes(p.estado) ? textoPreco(p.posicao) : null,
    /** O que o gerente pediu, ponto a ponto. Os pedidos antigos só têm a mensagem. */
    pedido: devolvida ? {
      quem: devolvida.quem ?? "O gerente", mensagem: devolvida.mensagem, pontos: p.pedido ? montarPontos(p.pedido, devolvida.dados.agora ?? { preco: p.posicao, contas: data.contas }) : [],
      aceitar: p.acoes.includes("aceitar") ? () => abrir(["aceitar"]) : null, ajustar: p.acoes.includes("pedir") ? () => abrir(["pedir"]) : null,
    } : null,
    /** O preço corrigido ou aprovado, quando já não é o que o resultado mostra. */
    novo: valor !== null && (valor !== valorInicial || data.proposta.aprovado?.de) ? { rotulo: `${data.proposta.aprovado?.de ? "Preço a apresentar" : vista.rotulo}${p.aprovada ? ", aprovado" : ", corrigido"}`, valor: data.proposta.aprovado?.de ? textoPreco(data.proposta.aprovado) : formatarEuros(valor), antes: valorInicial === null || valor === valorInicial ? null : formatarEuros(valorInicial) } : null,
    /** À vista: a decisão do gerente ou o fim do negócio. */ decisoes: decisoes.map((acao) => ({ acao, nome: nomeDaAcao(acao, p.estado), fazer: () => abrir([acao]) })), /** O resto, numa janela que diz o que cada escolha faz. */ mudar: outras.length ? { nome: outras.length === 1 && outras[0] !== "mover" ? nomeDaAcao(outras[0], p.estado) : "Mudar estado", acao: outras.length === 1 && outras[0] !== "mover" ? outras[0] : null, fazer: () => abrir(outras) } : null,
    /** Preparar uma proposta ao cliente, ou o que falta para a poder enviar. */ propor: data.proposta.pode === "sim" ? () => abrirJanelaProposta(id) : null, faltaAprovar: data.proposta.pode === "por-aprovar", numero: data.consulta.numero, eventos: data.eventos.map((e) => montarEvento(e, agora)),
  };
}
