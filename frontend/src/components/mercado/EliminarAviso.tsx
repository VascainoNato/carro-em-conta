import { BotoesJanela } from "@/components/base/BotoesJanela";
import { Janela } from "@/components/base/Janela";
import { Button } from "@/components/ui/button";
import { useEliminarAviso } from "@/hooks/useZona";

export function EliminarAviso() {
  const { aberta, nome, aEliminar, erro, eliminar, fechar } = useEliminarAviso();
  return (
    <Janela aberta={aberta} fechar={fechar} titulo="Eliminar o aviso?" texto={`Deixa de receber notificações de ${nome}.`}>
      {erro && <p role="alert" className="mb-4 text-destructive">{erro}</p>}
      <BotoesJanela>
        <Button variant="discreto" className="h-11 px-5 text-base" onClick={fechar} disabled={aEliminar}>Voltar</Button>
        <Button variant="perigo" className="h-11 px-5 text-base" onClick={eliminar} disabled={aEliminar}>{aEliminar ? "A eliminar…" : "Eliminar"}</Button>
      </BotoesJanela>
    </Janela>
  );
}
