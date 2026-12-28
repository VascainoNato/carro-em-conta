import { CircleMinus } from "lucide-react";
import Link from "next/link";
import { ICONES } from "@/components/resultado/Veredicto";
import { useNumeros } from "@/hooks/useConsultas";
import type { NumeroPainel, Tom } from "@/types/ecra.types";

const CORES: Record<Tom, string> = { bom: "bg-bom/12 text-[#0a7d1c]", atencao: "bg-atencao/20 text-[#8a5a00]", mau: "bg-mau/12 text-[#b32a2b]" };

/** Dois a dois no telemóvel e quatro lado a lado. O fundo da grelha faz as linhas entre eles. */
const GRELHA = "grid grid-cols-2 gap-px bg-border lg:grid-cols-4";

/** O número inteiro abre as consultas que conta. */
function Numero({ n, tom }: { n: NumeroPainel; tom?: Tom | null }) {
  const Icone = tom === undefined ? null : tom ? ICONES[tom] : CircleMinus;
  return (
    <div className="group relative flex min-w-0 flex-col bg-card px-4 py-4 transition-colors has-[a]:hover:bg-secondary/60 has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-inset lg:px-6 lg:py-5">
      <dt className="flex items-center gap-2 text-sm text-muted-foreground sm:text-base">
        {Icone && <span aria-hidden className={`flex size-8 shrink-0 items-center justify-center rounded-full ${tom ? CORES[tom] : "bg-muted text-muted-foreground"}`}><Icone className="size-5" /></span>}
        {n.href ? <Link href={n.href} className="outline-none after:absolute after:inset-0 group-hover:text-primary">{n.rotulo}</Link> : n.rotulo}
      </dt>
      <dd className="pt-1 font-heading text-2xl leading-tight font-bold tracking-tight tabular-nums lg:text-3xl">{n.valor}</dd>
      <dd className="text-sm text-muted-foreground">{n.detalhe}</dd>
    </div>
  );
}

/** Os números do painel: quantas consultas há, e o que responderam. */
export function NumerosPainel() {
  const numeros = useNumeros();
  if (!numeros) return null;
  return (
    <div className="flex flex-col gap-4">
      <dl className={`overflow-hidden rounded-xl border ${GRELHA}`}>{numeros.gerais.map((n) => <Numero key={n.id} n={n} />)}</dl>
      <section aria-labelledby="respostas" className="overflow-hidden rounded-xl border bg-card">
        <div className="border-b px-4 py-4 lg:px-6 lg:py-5">
          <h2 id="respostas" className="text-lg font-bold tracking-tight">O que responderam as suas consultas</h2>
        </div>
        <dl className={GRELHA}>{numeros.respostas.map((r) => <Numero key={r.id} n={r} tom={r.tom} />)}</dl>
      </section>
    </div>
  );
}
