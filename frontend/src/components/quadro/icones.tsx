import { ArrowRightLeft, BadgeCheck, Ban, CheckCheck, CircleX, ClipboardCheck, FileText, Handshake, PenLine } from "lucide-react";
import type { ReactNode } from "react";
import type { Acao } from "@/types/processo.types";

export const ICONES_ACAO: Record<Acao, ReactNode> = { pedir: <ClipboardCheck aria-hidden />, aceitar: <CheckCheck aria-hidden />, aprovar: <BadgeCheck aria-hidden />, devolver: <PenLine aria-hidden />, recusar: <Ban aria-hidden />, propor: <FileText aria-hidden />, fechar: <Handshake aria-hidden />, perder: <CircleX aria-hidden />, mover: <ArrowRightLeft aria-hidden /> };
/** As que fecham a consulta sem negócio aparecem a vermelho. */
export const PERIGO: Acao[] = ["recusar", "perder"];
