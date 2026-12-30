import { Eye } from "lucide-react";
import { CampoVisto } from "@/components/campos/CampoVisto";
import { BOTAO_PDF } from "@/components/partilha/BotaoPdf";
import { JanelaPdf } from "@/components/partilha/JanelaPdf";
import { Button } from "@/components/ui/button";
import { useTendencia } from "@/hooks/useGaragem";
import { useVerPdf } from "@/hooks/useVerPdf";

/** O aviso de subidas e descidas de um carro. Só diz números: o que fazer com eles é com a pessoa. */
export function AvisoTendencia({ id }: { id: string }) {
  const { ligada, mudar, erro } = useTendencia(id);
  return (
    <div>
      <CampoVisto rotulo="Avisar de subidas e descidas" ajuda="Quando o preço de mercado mudar 5% ou mais, ou o número de anúncios 20% ou mais, em 30 dias. No site e por email." valor={ligada} mudar={mudar} />
      {erro && <p role="alert" className="mt-2 text-sm text-destructive">{erro}</p>}
    </div>
  );
}

/** O relatório do carro abre sem sair da garagem, e descarrega-se de lá. */
export function RelatorioViatura({ id }: { id: string }) {
  const { abrir, janela } = useVerPdf({ viatura: id });
  return <div className="sm:w-fit"><Button variant="outline" className={BOTAO_PDF} onClick={abrir}><Eye aria-hidden className="size-5" />Ver relatório em PDF</Button><JanelaPdf {...janela} /></div>;
}
