import { CircleCheck, Send, Signpost } from "lucide-react";
import Link from "next/link";
import { PlacaAcao } from "@/components/base/PlacaAcao";
import { JanelaProposta } from "@/components/proposta/JanelaProposta";
import { ListaPropostas } from "@/components/proposta/ListaPropostas";
import { ICONES_ACAO } from "@/components/quadro/icones";
import { JanelaProcesso } from "@/components/quadro/JanelaProcesso";
import { Mudancas } from "@/components/quadro/Mudancas";
import { PedidoGerente } from "@/components/quadro/PedidoGerente";
import { SeloEstado } from "@/components/quadro/SeloEstado";
import { useProcesso } from "@/hooks/useProcesso";
import { SINAIS_ACAO } from "@/lib/processos";

/** Em que ponto vai a consulta na loja, o que se pode fazer agora e o que já aconteceu. Fica por cima do resultado, que não muda. */
export function PainelProcesso({ consulta }: { /** Null enquanto a consulta não está guardada. */ consulta: string | null }) {
  const p = useProcesso(consulta);
  if (!p) return null;
  return (
    <section aria-label="Percurso na loja" className="mb-6 rounded-xl border bg-card p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1"><SeloEstado {...p.estado} grande />{p.desde && <span className="text-muted-foreground">{p.desde}</span>}</p>
          {(p.autor || p.desfecho || p.notas.length > 0) && <p className="mt-1 text-muted-foreground">{[p.autor && `Consulta de ${p.autor}`, p.desfecho, ...p.notas.map((n) => n.texto)].filter(Boolean).join(" · ")}</p>}
          {p.faltaAprovar && <p className="mt-1 text-muted-foreground">Para enviar uma proposta ao cliente, peça primeiro a avaliação do gerente.</p>}
          {p.indicado && <p className="mt-2">Preço a apresentar ao cliente: <strong className="font-heading text-xl font-bold tabular-nums">{p.indicado}</strong></p>}
          {p.novo && <p className="mt-2">{p.novo.rotulo}: <strong className="font-heading text-xl font-bold tabular-nums">{p.novo.valor}</strong>{p.novo.antes && <span className="text-muted-foreground"> (na consulta: {p.novo.antes})</span>}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
          {p.decisoes.map((a) => <PlacaAcao key={a.acao} largo tom={SINAIS_ACAO[a.acao].tom} icone={ICONES_ACAO[a.acao]} desativado={p.aEnviar} aoCarregar={a.fazer}>{a.nome}</PlacaAcao>)}
          {p.propor && <PlacaAcao largo vazado={p.decisoes.length > 0} icone={<Send aria-hidden />} desativado={p.aEnviar} aoCarregar={p.propor}>Enviar proposta</PlacaAcao>}
          {p.mudar && <PlacaAcao largo vazado={p.decisoes.length > 0 || p.propor !== null || p.pedido !== null} icone={p.mudar.acao ? ICONES_ACAO[p.mudar.acao] : <Signpost aria-hidden />} desativado={p.aEnviar} aoCarregar={p.mudar.fazer}>{p.mudar.nome}</PlacaAcao>}
          <Link href="/painel/quadro" className="foco flex min-h-11 items-center justify-center rounded-lg px-3 font-medium text-primary hover:underline max-sm:w-full">Ver no quadro</Link>
        </div>
      </div>
      {p.pedido && <PedidoGerente pedido={p.pedido} desativado={p.aEnviar} />}
      <p role="status" className={p.aviso ? "mt-4 flex items-center gap-2 font-medium" : "sr-only"}>{p.aviso && <CircleCheck aria-hidden className="size-5 shrink-0 text-bom" />}{p.aviso}</p>
      {p.erro && <p role="alert" className="mt-4 text-destructive">{p.erro}</p>}
      <ListaPropostas consulta={p.id} />
      {p.eventos.length > 0 && (
        <details className="mt-4 border-t pt-2">
          <summary className="foco w-fit cursor-pointer rounded-sm py-2 font-medium text-primary hover:underline">Histórico ({p.eventos.length})</summary>
          <ol className="mt-2 flex flex-col gap-4 border-l-2 pl-4">
            {p.eventos.map((e) => (
              <li key={e.id}>
                <p><strong className="font-semibold">{e.titulo}</strong> <span className="text-muted-foreground">{e.quem} · {e.quando}</span></p>
                {e.mensagem && <p className="wrap-anywhere whitespace-pre-line">{e.mensagem}</p>}
                {e.mudancas.length > 0 && <Mudancas mudancas={e.mudancas} />}
              </li>
            ))}
          </ol>
        </details>
      )}
      <JanelaProcesso />
      <JanelaProposta consulta={p.id} />
    </section>
  );
}
