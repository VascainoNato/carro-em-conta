import { IconeSair } from "@/components/base/IconesFerramenta";
import { ListaValores } from "@/components/base/ListaValores";
import { Button } from "@/components/ui/button";
import { useConta } from "@/hooks/useConta";
import { estiloPagina } from "@/lib/cores";
import { pedirSaida } from "@/stores/saida.store";

/** Os dados de quem já tem sessão e o botão para sair. */
export function ContaAberta() {
  const { linhas } = useConta();
  return (
    <div className="mt-6">
      <div className="border-y [&_dd]:wrap-anywhere"><ListaValores linhas={linhas} /></div>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button variant="outline" className="h-12 px-5 text-base" onClick={pedirSaida}><IconeSair style={estiloPagina("sair")} />Terminar sessão</Button>
      </div>
    </div>
  );
}
