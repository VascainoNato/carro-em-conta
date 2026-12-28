"use client";

import { ConsultasLoja } from "@/components/loja/ConsultasLoja";
import { Desempenho } from "@/components/loja/Desempenho";
import { ErroNaPagina } from "@/components/ecras/ErroNaPagina";
import { ListaColaboradores } from "@/components/loja/ListaColaboradores";
import { Seletor } from "@/components/campos/Seletor";
import { SemAcesso } from "@/components/ecras/SemAcesso";
import { SemSessao } from "@/components/ecras/SemSessao";
import { useConta } from "@/hooks/useConta";
import { referenciaDe } from "@/hooks/useErro";
import { pode } from "@/lib/permissoes";
import { usePainelStore, verSeparadorEquipa } from "@/stores/painel.store";
import type { Opcao } from "@/types/ecra.types";

const SEPARADORES: Opcao<"equipa" | "desempenho">[] = [{ valor: "equipa", rotulo: "Equipa" }, { valor: "desempenho", rotulo: "Desempenho" }];
/** A equipa da loja. Só para quem a pode gerir. */
export function Colaboradores() {
  const separador = usePainelStore((s) => s.separadorEquipa), { conta, aCarregar, erro, repetir } = useConta();
  if (!conta && erro) return <ErroNaPagina referencia={referenciaDe(erro)} tentar={repetir} />;
  if (!conta) return <SemSessao aCarregar={aCarregar} espera="A carregar a sua equipa…" titulo="Inicie sessão para ver a sua equipa" />;
  if (!pode(conta, "colaboradores:gerir")) return <SemAcesso texto="Só o responsável e os gerentes de uma loja gerem colaboradores." />;
  const comDesempenho = pode(conta, "consultas:loja"), aVer = comDesempenho ? separador : "equipa";
  return (
    <div className="contentor pt-6 lg:pt-8">
      {comDesempenho && <div className="mb-6 w-full sm:max-w-sm"><Seletor nome="equipa" legenda="O que quer ver" opcoes={SEPARADORES} valor={aVer} mudar={verSeparadorEquipa} /></div>}
      {aVer === "desempenho" ? <Desempenho /> : <><ListaColaboradores />{comDesempenho && <ConsultasLoja />}</>}
    </div>
  );
}
