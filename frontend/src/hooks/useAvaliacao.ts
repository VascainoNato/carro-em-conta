"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { z } from "zod";
import { PEDIDO_CATALOGO } from "@/hooks/useCatalogo";
import { capitalizar, lerInteiro, nomeGrupo, plural, textoAno, textoKm } from "@/lib/formatar";
import { camposInteresse, escreverInteresse, lerInteresse, type ValoresInteresse } from "@/lib/interesse";
import { mudarNoEndereco } from "@/lib/endereco";
import { entradaPara } from "@/lib/pedidos";
import { emIntervalo, lerExatoOuIntervalo, lerIntervalo, limitesDe, NAO_SEI, TODOS_MODELOS, type CampoComIntervalo, type ValoresIntervalo } from "@/lib/intervalo";
import { aplicarMascara, escreverEuros, type Mascara } from "@/lib/mascara";
import { campoLucro, comUnidade, lerObjetivo, mudarUnidade, regraLucro, SEM_OBJETIVO, unidadeDe, type Objetivo } from "@/lib/objetivo";
import { percursoDe, semLucro } from "@/lib/percurso";
import { regras, validar, type Erros } from "@/lib/regras";
import { montarAvaliacao, montarLojista } from "@/lib/vistaAvaliacao";
import { avaliar } from "@/services/avaliacao.service";
import { obterVisto } from "@/services/consulta.service";
import { simular } from "@/services/simulacao.service";
import { useAcoes, useFormulario } from "@/stores/formulario.store";
import type { GrupoCampos, MarcaCatalogo } from "@/types/avaliacao.types";
import type { Interesse, NovaConsulta, PedidoAvaliacao } from "@/types/consulta.types";
import type { CampoEscolha, CampoFormulario, CampoIntervalo, CampoOpcoes, Opcao } from "@/types/ecra.types";
import type { CarroEscolhido, PassoCarro, Situacao } from "@/types/percurso.types";
import type { Filtro, Limites } from "@/types/mercado.types";
import type { PedidoPartilha } from "@/types/partilha.types";
import type { Operacao, Perfil } from "@/types/simulacao.types";
import { useConfirmacao } from "./useConfirmacao";
import { useConsultaGuardada } from "./useConsultaGuardada";
import { usePedidoDaConsulta } from "./useAtender";
import { useCarroEscolhido, usePasso } from "./usePasso";
import { usePendente } from "./usePendente";

export interface Valores extends Objetivo, ValoresIntervalo, ValoresInteresse { marca: string; grupo: string; modelo: string; ano: string; km: string; combustivel: string; caixa: string; preco: string; reparacao: string }
type CampoValores = CampoFormulario | CampoIntervalo | CampoOpcoes;
export const VAZIO: Valores = { marca: "", grupo: "", modelo: "", ano: "", km: "", combustivel: "", caixa: "", preco: "", reparacao: "", ...SEM_OBJETIVO };
export const SEM_ERROS: Erros<Valores> = {};

const opcoes = (vazio: string, valores: string[]) => [{ valor: "", rotulo: vazio }, ...valores.map((valor) => ({ valor, rotulo: capitalizar(valor) }))];

const PASSOS = ["carro", "valores", "resultado"] as const;


const SITUACOES: Opcao<Situacao>[] = [{ valor: "por-comprar", rotulo: "Ainda não comprei" }, { valor: "comprado", rotulo: "Já comprei" }];

export const CARRO = z.object({
  marca: regras.obrigatorio("Escolha a marca."), grupo: regras.obrigatorio("Escolha o modelo."), modelo: regras.obrigatorio("Escolha a versão."),
  combustivel: regras.opcional, caixa: regras.opcional,
});
export const FALTAS = { ano: "Indique pelo menos um dos anos.", preco: "Indique pelo menos um dos valores do orçamento." };

