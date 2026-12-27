"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { z } from "zod";
import { formatarData, formatarQuando, plural } from "@/lib/formatar";
import { pode } from "@/lib/permissoes";
import { regras, validar } from "@/lib/regras";
import { cancelarConsulta, obterAcessos, obterCanceladas, reativarConsulta, renomearConsulta, retirarAcesso } from "@/services/consulta.service";
import { revogarLink } from "@/services/partilha.service";
import { avisarConsultas, gerirConsulta, tirarLinha, usePainelStore } from "@/stores/painel.store";
import type { AcessosConsulta, Consulta, JanelaConsulta } from "@/types/consulta.types";
import { mensagemDe } from "./useCodigo";
import { useConta } from "./useConta";
import { acertarConsultas, chaveCanceladas, chaveConsultas, pedidoConsultas } from "./useConsultaGuardada";
import { montarCancelada, montarConsulta } from "./useConsultas";

/** O tempo de a linha sair da lista (ver "consulta" em globals.css). */
const SAIDA = 250;
export const NOME_MAXIMO = 60;
const ESQUEMA = z.object({ nome: regras.textoOpcional(NOME_MAXIMO) });
const chaveAcessos = (contaId: string | undefined, id: string) => ["acessos", contaId, id];
const juntar = (partes: string[]) => new Intl.ListFormat("pt-PT").format(partes);
const porData = (a: Consulta, b: Consulta) => Date.parse(b.feitaEm) - Date.parse(a.feitaEm);

/** Que janela está aberta, e sobre que consulta. Cada lista só mostra as que abriu. */
export function useGerirConsulta() {
  const lista = useId(), gerir = usePainelStore((s) => s.gerir);
  const { data } = useQuery({ ...pedidoConsultas(useConta().conta?.id), enabled: false });
  const consulta = gerir?.lista === lista ? data?.find((c) => c.id === gerir.id) : undefined;
  return {
    abrir: (janela: JanelaConsulta, id: string) => gerirConsulta({ janela, id, lista }), fechar: () => gerirConsulta(null),
    janela: consulta && gerir ? gerir.janela : null, consulta: consulta ?? null,
  };
}

export function useRenomearConsulta(c: Consulta, fechar: () => void) {
  const cliente = useQueryClient(), contaId = useConta().conta?.id;
  const [nome, setNome] = useState(c.nome ?? ""), [erro, setErro] = useState<string>();
  const envio = useMutation({
    mutationFn: (novo: string) => renomearConsulta(c.id, novo), meta: { discreto: true },
    onSuccess: (nova) => { cliente.setQueryData<Consulta[]>(chaveConsultas(contaId), (antes) => antes?.map((x) => (x.id === nova.id ? nova : x))); void cliente.invalidateQueries({ queryKey: ["loja", contaId] }); fechar(); },
  });
  return {
    nome, erro: erro ?? mensagemDe(envio.error) ?? undefined, aGravar: envio.isPending, carro: montarConsulta({ ...c, nome: null }, new Date()).carro,
    escrever: (t: string) => { setNome(t); setErro(undefined); envio.reset(); },
    gravar: () => { const { dados, erros } = validar(ESQUEMA, { nome }); setErro(erros.nome); if (dados && !envio.isPending) envio.mutate(dados.nome); },
  };
}

const nomeDe = (v: AcessosConsulta["conversas"][number]) => (v.tipo === "geral" ? "Toda a loja" : v.tipo === "grupo" ? v.nome ?? "Grupo" : v.pessoas[0] ?? "Pessoa que já saiu");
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
  return {
    aCarregar: !data && !error, erro: data ? null : error?.message ?? null, repetir: () => { void refetch(); },
    responsavel: data?.responsavel ?? null, comEquipa: pode(conta, "chat:usar"),
    conversas: (data?.conversas ?? []).map((v) => ({
      id: v.id, nome: nomeDe(v), grupo: v.tipo !== "direta",
      detalhe: [v.tipo !== "direta" && (v.pessoas.length ? juntar(v.pessoas) : "Ninguém com acesso"), `Enviada: ${formatarQuando(v.enviadaEm, agora)}`].filter(Boolean).join(" · "), ve: v.comContas ? "Vê tudo" : "Só o preço de mercado",
    })),
    links: (data?.links ?? []).map((l) => ({ id: l.id, titulo: l.titulo, detalhe: `Criado a ${formatarData(l.criadaEm.slice(0, 10))}. Funciona até ${formatarData(l.expiraEm.slice(0, 10))}.` })),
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
      setTimeout(() => { cliente.setQueryData<Consulta[]>(chaveConsultas(contaId), (antes) => antes?.filter((x) => x.id !== c.id)); tirarLinha(null); acertarConsultas(cliente, contaId); }, SAIDA);
    },
  });
  const quem = data ? [...data.conversas.map(nomeDe), ...(data.responsavel ? ["o responsável da loja"] : []), ...(data.links.length ? [`quem tiver ${plural(data.links.length, "link", "links")}`] : [])] : [];
  return { perdem: quem.length ? `Deixam também de a ver: ${juntar(quem)}.` : null, erro: envio.error ? "Não foi possível cancelar. Tente novamente." : null, aCancelar: envio.isPending, confirmar: () => { if (!envio.isPending) envio.mutate(); } };
}

export function useReativarConsulta(aoReativar?: () => void) {
  const cliente = useQueryClient(), contaId = useConta().conta?.id;
  const envio = useMutation({
    mutationFn: reativarConsulta, meta: { discreto: true },
    onSuccess: (c) => {
      cliente.setQueryData<Consulta[]>(chaveConsultas(contaId), (antes) => antes && [c, ...antes.filter((x) => x.id !== c.id)].sort(porData));
      acertarConsultas(cliente, contaId);
      aoReativar?.();
    },
  });
  return { reativar: (id: string) => { if (!envio.isPending) envio.mutate(id); }, aReativar: envio.isPending ? envio.variables : null, erro: envio.error ? "Não foi possível reativar. Tente novamente." : null };
}

export function useCanceladas() {
  const contaId = useConta().conta?.id;
  const { data, dataUpdatedAt, error, refetch } = useQuery({ queryKey: chaveCanceladas(contaId), queryFn: ({ signal }) => obterCanceladas(signal), enabled: contaId !== undefined, retry: false, meta: { discreto: true } });
  const { reativar, aReativar, erro } = useReativarConsulta(() => avisarConsultas("Consulta reativada. Volta a estar disponível para as mesmas pessoas."));
  return { total: data?.length ?? null, linhas: (data ?? []).map((c) => montarCancelada(c, new Date(dataUpdatedAt))), aCarregar: !data && !error, erro: data ? null : error?.message ?? null, repetir: () => { void refetch(); }, reativar: (id: string) => { avisarConsultas(null); reativar(id); }, aReativar, erroReativar: erro };
}
