import { LocateFixed, ZoomOut } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { LegendaMapa } from "@/components/mapa/LegendaMapa";
import { Placa } from "@/components/base/Placa";
import { Button } from "@/components/ui/button";
import { useLargura } from "@/hooks/useLargura";
import { CORES_MAPA } from "@/lib/cores";
import { plural } from "@/lib/formatar";
import { CONCELHOS, concelhosDe, FONTE_MAPA, marcadores, noQuadro, QUADRO, vistaDe, ZONAS } from "@/lib/mapa";
import { textoDoPin, tomDosPedidos } from "@/lib/mapa3d";
import type { LugarMapa, MapaPedidos, PedidoCliente } from "@/types/pedido.types";

interface Props {
  lugar: LugarMapa; irPara: (l: LugarMapa) => void; dados: MapaPedidos; /** Mostrar os pedidos em que se carregou. */ verPedidos: (ids: string[]) => void; /** O que fica por cima do mapa. */ children?: ReactNode;
}
const contar = (n: number) => plural(n, "pedido", "pedidos");
const MARCADOR = "foco absolute z-10 -translate-1/2 cursor-pointer motion-safe:animate-in motion-safe:fade-in";

/** Um pedido, com a marca na placa e a cor de há quanto tempo espera. */
function PlacaPedido({ pedido, x, y, abrir }: { pedido: PedidoCliente; x: number; y: number; abrir: () => void }) {
  const { tom, dias } = tomDosPedidos([pedido]);
  return <button type="button" onClick={abrir} aria-label={`Pedido: ${pedido.carro.marca}, ${textoDoPin(tom, dias).toLowerCase()}`} data-tom={tom} style={{ left: `${x}%`, top: `${y}%` }} className={`${MARCADOR} rounded-md shadow-md ring-3 ring-(--pin) transition-transform hover:z-20 hover:scale-110 motion-reduce:transform-none`}><span className="block text-[0.7rem]"><Placa texto={pedido.carro.marca} /></span></button>;
}

