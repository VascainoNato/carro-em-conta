import { Check } from "lucide-react";
import type { Ref } from "react";
import { Carro } from "@/components/cenas/Carro";
import { Placa } from "@/components/base/Placa";

interface Props {
  titulo: string; passos: { titulo: string; texto: string; pontos: string[] }[]; dados: string[]; passo: number; cena: Ref<HTMLElement>;
  /** O que quer dizer estar em cada ponta e no meio da escala de preços. */
  escala: Record<"baixo" | "meio" | "alto", { titulo: string; texto: string }>;
}

/**
 * Os carros do desenho, em percentagem: lugar no parque (x, y), lugar na escala de preços (p) e a cor que ganham lá.
 * Os que têm "motivo" não são parecidos e ficam de fora.
 */
const CARROS = [
  { x: 1, y: 6, p: 1, cor: "var(--mau)" }, { x: 21, y: 6, motivo: "Outra versão" }, { x: 41, y: 6, p: 18, cor: "var(--sol)" }, { x: 61, y: 6, p: 34.5, cor: "var(--bom)" }, { x: 81, y: 6, motivo: "Outro ano" },
  { x: 1, y: 54, motivo: "Muitos mais km" }, { x: 21, y: 54, p: 52, cor: "var(--bom)" }, { x: 41, y: 54, motivo: "Repetido" }, { x: 61, y: 54, p: 68.5, cor: "var(--sol)" }, { x: 81, y: 54, p: 85.5, cor: "var(--mau)" },
];
const LADO = "cena-nota absolute bottom-full mb-[32cqh] hidden w-[30cqw] rounded-lg bg-white/10 px-4 py-3 lg:block";
/** Acaba no tejadilho do carro. */
const HASTE = "absolute bottom-full mb-[6cqw] hidden h-[calc(32cqh-6cqw)] w-0.5 bg-mau lg:block";

/** A cena fica presa no ecrã enquanto se desce: o carro avança na estrada e o desenho muda a cada passo (ver "cena" em globals.css). */
export function CenaMetodo({ titulo, passos, dados, passo, cena, escala }: Props) {
  return (
    <section id="como-funciona" ref={cena} data-passo={passo} className="cena mt-14 bg-marinho text-white lg:mt-20">
      <div className="cena-ecra flex flex-col justify-center overflow-hidden py-12">
        <div className="contentor">
          <h2 className="text-2xl font-bold tracking-tight md:text-4xl">{titulo}</h2>
          <div aria-hidden className="cena-desenho relative mt-6">
            <div className="cena-dados absolute inset-0 mx-auto grid max-w-80 grid-cols-2 content-center gap-2.5 md:flex md:max-w-none md:items-center md:justify-center md:gap-4">
              {dados.map((d, i) => (
                <span key={d} style={{ "--n": i }} className="cena-dado"><Placa texto={d} /></span>
              ))}
            </div>
            {CARROS.map((c, i) => (
              <span key={i} className={`cena-carro absolute top-0 left-0 block ${c.motivo ? "diferente" : "parecido"}`} style={{ "--x": c.x, "--y": c.y, "--p2": c.p ?? c.x, "--n": i, "--cor": c.cor }}>
                <Carro className={c.motivo ? "text-marinho-texto" : ""} />
                {c.motivo && <span className="cena-motivo absolute top-full left-1/2 mt-1 w-[19cqw] -translate-x-1/2 text-center text-xs leading-tight text-marinho-texto md:text-base">{c.motivo}</span>}
              </span>
            ))}
            <div className="cena-escala absolute inset-x-0 bottom-0">
              <div className={`${LADO} left-0`}><p className="font-heading text-lg font-semibold">{escala.baixo.titulo}</p><p className="text-marinho-texto">{escala.baixo.texto}</p></div>
              <span className={`${HASTE} left-[7.8cqw]`} />
              <div className="cena-nota absolute bottom-full left-1/2 mb-[32cqh] w-max max-w-[80cqw] -translate-x-1/2 rounded-lg bg-white px-4 py-3 text-center text-marinho lg:max-w-[34cqw]"><p className="font-heading text-lg font-semibold md:text-xl">{escala.meio.titulo}</p><p>{escala.meio.texto}</p></div>
              <span className="absolute bottom-full left-1/2 h-[32cqh] w-0.5 bg-white" />
              <div className={`${LADO} right-0`}><p className="font-heading text-lg font-semibold">{escala.alto.titulo}</p><p className="text-marinho-texto">{escala.alto.texto}</p></div>
              <span className={`${HASTE} right-[7.8cqw]`} />
              <div className="flex justify-between border-t-2 border-marinho-texto pt-2 text-marinho-texto"><span>Mais barato</span><span>Mais caro</span></div>
            </div>
          </div>
          <div aria-hidden className="cena-estrada relative mt-5 md:mt-6">
            {/* Como na abertura, o carro puxa o nome do site. */}
            <span className="cena-viatura absolute bottom-0 left-0 flex w-max items-end">
              <span className="mb-1 text-[0.8rem] md:text-xl"><Placa /></span>
              <span className="mb-3.5 h-0.5 w-5 bg-marinho-texto md:mb-5 md:w-10" />
              <span className="cena-carrinho block"><Carro rodas="cena-roda" /></span>
            </span>
          </div>
          <ol className="cena-passos mt-5 grid gap-4 md:grid-cols-3 lg:gap-6">
            {passos.map((p, i) => (
              <li key={p.titulo} className="cena-cartao rounded-xl border-2 border-white/20 bg-white/5 p-4 lg:px-5" data-estado={i === passo ? "atual" : i < passo ? "feito" : "por-fazer"}>
                {/* O número vem numa placa, como o das estradas. */}
                <h3 className="flex items-center gap-3 text-lg leading-tight font-semibold lg:text-xl">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary p-[3px]"><span className="flex size-full items-center justify-center rounded-md border-2 border-white text-base font-bold">{i + 1}</span></span>
                  {p.titulo}
                </h3>
                <p className="mt-2 leading-snug text-marinho-texto">{p.texto}</p>
                <ul className="mt-2.5 flex flex-col gap-1 border-t border-white/15 pt-2.5">
                  {p.pontos.map((x) => <li key={x} className="flex gap-2"><Check aria-hidden className="mt-1 size-4 shrink-0 text-sol" />{x}</li>)}
                </ul>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
