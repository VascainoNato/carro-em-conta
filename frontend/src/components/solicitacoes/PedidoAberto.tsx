import { cn } from "cn";
import Link from "next/link";
import { BotoesJanela } from "@/components/base/BotoesJanela";
import { Janela } from "@/components/base/Janela";
import { ListaValores } from "@/components/base/ListaValores";
import { Escolha } from "@/components/campos/CampoEscolha";
import { FaixaCarro } from "@/components/mercado/FaixaCarro";
import { ListaSimulacoes } from "@/components/solicitacoes/ListaSimulacoes";
import { SeloEstado } from "@/components/quadro/SeloEstado";
import { Button, buttonVariants } from "@/components/ui/button";
import { usePedidoAberto } from "@/hooks/useAtender";

const BOTAO = "h-11 px-5 text-base";

/** Um pedido de um cliente: o que a pessoa quer, quando, e o que a loja pode fazer a seguir. O apelido e o email só vêm da API depois de a loja o aceitar. */
export function PedidoAberto() {
  const a = usePedidoAberto(), { pedido: p, contacto, quem, desistir, ocupado } = a;
  const falha = a.falha && <p role="alert" className="mb-4 text-destructive">{a.falha}</p>;
  if (p && desistir?.aConfirmar) return (
    <Janela aberta={a.aberto} fechar={a.fechar} titulo="Deixar de tratar este pedido?" texto="O cliente é avisado de que a sua loja deixou de o tratar, e o contacto dele deixa de aparecer. Não é possível voltar atrás.">
      {falha}
      <BotoesJanela>
        <Button variant="discreto" className={BOTAO} onClick={desistir.voltar} disabled={ocupado}>Voltar</Button>
        <Button variant="perigo" className={BOTAO} onClick={desistir.confirmar} disabled={ocupado}>Deixar de tratar</Button>
      </BotoesJanela>
    </Janela>
  );
  const contactar = contacto && <div className="mt-4 rounded-lg bg-muted p-4"><p className="font-semibold wrap-anywhere">{contacto.nome}</p><a href={`mailto:${contacto.email}`} className="foco inline-flex min-h-11 items-center rounded-sm text-primary underline wrap-anywhere">{contacto.email}</a><p className="text-sm text-muted-foreground">Use este contacto só para responder a este pedido.</p></div>;
  const simulacoes = <ListaSimulacoes simulacoes={a.simulacoes} ocupado={ocupado} usar={a.usar} />;
  if (p && a.acabouDeAceitar && !a.consulta) return (
    <Janela aberta={a.aberto} fechar={a.fechar} titulo="Pedido aceite" texto={`O cliente já sabe que a sua loja vai tratar dele: ${p.nome}.`}>
      {contactar}
      {a.simular ? <div className="mt-5"><h3 className="text-lg font-semibold tracking-tight">O que quer fazer agora?</h3><p className="mt-1 text-muted-foreground">Uma simulação mostra o preço de mercado e as suas contas. O cliente não a vê, e só responde com ela se quiser. Se deixar para depois, o pedido fica no quadro.</p></div>
        : <p className="mt-5">{p.responsavel} já foi avisado de que trata deste pedido.</p>}
      {simulacoes}
      {falha && <div className="mt-4">{falha}</div>}
      <div className="mt-6"><BotoesJanela>
        <Button variant="discreto" className={BOTAO} onClick={a.fechar} disabled={ocupado}>{a.simular ? "Deixar para depois" : "Fechar"}</Button>
        {a.simular && <Link href={a.simular} className={cn(buttonVariants({ className: BOTAO }))}>{a.simulacoes.length ? "Nova simulação" : "Fazer simulação"}</Link>}
      </BotoesJanela></div>
    </Janela>
  );
  return (
    <Janela aberta={a.aberto} fechar={a.fechar} titulo={p?.nome ?? "Pedido de um cliente"} texto={p ? `${p.cliente ? `${p.cliente} · ` : ""}${p.quer} · ${p.onde}` : a.erro ? "Não foi possível abrir este pedido." : "A carregar…"}>
      {a.erro && <p role="alert" className="mb-5 rounded-lg border border-atencao/60 bg-atencao/10 p-4">{a.erro}</p>}
      {p && <>
        <div className="mb-5 overflow-hidden rounded-xl sm:[&>div]:h-28 sm:[&>div]:min-h-0"><FaixaCarro marca={p.marca} /></div>
        <p className="mb-2"><SeloEstado {...p.situacao} /></p>
        <ListaValores linhas={[{ rotulo: "Características", valor: p.etiquetas.join(" · ") || "Sem mais dados" }, { rotulo: "Distância", valor: p.distancia }, { rotulo: "Pedido", valor: p.quando }, ...(p.responsavel && !quem ? [{ rotulo: "Quem trata", valor: p.responsavel }] : [])]} />
        {p.aproximado && <p className="mt-3 text-sm text-muted-foreground">{p.aproximado}</p>}
        {p.semModelo && <p className="mt-3 rounded-lg bg-muted p-3">O cliente ainda não escolheu o modelo e conta com a sua ajuda. Ao simular, pode escolher qualquer modelo da marca.</p>}
        {contactar || <p className="mt-3 text-sm text-muted-foreground">O nome completo e o email do cliente aparecem depois de aceitar o pedido, e ele fica a saber que é a sua loja que o vai tratar. Pode simular antes, sem compromisso.</p>}
        {simulacoes}
        <div className="mt-4 mb-5">
          {quem && <Escolha campo={{ id: "responsavel", rotulo: "Quem trata do pedido", valor: quem.valor, opcoes: quem.opcoes }} mudar={quem.mudar} />}
          {a.atribuir && a.comConsulta && <p className="mt-2 text-sm text-muted-foreground">Quem ficar com o pedido faz uma consulta nova. A que já existe continua no quadro.</p>}
        </div>
      </>}
      {falha}
      <BotoesJanela>
        {(!p || !a.aceitar && !a.simular) && <Button variant="discreto" className={BOTAO} onClick={a.fechar} disabled={ocupado}>Fechar</Button>}
        {desistir && !a.atribuir && <Button variant="outline" className={BOTAO} onClick={desistir.pedir} disabled={ocupado}>Deixar de tratar</Button>}
        {a.responder && <Button variant={p?.ignorado ? "default" : "discreto"} className={BOTAO} onClick={a.responder} disabled={ocupado}>{p?.ignorado ? "Voltar a pôr na lista" : "Não atender"}</Button>}
        {a.conversa && !a.atribuir && <Link href={a.conversa} className={cn(buttonVariants({ variant: "outline", className: BOTAO }))}>Abrir a conversa</Link>}
        {a.aceitar && a.simular && <Link href={a.simular} className={cn(buttonVariants({ variant: "outline", className: BOTAO }))}>{a.simulacoes.length ? "Nova simulação" : "Simular primeiro"}</Link>}
        {a.aceitar && <Button className={BOTAO} onClick={a.aceitar} disabled={ocupado || !quem?.valor}>Aceitar</Button>}
        {a.atribuir ? <Button className={BOTAO} onClick={a.atribuir} disabled={ocupado}>Passar o pedido</Button>
          : a.simular && !a.aceitar ? <Link href={a.simular} className={cn(buttonVariants({ className: BOTAO }))}>{a.simulacoes.length ? "Nova simulação" : "Fazer simulação"}</Link>
          : a.consulta && <Link href={a.consulta} className={cn(buttonVariants({ className: BOTAO }))}>Abrir a consulta</Link>}
      </BotoesJanela>
    </Janela>
  );
}
