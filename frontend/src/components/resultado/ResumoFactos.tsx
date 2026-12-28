import { Cartao } from "@/components/base/Cartao";
import { Luz, Semaforo } from "@/components/resultado/Semaforo";
import type { Tom } from "@/types/ecra.types";
import type { VistaBase, VistaConclusao, VistaFacto } from "@/types/relatorio.types";

const CORES: Record<Tom, string> = { bom: "border-bom bg-bom/10", atencao: "border-atencao bg-atencao/15", mau: "border-mau bg-mau/10" };

/** Primeiro o que a comparação concluiu, com o semáforo, e depois os factos com números dos anúncios. Sem conselhos. Uma consulta antiga pode não os ter. */
export function ResumoFactos({ factos, conclusao = null, base = null }: { factos: VistaFacto[]; conclusao?: VistaConclusao | null; base?: VistaBase | null }) {
  if (!factos.length) return null;
  return (
    <Cartao titulo="O que os anúncios mostram">
      {conclusao && (
        <div className={`mt-3 mb-4 flex items-start gap-3 rounded-lg border p-4 ${CORES[conclusao.tom]}`}>
          <Semaforo tom={conclusao.tom} className="mt-1 h-5" />
          <p className="min-w-0"><strong className="block text-lg font-semibold">{conclusao.titulo}</strong>{conclusao.texto}</p>
        </div>
      )}
      <ul className="grid gap-x-10 gap-y-3 lg:grid-cols-2">
        {factos.map((f) => <li key={f.texto} className="flex gap-3">{f.tom ? <span className="mt-1"><Luz tom={f.tom} /></span> : <span aria-hidden className="mx-1 mt-2 size-2 shrink-0 rounded-full bg-primary" />}<span>{f.texto}</span></li>)}
      </ul>
      {base && <p className="mt-4 border-t pt-4 text-sm text-muted-foreground"><strong className="font-semibold text-foreground">Base da comparação: {base.nivel.toLowerCase()}.</strong> {base.explicacao} {base.texto}</p>}
    </Cartao>
  );
}
