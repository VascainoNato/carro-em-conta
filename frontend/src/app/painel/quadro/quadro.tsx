"use client";

import { ErroNaPagina } from "@/components/ecras/ErroNaPagina";
import { SemAcesso } from "@/components/ecras/SemAcesso";
import { SemSessao } from "@/components/ecras/SemSessao";
import { Quadro } from "@/components/quadro/Quadro";
import { useConta } from "@/hooks/useConta";
import { referenciaDe } from "@/hooks/useErro";
import { pode } from "@/lib/permissoes";

/** O quadro é de quem faz parte de uma loja. O que cada um vê e muda, diz a API. */
export function PaginaQuadro() {
  const { conta, aCarregar, erro, repetir } = useConta();
  if (!conta && erro) return <ErroNaPagina referencia={referenciaDe(erro)} tentar={repetir} />;
  if (!conta) return <SemSessao aCarregar={aCarregar} espera="A carregar o quadro…" titulo="Inicie sessão para ver o quadro" />;
  if (!pode(conta, "processos:usar")) return <SemAcesso texto="O quadro é só para quem faz parte de uma loja." />;
  return <div data-enche className="contentor flex flex-col pt-6 lg:min-h-0 lg:flex-1 lg:pt-8 lg:pb-4"><Quadro /></div>;
}
