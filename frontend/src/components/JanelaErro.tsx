import { Dialog } from "@base-ui/react/dialog";
import { EcraErro } from "@/components/EcraErro";
import { useErro } from "@/hooks/useErro";

/** O ecrã de erro por cima da página. O que a pessoa escreveu continua por baixo. */
export function JanelaErro() {
  const { erro, tentar } = useErro();
  return (
    <Dialog.Root open={erro !== null} onOpenChange={(aberta) => { if (!aberta) tentar(); }}>
      <Dialog.Portal>
        <Dialog.Popup className="janela-erro fixed inset-0 z-50 flex flex-col overflow-y-auto bg-card outline-none">
          <EcraErro titulo={<Dialog.Title render={<span />}>Tivemos uma avaria</Dialog.Title>} referencia={erro?.referencia} tentar={tentar} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
