import { Mail } from "lucide-react";
import { BaseCartao } from "@/components/quadro/BaseCartao";
import { ICONES_ACAO, PERIGO } from "@/components/quadro/icones";
import { Veredicto } from "@/components/resultado/Veredicto";
import type { AcaoVista, VistaCartao } from "@/types/processo.types";

interface Props { cartao: VistaCartao; /** De quem é: só para quem vê as de toda a loja. */ comAutor: boolean; ocupado: boolean; agir: (acao: AcaoVista) => void; pegar: () => void; largar: () => void }

/** Uma consulta no quadro. Arrasta-se com o rato; ao toque e com o teclado, muda-se no menu. */
export function CartaoProcesso({ cartao: c, comAutor, ocupado, agir, pegar, largar }: Props) {
  // Ao terminar, o semáforo passa a dizer como acabou.
  const sinal = c.desfecho ?? c.veredicto, move = c.acoes.length > 0 && !ocupado;
  return (
    <BaseCartao tipo={c.tipo} numero={c.numero} titulo={c.titulo} href={c.href} ocupado={ocupado} nomeAcoes={`${c.titulo}, ${c.numero}`} acoes={c.acoes.map((a) => ({ nome: a.nome, icone: ICONES_ACAO[a.acao], fazer: () => agir(a), perigo: PERIGO.includes(a.acao) }))} rodape={[comAutor ? c.autor : "Nesta coluna", c.quando]}
      draggable={move} onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", c.numero); pegar(); }} onDragEnd={largar} className={move ? "lg:cursor-grab lg:active:cursor-grabbing" : ""}>
      <p className="mt-3"><span className="block text-sm text-muted-foreground">{c.rotulo}</span><strong className={`font-heading font-bold tracking-tight tabular-nums ${/\d/.test(c.valor) ? "text-xl" : ""}`}>{c.valor}</strong></p>
      {sinal && <div className="mt-2 text-sm"><Veredicto {...sinal} compacto /></div>}
      {c.deCliente && <p className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-primary"><Mail aria-hidden className="size-4 shrink-0" />Pedido de cliente</p>}
      {c.notas.length > 0 && <ul className="mt-3 flex flex-wrap gap-1.5">{c.notas.map((n) => <li key={n.texto} className={`rounded-md px-2 py-0.5 text-sm font-medium ${n.tom === "atencao" ? "bg-atencao/20" : "bg-muted text-muted-foreground"}`}>{n.texto}</li>)}</ul>}
    </BaseCartao>
  );
}
