"use client";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { assuntoDe, montarConversa, montarMensagens, nomeDaConversa, pessoasDe, porOrdem, recusaDe, souCliente, tipoDoFicheiro, tomDaConversa, tomDe } from "@/lib/chat";
import { FUNCOES } from "@/lib/equipa";
import { iniciaisDe, plural } from "@/lib/formatar";
import { refazerImagem } from "@/lib/imagem";
import { pode } from "@/lib/permissoes";
import { linkMeuPedido, linkPedidoStand } from "@/lib/solicitacoes";
import { simples } from "@/lib/texto";
import { abrirDireta, apagarMensagem, avisarQueEscreve, enviarAnexo, enviarConsulta, enviarMensagem, guardarGrupo, marcarLida, obterMensagens, urlAnexo } from "@/services/chat.service";
import { guardarAnexo, guardarEnvio, guardarRascunho, tirarEnvio, useChatStore, verConversas, CONVERSAS, CONVERSAS_MAXIMO } from "@/stores/chat.store";
import type { Conversa, Envio, FicheiroEscolhido } from "@/types/chat.types";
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
  return { conta, eu: conta?.id ?? "", daLoja: pode(conta, "chat:usar"), conversas, pessoas, lista: conversas.data ?? [], equipa: pessoas.data ?? [] };
}

