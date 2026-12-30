import type { ComponentProps, ReactNode } from "react";
import Link from "next/link";
import { Acoes, type Acao } from "@/components/base/Acoes";
import { EtiquetaConsulta } from "@/components/consultas/SeloConsulta";
import type { TipoConsulta } from "@/types/consulta.types";

interface Props extends Omit<ComponentProps<"li">, "children"> {
  tipo: TipoConsulta; numero: string; titulo: string; /** Para onde leva o cartão inteiro. */ href: string; /** Sem nenhuma, não há menu. */ acoes: Acao[]; /** Como o menu se apresenta a quem não o vê. */ nomeAcoes: string; ocupado?: boolean;
  /** No fundo, à esquerda e à direita. */ rodape: [ReactNode, ReactNode]; children: ReactNode;
}

/** O cartão de um quadro, igual para a loja e para o particular: o cartão abre-se, e o que se pode fazer está nos três pontos. */
export function BaseCartao({ tipo, numero, titulo, href, acoes, nomeAcoes, ocupado, rodape, children, className = "", ...resto }: Props) {
  return (
    <li {...resto} className={`group relative rounded-xl border bg-card p-4 shadow-xs transition-shadow hover:shadow-md ${className}`}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground"><EtiquetaConsulta tipo={tipo} compacta /><span className="whitespace-nowrap">{numero}</span></p>
          <h3 className="mt-1 leading-snug font-semibold tracking-tight wrap-anywhere"><Link href={href} draggable={false} className="foco rounded-sm after:absolute after:inset-0 after:rounded-xl">{titulo}</Link></h3>
        </div>
        {acoes.length > 0 && <div className="relative z-1 -mt-2 -mr-2"><Acoes nome={nomeAcoes} ocupado={ocupado} acoes={acoes} /></div>}
      </div>
      {children}
      <p className="mt-3 flex justify-between gap-3 border-t pt-2.5 text-sm text-muted-foreground"><span className="min-w-0 truncate">{rodape[0]}</span><span className="shrink-0">{rodape[1]}</span></p>
    </li>
  );
}
