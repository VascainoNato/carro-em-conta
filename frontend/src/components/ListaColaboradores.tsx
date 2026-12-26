import { Menu } from "@base-ui/react/menu";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown, CircleCheck, Ellipsis, History, Mail, MailX, MessagesSquare, RotateCw, Search, Send, UserCheck, UserPlus, UserX } from "lucide-react";
import type { ReactNode } from "react";
import { Campo } from "@/components/Campo";
import { Carro } from "@/components/Carro";
import { EscolhaModelo } from "@/components/EscolhaModelo";
import { Janela } from "@/components/Janela";
import { PlacaPessoa } from "@/components/PlacaPessoa";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useFalarCom } from "@/hooks/useChat";
import { useEquipa } from "@/hooks/useEquipa";
import type { ColunaEquipa, EstadoPessoa, LinhaEquipa } from "@/lib/equipa";

const ESTADOS: Record<EstadoPessoa, string> = { ativo: "bg-bom", convidado: "bg-atencao", suspenso: "bg-mau" };
const OPCAO = "flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-md px-3 text-left font-medium outline-none data-highlighted:bg-secondary data-disabled:opacity-60 [&_svg]:size-5 [&_svg]:shrink-0";
const CABECA = "h-11 px-3 text-left font-medium first:pl-5 last:pr-3";
interface Acao { nome: string; icone: ReactNode; fazer: () => void; perigo?: boolean }

const Estado = ({ linha: l }: { linha: LinhaEquipa }) => (
  <span className="inline-flex items-center gap-2 whitespace-nowrap"><span aria-hidden className={`size-2.5 shrink-0 rounded-full ${l.expirado ? "bg-mau" : ESTADOS[l.estado]}`} />{l.rotuloEstado}</span>
);

