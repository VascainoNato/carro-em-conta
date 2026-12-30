"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { Box, LocateFixed, Minus, Plus, Square } from "lucide-react";
import type { FeatureCollection } from "geojson";
import { useMemo, useRef, type ReactNode } from "react";
import { PinPedido } from "@/components/mapa/PinPedido";
import { useMapa3D } from "@/hooks/useMapa3D";
import { plural } from "@/lib/formatar";
import { CONCELHOS } from "@/lib/mapa";
import { CORES_MAPA } from "@/lib/cores";
import { caixaDoLugar, formasDoMapa, maisUrgentes, pinsDoMapa, REGIOES, ZOOM_MAXIMO } from "@/lib/mapa3d";
import lugares from "@/lib/mapa.lugares.json";
import type { LugarMapa, MapaPedidos } from "@/types/pedido.types";

export interface PropsMapa {
  dados: MapaPedidos; lugar: LugarMapa; voo: number; /** Escolher uma zona no mapa. Nunca muda os distritos que a loja atende. */ escolher: (l: LugarMapa) => void; irPara: (l: LugarMapa) => void; /** Mostrar os pedidos de um pin. */ verPedidos: (ids: string[]) => void;
  /** Os do cartão que está aberto. */ abertos: string[]; /** Os que acabaram de chegar. */ novos: string[]; aoFalhar: () => void; children?: ReactNode;
}
/** Quantos se mexem, no máximo. */
const A_MEXER = 3;
const NOMES: FeatureCollection = { type: "FeatureCollection", features: [
  ...Object.entries(lugares.zonas).map(([nome, [x, y]]) => ({ type: "Feature" as const, properties: { nome, tipo: "zona" }, geometry: { type: "Point" as const, coordinates: [x, y] } })),
  ...Object.entries(lugares.concelhos).map(([codigo, [x, y]]) => ({ type: "Feature" as const, properties: { nome: CONCELHOS[codigo].nome, tipo: "concelho" }, geometry: { type: "Point" as const, coordinates: [x, y] } })),
] };
const BOTAO = "foco flex size-11 cursor-pointer items-center justify-center bg-card font-heading font-bold transition-colors hover:bg-secondary hover:text-primary [&_svg]:size-5", GRUPO = "overflow-hidden rounded-lg border bg-card shadow-md";

/** Portugal em relevo: arrasta-se, aproxima-se e inclina-se. Quanto mais alta a zona, mais pedidos; a cor de cada pin diz há quanto tempo se espera. */
export default function Mapa3D({ dados, lugar, voo, escolher, irPara, verPedidos, abertos, novos, aoFalhar, children }: PropsMapa) {
  const formas = useMemo(() => formasDoMapa(dados), [dados]);
  const caixa = useRef<HTMLDivElement>(null), m = useMapa3D({ caixa, lugar, voo, formas, nomes: NOMES, escolher: (l) => (l.concelho ? escolher : irPara)(l), aoFalhar });
  const pins = useMemo(() => pinsDoMapa(dados, m.zoom), [dados, m.zoom]), urgentes = maisUrgentes(dados.pontos, A_MEXER), loja = dados.loja;
  const nome = m.sobre && (CONCELHOS[m.sobre]?.nome ?? m.sobre), quantos = m.sobre ? formas.porConcelho.get(m.sobre) ?? formas.porZona.get(m.sobre) ?? 0 : 0;
  return (
    <div role="group" aria-label="Mapa dos pedidos" aria-busy={!m.mapa} className="mapa3d relative h-[60svh] min-h-96 w-full overflow-hidden rounded-xl border xl:h-[calc(100dvh-9rem)] xl:max-h-[56rem]" style={{ background: CORES_MAPA.mar }}>
      <div ref={caixa} className="absolute! inset-0" />
      {!m.mapa && <p role="status" className="absolute inset-0 flex items-center justify-center font-medium text-marinho">A carregar o mapa…</p>}
      {m.mapa && pins.map((p) => (
        <PinPedido key={p.chave} mapa={m.mapa!} pin={p} aMexer={p.ids.some((id) => urgentes.includes(id))} novo={p.ids.some((id) => novos.includes(id))} aberto={p.ids.some((id) => abertos.includes(id))}
          abrir={() => { if (p.pedido || p.juntos) verPedidos(p.ids); else if (p.pedidos > p.ids.length && p.concelho) irPara({ zona: CONCELHOS[p.concelho].zona, concelho: p.concelho, perto: null }); else m.irA(p.caixa, ZOOM_MAXIMO); }} />
      ))}
      <div className="absolute top-3 right-3 z-10 flex flex-col gap-3">
        <div className={`${GRUPO} divide-y`}>
          <button type="button" className={BOTAO} aria-label="Aproximar" title="Aproximar" onClick={m.aproximar}><Plus aria-hidden /></button>
          <button type="button" className={BOTAO} aria-label="Afastar" title="Afastar" onClick={m.afastar}><Minus aria-hidden /></button>
        </div>
        <div className={`${GRUPO} divide-y`}>
          <button type="button" className={BOTAO} aria-label={m.plano ? "Ver em 3D" : "Ver em 2D"} title={m.plano ? "Ver em 3D" : "Ver em 2D"} onClick={m.inclinar}>{m.plano ? <Box aria-hidden /> : <Square aria-hidden />}</button>
          <button type="button" className={BOTAO} aria-label="Ir para a loja" title="Ir para a loja" onClick={() => m.irA(caixaDoLugar({ zona: loja.zona, concelho: null, perto: loja.concelho }))}><LocateFixed aria-hidden /></button>
        </div>
      </div>
      <div role="group" aria-label="Ver uma região" className={`absolute top-3 left-3 z-10 flex divide-x ${GRUPO}`}>{REGIOES.map((r) => <button key={r.nome} type="button" onClick={() => m.irA(r.caixa)} className="foco min-h-11 cursor-pointer px-2 font-medium max-[23.5rem]:text-sm sm:px-3 transition-colors hover:bg-secondary hover:text-primary">{r.nome}</button>)}</div>
      {nome && <p aria-hidden className="pointer-events-none absolute right-3 bottom-3 z-10 rounded-md bg-marinho px-2.5 py-1 text-sm font-medium text-white max-sm:hidden">{nome}: {plural(quantos, "pedido", "pedidos")}</p>}
      {children}
    </div>
  );
}
