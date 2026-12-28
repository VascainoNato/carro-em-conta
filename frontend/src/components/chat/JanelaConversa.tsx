import { Campo } from "@/components/campos/Campo";
import { Janela } from "@/components/base/Janela";
import { Retrato } from "@/components/chat/Retrato";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { useConversas } from "@/hooks/useChat";

const LINHA = "foco flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-lg p-2 text-left hover:bg-muted has-checked:bg-secondary has-focus-visible:ring-3 has-focus-visible:ring-ring/50";

/** Escolher um colega para conversar, ou fazer e mudar um grupo. */
export function JanelaConversa({ aberta, modo, nova, fechar, nome, ocupada, erro, pessoas, escreverNome, escolher, conversar, guardar }: ReturnType<typeof useConversas>["janela"]) {
  const grupo = modo === "grupo";
  const quem = (p: (typeof pessoas)[number]) => <><Retrato ligada={p.ligada} tom={p.tom}>{p.iniciais}</Retrato><span className="min-w-0 flex-1"><span className="block font-semibold wrap-anywhere">{p.nome}</span><span className="block text-sm text-muted-foreground">{p.detalhe}</span></span></>;
  return (
    <Janela aberta={aberta} fechar={fechar} titulo={grupo ? (nova ? "Novo grupo" : "Editar grupo") : "Nova conversa"} texto={grupo ? "Os novos participantes só veem as mensagens a partir desse momento." : "Só os dois participantes veem as mensagens."}>
      {!pessoas.length ? <p className="text-muted-foreground">Ainda não há colegas na loja.</p> : grupo ? (
        <form noValidate className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); guardar(); }}>
          <Campo id="nome-grupo" rotulo="Nome do grupo"><Input id="nome-grupo" className="h-11 text-base" maxLength={60} autoComplete="off" value={nome} onChange={(e) => escreverNome(e.target.value)} /></Campo>
          <fieldset><legend className="mb-2 font-medium">Participantes</legend>
            <div className="flex max-h-72 flex-col gap-1 overflow-y-auto">{pessoas.map((p) => <label key={p.id} className={LINHA}>{quem(p)}<input type="checkbox" className="mr-2 size-5 accent-primary outline-none" checked={p.escolhida} onChange={() => escolher(p.id)} /></label>)}</div>
          </fieldset>
          {erro && <p role="alert" className="text-destructive">{erro}</p>}
          <Button type="submit" className="h-12 text-base" disabled={ocupada}>{ocupada ? "A guardar…" : nova ? "Criar grupo" : "Guardar"}</Button>
        </form>
      ) : (
        <>
          <ul className="flex max-h-96 flex-col gap-1 overflow-y-auto">{pessoas.map((p) => <li key={p.id}><button type="button" className={LINHA} disabled={ocupada} onClick={() => conversar(p.id)}>{quem(p)}</button></li>)}</ul>
          {erro && <p role="alert" className="mt-3 text-destructive">{erro}</p>}
        </>
      )}
    </Janela>
  );
}
