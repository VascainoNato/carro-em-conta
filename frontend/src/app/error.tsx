"use client";

import { EcraErro } from "@/components/ecras/EcraErro";
import { referenciaDe } from "@/hooks/useErro";

/** Uma página que falhou ao aparecer. O cabeçalho continua no sítio. */
export default function Erro({ error, retry }: { error: unknown; retry: () => void }) {
  return <EcraErro referencia={referenciaDe(error) ?? (error as { digest?: string } | null)?.digest} tentar={retry} />;
}
