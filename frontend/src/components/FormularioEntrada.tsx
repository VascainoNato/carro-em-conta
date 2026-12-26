import { KeyRound, Mail } from "lucide-react";
import { cn } from "cn";
import Link from "next/link";
import { useEffect, useId, useRef } from "react";
import { Campo } from "@/components/Campo";
import { CaixaSenha } from "@/components/CampoSenha";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface Props {
  email: string; senha: string; erro?: string; erroSenha?: string; /** O que a API respondeu ao tentar entrar. */ erroEntrar: string | null; falhas: number;
  aPedir: boolean; aEntrar: boolean;
  alterar: (valor: string) => void; escreverSenha: (valor: string) => void; conferir: () => void; entrar: () => void;
  comCodigo: () => void; esqueci: () => void;
}
const CONTORNO = "border-primary/50 bg-card text-primary hover:border-primary hover:bg-secondary hover:text-primary text-base";

export function FormularioEntrada({ email, senha, erro, erroSenha, erroEntrar, falhas, aPedir, aEntrar, alterar, escreverSenha, conferir, entrar, comCodigo, esqueci }: Props) {
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (falhas) form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(); }, [falhas]);
  const ocupado = aPedir || aEntrar;
  return (
    <>
      <form ref={form} noValidate className="mt-7 flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); entrar(); }}>
        <Campo id={id} rotulo="Email" erro={erro}>
          <div className="relative">
            <Mail aria-hidden className="pointer-events-none absolute inset-y-0 left-3.5 my-auto size-5 text-muted-foreground" />
            <Input id={id} type="email" autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="nome@exemplo.pt" className="h-12 pr-3 pl-11 text-base" value={email} onChange={(e) => alterar(e.target.value)} onBlur={conferir}
              aria-invalid={Boolean(erro)} aria-describedby={erro ? `${id}-nota` : undefined} />
          </div>
        </Campo>
        <div>
          <Campo id={`${id}-senha`} rotulo="Palavra-passe" erro={erroSenha}>
            <CaixaSenha id={`${id}-senha`} valor={senha} erro={Boolean(erroSenha ?? erroEntrar)} descricao={erroSenha ? `${id}-senha-nota` : erroEntrar ? `${id}-entrar` : undefined} autoComplete="current-password" className="h-12 text-base" escrever={escreverSenha} />
          </Campo>
          <button type="button" onClick={esqueci} disabled={ocupado} className="foco mt-1 -mb-2 min-h-11 cursor-pointer rounded-sm font-medium text-primary underline underline-offset-4 disabled:opacity-60">Esqueci-me da palavra-passe</button>
        </div>
        {erroEntrar && <p id={`${id}-entrar`} role="alert" className="font-medium text-destructive">{erroEntrar}</p>}
        <Button type="submit" className="h-13 gap-2.5 text-lg" disabled={ocupado}><KeyRound aria-hidden className="size-5" />{aEntrar ? "A entrar…" : "Entrar"}</Button>
        <Button type="button" variant="outline" className={`h-12 gap-2.5 ${CONTORNO}`} disabled={ocupado} onClick={comCodigo}><Mail aria-hidden className="size-5" />{aPedir ? "A enviar…" : "Entrar com um código por email"}</Button>
      </form>
      <Link href="/recuperar" className={cn(buttonVariants({ variant: "ghost" }), "mt-2 -ml-3 h-12 px-3 text-base text-primary")}>Não consigo entrar</Link>
      <div className="mt-3 border-t pt-5">
        <p className="mb-3 font-heading text-lg font-semibold">Ainda não tem conta?</p>
        <Link href="/criar-conta" className={cn(buttonVariants({ variant: "outline" }), "h-12 w-full", CONTORNO)}>Criar conta</Link>
      </div>
    </>
  );
}
