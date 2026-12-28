import Link from "next/link";
import { OpcoesConta } from "@/components/menu/OpcoesConta";
import { paginasDoPainel } from "@/components/menu/paginas";
import { PorLer } from "@/components/menu/PorLer";
import { useNavegacao } from "@/hooks/useNavegacao";

const LINHA = "foco-menu relative flex items-center rounded-lg font-medium transition-colors before:absolute before:inset-y-2 before:left-0 before:w-1 before:rounded-full hover:bg-muted aria-[current=page]:bg-secondary aria-[current=page]:font-semibold aria-[current=page]:text-primary aria-[current=page]:before:bg-primary max-xl:flex-col max-xl:gap-1 max-xl:py-2.5 max-xl:text-sm xl:min-h-11 xl:gap-3 xl:px-4 [&_svg]:size-6 [&_svg]:shrink-0";

/** Fica preso por baixo do cabeçalho. No portátil é uma coluna estreita, com o nome por baixo do ícone; num ecrã largo, abre. As páginas deslizam se não couberem; a conta fica sempre à vista, no fundo. */
export function MenuLateral() {
  const { painel, caminho, porLer } = useNavegacao();
  if (!painel) return null;
  return (
    <aside id="menu-lateral" className="sticky top-16 hidden h-[calc(100dvh-4rem)] w-26 shrink-0 flex-col self-start border-r bg-card lg:flex xl:w-60">
      <nav aria-label="Painel" className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-2 py-5 xl:gap-7 xl:px-3 xl:py-6">
        {paginasDoPainel(painel, caminho, porLer).map((g) => (
          <div key={g.nome} className="max-xl:border-b max-xl:pb-4 max-xl:last:border-0">
            <h2 className="mb-2 px-3 font-sans text-sm font-semibold text-muted-foreground max-xl:sr-only">{g.nome}</h2>
            <ul className="flex flex-col gap-1">
              {g.paginas.map((p) => (
                <li key={p.href}>
                  <Link href={p.href} aria-current={p.atual ? "page" : undefined}
                    className={LINHA}>
                    {p.icone}{p.nome}<PorLer n={p.porLer} canto />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="shrink-0 border-t px-2 py-3 xl:px-3"><OpcoesConta linha={LINHA} /></div>
    </aside>
  );
}
