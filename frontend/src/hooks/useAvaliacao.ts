"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { z } from "zod";
import { PEDIDO_CATALOGO } from "@/hooks/useCatalogo";
import { capitalizar, formatarKm, lerInteiro, nomeGrupo, plural } from "@/lib/formatar";
import { aplicarMascara, escreverEuros, type Mascara } from "@/lib/mascara";
import { campoLucro, comUnidade, lerObjetivo, mudarUnidade, regraLucro, SEM_OBJETIVO, unidadeDe, type Objetivo } from "@/lib/objetivo";
import { percursoDe } from "@/lib/percurso";
import { regras, validar, type Erros } from "@/lib/regras";
import { montarAvaliacao, montarLojista } from "@/lib/vistaAvaliacao";
import { avaliar } from "@/services/avaliacao.service";
import { obterVisto } from "@/services/consulta.service";
import { simular } from "@/services/simulacao.service";
import { useAcoes, useFormulario } from "@/stores/formulario.store";
import type { GrupoCampos, MarcaCatalogo } from "@/types/avaliacao.types";
import type { PedidoAvaliacao } from "@/types/consulta.types";
import type { CampoEscolha, CampoFormulario, Opcao } from "@/types/ecra.types";
import type { CarroEscolhido, PassoCarro, Situacao } from "@/types/percurso.types";
import type { Filtro } from "@/types/mercado.types";
import type { PedidoPartilha } from "@/types/partilha.types";
import type { Operacao, Perfil } from "@/types/simulacao.types";
import { useConsultaGuardada } from "./useConsultaGuardada";
import { useCarroEscolhido, usePasso } from "./usePasso";

export interface Valores extends Objetivo { marca: string; grupo: string; modelo: string; ano: string; km: string; combustivel: string; caixa: string; preco: string; reparacao: string }
export const VAZIO: Valores = { marca: "", grupo: "", modelo: "", ano: "", km: "", combustivel: "", caixa: "", preco: "", reparacao: "", ...SEM_OBJETIVO };
export const SEM_ERROS: Erros<Valores> = {};

const opcoes = (vazio: string, valores: string[]) => [{ valor: "", rotulo: vazio }, ...valores.map((valor) => ({ valor, rotulo: capitalizar(valor) }))];

const PASSOS = ["carro", "valores", "resultado"] as const;


const SITUACOES: Opcao<Situacao>[] = [{ valor: "por-comprar", rotulo: "Ainda não comprei" }, { valor: "comprado", rotulo: "Já comprei" }];

export const CARRO = z.object({
  marca: regras.obrigatorio("Escolha a marca."), grupo: regras.obrigatorio("Escolha o modelo."), modelo: regras.obrigatorio("Escolha a versão."),
  ano: regras.ano, km: regras.km, combustivel: regras.opcional, caixa: regras.opcional,
});
const COMUNS = { objetivo: regras.eurosOpcional, reparacao: regras.eurosOpcional, preco: regras.eurosOpcional };
/** O carro valida-se sempre da mesma forma. Os valores obrigatórios mudam com o percurso. */
const esquemasCom = (lucro: ReturnType<typeof regraLucro>) => ({
  "particular-comprar": CARRO.extend({ ...COMUNS, preco: regras.preco("Indique o preço pedido.") }),
  "particular-vender": CARRO.extend(COMUNS),
  "lojista-comprar": CARRO.extend({ ...COMUNS, objetivo: lucro }),
  "lojista-vender": CARRO.extend({ ...COMUNS, objetivo: lucro }),
  "lojista-vender-comprado": CARRO.extend({ ...COMUNS, objetivo: lucro, preco: regras.preco("Indique quanto pagou pelo carro.") }),
});

/** Sem marca não se pode escolher o modelo, nem sem modelo a versão: só se pede o primeiro que falta. */
export function soOPrimeiro(erros: Erros<Valores>): Erros<Valores> {
  const { grupo, modelo, ...resto } = erros;
  if (resto.marca) return resto;
  return grupo ? { grupo, ...resto } : modelo ? { modelo, ...resto } : resto;
}
export const errosDoCarro = (v: Valores) => soOPrimeiro(validar(CARRO, v).erros);

