"use client";

import { ConsultasLoja } from "@/components/loja/ConsultasLoja";
import { EcraErro } from "@/components/ecras/EcraErro";
import { ListaColaboradores } from "@/components/loja/ListaColaboradores";
import { SemAcesso } from "@/components/ecras/SemAcesso";
import { SemSessao } from "@/components/ecras/SemSessao";
import { useConta } from "@/hooks/useConta";
import { referenciaDe } from "@/hooks/useErro";
import { pode } from "@/lib/permissoes";

/** A equipa da loja. Só para quem a pode gerir. */
export function Colaboradores() {
  const { conta, aCarregar, erro, repetir } = useConta();
  if (!conta && erro) return <EcraErro referencia={referenciaDe(erro)} tentar={repetir} />;
  if (!conta) return <SemSessao aCarregar={aCarregar} espera="A carregar a sua equipa…" titulo="Inicie sessão para ver a sua equipa" />;
  if (!pode(conta, "colaboradores:gerir")) return <SemAcesso texto="Só o responsável de uma loja gere colaboradores." />;
  return <div className="contentor pt-6 lg:pt-8"><ListaColaboradores />{pode(conta, "consultas:loja") && <ConsultasLoja />}</div>;
}
