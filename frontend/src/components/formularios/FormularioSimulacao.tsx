import { CampoIva, CampoLucro } from "@/components/campos/CampoVisto";
import { ListaCampos } from "@/components/campos/ListaCampos";
import { FormularioAtual, type LojaFormulario } from "@/stores/formulario.store";
import { mudarSimulador, useSimuladorStore } from "@/stores/simulador.store";
import type { CampoFormulario } from "@/types/ecra.types";

interface Props { loja: LojaFormulario; campos: CampoFormulario[]; mostrarIva: boolean; mostrarLucro: boolean }

export function FormularioSimulacao({ loja, campos, mostrarIva, mostrarLucro }: Props) {
  const iva = useSimuladorStore((s) => s.iva), comLucro = useSimuladorStore((s) => s.comLucro);
  return (
    <div className="flex flex-col gap-4">
      {mostrarLucro && <CampoLucro valor={comLucro} mudar={(valor) => mudarSimulador({ comLucro: valor })} />}
      <div className="grid items-start gap-4 sm:grid-cols-2"><FormularioAtual value={loja}><ListaCampos campos={campos} /></FormularioAtual></div>
      {mostrarIva && <CampoIva valor={iva} mudar={(valor) => mudarSimulador({ iva: valor })} />}
    </div>
  );
}
