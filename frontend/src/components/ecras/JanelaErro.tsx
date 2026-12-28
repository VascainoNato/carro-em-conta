import { Dialog } from "@base-ui/react/dialog";
import { EcraErro } from "@/components/ecras/EcraErro";
import { PAINEL, useInicio } from "@/hooks/useConta";
import { useErro } from "@/hooks/useErro";
import { fecharErro } from "@/stores/erro.store";

/** O ecrã de erro por cima da página. O que a pessoa escreveu continua por baixo. */
export function JanelaErro() {
  const { erro, tentar } = useErro(), inicio = useInicio();
  return (
    <Dialog.Root open={erro !== null} onOpenChange={(aberta) => { if (!aberta) tentar(); }}>
      <Dialog.Portal>
        <Dialog.Popup className="janela-erro fixed inset-0 z-50 flex flex-col overflow-y-auto bg-card outline-none">
          <EcraErro inicio={inicio} voltar={inicio === PAINEL ? PAINEL : undefined} aoVoltar={fecharErro} porCima titulo={<Dialog.Title render={<span />}>Ocorreu um erro</Dialog.Title>} referencia={erro?.referencia} tentar={tentar} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
