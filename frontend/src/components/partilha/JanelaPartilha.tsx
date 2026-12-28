import { Check, Copy, Ellipsis, Mail, MessageCircle, RotateCw } from "lucide-react";
import { cn } from "cn";
import type { ReactNode } from "react";
import { CenaEnvio } from "@/components/cenas/CenaEnvio";
import { Janela } from "@/components/base/Janela";
import { Seletor } from "@/components/campos/Seletor";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Opcao } from "@/types/ecra.types";
import type { DestinoPartilha, ModoPartilha } from "@/types/partilha.types";

interface Link { url: string; validade: string; whatsapp: string; email: string; copiado: boolean; copiar: () => void; outras: (() => void) | null }
interface Props {
  aberta: boolean; fechar: () => void;
  /** Sem "mudarDestino", só há o link. */
  destinos: Opcao<DestinoPartilha>[]; destino: DestinoPartilha; mudarDestino: ((d: DestinoPartilha) => void) | null;
  modos: Opcao<ModoPartilha>[]; modo: ModoPartilha; mudarModo: (m: ModoPartilha) => void; temContas: boolean;
  estado: "a-preparar" | "pronto" | "erro"; erro: string | null; tentar: () => void; link: Link | null;
  /** O botão do PDF desta versão. */
  pdf: ReactNode;
  /** A escolha dos colegas que recebem. */
  pessoas: ReactNode;
}
const BOTAO = "h-12 w-full gap-2 text-base";

/** Um link que qualquer pessoa abre, para enviar por fora. */
function PorLink({ estado, erro, tentar, link }: Pick<Props, "estado" | "erro" | "tentar" | "link">) {
  return (
    <>
      <CenaEnvio estado={estado} />
      <p role="status" className="sr-only">{estado === "pronto" ? "O link está pronto." : estado === "a-preparar" ? "A criar o link." : ""}</p>
      {estado === "erro" ? (
        <div className="flex flex-col gap-3">
          <p role="alert" className="text-destructive">{erro}</p>
          <Button className={BOTAO} onClick={tentar}><RotateCw aria-hidden className="size-5" />Tentar novamente</Button>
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
    </>
  );
}

export function JanelaPartilha({ aberta, fechar, modos, modo, mudarModo, temContas, estado, erro, tentar, link, pdf, pessoas, destinos, destino, mudarDestino }: Props) {
  return (
    <Janela aberta={aberta} titulo="Partilhar o resultado" texto={destino === "pessoas" ? "Só as pessoas que selecionar recebem e podem abrir o resultado." : "Quem tiver o link vê o resultado, sem precisar de conta."} fechar={fechar}>
      <div className="flex flex-col gap-5">
        {mudarDestino && <Seletor nome="destino-partilha" legenda="Com quem quer partilhar?" legendaVisivel opcoes={destinos} valor={destino} mudar={mudarDestino} />}
        {temContas && (
          <div>
            <Seletor nome="modo-partilha" legenda="O que quer mostrar?" legendaVisivel opcoes={modos} valor={modo} mudar={mudarModo} />
            <p className="mt-2 text-muted-foreground">{modo === "tudo" ? "Mostra também os seus valores e o lucro." : "Oculta os seus valores e o lucro."}</p>
          </div>
        )}
        {destino === "pessoas" ? pessoas : <PorLink estado={estado} erro={erro} tentar={tentar} link={link} />}
        <div className="border-t pt-5">{pdf}</div>
      </div>
    </Janela>
  );
}
