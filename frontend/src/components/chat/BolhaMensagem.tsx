import { Ban, Check, CheckCheck, FileDown, FileText, Handshake, Trash2 } from "lucide-react";
import Link from "next/link";
import { LETRAS, Retrato } from "@/components/chat/Retrato";
import { Veredicto } from "@/components/resultado/Veredicto";
import type { VistaMensagem } from "@/types/chat.types";
import type { VistaConsulta } from "@/types/consulta.types";

export type Bolha = Omit<VistaMensagem, "consulta"> & { consulta: (VistaConsulta & { abre: VistaMensagem["consultaAbre"] }) | null };

function Anexo({ anexo: a }: { anexo: NonNullable<Bolha["anexo"]> }) {
  // A fotografia precisa da sessão de quem a vê: o otimizador de imagens do Next não a leva.
  // eslint-disable-next-line @next/next/no-img-element
  if (a.tipo === "imagem") return <a href={a.url} target="_blank" rel="noopener" className="foco block rounded-lg"><img src={a.url} alt={`Fotografia: ${a.nome}`} loading="lazy" className="max-h-80 min-h-24 w-full rounded-lg object-cover" /></a>;
  if (a.tipo === "video") return <video src={a.url} controls preload="metadata" playsInline aria-label={`Vídeo: ${a.nome}`} className="max-h-80 w-full rounded-lg bg-marinho" />;
  if (a.tipo === "audio") return <audio src={a.url} controls preload="metadata" aria-label="Mensagem de áudio" className="h-11 w-64 max-w-full" />;
  return (
    <a href={a.url} download={a.nome} className="foco flex min-h-13 items-center gap-3 rounded-lg border bg-card p-2.5 text-foreground transition-colors hover:border-primary">
      <FileText aria-hidden className="size-6 shrink-0 text-primary" />
      <span className="min-w-0 flex-1"><span className="line-clamp-2 font-medium wrap-anywhere">{a.nome}</span><span className="text-sm text-muted-foreground">{a.tamanho}</span></span>
      <FileDown aria-hidden className="size-5 shrink-0" /><span className="sr-only">Descarregar</span>
    </a>
  );
}

function Consulta({ consulta: c }: { consulta: NonNullable<Bolha["consulta"]> }) {
  return (
    <div className="rounded-lg border bg-card p-3 text-foreground">
      <p className="text-sm text-muted-foreground">{c.nome}{c.numero && <> · <span className="whitespace-nowrap">{c.numero}</span></>}</p>
      <p className="font-semibold wrap-anywhere">{c.titulo}</p>
      <p className="text-sm text-muted-foreground">{c.detalhe}</p>
      <p className="mt-2 text-sm text-muted-foreground">{c.rotulo}</p>
      <p className="font-heading text-xl font-bold tabular-nums">{c.valor}</p>
      {c.veredicto && <div className="mt-1"><Veredicto {...c.veredicto} compacto /></div>}
      {c.abre === "sim" ? <Link href={c.href} className="foco mt-3 flex min-h-11 items-center justify-center rounded-lg bg-secondary px-3 font-semibold text-primary hover:underline">Ver análise</Link>
        : <p className="mt-3 text-sm text-muted-foreground">{c.abre === "nao" ? "A conta de quem a fez já não existe. O PDF continua aqui." : "A análise completa está no PDF."}</p>}
    </div>
  );
}

function Proposta({ proposta: p }: { proposta: NonNullable<Bolha["proposta"]> }) {
  return (
    <div className="w-60 max-w-full rounded-lg border bg-card p-3 text-foreground">
      <p className="flex items-center gap-2 text-sm font-medium"><Handshake aria-hidden className="size-5 shrink-0 text-primary" />Proposta do stand</p>
      <p className="mt-1 font-heading text-2xl font-bold tabular-nums">{p.preco}</p>
      <p className="text-sm text-muted-foreground">{p.href ? p.validade : "Esta proposta já não está disponível."}</p>
      {p.href && <Link href={p.href} className="foco mt-3 flex min-h-11 items-center justify-center rounded-lg bg-secondary px-3 font-semibold text-primary hover:underline">Ver a proposta</Link>}
    </div>
  );
}

/** Uma mensagem. As próprias ficam à direita, no amarelo da marca, e podem apagar-se. O texto é sempre mostrado como texto. */
export function BolhaMensagem({ mensagem: m, apagar }: { mensagem: Bolha; apagar: () => void }) {
  const texto = m.apagada ? "Mensagem eliminada" : m.texto;
  const cor = m.minha ? "minha bg-[#ffefbf]" : "de-outro bg-card";
  return (
    <li className={`flex flex-col ${m.seguida ? "mt-0.5" : "mt-3 first:mt-0"}`}>
      {m.dia && <p className="mx-auto mb-3 w-fit rounded-lg bg-card px-3 py-1 text-sm font-medium text-muted-foreground shadow-xs">{m.dia}</p>}
      <div className={`group/bolha flex max-w-[88%] items-start gap-2 sm:max-w-[70%] xl:max-w-[60%] ${m.minha ? "flex-row-reverse self-end" : "self-start"}`}>
        {m.autor && (m.seguida ? <span aria-hidden className="w-8 shrink-0" /> : <Retrato tom={m.autor.tom} pequeno>{m.autor.iniciais}</Retrato>)}
        <div className={`relative flex min-w-0 flex-col gap-1.5 rounded-xl px-2.5 py-1.5 shadow-[0_1px_1.5px_rgb(15_39_71/0.2)] ${cor} ${m.seguida ? "" : "bolha-ponta"}`}>
          {m.autor && !m.seguida && <p className={`-mb-1 text-sm font-semibold wrap-anywhere ${LETRAS[m.autor.tom]}`}>{m.autor.nome}</p>}
          {m.proposta && <Proposta proposta={m.proposta} />}
          {m.consulta && <Consulta consulta={m.consulta} />}
          {m.consultaCancelada && <p className="flex items-center gap-2 rounded-lg border border-dashed border-muted-foreground/50 bg-card p-3 text-muted-foreground"><Ban aria-hidden className="size-5 shrink-0" />Consulta cancelada por quem a fez.</p>}
          {m.anexo && <Anexo anexo={m.anexo} />}
          {/* O espaço no fim guarda lugar para a hora, que fica na mesma linha quando cabe. */}
          {texto && <p className={`whitespace-pre-wrap wrap-anywhere ${m.apagada ? "text-muted-foreground italic" : ""}`}>{texto}<span aria-hidden className={`inline-block h-0 ${m.minha && !m.apagada ? "w-15" : "w-10"}`} /></p>}
          <p className={`flex items-center gap-1 self-end text-xs leading-none text-muted-foreground tabular-nums ${texto ? "absolute right-2.5 bottom-2" : "pb-0.5"}`}>
            <span className="sr-only">{m.minha ? "Enviada às " : "Recebida às "}</span>{m.hora}
            {m.minha && !m.apagada && (m.lida ? <><CheckCheck aria-hidden className="size-4 text-primary" /><span className="sr-only">Lida</span></> : <Check aria-hidden className="size-4" />)}
          </p>
        </div>
        {m.minha && !m.apagada && <button type="button" onClick={apagar} aria-label={`Eliminar a mensagem das ${m.hora}`} className="foco -my-1 flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-opacity hover:bg-card hover:text-destructive focus-visible:opacity-100 pointer-fine:opacity-0 pointer-fine:group-hover/bolha:opacity-100 pointer-fine:focus-visible:opacity-100"><Trash2 aria-hidden className="size-4" /></button>}
      </div>
    </li>
  );
}
