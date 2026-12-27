"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";
import { z } from "zod";
import { lerEuros } from "@/lib/formatar";
import { campoLucro, comUnidade, regraLucro, unidadeDe } from "@/lib/objetivo";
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
  "lojista-vender": { objetivo: "Quanto quer ganhar", preco: "Quanto pagou pelo carro", precoObrigatorio: true, desconto: true },
  "particular-comprar": { objetivo: "Quanto quer poupar", preco: "Preço pedido (opcional)", desconto: false },
  "particular-vender": { objetivo: "Quanto quer receber", desconto: true },
};
export function montarCampos(c: Cenario, v: ValoresSimulador): CampoFormulario[] {
  const t = TEXTOS[c];
  return [
    c.startsWith("lojista") ? campoLucro(v, c === "lojista-vender" ? "vender" : "comprar") : { id: "objetivo", rotulo: t.objetivo, valor: v.objetivo, mascara: "euros" as const },
    { id: "reparacao", rotulo: "Reparações e despesas", valor: v.reparacao, mascara: "euros" as const },
    ...(t.preco ? [{ id: "preco", rotulo: t.preco, valor: v.preco, mascara: "euros" as const }] : []),
    ...(t.desconto ? [{ id: "desconto", rotulo: "Desconto de negociação", valor: v.desconto, mascara: "percentagem" as const }] : []),
  ];
}

/** Monta o pedido, ou diz o que falta preencher. */
export function montarEntrada(perfil: Perfil, operacao: Operacao, v: ValoresSimulador, iva: boolean, mediana: number | null): { entrada: EntradaSimulacao } | { falta: string } {
  const t = TEXTOS[`${perfil}-${operacao}`], em = perfil === "lojista" ? unidadeDe(v, operacao) : "euros";
  const falta = (campo: string) => `Preencha "${campo}" para ver as contas.`;
  if (!mediana) return { falta: "Não há carros semelhantes suficientes. Indique em \"Usar outro preço de mercado\" o valor que quer usar." };
  const { dados: d, erros } = validar(z.object({
    objetivo: regraLucro(em, falta(t.objetivo)), preco: t.preco && t.precoObrigatorio ? regras.preco(falta(t.preco)) : regras.eurosOpcional,
    reparacao: regras.eurosOpcional, desconto: regras.desconto,
  }), v);
  if (!d) return { falta: Object.values(erros)[0] };
  return { entrada: { perfil, operacao, mediana, objetivo: d.objetivo, ...comUnidade(em), reparacao: d.reparacao ?? 0, preco: t.preco ? d.preco : null, desconto: d.desconto / 100, iva: perfil === "lojista" && iva } };
}

export function useSimulador(medianaMercado: number | null) {
  const s = useSimuladorStore();
  const { perfil, operacao, iva } = s, cenario = cenarioDe(s), atuais = s.valores[cenario] ?? SEM_VALORES;
  const { loja } = useFormulario(null, null);
  useAcoes(loja, { alterar: escreverSimulador });
  // Ao sair da página, começa do zero.
  useEffect(() => limparSimulador, []);
  const propria = lerEuros(s.mediana);
  const mediana = propria || medianaMercado;
  const pedido = useMemo(() => montarEntrada(perfil, operacao, atuais, iva, mediana), [perfil, operacao, atuais, iva, mediana]);
  const entrada = useAtraso("entrada" in pedido ? pedido.entrada : null);
  const { data, error } = useQuery({
    queryKey: ["simulacao", entrada],
    queryFn: ({ signal }) => simular(entrada!, signal),
    enabled: entrada !== null,
    placeholderData: keepPreviousData,
  });
  // Não mostrar a resposta de outro cenário enquanto a nova não chega.
  const valida = "entrada" in pedido && entrada?.perfil === perfil && entrada.operacao === operacao && data;
  const resposta = valida ? montarResposta(data) : null;

  return {
    loja, perfil, operacao,
    mostrarIva: perfil === "lojista",
    campos: [
      ...montarCampos(cenario, atuais),
      { id: "mediana", rotulo: "Usar outro preço de mercado (opcional)", valor: s.mediana, mascara: "euros" as const, ajuda: "Só para estas contas." },
    ],
    resposta,
    contas: valida ? { ...pedido.entrada, mediana: propria || null } : null,
    limite: valida ? { rotulo: data.rotulo, valor: data.valor } : null,
    mensagem: "falta" in pedido ? pedido.falta : error?.message ?? null,
  };
}
