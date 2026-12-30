"use client";

import { Eye, Mail, Share2 } from "lucide-react";
import { BOTAO_PDF, BotaoPdf } from "@/components/partilha/BotaoPdf";
import { EnviarParaChat } from "@/components/partilha/EnviarParaChat";
import { JanelaPartilha } from "@/components/partilha/JanelaPartilha";
import { JanelaPdf } from "@/components/partilha/JanelaPdf";
import { Button } from "@/components/ui/button";
import { useComQuem } from "@/hooks/useChat";
import { useConta } from "@/hooks/useConta";
import { destinosDe, MODOS, usePartilha, usePdf } from "@/hooks/usePartilha";
import { useVerPdf } from "@/hooks/useVerPdf";
import type { CorpoPdf, PedidoPartilha } from "@/types/partilha.types";

/** Abre o documento sem sair da página. */
function VerPdf({ corpo }: { corpo: CorpoPdf }) {
  const { abrir, janela } = useVerPdf(corpo);
  return (
    <div>
      <Button variant="outline" className={BOTAO_PDF} onClick={abrir}><Eye aria-hidden className="size-5" />Ver PDF</Button>
      <JanelaPdf {...janela} />
    </div>
  );
}

/** Os botões ao lado do título de cada resultado: ver e descarregar o PDF, e partilhar o link. */
export function Partilhar({ pedido, consulta }: { pedido: PedidoPartilha; /** A consulta guardada, para se saber que foi partilhada. */ consulta: string | null }) {
  const { conta } = useConta(), comQuem = useComQuem();
  // O PDF e o link levam o número da consulta. O servidor só o põe se as contas forem as que lá estão guardadas.
  const daConsulta = pedido.consulta || !consulta ? pedido : { ...pedido, consulta };
  const { abrir, pedido: escolhido, ...janela } = usePartilha(daConsulta, consulta, comQuem);
  const pdf = usePdf({ pedido: daConsulta }), pdfEscolhido = usePdf({ pedido: escolhido });
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 items-start gap-3 sm:flex">
        <VerPdf corpo={{ pedido: daConsulta }} />
        <BotaoPdf {...pdf} rotulo="Descarregar" />
        <Button className="col-span-2 h-11 gap-2 px-4 text-base" onClick={abrir}><Share2 aria-hidden className="size-5" />Partilhar</Button>
        <JanelaPartilha {...janela} modos={MODOS} destinos={destinosDe(comQuem)} pessoas={<EnviarParaChat consulta={consulta} comContas={!janela.temContas || janela.modo === "tudo"} />} pdf={<BotaoPdf {...pdfEscolhido} rotulo={janela.modo === "mercado" ? "Descarregar PDF sem as contas" : "Descarregar PDF"} />} />
      </div>
      {/* Uma consulta já feita só se está a ver: o email dela já seguiu nesse dia. */}
      {conta && !pedido.consulta && <p className="flex items-start gap-1.5 text-sm text-muted-foreground"><Mail aria-hidden className="mt-0.5 size-4 shrink-0" /><span className="min-w-0 wrap-anywhere">O PDF também segue para {conta.email}</span></p>}
    </div>
  );
}

/** Na página de uma proposta: o cliente já está a ver o que o PDF tem. */
export const PdfProposta = ({ codigo }: { codigo: string }) => <BotaoPdf {...usePdf({ proposta: codigo })} />;
/** Na página de um link, o PDF é o do dia em que foi partilhado. */
export const PdfPartilhado = ({ codigo }: { codigo: string }) => (
  <div className="grid grid-cols-2 items-start gap-3 sm:flex"><VerPdf corpo={{ codigo }} /><BotaoPdf {...usePdf({ codigo })} rotulo="Descarregar" /></div>
);
