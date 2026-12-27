import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatarData } from "@/lib/formatar";
import { obterLinks, revogarLink } from "@/services/partilha.service";
import type { LinkCriado } from "@/types/partilha.types";
import { useConta } from "./useConta";

/** Os links que a pessoa criou e que ainda abrem. */
export function useLinks() {
  const cliente = useQueryClient();
  const contaId = useConta().conta?.id, queryKey = ["links", contaId];
  const { data = [], error } = useQuery({ queryKey, queryFn: ({ signal }) => obterLinks(signal), enabled: contaId !== undefined, retry: false, meta: { discreto: true } });
  const fim = useMutation({
    mutationFn: revogarLink, meta: { discreto: true },
    onSuccess: (_r, id) => {
      cliente.setQueryData<LinkCriado[]>(queryKey, (antes) => antes?.filter((l) => l.id !== id));
      // Partilhar outra vez o mesmo resultado tem de criar um link novo.
      cliente.removeQueries({ queryKey: ["partilha"] });
    },
  });
  return {
    links: data.map((l) => ({ id: l.id, titulo: l.titulo, detalhe: `Criado a ${formatarData(l.criadaEm.slice(0, 10))}. Funciona até ${formatarData(l.expiraEm.slice(0, 10))}.` })),
    erro: fim.error ? "Não foi possível desativar o link. Tente novamente." : error ? "Não foi possível ver os seus links partilhados." : null,
    aDesativar: fim.isPending ? fim.variables : null, desativar: (id: string) => { if (!fim.isPending) fim.mutate(id); },
  };
}
