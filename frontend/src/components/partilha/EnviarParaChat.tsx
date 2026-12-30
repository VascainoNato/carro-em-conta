import { CircleCheck, Send } from "lucide-react";
import Link from "next/link";
import { Campo } from "@/components/campos/Campo";
import { Retrato } from "@/components/chat/Retrato";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useEnviarConsulta } from "@/hooks/useChat";

const LINHA = "foco flex min-h-14 w-full items-center gap-3 rounded-lg p-2 text-left has-focus-visible:ring-3 has-focus-visible:ring-ring/50";

/** Escolher os colegas que recebem a consulta. Cada um recebe-a na conversa a dois, e mais ninguém a vê. */
export function EnviarParaChat({ consulta, comContas, legenda = "Quem pode ver" }: { legenda?: string; consulta: string | null; /** Se seguem as contas do lucro. */ comContas: boolean }) {
  const { daLoja, porGuardar, aCarregar, repetir, pessoas, nenhuma, veTudo, todas, marcarTodas, escolher, quantas, nota, escrever, aEnviar, erro, aviso, enviar, href } = useEnviarConsulta(consulta, comContas);
  if (porGuardar) return <p className="text-muted-foreground">Só pode enviar as consultas guardadas na sua conta. Use um link público.</p>;
  if (aCarregar) return <p role="status" className="text-muted-foreground">A carregar…</p>;
  if (repetir) return <div className="flex flex-col items-start gap-3"><p role="alert" className="text-destructive">{erro}</p><Button variant="outline" className="h-11 px-4 text-base" onClick={repetir}>Tentar novamente</Button></div>;
  if (nenhuma) return <p className="text-muted-foreground">{daLoja ? "Ainda não há colegas com acesso à loja." : "Não está a falar com nenhum stand."}</p>;
  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); enviar(); }}>
      <fieldset className="min-w-0">
        <legend className="font-heading text-lg font-semibold">{legenda}</legend>
        <p className="mb-2 text-sm text-muted-foreground">{daLoja ? "Cada pessoa recebe o resultado na conversa privada consigo." : "O stand recebe o resultado, com o PDF, na conversa consigo."}{daLoja && !veTudo && " O responsável e os gerentes da loja veem sempre todas as consultas."}</p>
        {marcarTodas && <label className="mb-1 flex min-h-11 w-fit cursor-pointer items-center gap-3 px-2 font-medium"><input type="checkbox" className="size-5 accent-primary" checked={todas} onChange={marcarTodas} disabled={aEnviar} />Selecionar todas</label>}
        <div className="flex max-h-64 flex-col gap-1 overflow-y-auto">
          {pessoas.map((p) => (
            <label key={p.id} className={`${LINHA} ${p.enviada ? "" : "cursor-pointer hover:bg-muted has-checked:bg-secondary"}`}>
              <Retrato ligada={p.ligada} tom={p.tom}>{p.iniciais}</Retrato>
              <span className="min-w-0 flex-1"><span className="block font-semibold wrap-anywhere">{p.nome}</span><span className={`block text-sm ${p.erro ? "text-destructive" : "text-muted-foreground"}`}>{p.erro ?? p.detalhe}</span></span>
              {p.enviada ? <span className="flex items-center gap-1.5 pr-2 text-sm font-medium"><CircleCheck aria-hidden className="size-5 text-bom" />Enviado</span>
                : <input type="checkbox" className="mr-2 size-5 accent-primary outline-none" checked={p.escolhida} onChange={() => escolher(p.id)} disabled={aEnviar} />}
            </label>
          ))}
        </div>
      </fieldset>
      <Campo id="nota-chat" rotulo="Mensagem (opcional)"><Input id="nota-chat" className="h-11 text-base" autoComplete="off" maxLength={1000} value={nota} onChange={(e) => escrever(e.target.value)} disabled={aEnviar} /></Campo>
      {erro && <p role="alert" className="text-destructive">{erro}</p>}
      <p role="status" className={aviso ? "flex flex-wrap items-center gap-x-2" : "sr-only"}>{aviso && <><CircleCheck aria-hidden className="size-5 text-bom" />{aviso}{href && <Link href={href} className="foco rounded font-semibold text-primary underline">Abrir a conversa</Link>}</>}</p>
      <Button type="submit" className="h-12 gap-2 text-base" disabled={aEnviar || !quantas}><Send aria-hidden className="size-5" />{aEnviar ? "A enviar…" : quantas > 1 ? `Enviar a ${quantas} ${daLoja ? "pessoas" : "stands"}` : "Enviar"}</Button>
    </form>
  );
}
