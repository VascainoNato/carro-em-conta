import { ArrowDown, ArrowUp, ChevronsUpDown, CircleCheck, Gauge, Mail, MailX, RotateCw, Search, Send, UserCheck, UserCog, UserPlus, UserX } from "lucide-react";
import { IconeChat, IconeConsultas } from "@/components/base/IconesFerramenta";
import { Acoes, type Acao } from "@/components/base/Acoes";
import { Campo } from "@/components/campos/Campo";
import { Carro } from "@/components/cenas/Carro";
import { Seletor } from "@/components/campos/Seletor";
import { EscolhaModelo } from "@/components/campos/EscolhaModelo";
import { BotoesJanela } from "@/components/base/BotoesJanela";
import { Janela } from "@/components/base/Janela";
import { PlacaPessoa } from "@/components/loja/PlacaPessoa";
import { Paginacao } from "@/components/base/Paginacao";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useFalarCom } from "@/hooks/useChat";
import { useEquipa } from "@/hooks/useEquipa";
import { formatarEuros } from "@/lib/formatar";
import type { FuncaoEquipa } from "@/types/conta.types";
import type { ColunaEquipa, EstadoPessoa, LinhaEquipa } from "@/lib/equipa";

const ESTADOS: Record<EstadoPessoa, string> = { ativo: "bg-bom", convidado: "bg-atencao", suspenso: "bg-mau" };
const PODE: Record<FuncaoEquipa, string> = {
  vendedor: "Faz consultas e usa o chat. Só vê as consultas que fez ou que lhe enviaram.",
  gerente: "Faz o mesmo que um vendedor, vê as consultas de toda a loja, e convida e suspende vendedores.",
};
const CABECA = "h-11 px-3 text-left font-medium first:pl-5 last:pr-3";

const Estado = ({ linha: l }: { linha: LinhaEquipa }) => (
  <span className="inline-flex items-center gap-2 whitespace-nowrap"><span aria-hidden className={`size-2.5 shrink-0 rounded-full ${l.expirado ? "bg-mau" : ESTADOS[l.estado]}`} />{l.rotuloEstado}</span>
);

