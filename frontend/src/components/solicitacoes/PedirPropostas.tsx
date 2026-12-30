import { cn } from "cn";
import { CircleCheck, Send } from "lucide-react";
import Link from "next/link";
import { BotoesJanela } from "@/components/base/BotoesJanela";
import { Janela } from "@/components/base/Janela";
import { ListaValores } from "@/components/base/ListaValores";
import { EscolhaModelo } from "@/components/campos/EscolhaModelo";
import { EscolhaVarios } from "@/components/campos/EscolhaVarios";
import { FaixaCarro } from "@/components/mercado/FaixaCarro";
import { Button, buttonVariants } from "@/components/ui/button";
import { Interesse } from "@/components/resultado/Interesse";
import { usePropostasDaConsulta, usePedirPropostas } from "@/hooks/useSolicitacoes";
import type { EntradaAvaliacao } from "@/types/avaliacao.types";

const BOTAO = "h-11 px-5 text-base";

/** No resultado de um particular, ao lado do preço: o botão para pedir propostas a stands. A janela mostra tudo o que segue e quando, e nada segue sem autorização. Se faltar dizer o que pretende, pergunta-o primeiro. */
export function PedirPropostas({ consulta, entrada }: { consulta: string | null; entrada: EntradaAvaliacao | null }) {
  const p = usePedirPropostas(consulta, entrada);
  if (!p) return null;
  const cancelar = <Button type="button" variant="discreto" className={BOTAO} onClick={p.fechar} disabled={p.aEnviar}>Cancelar</Button>;
  return (
    <>
      <Button className="h-11 bg-sol px-5 text-base text-marinho hover:bg-sol/85" onClick={p.abrir}><Send aria-hidden />Pedir propostas a stands</Button>
      <Janela aberta={p.aberta} fechar={p.fechar} titulo="Pedir propostas a stands" texto={p.faltaIntencao ? "Falta dizer o que pretende e quando." : p.semModelo ? "O modelo está por escolher: os stands podem ajudar." : "Escolha a zona e confirme o que segue."}>
        <div className="mb-4 overflow-hidden rounded-xl sm:[&>div]:h-22 sm:[&>div]:min-h-0"><FaixaCarro marca={p.marca} /></div>
        {p.faltaIntencao ? (
          <div className="flex flex-col gap-5">
            <Interesse consulta={consulta} naJanela />
            <BotoesJanela>{cancelar}</BotoesJanela>
          </div>
        ) : (
          <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); p.enviar(); }}>
            <div className="flex flex-col gap-3">
              <EscolhaModelo legenda="De onde quer receber propostas?" opcoes={p.opcoes} valor={p.onde} mudar={p.escolherOnde} />
              {p.distritos && <EscolhaVarios legenda="Distritos" opcoes={p.distritos} valores={p.escolhidos} alternar={p.alternar} />}
              <p role="status" className="font-medium">{p.alcance}</p>
            </div>
            <ListaValores linhas={[...p.seguem, { rotulo: "No mapa", valor: `${p.contacto.nome.trim().split(/\s+/)[0]}, no local da sua morada` }]} />
            <p className="text-sm text-muted-foreground">Se não encontrarmos a porta da morada, o ponto no mapa é aproximado.</p>
            <div className="rounded-lg bg-muted px-4 py-3">
              <p className="flex flex-wrap gap-x-3 wrap-anywhere"><span className="font-semibold">{p.contacto.nome}</span><span>{p.contacto.email}</span></p>
              <p className="mt-1 text-sm text-muted-foreground">Só para quem aceitar o pedido. Os preços e a morada escrita nunca seguem. Ao encerrar, o local e o nome deixam de aparecer.</p>
            </div>
            <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border p-3 has-checked:border-primary has-checked:bg-secondary has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
              <input type="checkbox" className="mt-0.5 size-5 shrink-0 cursor-pointer accent-primary outline-none" checked={p.confirmo} onChange={(e) => p.confirmar(e.target.checked)} />
              <span>Autorizo que os stands desta zona, e os que entrarem enquanto o pedido estiver aberto, vejam estes dados, com o meu primeiro nome e o local da minha morada no mapa.</span>
            </label>
            {p.erro && <p role="alert" className="text-destructive">{p.erro}</p>}
            <BotoesJanela>{cancelar}<Button type="submit" className={BOTAO} disabled={!p.podeEnviar}>{p.aEnviar ? "A enviar…" : "Enviar o pedido"}</Button></BotoesJanela>
          </form>
        )}
      </Janela>
    </>
  );
}

/** Depois de pedir, fica no lugar do botão: a quantos stands chegou, como está, e a ligação para o acompanhar. */
export function PedidoFeito({ consulta }: { consulta: string | null }) {
  const feita = usePropostasDaConsulta(consulta)?.feita;
  if (!feita) return null;
  return (
    <>
      <p role="status" className="flex basis-full items-start gap-2"><CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-sol" /><span><strong className="font-semibold">Pedido enviado.</strong> {feita.stands}. Estado: {feita.estado.nome.toLowerCase()}.</span></p>
      <Link href={feita.href} className={cn(buttonVariants({ className: "h-11 bg-sol px-5 text-base text-marinho hover:bg-sol/85" }))}>Ver a solicitação</Link>
    </>
  );
}
