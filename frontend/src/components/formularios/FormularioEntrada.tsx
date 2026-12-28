import { KeyRound, Mail } from "lucide-react";
import { cn } from "cn";
import Link from "next/link";
import { useEffect, useId, useRef } from "react";
import { Campo } from "@/components/campos/Campo";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface Props { email: string; erro?: string; falhas: number; aPedir: boolean; alterar: (valor: string) => void; conferir: () => void; entrar: () => void }

export function FormularioEntrada({ email, erro, falhas, aPedir, alterar, conferir, entrar }: Props) {
  const id = useId();
  const campo = useRef<HTMLInputElement>(null);
  useEffect(() => { if (falhas) campo.current?.focus(); }, [falhas]);
  return (
    <>
      <form noValidate className="mt-8 flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); entrar(); }}>
        <Campo id={id} rotulo="Email" erro={erro}>
          <div className="relative">
            <Mail aria-hidden className="pointer-events-none absolute inset-y-0 left-3.5 my-auto size-5 text-muted-foreground" />
            <Input ref={campo} id={id} type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="nome@exemplo.pt" className="h-13 pr-3 pl-11 text-lg" value={email} onChange={(e) => alterar(e.target.value)} onBlur={conferir}
              aria-invalid={Boolean(erro)} aria-describedby={erro ? `${id}-nota` : undefined} />
          </div>
        </Campo>
        <Button type="submit" className="h-13 gap-2.5 text-lg" disabled={aPedir}><KeyRound aria-hidden className="size-5" />{aPedir ? "A enviar…" : "Enviar código"}</Button>
      </form>
      <Link href="/recuperar" className={cn(buttonVariants({ variant: "ghost" }), "mt-2 -ml-3 h-12 px-3 text-base text-primary")}>Não consegue iniciar sessão?</Link>
      <div className="mt-4 border-t pt-6">
        <p className="mb-3 font-heading text-lg font-semibold">Ainda não tem conta?</p>
        <Link href="/criar-conta" className={cn(buttonVariants({ variant: "outline" }), "h-13 w-full border-primary/50 bg-card text-primary hover:border-primary hover:bg-secondary hover:text-primary text-lg")}>Criar conta</Link>
      </div>
    </>
  );
}
