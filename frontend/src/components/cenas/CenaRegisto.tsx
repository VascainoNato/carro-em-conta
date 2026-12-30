import { CarroNoElevador } from "@/components/cenas/CarroNoElevador";
import { CarroPreparado } from "@/components/cenas/CarroPreparado";
import { Casa } from "@/components/cenas/Casa";
import { Cruzamento } from "@/components/cenas/Cruzamento";
import { Loja } from "@/components/cenas/Loja";
import { Patio } from "@/components/cenas/Patio";
import type { Preparacao } from "@/types/entrada.types";
import type { Perfil } from "@/types/simulacao.types";

/** "oficina" é para quem já tem conta e lhe mexe nos dados. */
type Etapa = Preparacao | "oficina";
const TITULOS: Record<Etapa, string> = {
  sujo: "Vamos preparar o seu veículo para vender",
  lavar: "Primeiro, uma boa lavagem",
  polir: "Agora, um polimento a brilhar",
  foto: "Sorria para a fotografia",
  pronto: "Pronto para vender",
  oficina: "Uns ajustes na oficina",
};

/** De onde sai a mangueira: da padieira da garagem ou do portão do stand. */
const GARAGEM = -58, LOJA = -107;

interface Props { /** Em vez da frase de cada passo, para quem já tem conta. */ titulo?: string; /** Antes de escolher, vê-se o cruzamento. */ perfil?: Perfil; nome?: string; etapa?: Etapa }

/** Cada passo do registo prepara o carro um pouco mais, em casa ou no stand de quem se regista. */
export function CenaRegisto({ titulo, perfil, nome, etapa = "sujo" }: Props) {
  return (
    <Patio estado={etapa} className="registo">
      <p aria-hidden className="patio-titulo registo-titulo"><span key={titulo ?? etapa} className="registo-frase">{titulo ?? TITULOS[etapa]}</span></p>
      <div aria-hidden className="patio-chao">
        {perfil === "particular" ? <Casa nome={nome || "O seu nome"} /> : perfil ? <Loja nome={nome || "O seu stand"} /> : <Cruzamento />}
        <div className={`registo-carro ${perfil === "particular" ? "na-garagem" : perfil ? "na-loja" : ""}`}>{etapa === "oficina" ? <CarroNoElevador /> : <CarroPreparado etapa={etapa} teto={perfil === "lojista" ? LOJA : GARAGEM} />}</div>
      </div>
    </Patio>
  );
}
