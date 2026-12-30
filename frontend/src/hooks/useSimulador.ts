"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";
import { z } from "zod";
import { lerEuros } from "@/lib/formatar";
import { campoLucro, comUnidade, regraLucro, unidadeDe } from "@/lib/objetivo";
import { semLucro } from "@/lib/percurso";
import { regras, validar } from "@/lib/regras";
import { montarResposta } from "@/lib/vistaSimulacao";
import { simular } from "@/services/simulacao.service";
import { useAcoes, useFormulario } from "@/stores/formulario.store";
import { cenarioDe, escreverSimulador, limparSimulador, SEM_VALORES, useSimuladorStore, type ValoresSimulador } from "@/stores/simulador.store";
import type { CampoFormulario, Opcao } from "@/types/ecra.types";
import type { Cenario, EntradaSimulacao, Operacao, Perfil } from "@/types/simulacao.types";
import { useAtraso } from "./useAtraso";

export const PERFIS: Opcao<Perfil>[] = [{ valor: "particular", rotulo: "Particular" }, { valor: "lojista", rotulo: "Profissional" }];
export const OPERACOES: Opcao<Operacao>[] = [{ valor: "comprar", rotulo: "Vou comprar" }, { valor: "vender", rotulo: "Vou vender" }];

/** Rótulos de cada cenário. Sem "preco", o campo não aparece. */
const TEXTOS: Record<Cenario, { objetivo: string; preco?: string; precoObrigatorio?: boolean; desconto: boolean }> = {
  "lojista-comprar": { objetivo: "Quanto quer ganhar", preco: "Preço pedido (opcional)", desconto: true },
  "lojista-vender": { objetivo: "Quanto quer ganhar", preco: "Quanto pagou pelo veículo", precoObrigatorio: true, desconto: true },
  "particular-comprar": { objetivo: "Quanto quer poupar (opcional)", preco: "Preço pedido (opcional)", desconto: false },
  "particular-vender": { objetivo: "Quanto quer receber", desconto: true },
};
/** O profissional que compra sem querer lucro só escreve o preço e o que há a reparar. */
export function montarCampos(perfil: Perfil, operacao: Operacao, v: ValoresSimulador, comLucro = true): CampoFormulario[] {
  const paraSi = semLucro(operacao, perfil, comLucro), t = TEXTOS[`${paraSi ? "particular" : perfil}-${operacao}`];
  return [
    ...paraSi ? [] : [perfil === "lojista" ? campoLucro(v, operacao) : { id: "objetivo", rotulo: t.objetivo, valor: v.objetivo, mascara: "euros" as const }],
    { id: "reparacao", rotulo: "Reparações e despesas", valor: v.reparacao, mascara: "euros" as const },
    ...(t.preco ? [{ id: "preco", rotulo: t.preco, valor: v.preco, mascara: "euros" as const }] : []),
    ...(t.desconto ? [{ id: "desconto", rotulo: "Desconto de negociação", valor: v.desconto, mascara: "percentagem" as const }] : []),
  ];
}

/** Monta o pedido, ou diz o que falta preencher. */
export function montarEntrada(quem: Perfil, operacao: Operacao, escritos: ValoresSimulador, iva: boolean, mediana: number | null, comLucro = true): { entrada: EntradaSimulacao } | { falta: string } {
  const paraSi = semLucro(operacao, quem, comLucro), perfil = paraSi ? "particular" : quem;
  // O lucro e o desconto que ficaram escritos não aparecem, por isso também não contam.
  const v = paraSi ? { ...SEM_VALORES, preco: escritos.preco, reparacao: escritos.reparacao } : escritos;
  const t = TEXTOS[`${perfil}-${operacao}`], em = perfil === "lojista" ? unidadeDe(v, operacao) : "euros";
  const falta = (campo: string) => `Preencha "${campo}" para ver as contas.`;
  if (!mediana) return { falta: "Não há veículos semelhantes suficientes. Indique em \"Usar outro preço de mercado\" o valor que quer usar." };
  const { dados: d, erros } = validar(z.object({
    objetivo: perfil === "particular" && operacao === "comprar" ? regras.eurosOpcional : regraLucro(em, falta(t.objetivo)), preco: t.preco && t.precoObrigatorio ? regras.preco(falta(t.preco)) : regras.eurosOpcional,
    reparacao: regras.eurosOpcional, desconto: regras.desconto,
  }), v);
  if (!d) return { falta: Object.values(erros)[0] };
  return { entrada: { perfil, operacao, mediana, objetivo: d.objetivo ?? 0, ...comUnidade(em), reparacao: d.reparacao ?? 0, preco: t.preco ? d.preco : null, desconto: d.desconto / 100, iva: perfil === "lojista" && iva } };
}

export function useSimulador(medianaMercado: number | null) {
  const s = useSimuladorStore();
  const { perfil, operacao, iva, comLucro } = s, atuais = s.valores[cenarioDe(s)] ?? SEM_VALORES;
  const { loja } = useFormulario(null, null);
  useAcoes(loja, { alterar: escreverSimulador });
  // Ao sair da página, começa do zero.
  useEffect(() => limparSimulador, []);
  const propria = lerEuros(s.mediana);
  const mediana = propria || medianaMercado;
  const pedido = useMemo(() => montarEntrada(perfil, operacao, atuais, iva, mediana, comLucro), [perfil, operacao, atuais, iva, mediana, comLucro]);
  const entrada = useAtraso("entrada" in pedido ? pedido.entrada : null);
  const { data, error } = useQuery({
    queryKey: ["simulacao", entrada],
    queryFn: ({ signal }) => simular(entrada!, signal),
    enabled: entrada !== null,
    placeholderData: keepPreviousData,
  });
  // Não mostrar a resposta de outro cenário enquanto a nova não chega.
  const valida = "entrada" in pedido && entrada?.perfil === pedido.entrada.perfil && entrada.operacao === operacao && data;
  const resposta = valida ? montarResposta(data) : null;

  return {
    loja, perfil, operacao,
    mostrarIva: perfil === "lojista" && !semLucro(operacao, perfil, comLucro),
    mostrarLucro: perfil === "lojista" && operacao === "comprar",
    campos: [
      ...montarCampos(perfil, operacao, atuais, comLucro),
      { id: "mediana", rotulo: "Usar outro preço de mercado (opcional)", valor: s.mediana, mascara: "euros" as const, ajuda: "Só para estas contas." },
    ],
    resposta,
    contas: valida ? { ...pedido.entrada, mediana: propria || null } : null,
    simulacao: valida ? data : null,
    limite: valida ? { rotulo: data.rotulo, valor: data.valor } : null,
    mensagem: "falta" in pedido ? pedido.falta : error?.message ?? null,
  };
}
