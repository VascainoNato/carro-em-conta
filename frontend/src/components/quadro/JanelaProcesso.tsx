import { ChevronRight } from "lucide-react";
import { BotoesJanela } from "@/components/base/BotoesJanela";
import { Janela } from "@/components/base/Janela";
import { PlacaAcao } from "@/components/base/PlacaAcao";
import { SinalAviso } from "@/components/base/SinalAviso";
import { CampoIva } from "@/components/campos/CampoVisto";
import { ListaCampos } from "@/components/campos/ListaCampos";
import { APreco } from "@/components/quadro/APreco";
import { Mudancas } from "@/components/quadro/Mudancas";
import { PontosAlterar } from "@/components/quadro/PontosAlterar";
import { ICONES_ACAO } from "@/components/quadro/icones";
import { Veredicto } from "@/components/resultado/Veredicto";
import { Button } from "@/components/ui/button";
import { useJanelaProcesso } from "@/hooks/useJanelaProcesso";
import { SINAIS_ACAO } from "@/lib/processos";
import { FormularioAtual } from "@/stores/formulario.store";

/** Pede o que falta para mudar uma consulta de estado: a mensagem, as contas corrigidas, o preço final ou o motivo. */
export function JanelaProcesso() {
  const j = useJanelaProcesso();
  return (
    <Janela aberta={j.aberta} fechar={j.fechar} titulo={j.titulo} texto={j.carro ?? "A carregar a consulta…"}>
      {j.opcoes && (
        <ul className="flex flex-col gap-2">
          {j.opcoes.map((o) => (
            <li key={o.chave}>
              <button type="button" onClick={o.escolher} className="foco group flex min-h-16 w-full cursor-pointer items-center gap-3 rounded-xl border bg-card p-3 text-left transition-colors hover:border-primary hover:bg-secondary/60">
                <SinalAviso sinal={SINAIS_ACAO[o.acao].sinal}>{ICONES_ACAO[o.acao]}</SinalAviso>
                <span className="min-w-0 flex-1"><strong className="block font-semibold wrap-anywhere">{o.nome}</strong><span className="block text-muted-foreground">{o.efeito}</span></span>
                <ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transform-none" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {!j.opcoes && <form noValidate className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); j.submeter(); }}>
        {j.pronto && <p className="text-muted-foreground">{j.textos?.texto}</p>}
        {j.indicado && <p>{j.indicado.quem} quer apresentar: <strong className="font-semibold tabular-nums">{j.indicado.preco}</strong></p>}
        {j.aceite && <Mudancas mudancas={j.aceite} />}
        <FormularioAtual value={j.loja}>
          {j.pontos && <PontosAlterar pontos={j.pontos.lista} erro={j.pontos.erro} marcar={j.pontos.marcar} />}
          <ListaCampos campos={j.campos} />
        </FormularioAtual>
        <APreco precos={j.precos} />
        {j.corrigir && (
          <details open={j.corrigir.aberto} className="border-t pt-2">
            <summary className="foco flex min-h-11 w-fit cursor-pointer items-center rounded-sm font-medium text-primary hover:underline">Corrigir as contas</summary>
            <div className="mt-2 flex flex-col gap-5">
              <FormularioAtual value={j.loja}><ListaCampos campos={j.corrigir.campos} /></FormularioAtual>
              {j.corrigir.iva && <CampoIva {...j.corrigir.iva} />}
            </div>
          </details>
        )}
        {j.resultado && (
          <div aria-live="polite" className="flex flex-wrap items-end justify-between gap-3 rounded-xl bg-secondary p-4">
            <p><span className="block text-sm text-muted-foreground">{j.resultado.rotulo}</span><strong className="font-heading text-2xl font-bold tracking-tight tabular-nums">{j.resultado.valor}</strong>{j.resultado.antes && <span className="ml-2 text-muted-foreground">antes: {j.resultado.antes}</span>}</p>
            {j.resultado.veredicto && <Veredicto {...j.resultado.veredicto} compacto />}
          </div>
        )}
        <FormularioAtual value={j.loja}><ListaCampos campos={j.nota} /></FormularioAtual>
        {j.erro && <p role="alert" className="text-destructive">{j.erro}</p>}
        <BotoesJanela>
          <Button variant="discreto" className="h-11 px-5 text-base" onClick={j.voltar}>Voltar</Button>
          <PlacaAcao submeter tom={j.acao && SINAIS_ACAO[j.acao].tom} icone={j.acao && ICONES_ACAO[j.acao]} desativado={!j.pronto || j.aEnviar}>{j.aEnviar ? "A guardar…" : j.textos?.botao}</PlacaAcao>
        </BotoesJanela>
      </form>}
    </Janela>
  );
}
