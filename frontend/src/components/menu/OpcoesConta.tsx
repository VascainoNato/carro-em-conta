import Link from "next/link";
import { IconeEditarConta, IconeSair } from "@/components/base/IconesFerramenta";
import { useConta } from "@/hooks/useConta";

/** Editar a conta e sair, no fundo do menu lateral e do menu do telemóvel. Cada menu dá o aspeto das suas linhas. */
export function OpcoesConta({ linha, aoTocar }: { linha: string; aoTocar?: () => void }) {
  const { sair, aSair, erroSair } = useConta();
  return (
    <ul aria-label="Conta" className="flex flex-col gap-1">
      <li><Link href="/painel/conta" onClick={aoTocar} className={linha}><IconeEditarConta />Editar conta</Link></li>
      {/* O menu fica aberto enquanto sai, para se ver se falhou. */}
      <li><button type="button" disabled={aSair} onClick={sair} className={`${linha} w-full cursor-pointer disabled:cursor-default disabled:opacity-60`}><IconeSair />{aSair ? "A terminar sessão…" : "Terminar sessão"}</button></li>
      {erroSair && <li role="alert" className="px-3 py-1 text-sm text-destructive">{erroSair}</li>}
    </ul>
  );
}
