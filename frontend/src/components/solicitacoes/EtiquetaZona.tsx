import { X } from "lucide-react";
import { BotoesJanela } from "@/components/base/BotoesJanela";
import { Janela } from "@/components/base/Janela";
import { Button } from "@/components/ui/button";
import { useMudarDistrito } from "@/hooks/usePedidos";
import { plural } from "@/lib/formatar";
import { CONCELHOS } from "@/lib/mapa";
import type { LugarMapa, MapaPedidos } from "@/types/pedido.types";

const ILHAS = ["Madeira", "Açores"];

/** A zona escolhida no mapa: quantos pedidos tem, e se a loja atende o distrito. É o único sítio do mapa que muda o que a loja atende. */
export function EtiquetaZona({ dados, lugar, aberta, fechar }: { dados: MapaPedidos; lugar: LugarMapa; aberta: boolean; fechar: () => void }) {
  const d = useMudarDistrito(dados.distritos), { zona, concelho } = lugar;
  const atende = !!zona && dados.distritos.includes(zona), unico = atende && dados.distritos.length === 1, area = zona && ILHAS.includes(zona) ? "esta região" : "este distrito";
  const pedidos = dados.concelhos.filter((c) => (concelho ? c.codigo === concelho : CONCELHOS[c.codigo]?.zona === zona)).reduce((s, c) => s + c.pedidos, 0);
  return (
    <>
      {aberta && zona && (
        <section aria-label="Zona escolhida" className="absolute bottom-3 left-3 z-10 w-72 max-w-[calc(100%-1.5rem)] rounded-xl border bg-card p-4 shadow-lg motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2">
          <button type="button" aria-label="Fechar" onClick={fechar} className="foco absolute top-1 right-1 flex size-11 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:text-foreground"><X aria-hidden className="size-5" /></button>
          <h3 className="pr-9 font-heading text-lg leading-snug font-bold tracking-tight">{concelho ? CONCELHOS[concelho].nome : zona}</h3>
          <p className="text-sm text-muted-foreground">{concelho && CONCELHOS[concelho].nome !== zona ? `${zona} · ` : ""}{plural(pedidos, "pedido", "pedidos")}{atende ? " · A loja atende" : " · A loja não atende"}</p>
          {unico ? <p className="mt-3 text-sm">É o único distrito que a loja atende. Para deixar de o atender, escolha outro primeiro.</p>
            : <Button variant={atende ? "outline" : "default"} className="mt-3 h-11 w-full px-4 text-base" onClick={() => d.pedir(zona)}>{atende ? "Deixar de atender" : `Atender ${area}`}</Button>}
        </section>
      )}
      <Janela aberta={!!d.alvo} fechar={d.fechar} titulo={d.alvo?.atender ? `Atender ${d.alvo.zona}?` : `Deixar de atender ${d.alvo?.zona ?? ""}?`}
        texto={d.alvo?.atender ? "A loja passa a receber os pedidos e os avisos de quem procura stands aqui." : "A loja deixa de receber pedidos novos e avisos daqui. Os que já está a tratar continuam no quadro."}>
        {d.erro && <p role="alert" className="mb-4 text-destructive">{d.erro}</p>}
        <BotoesJanela>
          <Button type="button" variant="discreto" className="h-11 px-5 text-base" onClick={d.fechar} disabled={d.aGuardar}>Cancelar</Button>
          <Button type="button" className="h-11 px-5 text-base" onClick={d.guardar} disabled={d.aGuardar}>{d.aGuardar ? "A guardar…" : d.alvo?.atender ? "Atender" : "Deixar de atender"}</Button>
        </BotoesJanela>
      </Janela>
    </>
  );
}
