"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { z } from "zod";
import { linhaDaPessoa, linhaDoConvite, montarEquipa, type ColunaEquipa, type FiltroEquipa, type LinhaEquipa, type OrdemEquipa } from "@/lib/equipa";
import { plural } from "@/lib/formatar";
import { regras, validar } from "@/lib/regras";
import { cancelarConvite, convidar, mudarAcesso, obterConsultasLoja, obterEquipa } from "@/services/loja.service";
import { usePainelStore, verConsultasDe } from "@/stores/painel.store";
import type { Equipa } from "@/types/loja.types";
import { mensagemDe } from "./useCodigo";
import { useConta } from "./useConta";
import { montarConsulta } from "./useConsultas";

const ESQUEMA = z.object({ email: regras.email });
const VISTA: { procura: string; filtro: FiltroEquipa; ordem: OrdemEquipa | null; pagina: number } = { procura: "", filtro: "todos", ordem: null, pagina: 1 };
const FILTROS: [FiltroEquipa, string][] = [["todos", "Todos"], ["ativo", "Ativos"], ["convidado", "Convidados"], ["suspenso", "Suspensos"]];

/** A equipa da loja: quem lá está, quem foi convidado e quem tem acesso. */
export function useEquipa() {
  const cliente = useQueryClient();
  const { conta } = useConta();
  const queryKey = ["loja", conta?.id, "equipa"];
  const { data, isPending, error, refetch } = useQuery({ queryKey, queryFn: ({ signal }) => obterEquipa(signal), enabled: !!conta?.loja, retry: false, meta: { discreto: true } });
  const [aConvidar, setAConvidar] = useState(false), [email, setEmail] = useState(""), [erroEmail, setErroEmail] = useState<string>(), [aviso, setAviso] = useState<string | null>(null);
  const [aSuspender, setASuspender] = useState<LinhaEquipa | null>(null);
  const [vista, setVista] = useState(VISTA);
  // Uma escolha nova começa sempre na primeira página.
  const ver = (parte: Partial<typeof VISTA>) => setVista((v) => ({ ...v, pagina: 1, ...parte }));
  const atualizar = () => cliente.invalidateQueries({ queryKey });

  const convite = useMutation({ mutationFn: convidar, meta: { discreto: true }, onSuccess: (c) => { void atualizar(); setAConvidar(false); setEmail(""); setAviso(`Convite enviado para ${c.email}.`); } });
  const cancelamento = useMutation({
    mutationFn: cancelarConvite, meta: { discreto: true }, onSettled: atualizar,
    onSuccess: (_r, id) => { cliente.setQueryData<Equipa>(queryKey, (e) => e && { ...e, convites: e.convites.filter((c) => c.id !== id) }); setAviso("Convite cancelado. O link já não funciona."); },
  });
  const acesso = useMutation({
    mutationFn: ({ id, ativo }: { id: string; ativo: boolean }) => mudarAcesso(id, ativo), meta: { discreto: true }, onSettled: atualizar,
    onSuccess: (_r, { id, ativo }) => {
      cliente.setQueryData<Equipa>(queryKey, (e) => e && { ...e, colaboradores: e.colaboradores.map((c) => (c.id === id ? { ...c, suspenso: !ativo } : c)) });
      setASuspender(null); setAviso(ativo ? "Acesso restabelecido." : "Acesso suspenso. A sessão da pessoa foi terminada.");
    },
  });
  // O Next guarda o estado das páginas de onde se sai.
  useEffect(() => () => { setAConvidar(false); setASuspender(null); setAviso(null); setEmail(""); setVista(VISTA); verConsultasDe(""); }, []);

  const agora = new Date();
  const lista = montarEquipa([...(data?.colaboradores ?? []).map(linhaDaPessoa), ...(data?.convites ?? []).map((c) => linhaDoConvite(c, agora))], vista);
  return {
    lista: {
      ...lista, procura: vista.procura, filtro: vista.filtro, ordem: vista.ordem,
      filtros: FILTROS.filter(([f]) => f === "todos" || f === vista.filtro || lista.contagens[f] > 0).map(([valor, nome]) => ({ valor, rotulo: `${nome} (${lista.contagens[valor]})` })),
      procurar: (procura: string) => ver({ procura }), filtrar: (filtro: FiltroEquipa) => ver({ filtro }), mudarPagina: (pagina: number) => ver({ pagina }), tirarFiltros: () => setVista(VISTA),
      /** Os números e as datas começam do maior; os nomes, do A. */
      ordenar: (por: ColunaEquipa) => ver({ ordem: { por, desce: vista.ordem?.por === por ? !vista.ordem.desce : por !== "nome" } }),
    },
    resumo: data ? [plural(data.colaboradores.length, "pessoa", "pessoas"), ...(data.convites.length ? [plural(data.convites.length, "convite por aceitar", "convites por aceitar")] : [])].join(" · ") : null,
    sozinho: data?.colaboradores.length === 1 && !data.convites.length,
    aCarregar: isPending, erro: data ? null : error?.message ?? null, repetir: () => { void refetch(); },
    aviso, erroAcao: mensagemDe(cancelamento.error ?? (aSuspender ? null : acesso.error) ?? (aConvidar ? null : convite.error)), ocupado: cancelamento.isPending || acesso.isPending || convite.isPending,
    cancelar: (id: string) => cancelamento.mutate(id),
    reenviar: (para: string) => { setAviso(null); convite.mutate(para); },
    verConsultas: verConsultasDe,
    reativar: (id: string) => { setAviso(null); acesso.mutate({ id, ativo: true }); },
    convidar: {
      aberta: aConvidar, abrir: () => { setAviso(null); convite.reset(); setErroEmail(undefined); setAConvidar(true); }, fechar: () => setAConvidar(false),
      email, erro: erroEmail ?? mensagemDe(convite.error), aEnviar: convite.isPending,
      escrever: (t: string) => { setEmail(t); setErroEmail(undefined); convite.reset(); },
      enviar: () => { const { dados, erros } = validar(ESQUEMA, { email }); setErroEmail(erros.email); if (dados) convite.mutate(dados.email.toLowerCase()); },
    },
    suspensao: { pessoa: aSuspender, abrir: (c: LinhaEquipa) => { setAviso(null); acesso.reset(); setASuspender(c); }, fechar: () => setASuspender(null), aSuspender: acesso.isPending, erro: mensagemDe(acesso.error), confirmar: () => { if (aSuspender) acesso.mutate({ id: aSuspender.id, ativo: false }); } },
  };
}

