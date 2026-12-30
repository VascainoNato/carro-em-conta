import { CalendarClock, Check } from "lucide-react";
import { BotoesJanela } from "@/components/base/BotoesJanela";
import { Janela } from "@/components/base/Janela";
import { ListaValores } from "@/components/base/ListaValores";
import { PlacaAcao } from "@/components/base/PlacaAcao";
import { ListaCampos } from "@/components/campos/ListaCampos";
import { Button } from "@/components/ui/button";
import { useLembretes } from "@/hooks/useLembretes";
import { FormularioAtual } from "@/stores/formulario.store";
import type { VistaViaturaAberta } from "@/types/garagem.types";

/** Os próximos prazos de um carro. Quem não os pode mudar só vê os que existem. */
export function Lembretes({ prazos, mudar }: { prazos: VistaViaturaAberta["prazos"]; mudar: (() => void) | null }) {
  if (!prazos || (!prazos.length && !mudar)) return null;
  return (
    <section aria-labelledby="lembretes" className="border-t pt-4">
      <h3 id="lembretes" className="font-heading text-lg font-semibold">Lembretes</h3>
      {prazos.length ? <ListaValores linhas={prazos} /> : <p className="mt-1 text-muted-foreground">IUC, inspeção e seguro: avisamos antes de cada prazo, no site e por email.</p>}
      {mudar && <Button variant="outline" className="mt-3 h-11 gap-2 px-4 text-base max-sm:w-full" onClick={mudar}><CalendarClock aria-hidden className="size-5" />{prazos.length ? "Alterar lembretes" : "Escolher lembretes"}</Button>}
    </section>
  );
}

/** Cada campo vazio é um lembrete desligado. */
export function JanelaLembretes() {
  const j = useLembretes();
  return (
    <Janela aberta={j.aberta} fechar={j.fechar} titulo="Lembretes" texto="Avisamos 30 e 7 dias antes, no site e por email. No seguro, também 45 dias antes. Deixe vazio o que não quiser.">
      <form noValidate className="flex flex-col gap-6" onSubmit={(e) => { e.preventDefault(); j.submeter(); }}>
        {j.pronto ? <FormularioAtual value={j.loja}><div className="grid items-start gap-x-4 gap-y-5 sm:grid-cols-2"><ListaCampos campos={j.campos} /></div></FormularioAtual> : !j.erro && <p role="status" className="text-muted-foreground">A carregar…</p>}
        {j.erro && <p role="alert" className="text-destructive">{j.erro}</p>}
        <BotoesJanela>
          <Button variant="discreto" className="h-11 px-5 text-base" onClick={j.fechar} disabled={j.aEnviar}>Voltar</Button>
          <PlacaAcao submeter icone={<Check aria-hidden />} desativado={!j.pronto || j.aEnviar}>{j.aEnviar ? "A guardar…" : "Guardar"}</PlacaAcao>
        </BotoesJanela>
      </form>
    </Janela>
  );
}