/** A lista de conversas, e as janelas para começar uma ou mudar um grupo. */
export function useConversas() {
  const cliente = useQueryClient();
  const { conta, eu, daLoja, conversas, pessoas, lista, equipa } = useDadosChat();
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
  const agora = new Date(), nomeDe = (c: Conversa, id: string) => pessoasDe(c, equipa).find((p) => p.id === id)?.nome.split(" ")[0] ?? "Alguém";
  return {
    // Só se procura bem com todas: à primeira letra, pedem-se as que faltam.
    procura, procurar: (t: string) => { setProcura(t); if (t.trim() && haMais) pedirAte(CONVERSAS_MAXIMO); },
    mais: haMais ? { aPedir: conversas.isFetching, pedir: () => { if (!conversas.isFetching) pedirAte(quantas + CONVERSAS); } } : null,
    linhas: porOrdem(lista).filter((c) => simples(`${nomeDaConversa(c, equipa, eu)} ${assuntoDe(c) ?? ""}`).includes(simples(procura.trim()))).map((c) => ({ ...montarConversa(c, equipa, eu, agora), atual: c.id === aberta, escreve: aEscrever[c.id] ? `${c.tipo === "direta" ? "" : `${nomeDe(c, aEscrever[c.id])} está `}a escrever…` : null })),
    aberta: lista.some((c) => c.id === aberta) ? aberta : null, abrir: irPara,
    aCarregar: conversas.isPending || (daLoja && pessoas.isPending), erro: conversas.data && (pessoas.data || !daLoja) ? null : (conversas.error ?? pessoas.error)?.message ?? null, repetir: () => { void conversas.refetch(); if (daLoja) void pessoas.refetch(); },
    ligada, daLoja, gereGrupos: pode(conta, "chat:grupos"),
    novaConversa: () => abrirJanela({ modo: "pessoas", id: null, nome: "", escolhidas: [] }), novoGrupo: () => abrirJanela({ modo: "grupo", id: null, nome: "", escolhidas: [] }),
    mudarGrupo: (id: string) => { const c = lista.find((x) => x.id === id); if (c) abrirJanela({ modo: "grupo", id, nome: c.nome ?? "", escolhidas: c.participantes.map((p) => p.id).filter((p) => p !== eu) }); },
    janela: {
      aberta: janela !== null, modo: janela?.modo ?? "pessoas", nova: !janela?.id, fechar: () => setJanela(null), nome: janela?.nome ?? "", ocupada: direta.isPending || grupo.isPending, erro: mensagemDe(direta.error ?? grupo.error),
      pessoas: equipa.filter((p) => p.id !== eu && (!p.suspensa || janela?.escolhidas.includes(p.id))).map((p) => ({ id: p.id, nome: p.nome, iniciais: iniciaisDe(p.nome), tom: tomDe(p.id), detalhe: p.suspensa ? "Sem acesso" : p.ligada ? "Online" : FUNCOES[p.funcao], ligada: p.ligada, escolhida: !!janela?.escolhidas.includes(p.id) })),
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
    if (envio.anexo && !envio.anexoId) { envio = { ...envio, anexoId: (await enviarAnexo(envio.conversa, envio.anexo)).id }; guardarEnvio(envio); }
    aplicarMensagem(cliente, eu, await enviarMensagem(envio.conversa, { chave: envio.chave, texto: envio.texto, ...(envio.anexoId && { anexo: envio.anexoId }) }));
    tirarEnvio(envio.chave);
  // Se já chegou pela ligação, foi enviada: só a resposta é que se perdeu.
  } catch (erro) { if (useChatStore.getState().envios.some((x) => x.chave === envio.chave)) guardarEnvio({ ...envio, erro: mensagemDe(erro instanceof Error ? erro : null) ?? "Não foi possível enviar." }); }
}

/** Uma conversa aberta. */
export function useConversa(id: string) {
  const cliente = useQueryClient();
  const { conta, eu, lista, equipa } = useDadosChat();
  const conversa = lista.find((c) => c.id === id), pessoas = pessoasDe(conversa, equipa), comCliente = conversa?.cliente ?? null;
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
  const nomes = conversa?.participantes.map((p) => (p.id === eu ? "Eu" : pessoas.find((x) => x.id === p.id)?.nome.split(" ")[0])).filter(Boolean) ?? [];
  const nome = conversa ? nomeDaConversa(conversa, equipa, eu) : "";
  const agora = new Date();
  return {
    nome, iniciais: iniciaisDe(nome), tom: conversa ? tomDaConversa(conversa, eu) : null, assunto: assuntoDe(conversa), tipo: conversa?.tipo ?? "direta", ligada: !!outro?.ligada,
    detalhe: escreve ? `${conversa?.tipo === "direta" ? "" : `${pessoas.find((p) => p.id === escreve)?.nome.split(" ")[0] ?? "Alguém"} está `}a escrever…` : conversa?.tipo !== "direta" ? `${plural(nomes.length, "pessoa", "pessoas")}: ${nomes.join(", ")}` : outro?.suspensa || !outro ? "Sem acesso à loja" : outro.ligada ? "Online" : "Offline",
    podeMudar: conversa?.tipo === "grupo" && pode(conta, "chat:grupos"), fechada: comCliente ? (comCliente.aberta ? null : "Esta conversa terminou. Pode lê-la, mas não escrever.") : conversa?.tipo === "direta" && (!outro || outro.suspensa) ? "Esta pessoa já não tem acesso à loja. Pode ler a conversa, mas não escrever." : null,
    /** O pedido de que se está a falar, visto por cada lado. */ pedido: comCliente && (souCliente(conversa, eu) ? linkMeuPedido(comCliente.solicitacao) : linkPedidoStand(comCliente.solicitacao)),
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

/** A quem se pode enviar uma consulta dentro do site: a equipa da loja ou, para um particular, os stands com quem está a falar. */
export function useComQuem(): "loja" | "stands" | null {
  const { daLoja, lista } = useDadosChat();
  return daLoja ? "loja" : lista.some((c) => c.cliente?.aberta) ? "stands" : null;
}

/** Envia uma consulta já guardada a colegas, um a um, na conversa privada com cada um, ou nas conversas com clientes. O servidor lê o resultado e faz o PDF: daqui só vai o número dela, e se seguem as contas. */
export function useEnviarConsulta(consulta: string | null, comContas: boolean) {
  const cliente = useQueryClient();
  const { conta, eu, daLoja, lista, equipa, conversas, pessoas } = useDadosChat();
  const [marcadas, setMarcadas] = useState<string[]>([]), [nota, setNota] = useState("");
  /** A conversa de quem já recebeu, e o que falhou com os outros. */
  const [feitas, setFeitas] = useState<Record<string, string>>({}), [falhas, setFalhas] = useState<Record<string, string>>({});
  /** Aqui a chave é a da conversa, que já existe. */
  const comClientes = lista.filter((c) => c.cliente?.aberta);
  // A mesma chave por pessoa enquanto não chegar: repetir um envio que falhou a meio não envia duas vezes.
  const chaves = useRef<Record<string, string>>({});
  const envio = useMutation({
    mutationFn: async (p: { consulta: string; para: string[]; texto: string; comContas: boolean }) => {
      // Um de cada vez: o PDF é o mesmo, e o servidor só o desenha no primeiro.
      for (const pessoa of p.para) {
        try {
          const id = comClientes.some((c) => c.id === pessoa) ? pessoa : (await abrirDireta(pessoa)).id;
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
  const colegas = equipa.filter((p) => p.id !== eu && !p.suspensa).map((p) => ({ id: p.id, nome: p.nome, tom: tomDe(p.id), ligada: p.ligada, detalhe: FUNCOES[p.funcao] as string }));
  const todos = [...colegas, ...comClientes.map((c) => ({ id: c.id, nome: nomeDaConversa(c, equipa, eu), tom: tomDe(c.id), ligada: false, detalhe: `${daLoja ? "Cliente, não vê as contas" : "Stand"} · ${assuntoDe(c)}` }))];
  const porEnviar = todos.filter((p) => !feitas[p.id]), daEquipa = porEnviar.filter((p) => colegas.includes(p)), escolhidas = porEnviar.filter((p) => marcadas.includes(p.id));
  const todas = daEquipa.length > 0 && daEquipa.every((p) => marcadas.includes(p.id)), enviadas = todos.filter((p) => feitas[p.id]), falhou = escolhidas.filter((p) => falhas[p.id]);
  return {
    porGuardar: consulta === null, daLoja, aCarregar: daLoja ? pessoas.isPending : conversas.isPending, repetir: pessoas.error && !pessoas.data ? () => { void pessoas.refetch(); } : null, nenhuma: !todos.length, veTudo: pode(conta, "consultas:loja"),
    pessoas: todos.map((p) => ({ ...p, iniciais: iniciaisDe(p.nome), escolhida: marcadas.includes(p.id), enviada: !!feitas[p.id], erro: falhas[p.id] ?? null })),
    /** Só a equipa: um cliente escolhe-se sempre um a um. */ todas, marcarTodas: daEquipa.length > 1 ? () => setMarcadas((x) => [...x.filter((m) => !daEquipa.some((p) => p.id === m)), ...(todas ? [] : daEquipa.map((p) => p.id))]) : null,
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