/** As consultas que a equipa fez, por pessoa e por página. */
export function useConsultasLoja() {
  const { conta } = useConta();
  const { data: equipa } = useQuery({ queryKey: ["loja", conta?.id, "equipa"], queryFn: ({ signal }) => obterEquipa(signal), enabled: !!conta?.loja, retry: false, meta: { discreto: true } });
  const de = usePainelStore((s) => s.consultasDe);
  const [vista, setVista] = useState({ de, pagina: 1 });
  // Ao mudar de pessoa, volta à primeira página.
  const pagina = vista.de === de ? vista.pagina : 1;
  const { data, dataUpdatedAt, isPending, error, refetch } = useQuery({
    queryKey: ["loja", conta?.id, "consultas", de, pagina], queryFn: ({ signal }) => obterConsultasLoja(de, pagina, signal), enabled: !!conta?.loja, placeholderData: keepPreviousData, retry: false, meta: { discreto: true },
  });
  const agora = new Date(dataUpdatedAt);
  return {
    linhas: (data?.consultas ?? []).map((c) => ({ ...montarConsulta(c, agora), autor: c.autor.nome })), total: data?.total ?? 0, pagina, paginas: data?.paginas ?? 1,
    aCarregar: isPending, erro: data ? null : error?.message ?? null, repetir: () => { void refetch(); },
    de, filtrar: verConsultasDe, pessoas: (equipa?.colaboradores ?? []).map((c) => ({ id: c.id, nome: c.nome })), mudarPagina: (p: number) => setVista({ de, pagina: p }),
  };
}
