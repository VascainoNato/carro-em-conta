"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useEffectEvent } from "react";
import { z } from "zod";
import { formatarEuros } from "@/lib/formatar";
import { ErroHttp } from "@/lib/http";
import { escreverEuros } from "@/lib/mascara";
import { campoLucro, comUnidade, lerObjetivo, mudarUnidade, regraLucro, unidadeDe, type Objetivo } from "@/lib/objetivo";
import { camposPreco, escreverPreco, lerPreco, montarPontos, NOMES_PONTO, PONTOS, SEM_PRECO, textoIva, textoPreco, valorAgora, type EscritoPreco } from "@/lib/preco";
import { acoesDe, chaveDaAcao, EFEITOS, OPCOES_MOTIVO } from "@/lib/processos";
import { regras, validar, type Erros } from "@/lib/regras";
import { TONS } from "@/lib/tons";
import { experimentarContas } from "@/services/processo.service";
import { useAcoes, useFormulario } from "@/stores/formulario.store";
import { abrirJanelaProcesso, escolherAcao, useQuadroStore } from "@/stores/quadro.store";
import type { CampoFormulario } from "@/types/ecra.types";
import type { Acao, CorrecaoContas, MotivoPerda, Ponto, Pontos, Preco } from "@/types/processo.types";
import type { VistaPonto } from "@/components/quadro/PontosAlterar";
import { useAtraso } from "./useAtraso";
import { useColunas } from "./useColunas";
import { useConta } from "./useConta";
import { montarConsulta } from "./useConsultas";
import { usePrecoVisto } from "./usePrecoVisto";
import { chaveDetalhe, useAgir, useDetalhe } from "./useProcesso";

interface Escrito extends Objetivo, EscritoPreco { reparacao: string; iva: "sim" | ""; valor: string; minimo: string; precoFinal: string; motivo: string; mensagem: string; carro: string; outro: string; pontos: Ponto[] }
const VAZIO: Escrito = { objetivo: "", objetivoEm: "euros", ...SEM_PRECO, reparacao: "", iva: "", valor: "", minimo: "", precoFinal: "", motivo: "", mensagem: "", carro: "", outro: "", pontos: [] }, SEM_ERROS: Erros<Escrito> = {};
const TEXTOS: Record<Acao, { texto: string; botao: string }> = {
  pedir: { texto: "O gerente recebe um aviso no site e por email.", botao: "Pedir avaliação" },
  aprovar: { texto: "A consulta original fica guardada e quem a fez vê a diferença.", botao: "Aprovar" },
  devolver: { texto: "Quem fez a consulta vê cada ponto e pode aceitar ou responder.", botao: "Pedir alterações" },
  aceitar: { texto: "A consulta fica aprovada com estes valores. O gerente recebe um aviso.", botao: "Aceitar alterações" },
  recusar: { texto: "Quem fez a consulta recebe o motivo e pode pedir uma nova avaliação.", botao: "Recusar" },
  propor: { texto: "A consulta passa para a coluna das propostas. Nada é enviado ao cliente.", botao: "Passar a proposta" },
  fechar: { texto: "Indique o preço final. Conta para o desempenho da loja.", botao: "Guardar" },
  mover: { texto: "A consulta muda de coluna.", botao: "Mover" },
  perder: { texto: "O motivo ajuda a perceber porque se perdem negócios.", botao: "Guardar" },
};
const NOTAS: Partial<Record<Acao, string>> = { recusar: "Porque recusa", perder: "Nota (opcional)", fechar: "Nota (opcional)" };
/** A API diz o caminho do campo; aqui, cada um tem um nome só. */
const DA_API: Record<string, keyof Escrito> = { de: "precoDe", ate: "precoAte", pedido: "pontos" };
const campoDaApi = (caminho: string) => { const nome = caminho.split(".").at(-1)!; return DA_API[nome] ?? (nome in VAZIO ? nome as keyof Escrito : null); };
const esquemaContas = (v: Escrito, comprar: boolean) => z.object({ objetivo: regraLucro(unidadeDe(v, comprar ? "comprar" : "vender"), "Indique o lucro pretendido."), reparacao: regras.eurosOpcional });
const iguais = (a: CorrecaoContas, b: CorrecaoContas) => a.objetivo === b.objetivo && (a.objetivoEm ?? "euros") === (b.objetivoEm ?? "euros") && a.reparacao === b.reparacao && a.iva === b.iva;

