import { CircleCheck, CirclePlus } from "lucide-react";
import { useState } from "react";
import { CartaoPlano } from "@/components/inicio/CartaoPlano";
import { Placa } from "@/components/base/Placa";
import { Seletor } from "@/components/campos/Seletor";
import { Velocimetro } from "@/components/inicio/Velocimetro";
import { aparecer } from "@/lib/aparecer";
import { CICLOS, montarPlanos, VANTAGEM, type Ciclo } from "@/lib/planos";
import type { Perfil } from "@/types/simulacao.types";

const PERFIS: { valor: Perfil; rotulo: string }[] = [{ valor: "particular", rotulo: "Particular" }, { valor: "lojista", rotulo: "Stand ou profissional" }];
/** O mostrador começa no plano em destaque, que é o último. */
const MAIOR = 2;

/** Os planos de cada tipo de conta. O velocímetro segue o plano para que se olha e, ao trocar de conta, os carros voltam a chegar. */
export function Planos() {
  const [perfil, setPerfil] = useState<Perfil>("particular");
  const [ciclo, setCiclo] = useState<Ciclo>("mensal");
  const [atual, setAtual] = useState(MAIOR);
  const [mudou, setMudou] = useState(false);
  const { planos, nota, botao, href, titulo, incluem, extras, medidas, unidade } = montarPlanos(perfil, ciclo);
  return (
    <section id="planos" ref={aparecer} aria-labelledby="titulo-planos" className="overflow-x-clip pt-14 lg:pt-20">
      <div className="bg-marinho pt-12 pb-32 text-white lg:pt-16">
        <div className="contentor grid items-center gap-x-16 gap-y-8 lg:grid-cols-2">
          <div>
            <h2 id="titulo-planos" className="text-4xl font-bold tracking-tight text-balance md:text-5xl">Escolha a sua velocidade</h2>
            <p className="mt-3 max-w-prose text-lg text-marinho-texto">{nota}</p>
            <div className="mt-6 max-w-md text-foreground"><Seletor nome="perfil-planos" legenda="Tipo de conta" opcoes={PERFIS} valor={perfil} mudar={(p) => { setPerfil(p); setAtual(MAIOR); setMudou(true); }} /></div>
            {perfil === "lojista" && (
              <div className="plano-preco mt-3 max-w-md">
                <div className="text-foreground"><Seletor nome="ciclo-planos" legenda="Periodicidade do pagamento" opcoes={CICLOS} valor={ciclo} mudar={setCiclo} /></div>
                <p role="status" className="mt-3 min-h-12 font-medium text-balance text-sol">{VANTAGEM[ciclo]}</p>
              </div>
            )}
          </div>
          <div key={perfil} data-mudou={mudou || undefined} className="entra painel-carro mx-auto flex w-full max-w-md flex-col items-center">
            <Velocimetro medidas={medidas} unidade={unidade} atual={atual} />
            <div aria-hidden key={atual} className="plano-preco mt-3 text-lg sm:text-2xl"><Placa texto={planos[atual].nome} /></div>
          </div>
        </div>
      </div>
      <div className="contentor">
        <ul data-mudou={mudou || undefined} className="planos relative -mt-20 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {planos.map((p, i) => <CartaoPlano key={p.id} plano={p} lugar={i} href={href} botao={botao} olhar={() => setAtual(i)} />)}
        </ul>
        <div className={`cartao mt-5 grid gap-6 ${extras ? "lg:grid-cols-[2fr_1fr] lg:gap-10" : ""}`}>
          <div>
            <h3 className="text-xl font-bold tracking-tight">{titulo}</h3>
            <ul className={`mt-4 -mb-3 gap-x-8 sm:columns-2 ${extras ? "" : "lg:columns-3"}`}>
              {incluem.map((t) => <li key={t} className="flex break-inside-avoid gap-2.5 pb-3"><CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-bom" />{t}</li>)}
            </ul>
          </div>
          {extras && (
            <div className="max-lg:border-t max-lg:pt-6 lg:border-l lg:pl-10">
              <h3 className="text-xl font-bold tracking-tight">{extras.titulo}</h3>
              <ul className="mt-4 flex flex-col gap-3">{extras.pontos.map((t) => <li key={t} className="flex gap-2.5"><CirclePlus aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />{t}</li>)}</ul>
              <p className="mt-4 text-muted-foreground">{extras.fim}</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
