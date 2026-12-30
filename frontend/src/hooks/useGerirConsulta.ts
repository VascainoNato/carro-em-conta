"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { z } from "zod";
import { formatarData, formatarQuando, plural } from "@/lib/formatar";
import type { PaginaDe } from "@/lib/http";
import { pode } from "@/lib/permissoes";
import { regras, validar } from "@/lib/regras";
import { cancelarConsulta, obterAcessos, obterCanceladas, reativarConsulta, renomearConsulta, retirarAcesso } from "@/services/consulta.service";
import { revogarLink } from "@/services/partilha.service";
import { avisarConsultas, gerirConsulta, tirarLinha, usePainelStore } from "@/stores/painel.store";
import type { AcessosConsulta, Consulta, JanelaConsulta } from "@/types/consulta.types";
import { mensagemDe } from "./useCodigo";
import { useConta } from "./useConta";
import { acertarConsultas, chaveConsultas, COMUM_CONSULTAS, pedidoResumo } from "./useConsultaGuardada";
import { montarCancelada, montarConsulta } from "./useConsultas";
import { usePaginacao, usePaginaLocal, useRecuarPagina } from "./usePaginacao";

/** O tempo de a linha sair da lista (ver "consulta" em globals.css). */
const SAIDA = 250;
export const NOME_MAXIMO = 60;
const ESQUEMA = z.object({ nome: regras.textoOpcional(NOME_MAXIMO) });
const chaveAcessos = (contaId: string | undefined, id: string) => ["acessos", contaId, id];
const juntar = (partes: string[]) => new Intl.ListFormat("pt-PT").format(partes);
/** Muda as linhas de todas as páginas já vistas, para se ver logo a diferença. A seguir, a API acerta as páginas e as contagens. */
const mudarListas = (cliente: QueryClient, contaId: string | undefined, mudar: (linhas: Consulta[]) => Consulta[]) =>
  cliente.setQueriesData<PaginaDe<Consulta>>({ queryKey: [...chaveConsultas(contaId), "lista"] }, (antes) => antes && { ...antes, itens: mudar(antes.itens) });

/** Que janela está aberta, e sobre que consulta. Cada lista só mostra as que abriu. */
export function useGerirConsulta() {
  const lista = useId(), gerir = usePainelStore((s) => s.gerir), aberta = gerir?.lista === lista ? gerir : null;
  return { abrir: (janela: JanelaConsulta, consulta: Consulta) => gerirConsulta({ janela, consulta, lista }), fechar: () => gerirConsulta(null), janela: aberta?.janela ?? null, consulta: aberta?.consulta ?? null };
}

export function useRenomearConsulta(c: Consulta, fechar: () => void) {
  const cliente = useQueryClient(), contaId = useConta().conta?.id;
  const [nome, setNome] = useState(c.nome ?? ""), [erro, setErro] = useState<string>();
  const envio = useMutation({
    mutationFn: (novo: string) => renomearConsulta(c.id, novo), meta: { discreto: true },
    onSuccess: (nova) => { mudarListas(cliente, contaId, (l) => l.map((x) => (x.id === nova.id ? nova : x))); acertarConsultas(cliente, contaId); fechar(); },
  });
  return {
    nome, erro: erro ?? mensagemDe(envio.error) ?? undefined, aGravar: envio.isPending, carro: montarConsulta({ ...c, nome: null }, new Date()).carro,
    escrever: (t: string) => { setNome(t); setErro(undefined); envio.reset(); },
    gravar: () => { const { dados, erros } = validar(ESQUEMA, { nome }); setErro(erros.nome); if (dados && !envio.isPending) envio.mutate(dados.nome); },
  };
}

const nomeDe = (v: AcessosConsulta["conversas"][number]) => (v.tipo === "geral" ? "Toda a loja" : v.tipo === "cliente" ? juntar(v.pessoas) || "Conversa com um cliente" : v.tipo === "grupo" ? v.nome ?? "Grupo" : v.pessoas[0] ?? "Pessoa que já saiu");
const usePedidoAcessos = (id: string) => { const contaId = useConta().conta?.id; return { queryKey: chaveAcessos(contaId, id), queryFn: ({ signal }: { signal: AbortSignal }) => obterAcessos(id, signal), enabled: contaId !== undefined, retry: false, meta: { discreto: true } }; };

