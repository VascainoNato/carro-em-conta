"use client";

import { usePathname } from "next/navigation";
import { EcraErro } from "@/components/ecras/EcraErro";
import { BotaoPainel } from "@/components/ecras/SemAcesso";
import { PAINEL, useInicio } from "@/hooks/useConta";

type Props = Pick<Parameters<typeof EcraErro>[0], "titulo" | "texto" | "referencia" | "tentar">;

/** O ecrã de erro de uma página. Com sessão, ou dentro do painel, ocupa o ecrã todo, sem o menu lateral, e volta-se pela placa. É este que as páginas usam, para nenhuma se esquecer. */
export function ErroNaPagina(props: Props) {
  const inicio = useInicio(), noPainel = usePathname()?.startsWith(PAINEL);
  const voltar = inicio === PAINEL || noPainel ? PAINEL : undefined;
  return <EcraErro {...props} inicio={inicio} voltar={voltar} acao={voltar && !props.tentar && <BotaoPainel />} />;
}
