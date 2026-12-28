"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent } from "react";
import { capitalizar } from "@/lib/formatar";
import { ErroHttp } from "@/lib/http";
import { regras, validar, type Erros } from "@/lib/regras";
import { criarAviso } from "@/services/zona.service";
import { useAcoes, useFormulario } from "@/stores/formulario.store";
import { abrirJanelaZona, avisarZona, useZonaStore, verZona } from "@/stores/zona.store";
import type { CampoEscolha, CampoFormulario } from "@/types/ecra.types";
import type { PedidoAviso, Zona } from "@/types/zona.types";
import { aplicarEscolha, CARRO, COMBUSTIVEIS, modeloDe, montarEscolhas, preencherCom, soOPrimeiro, VAZIO as CARRO_VAZIO, type Valores } from "./useAvaliacao";
import { PEDIDO_CATALOGO } from "./useCatalogo";
import { mensagemDe } from "./useCodigo";
import { useConta } from "./useConta";
import { chaveAvisos } from "./useZona";

/** Os campos do carro são os das consultas. "preco" é o preço máximo. */
const SEM_LIMITES = { anoMin: "", anoMax: "", kmMax: "" }, VAZIO: Valores = { ...CARRO_VAZIO, ...SEM_LIMITES }, SEM_ERROS: Erros<Valores> = {};
const LIMITES = CARRO.extend({ anoMin: regras.anoOpcional, anoMax: regras.anoOpcional, kmMax: regras.kmOpcional, preco: regras.eurosOpcional });
const CAIXAS = [{ valor: "", rotulo: "Qualquer" }, ...["manual", "automatica"].map((valor) => ({ valor, rotulo: capitalizar(valor) }))];

export function lerAviso(v: Valores, zona: Zona): { pedido?: PedidoAviso; erros: Erros<Valores> } {
  const { dados: d, erros } = validar(LIMITES, { ...SEM_LIMITES, ...v }), trocados = d && d.anoMin !== null && d.anoMax !== null && d.anoMin > d.anoMax;
  if (trocados) return { erros: { anoMax: "Indique um ano igual ou posterior ao primeiro." } };
  if (!d) return { erros: soOPrimeiro(erros) };
  return { erros, pedido: { zona, marca: d.marca, modelo: modeloDe(d.modelo), anoMin: d.anoMin, anoMax: d.anoMax, kmMax: d.kmMax, precoMax: d.preco ? Math.round(d.preco) : null, combustivel: d.combustivel, caixa: d.caixa } };
}

export function useNovoAviso() {
  const cliente = useQueryClient(), { conta } = useConta(), { janela, zonaAviso: zona } = useZonaStore(), aberta = janela?.tipo === "novo", carro = aberta ? janela.carro : null, { data: catalogo } = useQuery({ ...PEDIDO_CATALOGO, enabled: aberta });
  const { loja, escrito: v, erros, setEscrito, setErros, falhar, limpar } = useFormulario(VAZIO, SEM_ERROS), pronto = !!catalogo;
  const { mutate, isPending, error, reset } = useMutation({ mutationFn: criarAviso, meta: { discreto: true }, onSuccess: (lista) => { cliente.setQueryData(chaveAvisos(conta?.id), lista); abrirJanelaZona(null); avisarZona("Aviso criado. Dizemos-lhe quando aparecerem anúncios novos."); } });
  const comecar = useEffectEvent(() => { limpar(); reset(); setEscrito(carro ? { ...VAZIO, ...preencherCom(carro, catalogo!), ...SEM_LIMITES } : VAZIO); });
  useEffect(() => { if (aberta && pronto) comecar(); }, [aberta, pronto]);
  function submeter() {
    if (isPending || !pronto) return;
    const { pedido, erros: e } = lerAviso(v, zona);
    if (pedido) mutate(pedido); else falhar(e);
  }
  useAcoes(loja, { avancar: submeter, alterar: (campo, valor) => { if (error) reset(); setEscrito((x) => aplicarEscolha(x, campo, valor, catalogo ?? [])); setErros((e) => ({ ...e, [campo]: undefined })); } });
  const daApi: Erros<Valores> = error instanceof ErroHttp ? Object.fromEntries(error.campos.map((c) => [c.campo === "precoMax" ? "preco" : c.campo, c.mensagem])) : {}, todos = { ...daApi, ...erros };
  const numero = (id: "anoMin" | "anoMax" | "kmMax" | "preco", rotulo: string, mascara: CampoFormulario["mascara"]): CampoFormulario => ({ id, rotulo, mascara, valor: v[id] ?? "", erro: todos[id] });
  const campos: (CampoEscolha | CampoFormulario)[] = [
    ...montarEscolhas(v, catalogo ?? [], todos, true), numero("anoMin", "Do ano (opcional)", "ano"), numero("anoMax", "Até ao ano (opcional)", "ano"), numero("kmMax", "Até quantos km (opcional)", "km"), numero("preco", "Preço máximo (opcional)", "euros"),
    { id: "combustivel", rotulo: "Combustível", valor: v.combustivel, opcoes: COMBUSTIVEIS }, { id: "caixa", rotulo: "Caixa", valor: v.caixa, opcoes: CAIXAS },
  ];
  return { aberta, pronto, loja, campos, zona, mudarZona: (z: Zona) => verZona({ zonaAviso: z }), submeter, aEnviar: isPending, erro: Object.keys(daApi).length ? null : mensagemDe(error), fechar: () => abrirJanelaZona(null) };
}
