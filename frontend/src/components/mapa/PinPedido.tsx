import { Marker, type Map as Mapa } from "maplibre-gl";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Carro } from "@/components/cenas/Carro";
import { nomeModelo, plural } from "@/lib/formatar";
import { textoDoPin, type Pin } from "@/lib/mapa3d";
import { textoEspera } from "@/lib/pedidos";

interface Props { mapa: Mapa; pin: Pin; /** Dos que esperam há mais tempo: dá um pequeno salto. */ aMexer: boolean; /** Acabou de chegar. */ novo: boolean; /** Está no cartão aberto. */ aberto: boolean; abrir: () => void }

/** O carro amarelo no sítio de quem pediu. A cor à volta diz há quanto tempo espera, e o texto diz o mesmo. Vários no mesmo sítio ficam num só pin, com o número. */
export function PinPedido({ mapa, pin, aMexer, novo, aberto, abrir }: Props) {
  const [caixa] = useState(() => document.createElement("div")), [lon, lat] = pin.ponto;
  useEffect(() => {
    const m = new Marker({ element: caixa, anchor: "bottom" }).setLngLat([lon, lat]).addTo(mapa);
    // Fora da vista não recebe o foco do teclado: o navegador empurrava o mapa para o mostrar.
    const ver = () => { const { x, y } = mapa.project([lon, lat]), { clientWidth: l, clientHeight: a } = mapa.getContainer(); m.getElement().style.visibility = x < 0 || y < 0 || x > l || y > a + 40 ? "hidden" : ""; };
    ver(); mapa.on("move", ver); mapa.on("resize", ver);
    return () => { mapa.off("move", ver); mapa.off("resize", ver); m.remove(); };
  }, [mapa, caixa, lon, lat]);
  const estado = pin.dias === null ? textoDoPin(pin.tom, null).toLowerCase() : textoEspera(pin.dias).toLowerCase();
  const nome = pin.pedido ? `Pedido: ${nomeModelo(pin.pedido.carro)}, ${estado}` : `${plural(pin.pedidos, "pedido", "pedidos")}${pin.juntos ? " no mesmo sítio" : ", ver mais de perto"}. ${pin.dias === null ? "" : "O mais antigo: "}${estado}`;
  return createPortal(
    <button type="button" onClick={abrir} aria-label={nome} data-tom={pin.tom} data-novo={novo || undefined} data-mexe={aMexer || undefined} data-aberto={aberto || undefined} className="pin-pedido foco">
      {(aMexer || novo) && <span aria-hidden className="pin-onda" />}
      <span className="pin-placa">
        <span className="block w-10"><Carro rodas={novo ? "pin-roda" : undefined} /></span>
        <span aria-hidden className="pin-dias">{textoDoPin(pin.tom, pin.dias)}</span>
        {pin.tom === "urgente" && <span aria-hidden className="pin-alerta">!</span>}
        {pin.pedidos > 1 && <span aria-hidden className="pin-numero">{pin.pedidos}</span>}
      </span>
      <span aria-hidden className="pin-bico" />
    </button>, caixa);
}
