"use client";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { montarConversa, montarMensagens, nomeDaConversa, porOrdem, recusaDe, tipoDoFicheiro, tomDe } from "@/lib/chat";
import { iniciaisDe, plural } from "@/lib/formatar";
import { refazerImagem } from "@/lib/imagem";
import { pode } from "@/lib/permissoes";
import { simples } from "@/lib/texto";
import { abrirDireta, apagarMensagem, avisarQueEscreve, enviarAnexo, enviarConsulta, enviarMensagem, guardarGrupo, marcarLida, obterMensagens, urlAnexo } from "@/services/chat.service";
import { guardarAnexo, guardarEnvio, guardarRascunho, tirarEnvio, useChatStore, verConversas, CONVERSAS, CONVERSAS_MAXIMO } from "@/stores/chat.store";
import type { Envio, FicheiroEscolhido } from "@/types/chat.types";
import { mensagemDe } from "./useCodigo";
import { useConta } from "./useConta";
import { montarConsulta } from "./useConsultas";
import { aplicarApagada, aplicarLida, aplicarMensagem, chavesChat, pedidoConversas, pedidoPessoas } from "./useLigacaoChat";

const CHAT = "/painel/chat";
export const enderecoConversa = (id: string) => `${CHAT}?conversa=${id}`;
/** Fica no endereço, para o botão de voltar do telemóvel ir da conversa para a lista. */
const irPara = (id: string | null) => window.history.pushState(null, "", id ? enderecoConversa(id) : CHAT);
const SEM_ENVIOS: Envio[] = [];

function useDadosChat() {
  const { conta } = useConta();
  const conversas = useQuery(pedidoConversas(conta)), pessoas = useQuery(pedidoPessoas(conta));
  return { conta, eu: conta?.id ?? "", conversas, pessoas, lista: conversas.data ?? [], equipa: pessoas.data ?? [] };
}

