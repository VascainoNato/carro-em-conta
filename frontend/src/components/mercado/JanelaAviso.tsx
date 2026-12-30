import { BellPlus } from "lucide-react";
import { BotoesJanela } from "@/components/base/BotoesJanela";
import { Janela } from "@/components/base/Janela";
import { PlacaAcao } from "@/components/base/PlacaAcao";
import { Escolha } from "@/components/campos/CampoEscolha";
import { ListaCampos } from "@/components/campos/ListaCampos";
import { Button } from "@/components/ui/button";
import { useNovoAviso } from "@/hooks/useNovoAviso";
import type { Opcao } from "@/types/ecra.types";
import { FormularioAtual } from "@/stores/formulario.store";

/** Escolher o carro e a zona. Só o modelo é obrigatório. */
export function JanelaAviso({ zonas }: { zonas: Opcao[] | null }) {
  const j = useNovoAviso();
  return (
    <Janela aberta={j.aberta} fechar={j.fechar} titulo="Criar um aviso" texto="Dizemos-lhe quando aparecerem anúncios novos deste veículo.">
      <form noValidate className="flex flex-col gap-6" onSubmit={(e) => { e.preventDefault(); j.submeter(); }}>
        {!j.pronto ? <p role="status" className="text-muted-foreground">A carregar…</p> : (
          <>
            {zonas && <Escolha campo={{ id: "zona-aviso", rotulo: "Zona", valor: j.zona, opcoes: zonas }} mudar={j.mudarZona} />}
            <FormularioAtual value={j.loja}><div className="grid gap-x-4 gap-y-5 sm:grid-cols-2"><ListaCampos campos={j.campos} /></div></FormularioAtual>
          </>
        )}
        {j.erro && <p role="alert" className="text-destructive">{j.erro}</p>}
        <BotoesJanela>
          <Button variant="discreto" className="h-11 px-5 text-base" onClick={j.fechar}>Voltar</Button>
          <PlacaAcao submeter icone={<BellPlus aria-hidden />} desativado={!j.pronto || j.aEnviar}>{j.aEnviar ? "A guardar…" : "Criar"}</PlacaAcao>
        </BotoesJanela>
      </form>
    </Janela>
  );
}