/** A janela de uma ação: pede só o que ela precisa. Usa sempre o estado mais recente da consulta. */
export function useJanelaProcesso() {
  const janela = useQuadroStore((s) => s.janela), id = janela?.id ?? null, { data, error: semDados } = useDetalhe(id), { enviar, reporErro, aEnviar, erro, mensagem } = useAgir();
  const { loja, escrito, erros, setEscrito, setErros, falhar, limpar } = useFormulario(VAZIO, SEM_ERROS);
  const { colunas } = useColunas(), possiveis = janela && data ? acoesDe(data.processo, colunas).filter((a) => janela.acoes.includes(a.acao)) : [];
  // Com uma só, não há o que escolher. Com várias, primeiro vê-se a lista.
  const escolhida = possiveis.length === 1 ? possiveis[0] : possiveis.find((a) => chaveDaAcao(a) === janela?.escolhida), acao = escolhida?.acao ?? null, contas = data?.contas ?? null, versao = data?.processo.versao;
  const comprar = !!data && data.consulta.tipo !== "comparacao" && (data.consulta.contas?.operacao ?? data.consulta.entrada.operacao) === "comprar", operacao = comprar ? "comprar" : "vender";
  const pedido = data?.processo.pedido ?? null, posicao = data?.processo.posicao ?? null;
  // Cada janela começa com os valores que a consulta tem agora. Ao responder ao gerente, com os que ele pediu.
  const comecar = useEffectEvent(() => {
    limpar(); reporErro();
    const p: Pontos = (acao === "pedir" && pedido) || {};
    setEscrito({
      ...VAZIO, ...(contas && { ...lerObjetivo(p.lucro ?? contas), reparacao: escreverEuros(p.reparacao ?? contas.reparacao), iva: p.iva ?? contas.iva ? "sim" as const : "" as const }),
      ...(acao === "pedir" ? escreverPreco(p.preco ?? posicao) : acao === "devolver" && { precoEm: "certo" as const }),
      ...(acao === "aprovar" && posicao && { valor: escreverEuros(posicao.ate), minimo: escreverEuros(posicao.de) }),
    });
  });
  useEffect(() => { comecar(); }, [id, versao, acao]);

  const pede = (p: Ponto) => acao === "devolver" && escrito.pontos.includes(p);
  /** O gerente corrige as contas todas ao aprovar; ao pedir alterações, só os pontos que escolheu. */
  const corrige = contas !== null && (acao === "aprovar" || (acao === "pedir" && data?.processo.estado !== "consulta") || pede("lucro") || pede("reparacao") || pede("iva"));
  function lerContas(): { contas: CorrecaoContas | null; erros: Erros<Escrito> } {
    if (!corrige || !contas) return { contas: null, erros: {} };
    const base = acao === "devolver" ? { ...escrito, ...(!pede("lucro") && lerObjetivo(contas)), ...(!pede("reparacao") && { reparacao: escreverEuros(contas.reparacao) }) } : escrito, { dados, erros: e } = validar(esquemaContas(base, comprar), base);
    return { erros: e, contas: dados ? { objetivo: dados.objetivo, ...comUnidade(unidadeDe(base, operacao)), reparacao: dados.reparacao ?? 0, iva: acao === "devolver" ? (pede("iva") ? !contas.iva : contas.iva) : base.iva === "sim" } : null };
  }
  const { contas: novas, erros: errosContas } = lerContas(), mudou = !!novas && !!contas && !iguais(novas, contas);
  const texto = useAtraso(mudou ? JSON.stringify(novas) : null);
  const { data: previsto, error: impossivel } = useQuery({ queryKey: [...chaveDetalhe(useConta().conta?.id, id), "contas", versao, texto], queryFn: ({ signal }) => experimentarContas(id!, JSON.parse(texto!), signal), enabled: texto !== null && id !== null, retry: false, meta: { discreto: true } });

  const aprovado = validar(z.object({ valor: contas ? regras.eurosOpcional : regras.preco("Indique o preço."), minimo: regras.eurosOpcional }), escrito), lido = lerPreco(escrito);
  /** O preço que se está a escrever ou, sem ele, o que já está indicado. */
  const emVista: Preco | null = acao === "pedir" ? lido.preco : acao === "devolver" ? (pede("preco") ? lido.preco : pede("lucro") || pede("reparacao") || pede("iva") ? posicao : null) : acao === "aceitar" ? pedido?.preco ?? null
    : acao === "aprovar" && aprovado.dados?.valor ? { de: aprovado.dados.minimo && aprovado.dados.minimo < aprovado.dados.valor ? aprovado.dados.minimo : null, ate: aprovado.dados.valor } : null;
  const precos = usePrecoVisto(id, versao, emVista, mudou ? novas : null);

  /** Só os pontos escolhidos, cada um com um valor diferente do de agora. */
  function lerPontos(): { pedido: Pontos | null; erros: Erros<Escrito> } {
    if (!escrito.pontos.length) return { pedido: null, erros: { pontos: "Escolha pelo menos um ponto." } };
    const textos = validar(z.object({ carro: pede("carro") ? regras.texto(1, 500, "Diga o que falta confirmar.") : z.string(), outro: pede("outro") ? regras.texto(1, 500, "Escreva o que quer alterar.") : z.string() }), escrito);
    const e: Erros<Escrito> = { ...(pede("preco") && lido.erros), ...errosContas, ...textos.erros }, igual = "Indique um valor diferente do atual.";
    if (novas && contas && pede("lucro") && novas.objetivo === contas.objetivo && (novas.objetivoEm ?? "euros") === (contas.objetivoEm ?? "euros")) e.objetivo ??= igual;
    if (novas && contas && pede("reparacao") && novas.reparacao === contas.reparacao) e.reparacao ??= igual;
    if (Object.keys(e).length) return { pedido: null, erros: e };
    return { erros: {}, pedido: { ...(pede("preco") && { preco: lido.preco! }), ...(novas && pede("lucro") && { lucro: { objetivo: novas.objetivo, ...(novas.objetivoEm && { objetivoEm: novas.objetivoEm }) } }), ...(novas && pede("reparacao") && { reparacao: novas.reparacao }), ...(novas && pede("iva") && { iva: novas.iva }), ...(pede("carro") && { carro: textos.dados!.carro }), ...(pede("outro") && { outro: textos.dados!.outro }) } };
  }
  function submeter() {
    if (!janela || !acao || versao === undefined || aEnviar) return;
    const base = { id: janela.id, versao, acao }, nota = validar(z.object({ mensagem: acao === "recusar" ? regras.texto(1, 500, "Escreva o motivo.") : regras.textoOpcional(500) }), escrito), msg = nota.dados?.mensagem || null, corrigidas = mudou ? novas : null;
    /** Envia se nada estiver por corrigir. */
    const seguir = (e: Erros<Escrito>, resto: object) => { const todos = { ...e, ...nota.erros }; return Object.keys(todos).length ? falhar(todos) : enviar({ ...base, ...resto }); };
    if (acao === "propor" || acao === "aceitar") return enviar(base);
    if (acao === "mover") return enviar({ ...base, coluna: escolhida?.coluna });
    if (acao === "fechar") { const r = validar(z.object({ precoFinal: regras.preco("Indique o preço final.") }), escrito); return seguir(r.erros, { precoFinal: r.dados?.precoFinal, mensagem: msg }); }
    if (acao === "perder") return seguir(escrito.motivo ? {} : { motivo: "Escolha o motivo." }, { motivo: escrito.motivo as MotivoPerda, mensagem: msg });
    if (acao === "recusar") return seguir({}, { mensagem: msg });
    if (acao === "devolver") { const r = lerPontos(); return seguir(r.erros, { pedido: r.pedido, mensagem: msg }); }
    if (acao === "pedir") return seguir({ ...errosContas, ...lido.erros }, { mensagem: msg, contas: corrigidas, posicao: lido.preco });
    const { valor = null, minimo = null } = aprovado.dados ?? {};
    seguir({ ...errosContas, ...aprovado.erros, ...(valor && minimo && minimo >= valor && { minimo: `Indique um valor abaixo de ${formatarEuros(valor)}.` }) }, { mensagem: msg, contas: corrigidas, valor: valor || null, minimo: minimo || null });
  }
  useAcoes(loja, {
    alterar: (campo, valor) => { reporErro(); setEscrito((v) => ({ ...v, ...(campo === "objetivoEm" ? mudarUnidade(v, valor, operacao) : { [campo]: valor }) })); setErros((e) => ({ ...e, [campo]: undefined, ...(campo === "objetivoEm" && { objetivo: undefined }), ...(campo === "precoEm" && { precoDe: undefined, precoAte: undefined }) })); },
    avancar: submeter,
  });

  const daApi: Erros<Escrito> = {};
  if (erro instanceof ErroHttp) for (const c of erro.campos) { const campo = campoDaApi(c.campo); if (campo) daApi[campo] ??= c.mensagem; }
  const erroDe = (c: keyof Escrito) => erros[c] ?? daApi[c], errosPreco = { precoDe: erroDe("precoDe"), precoAte: erroDe("precoAte") };
  const preco = comprar ? "Preço máximo a pagar" : "Preço a anunciar", numero = (campo: "reparacao" | "valor" | "minimo" | "precoFinal", rotulo: string, ajuda?: string): CampoFormulario => ({ id: campo, rotulo, valor: escrito[campo], mascara: "euros", erro: erroDe(campo), ajuda });
  const lucro: CampoFormulario = data?.profissional ? campoLucro(escrito, operacao, erroDe("objetivo")) : { id: "objetivo", rotulo: comprar ? "Quanto quer poupar" : "Quanto quer receber", valor: escrito.objetivo, mascara: "euros", erro: erroDe("objetivo") };
  const campos = !acao || !data ? [] : [
    ...(acao === "pedir" ? camposPreco(escrito, errosPreco, { comprar, limite: false }) : []),
    ...(acao === "aprovar" ? [
      numero("valor", contas ? `${preco} (opcional)` : preco, contas ? "Sem valor, fica o que as contas dão." : "Não há preço de mercado para fazer as contas."),
      numero("minimo", comprar ? "Preço por onde começar (opcional)" : "Mínimo a aceitar (opcional)", comprar ? undefined : "Uma proposta ao cliente não desce deste valor."),
    ] : []),
    ...(acao === "fechar" ? [numero("precoFinal", comprar ? "Preço por que comprou" : "Preço por que vendeu")] : []),
    ...(acao === "perder" ? [{ id: "motivo", rotulo: "Motivo", valor: escrito.motivo, opcoes: OPCOES_MOTIVO, erro: erroDe("motivo") }] : []),
  ];
  const agora = { preco: posicao, contas }, CAMPOS_PONTO: Record<Ponto, VistaPonto["campos"]> = {
    preco: camposPreco(escrito, errosPreco, { comprar, limite: true }), lucro: [lucro], reparacao: [numero("reparacao", "Valor pedido")], iva: [],
    carro: [{ id: "carro", rotulo: "O que falta confirmar", valor: escrito.carro, area: true, erro: erroDe("carro"), ajuda: "A consulta não muda. Com outros dados, faz-se uma consulta nova." }], outro: [{ id: "outro", rotulo: "Descreva a alteração", valor: escrito.outro, area: true, erro: erroDe("outro") }],
  };
  const detalhePonto = (p: Ponto) => (p === "carro" ? "Versão, ano ou quilómetros por confirmar" : p === "outro" ? "Escreva o que precisa" : p === "iva" && contas ? `Agora: ${textoIva(contas.iva).toLowerCase()}. Passa a ${textoIva(!contas.iva).toLowerCase()}` : `Agora: ${valorAgora(p, agora)}`);
  const hoje = new Date(), valorAtual = data && "valor" in data.consulta ? data.consulta.valor : null, mostraContas = corrige && (acao !== "devolver" || mudou), rotulo = emVista ? "As contas dão" : preco;
  return {
    loja, aberta: janela !== null, fechar: () => abrirJanelaProcesso(null), acao, titulo: escolhida ? escolhida.nome : data ? "Para onde segue?" : "A carregar…", textos: acao ? TEXTOS[acao] : null,
    carro: data ? `${montarConsulta(data.consulta, hoje).titulo} · ${data.consulta.numero}` : null,
    /** A lista, enquanto não se escolheu. */ opcoes: escolhida ? null : possiveis.map((a) => ({ ...a, chave: chaveDaAcao(a), efeito: EFEITOS[a.acao], escolher: () => escolherAcao(chaveDaAcao(a)) })),
    /** De volta à lista ou, sem ela, fecha. */ voltar: () => (possiveis.length > 1 ? escolherAcao(undefined) : abrirJanelaProcesso(null)),
    /** O que quem fez a consulta quer apresentar, para o gerente decidir. */ indicado: data && acao === "aprovar" ? { quem: data.autor.nome, preco: textoPreco(posicao) } : null,
    /** Ao aceitar, tudo o que passa a valer. */ aceite: acao === "aceitar" && pedido ? montarPontos(pedido, data?.eventos.find((e) => e.acao === "devolver")?.dados.agora ?? agora) : null,
    campos, pontos: acao === "devolver" && data ? {
      lista: PONTOS.filter((p) => p === "preco" || p === "carro" || p === "outro" || (contas && (p !== "iva" || data.profissional))).map((p): VistaPonto => ({ id: p, nome: NOMES_PONTO[p], detalhe: detalhePonto(p), marcado: escrito.pontos.includes(p), campos: CAMPOS_PONTO[p] })), erro: erroDe("pontos"),
      marcar: (p: Ponto) => { reporErro(); setErros((e) => ({ ...e, pontos: undefined })); setEscrito((v) => ({ ...v, pontos: v.pontos.includes(p) ? v.pontos.filter((x) => x !== p) : [...v.pontos, p] })); },
    } : null,
    /** As contas da consulta. Ficam recolhidas, a não ser que haja lá alguma coisa para ver. */
    corrigir: corrige && acao !== "devolver" && data ? { campos: [lucro, numero("reparacao", "Reparações e despesas")], aberto: Boolean(erroDe("objetivo") || erroDe("reparacao") || (acao === "pedir" && pedido && (pedido.lucro || pedido.reparacao !== undefined || pedido.iva !== undefined))), iva: data.profissional ? { valor: escrito.iva === "sim", mudar: (v: boolean) => setEscrito((e) => ({ ...e, iva: v ? "sim" as const : "" as const })) } : null } : null,
    nota: acao && data && !["propor", "mover", "aceitar"].includes(acao) ? [{ id: "mensagem", rotulo: NOTAS[acao] ?? "Mensagem (opcional)", valor: escrito.mensagem, area: true, linhas: acao === "pedir" || acao === "devolver" ? 2 : undefined, erro: erroDe("mensagem") }] : [],
    precos,
    /** Como fica o preço com os valores escritos. Com um preço em vista, a resposta é a dele: duas confundiam. */
    resultado: !mostraContas ? null : mudou ? { rotulo, valor: impossivel ? "Não é possível" : previsto ? (previsto.valor > 0 ? formatarEuros(previsto.valor) : "Não é possível") : "A calcular…", veredicto: previsto?.veredicto && !emVista ? { tom: TONS[previsto.veredicto.codigo], mensagem: previsto.veredicto.mensagem } : null, antes: valorAtual === null ? null : formatarEuros(valorAtual) }
      : { rotulo, valor: valorAtual === null ? "Sem valor" : formatarEuros(valorAtual), veredicto: null, antes: null },
    pronto: !!data, erro: semDados && !data ? semDados.message : Object.keys(daApi).length ? null : mensagem, aEnviar, submeter,
  };
}
