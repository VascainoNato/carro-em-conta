"use client";

import { Mail, Share2 } from "lucide-react";
import { BotaoPdf } from "@/components/BotaoPdf";
import { EnviarParaChat } from "@/components/EnviarParaChat";
import { JanelaPartilha } from "@/components/JanelaPartilha";
import { Button } from "@/components/ui/button";
import { useConta } from "@/hooks/useConta";
import { MODOS, usePartilha, usePdf } from "@/hooks/usePartilha";
import type { PedidoPartilha } from "@/types/partilha.types";

/** Os botões ao lado do título de cada resultado: descarregar o PDF e partilhar o link. */
export function Partilhar({ pedido, consulta }: { pedido: PedidoPartilha; /** A consulta guardada, para se saber que foi partilhada. */ consulta: string | null }) {
  const { abrir, pedido: escolhido, ...janela } = usePartilha(pedido, consulta);
  const { conta } = useConta();
  const pdf = usePdf({ pedido }), pdfEscolhido = usePdf({ pedido: escolhido });
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 items-start gap-3 sm:flex">
        <BotaoPdf {...pdf} />
        <Button className="h-11 gap-2 px-4 text-base" onClick={abrir}><Share2 aria-hidden className="size-5" />Partilhar</Button>
        <JanelaPartilha {...janela} modos={MODOS} chat={<EnviarParaChat consulta={consulta} />} pdf={<BotaoPdf {...pdfEscolhido} rotulo={janela.modo === "mercado" ? "Descarregar PDF sem as contas" : "Descarregar PDF"} />} />
      </div>
      {/* Uma consulta já feita só se está a ver: o email dela já seguiu nesse dia. */}
      {conta && !pedido.consulta && <p className="flex items-start gap-1.5 text-sm text-muted-foreground"><Mail aria-hidden className="mt-0.5 size-4 shrink-0" /><span className="min-w-0 wrap-anywhere">O PDF também segue para {conta.email}</span></p>}
    </div>
  );
}

/** Na página de um link, o PDF é o do dia em que foi partilhado. */
export const PdfPartilhado = ({ codigo }: { codigo: string }) => <BotaoPdf {...usePdf({ codigo })} />;
