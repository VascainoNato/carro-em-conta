"use client";

import { useEffect, type ReactNode } from "react";
import { AvisoAmbiente } from "@/components/ecras/AvisoAmbiente";
import { AvisoSessao } from "@/components/ecras/AvisoSessao";
import { JanelaSaida } from "@/components/ecras/JanelaSaida";
import { Cabecalho } from "@/components/menu/Cabecalho";
import { Comboio } from "@/components/cenas/Comboio";
import { Cortina } from "@/components/cenas/Cortina";
import { FundoEstradas } from "@/components/cenas/FundoEstradas";
import { JanelaErro } from "@/components/ecras/JanelaErro";
import { Laco } from "@/components/cenas/Laco";
import { MenuLateral } from "@/components/menu/MenuLateral";
import { Rodape } from "@/components/menu/Rodape";
import { PAINEL } from "@/hooks/useConta";
import { useAmbiente } from "@/hooks/useHealth";
import { useLigacaoChat } from "@/hooks/useLigacaoChat";
import { useNavegacao } from "@/hooks/useNavegacao";
import { useTeclado } from "@/hooks/useTeclado";
import { useViagem } from "@/hooks/useViagem";
import { eDaConta, encheEcra, encheNoComputador, ocupaEcra, temRodape } from "@/lib/sentido";
import { guardarEmail, guardarTentativa } from "@/stores/acesso.store";
import { esquecerAviso, terminarPartida, usePartida } from "@/stores/partida.store";

/** O que está à volta de todas as páginas. Cada parte vai buscar às stores e aos hooks o que precisa. */
export function Moldura({ children }: { children: ReactNode }) {
  const ambiente = useAmbiente();
  const { caminho, comSessao, lateral, semMenu } = useNavegacao();
  const naConta = eDaConta(caminho);
  useLigacaoChat(lateral);
  useTeclado();
  // Com a sessão aberta não há rodapé em lado nenhum.
  const comRodape = temRodape(caminho) && !comSessao;
  // Fora destas páginas, o email escrito e o código pedido já não servem para nada.
  useEffect(() => { if (!naConta) { guardarEmail(""); guardarTentativa(null); } }, [naConta]);
  // O aviso é só para quem acabou de chegar ao painel.
  useEffect(() => { if (caminho === PAINEL) return esquecerAviso; }, [caminho]);
  const placa = usePartida((s) => s.placa);
  const viajar = useViagem(caminho, comSessao);
  return (
    <div className="contents" onClickCapture={viajar}>
      {ambiente === "qa" && <AvisoAmbiente />}
      <AvisoSessao caminho={caminho} />
      <Cabecalho />
      {/* A estrutura é a mesma com e sem menu: ao entrar ou sair da conta, a página não perde o que tem escrito. */}
      <div className={lateral ? "flex min-h-0 flex-1" : "contents"}>
        <MenuLateral />
        <main id="conteudo" data-chat={encheEcra(caminho) || undefined} data-quadro={encheNoComputador(caminho) || undefined} className={`relative isolate flex min-w-0 flex-col overflow-x-clip ${semMenu || ocupaEcra(caminho) || encheEcra(caminho) ? "" : encheNoComputador(caminho) ? "pb-14 lg:pb-0" : "pb-14 lg:pb-20"} ${comRodape ? "" : "flex-1"}`}><FundoEstradas />{children}</main>
      </div>
      {comRodape && <Rodape />}
      <Comboio />
      <JanelaErro />
      <JanelaSaida />
      {placa && <Cortina className="partida" texto={placa} enfeite={<Laco className="patio-laco" />} fechar={terminarPartida} />}
    </div>
  );
}
