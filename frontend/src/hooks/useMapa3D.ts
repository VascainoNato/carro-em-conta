"use client";

import type { FeatureCollection } from "geojson";
import { Map as Mapa, setWorkerUrl, type ExpressionSpecification, type MapGeoJSONFeature, type StyleSpecification } from "maplibre-gl";
import { useEffect, useEffectEvent, useRef, useState, type RefObject } from "react";
import { CORES_MAPA } from "@/lib/cores";
import { CONCELHOS } from "@/lib/mapa";
import { INCLINACAO, LIMITES, RUMO, ZOOM_CONCELHOS, ZOOM_MAXIMO, caixaDoLugar, caixaInclinada, type Caixa, type EstadoForma, type formasDoMapa } from "@/lib/mapa3d";
import type { LugarMapa } from "@/types/pedido.types";

// O worker vem do nosso endereço, como o resto do site: é o que a política de segurança deixa.
setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href);

const estado = (nome: string, falta: string | number | boolean): ExpressionSpecification => ["coalesce", ["feature-state", nome], falta];
/** A altura encolhe ao aproximar: de longe nota-se o relevo, de perto não tapa os vizinhos. */
const ALTURA: ExpressionSpecification = ["interpolate", ["exponential", 0.5], ["zoom"], 5, ["*", estado("nivel", 0.2), 80000], 8, ["*", estado("nivel", 0.2), 10500], 11, ["*", estado("nivel", 0.2), 1500], 13, ["*", estado("nivel", 0.2), 250], 15, ["*", estado("nivel", 0.2), 40]];
const COR: ExpressionSpecification = ["case", estado("sobre", false), CORES_MAPA.sobre, estado("cor", CORES_MAPA.fora)] as ExpressionSpecification;
const NOME = { "text-font": ["Segoe UI", "Helvetica Neue", "Arial", "sans-serif"], "text-padding": 6 };
const TINTA = { "text-color": "#0f2747", "text-halo-color": "#ffffff", "text-halo-width": 1.6 };

/** Só os nossos limites: sem mapas de fora, nem letras de fora. */
const estilo = (origem: string): StyleSpecification => ({
  version: 8,
  light: { anchor: "viewport", color: "#ffffff", intensity: 0.4, position: [1.3, 200, 35] },
  sources: {
    concelhos: { type: "geojson", data: `${origem}/mapa/concelhos.json`, promoteId: "codigo", tolerance: 0.2 },
    distritos: { type: "geojson", data: `${origem}/mapa/distritos.json`, promoteId: "zona", tolerance: 0.2 },
    nomes: { type: "geojson", data: { type: "FeatureCollection", features: [] } },
  },
  layers: [
    { id: "mar", type: "background", paint: { "background-color": CORES_MAPA.mar } },
    { id: "distritos", type: "fill-extrusion", source: "distritos", maxzoom: ZOOM_CONCELHOS, paint: { "fill-extrusion-color": COR, "fill-extrusion-height": ALTURA } },
    { id: "concelhos", type: "fill-extrusion", source: "concelhos", minzoom: ZOOM_CONCELHOS, paint: { "fill-extrusion-color": COR, "fill-extrusion-height": ALTURA } },
    { id: "linhas-concelhos", type: "line", source: "concelhos", minzoom: ZOOM_CONCELHOS, paint: { "line-color": ["case", estado("escolhida", false), CORES_MAPA.escolhida, CORES_MAPA.linha] as ExpressionSpecification, "line-width": ["case", estado("escolhida", false), 3, 0.8] as ExpressionSpecification } },
    { id: "linhas", type: "line", source: "distritos", layout: { "line-join": "round" }, paint: { "line-color": ["case", estado("escolhida", false), CORES_MAPA.escolhida, estado("atende", false), CORES_MAPA.limite, CORES_MAPA.linha] as ExpressionSpecification, "line-width": ["case", estado("escolhida", false), 3.2, estado("atende", false), 2.2, 1.2] as ExpressionSpecification } },
    { id: "nomes-distritos", type: "symbol", source: "nomes", filter: ["==", ["get", "tipo"], "zona"], maxzoom: ZOOM_CONCELHOS, layout: { ...NOME, "text-field": ["get", "nome"], "text-size": 13 }, paint: TINTA },
    { id: "nomes-concelhos", type: "symbol", source: "nomes", filter: ["==", ["get", "tipo"], "concelho"], minzoom: ZOOM_CONCELHOS, layout: { ...NOME, "text-field": ["get", "nome"], "text-size": 12.5 }, paint: TINTA },
  ],
});
/** O Mac usa ⌘, e o Safari trata o gesto de dois dedos como Ctrl + scroll. */
const TEXTOS = { "CooperativeGesturesHandler.WindowsHelpText": "Use Ctrl + scroll para aproximar o mapa", "CooperativeGesturesHandler.MacHelpText": "Use ⌘ + scroll para aproximar o mapa", "CooperativeGesturesHandler.MobileHelpText": "Use dois dedos para mover o mapa", "Map.Title": "Mapa de Portugal" };
const CAMADAS = ["distritos", "concelhos"] as const, MARGEM = { top: 76, bottom: 96, left: 40, right: 40 };
type Camada = (typeof CAMADAS)[number];

