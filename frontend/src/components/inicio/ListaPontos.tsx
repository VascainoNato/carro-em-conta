import type { ReactNode } from "react";

interface Props { titulo: string; icone: ReactNode; pontos: { titulo: string; texto: string }[] }

/** Uma lista com o mesmo sinal em cada ponto, por exemplo o que se recebe ou o que não se faz. */
export function ListaPontos({ titulo, icone, pontos }: Props) {
  return (
    <>
      <h3 className="text-xl font-bold tracking-tight md:text-2xl">{titulo}</h3>
      <ul className="mt-5 flex flex-col gap-4">
        {pontos.map((p, i) => (
          <li key={p.titulo} className="ponto flex gap-3" style={{ "--i": i }}>
            <span aria-hidden className="mt-0.5 shrink-0 [&_svg]:size-6">{icone}</span>
            <div>
              <p className="font-semibold">{p.titulo}</p>
              <p className="text-muted-foreground">{p.texto}</p>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