/** A lista de conversas, e as janelas para começar uma ou mudar um grupo. */
export function useConversas() {
  const cliente = useQueryClient();
  const { conta, eu, conversas, pessoas, lista, equipa } = useDadosChat();
  const aberta = useSearchParams().get("conversa"), ligada = useChatStore((s) => s.ligada), aEscrever = useChatStore((s) => s.aEscrever);
  const [janela, setJanela] = useState<{ modo: "pessoas" | "grupo"; id: string | null; nome: string; escolhidas: string[] } | null>(null);
  const [procura, setProcura] = useState("");
  useEffect(() => () => { setJanela(null); setProcura(""); }, []);
  const quantas = useChatStore((s) => s.quantas), haMais = lista.length >= quantas && quantas < CONVERSAS_MAXIMO, { refetch } = conversas;
  /** O pedido lê a quantidade no momento em que sai. */
  const pedirAte = (n: number) => { verConversas(n); void refetch(); };
  // Abriu-se uma conversa antiga, que ainda não estava na lista.
  const falta = aberta !== null && conversas.data !== undefined && !lista.some((c) => c.id === aberta) ? aberta : null;
  useEffect(() => { if (falta) void refetch(); }, [falta, refetch]);
  const chegar = async ({ id }: { id: string }) => { await cliente.invalidateQueries({ queryKey: chavesChat(eu).conversas }); setJanela(null); irPara(id); };
  const direta = useMutation({ mutationFn: abrirDireta, onSuccess: chegar, meta: { discreto: true } });
  const grupo = useMutation({ mutationFn: guardarGrupo, onSuccess: chegar, meta: { discreto: true } });
  const abrirJanela = (j: NonNullable<typeof janela>) => { direta.reset(); grupo.reset(); setJanela(j); };
  const agora = new Date(), nomeDe = (id: string) => equipa.find((p) => p.id === id)?.nome.split(" ")[0] ?? "Alguém";
  return {
    // Só se procura bem com todas: à primeira letra, pedem-se as que faltam.
    procura, procurar: (t: string) => { setProcura(t); if (t.trim() && haMais) pedirAte(CONVERSAS_MAXIMO); },
    mais: haMais ? { aPedir: conversas.isFetching, pedir: () => { if (!conversas.isFetching) pedirAte(quantas + CONVERSAS); } } : null,
    linhas: porOrdem(lista).filter((c) => simples(nomeDaConversa(c, equipa, eu)).includes(simples(procura.trim()))).map((c) => ({ ...montarConversa(c, equipa, eu, agora), atual: c.id === aberta, escreve: aEscrever[c.id] ? `${c.tipo === "direta" ? "" : `${nomeDe(aEscrever[c.id])} está `}a escrever…` : null })),
    aberta: lista.some((c) => c.id === aberta) ? aberta : null, abrir: irPara,
    aCarregar: conversas.isPending || pessoas.isPending, erro: conversas.data && pessoas.data ? null : (conversas.error ?? pessoas.error)?.message ?? null, repetir: () => { void conversas.refetch(); void pessoas.refetch(); },
    ligada, gereGrupos: pode(conta, "chat:grupos"),
    novaConversa: () => abrirJanela({ modo: "pessoas", id: null, nome: "", escolhidas: [] }), novoGrupo: () => abrirJanela({ modo: "grupo", id: null, nome: "", escolhidas: [] }),
    mudarGrupo: (id: string) => { const c = lista.find((x) => x.id === id); if (c) abrirJanela({ modo: "grupo", id, nome: c.nome ?? "", escolhidas: c.participantes.map((p) => p.id).filter((p) => p !== eu) }); },
    janela: {
      aberta: janela !== null, modo: janela?.modo ?? "pessoas", nova: !janela?.id, fechar: () => setJanela(null), nome: janela?.nome ?? "", ocupada: direta.isPending || grupo.isPending, erro: mensagemDe(direta.error ?? grupo.error),
      pessoas: equipa.filter((p) => p.id !== eu && (!p.suspensa || janela?.escolhidas.includes(p.id))).map((p) => ({ id: p.id, nome: p.nome, iniciais: iniciaisDe(p.nome), tom: tomDe(p.id), detalhe: p.suspensa ? "Sem acesso" : p.ligada ? "Online" : p.funcao === "lojista" ? "Responsável" : "Vendedor", ligada: p.ligada, escolhida: !!janela?.escolhidas.includes(p.id) })),
      escreverNome: (nome: string) => setJanela((j) => j && { ...j, nome }),
      escolher: (id: string) => setJanela((j) => j && { ...j, escolhidas: j.escolhidas.includes(id) ? j.escolhidas.filter((x) => x !== id) : [...j.escolhidas, id] }),
      conversar: (id: string) => direta.mutate(id),
      guardar: () => { if (janela) grupo.mutate({ id: janela.id, nome: janela.nome, pessoas: janela.escolhidas }); },
    },
  };
}

/** Abre a conversa com um colega, a partir de outra página. */
export function useFalarCom() {
  const cliente = useQueryClient(), router = useRouter(), { conta } = useConta();
  const { mutate, isPending, error } = useMutation({
    mutationFn: abrirDireta, meta: { discreto: true },
    onSuccess: async ({ id }) => { await cliente.invalidateQueries({ queryKey: chavesChat(conta?.id ?? "").conversas }); router.push(enderecoConversa(id)); },
  });
  return { falarCom: (pessoa: string) => mutate(pessoa), aAbrir: isPending, erroFalar: mensagemDe(error) };
}

