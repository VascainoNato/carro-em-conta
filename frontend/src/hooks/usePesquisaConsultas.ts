"use client";

import { useQuery } from "@tanstack/react-query";
import { ErroHttp } from "@/lib/http";
import { simples } from "@/lib/texto";
import { obterPorNumero } from "@/services/consulta.service";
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
/** Um número inteiro, com ou sem traços. As letras são as que a API usa. */
export function numeroEm(texto: string): string | null {
  const n = texto.toUpperCase().replace(/[\s.-]/g, "");
  return /^TA[2-9A-HJ-NP-Z]{8}$/.test(n) ? `TA-${n.slice(2, 6)}-${n.slice(6)}` : null;
}
const palavras = (t: string) => simples(t).split(/[^a-z0-9]+/).filter(Boolean);

/** Cada palavra escrita tem de ser o início de uma palavra da consulta. Primeiro vêm as que têm no nome do carro tudo o que se escreveu. */
export function procurarConsultas(texto: string, consultas: Consulta[], agora: Date): VistaConsulta[] {
  const vistas = consultas.map((c) => ({ c, v: montarConsulta(c, agora) }));
  const procuradas = palavras(texto);
  if (!procuradas.length) return vistas.slice(0, ULTIMAS).map((x) => x.v);
  const frase = procuradas.join(" ");
  return vistas
    .filter(({ c, v }) => {
      const suas = palavras([v.titulo, v.carro, v.numero, v.numero?.replaceAll("-", ""), v.numero?.slice(3).replace("-", ""), v.detalhe, NOMES[tipoDe(c)], v.quando, v.veredicto?.mensagem, v.valor, ...numerosDe(c)].filter(Boolean).join(" "));
      return procuradas.every((p) => suas.some((s) => s.startsWith(p)));
    })
    .map(({ v }) => ({ v, noNome: palavras(`${v.titulo} ${v.carro}`).join(" ").includes(frase) }))
    .sort((a, b) => Number(b.noNome) - Number(a.noNome))
    .map((x) => x.v);
}

/** A pesquisa do cabeçalho, nas consultas de quem tem sessão. Só as pede quando se abre. */
export function usePesquisaConsultas() {
  const contaId = useConta().conta?.id;
  const texto = useCabecalhoStore((s) => s.texto), aberta = useCabecalhoStore((s) => s.pesquisaAberta);
  const { data, dataUpdatedAt, error } = useQuery({ ...pedidoConsultas(contaId), enabled: aberta && contaId !== undefined });
  const proprias = data ? procurarConsultas(texto, data, new Date(dataUpdatedAt)) : [];
  // Um número que não é de nenhuma das suas pode ser de uma que um colega partilhou ou, para o responsável, da equipa. A API só a devolve a quem a pode abrir.
  const numero = data && !proprias.length ? numeroEm(texto) : null;
  const outra = useQuery({ queryKey: ["numero", contaId, numero], queryFn: ({ signal }) => obterPorNumero(numero!, signal), enabled: aberta && contaId !== undefined && numero !== null, retry: false, meta: { discreto: true } });
  const linhas = numero && outra.data && !outra.error ? [montarConsulta(outra.data, new Date(outra.dataUpdatedAt))] : proprias;
  const vazia = error && !data ? "Não foi possível carregar as suas consultas. Tente daqui a pouco."
    : !data ? "A carregar as suas consultas…"
    : numero && outra.isPending ? "A procurar esse número…"
    : numero && outra.error instanceof ErroHttp && outra.error.codigo === "CONSULTA_CANCELADA" ? `A consulta ${numero} está cancelada. Pode reativá-la em Consultas, no separador Canceladas.`
    : numero && outra.error instanceof ErroHttp && outra.error.codigo === "CONSULTA_INDISPONIVEL" ? `A consulta ${numero} está cancelada. Só quem a fez a pode reativar.`
    : !data.length && !numero ? "Ainda não consultou nenhum carro. Os preços que vir aparecem aqui."
    : `Nenhuma consulta com “${texto.trim()}”.`;
  return {
    texto, escrever: escreverPesquisa, aberta, mudar: mudarPesquisa, escolher: limparPesquisa, linhas,
    titulo: texto.trim() ? (linhas.length === 1 ? "1 consulta" : `${linhas.length} consultas`) : "Últimas consultas",
    /** O que se diz quando não há linhas. */
    vazia,
  };
}
