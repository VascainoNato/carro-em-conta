"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent } from "react";
import { z } from "zod";
import { capitalizar } from "@/lib/formatar";
import { ErroHttp } from "@/lib/http";
import { escreverEuros } from "@/lib/mascara";
import { campoLucro, lerObjetivo, regraLucro, SEM_OBJETIVO, unidadeDe } from "@/lib/objetivo";
import { lerExatoOuIntervalo } from "@/lib/intervalo";
import { cortar } from "@/lib/registo";
import { regras, validar, type Erros } from "@/lib/regras";
import { AVISOS } from "@/lib/vistaGaragem";
import { juntarViatura, mudarViatura } from "@/services/garagem.service";
import { useAcoes, useFormulario } from "@/stores/formulario.store";
import { abrirJanelaGaragem, avisarGaragem, irParaPasso, useGaragemStore } from "@/stores/garagem.store";
import type { MarcaCatalogo } from "@/types/avaliacao.types";
import type { CampoEscolha, CampoFormulario, CampoIntervalo, CampoTexto } from "@/types/ecra.types";
import type { Frequencia, PedidoViatura } from "@/types/garagem.types";
import type { Etapa } from "@/types/percurso.types";
import { aplicarEscolha, campoAno, campoKm, CARRO, COMBUSTIVEIS, FALTAS, modelosDe, montarEscolhas, preencherCom, semErrosDe, soOPrimeiro, VAZIO as CARRO_VAZIO, type Valores } from "./useAvaliacao";
import { PEDIDO_CATALOGO } from "./useCatalogo";
import { mensagemDe } from "./useCodigo";
import { useConta } from "./useConta";
import { acertarGaragem, useDadosViatura } from "./useGaragem";

/** Os campos que se podem não saber. */
const POR_SABER = ["km", "combustivel", "caixa", "anunciado", "preco", "reparacao", "objetivo", "custoDia"] as const;
type PorSaber = (typeof POR_SABER)[number];
/** O que se pergunta em cada passo. O último é só das lojas. */
const PASSOS: { titulo: string; texto: string; campos: (keyof Escrito)[] }[] = [
  { titulo: "O veículo", texto: "O que precisamos para encontrar o preço de mercado.", campos: ["marca", "grupo", "modelo", "ano", "anoMin", "anoMax"] },
  { titulo: "Detalhes", texto: "Quanto mais souber, mais parecidos são os veículos da comparação.", campos: ["km", "combustivel", "caixa", "nome", "aviso"] },
  { titulo: "No stand", texto: "Só contamos com o que indicar. Pode completar mais tarde.", campos: ["entradaEm", "anunciado", "preco", "reparacao", "objetivo", "custoDia"] },
];
const passoDe = (erros: Erros<Escrito>) => Math.max(0, PASSOS.findIndex((p) => p.campos.some((c) => erros[c])));
/** Os campos do carro são os das consultas. "preco" é o que o stand pagou e "reparacao" as despesas. */
interface Escrito extends Valores { nome: string; aviso: string; entradaEm: string; custoDia: string; anunciado: string; iva: boolean; /** Os campos com a roda "Não sei" ligada. O que lá se escreveu fica guardado. */ naoSei: PorSaber[] }
const VAZIO: Escrito = { ...CARRO_VAZIO, nome: "", aviso: "mensal", entradaEm: "", custoDia: "", anunciado: "", iva: true, naoSei: [] }, SEM_ERROS: Erros<Escrito> = {};
const COMUM = CARRO.extend({ km: regras.kmOpcional, nome: regras.textoOpcional(60).transform((t) => t || null), aviso: z.string().transform((t) => (t || null) as Frequencia | null) });
const LOJA = z.object({ entradaEm: regras.obrigatorio("Indique quando o veículo entrou no stand.").pipe(z.iso.date("Indique uma data completa.")), preco: regras.eurosOpcional, reparacao: regras.eurosOpcional, custoDia: regras.eurosOpcional, anunciado: regras.eurosOpcional });
/** Os nomes dos campos na API e aqui. */
const DA_API: Record<string, keyof Escrito> = { "loja.entradaEm": "entradaEm", "loja.precoCompra": "preco", "loja.despesas": "reparacao", "loja.objetivo": "objetivo", "loja.custoDia": "custoDia", "loja.anunciado": "anunciado" };
const camposDaApi = (e: unknown): Erros<Escrito> => (e instanceof ErroHttp ? Object.fromEntries(e.campos.map((c) => [DA_API[c.campo] ?? c.campo, c.mensagem])) : {});
const ESCOLHER = { valor: "", rotulo: "Escolher" }, CAIXAS = [ESCOLHER, ...["manual", "automatica"].map((valor) => ({ valor, rotulo: capitalizar(valor) }))];

/** O ano atual da loja no relógio de quem visita: AAAA-MM-DD. */
const hoje = () => new Intl.DateTimeFormat("sv-SE").format(new Date());

