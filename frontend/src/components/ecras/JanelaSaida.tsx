import { BotoesJanela } from "@/components/base/BotoesJanela";
import { Janela } from "@/components/base/Janela";
import { CenaGaragem } from "@/components/cenas/CenaGaragem";
import { Button } from "@/components/ui/button";
import { useConta } from "@/hooks/useConta";
import { useSaida } from "@/hooks/useSaida";

/** Confirma antes de terminar a sessão. Se a API falhar, o portão volta a abrir e a sessão continua. */
export function JanelaSaida() {
  const { aberta, fechada, terminar, cancelar, erro } = useSaida(), { placa } = useConta();
  return (
    <Janela aberta={aberta} fechar={cancelar} titulo="Fechar a garagem por hoje?" texto="Vai terminar a sessão. As suas consultas ficam guardadas.">
      <CenaGaragem placa={placa ?? "TabelAuto"} fechada={fechada} className="rounded-xl" />
      {erro && <p role="alert" className="mt-4 text-destructive">{erro}</p>}
      <div className="mt-5">
        <BotoesJanela>
          <Button variant="discreto" className="h-12 px-5 text-base" onClick={cancelar} disabled={fechada}>Cancelar</Button>
          <Button className="h-12 px-5 text-base" onClick={terminar} disabled={fechada}>{fechada ? "A terminar sessão…" : "Terminar sessão"}</Button>
        </BotoesJanela>
      </div>
    </Janela>
  );
}
