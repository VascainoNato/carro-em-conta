"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ErroHttp } from "@/lib/http";
import { formatarNumero } from "@/lib/formatar";
import { obterPorNumero, procurarConsultas } from "@/services/consulta.service";
import { escreverPesquisa, limparPesquisa, mudarPesquisa, useCabecalhoStore } from "@/stores/cabecalho.store";
import { useAtraso } from "./useAtraso";
import { useConta } from "./useConta";
import { chaveConsultas, COMUM_CONSULTAS } from "./useConsultaGuardada";
import { montarConsulta } from "./useConsultas";

/** Um número inteiro, com ou sem traços. As letras são as que a API usa. */
export function numeroEm(texto: string): string | null {
  const n = texto.toUpperCase().replace(/[\s.-]/g, "");
  return /^TA[2-9A-HJ-NP-Z]{8}$/.test(n) ? `TA-${n.slice(2, 6)}-${n.slice(6)}` : null;
}

/** A pesquisa do cabeçalho, nas consultas de quem tem sessão. É a API que procura, e só se pergunta com a pesquisa aberta. */
export function usePesquisaConsultas() {
  const contaId = useConta().conta?.id;
  const texto = useCabecalhoStore((s) => s.texto), aberta = useCabecalhoStore((s) => s.pesquisaAberta);
  // Espera que se pare de escrever. Ao limpar o campo, mostra logo as últimas.
  const parado = useAtraso(texto.trim()), procurado = texto.trim() ? parado : "", ativa = aberta && contaId !== undefined;
  const { data, dataUpdatedAt, error, isPlaceholderData } = useQuery({
    ...COMUM_CONSULTAS, queryKey: [...chaveConsultas(contaId), "pesquisa", procurado], queryFn: ({ signal }) => procurarConsultas(procurado, signal), enabled: ativa, placeholderData: keepPreviousData,
  });
  const aProcurar = isPlaceholderData || procurado !== texto.trim();
  // Um número que não é de nenhuma das suas pode ser de uma que um colega partilhou ou, para o responsável, da equipa. A API só a devolve a quem a pode abrir.
  const numero = data && !aProcurar && !data.itens.length ? numeroEm(procurado) : null;
  const outra = useQuery({ queryKey: ["numero", contaId, numero], queryFn: ({ signal }) => obterPorNumero(numero!, signal), enabled: ativa && numero !== null, retry: false, meta: { discreto: true } });
  const linhas = numero && outra.data && !outra.error ? [montarConsulta(outra.data, new Date(outra.dataUpdatedAt))] : (data?.itens ?? []).map((c) => montarConsulta(c, new Date(dataUpdatedAt)));
  const vazia = error && !data ? "Não foi possível carregar as suas consultas. Tente daqui a pouco."
    : !data ? "A carregar as suas consultas…"
    : numero && outra.isPending ? "A procurar esse número…"
    : aProcurar ? "A procurar…"
    : numero && outra.error instanceof ErroHttp && outra.error.codigo === "CONSULTA_CANCELADA" ? `A consulta ${numero} está cancelada. Pode reativá-la em Consultas, no separador Canceladas.`
    : numero && outra.error instanceof ErroHttp && outra.error.codigo === "CONSULTA_INDISPONIVEL" ? `A consulta ${numero} está cancelada. Só quem a fez a pode reativar.`
    : !procurado ? "Ainda não consultou nenhum veículo. Os preços que vir aparecem aqui."
    : `Nenhuma consulta com “${procurado}”.`;
  const total = data?.total ?? 0;
  return {
    texto, escrever: escreverPesquisa, aberta, mudar: mudarPesquisa, escolher: limparPesquisa, linhas,
    titulo: !procurado ? "As últimas consultas" : total > linhas.length ? `As primeiras ${linhas.length} de ${formatarNumero(total)} consultas. Escreva mais para encontrar a certa.` : linhas.length === 1 ? "1 consulta" : `${linhas.length} consultas`,
    /** O que se diz quando não há linhas. */
    vazia,
  };
}