/** Valida o carro e, numa loja, as contas do stand. */
export function lerViatura(escrito: Escrito, daLoja: boolean): { pedido?: PedidoViatura; erros: Erros<Escrito> } {
  const v: Escrito = { ...escrito, ...Object.fromEntries(escrito.naoSei.map((c) => [c, ""])) };
  const carro = validar(COMUM, v), ano = lerExatoOuIntervalo(v, "ano", regras.ano, FALTAS.ano), em = unidadeDe(v, "vender"), loja = validar(LOJA, v), lucro = v.objetivo.trim() ? validar(z.object({ objetivo: regraLucro(em, "Indique quanto quer ganhar.") }), v) : { dados: { objetivo: null }, erros: {} };
  const erros: Erros<Escrito> = { ...soOPrimeiro(carro.erros), ...ano.erros, ...(daLoja && { ...loja.erros, ...lucro.erros }) };
  if (!carro.dados || !ano.dados || (daLoja && (!loja.dados || !lucro.dados))) return { erros };
  const { marca, modelo, km, combustivel, caixa, nome, aviso } = carro.dados, l = loja.dados;
  return { erros, pedido: { marca, modelo, ...ano.dados, km, combustivel, caixa, nome, aviso, loja: daLoja && l ? { entradaEm: l.entradaEm, precoCompra: l.preco || null, despesas: l.reparacao, objetivo: lucro.dados!.objetivo, objetivoEm: em, iva: v.iva, custoDia: l.custoDia, anunciado: l.anunciado || null } : null } };
}
/** O formulário com o que está guardado. */
export function escreverViatura(v: PedidoViatura, catalogo: MarcaCatalogo[]): Escrito {
  const l = v.loja, sabe: Record<PorSaber, unknown> = { km: v.km, combustivel: v.combustivel, caixa: v.caixa, anunciado: l?.anunciado, preco: l?.precoCompra, reparacao: l?.despesas, objetivo: l?.objetivo, custoDia: l?.custoDia };
  return {
    ...VAZIO, ...preencherCom({ ...v, km: v.km } as Parameters<typeof preencherCom>[0], catalogo), nome: v.nome ?? "", aviso: v.aviso ?? "", naoSei: POR_SABER.filter((c) => sabe[c] == null),
    ...(l && { entradaEm: l.entradaEm, preco: escreverEuros(l.precoCompra), reparacao: escreverEuros(l.despesas), custoDia: escreverEuros(l.custoDia), anunciado: escreverEuros(l.anunciado), iva: l.iva, ...(l.objetivo === null ? SEM_OBJETIVO : lerObjetivo({ objetivo: l.objetivo, objetivoEm: l.objetivoEm })) }),
  };
}
/** Um carro que veio de um ficheiro pode ter um modelo que hoje ninguém anuncia. Sem isto, não se podia alterar. */
export function comEsteCarro(catalogo: MarcaCatalogo[], carro: { marca: string; modelo: string } | undefined): MarcaCatalogo[] {
  if (!carro || modelosDe(catalogo, carro.marca).some((m) => m.modelo === carro.modelo)) return catalogo;
  const novo = { modelo: carro.modelo, anuncios: 0, grupo: null, versao: null };
  return catalogo.some((m) => m.marca === carro.marca) ? catalogo.map((m) => (m.marca === carro.marca ? { ...m, modelos: [...m.modelos, novo] } : m)) : [...catalogo, { marca: carro.marca, modelos: [novo] }];
}

