import { PenLine, Trash2 } from "lucide-react";
import { BotoesJanela } from "@/components/base/BotoesJanela";
import { Janela } from "@/components/base/Janela";
import { ListaValores } from "@/components/base/ListaValores";
import { PlacaAcao } from "@/components/base/PlacaAcao";
import { GraficoLinha } from "@/components/graficos/GraficoLinha";
import { PrecoGaragem } from "@/components/garagem/PrecoGaragem";
import { Lembretes } from "@/components/garagem/Lembretes";
import { AvisoTendencia, RelatorioViatura } from "@/components/garagem/SoParticular";
import { Button } from "@/components/ui/button";
import { useTirarViatura, useViaturaAberta } from "@/hooks/useGaragem";

/** Um carro da garagem: o preço de hoje, a evolução e, numa loja, as contas do stand. */
export function ViaturaAberta() {
  const { id, aberta, carro: c, podeMudar, daLoja, erro, repetir, fechar, alterar, tirar, lembrar } = useViaturaAberta();
  return (
    <Janela aberta={aberta} fechar={fechar} titulo={c?.titulo ?? (erro ? "Não foi possível abrir o veículo" : "A abrir o veículo…")} texto={c ? [c.detalhe, c.parado?.texto].filter(Boolean).join(" · ") : erro ?? ""}>
      {c ? (
        <div className="flex flex-col gap-6">
          <div><PrecoGaragem carro={c} /></div>
          {c.linha && <GraficoLinha titulo="Evolução do preço de mercado" linha={c.linha} />}
          <p className="text-sm text-muted-foreground">{c.nota} {c.aviso}</p>
          {!daLoja && id && <><AvisoTendencia id={id} /><RelatorioViatura id={id} /></>}
          {c.contas.length > 0 && <section aria-labelledby="contas-stand" className="border-t pt-4"><h3 id="contas-stand" className="font-heading text-lg font-semibold">As contas do stand</h3><ListaValores linhas={c.contas} />{c.faltam && <p className="mt-2 text-sm text-muted-foreground">{c.faltam}</p>}</section>}
          <Lembretes prazos={c.prazos} mudar={podeMudar ? lembrar : null} />
          {podeMudar ? (
            <div className="flex flex-wrap gap-3">
              <PlacaAcao icone={<PenLine aria-hidden />} aoCarregar={alterar}>Alterar</PlacaAcao>
              <Button variant="ghost" className="h-11 gap-2 px-4 text-base text-destructive" onClick={tirar}><Trash2 aria-hidden className="size-5" />Remover da garagem</Button>
            </div>
          ) : daLoja && <p className="text-sm text-muted-foreground">Só o responsável e os gerentes podem mudar a garagem da loja.</p>}
        </div>
      ) : erro && <Button variant="outline" className="h-11 px-4 text-base" onClick={repetir}>Tentar novamente</Button>}
    </Janela>
  );
}

export function TirarViatura() {
  const { aberta, carro, aTirar, erro, tirar, fechar } = useTirarViatura();
  return (
    <Janela aberta={aberta} fechar={fechar} titulo="Remover da garagem?" texto={<>{carro && `${carro}. `}O histórico de preços deste veículo é eliminado. As suas consultas ficam como estão.</>}>
      {erro && <p role="alert" className="mb-5 text-destructive">{erro}</p>}
      <BotoesJanela>
        <Button variant="discreto" className="h-12 px-5 text-base" onClick={fechar} disabled={aTirar}>Voltar</Button>
        <Button variant="perigo" className="h-12 px-5 text-base" onClick={tirar} disabled={aTirar}>{aTirar ? "A remover…" : "Remover"}</Button>
      </BotoesJanela>
    </Janela>
  );
}