/** A equipa da loja numa só lista: quem lá está e quem foi convidado. Procura, filtra, ordena e muda de página. No telemóvel, cada linha passa a um bloco. */
export function ListaColaboradores() {
  const { lista, resumo, sozinho, aCarregar, erro, repetir, aviso, erroAcao, ocupado, cancelar, reenviar, reativar, verConsultas, eu, nomeia, gere, convidar, nomeacao, limite, suspensao } = useEquipa();
  const { falarCom, aAbrir, erroFalar } = useFalarCom();
  const { ordem } = lista;

  const acoesDe = (l: LinhaEquipa): Acao[] => (l.convite ? (gere(l) ? [
    { nome: "Reenviar convite", icone: <Send aria-hidden />, fazer: () => reenviar(l) },
    { nome: "Cancelar convite", icone: <MailX aria-hidden />, fazer: () => cancelar(l.id), perigo: true },
  ] : []) : [
    ...(l.id === eu || l.estado === "suspenso" ? [] : [{ nome: "Enviar mensagem", icone: <IconeChat />, fazer: () => falarCom(l.id) }]),
    { nome: "Ver consultas", icone: <IconeConsultas />, fazer: () => { verConsultas(l.id); document.getElementById("consultas-loja")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); } },
    ...(nomeia && l.cargo && l.estado === "ativo" ? [{ nome: l.cargo === "gerente" ? "Passar a vendedor" : "Nomear gerente", icone: <UserCog aria-hidden />, fazer: () => nomeacao.abrir(l) }] : []),
    ...(gere(l) && l.estado === "ativo" ? [{ nome: "Limite de compra", icone: <Gauge aria-hidden />, fazer: () => limite.abrir(l) }] : []),
    ...(!gere(l) ? [] : [l.estado === "suspenso" ? { nome: "Restabelecer acesso", icone: <UserCheck aria-hidden />, fazer: () => reativar(l.id) } : { nome: "Suspender acesso", icone: <UserX aria-hidden />, fazer: () => suspensao.abrir(l), perigo: true }]),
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
        <div className="sobre-estrada">
          <h1 id="equipa" className="scroll-mt-20 text-3xl font-bold tracking-tight max-sm:text-2xl">Colaboradores</h1>
          <p className="mt-1 text-muted-foreground">{resumo ?? "A equipa da sua loja."}</p>
        </div>
        <Button className="h-12 gap-2 px-5 text-base max-sm:w-full" onClick={convidar.abrir}><UserPlus aria-hidden className="size-5" />{nomeia ? "Convidar pessoa" : "Convidar vendedor"}</Button>
      </div>
      <p role="status" className={aviso ? "mb-4 flex items-center gap-3 rounded-xl border border-bom/40 bg-bom/10 p-4 font-medium" : "sr-only"}>{aviso && <CircleCheck aria-hidden className="size-5 shrink-0 text-bom" />}{aviso}</p>
      {(erroAcao ?? erroFalar) && <p role="alert" className="mb-4 text-destructive">{erroAcao ?? erroFalar}</p>}

      {aCarregar ? (
        <div role="status" className="divide-y overflow-hidden rounded-xl border bg-card">
          <span className="sr-only">A carregar a equipa…</span>
          {[0, 1, 2].map((i) => <div key={i} aria-hidden className="flex items-center gap-4 p-5 motion-safe:animate-pulse"><span className="h-9 w-15 rounded-md bg-muted" /><span className="flex flex-1 flex-col gap-2"><span className="h-5 w-40 rounded bg-muted" /><span className="h-4 w-56 max-w-full rounded bg-muted" /></span></div>)}
        </div>
      ) : erro ? <div role="alert" className="cartao flex flex-col items-start gap-4"><p>{erro}</p><Button variant="outline" className="h-11 px-4 text-base" onClick={repetir}><RotateCw aria-hidden />Tentar novamente</Button></div>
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
              {!lista.linhas.length ? <div className="flex flex-col items-start gap-4 p-5 md:p-6"><p>Nenhuma pessoa corresponde aos filtros.</p><Button variant="outline" className="h-11 px-4 text-base" onClick={lista.tirarFiltros}>Ver todos</Button></div> : (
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
                            <span className="min-w-0"><span className={`block leading-snug font-semibold wrap-anywhere ${l.convite ? "" : "text-lg"}`}>{l.nome}</span><span className="block text-sm text-muted-foreground wrap-anywhere">{l.email && <>{l.email}<span className="max-md:hidden lg:hidden"> · </span></>}<span className="max-md:hidden lg:hidden">{l.funcao}</span></span>{l.limite !== null && <span className="block text-sm text-muted-foreground">Limite de compra: {formatarEuros(l.limite)}</span>}</span>
                          </span>
                        </th>
                        <td className="px-3 max-lg:hidden">{l.funcao}</td>
                        <td className="md:px-3 max-md:col-start-1 max-md:row-start-2 max-md:mt-2 max-md:text-sm"><Estado linha={l} /><span className="text-muted-foreground md:hidden"> · {l.funcao}</span></td>
                        <td className="tabular-nums md:px-3 md:text-right max-md:hidden">{l.consultas}</td>
                        <td className="text-muted-foreground tabular-nums md:px-3 max-md:col-start-1 max-md:row-start-3 max-md:text-sm"><span className="md:hidden">{l.convite ? "" : `${l.numero === 1 ? "1 consulta" : `${l.consultas} consultas`} · na loja desde `}</span>{l.desde}</td>
                        <td className="md:w-14 md:pr-3 max-md:col-start-2 max-md:row-start-1">{acoesDe(l).length > 0 && <Acoes nome={l.nome} acoes={acoesDe(l)} ocupado={ocupado || aAbrir} />}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {sozinho && (
                <div className="flex items-center gap-6 border-t bg-secondary/40 p-5 max-sm:flex-col max-sm:text-center md:p-6">
                  <div className="w-32 shrink-0"><Carro /></div>
                  <div><h2 className="text-lg font-semibold tracking-tight">Há lugares livres</h2><p className="text-muted-foreground">Convide os seus vendedores e gerentes. Cada pessoa faz consultas com a própria conta e fala consigo no chat.</p></div>
                </div>
              )}
            </div>
            <Paginacao {...lista.paginacao} nome="equipa" inicio="equipa" />
          </>
        )}

      <Janela aberta={convidar.aberta} fechar={convidar.fechar} titulo={nomeia ? "Convidar pessoa" : "Convidar vendedor"} texto="Enviamos um email com um link válido durante 7 dias.">
        <form noValidate onSubmit={(e) => { e.preventDefault(); convidar.enviar(); }} className="flex flex-col gap-5">
          {convidar.opcoes && (
            <div>
              <Seletor nome="funcao-convite" legenda="Função" legendaVisivel opcoes={convidar.opcoes} valor={convidar.funcao} mudar={convidar.mudarFuncao} />
              <p aria-live="polite" className="mt-2 text-sm text-muted-foreground">{PODE[convidar.funcao]}</p>
            </div>
          )}
          <Campo id="email-convite" rotulo="Email da pessoa" erro={convidar.erro ?? undefined} ajuda="Tem de ser um email ainda sem conta no TabelAuto.">
            <Input id="email-convite" type="email" autoCapitalize="none" spellCheck={false} autoComplete="off" placeholder="nome@exemplo.pt" className="h-11 text-base" value={convidar.email} onChange={(e) => convidar.escrever(e.target.value)} aria-invalid={Boolean(convidar.erro)} aria-describedby="email-convite-nota" />
          </Campo>
          <Button type="submit" className="h-12 text-base" disabled={convidar.aEnviar}>{convidar.aEnviar ? "A enviar…" : "Enviar convite"}</Button>
        </form>
      </Janela>
      <Janela aberta={nomeacao.pessoa !== null} fechar={nomeacao.fechar} titulo={nomeacao.para === "gerente" ? `Nomear ${nomeacao.pessoa?.nome ?? ""} gerente?` : `Passar ${nomeacao.pessoa?.nome ?? ""} a vendedor?`} texto={nomeacao.para === "gerente" ? "Passa a ver as consultas de toda a loja, e pode convidar e suspender vendedores. Pode mudar a função quando quiser." : "Deixa de ver as consultas dos colegas e de gerir a equipa. As consultas que fez continuam na conta."}>
        {nomeacao.erro && <p role="alert" className="mb-4 text-destructive">{nomeacao.erro}</p>}
        <BotoesJanela>
          <Button variant="discreto" className="h-12 px-5 text-base" onClick={nomeacao.fechar}>Cancelar</Button>
          <Button className="h-12 px-5 text-base" onClick={() => nomeacao.confirmar(nomeacao.para)} disabled={nomeacao.aGuardar}>{nomeacao.aGuardar ? "A guardar…" : nomeacao.para === "gerente" ? "Nomear gerente" : "Passar a vendedor"}</Button>
        </BotoesJanela>
      </Janela>
      <Janela aberta={limite.pessoa !== null} fechar={limite.fechar} titulo="Limite de compra" texto={`Acima deste valor, o site avisa ${limite.pessoa?.nome ?? ""} e sugere pedir a avaliação do gerente. Não impede a compra.`}>
        <form noValidate className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); limite.guardar(); }}>
          <Campo id="limite-compra" rotulo="Até quanto pode comprar" erro={limite.erro ?? undefined} ajuda="Em euros. Se ficar vazio, não há limite.">
            <Input id="limite-compra" inputMode="decimal" autoComplete="off" className="h-11 text-base tabular-nums" value={limite.valor} onChange={(e) => limite.escrever(e.target.value)} aria-invalid={Boolean(limite.erro)} aria-describedby="limite-compra-nota" />
          </Campo>
          <Button type="submit" className="h-12 text-base" disabled={limite.aGuardar}>{limite.aGuardar ? "A guardar…" : "Guardar"}</Button>
        </form>
      </Janela>
      <Janela aberta={suspensao.pessoa !== null} fechar={suspensao.fechar} titulo={`Suspender ${suspensao.pessoa?.nome ?? ""}?`} texto="A sessão desta pessoa termina de imediato e não poderá voltar a iniciá-la. Os dados ficam guardados e pode restabelecer o acesso quando quiser.">
        {suspensao.erro && <p role="alert" className="mb-4 text-destructive">{suspensao.erro}</p>}
        <BotoesJanela>
          <Button variant="discreto" className="h-12 px-5 text-base" onClick={suspensao.fechar}>Cancelar</Button>
          <Button variant="perigo" className="h-12 px-5 text-base" onClick={suspensao.confirmar} disabled={suspensao.aSuspender}>{suspensao.aSuspender ? "A suspender…" : "Suspender acesso"}</Button>
        </BotoesJanela>
      </Janela>
    </section>
  );
}
