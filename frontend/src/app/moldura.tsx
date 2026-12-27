"use client";

import { useEffect, type ReactNode } from "react";
import { AvisoAmbiente } from "@/components/AvisoAmbiente";
import { Cabecalho } from "@/components/Cabecalho";
import { Comboio } from "@/components/Comboio";
import { Cortina } from "@/components/Cortina";
import { JanelaErro } from "@/components/JanelaErro";
import { Laco } from "@/components/Laco";
import { MenuLateral } from "@/components/MenuLateral";
import { Rodape } from "@/components/Rodape";
import { PAINEL } from "@/hooks/useConta";
import { useAmbiente } from "@/hooks/useHealth";
import { useLigacaoChat } from "@/hooks/useLigacaoChat";
import { useNavegacao } from "@/hooks/useNavegacao";
import { useViagem } from "@/hooks/useViagem";
import { eDaConta, encheEcra, ocupaEcra, temRodape } from "@/lib/sentido";
import { guardarEmail, guardarTentativa } from "@/stores/acesso.store";
import { esquecerAviso, terminarPartida, usePartida } from "@/stores/partida.store";

/** O que está à volta de todas as páginas. Cada parte vai buscar às stores e aos hooks o que precisa. */
export function Moldura({ children }: { children: ReactNode }) {
  const ambiente = useAmbiente();
  const { caminho, comSessao, lateral, semMenu } = useNavegacao();
  const naConta = eDaConta(caminho);
  useLigacaoChat(lateral);
  // Com a sessão aberta não há rodapé em lado nenhum.
  const comRodape = temRodape(caminho) && !comSessao;
  // Fora destas páginas, o email escrito e o código pedido já não servem para nada.
  useEffect(() => { if (!naConta) { guardarEmail(""); guardarTentativa(null); } }, [naConta]);
  // O aviso é só para quem acabou de chegar ao painel.
  useEffect(() => { if (caminho === PAINEL) return esquecerAviso; }, [caminho]);
  const placa = usePartida((s) => s.placa);
  const viajar = useViagem(caminho);
  return (
    <div className="contents" onClickCapture={viajar}>
      {ambiente === "qa" && <AvisoAmbiente />}
      <Cabecalho />
      {/* A estrutura é a mesma com e sem menu: ao entrar ou sair da conta, a página não perde o que tem escrito. */}
      <div className={lateral ? "flex min-h-0 flex-1" : "contents"}>
        <MenuLateral />
        <main id="conteudo" data-chat={encheEcra(caminho) || undefined} className={`flex min-w-0 flex-col overflow-x-clip ${semMenu || ocupaEcra(caminho) || encheEcra(caminho) ? "" : "pb-14 lg:pb-20"} ${comRodape ? "" : "flex-1"}`}>{children}</main>
      </div>
      {comRodape && <Rodape />}
      <Comboio />
      <JanelaErro />
      {placa && <Cortina className="partida" texto={placa} enfeite={<Laco className="patio-laco" />} fechar={terminarPartida} />}
    </div>
  );
}
