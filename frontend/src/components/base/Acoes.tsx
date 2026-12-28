import { Menu } from "@base-ui/react/menu";
import { Ellipsis } from "lucide-react";
import type { ReactNode } from "react";

const OPCAO = "flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-md px-3 text-left font-medium outline-none data-highlighted:bg-secondary data-disabled:opacity-60 [&_svg]:size-5 [&_svg]:shrink-0";
export interface Acao { nome: string; icone: ReactNode; fazer: () => void; perigo?: boolean }

/** O que se pode fazer a uma linha de uma lista, num só botão, para ela não encher. */
export function Acoes({ nome, acoes, ocupado = false }: { nome: string; acoes: Acao[]; ocupado?: boolean }) {
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger disabled={ocupado} aria-label={`Ações para ${nome}`} title="Ações" className="foco flex size-11 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:cursor-default disabled:opacity-50 data-popup-open:bg-muted"><Ellipsis aria-hidden className="size-5" /></Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner side="bottom" align="end" sideOffset={4} collisionPadding={16} className="z-30 outline-none">
          <Menu.Popup className="max-h-(--available-height) w-64 overflow-y-auto overscroll-contain rounded-xl border bg-popover p-1.5 shadow-lg outline-none transition duration-150 ease-out data-ending-style:opacity-0 data-starting-style:-translate-y-1 data-starting-style:opacity-0 motion-reduce:transition-none">
            {acoes.map((a) => <Menu.Item key={a.nome} onClick={a.fazer} className={`${OPCAO} ${a.perigo ? "text-destructive [&_svg]:text-destructive" : "data-highlighted:text-primary [&_svg]:text-primary"}`}>{a.icone}{a.nome}</Menu.Item>)}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