/** Valida o formulário. Só devolve o pedido quando não falta nada. */
export function lerFormulario(operacao: Operacao, perfil: Perfil, v: Valores, iva = true, situacao: Situacao = "por-comprar"): { pedido?: PedidoAvaliacao; erros: Erros<Valores> } {
  const em = unidadeDe(v, operacao);
  const { dados: d, erros } = validar(esquemasCom(regraLucro(em, "Indique quanto quer ganhar."))[percursoDe(operacao, perfil, situacao)], v);
  if (!d) return { erros: soOPrimeiro(erros) };
  const carro = { operacao, marca: d.marca, modelo: d.modelo, ano: d.ano, km: d.km, combustivel: d.combustivel, caixa: d.caixa };
  const preco = d.preco || null, reparacao = d.reparacao ?? 0;
  // Antes de comprar, a conta é sempre a da compra: até quanto pode pagar, se anunciar ao preço do mercado.
  // O preço do lojista só entra nas contas do lucro, não na comparação com o mercado.
  if (perfil === "lojista") return { erros, pedido: { entrada: { ...carro, preco: null, reparacao: 0 }, contas: { operacao: situacao === "comprado" ? operacao : "comprar", objetivo: d.objetivo ?? 0, ...comUnidade(em), reparacao, preco, iva } } };
  return { erros, pedido: { entrada: { ...carro, preco, reparacao: operacao === "comprar" ? reparacao : 0 }, contas: null } };
}

/** O lucro calcula-se com o preço do mercado, por isso a comparação vem primeiro. */
async function pedirResultado({ entrada, contas, consulta }: PedidoAvaliacao & { /** A consulta já feita que se quer abrir. */ consulta?: string }) {
  const visto = consulta && await obterVisto("avaliacao", consulta);
  if (visto) return { ...visto, visto: true };
  const avaliacao = await avaliar(entrada);
  const simulacao = contas && avaliacao.precos ? await simular({ perfil: "lojista", mediana: avaliacao.precos.mercado, ...contas }) : null;
  return { avaliacao, simulacao, visto: false };
}

/** Passa para o formulário o carro que a pessoa escreveu por palavras. O que não disse fica por preencher. */
export function preencherCom(f: Filtro, catalogo: MarcaCatalogo[]): Valores {
  const m = modelosDe(catalogo, f.marca).find((x) => x.modelo === f.modelo);
  return { ...VAZIO, marca: f.marca, grupo: m ? nomeGrupo(m) : "", modelo: m?.modelo ?? "", ano: f.ano ? String(f.ano) : "", combustivel: f.combustivel ?? "", caixa: f.caixa ?? "" };
}

/** O formulário como estava quando se fez a consulta. Os valores passam pela máscara do campo, como se fossem escritos. */
export function valoresDe({ entrada: e, contas }: PedidoAvaliacao, catalogo: MarcaCatalogo[]): Valores {
  const m = modelosDe(catalogo, e.marca).find((x) => x.modelo === e.modelo) ?? { grupo: null, modelo: e.modelo };
  const { preco, reparacao } = contas ?? e;
  return {
    marca: e.marca, grupo: nomeGrupo(m), modelo: e.modelo, ano: String(e.ano), km: aplicarMascara(String(e.km), "km"), combustivel: e.combustivel ?? "", caixa: e.caixa ?? "",
    preco: escreverEuros(preco), reparacao: escreverEuros(reparacao), ...(contas ? lerObjetivo(contas) : SEM_OBJETIVO),
  };
}

export const modelosDe = (catalogo: MarcaCatalogo[], marca: string) => catalogo.find((m) => m.marca === marca)?.modelos ?? [];

