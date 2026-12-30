"use client";

import { Seletor } from "@/components/campos/Seletor";
import { ErroNaPagina } from "@/components/ecras/ErroNaPagina";
import { HistoricoConsultas } from "@/components/consultas/HistoricoConsultas";
import { LinksPartilhados } from "@/components/partilha/LinksPartilhados";
import { MeusPedidos } from "@/components/solicitacoes/MeusPedidos";
import { SemSessao } from "@/components/ecras/SemSessao";
import { useConta } from "@/hooks/useConta";
import { useSeparadorPagina } from "@/hooks/useConsultas";
import { referenciaDe } from "@/hooks/useErro";

/** Todas as consultas guardadas e, noutro separador, os pedidos a stands que nasceram delas. */
export function Consultas() {
  const { conta, aCarregar, erro, repetir } = useConta(), { separador, separadores, mudar } = useSeparadorPagina();
  if (!conta && erro) return <ErroNaPagina referencia={referenciaDe(erro)} tentar={repetir} />;
  if (!conta) return <SemSessao aCarregar={aCarregar} espera="A carregar as suas consultas…" titulo="Inicie sessão para ver as suas consultas" />;
  const pedidos = separador === "pedidos";
  return (
    // O quadro dos pedidos ocupa a altura do ecrã no computador. A lista desliza com a página e precisa da margem em baixo.
    <div data-enche={pedidos || undefined} className={`contentor flex flex-col gap-6 pt-6 lg:pt-8 ${pedidos ? "lg:min-h-0 lg:flex-1 lg:pb-4" : "lg:pb-20"}`}>
      {separadores && <div className="sobre-estrada w-full sm:max-w-md"><Seletor nome="separador-consultas" legenda="O que quer ver" opcoes={separadores} valor={separador} mudar={mudar} /></div>}
      {pedidos ? <MeusPedidos /> : <div><HistoricoConsultas /><LinksPartilhados /></div>}
    </div>
  );
}
