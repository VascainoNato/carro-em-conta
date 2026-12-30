"use client";

import { Store, User } from "lucide-react";
import { Suspense } from "react";
import { CartaoCaminho } from "@/components/inicio/CartaoCaminho";
import { Etapas } from "@/components/formularios/Etapas";
import { useCarroEscolhido } from "@/hooks/usePasso";
import { caminhoDe, comCarro, montarEtapas, PERCURSOS } from "@/lib/percurso";
import type { CarroEscolhido } from "@/types/percurso.types";
import type { Operacao } from "@/types/simulacao.types";

interface Props { operacao: Operacao; titulo: string }

function Perfis({ operacao, titulo, carro = {} }: Props & { carro?: CarroEscolhido }) {
  return (
    <>
      <Etapas etapas={montarEtapas("perfil", operacao)} />
      <div className="contentor pt-8 md:pt-12">
        <h1 className="sobre-estrada w-fit text-3xl font-bold tracking-tight text-balance md:text-4xl">{titulo}</h1>
        <p className="mt-2 text-lg text-muted-foreground">As contas são diferentes para quem usa o veículo e para quem o revende.</p>
        <div className="mt-8 grid gap-4 md:grid-cols-2 md:gap-6">
          <CartaoCaminho href={comCarro(caminhoDe(operacao, "particular"), carro)} icone={<User />} titulo="Sou particular" texto={PERCURSOS[`particular-${operacao}`].escolha} pontos={PERCURSOS[`particular-${operacao}`].recebe} />
          <CartaoCaminho href={comCarro(caminhoDe(operacao, "lojista"), carro)} icone={<Store />} titulo="Sou profissional" texto={PERCURSOS[`lojista-${operacao}`].escolha} pontos={PERCURSOS[`lojista-${operacao}`].recebe} />
        </div>
      </div>
    </>
  );
}

function PerfisComCarro(props: Props) {
  return <Perfis {...props} carro={useCarroEscolhido()} />;
}

/** O carro vem do endereço, que só se conhece no browser. Até lá, mostra a mesma página sem ele. */
export function EscolherPerfil(props: Props) {
  return <Suspense fallback={<Perfis {...props} />}><PerfisComCarro {...props} /></Suspense>;
}
