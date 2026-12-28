import { BotoesJanela } from "@/components/base/BotoesJanela";
import { Janela } from "@/components/base/Janela";
import { Button } from "@/components/ui/button";

interface Props { /** Null enquanto não há nada para confirmar. */ texto: string | null; continuar: () => void; alterar: () => void; fechar: () => void }

/** O Next mantém escondidas as páginas anteriores: só serve o campo que se vê. */
const campoDoAno = () => [...document.querySelectorAll<HTMLElement>("[data-intervalo=ano] input")].find((x) => x.offsetParent !== null) ?? true;

/** Aparece antes de pesquisar um intervalo de anos tão largo que o preço pode enganar. */
export function ConfirmarIntervalo({ texto, continuar, alterar, fechar }: Props) {
  return (
    <Janela aberta={texto !== null} titulo="O intervalo de anos é muito largo" texto={texto} fechar={fechar} focoFinal={campoDoAno}>
      <BotoesJanela>
        <Button variant="discreto" className="h-12 px-5 text-base" onClick={alterar}>Alterar o intervalo</Button>
        <Button className="h-12 px-6 text-base" onClick={continuar}>Continuar</Button>
      </BotoesJanela>
    </Janela>
  );
}