/** Portugal por distritos e, dentro de um, por concelhos. A cor de cada pedido diz há quanto tempo espera. Tudo o que aqui se faz também se faz nos botões, na pesquisa e na lista. */
export function MapaPortugal({ lugar, irPara, dados, verPedidos, children }: Props) {
  const { concelhos, pontos, distritos, loja: { concelho: loja } } = dados;
  const quadro = useRef<HTMLDivElement>(null), largura = useLargura(quadro, 328), [sobre, setSobre] = useState<string | null>(null), { zona, concelho } = lugar, daLoja = CONCELHOS[loja];
  const v = useMemo(() => vistaDe(lugar), [lugar]);
  const { porConcelho, porZona } = useMemo(() => {
    const porConcelho = new Map(concelhos.map((c) => [c.codigo, c.pedidos])), porZona = new Map<string, number>();
    for (const c of concelhos) { const z = CONCELHOS[c.codigo]?.zona; if (z) porZona.set(z, (porZona.get(z) ?? 0) + c.pedidos); }
    return { porConcelho, porZona };
  }, [concelhos]);
  const marcas = useMemo(() => (zona ? marcadores(concelhos.filter((c) => CONCELHOS[c.codigo]?.zona === zona).map((c) => ({ ...c, pontos: pontos.filter((p) => p.concelho.codigo === c.codigo).map((p) => ({ id: p.id, marca: p.carro.marca })) })), v, largura) : []), [zona, concelhos, pontos, v, largura]);
  // A forma em que se carregou desaparece ao mudar de nível: sem isto, quem usa o teclado voltava ao princípio da página.
  const nivel = `${zona}-${concelho}`, anterior = useRef(nivel);
  useEffect(() => { if (anterior.current === nivel) return; anterior.current = nivel; if (document.activeElement === document.body) quadro.current?.focus({ preventScroll: true }); }, [nivel]);

  const irZona = (z: string) => irPara({ zona: z, concelho: null, perto: null }), irConcelho = (codigo: string) => irPara({ zona: CONCELHOS[codigo].zona, concelho: codigo, perto: null });
  const forma = (chave: string, d: string, nome: string, n: number, atende: boolean, fazer: () => void, extra: { apagada?: boolean; escolhida?: boolean } = {}) => (
    <path key={chave} d={d} role="button" tabIndex={0} aria-label={`${nome}: ${contar(n)}`} aria-pressed={extra.escolhida} vectorEffect="non-scaling-stroke"
      onClick={fazer} onKeyDown={(e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fazer(); } }}
      onPointerEnter={() => setSobre(`${nome}: ${contar(n)}`)} onPointerLeave={() => setSobre(null)} onFocus={() => setSobre(`${nome}: ${contar(n)}`)} onBlur={() => setSobre(null)}
      style={{ fill: atende ? CORES_MAPA.atende : CORES_MAPA.fora }} className={`cursor-pointer stroke-[#5f8f63] outline-none transition-[fill,opacity] hover:brightness-95 focus-visible:stroke-primary focus-visible:stroke-3 ${extra.apagada ? "opacity-45" : ""} ${extra.escolhida ? "stroke-primary stroke-2" : "stroke-1"}`} />
  );
  const caminho = [{ nome: "Portugal", n: [...porZona.values()].reduce((s, n) => s + n, 0), ir: () => irPara({ zona: null, concelho: null, perto: null }) }, ...(zona ? [{ nome: zona, n: porZona.get(zona) ?? 0, ir: () => irZona(zona) }] : []), ...(concelho ? [{ nome: CONCELHOS[concelho].nome, n: porConcelho.get(concelho) ?? 0, ir: () => {} }] : [])];
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <nav aria-label="O que o mapa mostra"><ol className="flex flex-wrap items-center gap-x-1">{caminho.map((c, i) => {
        const aqui = i === caminho.length - 1, texto = <>{c.nome} <span className="font-normal tabular-nums">({c.n})</span></>;
        return <li key={i} className="flex items-center gap-1">{i > 0 && <span aria-hidden className="text-muted-foreground">›</span>}{aqui ? <span aria-current="location" className="flex min-h-11 items-center gap-1 px-2 font-semibold">{texto}</span> : <button type="button" onClick={c.ir} className="foco flex min-h-11 cursor-pointer items-center gap-1 rounded-md px-2 font-medium text-primary hover:underline">{texto}</button>}</li>;
      })}</ol></nav>
      <div ref={quadro} tabIndex={-1} role="group" aria-label="Mapa dos pedidos" className="relative aspect-4/5 w-full overflow-hidden rounded-xl border outline-none" style={{ background: CORES_MAPA.mar }}>
        <svg viewBox={`0 0 ${QUADRO.largura} ${QUADRO.altura}`} className="absolute inset-0 size-full">
          <g style={{ transform: `translate(${v.x}px, ${v.y}px) scale(${v.k})` }} className="transition-transform duration-500 ease-out motion-reduce:transition-none">
            {Object.entries(ZONAS).filter(([z]) => z !== zona).map(([z, f]) => forma(z, f.d, z, porZona.get(z) ?? 0, distritos.includes(z), () => irZona(z), { apagada: !!zona }))}
            {zona && concelhosDe(zona).map((c) => forma(c.codigo, c.d, c.nome, porConcelho.get(c.codigo) ?? 0, distritos.includes(zona), () => irConcelho(c.codigo), { escolhida: c.codigo === concelho }))}
            {daLoja && <path d={daLoja.d} vectorEffect="non-scaling-stroke" className="pointer-events-none fill-none stroke-primary stroke-3" />}
          </g>
        </svg>
        {/* Ao mudar de vista, os marcadores aparecem já no sítio certo. */}
        <div key={`${nivel}-${lugar.perto}`}>
          {!zona && [...porZona].map(([z, n]) => { const { x, y } = noQuadro(v, ZONAS[z].centro[0], ZONAS[z].centro[1]); return <span key={z} aria-hidden style={{ left: `${x}%`, top: `${y}%` }} className="pointer-events-none absolute -translate-1/2 rounded-full bg-marinho px-2 py-0.5 text-sm font-bold text-white tabular-nums">{n}</span>; })}
          {marcas.map((m) => m.pedido ? (
            <PlacaPedido key={m.chave} x={m.x} y={m.y} pedido={pontos.find((p) => p.id === m.pedido!.id)!} abrir={() => verPedidos([m.pedido!.id])} />
          ) : (
            <button key={m.chave} type="button" onClick={() => irConcelho(m.grupo!.concelho)} aria-label={`${CONCELHOS[m.grupo!.concelho].nome}: ${contar(m.grupo!.quantos)}`} style={{ left: `${m.x}%`, top: `${m.y}%` }} className={`${MARCADOR} flex h-7.5 min-w-7.5 items-center justify-center rounded-full border-2 border-white bg-marinho px-1.5 text-sm font-bold text-white tabular-nums shadow-md`}>{m.grupo!.quantos}</button>
          ))}
        </div>
        <div className="absolute top-2 left-2 z-20 flex flex-col gap-2">
          <Button variant="outline" className="size-11 bg-card" aria-label="Afastar o mapa" title="Afastar" disabled={!zona} onClick={() => irPara({ zona: concelho || lugar.perto ? zona : null, concelho: null, perto: null })}><ZoomOut aria-hidden /></Button>
          <Button variant="outline" className="size-11 bg-card" aria-label="Ir para a loja" title="Ir para a loja" onClick={() => irPara({ zona: daLoja.zona, concelho: null, perto: loja })}><LocateFixed aria-hidden /></Button>
        </div>
        {sobre && <p aria-hidden className="pointer-events-none absolute bottom-2 left-2 z-20 rounded-md bg-marinho px-2.5 py-1 text-sm font-medium text-white">{sobre}</p>}
        {children}
      </div>
      <LegendaMapa dados={dados} />
      <p className="text-sm text-muted-foreground">Neste desenho, os pedidos ficam agrupados por concelho. {FONTE_MAPA}</p>
    </div>
  );
}
