import { CircleCheck, FileSpreadsheet, Plus, RotateCw } from "lucide-react";
import { Paginacao } from "@/components/base/Paginacao";
import { PlacaAcao } from "@/components/base/PlacaAcao";
import { EscolhaModelo } from "@/components/campos/EscolhaModelo";
import { JanelaStock } from "@/components/garagem/JanelaStock";
import { JanelaViatura } from "@/components/garagem/JanelaViatura";
import { LugarGaragem } from "@/components/garagem/LugarGaragem";
import { TirarViatura, ViaturaAberta } from "@/components/garagem/ViaturaAberta";
import { Button } from "@/components/ui/button";
import { abrirCarro, useGaragem } from "@/hooks/useGaragem";
import { abrirJanelaGaragem } from "@/stores/garagem.store";
import type { OrdemGaragem } from "@/types/garagem.types";

const CARTAO = "rounded-xl border bg-card p-5 md:p-6";
const GRELHA = "grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4";
const adicionar = () => abrirJanelaGaragem({ tipo: "carro", id: null });

/** Os carros da pessoa ou da loja, com o preço de mercado de cada um. */
export function Garagem() {
  const g = useGaragem();
  return (
    <section aria-labelledby="garagem" className="flex min-w-0 flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="sobre-estrada"><h1 id="garagem" className="scroll-mt-20 text-3xl font-bold tracking-tight max-sm:text-2xl">{g.daLoja ? "Garagem da loja" : "Minha garagem"}</h1><p className="mt-1 text-muted-foreground">{g.daLoja ? "Os carros do stand, há quanto tempo lá estão e quanto valem no mercado." : "Os seus carros e quanto valem no mercado."}</p></div>
        {g.podeMudar && (
          <div className="flex flex-wrap gap-3 max-sm:w-full">
            {g.daLoja && <PlacaAcao largo vazado icone={<FileSpreadsheet aria-hidden />} aoCarregar={() => abrirJanelaGaragem({ tipo: "stock" })}>Enviar ficheiro</PlacaAcao>}
            <PlacaAcao largo icone={<Plus aria-hidden />} aoCarregar={adicionar}>Adicionar carro</PlacaAcao>
          </div>
        )}
      </div>
      <p role="status" className={g.aviso ? "flex items-center gap-3 rounded-xl border border-bom/40 bg-bom/10 p-4 font-medium" : "sr-only"}>{g.aviso && <CircleCheck aria-hidden className="size-5 shrink-0 text-bom" />}{g.aviso}</p>
      {g.erro ? <div role="alert" className={`${CARTAO} flex flex-col items-start gap-4`}><p>Não foi possível carregar a garagem. {g.erro}</p><Button variant="outline" className="h-11 px-4 text-base" onClick={g.repetir}><RotateCw aria-hidden />Tentar novamente</Button></div>
        : g.aCarregar ? <div role="status" className={`${GRELHA} motion-safe:animate-pulse`}><span className="sr-only">A carregar a garagem…</span>{[0, 1, 2].map((i) => <span key={i} aria-hidden className="h-64 rounded-xl border bg-card max-sm:h-36" />)}</div>
        : g.vazia ? (
          <div className={CARTAO}>
            <h2 className="text-lg font-semibold tracking-tight">A garagem está vazia</h2>
            <p className="mt-1 text-muted-foreground">{g.podeMudar ? "Adicione um carro, ou guarde-o a partir do resultado de uma consulta. Medimos o preço de mercado todas as semanas e avisamos quando quiser." : "O responsável ou um gerente da loja ainda não adicionou nenhum carro."}</p>
          </div>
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
              {g.carros.length ? <ul aria-busy={g.aMudar} className={`${GRELHA} transition-opacity ${g.aMudar ? "opacity-60" : ""}`}>{g.carros.map((c) => <LugarGaragem key={c.id} carro={c} abrir={() => abrirCarro(c.id)} />)}</ul> : <p className={CARTAO}>Nenhum carro está há tanto tempo no stand.</p>}
              <Paginacao {...g.paginacao} nome="carros da garagem" inicio="garagem" />
            </div>
          </>
        )}
      <ViaturaAberta />
      <TirarViatura />
      <JanelaViatura />
      {g.daLoja && <JanelaStock />}
    </section>
  );
}
