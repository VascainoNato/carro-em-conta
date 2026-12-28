import { PERIODOS } from "@/lib/periodos";
import type { Dias } from "@/types/ecra.types";
import { usePessoas } from "@/hooks/usePessoas";

const LISTA = "lista h-11 rounded-lg border border-input bg-card pl-3 text-base font-normal outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:flex-1";
interface Props { pessoa: string; dias: Dias; filtrar: (f: { pessoa?: string; dias?: Dias }) => void; /** A que se refere o período. */ legenda: string; /** Mostra a escolha da pessoa mesmo quando a equipa só tem uma. */ sempre?: boolean }

/** De quem e de quando são os dados. Sem equipa ou para quem não a gere, fica só o período. */
export function EscolhaPessoa({ pessoa, dias, filtrar, legenda, sempre }: Props) {
  const pessoas = usePessoas();
  return (
    <div className="flex flex-wrap gap-3 max-sm:w-full">
      {pessoas.length > (sempre ? 0 : 1) && <label className="flex items-center gap-3 font-medium max-sm:w-full">De<select value={pessoa} onChange={(e) => filtrar({ pessoa: e.target.value })} className={`${LISTA} sm:w-52`}><option value="">Toda a equipa</option>{pessoas.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>}
      <label className="flex items-center gap-3 font-medium max-sm:w-full"><span className="sr-only">{legenda}</span><select value={dias} onChange={(e) => filtrar({ dias: e.target.value as Dias })} className={`${LISTA} sm:w-48`}>{PERIODOS.map((p) => <option key={p.valor} value={p.valor}>{p.rotulo}</option>)}</select></label>
    </div>
  );
}
