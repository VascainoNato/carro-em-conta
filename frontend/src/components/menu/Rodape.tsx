import Link from "next/link";
import { Placa } from "@/components/base/Placa";

const GRUPOS = [
  { titulo: "Particulares", ligacoes: [{ href: "/comprar/particular", nome: "Comprar um veículo" }, { href: "/vender/particular", nome: "Vender o meu veículo" }] },
  { titulo: "Profissionais", ligacoes: [{ href: "/comprar/profissional", nome: "Comprar para revender" }, { href: "/vender/profissional", nome: "Vender a um cliente" }] },
  { titulo: "Ferramentas", ligacoes: [{ href: "/comparar", nome: "Comparar modelos" }, { href: "/avancado", nome: "Calculadora de lucro" }] },
  { titulo: "Sobre o site", ligacoes: [{ href: "/#como-funciona", nome: "Como funciona" }, { href: "/#o-que-recebe", nome: "O que recebe" }, { href: "/#planos", nome: "Planos e preços" }, { href: "/estado", nome: "Estado do serviço" }] },
];
const LEGAL = [{ href: "/termos", nome: "Termos e condições" }, { href: "/privacidade", nome: "Política de privacidade" }, { href: "/privacidade#cookies", nome: "Cookies" }];
const LIGACAO = "foco inline-flex min-h-11 items-center rounded-sm hover:text-white hover:underline lg:min-h-9";

export function Rodape() {
  return (
    <footer className="mt-auto bg-marinho text-marinho-texto">
      <div className="contentor pt-12 pb-8 lg:pt-16">
        <div className="grid gap-10 lg:grid-cols-[1fr_2.2fr] lg:gap-16">
          <div>
            <Link href="/" aria-label="TabelAuto, página inicial" className="foco block w-fit rounded-md text-xl"><Placa /></Link>
            <p className="mt-4 max-w-xs">Saiba quanto custa um veículo usado em Portugal antes de comprar ou vender.</p>
          </div>
          <nav aria-label="Rodapé" className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-4">
            {GRUPOS.map((g) => (
              <div key={g.titulo}>
                <h2 className="font-heading font-semibold text-white">{g.titulo}</h2>
                <ul className="mt-2 flex flex-col">{g.ligacoes.map((l) => <li key={l.href}><Link href={l.href} className={LIGACAO}>{l.nome}</Link></li>)}</ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="mt-10 border-t border-white/15 pt-6 lg:mt-12">
        <p className="max-w-[95ch]">
          O TabelAuto é uma ferramenta de comparação e não faz recomendações. Os preços vêm de anúncios e não são preços de venda. O site não vende veículos, não é intermediário e não verifica o histórico do veículo. Os resultados são
          estimativas e não substituem uma inspeção nem aconselhamento fiscal.
        </p>
        </div>
        <div className="mt-4 flex flex-col gap-x-8 md:flex-row md:items-center md:justify-between">
          <ul className="flex flex-wrap gap-x-6">{LEGAL.map((l) => <li key={l.href}><Link href={l.href} className={LIGACAO}>{l.nome}</Link></li>)}</ul>
          <p className="mt-3 md:mt-0">© 2026 TabelAuto</p>
        </div>
      </div>
    </footer>
  );
}
