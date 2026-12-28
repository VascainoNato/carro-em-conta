"use client";

import { ErroNaPagina } from "@/components/ecras/ErroNaPagina";
import { SemAcesso } from "@/components/ecras/SemAcesso";
import { SemSessao } from "@/components/ecras/SemSessao";
import { MercadoZona } from "@/components/mercado/MercadoZona";
import { useConta } from "@/hooks/useConta";
import { referenciaDe } from "@/hooks/useErro";
import { pode } from "@/lib/permissoes";

/** Para quem gere uma loja. A zona é a do stand. */
export function PaginaMercado() {
  const { conta, aCarregar, erro, repetir } = useConta();
  if (!conta && erro) return <ErroNaPagina referencia={referenciaDe(erro)} tentar={repetir} />;
  if (!conta) return <SemSessao aCarregar={aCarregar} espera="A carregar o mercado…" titulo="Inicie sessão para ver o mercado da zona" />;
  if (!pode(conta, "mercado:ver")) return <SemAcesso texto="Só o responsável e os gerentes de uma loja veem o mercado da zona." />;
  return <div className="contentor py-6 lg:py-8"><MercadoZona /></div>;
}
