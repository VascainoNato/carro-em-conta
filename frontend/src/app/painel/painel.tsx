"use client";

import { Info } from "lucide-react";
import { cn } from "cn";
import Link from "next/link";
import { CenaPainel } from "@/components/cenas/CenaPainel";
import { ErroNaPagina } from "@/components/ecras/ErroNaPagina";
import { FaixaEstrada } from "@/components/cenas/FaixaEstrada";
import { ConsultasRecentes } from "@/components/consultas/HistoricoConsultas";
import { IconeComprar, IconeVender } from "@/components/base/IconesFerramenta";
import { CartaoMercado } from "@/components/mercado/CartaoMercado";
import { NumerosPainel } from "@/components/painel/NumerosPainel";
import { PanoramaMercado } from "@/components/painel/PanoramaMercado";
import { PedidosPainel } from "@/components/solicitacoes/PedidosPainel";
import { SemSessao } from "@/components/ecras/SemSessao";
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
  if (!conta && erro) return <ErroNaPagina referencia={referenciaDe(erro)} tentar={repetir} />;
  if (!conta) return <SemSessao aCarregar={aCarregar} espera="A carregar o seu painel…" titulo="Inicie sessão para ver o seu painel" />;
  return (
    <>
      <CenaPainel perfil={perfilDe(conta)} placa={placa ?? ""} acoes={
        <>
          <Link href={caminhoDe("comprar", perfilDe(conta))} className={cn(buttonVariants(), "h-12 gap-2 [--detalhe-icone:currentColor] bg-sol px-5 text-base text-marinho hover:bg-sol/85")}><IconeComprar className="size-6" />Vou comprar</Link>
          <Link href={caminhoDe("vender", perfilDe(conta))} className={cn(buttonVariants(), "h-12 gap-2 bg-white px-5 text-base text-marinho hover:bg-white/85")}><IconeVender className="size-6" />Vou vender</Link>
        </>
      } />
      {/* O fundo vai até ao fim da página: ocupa também a margem que o "main" deixa em baixo. */}
      <div className="painel-fundo -mb-14 flex-1 lg:-mb-20">
      <div className="contentor flex flex-col gap-20 pt-6 lg:pt-8">
        {aviso && <p role="status" className="flex items-start gap-3 rounded-xl border border-primary/40 bg-secondary p-4"><Info aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />{aviso}</p>}
        <NumerosPainel />
        <CartaoMercado />
        <div className="relative">
          <FaixaEstrada veiculos={["mota", "camiao"]} tempo={57} inicio={0.62} />
          <ConsultasRecentes />
        </div>
        <PedidosPainel />
        <div className="relative not-has-[section]:hidden">
          <FaixaEstrada tras veiculos={["carrinha", "carro"]} tempo={56} inicio={0.45} />
          <PanoramaMercado />
        </div>
      </div>
      <div className="relative h-32 lg:h-40"><FaixaEstrada className="faixa-fim" veiculos={["autocarro", "carro"]} tempo={57} inicio={0.35} /></div>
      </div>
    </>
  );
}