interface Pedido {
  /** Onde se desenha. */ caixa: RefObject<HTMLDivElement | null>;
  lugar: LugarMapa; /** Sobe de cada vez que se pede para ir a um lugar. Arrastar o mapa não o muda. */ voo: number;
  formas: ReturnType<typeof formasDoMapa>; nomes: FeatureCollection; escolher: (l: LugarMapa) => void; aoFalhar: () => void;
}

/** O mapa: cria-o, pinta-o e leva a câmara aos lugares. O que se vê em cima dele (pins e botões) é React. */
export function useMapa3D({ caixa, lugar, voo, formas, nomes, escolher, aoFalhar }: Pedido) {
  const [mapa, setMapa] = useState<Mapa | null>(null), [zoom, setZoom] = useState(6), [plano, setPlano] = useState(false), [sobre, setSobre] = useState<{ camada: Camada; id: string } | null>(null);
  const carregar = useEffectEvent((camada: Camada, id: string) => escolher(camada === "distritos" ? { zona: id, concelho: null, perto: null } : { zona: CONCELHOS[id].zona, concelho: id, perto: null }));
  const falhar = useEffectEvent(() => aoFalhar()), inicio = useEffectEvent(() => caixaDoLugar(lugar));

  useEffect(() => {
    let m: Mapa, fechado = false;
    try {
      m = new Mapa({
        container: caixa.current!, style: estilo(window.location.origin), attributionControl: false, renderWorldCopies: false, fadeDuration: 150, locale: TEXTOS, maxBounds: LIMITES, minZoom: 4.2, maxZoom: ZOOM_MAXIMO, maxPitch: 65,
        // Com o rato, o scroll sozinho desliza a página. No telemóvel, um dedo arrasta o mapa.
        cooperativeGestures: window.matchMedia("(pointer: fine)").matches, bounds: caixaInclinada(inicio(), INCLINACAO), fitBoundsOptions: { padding: MARGEM, pitch: INCLINACAO, bearing: RUMO, maxZoom: 9.5 },
      });
    } catch { falhar(); return; }
    const alvo = (e: { originalEvent: Event; features?: MapGeoJSONFeature[] }) => (e.originalEvent.target === m.getCanvas() ? e.features?.[0]?.id as string | undefined : undefined);
    for (const camada of CAMADAS) {
      m.on("click", camada, (e) => { const id = alvo(e); if (id) carregar(camada, id); });
      m.on("mousemove", camada, (e) => { const id = alvo(e); setSobre((s) => (id ? s?.id === id && s.camada === camada ? s : { camada, id } : null)); });
      m.on("mouseleave", camada, () => setSobre(null));
    }
    // De meio em meio nível: os pins só se voltam a juntar quando faz diferença.
    const medir = () => setZoom(Math.round(m.getZoom() * 2) / 2);
    m.on("zoom", medir); m.on("pitchend", () => setPlano(m.getPitch() < 5));
    m.on("load", () => { medir(); setMapa(m); });
    // Ao fechar, a biblioteca também liberta o contexto: isso não é uma falha.
    m.getCanvas().addEventListener("webglcontextlost", () => { if (!fechado) falhar(); });
    return () => { fechado = true; setMapa(null); setSobre(null); m.remove(); };
  }, [caixa]);

  useEffect(() => {
    if (!mapa) return;
    for (const camada of CAMADAS) for (const { id, ...f } of formas[camada] as (EstadoForma & { id: string })[]) mapa.setFeatureState({ source: camada, id }, f);
  }, [mapa, formas]);
  useEffect(() => { (mapa?.getSource("nomes") as { setData: (d: FeatureCollection) => void } | undefined)?.setData(nomes); }, [mapa, nomes]);
  const escolhida = lugar.concelho ?? lugar.zona, camadaEscolhida: Camada = lugar.concelho ? "concelhos" : "distritos";
  useEffect(() => {
    if (!mapa || !escolhida) return;
    const onde = { source: camadaEscolhida, id: escolhida };
    mapa.setFeatureState(onde, { escolhida: true });
    return () => { if (mapa.style) mapa.setFeatureState(onde, { escolhida: false }); };
  }, [mapa, escolhida, camadaEscolhida]);
  useEffect(() => {
    if (!mapa || !sobre) return;
    const onde = { source: sobre.camada, id: sobre.id };
    mapa.setFeatureState(onde, { sobre: true }); mapa.getCanvas().style.cursor = "pointer";
    return () => { if (mapa.style) { mapa.setFeatureState(onde, { sobre: false }); mapa.getCanvas().style.cursor = ""; } };
  }, [mapa, sobre]);

  const irA = (c: Caixa, perto = 9.5) => mapa?.fitBounds(caixaInclinada(c, mapa.getPitch()), { padding: MARGEM, pitch: mapa.getPitch(), bearing: mapa.getBearing(), maxZoom: perto, duration: 900 });
  const voar = useEffectEvent(() => irA(caixaDoLugar(lugar))), feito = useRef(voo);
  // Quem escolhe um lugar com o mapa ainda a carregar vai para lá assim que ele abre.
  useEffect(() => { if (mapa && voo !== feito.current) { feito.current = voo; voar(); } }, [mapa, voo]);
  return {
    mapa, zoom, plano, sobre: sobre?.id ?? null, irA,
    aproximar: () => mapa?.zoomIn(), afastar: () => mapa?.zoomOut(),
    inclinar: () => mapa?.easeTo(plano ? { pitch: INCLINACAO, bearing: RUMO, duration: 500 } : { pitch: 0, bearing: 0, duration: 500 }),
  };
}