/** Valida o carro. O ano e os km podem ser exatos ou um intervalo, e os km são opcionais: sem eles, contam todos; "todos os modelos" é um modelo a null. */
export function lerCarro(v: Valores) {
  const c = validar(CARRO, v), ano = lerExatoOuIntervalo(v, "ano", regras.ano, FALTAS.ano), km = lerExatoOuIntervalo(v, "km", regras.kmOpcional, null);
  const erros: Erros<Valores> = { ...soOPrimeiro(c.erros), ...ano.erros, ...km.erros };
  if (!c.dados || !ano.dados || !km.dados) return { erros };
  const { marca, modelo, combustivel, caixa } = c.dados;
  return { erros, carro: { marca, modelo: modeloDe(modelo), ...ano.dados, ...km.dados, combustivel, caixa } };
}
export const modeloDe = (modelo: string) => (modelo === TODOS_MODELOS ? null : modelo);

const COMUNS = { objetivo: regras.eurosOpcional, reparacao: regras.eurosOpcional };
/** Os valores obrigatórios mudam com o percurso. */
const esquemasCom = (lucro: ReturnType<typeof regraLucro>) => ({
  "particular-comprar": z.object(COMUNS), "particular-vender": z.object(COMUNS),
  "lojista-comprar": z.object({ ...COMUNS, objetivo: lucro }), "lojista-vender": z.object({ ...COMUNS, objetivo: lucro }), "lojista-vender-comprado": z.object({ ...COMUNS, objetivo: lucro }),
});

/** O preço é obrigatório para quem compra e para o lojista que diz quanto pagou. Só o particular o pode trocar por um intervalo: no lojista, o intervalo é o preço a que quer vender, e não o que pagou. */
function lerPrecos(v: Valores, percurso: ReturnType<typeof percursoDe>) {
  const exato = percurso === "particular-comprar" ? regras.preco("Indique o preço pedido.") : percurso === "lojista-vender-comprado" ? regras.preco("Indique quanto pagou pelo veículo.") : regras.eurosOpcional;
  if (percurso.startsWith("particular") && v.precoEm === NAO_SEI) return { erros: {}, dados: { preco: null } };
  if (percurso.startsWith("particular")) return lerExatoOuIntervalo(v, "preco", exato, percurso === "particular-comprar" ? FALTAS.preco : null);
  const pago = lerExatoOuIntervalo({ preco: v.preco }, "preco", exato, null);
  const pretende = percurso !== "lojista-comprar" && emIntervalo(v, "preco") ? lerIntervalo(v, "preco", null) : { dados: {}, erros: {} };
  return pago.dados && pretende.dados ? { erros: {}, dados: { ...pretende.dados, preco: pago.dados.preco } } : { erros: { ...pago.erros, ...pretende.erros } };
}

/** Sem marca não se pode escolher o modelo, nem sem modelo a versão: só se pede o primeiro que falta. */
export function soOPrimeiro(erros: Erros<Valores>): Erros<Valores> {
  const { grupo, modelo, ...resto } = erros;
  if (resto.marca) return resto;
  return grupo ? { grupo, ...resto } : modelo ? { modelo, ...resto } : resto;
}
/** Valida o formulário. Só devolve o pedido quando não falta nada. */
export function lerFormulario(operacao: Operacao, perfil: Perfil, v: Valores, iva = true, situacao: Situacao = "por-comprar"): { pedido?: PedidoAvaliacao; erros: Erros<Valores> } {
  const em = unidadeDe(v, operacao), percurso = percursoDe(operacao, perfil, situacao);
  const lido = lerCarro(v), { dados: d, erros: outros } = validar(esquemasCom(regraLucro(em, "Indique quanto quer ganhar."))[percurso], v), precos = lerPrecos(v, percurso);
  const erros: Erros<Valores> = { ...lido.erros, ...outros, ...precos.erros };
  if (!lido.carro || !d || !precos.dados) return { erros };
  const { preco: indicado, ...pretende } = precos.dados, carro = { operacao, ...lido.carro, ...pretende };
  const preco = indicado || null, reparacao = d.reparacao ?? 0;
  // Antes de comprar, a conta é sempre a da compra: até quanto pode pagar, se anunciar ao preço do mercado.
  // O preço do lojista só entra nas contas do lucro, não na comparação com o mercado.
  if (perfil === "lojista") return { erros, pedido: { entrada: { ...carro, preco: null, reparacao: 0 }, contas: { operacao: situacao === "comprado" ? operacao : "comprar", objetivo: d.objetivo ?? 0, ...comUnidade(em), reparacao, preco, iva } } };
  return { erros, pedido: { entrada: { ...carro, preco, reparacao: operacao === "comprar" && preco ? reparacao : 0 }, contas: null } };
}

