import Link from "next/link";
import { Acoes } from "@/components/base/Acoes";
import { EtiquetaConsulta } from "@/components/consultas/SeloConsulta";
import { ICONES_ACAO, PERIGO } from "@/components/quadro/icones";
import { Veredicto } from "@/components/resultado/Veredicto";
import type { AcaoVista, VistaCartao } from "@/types/processo.types";

interface Props { cartao: VistaCartao; /** De quem é: só para quem vê as de toda a loja. */ comAutor: boolean; ocupado: boolean; agir: (acao: AcaoVista) => void; pegar: () => void; largar: () => void }

/** Uma consulta no quadro. Arrasta-se com o rato; ao toque e com o teclado, muda-se no menu. */
export function CartaoProcesso({ cartao: c, comAutor, ocupado, agir, pegar, largar }: Props) {
  // Ao terminar, o semáforo passa a dizer como acabou.
  const sinal = c.desfecho ?? c.veredicto, move = c.acoes.length > 0 && !ocupado;
  return (
    <li draggable={move} onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", c.numero); pegar(); }} onDragEnd={largar}
      className={`group relative rounded-xl border bg-card p-4 shadow-xs transition-shadow hover:shadow-md ${move ? "lg:cursor-grab lg:active:cursor-grabbing" : ""}`}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground"><EtiquetaConsulta tipo={c.tipo} compacta /><span className="whitespace-nowrap">{c.numero}</span></p>
          <h3 className="mt-1 leading-snug font-semibold tracking-tight wrap-anywhere"><Link href={c.href} draggable={false} className="foco rounded-sm after:absolute after:inset-0 after:rounded-xl">{c.titulo}</Link></h3>
        </div>
        {c.acoes.length > 0 && <div className="relative z-1 -mt-2 -mr-2"><Acoes nome={`${c.titulo}, ${c.numero}`} ocupado={ocupado} acoes={c.acoes.map((a) => ({ nome: a.nome, icone: ICONES_ACAO[a.acao], fazer: () => agir(a), perigo: PERIGO.includes(a.acao) }))} /></div>}
      </div>
      <p className="mt-3"><span className="block text-sm text-muted-foreground">{c.rotulo}</span><strong className={`font-heading font-bold tracking-tight tabular-nums ${/\d/.test(c.valor) ? "text-xl" : ""}`}>{c.valor}</strong></p>
      {sinal && <div className="mt-2 text-sm"><Veredicto {...sinal} compacto /></div>}
      {c.notas.length > 0 && <ul className="mt-3 flex flex-wrap gap-1.5">{c.notas.map((n) => <li key={n.texto} className={`rounded-md px-2 py-0.5 text-sm font-medium ${n.tom === "atencao" ? "bg-atencao/20" : "bg-muted text-muted-foreground"}`}>{n.texto}</li>)}</ul>}
      <p className="mt-3 flex justify-between gap-3 border-t pt-2.5 text-sm text-muted-foreground"><span className="min-w-0 truncate">{comAutor ? c.autor : "Nesta coluna"}</span><span className="shrink-0">{c.quando}</span></p>
    </li>
  );
}
