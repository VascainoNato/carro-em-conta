import { CampoIva } from "@/components/CampoIva";
import { ListaCampos } from "@/components/ListaCampos";
import { FormularioAtual, type LojaFormulario } from "@/stores/formulario.store";
import { mudarSimulador, useSimuladorStore } from "@/stores/simulador.store";
import type { CampoFormulario } from "@/types/ecra.types";

interface Props { loja: LojaFormulario; campos: CampoFormulario[]; mostrarIva: boolean }

export function FormularioSimulacao({ loja, campos, mostrarIva }: Props) {
  const iva = useSimuladorStore((s) => s.iva);
  return (
    <div className="flex flex-col gap-4">
      <div className="grid items-start gap-4 sm:grid-cols-2"><FormularioAtual value={loja}><ListaCampos campos={campos} /></FormularioAtual></div>
      {mostrarIva && <CampoIva valor={iva} mudar={(valor) => mudarSimulador({ iva: valor })} />}
    </div>
  );
}
