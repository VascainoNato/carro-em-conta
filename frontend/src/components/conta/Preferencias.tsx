import { CircleCheck } from "lucide-react";
import { CampoVisto } from "@/components/campos/CampoVisto";
import { Seletor } from "@/components/campos/Seletor";
import { usePreferencias } from "@/hooks/usePreferencias";

/** O segundo separador de "Editar conta". Cada escolha guarda-se logo, sem o botão do formulário. */
export function Preferencias() {
  const { stands, resumo, pedidos, guardado, erro } = usePreferencias();
  if (!stands && !resumo && !pedidos) return null;
  return (
    <section id="preferencias" aria-label="Preferências" className="mt-7">
      {stands && (
        <div className="mt-4">
          <Seletor nome="partilha-stands" legenda="Pedir propostas a stands" legendaVisivel opcoes={stands.opcoes} valor={stands.valor} mudar={stands.mudar} />
          <p className="mt-3">{stands.explicacao}</p>
          <p className="mt-2 text-sm text-muted-foreground">Os stands da zona veem o veículo, o que pretende, quando, o seu primeiro nome e o local da morada no mapa. O apelido e o email só seguem para quem aceitar o pedido.</p>
        </div>
      )}
      {resumo && <div className="mt-4"><CampoVisto rotulo="Resumo semanal da loja" ajuda="À segunda-feira, no site e por email: os veículos parados, os que estão acima do preço de mercado e os que saem depressa na sua zona." valor={resumo.valor} mudar={resumo.mudar} /></div>}
      {pedidos && <div className="mt-4"><CampoVisto rotulo="Emails de pedidos de clientes" ajuda="Um email por cada particular da sua zona que peça propostas. No site, os pedidos aparecem sempre." valor={pedidos.valor} mudar={pedidos.mudar} /></div>}
      <p role="status" className="mt-3 flex min-h-6 items-center gap-2 text-sm font-medium">{guardado && <><CircleCheck aria-hidden className="size-4 text-bom" />Preferência guardada.</>}</p>
      {erro && <p role="alert" className="text-destructive">{erro}</p>}
    </section>
  );
}
