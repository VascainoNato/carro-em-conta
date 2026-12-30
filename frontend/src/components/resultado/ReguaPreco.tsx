import { Carro } from "@/components/cenas/Carro";
import { Cartao } from "@/components/base/Cartao";
import type { VistaRegua } from "@/types/relatorio.types";

const LUZ = { bom: "bg-bom", atencao: "bg-sol", mau: "bg-mau" };
/** Junto às pontas, o texto encosta ao lado para não sair do cartão. */
const encostar = (x: number) => (x < 25 ? { left: 0 } : x > 75 ? { right: 0 } : { left: `${x}%`, transform: "translateX(-50%)" });
/** O carro e as marcas das pontas não saem da estrada. A margem é metade do desenho, em rem. */
const dentro = (x: number, margem: number) => ({ left: `clamp(${margem}rem, ${x}%, calc(100% - ${margem}rem))` });

/** A estrada vai do carro mais barato ao mais caro, e o carro da pessoa está no sítio do seu preço. Entre duas marcas está um quarto dos carros. */
export function ReguaPreco({ regua: r, titulo = "Posição do preço" }: { regua: VistaRegua | null; titulo?: string }) {
  if (!r) return null;
  return (
    <Cartao titulo={titulo}>
      <div aria-hidden className={`relative ${r.carro ? "h-20" : "mt-3 h-4"}`}>
        {r.carro && <p className="absolute top-0 font-semibold whitespace-nowrap" style={encostar(r.carro.x)}>{r.carro.rotulo}: {r.carro.valor}</p>}
        <div className="absolute inset-x-0 bottom-0 flex h-4 items-center rounded-sm bg-marinho"><span className="quadro-estrada h-0.5 w-full" /></div>
        {r.marcas.map((m) => <span key={m.id} className={`absolute bottom-0.5 size-3 -translate-x-1/2 rounded-full ring-2 ring-white ${m.tom ? LUZ[m.tom] : "bg-marinho-texto"}`} style={dentro(m.x, 0.5)} />)}
        {r.carro && <span className="absolute bottom-1.5 w-20 -translate-x-1/2" style={dentro(r.carro.x, 2.5)}><Carro /></span>}
      </div>
      {/* Num telemóvel só cabem três marcas. As outras duas leem-se em "Preços no mercado". */}
      <dl className="relative mt-2 h-12 text-sm">
        {r.marcas.map((m) => (
          <div key={m.id} className={`absolute flex flex-col-reverse justify-end ${m.x === 0 ? "" : m.x === 100 ? "-translate-x-full text-right" : "-translate-x-1/2 text-center"} ${m.x % 50 ? "max-sm:sr-only" : ""}`} style={{ left: `${m.x}%` }}>
            <dt className="whitespace-nowrap text-muted-foreground">{m.rotulo}</dt>
            <dd className="font-semibold whitespace-nowrap tabular-nums">{m.valor}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-sm text-muted-foreground">{r.carro && <span className="sr-only">{r.carro.rotulo}: {r.carro.valor}. </span>}{r.legenda}</p>
    </Cartao>
  );
}
