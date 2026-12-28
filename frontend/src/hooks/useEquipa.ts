"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { z } from "zod";
import { linhaDaPessoa, linhaDoConvite, montarEquipa, type ColunaEquipa, type FiltroEquipa, type LinhaEquipa, type OrdemEquipa } from "@/lib/equipa";
import { plural } from "@/lib/formatar";
import { aplicarMascara, escreverEuros } from "@/lib/mascara";
import { pode } from "@/lib/permissoes";
import type { PorPagina } from "@/lib/paginas";
import { regras, validar } from "@/lib/regras";
import { cancelarConvite, convidar, mudarAcesso, mudarFuncao, mudarLimite, obterConsultasLoja, obterEquipa } from "@/services/loja.service";
import { usePainelStore, verConsultasDe } from "@/stores/painel.store";
import type { FuncaoEquipa } from "@/types/conta.types";
import type { Opcao } from "@/types/ecra.types";
import type { Equipa } from "@/types/loja.types";
import { mensagemDe } from "./useCodigo";
import { useConta } from "./useConta";
import { montarConsulta } from "./useConsultas";
import { usePaginacao, useRecuarPagina } from "./usePaginacao";

const OPCOES: Opcao<FuncaoEquipa>[] = [{ valor: "vendedor", rotulo: "Vendedor" }, { valor: "gerente", rotulo: "Gerente" }];
const LIMITE = z.object({ valor: regras.eurosOpcional });
const ESQUEMA = z.object({ email: regras.email });
const VISTA: { procura: string; filtro: FiltroEquipa; ordem: OrdemEquipa | null; pagina: number } = { procura: "", filtro: "todos", ordem: null, pagina: 1 };
const FILTROS: [FiltroEquipa, string][] = [["todos", "Todos"], ["ativo", "Ativos"], ["convidado", "Convidados"], ["suspenso", "Suspensos"]];