/** Mudar a marca ou o modelo limpa o que vem a seguir. Um modelo sem versões fica logo escolhido. */
export function aplicarEscolha(v: Valores, id: string, valor: string, catalogo: MarcaCatalogo[], operacao: Operacao = "comprar"): Valores {
  if (id === "marca") return { ...v, marca: valor, grupo: "", modelo: "" };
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

export function montarEscolhas(v: Valores, catalogo: MarcaCatalogo[], erros: Erros<Valores>): CampoEscolha[] {
  const modelos = modelosDe(catalogo, v.marca);
  const grupos = [...new Set(modelos.map(nomeGrupo))].map((g) => ({ valor: g, rotulo: g }));
  const versoes = modelos.filter((m) => m.grupo && m.grupo === v.grupo).map((m) => ({ valor: m.modelo, rotulo: `${m.versao} · ${plural(m.anuncios, "anúncio", "anúncios")}` }));
  return [
    { id: "marca", rotulo: "Marca", valor: v.marca, erro: erros.marca, opcoes: [{ valor: "", rotulo: "Escolher" }, ...catalogo.map((m) => ({ valor: m.marca, rotulo: m.marca }))] },
    { id: "grupo", rotulo: "Modelo", valor: v.grupo, erro: erros.grupo, desativado: !v.marca, opcoes: [{ valor: "", rotulo: v.marca ? "Escolher" : "Escolha primeiro a marca" }, ...grupos] },
    ...(versoes.length ? [{ id: "modelo", rotulo: "Versão", valor: v.modelo, erro: erros.modelo, opcoes: [{ valor: "", rotulo: "Escolher" }, ...versoes] }] : []),
  ];
}

export const COMBUSTIVEIS = opcoes("Qualquer", ["gasolina", "diesel", "hibrido", "eletrico", "gpl"]);

/** O passo "O carro", igual em todos os formulários que pedem um. */
export const gruposDoCarro = (v: Valores, catalogo: MarcaCatalogo[], erros: Erros<Valores>): GrupoCampos[] => [
  { titulo: "Modelo", campos: montarEscolhas(v, catalogo, erros) },
  { titulo: "Detalhes", campos: [
    { id: "ano", rotulo: "Ano", mascara: "ano", valor: v.ano, erro: erros.ano }, { id: "km", rotulo: "Quilómetros", mascara: "km", valor: v.km, erro: erros.km },
    { id: "combustivel", rotulo: "Combustível (opcional)", valor: v.combustivel, opcoes: COMBUSTIVEIS },
    { id: "caixa", rotulo: "Caixa (opcional)", valor: v.caixa, opcoes: opcoes("Qualquer", ["manual", "automatica"]) },
  ] },
];

/** O que já foi escolhido, para se ver ao lado do formulário. */
export function montarResumo(v: Valores, catalogo: MarcaCatalogo[]) {
  const versao = modelosDe(catalogo, v.marca).find((m) => m.modelo === v.modelo)?.versao;
  const ano = lerInteiro(v.ano), km = lerInteiro(v.km);
  return [
    { rotulo: "Carro", valor: (v.grupo.startsWith(v.marca) ? v.grupo : `${v.marca} ${v.grupo}`).trim() || null },
    ...(versao ? [{ rotulo: "Versão", valor: versao }] : []),
    { rotulo: "Ano", valor: ano ? String(ano) : null },
    { rotulo: "Quilómetros", valor: km !== null ? formatarKm(km) : null },
    ...(v.combustivel ? [{ rotulo: "Combustível", valor: capitalizar(v.combustivel) }] : []),
    ...(v.caixa ? [{ rotulo: "Caixa", valor: capitalizar(v.caixa) }] : []),
  ];
}

export function useAvaliacao(operacao: Operacao, perfil: Perfil) {
  const { loja, escrito, erros, setEscrito, setErros, falhar, limpar } = useFormulario<Valores, Erros<Valores>>(VAZIO, SEM_ERROS);
  const [iva, setIva] = useState(true);
  const [situacao, setSituacao] = useState<Situacao>("por-comprar");
  const [pedido, mudarPasso] = usePasso(PASSOS);
  const consulta = useQuery(PEDIDO_CATALOGO);
  const envio = useMutation({ mutationFn: pedirResultado });
  const { reset: limparResultado } = envio;
  const catalogo = consulta.data ?? [];
  const { escolhida, atual, numero, recusa, aProcurar, guardar } = useConsultaGuardada("avaliacao", { pronto: !consulta.isPending, abrir: ({ id, entrada, contas }) => {
    limpar();
    setEscrito(valoresDe({ entrada, contas }, catalogo));
    setIva(contas?.iva ?? true);
    setSituacao(contas?.operacao === "vender" ? "comprado" : "por-comprar");
    // Só se vê: não volta a guardar, para a lista manter o que se respondeu nesse dia.
    envio.mutate({ entrada, contas, consulta: id });
  } });
  const aAbrir = pedido === "resultado" && !envio.data && (aProcurar || (escolhida !== undefined && !envio.isError));
  // O carro do endereço só conta enquanto não se mexeu em nada.
  const escolhido = useCarroEscolhido();
  const v = escrito !== VAZIO ? escrito : comecarPelo(escolhido, catalogo);
  // O passo seguinte já não traz o carro no endereço: a partir daqui conta o que está no formulário.
  const ir: typeof mudarPasso = (p, aoMudar) => { setEscrito(v); mudarPasso(p, aoMudar); };

  // O Next guarda o estado das páginas de onde se sai. Ao sair, limpa tudo para o formulário começar do zero.
  useEffect(() => () => { limpar(); setIva(true); setSituacao("por-comprar"); limparResultado(); }, [limpar, limparResultado]);

  const carroCompleto = CARRO.safeParse(v).success;
  // O endereço pode pedir um passo a que ainda não se chegou, por exemplo depois de atualizar a página.
  const passo: PassoCarro = pedido === "resultado" && (envio.data || aAbrir) ? "resultado" : pedido !== "carro" && carroCompleto ? "valores" : "carro";

  const texto = (id: Exclude<keyof Valores, "objetivoEm">, rotulo: string, mascara: Mascara, ajuda?: string): CampoFormulario => ({ id, rotulo, mascara, ajuda, valor: v[id], erro: erros[id] });
  const valores: Record<Perfil, Record<Operacao, CampoFormulario[]>> = {
    particular: {
      vender: [texto("preco", "Preço que tem em mente (opcional)", "euros", "Dizemos se é adequado ao mercado.")],
      comprar: [texto("preco", "Preço pedido", "euros"), texto("reparacao", "Reparações a fazer (opcional)", "euros", "Somamos ao preço pedido.")],
    },
    lojista: {
      vender: [situacao === "comprado" ? texto("preco", "Quanto pagou pelo carro", "euros") : texto("preco", "Preço pedido (opcional)", "euros", "Dizemos se compensa comprar."), campoLucro(v, operacao, erros.objetivo), texto("reparacao", "Reparações e despesas (opcional)", "euros")],
      comprar: [campoLucro(v, operacao, erros.objetivo), texto("reparacao", "Reparações e despesas (opcional)", "euros"), texto("preco", "Preço pedido (opcional)", "euros", "Dizemos se compensa.")],
    },
  };
  const { data, variables } = envio;

  useAcoes(loja, {
    alterar: (id: string, valor: string) => {
      setEscrito((x) => aplicarEscolha(x === VAZIO ? v : x, id, valor, catalogo, operacao));
      setErros((x) => ({ ...x, [id]: undefined, ...(id === "objetivoEm" && { objetivo: undefined }) }));
      // O resultado antigo já não corresponde ao que está escrito.
      limparResultado();
    },
    avancar: () => {
      if (passo === "carro") return carroCompleto ? ir("valores") : falhar(errosDoCarro(v));
      const r = lerFormulario(operacao, perfil, v, iva, situacao);
      if (!r.pedido) return falhar(r.erros);
      envio.mutate(r.pedido, { onSuccess: (_d, feito) => { guardar({ tipo: "avaliacao", entrada: feito.entrada, contas: feito.contas }); ir("resultado"); } });
    },
  });

  return {
    loja, passo, ir, iva, aAbrir, consulta: escolhida, atual, numero, recusa, visto: data?.visto ?? false,
    percurso: percursoDe(operacao, perfil, situacao),
    situacao: passo === "valores" && perfil === "lojista" && operacao === "vender" ? situacao : null,
    opcoesSituacao: SITUACOES,
    mudarSituacao: (nova: Situacao) => { setSituacao(nova); setErros({}); limparResultado(); },
    grupos: passo === "carro" ? gruposDoCarro(v, catalogo, erros) : [{ titulo: "", campos: valores[perfil][operacao] }],
    mostrarIva: passo === "valores" && perfil === "lojista",
    resumo: montarResumo(v, catalogo),
    vista: !data || !variables ? null : variables.contas ? montarLojista(variables.entrada, data.avaliacao, variables.contas, data.simulacao) : montarAvaliacao(variables.entrada, data.avaliacao),
    partilha: data && variables ? { tipo: "avaliacao", consulta: variables.consulta, entrada: variables.entrada, contas: variables.contas && { perfil: "lojista", ...variables.contas, mediana: null } } satisfies PedidoPartilha : null,
    aEnviar: envio.isPending,
    erro: envio.error?.message ?? consulta.error?.message ?? null,
    mudarIva: (valor: boolean) => { setIva(valor); limparResultado(); },
    recomecar: () => mudarPasso("carro", () => { setEscrito(VAZIO); setIva(true); setSituacao("por-comprar"); setErros({}); limparResultado(); }),
  };
}