/** O que se pode fazer a uma pessoa ou a um convite, num só botão, para a linha não encher. */
function Acoes({ nome, acoes, ocupado }: { nome: string; acoes: Acao[]; ocupado: boolean }) {
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger disabled={ocupado} aria-label={`Ações para ${nome}`} title="Ações" className="foco flex size-11 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:cursor-default disabled:opacity-50 data-popup-open:bg-muted"><Ellipsis aria-hidden className="size-5" /></Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner side="bottom" align="end" sideOffset={4} collisionPadding={16} className="z-30 outline-none">
          <Menu.Popup className="w-60 rounded-xl border bg-popover p-1.5 shadow-lg outline-none transition duration-150 ease-out data-ending-style:opacity-0 data-starting-style:-translate-y-1 data-starting-style:opacity-0 motion-reduce:transition-none">
            {acoes.map((a) => <Menu.Item key={a.nome} onClick={a.fazer} className={`${OPCAO} ${a.perigo ? "text-destructive [&_svg]:text-destructive" : "data-highlighted:text-primary [&_svg]:text-primary"}`}>{a.icone}{a.nome}</Menu.Item>)}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

/** A equipa da loja numa só lista: quem lá está e quem foi convidado. Procura, filtra, ordena e muda de página. No telemóvel, cada linha passa a um bloco. */
export function ListaColaboradores() {
  const { lista, resumo, sozinho, aCarregar, erro, repetir, aviso, erroAcao, ocupado, cancelar, reenviar, reativar, verConsultas, convidar, suspensao } = useEquipa();
  const { falarCom, aAbrir, erroFalar } = useFalarCom();
  const { ordem } = lista;

  const acoesDe = (l: LinhaEquipa): Acao[] => (l.convite ? [
    { nome: "Reenviar convite", icone: <Send aria-hidden />, fazer: () => reenviar(l.nome) },
    { nome: "Cancelar convite", icone: <MailX aria-hidden />, fazer: () => cancelar(l.id), perigo: true },
  ] : [
    ...(l.dono || l.estado === "suspenso" ? [] : [{ nome: "Enviar mensagem", icone: <MessagesSquare aria-hidden />, fazer: () => falarCom(l.id) }]),
    { nome: "Ver consultas", icone: <History aria-hidden />, fazer: () => { verConsultas(l.id); document.getElementById("consultas-loja")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); } },
    ...(l.dono ? [] : [l.estado === "suspenso" ? { nome: "Devolver o acesso", icone: <UserCheck aria-hidden />, fazer: () => reativar(l.id) } : { nome: "Suspender acesso", icone: <UserX aria-hidden />, fazer: () => suspensao.abrir(l), perigo: true }]),
  ]);

  const coluna = (por: ColunaEquipa, nome: string, direita = false) => {
    const atual = ordem?.por === por, Seta = !atual ? ChevronsUpDown : ordem.desce ? ArrowDown : ArrowUp;
    return (
      <th scope="col" aria-sort={!atual ? "none" : ordem.desce ? "descending" : "ascending"} className={`${CABECA} ${direita ? "text-right" : ""}`}>
        <button type="button" onClick={() => lista.ordenar(por)} className={`foco inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-sm hover:text-foreground ${atual ? "font-semibold text-foreground" : ""}`}>{nome}<Seta aria-hidden className="size-4" /></button>
      </th>
    );
  };

  return (
    <section aria-labelledby="equipa">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 id="equipa" className="text-3xl font-bold tracking-tight max-sm:text-2xl">Colaboradores</h1>
          <p className="mt-1 text-muted-foreground">{resumo ?? "A equipa da sua loja."}</p>
        </div>
        <Button className="h-12 gap-2 px-5 text-base max-sm:w-full" onClick={convidar.abrir}><UserPlus aria-hidden className="size-5" />Convidar vendedor</Button>
      </div>
      <p role="status" className={aviso ? "mb-4 flex items-center gap-3 rounded-xl border border-bom/40 bg-bom/10 p-4 font-medium" : "sr-only"}>{aviso && <CircleCheck aria-hidden className="size-5 shrink-0 text-bom" />}{aviso}</p>
      {(erroAcao ?? erroFalar) && <p role="alert" className="mb-4 text-destructive">{erroAcao ?? erroFalar}</p>}

      {aCarregar ? (
        <div role="status" className="divide-y overflow-hidden rounded-xl border bg-card">
          <span className="sr-only">A abrir a equipa…</span>
          {[0, 1, 2].map((i) => <div key={i} aria-hidden className="flex items-center gap-4 p-5 motion-safe:animate-pulse"><span className="h-9 w-15 rounded-md bg-muted" /><span className="flex flex-1 flex-col gap-2"><span className="h-5 w-40 rounded bg-muted" /><span className="h-4 w-56 max-w-full rounded bg-muted" /></span></div>)}
        </div>
      ) : erro ? <div role="alert" className="cartao flex flex-col items-start gap-4"><p>{erro}</p><Button variant="outline" className="h-11 px-4 text-base" onClick={repetir}><RotateCw aria-hidden />Tentar de novo</Button></div>
        : (
          <>
            {!sozinho && (
              <div className="mb-4 flex flex-wrap items-center gap-3">
                <div className="relative w-full sm:w-72">
                  <Search aria-hidden className="pointer-events-none absolute inset-y-0 left-3 my-auto size-5 text-muted-foreground" />
                  <Input type="search" aria-label="Procurar na equipa" placeholder="Nome ou email" autoComplete="off" maxLength={80} className="h-11 bg-card pl-10 text-base" value={lista.procura} onChange={(e) => lista.procurar(e.target.value)} />
                </div>
                <EscolhaModelo legenda="Estado" legendaOculta opcoes={lista.filtros} valor={lista.filtro} mudar={lista.filtrar} />
              </div>
            )}
            <div className="overflow-hidden rounded-xl border bg-card">
              {!lista.linhas.length ? <div className="flex flex-col items-start gap-4 p-5 md:p-6"><p>Ninguém com estas escolhas.</p><Button variant="outline" className="h-11 px-4 text-base" onClick={lista.tirarFiltros}>Ver todos</Button></div> : (
                <table className="w-full max-md:block">
                  <caption className="sr-only">Pessoas da loja e convites por aceitar</caption>
                  <thead className="border-b bg-muted/60 text-sm text-muted-foreground max-md:sr-only">
                    <tr>{coluna("nome", "Pessoa")}<th scope="col" className={`${CABECA} max-lg:hidden`}>Função</th><th scope="col" className={CABECA}>Estado</th>{coluna("consultas", "Consultas", true)}{coluna("desde", "Na loja desde")}<th scope="col" className="w-14"><span className="sr-only">Ações</span></th></tr>
                  </thead>
                  <tbody className="divide-y max-md:block">
                    {lista.linhas.map((l) => (
                      <tr key={l.id} className="transition-colors hover:bg-secondary/50 max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto] max-md:items-center max-md:gap-x-2 max-md:py-4 max-md:pr-2 max-md:pl-4">
                        <th scope="row" className="text-left font-normal md:py-3 md:pr-3 md:pl-5">
                          <span className="flex items-center gap-4 max-md:gap-3">
                            {l.convite ? <span aria-hidden className="flex h-9 w-15 shrink-0 items-center justify-center rounded-md border-2 border-dashed border-muted-foreground/50 text-muted-foreground"><Mail className="size-4" /></span> : <PlacaPessoa texto={l.iniciais} apagada={l.estado === "suspenso"} />}
                            <span className="min-w-0"><span className={`block leading-snug font-semibold wrap-anywhere ${l.convite ? "" : "text-lg"}`}>{l.nome}</span><span className="block text-sm text-muted-foreground wrap-anywhere">{l.email && <>{l.email}<span className="max-md:hidden lg:hidden"> · </span></>}<span className="max-md:hidden lg:hidden">{l.funcao}</span></span></span>
                          </span>
                        </th>
                        <td className="px-3 max-lg:hidden">{l.funcao}</td>
                        <td className="md:px-3 max-md:col-start-1 max-md:row-start-2 max-md:mt-2 max-md:text-sm"><Estado linha={l} /><span className="text-muted-foreground md:hidden"> · {l.funcao}</span></td>
                        <td className="tabular-nums md:px-3 md:text-right max-md:hidden">{l.consultas}</td>
                        <td className="text-muted-foreground tabular-nums md:px-3 max-md:col-start-1 max-md:row-start-3 max-md:text-sm"><span className="md:hidden">{l.convite ? "" : `${l.numero === 1 ? "1 consulta" : `${l.consultas} consultas`} · na loja desde `}</span>{l.desde}</td>
                        <td className="md:w-14 md:pr-3 max-md:col-start-2 max-md:row-start-1"><Acoes nome={l.nome} acoes={acoesDe(l)} ocupado={ocupado || aAbrir} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {sozinho && (
                <div className="flex items-center gap-6 border-t bg-secondary/40 p-5 max-sm:flex-col max-sm:text-center md:p-6">
                  <div className="w-32 shrink-0"><Carro /></div>
                  <div><h2 className="text-lg font-semibold tracking-tight">Há lugares livres</h2><p className="text-muted-foreground">Convide os seus vendedores. Cada um faz consultas com a conta dele e fala consigo no chat.</p></div>
                </div>
              )}
            </div>
            {lista.paginas > 1 && (
              <nav aria-label="Páginas da equipa" className="mt-4 flex items-center justify-between gap-4">
                <Button variant="outline" className="h-11 px-4 text-base" disabled={lista.pagina <= 1} onClick={() => lista.mudarPagina(lista.pagina - 1)}><ChevronLeft aria-hidden />Anterior</Button>
                <p className="text-muted-foreground tabular-nums">Página {lista.pagina} de {lista.paginas}</p>
                <Button variant="outline" className="h-11 px-4 text-base" disabled={lista.pagina >= lista.paginas} onClick={() => lista.mudarPagina(lista.pagina + 1)}>Seguinte<ChevronRight aria-hidden /></Button>
              </nav>
            )}
          </>
        )}

      <Janela aberta={convidar.aberta} fechar={convidar.fechar} titulo="Convidar vendedor" texto="Enviamos um email com um link que vale 7 dias.">
        <form noValidate onSubmit={(e) => { e.preventDefault(); convidar.enviar(); }} className="flex flex-col gap-5">
          <Campo id="email-convite" rotulo="Email do vendedor" erro={convidar.erro ?? undefined} ajuda="Tem de ser um email ainda sem conta no CarroEmConta.">
            <Input id="email-convite" type="email" autoCapitalize="none" spellCheck={false} autoComplete="off" placeholder="nome@exemplo.pt" className="h-11 text-base" value={convidar.email} onChange={(e) => convidar.escrever(e.target.value)} aria-invalid={Boolean(convidar.erro)} aria-describedby="email-convite-nota" />
          </Campo>
          <Button type="submit" className="h-12 text-base" disabled={convidar.aEnviar}>{convidar.aEnviar ? "A enviar…" : "Enviar convite"}</Button>
        </form>
      </Janela>
      <Janela aberta={suspensao.pessoa !== null} fechar={suspensao.fechar} titulo={`Suspender ${suspensao.pessoa?.nome ?? ""}?`} texto="A pessoa sai já da conta e não volta a entrar. Os dados dela ficam guardados, e pode devolver o acesso quando quiser.">
        {suspensao.erro && <p role="alert" className="mb-4 text-destructive">{suspensao.erro}</p>}
        <div className="flex flex-wrap gap-3">
          <Button variant="destructive" className="h-12 px-5 text-base" onClick={suspensao.confirmar} disabled={suspensao.aSuspender}>{suspensao.aSuspender ? "A suspender…" : "Suspender acesso"}</Button>
          <Button variant="outline" className="h-12 px-5 text-base" onClick={suspensao.fechar}>Cancelar</Button>
        </div>
      </Janela>
    </section>
  );
}
