import { ArrowDown, ArrowUp, GripVertical, Plus, Trash2 } from "lucide-react";
import { useId, useState } from "react";
import { BotoesJanela } from "@/components/base/BotoesJanela";
import { Janela } from "@/components/base/Janela";
import { Campo } from "@/components/campos/Campo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useEditarColunas } from "@/hooks/useEditarColunas";
import { NOME_MAXIMO } from "@/lib/colunas";
import { plural } from "@/lib/formatar";

type Dados = ReturnType<typeof useEditarColunas>;
const BOTAO = "size-11 shrink-0 text-muted-foreground";

/** Uma coluna: o nome escreve-se logo ali. A ordem muda-se a arrastar pela pega ou com as setas. */
function Linha({ linha: l }: { linha: Dados["linhas"][number] }) {
  const id = useId(), nome = l.nome.trim() || "coluna sem nome", [pega, setPega] = useState(false);
  return (
    <li draggable={pega} onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", nome); l.pegar(); }} onDragEnd={() => { setPega(false); l.largar(); }}
      onDragEnter={l.passar} onDragOver={(e) => e.preventDefault()} onDrop={(e) => e.preventDefault()}
      className={`rounded-xl border bg-card p-3 transition-opacity ${l.aArrastar ? "border-dashed border-primary opacity-60" : ""}`}>
      <div className="flex items-end gap-1 max-sm:flex-wrap">
        {/* Só a pega arrasta: na caixa do nome, arrastar serve para escolher texto. */}
        {l.move && <span aria-hidden onPointerDown={() => setPega(true)} onPointerUp={() => setPega(false)} className="flex h-11 w-7 shrink-0 cursor-grab items-center justify-center text-muted-foreground max-lg:hidden"><GripVertical className="size-5" /></span>}
        <div className="min-w-0 flex-1 max-sm:basis-full"><Campo id={id} rotulo={l.rotulo} erro={l.erro}><Input id={id} value={l.nome} maxLength={NOME_MAXIMO} autoComplete="off" onChange={(e) => l.mudarNome(e.target.value)} aria-invalid={!!l.erro} aria-describedby={l.erro && `${id}-nota`} className="h-11" /></Campo></div>
        {l.move && <div className={`flex max-sm:ml-auto ${l.erro ? "self-center" : ""}`}>
          <Button type="button" variant="ghost" className={BOTAO} aria-label={`Passar "${nome}" para antes`} disabled={!l.subir} onClick={l.subir ?? undefined}><ArrowUp aria-hidden className="size-5" /></Button>
          <Button type="button" variant="ghost" className={BOTAO} aria-label={`Passar "${nome}" para depois`} disabled={!l.descer} onClick={l.descer ?? undefined}><ArrowDown aria-hidden className="size-5" /></Button>
          <Button type="button" variant="ghost" className={`${BOTAO} hover:text-destructive`} aria-label={`Eliminar "${nome}"`} onClick={l.tirar ?? undefined}><Trash2 aria-hidden className="size-5" /></Button>
        </div>}
      </div>
      {l.nota && <p className="mt-1.5 text-sm text-muted-foreground">{l.nota}</p>}
    </li>
  );
}

/** Para onde vão as consultas de uma coluna que sai. */
function Destino({ coluna: c }: { coluna: Dados["porArrumar"][number] }) {
  const id = useId();
  return (
    <Campo id={id} rotulo={`${plural(c.total, "consulta", "consultas")} de "${c.nome}" ${c.total === 1 ? "vai" : "vão"} para`} erro={c.erro}>
      <select id={id} value={c.valor} onChange={(e) => c.escolher(e.target.value)} aria-invalid={!!c.erro} aria-describedby={c.erro && `${id}-nota`} className="lista h-11 w-full rounded-lg border border-input bg-card pl-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive">
        {c.opcoes.map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}
      </select>
    </Campo>
  );
}

/** As colunas do quadro, à medida da loja. Só o lojista as muda, e nada acontece antes de guardar. */
export function EditarColunas({ dados: d }: { dados: Dados }) {
  return (
    <Janela aberta={d.aberta} fechar={d.fechar} titulo="Personalizar colunas" texto="O quadro muda para toda a equipa quando guardar.">
      <form noValidate className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); d.guardar(); }}>
        <ol className="flex flex-col gap-2">{d.linhas.map((l) => <Linha key={l.chave} linha={l} />)}</ol>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" className="h-11 gap-2 px-4 text-base" disabled={!d.juntar} onClick={d.juntar ?? undefined}><Plus aria-hidden />Adicionar coluna</Button>
          {d.repor.map((r) => <Button key={r.id} type="button" variant="outline" className="h-auto min-h-11 gap-2 px-4 text-base whitespace-normal" onClick={r.fazer}><Plus aria-hidden />{r.nome}</Button>)}
        </div>
        {!d.juntar && <p className="text-sm text-muted-foreground">O quadro pode ter até {d.maximo} colunas.</p>}
        {d.porArrumar.length > 0 && <fieldset className="flex flex-col gap-4 rounded-xl border border-atencao bg-atencao/10 p-4"><legend className="px-1 font-semibold">Consultas nas colunas que elimina</legend>{d.porArrumar.map((c) => <Destino key={c.id} coluna={c} />)}</fieldset>}
        {d.erro && <div role="alert" className="flex flex-col items-start gap-3 text-destructive"><p>{d.erro}</p>{d.recomecar && <Button type="button" variant="outline" className="h-11 px-4 text-base text-foreground" onClick={d.recomecar}>Ver as colunas de agora</Button>}</div>}
        <BotoesJanela>
          <Button type="button" variant="discreto" className="h-12 px-5 text-base" onClick={d.fechar}>Voltar</Button>
          <Button type="submit" className="h-12 px-5 text-base" disabled={d.aGuardar}>{d.aGuardar ? "A guardar…" : "Guardar colunas"}</Button>
        </BotoesJanela>
      </form>
    </Janela>
  );
}
