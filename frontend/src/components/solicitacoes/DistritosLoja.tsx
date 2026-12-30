import { BotoesJanela } from "@/components/base/BotoesJanela";
import { Janela } from "@/components/base/Janela";
import { EscolhaVarios } from "@/components/campos/EscolhaVarios";
import { Button } from "@/components/ui/button";
import { useDistritosLoja } from "@/hooks/usePedidos";

export function DistritosLoja({ zonas }: { zonas: string[] }) {
  const d = useDistritosLoja(zonas);
  return (
    <Janela aberta={d.aberta} fechar={d.fechar} titulo="Distritos que atendo" texto="A loja recebe os pedidos de quem procura stands nestes distritos. Vale para o mapa e para os avisos.">
      <form className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); d.guardar(); }}>
        <EscolhaVarios legenda="Distritos" opcoes={d.opcoes} valores={d.escolhidos} alternar={d.alternar} />
        {!d.escolhidos.length && <p role="status" className="font-medium">Escolha pelo menos um distrito.</p>}
        {d.erro && <p role="alert" className="text-destructive">{d.erro}</p>}
        <BotoesJanela>
          <Button type="button" variant="discreto" className="h-11 px-5 text-base" onClick={d.fechar} disabled={d.aGuardar}>Cancelar</Button>
          <Button type="submit" className="h-11 px-5 text-base" disabled={!d.podeGuardar}>{d.aGuardar ? "A guardar…" : "Guardar"}</Button>
        </BotoesJanela>
      </form>
    </Janela>
  );
}
