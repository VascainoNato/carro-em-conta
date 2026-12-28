import { Dialog } from "@base-ui/react/dialog";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { OpcoesConta } from "@/components/menu/OpcoesConta";
import { entradaDe, inicio, paginasDoPainel, paginasDoSite } from "@/components/menu/paginas";
import { PlacaDirecao } from "@/components/base/PlacaDirecao";
import { useMenu } from "@/hooks/useMenu";
import { PorLer } from "@/components/menu/PorLer";
import { useNavegacao } from "@/hooks/useNavegacao";

const BOTAO = "foco-menu -mr-2.5 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-colors hover:bg-muted [&_svg]:size-6";
const LINHA = "foco-menu flex min-h-13 items-center gap-3 rounded-lg px-3 text-lg font-medium transition-colors hover:bg-muted aria-[current=page]:bg-secondary aria-[current=page]:text-primary [&_svg]:size-6";

/** O menu do telemóvel: um botão que abre um painel à direita. Fecha com Esc, no X, ao tocar fora ou ao escolher uma página. */
export function MenuMovel() {
  const { caminho, painel, lateral, porLer } = useNavegacao();
  const { aberto, mudar } = useMenu();
  // Com sessão, tem as páginas do menu lateral, que só cabe a partir do portátil.
  const paginas = painel ? paginasDoPainel(painel, caminho, porLer).flatMap((g) => g.paginas) : [inicio(caminho), ...paginasDoSite(caminho)];
  const fechar = () => mudar(false);
  return (
    <Dialog.Root open={aberto} onOpenChange={(abrir) => mudar(abrir)}>
      <Dialog.Trigger aria-label="Abrir menu" className={`${BOTAO} ${lateral ? "lg:hidden" : "md:hidden"}`}><Menu aria-hidden /></Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="menu-movel fixed inset-0 z-40 bg-marinho/70 transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none" />
        <Dialog.Popup className="menu-movel fixed inset-y-0 right-0 z-40 flex w-[calc(100%-3.5rem)] max-w-80 flex-col overflow-y-auto overscroll-contain bg-card pb-[env(safe-area-inset-bottom)] shadow-xl outline-none transition-transform duration-250 ease-out data-ending-style:translate-x-full data-starting-style:translate-x-full motion-reduce:transition-none">
          <div className="flex min-h-16 shrink-0 items-center justify-between border-b px-4 sm:px-6">
            <Dialog.Title className="text-lg font-bold">Menu</Dialog.Title>
            <Dialog.Close aria-label="Fechar menu" className={BOTAO}><X aria-hidden /></Dialog.Close>
          </div>
          <nav aria-label="Principal" className="p-2 sm:px-4">
            <ul className="flex flex-col gap-1">
              {paginas.map((p) => (
                <li key={p.href}>
                  <Link href={p.href} onClick={fechar} aria-current={p.atual ? "page" : undefined}
                    className={LINHA}>
                    {p.icone}{p.nome}<PorLer n={p.porLer} />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          {painel ? <div className="sticky bottom-0 mt-auto border-t bg-card p-2 sm:px-4"><OpcoesConta linha={LINHA} aoTocar={fechar} /></div>
            : <div className="mt-auto border-t p-4 sm:px-6"><PlacaDirecao {...entradaDe(caminho)} larga aoTocar={fechar} /></div>}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
