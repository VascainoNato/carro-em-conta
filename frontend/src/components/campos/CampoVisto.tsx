import { Interruptor } from "@/components/campos/Interruptor";

interface Props { rotulo: string; /** O que muda ao ligar ou desligar. */ ajuda?: string; valor: boolean; mudar: (valor: boolean) => void }

/** Uma escolha de sim ou não. O texto todo é clicável. */
export function CampoVisto({ rotulo, ajuda, valor, mudar }: Props) {
  return (
    <label className="flex min-h-11 w-fit cursor-pointer items-center gap-3">
      <Interruptor ligado={valor} mudar={mudar} />
      <span>{rotulo}{ajuda && <span className="block text-sm text-muted-foreground">{ajuda}</span>}</span>
    </label>
  );
}

export const CampoIva = (p: Pick<Props, "valor" | "mudar">) => <CampoVisto rotulo="Incluir IVA sobre a margem (23%)" {...p} />;
/** Nem todos os carros são para revender. Desligado, só se compara o preço com o mercado. */
export const CampoLucro = (p: Pick<Props, "valor" | "mudar">) => <CampoVisto rotulo="Vou comprar para revender com lucro" ajuda={p.valor ? "Se o veículo for para si, desligue esta opção." : "Só comparamos o preço com o mercado."} {...p} />;
