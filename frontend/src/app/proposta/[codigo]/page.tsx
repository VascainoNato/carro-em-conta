import type { Metadata } from "next";
import { Suspense } from "react";
import { FolhaProposta } from "@/components/proposta/FolhaProposta";
import { montarProposta } from "@/lib/vistaProposta";
import { lerProposta } from "@/servidor/relatorio";
import { PdfProposta } from "../../partilhar";
import { Inexistente } from "./inexistente";

interface Props { params: Promise<{ codigo: string }> }

/** Fora dos motores de busca, e sem dados do negócio na pré-visualização do link. */
export const metadata: Metadata = { title: "Proposta | TabelAuto", description: "Uma proposta de uma loja, com o veículo, o preço e a validade.", robots: { index: false, follow: false }, referrer: "no-referrer" };

async function Folha({ params }: Props) {
  const { codigo } = await params, p = await lerProposta(codigo);
  return p ? <FolhaProposta p={montarProposta(p)} codigo={codigo} pdf={<PdfProposta codigo={codigo} />} /> : <Inexistente />;
}

export default function PaginaProposta({ params }: Props) {
  return <Suspense fallback={<p role="status" className="contentor pt-10 text-lg text-muted-foreground">A carregar a proposta…</p>}><Folha params={params} /></Suspense>;
}
