import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatarData } from "@/lib/formatar";
import { obterLinks, revogarLink } from "@/services/partilha.service";
import { useConta } from "./useConta";
import { usePaginacao, useRecuarPagina } from "./usePaginacao";

/** Os links que a pessoa criou e que ainda abrem, uma página de cada vez. */
export function useLinks() {
  const cliente = useQueryClient();
  const contaId = useConta().conta?.id, { pagina, porPagina, mudarPagina, mudarPorPagina } = usePaginacao("links");
  const { data, error, isPlaceholderData } = useQuery({
    queryKey: ["links", contaId, pagina, porPagina], queryFn: ({ signal }) => obterLinks({ pagina, porPagina }, signal), enabled: contaId !== undefined, placeholderData: keepPreviousData, retry: false, meta: { discreto: true },
  });
  useRecuarPagina(pagina, isPlaceholderData ? undefined : data?.paginas, mudarPagina);
  const fim = useMutation({
    mutationFn: revogarLink, meta: { discreto: true },
    // O botão só volta quando a lista já não tem este link.
    onSuccess: async () => {
      await cliente.invalidateQueries({ queryKey: ["links", contaId] });
      // Partilhar outra vez o mesmo resultado tem de criar um link novo.
      cliente.removeQueries({ queryKey: ["partilha"] });
    },
  });
  return {
    links: (data?.itens ?? []).map((l) => ({ id: l.id, titulo: l.titulo, detalhe: `Criado a ${formatarData(l.criadaEm.slice(0, 10))}. Funciona até ${formatarData(l.expiraEm.slice(0, 10))}.` })),
    paginacao: { pagina, paginas: data?.paginas ?? 1, total: data?.total ?? 0, porPagina, mudarPagina, mudarPorPagina }, aMudar: isPlaceholderData,
    erro: fim.error ? "Não foi possível desativar o link. Tente novamente." : error ? "Não foi possível ver os seus links partilhados." : null,
    aDesativar: fim.isPending ? fim.variables : null, desativar: (id: string) => { if (!fim.isPending) fim.mutate(id); },
  };
}