/** Envia o ficheiro, se houver, e depois a mensagem. Se falhar, fica na conversa para se tentar outra vez com a mesma chave. */
async function seguir(cliente: QueryClient, eu: string, e: Envio) {
  let envio = { ...e, erro: null };
  guardarEnvio(envio);
  try {
    if (envio.anexo && !envio.anexoId) { envio = { ...envio, anexoId: (await enviarAnexo(envio.anexo)).id }; guardarEnvio(envio); }
    aplicarMensagem(cliente, eu, await enviarMensagem(envio.conversa, { chave: envio.chave, texto: envio.texto, ...(envio.anexoId && { anexo: envio.anexoId }) }));
    tirarEnvio(envio.chave);
  } catch (erro) { guardarEnvio({ ...envio, erro: mensagemDe(erro instanceof Error ? erro : null) ?? "Não foi possível enviar." }); }
}

/** Uma conversa aberta. */
export function useConversa(id: string) {
  const cliente = useQueryClient();
  const { conta, eu, lista, equipa } = useDadosChat();
  const conversa = lista.find((c) => c.id === id);
  const { data, error, isPending, hasNextPage, isFetchingNextPage, fetchNextPage, refetch } = useInfiniteQuery({
    queryKey: chavesChat(eu).mensagens(id), queryFn: ({ pageParam, signal }) => obterMensagens(id, pageParam, signal), enabled: !!conversa, initialPageParam: null as number | null,
    getNextPageParam: (ultima) => (ultima.haMais ? ultima.mensagens.at(-1)?.id ?? null : null), retry: false, staleTime: 60_000, meta: { discreto: true },
  });
  const texto = useChatStore((s) => s.rascunhos[id] ?? ""), anexo = useChatStore((s) => s.anexos[id] ?? null), todos = useChatStore((s) => s.envios), escreve = useChatStore((s) => s.aEscrever[id]);
  const envios = todos.length ? todos.filter((e) => e.conversa === id) : SEM_ENVIOS;
  const [aviso, setAviso] = useState<string | null>(null), [aPreparar, setAPreparar] = useState(false), [porApagar, setPorApagar] = useState<number | null>(null);
  const ultimoAviso = useRef(0);
  const fim = useMutation({ mutationFn: apagarMensagem, meta: { discreto: true }, onSuccess: (_r, m) => { aplicarApagada(cliente, eu, id, m); setPorApagar(null); } });

  // Marca como lida quando a conversa está mesmo à vista.
  const chegou = data?.pages[0]?.mensagens.find((m) => m.autor !== eu)?.id ?? 0, lida = conversa?.participantes.find((p) => p.id === eu)?.lida ?? 0;
  useEffect(() => {
    const marcar = () => { if (chegou > lida && document.visibilityState === "visible") marcarLida(id, chegou).then(() => aplicarLida(cliente, eu, id, eu, chegou), () => {}); };
    marcar();
    document.addEventListener("visibilitychange", marcar);
    return () => document.removeEventListener("visibilitychange", marcar);
  }, [id, chegou, lida, eu, cliente]);

  const criar = (t: string, a: FicheiroEscolhido | null) => { void seguir(cliente, eu, { chave: crypto.randomUUID(), conversa: id, texto: t.trim(), anexo: a, anexoId: null, erro: null }); };
  const outro = conversa?.tipo === "direta" ? equipa.find((p) => p.id !== eu && conversa.participantes.some((x) => x.id === p.id)) : undefined;
  const nomes = conversa?.participantes.map((p) => (p.id === eu ? "Eu" : equipa.find((x) => x.id === p.id)?.nome.split(" ")[0])).filter(Boolean) ?? [];
  const nome = conversa ? nomeDaConversa(conversa, equipa, eu) : "";
  const agora = new Date();
  return {
    nome, iniciais: iniciaisDe(nome), tom: conversa?.tipo === "direta" ? tomDe(outro?.id ?? conversa.participantes.find((p) => p.id !== eu)?.id ?? "") : null, tipo: conversa?.tipo ?? "direta", ligada: !!outro?.ligada,
    detalhe: escreve ? `${conversa?.tipo === "direta" ? "" : `${equipa.find((p) => p.id === escreve)?.nome.split(" ")[0] ?? "Alguém"} está `}a escrever…` : conversa?.tipo !== "direta" ? `${plural(nomes.length, "pessoa", "pessoas")}: ${nomes.join(", ")}` : outro?.suspensa || !outro ? "Sem acesso à loja" : outro.ligada ? "Online" : "Offline",
    podeMudar: conversa?.tipo === "grupo" && pode(conta, "chat:grupos"), fechada: conversa?.tipo === "direta" && (!outro || outro.suspensa),
    mensagens: conversa ? montarMensagens(data?.pages ?? [], conversa, equipa, eu, agora, urlAnexo).map(({ consulta, ...m }) => ({ ...m, consulta: consulta && { ...montarConsulta(consulta, agora), abre: m.consultaAbre } })) : [],
    envios: envios.map((e) => ({ chave: e.chave, texto: e.texto, ficheiro: e.anexo ? (e.anexo.tipo === "audio" ? "Áudio" : e.anexo.ficheiro.name) : null, erro: e.erro, tentar: () => { void seguir(cliente, eu, e); }, desistir: () => tirarEnvio(e.chave) })),
    aCarregar: isPending, erro: data ? null : error?.message ?? null, repetir: () => { void refetch(); },
    antigas: hasNextPage ? { aPedir: isFetchingNextPage, pedir: () => { void fetchNextPage(); } } : null,
    voltar: () => irPara(null),
    escrita: {
      texto, anexo: anexo?.ficheiro.name ?? null, aviso, aPreparar, podeEnviar: (texto.trim() !== "" || anexo !== null) && !aPreparar,
      escrever: (t: string) => {
        guardarRascunho(id, t); setAviso(null);
        if (t && Date.now() - ultimoAviso.current > 3000) { ultimoAviso.current = Date.now(); avisarQueEscreve(id); }
      },
      escolher: async (f: File) => {
        const tipo = tipoDoFicheiro(f);
        setAviso(null);
        // Uma fotografia fica mais leve ao ser refeita: só depois se mede.
        if (!tipo || tipo !== "imagem") { const recusa = recusaDe(tipo, f.size); if (!tipo || recusa) return setAviso(recusa); return guardarAnexo(id, { tipo, ficheiro: f }); }
        setAPreparar(true);
        try {
          const ficheiro = await refazerImagem(f), recusa = recusaDe(tipo, ficheiro.size);
          if (recusa) setAviso(recusa); else guardarAnexo(id, { tipo, ficheiro });
        } catch (e) { setAviso(e instanceof Error ? e.message : "Não foi possível ler esta fotografia."); }
        setAPreparar(false);
      },
      tirarAnexo: () => guardarAnexo(id, null),
      enviar: () => { if ((!texto.trim() && !anexo) || aPreparar) return; criar(texto, anexo); guardarRascunho(id, ""); guardarAnexo(id, null); ultimoAviso.current = 0; },
      enviarAudio: (ficheiro: File) => criar("", { tipo: "audio", ficheiro }),
    },
    apagar: { aberta: porApagar !== null, abrir: (m: number) => { fim.reset(); setPorApagar(m); }, fechar: () => setPorApagar(null), confirmar: () => { if (porApagar !== null) fim.mutate(porApagar); }, aApagar: fim.isPending, erro: mensagemDe(fim.error) },
  };
}