/** A equipa da loja: quem lá está, quem foi convidado e quem tem acesso. */
export function useEquipa() {
  const cliente = useQueryClient();
  const { conta } = useConta();
  const queryKey = ["loja", conta?.id, "equipa"];
  const { data, isPending, error, refetch } = useQuery({ queryKey, queryFn: ({ signal }) => obterEquipa(signal), enabled: !!conta?.loja, retry: false, meta: { discreto: true } });
  const [aConvidar, setAConvidar] = useState(false), [email, setEmail] = useState(""), [funcao, setFuncao] = useState<FuncaoEquipa>("vendedor"), [erroEmail, setErroEmail] = useState<string>(), [aviso, setAviso] = useState<string | null>(null);
  const [aSuspender, setASuspender] = useState<LinhaEquipa | null>(null), [aNomear, setANomear] = useState<LinhaEquipa | null>(null);
  const nomeia = pode(conta, "colaboradores:funcoes");
  const [vista, setVista] = useState(VISTA), { porPagina, mudarPorPagina } = usePaginacao("colaboradores");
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
  const nomeacao = useMutation({
    mutationFn: ({ id, para }: { id: string; para: FuncaoEquipa }) => mudarFuncao(id, para), meta: { discreto: true }, onSettled: atualizar,
    onSuccess: (_r, { id, para }) => {
      cliente.setQueryData<Equipa>(queryKey, (e) => e && { ...e, colaboradores: e.colaboradores.map((c) => (c.id === id ? { ...c, funcao: para } : c)) });
      setANomear(null); setAviso(`Função alterada para ${para}. A pessoa recebe um aviso por email.`);
    },
  });
  const [comLimite, setComLimite] = useState<LinhaEquipa | null>(null), [valor, setValor] = useState(""), [erroValor, setErroValor] = useState<string>();
  const limite = useMutation({
    mutationFn: ({ id, novo }: { id: string; novo: number | null }) => mudarLimite(id, novo), meta: { discreto: true }, onSettled: atualizar,
    onSuccess: (_r, { id, novo }) => {
      cliente.setQueryData<Equipa>(queryKey, (e) => e && { ...e, colaboradores: e.colaboradores.map((c) => (c.id === id ? { ...c, limiteCompra: novo } : c)) });
      void cliente.invalidateQueries({ queryKey: ["processos", conta?.id] }); setComLimite(null); setAviso(novo ? "Limite de compra guardado." : "Limite de compra retirado.");
    },
  });
  // O Next guarda o estado das páginas de onde se sai.
  useEffect(() => () => { setAConvidar(false); setASuspender(null); setANomear(null); setComLimite(null); setAviso(null); setEmail(""); setFuncao("vendedor"); setVista(VISTA); verConsultasDe(""); }, []);

  const agora = new Date();
  const lista = montarEquipa([...(data?.colaboradores ?? []).map(linhaDaPessoa), ...(data?.convites ?? []).map((c) => linhaDoConvite(c, agora))], { ...vista, porPagina });
  return {
    lista: {
      linhas: lista.linhas, paginacao: { pagina: lista.pagina, paginas: lista.paginas, total: lista.total, porPagina, mudarPagina: (pagina: number) => ver({ pagina }), mudarPorPagina: (n: PorPagina) => { mudarPorPagina(n); ver({}); } },
      procura: vista.procura, filtro: vista.filtro, ordem: vista.ordem,
      filtros: FILTROS.filter(([f]) => f === "todos" || f === vista.filtro || lista.contagens[f] > 0).map(([valor, nome]) => ({ valor, rotulo: `${nome} (${lista.contagens[valor]})` })),
      procurar: (procura: string) => ver({ procura }), filtrar: (filtro: FiltroEquipa) => ver({ filtro }), tirarFiltros: () => setVista(VISTA),
      /** Os números e as datas começam do maior; os nomes, do A. */
      ordenar: (por: ColunaEquipa) => ver({ ordem: { por, desce: vista.ordem?.por === por ? !vista.ordem.desce : por !== "nome" } }),
    },
    resumo: data ? [plural(data.colaboradores.length, "pessoa", "pessoas"), ...(data.convites.length ? [plural(data.convites.length, "convite por aceitar", "convites por aceitar")] : [])].join(" · ") : null,
    sozinho: data?.colaboradores.length === 1 && !data.convites.length,
    aCarregar: isPending, erro: data ? null : error?.message ?? null, repetir: () => { void refetch(); },
    aviso, erroAcao: mensagemDe(cancelamento.error ?? (aSuspender ? null : acesso.error) ?? (aConvidar ? null : convite.error)), ocupado: cancelamento.isPending || acesso.isPending || convite.isPending || nomeacao.isPending,
    cancelar: (id: string) => cancelamento.mutate(id),
    reenviar: (l: LinhaEquipa) => { setAviso(null); convite.mutate({ email: l.nome, funcao: l.cargo ?? "vendedor" }); },
    eu: conta?.id, nomeia, /** O gerente só trata dos vendedores; o dono da loja, de todos. */ gere: (l: LinhaEquipa) => l.cargo === "vendedor" || (l.cargo === "gerente" && nomeia),
    verConsultas: verConsultasDe,
    reativar: (id: string) => { setAviso(null); acesso.mutate({ id, ativo: true }); },
    convidar: {
      aberta: aConvidar, abrir: () => { setAviso(null); convite.reset(); setErroEmail(undefined); setFuncao("vendedor"); setAConvidar(true); }, fechar: () => setAConvidar(false),
      email, funcao, opcoes: nomeia ? OPCOES : null, mudarFuncao: (f: FuncaoEquipa) => { setFuncao(f); convite.reset(); }, erro: erroEmail ?? mensagemDe(convite.error), aEnviar: convite.isPending,
      escrever: (t: string) => { setEmail(t); setErroEmail(undefined); convite.reset(); },
      enviar: () => { const { dados, erros } = validar(ESQUEMA, { email }); setErroEmail(erros.email); if (dados) convite.mutate({ email: dados.email.toLowerCase(), funcao }); },
    },
    nomeacao: {
      pessoa: aNomear, para: (aNomear?.cargo === "gerente" ? "vendedor" : "gerente") as FuncaoEquipa, abrir: (l: LinhaEquipa) => { setAviso(null); nomeacao.reset(); setANomear(l); }, fechar: () => setANomear(null),
      aGuardar: nomeacao.isPending, erro: mensagemDe(nomeacao.error), confirmar: (para: FuncaoEquipa) => { if (aNomear) nomeacao.mutate({ id: aNomear.id, para }); },
    },
    limite: {
      pessoa: comLimite, valor, erro: erroValor ?? mensagemDe(limite.error), aGuardar: limite.isPending, fechar: () => setComLimite(null),
      abrir: (l: LinhaEquipa) => { setAviso(null); limite.reset(); setErroValor(undefined); setValor(escreverEuros(l.limite)); setComLimite(l); },
      escrever: (t: string) => { setValor(aplicarMascara(t, "euros")); setErroValor(undefined); limite.reset(); },
      guardar: () => { const { dados, erros } = validar(LIMITE, { valor }); setErroValor(erros.valor); if (dados && comLimite) limite.mutate({ id: comLimite.id, novo: dados.valor || null }); },
    },
    suspensao: { pessoa: aSuspender, abrir: (c: LinhaEquipa) => { setAviso(null); acesso.reset(); setASuspender(c); }, fechar: () => setASuspender(null), aSuspender: acesso.isPending, erro: mensagemDe(acesso.error), confirmar: () => { if (aSuspender) acesso.mutate({ id: aSuspender.id, ativo: false }); } },
  };
}

/** As consultas que a equipa fez, por pessoa e por página. */
export function useConsultasLoja() {
  const { conta } = useConta();
  const { data: equipa } = useQuery({ queryKey: ["loja", conta?.id, "equipa"], queryFn: ({ signal }) => obterEquipa(signal), enabled: !!conta?.loja, retry: false, meta: { discreto: true } });
  const de = usePainelStore((s) => s.consultasDe);
  // Ao mudar de pessoa, volta à primeira página.
  const { pagina, porPagina, mudarPagina, mudarPorPagina } = usePaginacao("loja", de);
  const { data, dataUpdatedAt, isPending, error, refetch, isPlaceholderData } = useQuery({
    queryKey: ["loja", conta?.id, "consultas", de, pagina, porPagina], queryFn: ({ signal }) => obterConsultasLoja({ colaborador: de, pagina, porPagina }, signal), enabled: !!conta?.loja, placeholderData: keepPreviousData, retry: false, meta: { discreto: true },
  });
  useRecuarPagina(pagina, isPlaceholderData ? undefined : data?.paginas, mudarPagina);
  const agora = new Date(dataUpdatedAt);
  return {
    linhas: (data?.itens ?? []).map((c) => ({ ...montarConsulta(c, agora), autor: c.autor.nome })), paginacao: { pagina, paginas: data?.paginas ?? 1, total: data?.total ?? 0, porPagina, mudarPagina, mudarPorPagina }, aMudar: isPlaceholderData,
    aCarregar: isPending, erro: data ? null : error?.message ?? null, repetir: () => { void refetch(); },
    de, filtrar: verConsultasDe, pessoas: (equipa?.colaboradores ?? []).map((c) => ({ id: c.id, nome: c.nome })),
  };
}
