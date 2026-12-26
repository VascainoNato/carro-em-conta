import { Popover } from "@base-ui/react/popover";
import { FileText, Image as Fotografia, Mic, Paperclip, Send, Trash2, X } from "lucide-react";
import { useId, useRef, useState } from "react";
import { EscolhaEmoji } from "@/components/EscolhaEmoji";
import { Button } from "@/components/ui/button";
import { useGravador } from "@/hooks/useGravador";
import { ACEITA } from "@/lib/chat";

interface Props {
  texto: string; anexo: string | null; aviso: string | null; aPreparar: boolean; podeEnviar: boolean;
  escrever: (t: string) => void; escolher: (f: File) => void; tirarAnexo: () => void; enviar: () => void; enviarAudio: (f: File) => void;
}
const ICONE = "foco flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50 [&_svg]:size-5";

const TIPOS = [
  { rotulo: "Fotografia ou vídeo", aceita: ACEITA.media, icone: <Fotografia aria-hidden />, cor: "bg-primary" },
  { rotulo: "Documento", aceita: ACEITA.documento, icone: <FileText aria-hidden />, cor: "bg-marinho" },
];

/** O clipe abre as escolhas. Os campos de ficheiro ficam fora do menu, para não desaparecerem enquanto se escolhe. */
function Anexar({ escolher }: { escolher: (f: File) => void }) {
  const id = useId(), [aberto, setAberto] = useState(false);
  const campos = useRef<(HTMLInputElement | null)[]>([]);
  return (
    <>
      {TIPOS.map((t, i) => (
        /* Sem limpar o valor, escolher outra vez o mesmo ficheiro não dava sinal. */
        <input key={t.rotulo} ref={(e) => { campos.current[i] = e; }} id={`${id}-${i}`} type="file" aria-label={t.rotulo} tabIndex={-1} accept={t.aceita} className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) escolher(f); }} />
      ))}
      <Popover.Root open={aberto} onOpenChange={setAberto}>
        <Popover.Trigger aria-label="Juntar um ficheiro" title="Juntar um ficheiro" className={ICONE}><Paperclip aria-hidden /></Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner side="top" align="start" sideOffset={8} collisionPadding={12} className="z-30 outline-none">
            <Popover.Popup aria-label="Juntar um ficheiro" className="rounded-xl border bg-popover p-1.5 shadow-lg transition duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none">
              {TIPOS.map((t, i) => <button key={t.rotulo} type="button" onClick={() => { campos.current[i]?.click(); setAberto(false); }} className="foco flex min-h-13 w-full cursor-pointer items-center gap-3 rounded-lg px-2.5 pr-5 text-left font-medium hover:bg-secondary"><span className={`flex size-9 items-center justify-center rounded-full text-white [&_svg]:size-5 ${t.cor}`}>{t.icone}</span>{t.rotulo}</button>)}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </>
  );
}

/** Onde se escreve, se junta um ficheiro ou se grava a voz. */
export function EscritaMensagem({ texto, anexo, aviso, aPreparar, podeEnviar, escrever, escolher, tirarAnexo, enviar, enviarAudio }: Props) {
  const caixa = useRef<HTMLTextAreaElement>(null);
  const gravador = useGravador(enviarAudio);
  const porEmoji = (e: string) => {
    const c = caixa.current, de = c?.selectionStart ?? texto.length, ate = c?.selectionEnd ?? texto.length;
    escrever(texto.slice(0, de) + e + texto.slice(ate));
  };
  if (gravador.aGravar) return (
    <div className="flex items-center gap-2 border-t bg-card p-3">
      <Button variant="ghost" className="size-11 text-destructive" onClick={gravador.cancelar} aria-label="Deitar fora a gravação"><Trash2 aria-hidden className="size-5" /></Button>
      <p role="status" className="flex flex-1 items-center gap-2 font-medium"><span aria-hidden className="size-3 animate-pulse rounded-full bg-destructive motion-reduce:animate-none" />A gravar <span aria-hidden className="tabular-nums">{gravador.tempo}</span></p>
      <Button className="h-11 gap-2 px-4 text-base" onClick={gravador.terminar}><Send aria-hidden className="size-5" />Enviar áudio</Button>
    </div>
  );
  return (
    <form className="border-t bg-card p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:p-3" onSubmit={(e) => { e.preventDefault(); enviar(); }}>
      {(aviso ?? gravador.erro) && <p role="alert" className="px-2 pb-2 text-destructive">{aviso ?? gravador.erro}</p>}
      {aPreparar && <p role="status" className="px-2 pb-2 text-muted-foreground">A preparar a fotografia…</p>}
      {anexo && (
        <p className="mb-2 flex items-center gap-2 rounded-lg border bg-secondary py-1 pr-1 pl-3">
          <Paperclip aria-hidden className="size-4 shrink-0 text-primary" /><span className="min-w-0 flex-1 truncate">{anexo}</span>
          <button type="button" onClick={tirarAnexo} aria-label="Tirar o ficheiro" className={ICONE}><X aria-hidden /></button>
        </p>
      )}
      <div className="flex items-end gap-2">
        <div className="flex min-w-0 flex-1 items-end rounded-3xl border border-input bg-background pl-0.5 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50">
          <EscolhaEmoji escolher={porEmoji} />
          <Anexar escolher={escolher} />
        <textarea ref={caixa} rows={1} aria-label="Mensagem" placeholder="Mensagem" maxLength={4000} value={texto} onChange={(e) => escrever(e.target.value)}
          onKeyDown={(e) => {
            // No telemóvel, a tecla muda de linha e envia-se no botão. Em alguns teclados, o Enter também escolhe a palavra a meio.
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || window.matchMedia("(pointer: coarse)").matches) return;
            e.preventDefault(); enviar();
          }}
          className="field-sizing-content max-h-36 min-h-11 min-w-0 flex-1 resize-none bg-transparent py-2.5 pr-4 pl-1.5 text-base outline-none" />
        </div>
        {texto.trim() || anexo ? <Button type="submit" className="size-12 shrink-0 rounded-full" disabled={!podeEnviar} aria-label="Enviar"><Send aria-hidden className="size-5" /></Button>
          : <Button type="button" className="size-12 shrink-0 rounded-full" onClick={gravador.comecar} aria-label="Gravar áudio"><Mic aria-hidden className="size-5" /></Button>}
      </div>
    </form>
  );
}
