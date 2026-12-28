import { RotateCcw } from "lucide-react";
import { EcraErro } from "@/components/ecras/EcraErro";
import { SemAcesso } from "@/components/ecras/SemAcesso";
import { SemSessao } from "@/components/ecras/SemSessao";
import { Button } from "@/components/ui/button";
import type { Recusa } from "@/hooks/useConsultaGuardada";
import { useReativarConsulta } from "@/hooks/useGerirConsulta";

/** Para onde se volta quando não há uma página anterior. */
const LISTA = "/painel/consultas";

function Cancelada({ id }: { id: string }) {
  const { reativar, aReativar, erro } = useReativarConsulta();
  return (
    <EcraErro titulo="Esta consulta está cancelada" texto="Enquanto estiver cancelada, ninguém vê o resultado. Se a reativar, volta a estar disponível para si e para as mesmas pessoas." voltar={LISTA} acao={
      <>
        {erro && <p role="alert" className="text-destructive">{erro}</p>}
        <Button className="h-13 gap-2.5 text-lg" onClick={() => reativar(id)} disabled={aReativar !== null}><RotateCcw aria-hidden className="size-5" />{aReativar ? "A reativar…" : "Reativar consulta"}</Button>
      </>
    } />
  );
}

/** No lugar do resultado, quando a consulta do endereço não abre. Não diz se ela existe. */
export function ConsultaRecusada({ motivo, id, referencia, repetir }: Recusa) {
  if (motivo === "sem-sessao") return <SemSessao aCarregar={false} espera="" titulo="Inicie sessão para ver esta consulta" />;
  if (motivo === "cancelada") return <Cancelada id={id} />;
  if (motivo === "indisponivel") return <SemAcesso voltar={LISTA} titulo="Esta consulta está cancelada" texto="Enquanto estiver cancelada, ninguém vê o resultado. Só quem a fez a pode reativar." />;
  if (motivo === "avaria") return <EcraErro referencia={referencia} tentar={repetir} voltar={LISTA} />;
  return <SemAcesso voltar={LISTA} titulo="Não tem acesso a esta consulta" texto="Só a abrem quem a fez, as pessoas escolhidas, o responsável e os gerentes da loja. Se precisa de a ver, peça a quem a fez." />;
}
