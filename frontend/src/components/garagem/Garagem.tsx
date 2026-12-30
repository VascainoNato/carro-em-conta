import { CircleCheck, FileSpreadsheet, Plus, RotateCw } from "lucide-react";
import { EstadoVazio } from "@/components/base/EstadoVazio";
import { IconeGaragem } from "@/components/base/IconesFerramenta";
import { Paginacao } from "@/components/base/Paginacao";
import { PlacaAcao } from "@/components/base/PlacaAcao";
import { TopoEcra } from "@/components/base/TopoEcra";
import { EscolhaModelo } from "@/components/campos/EscolhaModelo";
import { JanelaStock } from "@/components/garagem/JanelaStock";
import { JanelaViatura } from "@/components/garagem/JanelaViatura";
import { JanelaLembretes } from "@/components/garagem/Lembretes";
import { ListaGaragem } from "@/components/garagem/ListaGaragem";
import { TirarViatura, ViaturaAberta } from "@/components/garagem/ViaturaAberta";
import { Button } from "@/components/ui/button";
import { useGaragem } from "@/hooks/useGaragem";
import { abrirJanelaGaragem } from "@/stores/garagem.store";
import type { OrdemGaragem } from "@/types/garagem.types";

const CARTAO = "rounded-xl border bg-card p-5 md:p-6";
const adicionar = <PlacaAcao largo icone={<Plus aria-hidden />} aoCarregar={() => abrirJanelaGaragem({ tipo: "carro", id: null })}>Adicionar veículo</PlacaAcao>;

/** Os veículos da pessoa ou da loja, com o preço de mercado de cada um. */
export function Garagem() {
  const g = useGaragem();
  return (
    <section aria-labelledby="garagem" className="flex min-w-0 flex-col gap-5">
      <TopoEcra id="garagem" titulo={g.daLoja ? "Garagem da loja" : "Minha garagem"} texto={g.daLoja ? "Os veículos do stand, há quanto tempo lá estão e quanto valem no mercado." : "Os seus veículos e quanto valem no mercado."} acoes={g.podeMudar && !g.erro && (
        <>
          {g.daLoja && <PlacaAcao largo vazado icone={<FileSpreadsheet aria-hidden />} aoCarregar={() => abrirJanelaGaragem({ tipo: "stock" })}>Enviar ficheiro</PlacaAcao>}
          {!g.vazia && adicionar}
        </>
      )} />
      <p role="status" className={g.aviso ? "flex items-center gap-3 rounded-xl border border-bom/40 bg-bom/10 p-4 font-medium" : "sr-only"}>{g.aviso && <CircleCheck aria-hidden className="size-5 shrink-0 text-bom" />}{g.aviso}</p>
      {g.erro ? <div role="alert" className={`${CARTAO} flex flex-col items-start gap-4`}><p>Não foi possível carregar a garagem. {g.erro}</p><Button variant="outline" className="h-11 px-4 text-base" onClick={g.repetir}><RotateCw aria-hidden />Tentar novamente</Button></div>
        : g.aCarregar ? <div role="status" className="divide-y overflow-hidden rounded-xl border bg-card"><span className="sr-only">A carregar a garagem…</span>{[0, 1, 2].map((i) => <div key={i} aria-hidden className="flex items-center gap-4 p-5 motion-safe:animate-pulse"><span className="h-11 w-18 rounded-md bg-muted" /><span className="flex flex-1 flex-col gap-2"><span className="h-5 w-40 rounded bg-muted" /><span className="h-4 w-56 max-w-full rounded bg-muted" /></span></div>)}</div>
        : g.vazia ? (
          <EstadoVazio icone={<IconeGaragem />} titulo="A garagem está vazia" texto={g.podeMudar ? "Adicione um veículo, ou guarde-o a partir do resultado de uma consulta. Medimos o preço de mercado todas as semanas e avisamos quando quiser." : "O responsável ou um gerente da loja ainda não adicionou nenhum veículo."}>{g.podeMudar && <div className="flex justify-center">{adicionar}</div>}</EstadoVazio>
        ) : (
          <>
            <dl className={`grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border ${g.resumo.length > 2 ? "lg:grid-cols-4" : ""}`}>
              {g.resumo.map((n) => <div key={n.id} className="flex min-w-0 flex-col bg-card px-4 py-4 lg:px-6"><dt className="text-muted-foreground max-sm:text-sm">{n.rotulo}</dt><dd className={`pt-1 font-heading leading-tight font-bold tracking-tight tabular-nums ${/\d/.test(n.valor) ? "text-xl sm:text-2xl" : "text-lg text-muted-foreground"}`}>{n.valor}</dd>{n.detalhe && <dd className="text-sm text-muted-foreground">{n.detalhe}</dd>}</div>)}
            </dl>
            <div className="flex flex-wrap items-center justify-between gap-4">
              {g.filtros.length > 0 && <EscolhaModelo legenda="Há quanto tempo estão no stand" legendaOculta opcoes={g.filtros} valor={g.dias} mudar={(dias) => g.filtrar({ dias })} />}
              {g.carros.length > 1 && <label className="flex items-center gap-3 font-medium max-sm:w-full sm:ml-auto">Ordenar por<select value={g.ordem} onChange={(e) => g.filtrar({ ordem: e.target.value as OrdemGaragem })} className="lista h-11 rounded-lg border border-input bg-card pl-3 text-base font-normal outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:flex-1 sm:w-60">{g.ordens.map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}</select></label>}
            </div>
            <div>
              {g.carros.length ? <ListaGaragem carros={g.carros} daLoja={g.daLoja} podeMudar={g.podeMudar} aMudar={g.aMudar} /> : <p className={CARTAO}>Nenhum veículo está há tanto tempo no stand.</p>}
              <Paginacao {...g.paginacao} nome="veículos da garagem" inicio="garagem" />
            </div>
          </>
        )}
      <ViaturaAberta />
      <TirarViatura />
      <JanelaLembretes />
      <JanelaViatura />
      {g.daLoja && <JanelaStock />}
    </section>
  );
}
