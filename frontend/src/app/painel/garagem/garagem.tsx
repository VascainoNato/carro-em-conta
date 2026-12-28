"use client";

import { ErroNaPagina } from "@/components/ecras/ErroNaPagina";
import { SemAcesso } from "@/components/ecras/SemAcesso";
import { SemSessao } from "@/components/ecras/SemSessao";
import { Garagem } from "@/components/garagem/Garagem";
import { useConta } from "@/hooks/useConta";
import { referenciaDe } from "@/hooks/useErro";
import { pode } from "@/lib/permissoes";

/** A de quem é particular é só dele; a de uma loja é a mesma para toda a equipa. */
export function PaginaGaragem() {
  const { conta, aCarregar, erro, repetir } = useConta();
  if (!conta && erro) return <ErroNaPagina referencia={referenciaDe(erro)} tentar={repetir} />;
  if (!conta) return <SemSessao aCarregar={aCarregar} espera="A carregar a garagem…" titulo="Inicie sessão para ver a sua garagem" />;
  if (!pode(conta, "garagem:usar")) return <SemAcesso texto="A sua conta não tem garagem." />;
  return <div className="contentor py-6 lg:py-8"><Garagem /></div>;
}