/** O lucro calcula-se com o preço do mercado, por isso a comparação vem primeiro. */
async function pedirResultado({ entrada, contas, consulta }: PedidoAvaliacao & { /** A consulta já feita que se quer abrir. */ consulta?: string }) {
  const visto = consulta && await obterVisto("avaliacao", consulta);
  if (visto) return { ...visto, visto: true };
  const avaliacao = await avaliar(entrada);
  const simulacao = contas && avaliacao.precos ? await simular({ perfil: "lojista", mediana: avaliacao.precos.mercado, ...contas }) : null;
  return { avaliacao, simulacao, visto: false };
}

const escreverNumero = (n: number | null | undefined, mascara: "ano" | "km") => (typeof n === "number" ? aplicarMascara(String(n), mascara) : "");
/** Os intervalos de um pedido, com as caixas marcadas. */
function limitesEscritos(l: Limites & { precoMin?: number | null; precoMax?: number | null }): ValoresIntervalo {
  const { anoMin, anoMax, kmMin, kmMax } = limitesDe(l), ano = anoMin ?? anoMax, km = kmMin ?? kmMax;
  return {
    ...(ano !== undefined && { anoEm: "intervalo", anoMin: escreverNumero(anoMin, "ano"), anoMax: escreverNumero(anoMax, "ano") }),
    ...(km !== undefined && { kmEm: "intervalo", kmMin: escreverNumero(kmMin, "km"), kmMax: escreverNumero(kmMax, "km") }),
    ...((l.precoMin || l.precoMax) && { precoEm: "intervalo", precoMin: escreverEuros(l.precoMin ?? null), precoMax: escreverEuros(l.precoMax ?? null) }),
  };
}

/** Passa para o formulário o carro que a pessoa escreveu por palavras. O que não disse fica por preencher. */
export function preencherCom(f: Filtro, catalogo: MarcaCatalogo[]): Valores {
  const m = modelosDe(catalogo, f.marca).find((x) => x.modelo === f.modelo), todos = f.modelo === null;
  return { ...VAZIO, ...limitesEscritos(f), marca: f.marca, grupo: todos ? TODOS_MODELOS : m ? nomeGrupo(m) : "", modelo: todos ? TODOS_MODELOS : m?.modelo ?? "", km: escreverNumero(f.km, "km"), ano: f.ano ? String(f.ano) : "", combustivel: f.combustivel ?? "", caixa: f.caixa ?? "" };
}

/** O formulário como estava quando se fez a consulta. Os valores passam pela máscara do campo, como se fossem escritos. */
export function valoresDe({ entrada: e, contas }: PedidoAvaliacao, catalogo: MarcaCatalogo[]): Valores {
  const m = modelosDe(catalogo, e.marca).find((x) => x.modelo === e.modelo) ?? { grupo: e.modelo === null ? TODOS_MODELOS : null, modelo: e.modelo ?? TODOS_MODELOS };
  const { preco, reparacao } = contas ?? e, naoSabia = !contas && !e.preco && !e.precoMin && !e.precoMax;
  return {
    ...limitesEscritos(e), ...(naoSabia && { precoEm: NAO_SEI }), marca: e.marca, grupo: nomeGrupo(m), modelo: m.modelo, ano: escreverNumero(e.ano, "ano"), km: escreverNumero(e.km, "km"), combustivel: e.combustivel ?? "", caixa: e.caixa ?? "",
    preco: escreverEuros(preco), reparacao: escreverEuros(reparacao), ...(contas ? lerObjetivo(contas) : SEM_OBJETIVO),
  };
}

