"use client";

import { CarFront, Info, Tag } from "lucide-react";
import { cn } from "cn";
import Link from "next/link";
import { CenaPainel } from "@/components/CenaPainel";
import { EcraErro } from "@/components/EcraErro";
import { HistoricoConsultas } from "@/components/HistoricoConsultas";
import { NumerosPainel } from "@/components/NumerosPainel";
import { PanoramaMercado } from "@/components/PanoramaMercado";
import { SemSessao } from "@/components/SemSessao";
import { buttonVariants } from "@/components/ui/button";
import { useConta } from "@/hooks/useConta";
import { referenciaDe } from "@/hooks/useErro";
import { usePartida } from "@/stores/partida.store";
import { caminhoDe } from "@/lib/percurso";
import { perfilDe } from "@/lib/permissoes";

/** Para onde se vai depois de entrar: o que já consultou e o mercado de hoje. As outras páginas estão no menu lateral. */
export function Painel() {
  const { conta, aCarregar, erro, repetir, placa } = useConta();
  const aviso = usePartida((s) => s.aviso);
  if (!conta && erro) return <EcraErro referencia={referenciaDe(erro)} tentar={repetir} />;
  if (!conta) return <SemSessao aCarregar={aCarregar} espera="A carregar o seu painel…" titulo="Inicie sessão para ver o seu painel" />;
  return (
    <>
      <CenaPainel perfil={perfilDe(conta)} placa={placa ?? ""} acoes={
        <>
          <Link href={caminhoDe("comprar", perfilDe(conta))} className={cn(buttonVariants(), "h-12 gap-2 bg-sol px-5 text-base text-marinho hover:bg-sol/85")}><CarFront aria-hidden className="size-5" />Vou comprar</Link>
          <Link href={caminhoDe("vender", perfilDe(conta))} className={cn(buttonVariants(), "h-12 gap-2 bg-white px-5 text-base text-marinho hover:bg-white/85")}><Tag aria-hidden className="size-5" />Vou vender</Link>
        </>
      } />
      <div className="contentor flex flex-col gap-8 pt-6 lg:pt-8">
        {aviso && <p role="status" className="flex items-start gap-3 rounded-xl border border-primary/40 bg-secondary p-4"><Info aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />{aviso}</p>}
        <NumerosPainel />
        <HistoricoConsultas resumido />
        <PanoramaMercado />
      </div>
    </>
  );
}
