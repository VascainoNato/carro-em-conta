import { Button } from "@/components/ui/button";
import { useInicioSemSessao } from "@/hooks/useSaida";

/** Só aparece se a página inicial não conseguiu terminar a sessão: sem isto, quem visita julgava ter saído. */
export function AvisoSessao({ caminho }: { caminho: string }) {
  const { falhou, aTentar, tentar } = useInicioSemSessao(caminho);
  if (!falhou) return null;
  return (
    <div role="alert" className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 bg-atencao px-4 py-2 text-sm font-medium text-black">
      <p>Não foi possível terminar a sessão. A sua conta continua aberta neste browser.</p>
      <Button variant="outline" className="h-11 border-black/40 bg-white px-4 text-black" onClick={tentar} disabled={aTentar}>{aTentar ? "A terminar sessão…" : "Tentar novamente"}</Button>
    </div>
  );
}
