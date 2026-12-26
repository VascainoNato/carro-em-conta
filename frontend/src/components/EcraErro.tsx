import { House, RotateCw } from "lucide-react";
import { cn } from "cn";
import type { ReactNode } from "react";
import { CenaPane } from "@/components/CenaPane";
import { Button, buttonVariants } from "@/components/ui/button";

interface Props { titulo?: ReactNode; texto?: string; referencia?: string | null; /** Sem isto, só se pode ir para o início. */ tentar?: () => void }

/** O ecrã de quando algo corre mal sem ninguém esperar. Não depende de dados: tem de aparecer mesmo com a API em baixo. */
export function EcraErro({ titulo = "Tivemos uma avaria", texto = "O problema é nosso, não é seu. Tente de novo; se continuar, volte daqui a uns minutos.", referencia, tentar }: Props) {
  return (
    <div className="ecra-erro grid flex-1 bg-card max-lg:grid-rows-[auto_1fr] lg:min-h-[36rem] lg:grid-cols-2">
      <CenaPane />
      <div className="flex flex-col justify-center px-4 py-8 sm:px-6 lg:px-16">
        <div className="mx-auto w-full max-w-md">
          <h1 className="text-3xl font-bold tracking-tight text-balance md:text-4xl">{titulo}</h1>
          <p className="mt-3 text-lg text-muted-foreground">{texto}</p>
          <div className="mt-7 flex flex-col gap-3">
            {tentar && <Button className="h-13 gap-2.5 text-lg" onClick={tentar}><RotateCw aria-hidden className="size-5" />Tentar de novo</Button>}
            {/* Uma ligação normal, para o site recomeçar do zero. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" target="_self" className={cn(buttonVariants({ variant: tentar ? "outline" : "default" }), "h-13 gap-2.5 text-lg", tentar && "border-primary/50 bg-card text-primary hover:border-primary hover:bg-secondary hover:text-primary")}><House aria-hidden className="size-5" />Ir para o início</a>
          </div>
          {referencia && <p className="mt-6 text-sm wrap-anywhere text-muted-foreground">Referência do erro: {referencia}</p>}
        </div>
      </div>
    </div>
  );
}