/** O veículo do cliente entra sempre no formulário, mesmo que se tenha mexido num campo antes de o pedido chegar: a marca está bloqueada, e sem isto ficava vazia e sem saída. */
export function comPedido(escrito: Valores, doPedido: Valores): Valores {
  if (escrito.marca === doPedido.marca) return escrito;
  const { marca, grupo, modelo } = doPedido;
  return { ...doPedido, ...Object.fromEntries(Object.entries(escrito).filter(([, valor]) => valor)), marca, grupo, modelo };
}

export const modelosDe = (catalogo: MarcaCatalogo[], marca: string) => catalogo.find((m) => m.marca === marca)?.modelos ?? [];

/** Mudar a marca ou o modelo limpa o que vem a seguir. Um modelo sem versões fica logo escolhido. */
export function aplicarEscolha(v: Valores, id: string, valor: string, catalogo: MarcaCatalogo[], operacao: Operacao = "comprar"): Valores {
  if (id === "marca") return { ...v, marca: valor, grupo: "", modelo: "" };
  if (id === "grupo" && valor === TODOS_MODELOS) return { ...v, grupo: valor, modelo: valor };
  if (id === "grupo") return { ...v, grupo: valor, modelo: modelosDe(catalogo, v.marca).find((m) => !m.grupo && nomeGrupo(m) === valor)?.modelo ?? "" };
  if (id === "objetivoEm") return { ...v, ...mudarUnidade(v, valor, operacao) };
  return { ...v, [id]: valor };
}

/** Formulário já com o carro escolhido na página inicial ou no painel. Se a marca só tiver um modelo, fica também escolhido. */
export function comecarPelo({ marca, modelo, ano }: CarroEscolhido, catalogo: MarcaCatalogo[]): Valores {
  const modelos = marca ? modelosDe(catalogo, marca) : [];
  if (!marca || !modelos.length) return VAZIO;
  const v = { ...aplicarEscolha(VAZIO, "marca", marca, catalogo), ano: /^\d{4}$/.test(ano ?? "") ? ano! : "" };
  // O painel pode já saber a versão. Os outros só sabem o nome do modelo.
  const versao = modelos.find((m) => m.parte && m.modelo === modelo);
  if (versao) return { ...v, grupo: nomeGrupo(versao), modelo: versao.modelo };
  const grupos = [...new Set(modelos.map(nomeGrupo))];
  const grupo = grupos.length === 1 ? grupos[0] : grupos.find((g) => g === modelo);
  return grupo ? aplicarEscolha(v, "grupo", grupo, catalogo) : v;
}

/** "comTodos" junta a escolha de todos os modelos da marca. */
export function montarEscolhas(v: Valores, catalogo: MarcaCatalogo[], erros: Erros<Valores>, comTodos = false): CampoEscolha[] {
  const modelos = modelosDe(catalogo, v.marca);
  const grupos = [...new Set(modelos.map(nomeGrupo))].map((g) => ({ valor: g, rotulo: g }));
  const versoes = modelos.filter((m) => m.grupo && m.grupo === v.grupo).map((m) => ({ valor: m.modelo, rotulo: `${m.versao} · ${plural(m.anuncios, "anúncio", "anúncios")}` }));
  return [
    { id: "marca", rotulo: "Marca", valor: v.marca, erro: erros.marca, opcoes: [{ valor: "", rotulo: "Escolher" }, ...catalogo.map((m) => ({ valor: m.marca, rotulo: m.marca }))] },
    { id: "grupo", rotulo: "Modelo", valor: v.grupo, erro: erros.grupo, desativado: !v.marca, opcoes: [{ valor: "", rotulo: v.marca ? "Escolher" : "Escolha primeiro a marca" }, ...(comTodos && v.marca ? [{ valor: TODOS_MODELOS, rotulo: "Todos os modelos" }] : []), ...grupos] },
    ...(versoes.length ? [{ id: "modelo", rotulo: "Versão", valor: v.modelo, erro: erros.modelo, opcoes: [{ valor: "", rotulo: "Escolher" }, ...versoes] }] : []),
  ];
}

