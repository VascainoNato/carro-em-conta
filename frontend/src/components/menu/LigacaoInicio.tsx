"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useInicio } from "@/hooks/useConta";

/** Para o início. Com sessão é o painel, porque a página inicial termina a sessão (ver useSaida.ts). */
export const LigacaoInicio = ({ className, children }: { className?: string; children: ReactNode }) => <Link href={useInicio()} className={className}>{children}</Link>;
