import { LogOut } from "lucide-react";
import { ListaValores } from "@/components/ListaValores";
import { Button } from "@/components/ui/button";
import { useConta } from "@/hooks/useConta";

/** Os dados de quem já tem sessão e o botão para sair. */
export function ContaAberta() {
  const { linhas, sair, aSair, erroSair } = useConta();
  return (
    <div className="mt-6">
      <div className="border-y [&_dd]:wrap-anywhere"><ListaValores linhas={linhas} /></div>
      {erroSair && <p role="alert" className="mt-4 text-destructive">{erroSair}</p>}
      <div className="mt-6 flex flex-wrap gap-3">
        <Button variant="outline" className="h-12 px-5 text-base" onClick={sair} disabled={aSair}><LogOut aria-hidden />{aSair ? "A terminar sessão…" : "Terminar sessão"}</Button>
      </div>
    </div>
  );
}
