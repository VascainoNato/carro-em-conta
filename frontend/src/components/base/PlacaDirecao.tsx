import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";

interface Props {
  href: string; texto: string;
  /** Para trás, a seta fica à esquerda e a ligação volta à página de onde a pessoa veio (ver useViagem.ts); com "fixo", vai sempre para o href. */
  voltar?: boolean | "fixo";
  atual?: boolean; /** Ocupa a largura toda, como no menu do telemóvel. */ larga?: boolean; aoTocar?: () => void;
}
const SETA = "size-4 transition-transform duration-200 motion-reduce:transform-none";

/** O "Voltar" no canto de cima, à esquerda: por cima da cena, ou ao lado do conteúdo. */
export const VoltarNaCena = ({ href, fixo, aoTocar }: { href: string; /** Vai sempre para o href. */ fixo?: boolean; aoTocar?: () => void }) => <div className="absolute top-3 left-4 sm:left-6 lg:top-6 lg:left-8"><PlacaDirecao href={href} texto="Voltar" voltar={fixo ? "fixo" : true} aoTocar={aoTocar} /></div>;

/** Um sinal de direção: azul, com o filete branco e a seta para onde se segue. */
export function PlacaDirecao({ href, texto, voltar, atual, larga, aoTocar }: Props) {
  return (
    <Link href={href} onClick={aoTocar} data-voltar={voltar} aria-current={atual ? "page" : undefined}
      className="foco group flex min-h-11 items-center rounded-lg font-heading font-bold text-primary-foreground aria-[current=page]:text-primary">
      <span className="flex-1 rounded-lg bg-primary p-[3px] shadow-sm transition duration-200 group-hover:-translate-y-0.5 group-hover:shadow-md group-hover:shadow-primary/35 group-active:translate-y-0 group-active:shadow-none group-aria-[current=page]:bg-card group-aria-[current=page]:shadow-none group-aria-[current=page]:ring-2 group-aria-[current=page]:ring-primary group-aria-[current=page]:ring-inset motion-reduce:transform-none">
        <span className={`flex items-center justify-center gap-2 rounded-[0.4rem] border-2 border-white px-3 group-aria-[current=page]:border-transparent ${larga ? "py-2 text-lg" : "py-0.5"}`}>
          {voltar && <ArrowLeft aria-hidden strokeWidth={3} className={`${SETA} group-hover:-translate-x-1`} />}
          {texto}
          {!voltar && <ArrowRight aria-hidden strokeWidth={3} className={`${SETA} group-hover:translate-x-1`} />}
        </span>
      </span>
    </Link>
  );
}
