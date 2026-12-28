import { House, RotateCw } from "lucide-react";
import { cn } from "cn";
import type { ReactNode } from "react";
import { CenaPane } from "@/components/cenas/CenaPane";
import { VoltarNaCena } from "@/components/base/PlacaDirecao";
import { SemMenu } from "@/components/menu/SemMenu";
import { Button, buttonVariants } from "@/components/ui/button";

interface Props { titulo?: ReactNode; texto?: string; referencia?: string | null; /** Sem isto, só se pode sair. */ tentar?: () => void; /** O botão principal, quando não é "Tentar de novo". */ acao?: ReactNode; /** Dentro do painel: ocupa o ecrã todo, sem o menu lateral, e a placa "Voltar" fica no lugar do botão para o início. */ voltar?: string; /** Ao carregar na placa. */ aoVoltar?: () => void; /** Já está por cima de tudo: não é preciso esconder o menu. */ porCima?: boolean; /** Com sessão é o painel (ver useInicio). Quem a usa é que sabe, porque este ecrã não depende de dados. */ inicio?: string }

const CONTORNO = "border-primary/50 bg-card text-primary hover:border-primary hover:bg-secondary hover:text-primary";

/** O ecrã de quando não se pode mostrar o que a pessoa pediu. Não depende de dados: tem de aparecer mesmo com a API em baixo. */
export function EcraErro({ titulo = "Ocorreu um erro", texto = "O problema é nosso. Tente novamente; se persistir, volte dentro de alguns minutos.", referencia, tentar, acao, voltar, aoVoltar, porCima, inicio = "/" }: Props) {
  const segunda = !!tentar || !!acao, saida = cn(buttonVariants({ variant: segunda ? "outline" : "default" }), "h-13 gap-2.5 text-lg", segunda && CONTORNO);
  return (
    <div className="ecra-erro grid flex-1 max-lg:grid-rows-[auto_1fr] lg:min-h-[36rem] lg:grid-cols-2">
      <div className="relative flex flex-col">
        <CenaPane />
        {voltar && <>{!porCima && <SemMenu />}<VoltarNaCena href={voltar} aoTocar={() => { aoVoltar?.(); /* Sem outra página para onde ir, tenta esta outra vez. */ if (location.pathname === voltar) tentar?.(); }} /></>}
      </div>
      <div className="flex flex-col justify-center px-4 py-8 sm:px-6 lg:px-16">
        <div className="sobre-estrada mx-auto w-full max-w-md">
          <h1 className="text-3xl font-bold tracking-tight text-balance md:text-4xl">{titulo}</h1>
          <p className="mt-3 text-lg text-muted-foreground">{texto}</p>
          <div className="mt-7 flex flex-col gap-3">
            {tentar && <Button className="h-13 gap-2.5 text-lg" onClick={tentar}><RotateCw aria-hidden className="size-5" />Tentar novamente</Button>}
            {acao}
            {/* Uma ligação normal, para o site recomeçar do zero. */}
            {!voltar && <a href={inicio} target="_self" className={saida}><House aria-hidden className="size-5" />{inicio === "/" ? "Ir para o início" : "Ir para o painel"}</a>}
          </div>
          {referencia && <p className="mt-6 text-sm wrap-anywhere text-muted-foreground">Referência do erro: {referencia}</p>}
        </div>
      </div>
    </div>
  );
}