/** Quem pode ver a consulta: colegas, grupos e links. */
export function useAcessosConsulta(id: string) {
  const cliente = useQueryClient(), { conta } = useConta(), pedido = usePedidoAcessos(id);
  const { data, dataUpdatedAt, error, refetch } = useQuery(pedido);
  /** O que se vai retirar, à espera de confirmação: apagar o que já se enviou não tem volta. */
  const [aConfirmar, setAConfirmar] = useState<string | null>(null);
  const tirar = useMutation({
    mutationFn: (a: { que: "conversa" | "link"; id: string }) => (a.que === "link" ? revogarLink(a.id) : retirarAcesso(id, a.id)), meta: { discreto: true },
    onSuccess: (_r, a) => {
      setAConfirmar(null);
      cliente.setQueryData<AcessosConsulta>(pedido.queryKey, (antes) => antes && { ...antes, conversas: antes.conversas.filter((v) => v.id !== a.id), links: antes.links.filter((l) => l.id !== a.id) });
      // Partilhar outra vez o mesmo resultado tem de criar um link novo.
      if (a.que === "link") { cliente.removeQueries({ queryKey: ["partilha"] }); void cliente.invalidateQueries({ queryKey: ["links", conta?.id] }); }
      else void cliente.invalidateQueries({ queryKey: ["chat", conta?.id] });
    },
  });
  const agora = new Date(dataUpdatedAt);
  const conversas = usePaginaLocal("acessos-pessoas", data?.conversas ?? [], id), links = usePaginaLocal("acessos-links", data?.links ?? [], id);
  return {
    aCarregar: !data && !error, erro: data ? null : error?.message ?? null, repetir: () => { void refetch(); },
    responsavel: data?.responsavel ?? null, comEquipa: pode(conta, "chat:usar"),
    paginasConversas: conversas.paginacao, paginasLinks: links.paginacao,
    conversas: conversas.linhas.map((v) => ({
      id: v.id, nome: nomeDe(v), grupo: v.tipo === "grupo" || v.tipo === "geral",
      detalhe: [v.tipo === "cliente" && "Conversa entre um stand e um cliente", v.tipo !== "direta" && v.tipo !== "cliente" && (v.pessoas.length ? juntar(v.pessoas) : "Ninguém com acesso"), `Enviada: ${formatarQuando(v.enviadaEm, agora)}`].filter(Boolean).join(" · "), ve: v.comContas ? "Vê tudo" : "Só o preço de mercado",
    })),
    links: links.linhas.map((l) => ({ id: l.id, titulo: l.titulo, detalhe: `Criado a ${formatarData(l.criadaEm.slice(0, 10))}. Funciona até ${formatarData(l.expiraEm.slice(0, 10))}.` })),
    aConfirmar, perguntar: (qual: string | null) => { tirar.reset(); setAConfirmar(qual); },
    aTirar: tirar.isPending ? tirar.variables.id : null, erroTirar: tirar.error ? "Não foi possível remover o acesso. Tente novamente." : null,
    retirar: (conversa: string) => { if (!tirar.isPending) tirar.mutate({ que: "conversa", id: conversa }); }, desativar: (link: string) => { if (!tirar.isPending) tirar.mutate({ que: "link", id: link }); },
  };
}

/** A confirmação diz quem deixa de a ver. */
export function useCancelarConsulta(c: Consulta, fechar: () => void) {
  const cliente = useQueryClient(), contaId = useConta().conta?.id;
  const { data } = useQuery(usePedidoAcessos(c.id));
  const envio = useMutation({
    mutationFn: () => cancelarConsulta(c.id), meta: { discreto: true },
    onSuccess: () => {
      fechar(); tirarLinha(c.id); avisarConsultas("Consulta cancelada. Pode reativá-la em Consultas, no separador Canceladas.");
      // A linha sai do ecrã antes de sair da lista.
      setTimeout(() => { mudarListas(cliente, contaId, (l) => l.filter((x) => x.id !== c.id)); tirarLinha(null); acertarConsultas(cliente, contaId); }, SAIDA);
    },
  });
  const quem = data ? [...data.conversas.map(nomeDe), ...(data.responsavel ? ["o responsável da loja"] : []), ...(data.links.length ? [`quem tiver ${plural(data.links.length, "link", "links")}`] : [])] : [];
  return { perdem: quem.length ? `Deixam também de a ver: ${juntar(quem)}.` : null, erro: envio.error ? "Não foi possível cancelar. Tente novamente." : null, aCancelar: envio.isPending, confirmar: () => { if (!envio.isPending) envio.mutate(); } };
}

export function useReativarConsulta(aoReativar?: () => void) {
  const cliente = useQueryClient(), contaId = useConta().conta?.id;
  const envio = useMutation({
    mutationFn: reativarConsulta, meta: { discreto: true },
    onSuccess: () => { acertarConsultas(cliente, contaId); aoReativar?.(); },
  });
  return { reativar: (id: string) => { if (!envio.isPending) envio.mutate(id); }, aReativar: envio.isPending ? envio.variables : null, erro: envio.error ? "Não foi possível reativar. Tente novamente." : null };
}

/** "aVer": as linhas só se pedem quando se abre o separador. Quantas são vem no resumo. */
export function useCanceladas(aVer: boolean) {
  const contaId = useConta().conta?.id, { pagina, porPagina, mudarPagina, mudarPorPagina } = usePaginacao("canceladas");
  const { data: resumo } = useQuery(pedidoResumo(contaId));
  const { data, dataUpdatedAt, error, refetch, isPlaceholderData } = useQuery({
    ...COMUM_CONSULTAS, queryKey: [...chaveConsultas(contaId), "canceladas", pagina, porPagina], queryFn: ({ signal }) => obterCanceladas({ pagina, porPagina }, signal), enabled: aVer && contaId !== undefined, placeholderData: keepPreviousData,
  });
  useRecuarPagina(pagina, isPlaceholderData ? undefined : data?.paginas, mudarPagina);
  const { reativar, aReativar, erro } = useReativarConsulta(() => avisarConsultas("Consulta reativada. Volta a estar disponível para as mesmas pessoas."));
  return { total: resumo?.canceladas ?? null, paginacao: { pagina, paginas: data?.paginas ?? 1, total: data?.total ?? 0, porPagina, mudarPagina, mudarPorPagina }, aMudar: isPlaceholderData, linhas: (data?.itens ?? []).map((c) => montarCancelada(c, new Date(dataUpdatedAt))), aCarregar: !data && !error, erro: data ? null : error?.message ?? null, repetir: () => { void refetch(); }, reativar: (id: string) => { avisarConsultas(null); reativar(id); }, aReativar, erroReativar: erro };
}
