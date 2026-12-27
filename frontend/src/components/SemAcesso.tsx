import { LayoutDashboard } from "lucide-react";
import { cn } from "cn";
import Link from "next/link";
import { EcraErro } from "@/components/EcraErro";
import { buttonVariants } from "@/components/ui/button";

/** Para quem abre o endereço de uma página ou de uma consulta que não pode ver. Igual em todo o lado. */
export const SemAcesso = ({ titulo = "Não tem acesso a esta página", texto, voltar = "/painel" }: { titulo?: string; texto: string; voltar?: string }) => (
  <EcraErro titulo={titulo} texto={texto} voltar={voltar} acao={<Link href="/painel" data-voltar="fixo" className={cn(buttonVariants(), "h-13 gap-2.5 text-lg")}><LayoutDashboard aria-hidden className="size-5" />Voltar ao painel</Link>} />
);
