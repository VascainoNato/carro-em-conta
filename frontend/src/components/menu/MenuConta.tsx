import { Menu } from "@base-ui/react/menu";
import { ChevronDown, UserRound } from "lucide-react";
import Link from "next/link";
import { IconeEditarConta, IconePainel, IconeSair } from "@/components/base/IconesFerramenta";
import { useConta } from "@/hooks/useConta";
import { useNavegacao } from "@/hooks/useNavegacao";

const LIGACOES = [{ href: "/painel", nome: "O seu painel", icone: <IconePainel /> }, { href: "/painel/conta", nome: "Editar conta", icone: <IconeEditarConta /> }];
const LINHA = "flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-md px-3 text-left font-medium outline-none data-highlighted:bg-secondary data-highlighted:text-primary data-disabled:cursor-default data-disabled:opacity-60 [&_svg]:size-5 [&_svg]:shrink-0 [&_svg]:text-primary";

/** A placa com o nome de quem tem sessão. Abre as opções da conta. */
export function MenuConta() {
  const { conta, placa, sair, aSair, erroSair } = useConta();
  const { caminho } = useNavegacao();
  if (!conta) return null;
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger aria-label={`A sua conta: ${placa}`} className="foco group flex min-h-11 shrink-0 cursor-pointer items-center rounded-lg font-heading font-bold text-primary-foreground">
        <span className="rounded-lg bg-primary p-[3px] shadow-sm transition duration-200 group-hover:-translate-y-0.5 group-hover:shadow-md group-hover:shadow-primary/35 group-active:translate-y-0 group-data-popup-open:translate-y-0 motion-reduce:transform-none">
          <span className="flex items-center gap-2 rounded-[0.4rem] border-2 border-white px-2.5 py-0.5 sm:px-3">
            <UserRound aria-hidden strokeWidth={2.5} className="size-4" />
            <span className="truncate max-lg:max-w-28 max-sm:hidden">{placa}</span>
            <ChevronDown aria-hidden strokeWidth={3} className="size-4 transition-transform duration-200 group-data-popup-open:rotate-180 motion-reduce:transition-none" />
          </span>
        </span>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner side="bottom" align="end" sideOffset={8} collisionPadding={16} className="z-30 outline-none">
          <Menu.Popup className="w-72 max-w-(--available-width) origin-(--transform-origin) rounded-xl border bg-popover p-1.5 shadow-lg outline-none transition duration-150 ease-out data-ending-style:-translate-y-1 data-ending-style:opacity-0 data-starting-style:-translate-y-1 data-starting-style:opacity-0 motion-reduce:transition-none">
            <Menu.Group>
              <Menu.GroupLabel className="px-3 pt-2 pb-3">
                <span className="block font-semibold wrap-anywhere">{conta.nome}</span>
                <span className="block text-sm text-muted-foreground wrap-anywhere">{conta.email}</span>
              </Menu.GroupLabel>
              {LIGACOES.map((l) => (
                <Menu.LinkItem key={l.href} closeOnClick render={<Link href={l.href} />} aria-current={caminho === l.href ? "page" : undefined} className={`${LINHA} aria-[current=page]:text-primary`}>{l.icone}{l.nome}</Menu.LinkItem>
              ))}
            </Menu.Group>
            <Menu.Separator className="mx-3 my-1.5 h-px bg-border" />
            {/* Fica aberto enquanto sai, para se ver se falhou. */}
            <Menu.Item closeOnClick={false} disabled={aSair} onClick={sair} className={LINHA}><IconeSair />{aSair ? "A terminar sessão…" : "Terminar sessão"}</Menu.Item>
            {erroSair && <p role="alert" className="px-3 pt-1 pb-2 text-sm text-destructive">{erroSair}</p>}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