export function useJanelaViatura() {
  const cliente = useQueryClient(), { conta } = useConta(), janela = useGaragemStore((s) => s.janela), daLoja = !!conta?.loja;
  const aberta = janela?.tipo === "carro", id = aberta ? janela.id : null, { data: antes, error: falhou } = useDadosViatura(id), { data: lido } = useQuery({ ...PEDIDO_CATALOGO, enabled: aberta });
  const catalogo = comEsteCarro(lido ?? [], antes), { loja, escrito: v, erros, setEscrito, setErros, falhar, limpar } = useFormulario(VAZIO, SEM_ERROS);
  const passo = useGaragemStore((s) => s.passo), passos = PASSOS.slice(0, daLoja ? 3 : 2), ultimo = passo === passos.length - 1;
  /** Abre o passo do primeiro campo por corrigir. */
  const corrigir = (e: Erros<Escrito>) => { irParaPasso(passoDe(e)); falhar(e); };
  const { mutate, isPending, error, reset } = useMutation({
    mutationFn: (p: PedidoViatura) => (id ? mudarViatura(id, p) : juntarViatura(p)), meta: { discreto: true },
    onSuccess: () => { abrirJanelaGaragem(null); avisarGaragem(id ? "Alterações guardadas." : "Veículo adicionado à garagem."); void acertarGaragem(cliente, conta?.id); },
    onError: (e) => { const campos = camposDaApi(e); if (Object.keys(campos).length) corrigir(campos); },
  });
  const pronto = !!lido && (id === null || !!antes);
  const comecar = useEffectEvent(() => { limpar(); reset(); setEscrito(antes ? escreverViatura(antes, catalogo) : { ...VAZIO, entradaEm: daLoja ? hoje() : "" }); });
  useEffect(() => { if (aberta && pronto) comecar(); }, [aberta, pronto, id]);
  function guardar() {
    if (isPending || !pronto) return;
    const { pedido, erros: e } = lerViatura(v, daLoja);
    if (pedido) mutate(pedido); else corrigir(e);
  }
  /** Só avança com este passo bem preenchido. Os seguintes ainda não se viram. */
  function continuar() {
    if (!pronto) return;
    const { erros: e } = lerViatura(v, daLoja), daqui = Object.fromEntries(passos[passo].campos.flatMap((c) => (e[c] ? [[c, e[c]]] : []))) as Erros<Escrito>;
    if (Object.keys(daqui).length) falhar(daqui); else { setErros(SEM_ERROS); irParaPasso(passo + 1); }
  }
  // Ao alterar, guarda-se em qualquer passo: quem só vem mudar o preço não tem de os percorrer.
  const submeter = ultimo || id ? guardar : continuar;
  const semErro = (campo: string) => { if (error) reset(); setErros((e) => ({ ...e, ...semErrosDe(campo) })); };
  useAcoes(loja, { avancar: submeter, alterar: (campo, valor) => { semErro(campo); setEscrito((x) => ({ ...x, ...aplicarEscolha(x, campo, valor, catalogo, "vender") })); } });
  const euros = (campo: "preco" | "reparacao" | "custoDia" | "anunciado", rotulo: string, ajuda?: string): CampoFormulario => ({ id: campo, rotulo, mascara: "euros", valor: v[campo], erro: erros[campo], ajuda });
  const texto = (campo: "nome" | "entradaEm", rotulo: string, resto: Partial<CampoTexto> = {}): CampoTexto => ({ id: campo, rotulo, valor: v[campo], erro: erros[campo], autoComplete: "off", ...resto });
  const campos: (CampoEscolha | CampoFormulario | CampoIntervalo | CampoTexto)[] = [
    () => [...montarEscolhas(v, catalogo, erros), campoAno(v, erros)],
    () => [
      campoKm(v, erros, "Quilómetros").exato!, { id: "combustivel", rotulo: "Combustível", valor: v.combustivel, opcoes: COMBUSTIVEIS.map((o) => (o.valor ? o : ESCOLHER)) }, { id: "caixa", rotulo: "Caixa", valor: v.caixa, opcoes: CAIXAS },
      texto("nome", "Nome (opcional)", { ajuda: "Para o reconhecer, por exemplo a matrícula." }), { id: "aviso", rotulo: "Aviso do preço de mercado", valor: v.aviso, opcoes: AVISOS },
    ],
    () => [texto("entradaEm", "Entrou no stand em", { tipo: "date" }), euros("anunciado", "Preço anunciado"), euros("preco", "Preço de compra"), euros("reparacao", "Despesas"), campoLucro(v, "vender", erros.objetivo), euros("custoDia", "Custo por dia parado", "Por exemplo, o espaço e o seguro.")],
  ][passo]();
  return {
    aberta, novo: id === null, pronto, loja, daLoja, submeter, aEnviar: isPending, ultimo, passo, titulo: passos[passo].titulo, texto: passos[passo].texto,
    etapas: passos.map((p, i): Etapa => ({ id: p.titulo, nome: p.titulo, estado: i < passo ? "feita" : i === passo ? "atual" : "por-fazer" })),
    campos: campos.map((campo) => {
      const c = POR_SABER.find((x) => x === campo.id), ligado = !!c && v.naoSei.includes(c);
      return {
        campo: ligado ? { ...campo, valor: "", erro: undefined } : campo,
        naoSei: c ? { ligado, mudar: (sim: boolean) => { semErro(c); setEscrito((x) => ({ ...x, naoSei: sim ? [...x.naoSei, c] : x.naoSei.filter((y) => y !== c) })); } } : null,
      };
    }),
    iva: daLoja && ultimo ? { valor: v.iva, mudar: (iva: boolean) => setEscrito((x) => ({ ...x, iva })) } : null,
    /** O nome que se escreve aparece na placa da garagem. */
    placa: cortar(v.nome.trim() || (daLoja ? "O seu stand" : "A sua garagem")), avanco: passo / (passos.length - 1),
    continuar: ultimo ? null : continuar, voltar: passo ? () => { setErros(SEM_ERROS); irParaPasso(passo - 1); } : null,
    erro: falhou && !antes ? falhou.message : error && Object.keys(camposDaApi(error)).length ? null : mensagemDe(error), fechar: () => abrirJanelaGaragem(null),
  };
}
