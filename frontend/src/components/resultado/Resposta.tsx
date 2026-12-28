import type { ReactNode } from "react";
import { Avisos } from "@/components/resultado/Avisos";
import { Cartao } from "@/components/base/Cartao";
import { ListaValores } from "@/components/base/ListaValores";
import { Veredicto } from "@/components/resultado/Veredicto";
import type { VistaResposta } from "@/types/ecra.types";

interface Props { carro: string; resposta: VistaResposta | null; /** O que falta, enquanto não há resposta. */ mensagem: string | null; acoes: ReactNode }

/** A resposta da calculadora, no mesmo quadro azul dos resultados de comprar e vender. */
export function Resposta({ carro, resposta: r, mensagem, acoes }: Props) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-5 rounded-xl bg-marinho p-6 text-white md:p-8">
        <p className="text-lg text-marinho-texto">{carro}</p>
        <div aria-live="polite" className="flex flex-col gap-4">
          {r ? (
            <>
              <div>
                <p className="text-lg">{r.rotulo}</p>
                <p className="font-heading text-5xl font-bold tracking-tight text-balance md:text-6xl">{r.valor}</p>
              </div>
              {r.veredicto && <Veredicto {...r.veredicto} />}
              {r.ganho && <p className="text-lg">{r.ganho.rotulo}: <strong className="font-semibold text-sol">{r.ganho.valor}</strong></p>}
              {r.stand && <p>Estimativa da venda a um stand: <strong className="font-semibold">{r.stand}</strong>.</p>}
            </>
          ) : <p className="font-heading text-2xl font-semibold text-balance">{mensagem ?? "A calcular…"}</p>}
        </div>
        <div className="flex flex-wrap gap-3 pt-1">{acoes}</div>
      </div>
      {r && <Cartao titulo="Cálculo detalhado"><ListaValores linhas={r.contas} />{r.lucro && <p className="mt-3 border-t pt-4 text-muted-foreground">{r.lucro}</p>}{r.avisos.length > 0 && <div className="mt-3 flex flex-col gap-2 border-t pt-4"><Avisos mensagens={r.avisos} /></div>}</Cartao>}
    </div>
  );
}
