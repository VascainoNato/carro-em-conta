"use client";

import { ErroNaPagina } from "@/components/ecras/ErroNaPagina";
import { referenciaDe } from "@/hooks/useErro";

/** Uma página que falhou ao aparecer. O cabeçalho continua no sítio. */
export default function Erro({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErroNaPagina referencia={referenciaDe(error) ?? (error as { digest?: string } | null)?.digest} tentar={retry} />;
}
