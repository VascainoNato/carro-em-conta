"use client";

import dynamic from "next/dynamic";
import { Seletor } from "@/components/campos/Seletor";
import { ErroNaPagina } from "@/components/ecras/ErroNaPagina";
import { SemAcesso } from "@/components/ecras/SemAcesso";
import { SemSessao } from "@/components/ecras/SemSessao";
import { MercadoZona } from "@/components/mercado/MercadoZona";
import { MinhasSolicitacoes } from "@/components/solicitacoes/MinhasSolicitacoes";
import { useConta } from "@/hooks/useConta";
import { referenciaDe } from "@/hooks/useErro";
import { useSeparadorMercado } from "@/hooks/usePedidos";
import { pode } from "@/lib/permissoes";

/** O desenho do mapa pesa muito: só vem quando se abre este separador. */
const PedidosClientes = dynamic(() => import("@/components/solicitacoes/PedidosClientes").then((m) => m.PedidosClientes), { ssr: false, loading: () => <p role="status" className="text-muted-foreground">A carregar o mapa…</p> });

/** O mercado da zona e, noutro separador, as solicitações: as que o particular fez ou as que os clientes fizeram à loja. */
export function PaginaMercado() {
  const { conta, aCarregar, erro, repetir } = useConta(), { separador, separadores, mudar } = useSeparadorMercado();
  if (!conta && erro) return <ErroNaPagina referencia={referenciaDe(erro)} tentar={repetir} />;
  if (!conta) return <SemSessao aCarregar={aCarregar} espera="A carregar o mercado…" titulo="Inicie sessão para ver o mercado" />;
  if (!pode(conta, "mercado:ver")) return <SemAcesso texto="Só o responsável e os gerentes de uma loja veem o mercado da zona." />;
  const solicitacoes = pode(conta, "solicitacoes:fazer") ? <MinhasSolicitacoes /> : pode(conta, "solicitacoes:gerir") ? <PedidosClientes /> : null;
  return (
    <div className="contentor flex flex-col gap-6 py-6 lg:py-8">
      {solicitacoes && <div className="sobre-estrada w-full sm:max-w-md"><Seletor nome="separador-mercado" legenda="O que quer ver" opcoes={separadores} valor={separador} mudar={mudar} /></div>}
      {(separador === "solicitacoes" && solicitacoes) || <MercadoZona />}
    </div>
  );
}
