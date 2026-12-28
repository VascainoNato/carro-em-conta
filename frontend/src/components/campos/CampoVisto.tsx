interface Props { rotulo: string; /** O que muda quando se tira ou põe o visto. */ ajuda?: string; valor: boolean; mudar: (valor: boolean) => void }

/** Uma escolha de sim ou não. O texto todo é clicável. */
export function CampoVisto({ rotulo, ajuda, valor, mudar }: Props) {
  return (
    <label className="flex min-h-11 w-fit cursor-pointer items-center gap-3">
      <input type="checkbox" className="size-5 shrink-0 cursor-pointer accent-primary" checked={valor} onChange={(e) => mudar(e.target.checked)} />
      <span>{rotulo}{ajuda && <span className="block text-sm text-muted-foreground">{ajuda}</span>}</span>
    </label>
  );
}

export const CampoIva = (p: Pick<Props, "valor" | "mudar">) => <CampoVisto rotulo="Incluir IVA sobre a margem (23%)" {...p} />;
/** Nem todos os carros são para revender. Sem o visto, só se compara o preço com o mercado. */
export const CampoLucro = (p: Pick<Props, "valor" | "mudar">) => <CampoVisto rotulo="Vou comprar para revender com lucro" ajuda={p.valor ? "Se o carro for para si, retire o visto." : "Só comparamos o preço com o mercado."} {...p} />;
