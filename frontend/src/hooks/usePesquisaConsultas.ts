"use client";

import { useQuery } from "@tanstack/react-query";
import { simples } from "@/lib/texto";
import { escreverPesquisa, limparPesquisa, mudarPesquisa, useCabecalhoStore } from "@/stores/cabecalho.store";
import type { Consulta, VistaConsulta } from "@/types/consulta.types";
import { useConta } from "./useConta";
import { pedidoConsultas } from "./useConsultaGuardada";
import { montarConsulta, tipoDe } from "./useConsultas";

/** Sem nada escrito, ficam à mão as últimas. */
const ULTIMAS = 5;
const NOMES = { comprar: "comprar compra", vender: "vender venda", comparar: "comparar comparacao", calculadora: "calculadora contas" };
/** Os números vão também sem pontos, para se poder escrever 85000. */
const numerosDe = (c: Consulta) => (c.tipo === "comparacao" ? c.resultados.map((r) => r.mediana) : [c.entrada.km, c.entrada.preco, c.contas?.preco, c.valor, c.mercado]);
const palavras = (t: string) => simples(t).split(/[^a-z0-9]+/).filter(Boolean);

/** Cada palavra escrita tem de ser o início de uma palavra da consulta. Primeiro vêm as que têm no nome do carro tudo o que se escreveu. */
export function procurarConsultas(texto: string, consultas: Consulta[], agora: Date): VistaConsulta[] {
  const vistas = consultas.map((c) => ({ c, v: montarConsulta(c, agora) }));
  const procuradas = palavras(texto);
  if (!procuradas.length) return vistas.slice(0, ULTIMAS).map((x) => x.v);
  const frase = procuradas.join(" ");
  return vistas
    .filter(({ c, v }) => {
      const suas = palavras([v.carro, v.detalhe, NOMES[tipoDe(c)], v.quando, v.veredicto?.mensagem, v.valor, ...numerosDe(c)].filter(Boolean).join(" "));
      return procuradas.every((p) => suas.some((s) => s.startsWith(p)));
    })
    .map(({ v }) => ({ v, noNome: palavras(v.carro).join(" ").includes(frase) }))
    .sort((a, b) => Number(b.noNome) - Number(a.noNome))
    .map((x) => x.v);
}

/** A pesquisa do cabeçalho, nas consultas de quem tem sessão. Só as pede quando se abre. */
export function usePesquisaConsultas() {
  const contaId = useConta().conta?.id;
  const texto = useCabecalhoStore((s) => s.texto), aberta = useCabecalhoStore((s) => s.pesquisaAberta);
  const { data, dataUpdatedAt, error } = useQuery({ ...pedidoConsultas(contaId), enabled: aberta && contaId !== undefined });
  const linhas = data ? procurarConsultas(texto, data, new Date(dataUpdatedAt)) : [];
  const vazia = error && !data ? "Não foi possível abrir as suas consultas. Tente daqui a pouco."
    : !data ? "A abrir as suas consultas…"
    : !data.length ? "Ainda não consultou nenhum carro. Os preços que vir aparecem aqui."
    : `Nenhuma consulta com “${texto.trim()}”.`;
  return {
    texto, escrever: escreverPesquisa, aberta, mudar: mudarPesquisa, escolher: limparPesquisa, linhas,
    titulo: texto.trim() ? (linhas.length === 1 ? "1 consulta" : `${linhas.length} consultas`) : "Últimas consultas",
    /** O que se diz quando não há linhas. */
    vazia,
  };
}
