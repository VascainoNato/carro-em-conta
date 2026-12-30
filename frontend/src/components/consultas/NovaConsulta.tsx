import { Menu } from "@base-ui/react/menu";
import { ChevronDown, Plus } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { IconeConsulta } from "@/components/consultas/IconeConsulta";
import { useConta } from "@/hooks/useConta";
import { caminhoDe } from "@/lib/percurso";
import { perfilDe } from "@/lib/permissoes";

/** Começar uma consulta: um só botão, com as quatro ferramentas. */
export function NovaConsulta() {
  const { conta } = useConta();
  if (!conta) return null;
  const perfil = perfilDe(conta), opcoes = [
    { tipo: "comprar" as const, nome: "Comprar", href: caminhoDe("comprar", perfil) }, { tipo: "vender" as const, nome: "Vender", href: caminhoDe("vender", perfil) },
    { tipo: "comparar" as const, nome: "Comparar", href: "/comparar" }, { tipo: "calculadora" as const, nome: "Calculadora", href: "/avancado" },
  ];
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger render={<Button className="group h-11 gap-2 px-4 text-base max-sm:w-full" />}><Plus aria-hidden />Nova consulta<ChevronDown aria-hidden className="transition-transform group-data-popup-open:rotate-180 motion-reduce:transition-none" /></Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner side="bottom" align="end" sideOffset={4} collisionPadding={16} className="z-30 outline-none">
          <Menu.Popup className="w-56 rounded-xl border bg-popover p-1.5 shadow-lg outline-none transition duration-150 ease-out data-ending-style:opacity-0 data-starting-style:-translate-y-1 data-starting-style:opacity-0 motion-reduce:transition-none">
            {opcoes.map((o) => <Menu.LinkItem key={o.tipo} closeOnClick render={<Link href={o.href} />} className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-md px-3 font-medium outline-none data-highlighted:bg-secondary data-highlighted:text-primary [&_svg]:size-6 [&_svg]:shrink-0"><IconeConsulta tipo={o.tipo} cor />{o.nome}</Menu.LinkItem>)}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