const CAIXAS = { ano: "Não sei o ano exato", km: "Não sei os quilómetros exatos", preco: "Quero indicar um intervalo de preço de venda" };
/** Um campo que também aceita um intervalo. Sem "exato", só o intervalo. */
export function campoIntervalo(v: Valores, erros: Erros<Valores>, tipo: CampoComIntervalo, { exato, rotulo, caixa = CAIXAS[tipo], ajuda }: { exato: CampoFormulario | null; rotulo: string; caixa?: string | null; ajuda?: string }): CampoIntervalo {
  const lado = (id: `${CampoComIntervalo}${"Min" | "Max"}`, r: string): CampoFormulario => ({ id, rotulo: r, mascara: tipo === "preco" ? "euros" : tipo, valor: v[id] ?? "", erro: erros[id] });
  return { id: `${tipo}Em`, tipo, rotulo, caixa, ajuda, marcado: emIntervalo(v, tipo), exato, limites: [lado(`${tipo}Min`, "De"), lado(`${tipo}Max`, "Até")] };
}
const CAMINHOS_PRECO: Opcao[] = [{ valor: "", rotulo: "Preço certo" }, { valor: "intervalo", rotulo: "Intervalo" }, { valor: NAO_SEI, rotulo: "Não sei" }];
/** O particular diz o preço certo, um intervalo ou que não sabe. "comPreco" são os campos que só contam com um preço certo. */
function camposPreco(v: Valores, erros: Erros<Valores>, { legenda, naoSei, exato, comPreco = [], ...resto }: { legenda: string; naoSei: string; exato: CampoFormulario; comPreco?: CampoFormulario[]; rotulo: string; ajuda: string }): CampoValores[] {
  const caminho = v.precoEm ?? "";
  return [
    { id: "precoEm", legenda, valor: caminho, botoes: CAMINHOS_PRECO, ajuda: caminho === NAO_SEI ? naoSei : undefined },
    ...(caminho === NAO_SEI ? [] : [{ ...campoIntervalo(v, erros, "preco", { exato, ...resto, caixa: null }), id: "preco" }]), ...(caminho ? [] : comPreco),
  ];
}
export const campoAno = (v: Valores, erros: Erros<Valores>, rotulo = "Ano") => campoIntervalo(v, erros, "ano", { rotulo, exato: { id: "ano", rotulo, mascara: "ano", valor: v.ano, erro: erros.ano } });
export const campoKm = (v: Valores, erros: Erros<Valores>, rotulo = "Quilómetros (opcional)") => campoIntervalo(v, erros, "km", { rotulo, exato: { id: "km", rotulo, mascara: "km", valor: v.km, erro: erros.km } });

export const OPCOES_CAIXA = opcoes("Qualquer", ["manual", "automatica"]);
export const COMBUSTIVEIS = opcoes("Qualquer", ["gasolina", "diesel", "hibrido", "eletrico", "gpl"]);

/** O passo "O carro", igual em todos os formulários que pedem um. */
export const gruposDoCarro = (v: Valores, catalogo: MarcaCatalogo[], erros: Erros<Valores>, /** O carro é o de um cliente: não muda o que ele já escolheu, a marca ou também o modelo. */ preso: "marca" | "modelo" | null = null): GrupoCampos[] => [
  { titulo: "Modelo", campos: montarEscolhas(v, catalogo, erros, true).map((c) => (preso === "modelo" || (preso && c.id === "marca") ? { ...c, desativado: true } : c)) },
  { titulo: "Detalhes", campos: [
    campoAno(v, erros), campoKm(v, erros),
    { id: "combustivel", rotulo: "Combustível (opcional)", valor: v.combustivel, opcoes: COMBUSTIVEIS },
    { id: "caixa", rotulo: "Caixa (opcional)", valor: v.caixa, opcoes: OPCOES_CAIXA },
  ] },
];

