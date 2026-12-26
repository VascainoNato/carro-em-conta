"use client";

import { Share2 } from "lucide-react";
import { BotaoPdf } from "@/components/BotaoPdf";
import { JanelaPartilha } from "@/components/JanelaPartilha";
import { Button } from "@/components/ui/button";
import { MODOS, usePartilha, usePdf } from "@/hooks/usePartilha";
import type { PedidoPartilha } from "@/types/partilha.types";

/** Os botões ao lado do título de cada resultado: descarregar o PDF e partilhar o link. */
export function Partilhar({ pedido }: { pedido: PedidoPartilha }) {
  const { abrir, pedido: escolhido, ...janela } = usePartilha(pedido);
  const pdf = usePdf({ pedido }), pdfEscolhido = usePdf({ pedido: escolhido });
  return (
    <div className="grid grid-cols-2 items-start gap-3 sm:flex">
      <BotaoPdf {...pdf} />
      <Button className="h-11 gap-2 px-4 text-base" onClick={abrir}><Share2 aria-hidden className="size-5" />Partilhar</Button>
      <JanelaPartilha {...janela} modos={MODOS} pdf={<BotaoPdf {...pdfEscolhido} rotulo={janela.modo === "mercado" ? "Descarregar PDF sem as contas" : "Descarregar PDF"} />} />
    </div>
  );
}

/** Na página de um link, o PDF é o do dia em que foi partilhado. */
export const PdfPartilhado = ({ codigo }: { codigo: string }) => <BotaoPdf {...usePdf({ codigo })} />;
