import { CircleCheck } from "lucide-react";
import Link from "next/link";
import { cn } from "cn";
import { BotoesJanela } from "@/components/base/BotoesJanela";
import { Janela } from "@/components/base/Janela";
import { buttonVariants } from "@/components/ui/button";

const VANTAGENS = ["O resultado abre assim que confirmar o seu email", "A consulta fica no seu histórico", "Não precisa de palavra-passe: enviamos um código"];

/** Sem sessão, o último botão guarda a consulta e pede uma conta para mostrar o resultado. */
export function JanelaGuardada({ aberta, fechar, registo = "/criar-conta" }: { aberta: boolean; fechar: () => void; /** Já com o perfil escolhido, se se souber qual é. */ registo?: string }) {
  return (
    <Janela aberta={aberta} fechar={fechar} titulo="A sua consulta está guardada" texto="Para ver o resultado, crie uma conta ou inicie sessão.">
      <ul className="mb-6 flex flex-col gap-2">{VANTAGENS.map((v) => <li key={v} className="flex items-start gap-2"><CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-bom" />{v}</li>)}</ul>
      <BotoesJanela>
        <Link href="/entrar" className={cn(buttonVariants({ variant: "discreto" }), "h-12 px-5 text-base")}>Iniciar sessão</Link>
        <Link href={registo} className={cn(buttonVariants(), "h-12 px-6 text-base")}>Criar conta</Link>
      </BotoesJanela>
    </Janela>
  );
}