/** "Renault Clio", ou "BMW, todos os modelos". */
export const nomeEscolhido = (v: Valores) => (v.grupo === TODOS_MODELOS ? `${v.marca}, todos os modelos` : (v.grupo.startsWith(v.marca) ? v.grupo : `${v.marca} ${v.grupo}`).trim());
/** O ano e os km como se leem no resultado: "2018", "2018 a 2021", "desde 2018". */
export function escritos(v: Valores) {
  const ler = (c: "ano" | "km") => (emIntervalo(v, c) ? { [`${c}Min`]: lerInteiro(v[`${c}Min`] ?? ""), [`${c}Max`]: lerInteiro(v[`${c}Max`] ?? "") } : { [c]: lerInteiro(v[c]) });
  return { ano: textoAno(ler("ano")).replace(/^de /, "") || null, km: textoKm(ler("km")) || null };
}

/** O que já foi escolhido, para se ver ao lado do formulário. */
export function montarResumo(v: Valores, catalogo: MarcaCatalogo[]) {
  const versao = modelosDe(catalogo, v.marca).find((m) => m.modelo === v.modelo)?.versao;
  const { ano, km } = escritos(v);
  return [
    { rotulo: "Veículo", valor: nomeEscolhido(v) || null },
    ...(versao ? [{ rotulo: "Versão", valor: versao }] : []),
    { rotulo: "Ano", valor: ano },
    { rotulo: "Quilómetros", valor: km },
    ...(v.combustivel ? [{ rotulo: "Combustível", valor: capitalizar(v.combustivel) }] : []),
    ...(v.caixa ? [{ rotulo: "Caixa", valor: capitalizar(v.caixa) }] : []),
  ];
}

/** Mexer num campo tira o erro dele. Mexer na caixa ou num dos lados tira os do campo todo. */
export function semErrosDe(id: string): Erros<Valores> {
  const c = /^(ano|km|preco)(Em|Min|Max)$/.exec(id)?.[1];
  return Object.fromEntries((c ? [c, `${c}Min`, `${c}Max`] : [id]).map((x) => [x, undefined]));
}

