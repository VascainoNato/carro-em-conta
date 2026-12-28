"use client";

import { ErroNaPagina } from "@/components/ecras/ErroNaPagina";
import { HistoricoConsultas } from "@/components/consultas/HistoricoConsultas";
import { LinksPartilhados } from "@/components/partilha/LinksPartilhados";
import { SemSessao } from "@/components/ecras/SemSessao";
import { useConta } from "@/hooks/useConta";
import { referenciaDe } from "@/hooks/useErro";

/** Todas as consultas guardadas, com o filtro e o apagar. */
export function Consultas() {
  const { conta, aCarregar, erro, repetir } = useConta();
  if (!conta && erro) return <ErroNaPagina referencia={referenciaDe(erro)} tentar={repetir} />;
  if (!conta) return <SemSessao aCarregar={aCarregar} espera="A carregar as suas consultas…" titulo="Inicie sessão para ver as suas consultas" />;
  return <div className="contentor pt-6 lg:pt-8"><HistoricoConsultas /><LinksPartilhados /></div>;
}
