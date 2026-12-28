import Link from "next/link";
import { IconeEditarConta, IconeSair } from "@/components/base/IconesFerramenta";
import { estiloPagina } from "@/lib/cores";
import { pedirSaida } from "@/stores/saida.store";

/** Editar a conta e sair, no fundo do menu lateral e do menu do telemóvel. Cada menu dá o aspeto das suas linhas. */
export function OpcoesConta({ linha, aoTocar }: { linha: string; aoTocar?: () => void }) {
  return (
    <ul aria-label="Conta" className="flex flex-col gap-1">
      <li><Link href="/painel/conta" onClick={aoTocar} className={linha}><IconeEditarConta style={estiloPagina("conta")} />Editar conta</Link></li>
      <li><button type="button" onClick={() => { aoTocar?.(); pedirSaida(); }} className={`${linha} w-full cursor-pointer`}><IconeSair style={estiloPagina("sair")} />Terminar sessão</button></li>
    </ul>
  );
}