export function useAvaliacao(operacao: Operacao, perfil: Perfil) {
  const { loja, escrito, erros, setEscrito, setErros, falhar, limpar, intacto } = useFormulario<Valores, Erros<Valores>>(VAZIO, SEM_ERROS);
  const [iva, setIva] = useState(true);
  const [comLucro, setComLucro] = useState(true);
  const [situacao, setSituacao] = useState<Situacao>("por-comprar");
  const [pedido, mudarPasso] = usePasso(PASSOS);
  const consulta = useQuery(PEDIDO_CATALOGO);
  const envio = useMutation({ mutationFn: pedirResultado });
  const { reset: limparResultado } = envio;
  const catalogo = consulta.data ?? [];
  const { escolhida, atual, numero, recusa, aProcurar, guardar, falhou } = useConsultaGuardada("avaliacao", { pronto: !consulta.isPending, abrir: ({ id, entrada, contas, interesse }) => {
    limpar();
    setEscrito({ ...valoresDe({ entrada, contas }, catalogo), ...escreverInteresse(interesse) });
    setIva(contas?.iva ?? true);
    setComLucro(contas !== null);
    setSituacao(contas?.operacao === "vender" ? "comprado" : "por-comprar");
    // Só se vê: não volta a guardar, para a lista manter o que se respondeu nesse dia.
    envio.mutate({ entrada, contas, consulta: id });
  } });
  const aAbrir = pedido === "resultado" && !envio.data && (aProcurar || (escolhida !== undefined && !envio.isError));
  // O carro do endereço só conta enquanto não se mexeu em nada.
  const escolhido = useCarroEscolhido();
  const cliente = usePedidoDaConsulta(operacao, escolhida?.simula);
  const doPedido = cliente.pedido && consulta.data ? { ...valoresDe({ entrada: entradaPara(cliente.pedido), contas: null }, catalogo), precoEm: "" as const } : null;
  const completar = (x: Valores) => (doPedido ? (intacto(x) ? doPedido : comPedido(x, doPedido)) : intacto(x) ? comecarPelo(escolhido, catalogo) : x), v = completar(escrito);
  /** O carro que o endereço pede ainda está a chegar: continuar agora daria como em falta o que vai aparecer preenchido. */
  const aPreparar = cliente.aCarregar || (consulta.isLoading && (!!cliente.pedido || (intacto(escrito) && !!escolhido.marca)));
  // O passo seguinte já não traz o carro no endereço: a partir daqui conta o que está no formulário.
  const ir: typeof mudarPasso = (p, aoMudar) => { setEscrito(v); mudarPasso(p, aoMudar); };

  // O Next guarda o estado das páginas de onde se sai. Ao sair, limpa tudo para o formulário começar do zero.
  useEffect(() => () => { limpar(); setIva(true); setComLucro(true); setSituacao("por-comprar"); limparResultado(); }, [limpar, limparResultado]);

  const paraSi = semLucro(operacao, perfil, comLucro);
  /** Os campos e as contas que se pedem. */
  const contasDe: Perfil = paraSi ? "particular" : perfil;
  const carroCompleto = lerCarro(v).carro !== undefined;
  const { confirmar, confirmacao } = useConfirmacao(() => ir("carro")), pendente = usePendente();
  /** Só o particular diz o que pretende. */
  const comInteresse = perfil === "particular";
  // O endereço pode pedir um passo a que ainda não se chegou, por exemplo depois de atualizar a página.
  const passo: PassoCarro = pedido === "resultado" && (envio.data || aAbrir) ? "resultado" : pedido !== "carro" && carroCompleto ? "valores" : "carro";

  const texto = (id: "preco" | "reparacao", rotulo: string, mascara: Mascara, ajuda?: string): CampoFormulario => ({ id, rotulo, mascara, ajuda, valor: v[id], erro: erros[id] });
  const valores: Record<Perfil, Record<Operacao, CampoValores[]>> = {
    particular: {
      vender: camposPreco(v, erros, { legenda: "O que sabe sobre o preço?", naoSei: "Mostramos quanto vale, com os anúncios de veículos semelhantes.", exato: texto("preco", "Preço que tem em mente (opcional)", "euros", "Dizemos se é adequado ao mercado."), rotulo: "Intervalo de preço que pretende (opcional)", ajuda: "Dizemos se o preço de mercado está dentro deste intervalo." }),
      comprar: camposPreco(v, erros, { legenda: "O que sabe sobre o preço?", naoSei: "Mostramos o preço de mercado, até quanto é bom preço e a partir de quanto é caro.", exato: texto("preco", "Preço pedido", "euros"), rotulo: "O seu orçamento", ajuda: "Dizemos se o preço de mercado cabe no seu orçamento.", comPreco: [texto("reparacao", "Reparações a fazer (opcional)", "euros", "Somamos ao preço pedido.")] }),
    },
    lojista: {
      vender: [situacao === "comprado" ? texto("preco", "Quanto pagou pelo veículo", "euros") : texto("preco", "Preço pedido (opcional)", "euros", "Dizemos se compensa comprar."), campoLucro(v, operacao, erros.objetivo), texto("reparacao", "Reparações e despesas (opcional)", "euros"),
        campoIntervalo(v, erros, "preco", { exato: null, rotulo: "Intervalo em que quer vender (opcional)", ajuda: "Dizemos se o preço de mercado está dentro deste intervalo." })],
      comprar: [campoLucro(v, operacao, erros.objetivo), texto("reparacao", "Reparações e despesas (opcional)", "euros"), texto("preco", "Preço pedido (opcional)", "euros", "Dizemos se compensa.")],
    },
  };
  const { data, variables } = envio;

  useAcoes(loja, {
    alterar: (id: string, valor: string) => {
      setEscrito((x) => aplicarEscolha(completar(x), id, valor, catalogo, operacao));
      setErros((x) => ({ ...x, ...semErrosDe(id), ...(id === "objetivoEm" && { objetivo: undefined }) }));
      // O resultado antigo já não corresponde ao que está escrito.
      limparResultado();
    },
    avancar: () => {
      if (passo === "carro") return carroCompleto ? ir("valores") : falhar(lerCarro(v).erros);
      const r = lerFormulario(operacao, contasDe, v, iva, situacao);
      const i: ReturnType<typeof lerInteresse> = comInteresse ? lerInteresse(v) : { erros: {} };
      if (!r.pedido || (comInteresse && !i.interesse)) return falhar({ ...r.erros, ...i.erros });
      const { pedido: novo } = r, interesse: Interesse | null = i.interesse ?? null, consultaNova: NovaConsulta = { tipo: "avaliacao", ...novo, interesse, ...(cliente.pedido && { solicitacao: cliente.pedido.id }) };
      confirmar([novo.entrada], () => pendente.exigirConta(consultaNova, () => envio.mutate(novo, { onSuccess: () => { guardar(consultaNova); ir("resultado"); }, onError: pendente.aoFalhar(consultaNova) })));
    },
  });

  return {
    loja, passo, ir, iva, confirmacao, aAbrir, consulta: escolhida, atual, numero, recusa, visto: data?.visto ?? false, /** O pedido a que se responde. */ cliente, /** O resultado está no ecrã, mas não ficou ligado ao pedido. */ falhou,
    percurso: paraSi ? "lojista-comprar-proprio" as const : percursoDe(operacao, perfil, situacao),
    comLucro: passo === "valores" && perfil === "lojista" && operacao === "comprar" ? comLucro : null,
    mudarLucro: (valor: boolean) => { setComLucro(valor); setErros({}); limparResultado(); },
    /** Quer comprar e não sabe o preço: recebe só o de mercado. */
    semPreco: passo === "valores" && contasDe === "particular" && operacao === "comprar" && v.precoEm === NAO_SEI,
    situacao: passo === "valores" && perfil === "lojista" && operacao === "vender" ? situacao : null,
    opcoesSituacao: SITUACOES,
    mudarSituacao: (nova: Situacao) => { setSituacao(nova); setErros({}); limparResultado(); },
    grupos: passo === "carro" ? gruposDoCarro(v, catalogo, erros, cliente.pedido && (cliente.pedido.carro.modelo === null ? "marca" : "modelo")) : [{ titulo: "", campos: valores[contasDe][operacao] }, ...(comInteresse ? [{ titulo: "A sua intenção", campos: camposInteresse(v, operacao, erros) }] : [])],
    mostrarIva: passo === "valores" && contasDe === "lojista",
    resumo: montarResumo(v, catalogo),
    vista: !data || !variables ? null : variables.contas ? montarLojista(variables.entrada, data.avaliacao, variables.contas, data.simulacao) : montarAvaliacao(variables.entrada, data.avaliacao),
    partilha: data && variables ? { tipo: "avaliacao", consulta: variables.consulta, entrada: variables.entrada, contas: variables.contas && { perfil: "lojista", ...variables.contas, mediana: null } } satisfies PedidoPartilha : null,
    aEnviar: aPreparar || envio.isPending || pendente.aGuardar, espera: aPreparar ? "A carregar…" : undefined, guardada: pendente.janela,
    erro: pendente.erro ?? envio.error?.message ?? consulta.error?.message ?? null,
    mudarIva: (valor: boolean) => { setIva(valor); limparResultado(); },
    recomecar: () => mudarPasso("carro", () => { mudarNoEndereco({ pedido: null }); limpar(); setIva(true); setComLucro(true); setSituacao("por-comprar"); limparResultado(); }),
  };
}
