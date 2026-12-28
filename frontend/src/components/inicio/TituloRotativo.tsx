import { Carro } from "@/components/cenas/Carro";
import { Fumo } from "@/components/cenas/Fumo";

interface Props { frases: string[]; atual: number; anterior: number | null; terminar: () => void }

/** Um carro passa na estrada por baixo do título: a frase antiga sai à frente dele e a nova fica atrás. */
export function TituloRotativo({ frases, atual, anterior, terminar }: Props) {
  const aPassar = anterior !== null;
  return (
    <h1 className="text-4xl leading-tight font-bold tracking-tight md:text-5xl lg:text-6xl">
      {/* Quem usa leitor de ecrã ouve só a primeira frase, sem interrupções. */}
      <span className="sr-only">{frases[0]}</span>
      <span aria-hidden className={`titulo-rotativo relative grid ${aPassar ? "a-passar" : ""}`} onAnimationEnd={(e) => { if (e.animationName === "rolar") terminar(); }}>
        {/* Todas ocupam o mesmo espaço, para a página não saltar quando mudam. */}
        {frases.map((f, i) => (
          <span key={f} className={`col-start-1 row-start-1 self-end text-balance ${i === atual ? "frase-nova" : i === anterior ? "frase-antiga" : "invisible"}`}>{f}</span>
        ))}
        <span className="titulo-estrada relative mt-2 block border-b-2 border-marinho-texto/40">
          {aPassar && (
            <span className="titulo-carro pointer-events-none absolute bottom-0 left-0 block">
              <Fumo className="right-[92%] bottom-0 size-10" />
              <Carro rodas="titulo-roda" />
            </span>
          )}
        </span>
      </span>
    </h1>
  );
}
