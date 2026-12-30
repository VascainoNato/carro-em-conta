import { BotoesJanela } from "@/components/base/BotoesJanela";
import { Janela } from "@/components/base/Janela";
import { Button } from "@/components/ui/button";
import { useEncerrar } from "@/hooks/useSolicitacoes";

export function EncerrarSolicitacao() {
  const { aberta, nome, negocio, aEncerrar, erro, encerrar, fechar } = useEncerrar();
  return (
    <Janela aberta={aberta} fechar={fechar} titulo={negocio ? "Quer encerrar a solicitação aos outros stands?" : "Encerrar a solicitação?"} texto={`${negocio ? "O negócio está feito e a conversa com este stand continua aberta. Se encerrar, os outros" : "Os"} stands deixam de ver o pedido de ${nome} e o seu contacto, e os que estavam a tratar dele são avisados. Não é possível reabri-lo, mas pode fazer outro.`}>
      {erro && <p role="alert" className="mb-4 text-destructive">{erro}</p>}
      <BotoesJanela>
        <Button variant="discreto" className="h-11 px-5 text-base" onClick={fechar} disabled={aEncerrar}>{negocio ? "Manter aberta" : "Voltar"}</Button>
        <Button variant="perigo" className="h-11 px-5 text-base" onClick={encerrar} disabled={aEncerrar}>{aEncerrar ? "A encerrar…" : "Encerrar"}</Button>
      </BotoesJanela>
    </Janela>
  );
}
