import { Check, Copy, Ellipsis, Mail, MessageCircle, RotateCw } from "lucide-react";
import { cn } from "cn";
import type { ReactNode } from "react";
import { CenaEnvio } from "@/components/CenaEnvio";
import { Janela } from "@/components/Janela";
import { Seletor } from "@/components/Seletor";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Opcao } from "@/types/ecra.types";
import type { ModoPartilha } from "@/types/partilha.types";

interface Link { url: string; validade: string; whatsapp: string; email: string; copiado: boolean; copiar: () => void; outras: (() => void) | null }
interface Props {
  aberta: boolean; fechar: () => void;
  modos: Opcao<ModoPartilha>[]; modo: ModoPartilha; mudarModo: (m: ModoPartilha) => void; temContas: boolean;
  estado: "a-preparar" | "pronto" | "erro"; erro: string | null; tentar: () => void; link: Link | null;
  /** O botão do PDF desta versão. */
  pdf: ReactNode;
  /** A opção de enviar para o chat da loja. */
  chat?: ReactNode;
}
const BOTAO = "h-12 w-full gap-2 text-base";

export function JanelaPartilha({ aberta, fechar, modos, modo, mudarModo, temContas, estado, erro, tentar, link, pdf, chat }: Props) {
  return (
    <Janela aberta={aberta} titulo="Partilhar o resultado" texto="Quem tiver o link vê o resultado, sem precisar de conta." fechar={fechar}>
      <div className="flex flex-col gap-5">
        {temContas && (
          <div>
            <Seletor nome="modo-partilha" legenda="O que quer mostrar?" legendaVisivel opcoes={modos} valor={modo} mudar={mudarModo} />
            <p className="mt-2 text-muted-foreground">{modo === "tudo" ? "Mostra também os seus valores e o lucro. Bom para colegas e sócios." : "Esconde os seus valores e o lucro. Bom para clientes."}</p>
          </div>
        )}
        <CenaEnvio estado={estado} />
        <p role="status" className="sr-only">{estado === "pronto" ? "O link está pronto." : estado === "a-preparar" ? "A criar o link." : ""}</p>
        {estado === "erro" ? (
          <div className="flex flex-col gap-3">
            <p role="alert" className="text-destructive">{erro}</p>
            <Button className={BOTAO} onClick={tentar}><RotateCw aria-hidden className="size-5" />Tentar de novo</Button>
          </div>
        ) : (
          <div className={cn("flex flex-col gap-3 transition-opacity", !link && "pointer-events-none opacity-50")} inert={!link}>
            <div className="grid gap-3 sm:grid-cols-2">
              <a href={link?.whatsapp} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants(), BOTAO, "bg-[#0b7a3b] hover:bg-[#0b7a3b]/85")}><MessageCircle aria-hidden className="size-5" />WhatsApp</a>
              <a href={link?.email} className={cn(buttonVariants(), BOTAO)}><Mail aria-hidden className="size-5" />Email</a>
            </div>
            <div className="flex gap-2">
              <Input readOnly aria-label="Link do resultado" className="h-12 flex-1 text-ellipsis" value={link?.url ?? "A criar o link…"} onFocus={(e) => e.currentTarget.select()} />
              <Button variant="outline" className="h-12 gap-2 px-4 text-base" onClick={link?.copiar}>
                {link?.copiado ? <Check aria-hidden className="size-5 text-bom" /> : <Copy aria-hidden className="size-5" />}<span aria-live="polite">{link?.copiado ? "Copiado" : "Copiar"}</span>
              </Button>
            </div>
            {link?.outras && <Button variant="outline" className={BOTAO} onClick={link.outras}><Ellipsis aria-hidden className="size-5" />Mais opções</Button>}
            <p className="min-h-6 text-sm text-muted-foreground">{link?.validade}</p>
          </div>
        )}
        {chat}
        <div className="border-t pt-5">{pdf}</div>
      </div>
    </Janela>
  );
}
