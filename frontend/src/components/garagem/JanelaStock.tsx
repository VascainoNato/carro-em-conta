import { Check, Info, Upload } from "lucide-react";
import { useId, useRef } from "react";
import { Janela } from "@/components/base/Janela";
import { PlacaAcao } from "@/components/base/PlacaAcao";
import { SinalAviso } from "@/components/base/SinalAviso";
import { useStock } from "@/hooks/useGaragem";

const ICONES = { informacao: <Info />, perigo: <strong className="font-heading text-2xl leading-none">!</strong>, livre: <Check />, obrigacao: null, proibicao: null };

/** Enviar o ficheiro do stock e ver em que ponto estão os que já seguiram. */
export function JanelaStock() {
  const { aberta, envios, aEnviar, enviado, erro, enviar, fechar } = useStock(), campo = useRef<HTMLInputElement>(null), id = useId();
  return (
    <Janela aberta={aberta} fechar={fechar} titulo="Enviar o ficheiro do stock" texto="A equipa do TabelAuto trata o ficheiro e coloca os veículos na garagem da loja.">
      <div className="flex flex-col gap-5">
        <div>
          <input ref={campo} id={id} type="file" aria-label="Ficheiro do stock" tabIndex={-1} accept=".xlsx,.csv,.zip" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) enviar(f); }} />
          <PlacaAcao largo icone={<Upload aria-hidden />} desativado={aEnviar} aoCarregar={() => campo.current?.click()}>{aEnviar ? "A enviar…" : "Escolher ficheiro"}</PlacaAcao>
          <p className="mt-3 text-sm text-muted-foreground">XLSX, CSV ou ZIP, até 4 MB. Segue por email e não fica guardado no site. Retire os dados de clientes antes de o enviar.</p>
        </div>
        <p role="status" className={enviado && !erro ? "flex items-center gap-2 font-medium wrap-anywhere" : "sr-only"}>{enviado && !erro && <><Check aria-hidden className="size-5 shrink-0 text-bom" />{enviado} foi enviado. Avisamos quando mudar de estado.</>}</p>
        {erro && <p role="alert" className="text-destructive">{erro}</p>}
        {envios.length > 0 && (
          <section aria-labelledby={`${id}-lista`} className="border-t pt-4">
            <h3 id={`${id}-lista`} className="font-heading text-lg font-semibold">Ficheiros enviados</h3>
            <ul className="divide-y">
              {envios.map((e) => <li key={e.id} className="flex items-center gap-3 py-3"><SinalAviso sinal={e.sinal}>{ICONES[e.sinal]}</SinalAviso><div className="min-w-0"><p className="font-semibold wrap-anywhere">{e.nome}</p><p className="text-sm text-muted-foreground"><strong className="font-medium text-foreground">{e.estado}</strong> · {e.detalhe}</p></div></li>)}
            </ul>
          </section>
        )}
      </div>
    </Janela>
  );
}
