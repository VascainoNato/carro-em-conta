import { X } from "lucide-react";
import { useEffect, useState, type ComponentType } from "react";
import type { PropsMapa } from "@/components/mapa/Mapa3D";
import { LegendaMapa } from "@/components/mapa/LegendaMapa";
import { MapaPortugal } from "@/components/mapa/MapaPortugal";
import { CartaoMapa } from "@/components/solicitacoes/CartaoMapa";
import { EtiquetaZona } from "@/components/solicitacoes/EtiquetaZona";
import { useVistaMapa, type useMapaPedidos } from "@/hooks/usePedidos";
import { CORES_MAPA } from "@/lib/cores";
import { nomeModelo, plural } from "@/lib/formatar";
import { temWebGL } from "@/lib/mapa3d";
import type { MapaPedidos as Dados } from "@/types/pedido.types";

/** O mapa em 3D ou, num aparelho que não o consiga mostrar, o desenho plano. */
export function MapaPedidos({ m, dados }: { m: ReturnType<typeof useMapaPedidos>; dados: Dados }) {
  const v = useVistaMapa(dados.pontos), [em3D, setEm3D] = useState(temWebGL), [Mapa, setMapa] = useState<ComponentType<PropsMapa> | null>(null), novo = v.novos[0];
  // A biblioteca só se carrega aqui: as outras páginas não pagam o peso dela.
  useEffect(() => { let aqui = true; if (em3D) import("@/components/mapa/Mapa3D").then((x) => { if (aqui) setMapa(() => x.default); }, () => { if (aqui) setEm3D(false); }); return () => { aqui = false; }; }, [em3D]);
  const aviso = (
    <div role="status" className={novo ? "absolute top-17 left-3 z-20 flex max-w-[calc(100%-5rem)] items-center gap-3 rounded-xl border-2 border-marinho bg-sol py-2 pr-1 pl-4 text-marinho shadow-lg motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-4" : "sr-only"}>
      {novo && <>
        <p className="min-w-0"><strong className="block font-heading font-bold">{v.novos.length > 1 ? plural(v.novos.length, "pedido novo", "pedidos novos") : `Novo pedido em ${novo.concelho.nome}`}</strong><span className="block text-sm">{v.novos.length > 1 ? `O mais recente: ${nomeModelo(novo.carro)}, em ${novo.concelho.nome}` : nomeModelo(novo.carro)}</span></p>
        <button type="button" onClick={v.abrirNovo} className="foco min-h-11 shrink-0 cursor-pointer rounded-lg bg-marinho px-4 font-semibold text-white">Ver</button>
        <button type="button" onClick={v.fecharNovos} aria-label="Fechar o aviso" className="foco flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg"><X aria-hidden className="size-5" /></button>
      </>}
    </div>
  );
  const cartao = <CartaoMapa pedidos={v.noCartao} abrir={m.abrir} fechar={v.fecharCartao} />;
  if (!em3D) return <div className="relative rounded-xl border bg-card p-4 md:p-5"><MapaPortugal lugar={m.lugar} irPara={m.irPara} dados={dados} verPedidos={v.verNoCartao}>{cartao}</MapaPortugal>{aviso}</div>;
  return (
    <div className="flex min-w-0 flex-col gap-3">
      {Mapa ? (
        <Mapa dados={dados} lugar={m.lugar} voo={v.voo} escolher={v.escolher} irPara={m.irPara} verPedidos={v.verNoCartao} abertos={v.noCartao.map((p) => p.id)} novos={v.novos.map((p) => p.id)} aoFalhar={() => setEm3D(false)}>
          <EtiquetaZona dados={dados} lugar={m.lugar} aberta={m.escolheu && !v.noCartao.length} fechar={m.verTudo} />
          {cartao}
          {aviso}
        </Mapa>
      ) : <div role="status" className="flex h-[60svh] min-h-96 items-center justify-center rounded-xl border font-medium text-marinho xl:h-[calc(100dvh-9rem)] xl:max-h-[56rem]" style={{ background: CORES_MAPA.mar }}>A carregar o mapa…</div>}
      <LegendaMapa dados={dados} />
      <p className="text-sm text-muted-foreground">Quanto mais alta a zona, mais pedidos. Cada pin está no local da morada ou, quando não se sabe, num ponto aproximado: o cartão diz qual. Limites: Direção-Geral do Território (DGT), CAOP, CC BY 4.0, com contornos simplificados.</p>
    </div>
  );
}
