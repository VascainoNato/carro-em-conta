import { ListaCampos } from "@/components/campos/ListaCampos";
import { PainelFiltros } from "@/components/campos/PainelFiltros";
import { useFiltrosConsultas } from "@/hooks/useFiltrosConsultas";
import { plural } from "@/lib/formatar";
import type { FiltrosAvancados } from "@/types/consulta.types";

interface Props { emUso: FiltrosAvancados; filtrar: (f: FiltrosAvancados) => void; /** Quantas consultas os cumprem. */ encontradas: number; aProcurar: boolean }

/** Os filtros da lista de consultas. */
export function FiltrosConsultas({ emUso, filtrar, encontradas, aProcurar }: Props) {
  const { gerais, ...painel } = useFiltrosConsultas(emUso, filtrar);
  return <PainelFiltros {...painel} resultado={aProcurar ? "A procurar…" : plural(encontradas, "consulta encontrada", "consultas encontradas")}><div className="grid items-start gap-4 md:grid-cols-3"><ListaCampos campos={gerais} /></div></PainelFiltros>;
}
