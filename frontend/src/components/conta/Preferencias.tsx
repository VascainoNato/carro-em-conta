import { CircleCheck } from "lucide-react";
import { CampoVisto } from "@/components/campos/CampoVisto";
import { Seletor } from "@/components/campos/Seletor";
import { usePreferencias } from "@/hooks/usePreferencias";

/** O segundo separador de "Editar conta". Cada escolha guarda-se logo, sem o botão do formulário. */
export function Preferencias() {
  const { stands, resumo, guardado, erro } = usePreferencias();
  if (!stands && !resumo) return null;
  return (
    <section id="preferencias" aria-label="Preferências" className="mt-7">
      {stands && (
        <div className="mt-4">
          <Seletor nome="partilha-stands" legenda="Partilhar com stands da zona" legendaVisivel opcoes={stands.opcoes} valor={stands.valor} mudar={stands.mudar} />
          <p className="mt-3">{stands.explicacao}</p>
          <p className="mt-2 text-sm text-muted-foreground">Os stands recebem o seu nome, email e concelho, o carro e se quer comprar ou vender. Não recebem os preços.</p>
        </div>
      )}
      {resumo && <div className="mt-4"><CampoVisto rotulo="Resumo semanal da loja" ajuda="À segunda-feira, no site e por email: os carros parados, os que estão acima do preço de mercado e os que saem depressa na sua zona." valor={resumo.valor} mudar={resumo.mudar} /></div>}
      <p role="status" className="mt-3 flex min-h-6 items-center gap-2 text-sm font-medium">{guardado && <><CircleCheck aria-hidden className="size-4 text-bom" />Preferência guardada.</>}</p>
      {erro && <p role="alert" className="text-destructive">{erro}</p>}
    </section>
  );
}
