import { Check, Copy, ExternalLink, Send } from "lucide-react";
import { BotoesJanela } from "@/components/base/BotoesJanela";
import { Janela } from "@/components/base/Janela";
import { PlacaAcao } from "@/components/base/PlacaAcao";
import { ListaCampos } from "@/components/campos/ListaCampos";
import { APreco } from "@/components/quadro/APreco";
import { Button } from "@/components/ui/button";
import { useJanelaProposta } from "@/hooks/useProposta";
import { FormularioAtual } from "@/stores/formulario.store";

/** Prepara a proposta e, depois de criada, dá o link. */
export function JanelaProposta({ consulta }: { consulta: string }) {
  const j = useJanelaProposta(consulta);
  return (
    <Janela aberta={j.aberta} fechar={j.fechar} titulo={j.criada ? "Proposta criada" : "Proposta ao cliente"} texto={j.carro}>
      {j.criada ? (
        <div className="flex flex-col gap-4">
          <p role="status">{j.criada.texto}</p>
          <p className="rounded-lg border bg-muted px-3 py-2.5 wrap-anywhere">{j.criada.url}</p>
          <div className="flex flex-wrap gap-3">
            <PlacaAcao icone={j.criada.copiado ? <Check aria-hidden /> : <Copy aria-hidden />} aoCarregar={j.criada.copiar}><span aria-live="polite">{j.criada.copiado ? "Link copiado" : "Copiar link"}</span></PlacaAcao>
            <a href={j.criada.url} target="_blank" rel="noopener noreferrer" className="foco flex min-h-11 items-center gap-2 rounded-lg px-3 font-medium text-primary hover:underline"><ExternalLink aria-hidden className="size-5" />Ver como o cliente vê</a>
          </div>
        </div>
      ) : (
        <form noValidate className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); j.submeter(); }}>
          <FormularioAtual value={j.loja}><ListaCampos campos={j.campos} /></FormularioAtual>
          {j.precos && <div><p className="mb-2 text-sm text-muted-foreground">Só para a loja:</p><APreco precos={j.precos} /></div>}
          <FormularioAtual value={j.loja}><ListaCampos campos={j.resto} /></FormularioAtual>
          <p className="text-sm text-muted-foreground">O cliente vê o carro, o preço, a validade, a mensagem, o nome da loja e o nome e email de quem fez a consulta. As contas da loja ficam só para a equipa.</p>
          {j.erro && <p role="alert" className="text-destructive">{j.erro}</p>}
          <BotoesJanela>
            <Button variant="discreto" className="h-11 px-5 text-base" onClick={j.fechar}>Voltar</Button>
            <PlacaAcao submeter icone={<Send aria-hidden />} desativado={j.aEnviar}>{j.aEnviar ? "A criar…" : j.comEmail ? "Criar e enviar" : "Criar proposta"}</PlacaAcao>
          </BotoesJanela>
        </form>
      )}
    </Janela>
  );
}
