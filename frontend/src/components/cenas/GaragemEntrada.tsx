import { Check, Tag } from "lucide-react";
import { Carro } from "@/components/cenas/Carro";
import { Fumo } from "@/components/cenas/Fumo";
import { IconeComprar, IconeVender } from "@/components/base/IconesFerramenta";
import { Laco } from "@/components/cenas/Laco";
import { Patio } from "@/components/cenas/Patio";
import { Placa } from "@/components/base/Placa";
import type { EstadoGaragem } from "@/types/entrada.types";

const AJUDAS = [
  { nome: "Comprar", texto: "Veja se o preço é bom", icone: <IconeComprar />, classe: "patio-comprar" },
  { nome: "Vender", texto: "Saiba por quanto anunciar", icone: <IconeVender />, classe: "patio-vender" },
];
const ETIQUETA = "patio-etiqueta flex items-center gap-1 rounded-md px-2 py-0.5 font-heading text-xs font-bold whitespace-nowrap shadow-md lg:px-3 lg:py-1 lg:text-base";

/** A cena da página de entrada: diz para que serve o site e mostra um carro à venda e outro a chegar para a compra (ver "patio" em globals.css). */
export function GaragemEntrada({ nome, estado, falhas = 0 }: { nome: string; estado: EstadoGaragem; /** Quantas vezes o código veio errado: a cada uma, o portão abana. */ falhas?: number }) {
  return (
    <Patio estado={estado}>
      <div className="relative px-4 pt-18 pb-6 sm:px-6 lg:px-8 lg:pt-24 lg:pb-8">
        <p className="patio-titulo mb-5 font-heading text-3xl font-bold tracking-tight text-balance max-lg:hidden xl:text-4xl">Compre e venda o seu veículo ao preço certo</p>
        <ul className="grid grid-cols-2 gap-2.5 lg:gap-4">
          {AJUDAS.map((a) => (
            <li key={a.nome} className={`patio-ajuda ${a.classe}`}>
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg [--detalhe-icone:currentColor] bg-sol text-marinho max-sm:hidden lg:size-11 [&_svg]:size-5 lg:[&_svg]:size-6">{a.icone}</span>
              <span><strong className="block font-heading leading-tight lg:text-xl">{a.nome}</strong><span className="block text-sm leading-snug text-marinho-texto lg:text-base">{a.texto}</span></span>
            </li>
          ))}
        </ul>
      </div>
      <div aria-hidden className="patio-chao">
        <div className="patio-casa">
          <span className="patio-telhado" />
          <span className="flex h-[27%] items-center justify-center text-[0.95rem] lg:text-[1.6rem]"><Placa texto={nome} /></span>
          <div className="patio-vao"><span className="patio-luz" /><span className="patio-portao" /></div>
        </div>
        <div className="patio-carro">
          {estado === "partiu" && <Fumo className="bottom-1 left-0 size-12 lg:size-20" />}
          <Carro rodas="patio-roda" />
          <Laco className="patio-laco" />
          <span className={`${ETIQUETA} patio-vende bg-white text-marinho`}><Tag className="size-3.5 lg:size-4" />Vende-se</span>
          <span className={`${ETIQUETA} patio-bom bg-[#08741a] text-white`}><Check strokeWidth={3} className="size-3.5 lg:size-4" />Bom preço</span>
        </div>
        {(estado === "fechada" || estado === "partiu") && (
          <div className="patio-casa patio-frente"><div className="patio-vao"><span key={falhas} className={`patio-portao ${falhas ? "patio-abana" : ""}`} /></div></div>
        )}
      </div>
    </Patio>
  );
}