/** Envia uma consulta já guardada a colegas, um a um, na conversa privada com cada um. O servidor lê o resultado e faz o PDF: daqui só vai o número dela, e se seguem as contas. */
export function useEnviarConsulta(consulta: string | null, comContas: boolean) {
  const cliente = useQueryClient();
  const { conta, eu, equipa, pessoas } = useDadosChat();
  const [marcadas, setMarcadas] = useState<string[]>([]), [nota, setNota] = useState("");
  /** A conversa de quem já recebeu, e o que falhou com os outros. */
  const [feitas, setFeitas] = useState<Record<string, string>>({}), [falhas, setFalhas] = useState<Record<string, string>>({});
  // A mesma chave por pessoa enquanto não chegar: repetir um envio que falhou a meio não envia duas vezes.
  const chaves = useRef<Record<string, string>>({});
  const envio = useMutation({
    mutationFn: async (p: { consulta: string; para: string[]; texto: string; comContas: boolean }) => {
      // Um de cada vez: o PDF é o mesmo, e o servidor só o desenha no primeiro.
      for (const pessoa of p.para) {
        try {
          const { id } = await abrirDireta(pessoa);
          aplicarMensagem(cliente, eu, await enviarConsulta(id, { chave: (chaves.current[pessoa] ??= crypto.randomUUID()), consulta: p.consulta, texto: p.texto, comContas: p.comContas }));
          setFeitas((x) => ({ ...x, [pessoa]: id })); setMarcadas((x) => x.filter((m) => m !== pessoa));
        } catch (e) { setFalhas((x) => ({ ...x, [pessoa]: mensagemDe(e instanceof Error ? e : null) ?? "Não foi possível enviar." })); }
      }
    }, meta: { discreto: true },
    onSettled: () => { void cliente.invalidateQueries({ queryKey: ["acessos", eu] }); },
  });
  // Outra consulta, ou a mesma com outra coisa à vista, é outro envio.
  useEffect(() => () => { setFeitas({}); setFalhas({}); chaves.current = {}; }, [consulta, comContas]);
  useEffect(() => () => { setMarcadas([]); setNota(""); }, [consulta]);
  const colegas = equipa.filter((p) => p.id !== eu && !p.suspensa), porEnviar = colegas.filter((p) => !feitas[p.id]), escolhidas = porEnviar.filter((p) => marcadas.includes(p.id));
  const enviadas = colegas.filter((p) => feitas[p.id]), falhou = escolhidas.filter((p) => falhas[p.id]);
  return {
    porGuardar: consulta === null, aCarregar: pessoas.isPending, repetir: pessoas.error && !pessoas.data ? () => { void pessoas.refetch(); } : null, nenhuma: !colegas.length, responsavel: conta?.tipo === "lojista",
    pessoas: colegas.map((p) => ({ id: p.id, nome: p.nome, iniciais: iniciaisDe(p.nome), tom: tomDe(p.id), ligada: p.ligada, detalhe: p.funcao === "lojista" ? "Responsável" : "Vendedor", escolhida: marcadas.includes(p.id), enviada: !!feitas[p.id], erro: falhas[p.id] ?? null })),
    todas: porEnviar.length > 0 && escolhidas.length === porEnviar.length, marcarTodas: porEnviar.length > 1 ? () => setMarcadas(escolhidas.length === porEnviar.length ? [] : porEnviar.map((p) => p.id)) : null,
    quantas: escolhidas.length, escolher: (id: string) => setMarcadas((x) => (x.includes(id) ? x.filter((m) => m !== id) : [...x, id])),
    nota, escrever: (t: string) => { setNota(t); chaves.current = {}; },
    aEnviar: envio.isPending,
    erro: pessoas.error && !pessoas.data ? pessoas.error.message : falhou.length && !envio.isPending ? `Não foi possível enviar a ${falhou.map((p) => p.nome).join(", ")}. Selecione Enviar para tentar novamente.` : null,
    aviso: enviadas.length && !envio.isPending ? `Enviado a ${enviadas.map((p) => p.nome).join(", ")}.` : null,
    href: enviadas.length === 1 ? enderecoConversa(feitas[enviadas[0].id]) : null,
    enviar: () => {
      if (!consulta || !escolhidas.length || envio.isPending) return;
      setFalhas({});
      envio.mutate({ consulta, para: escolhidas.map((p) => p.id), texto: nota.trim(), comContas });
    },
  };
}
