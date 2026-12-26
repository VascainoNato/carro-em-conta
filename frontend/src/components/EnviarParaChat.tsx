import { CircleCheck, MessagesSquare, Send } from "lucide-react";
import Link from "next/link";
import { Campo } from "@/components/Campo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useEnviarConsulta } from "@/hooks/useChat";

/** A opção "Chat" da janela de partilhar. Só aparece a quem é de uma loja. */
export function EnviarParaChat({ consulta }: { consulta: string | null }) {
  const { disponivel, porGuardar, aberto, alternar, destinos, destino, escolher, nota, escrever, aEnviar, erro, enviado, enviar } = useEnviarConsulta(consulta);
  if (!disponivel) return null;
  return (
    <div className="flex flex-col gap-4 border-t pt-5">
      <Button variant="outline" className="h-12 w-full gap-2 text-base" onClick={alternar} aria-expanded={aberto} disabled={porGuardar}><MessagesSquare aria-hidden className="size-5" />Chat</Button>
      {porGuardar && <p className="text-sm text-muted-foreground">Só pode enviar para o chat as consultas guardadas na sua conta.</p>}
      {aberto && !porGuardar && (enviado ? (
        <p role="status" className="flex flex-wrap items-center gap-2"><CircleCheck aria-hidden className="size-5 text-bom" />Enviado para {enviado.para}.<Link href={enviado.href} className="foco rounded font-semibold text-primary underline">Abrir a conversa</Link></p>
      ) : (
        <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); enviar(); }}>
          <p className="text-muted-foreground">Seguem a análise completa, com os seus valores, e o PDF.</p>
          <Campo id="destino-chat" rotulo="Para quem">
            <select id="destino-chat" value={destino} onChange={(e) => escolher(e.target.value)} className="lista h-11 w-full rounded-lg border border-input bg-card pl-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50">
              {destinos.map((d) => <option key={d.valor} value={d.valor}>{d.rotulo}</option>)}
            </select>
          </Campo>
          <Campo id="nota-chat" rotulo="Mensagem (opcional)"><Input id="nota-chat" className="h-11 text-base" autoComplete="off" maxLength={1000} value={nota} onChange={(e) => escrever(e.target.value)} /></Campo>
          {erro && <p role="alert" className="text-destructive">{erro}</p>}
          <Button type="submit" className="h-12 gap-2 text-base" disabled={aEnviar || !destino}><Send aria-hidden className="size-5" />{aEnviar ? "A enviar…" : "Enviar"}</Button>
        </form>
      ))}
    </div>
  );
}
