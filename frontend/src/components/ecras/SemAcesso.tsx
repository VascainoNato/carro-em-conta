import { cn } from "cn";
import Link from "next/link";
import { EcraErro } from "@/components/ecras/EcraErro";
import { IconePainel } from "@/components/base/IconesFerramenta";
import { buttonVariants } from "@/components/ui/button";

export const BotaoPainel = () => <Link href="/painel" data-voltar="fixo" className={cn(buttonVariants(), "h-13 gap-2.5 text-lg [--detalhe-icone:currentColor]")}><IconePainel className="size-5" />Voltar ao painel</Link>;
/** Para quem abre o endereço de uma página ou de uma consulta que não pode ver. Igual em todo o lado. */
export const SemAcesso = ({ titulo = "Não tem acesso a esta página", texto, voltar = "/painel" }: { titulo?: string; texto: string; voltar?: string }) => (
  <EcraErro titulo={titulo} texto={texto} voltar={voltar} acao={<BotaoPainel />} />
);
