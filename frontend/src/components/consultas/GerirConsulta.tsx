import { Link2, Link2Off, UserPlus, Users, UserX } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Campo } from "@/components/campos/Campo";
import { EnviarParaChat } from "@/components/partilha/EnviarParaChat";
import { BotoesJanela } from "@/components/base/BotoesJanela";
import { Janela } from "@/components/base/Janela";
import { Paginacao } from "@/components/base/Paginacao";
import { Seletor } from "@/components/campos/Seletor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NOME_MAXIMO, useAcessosConsulta, useCancelarConsulta, useRenomearConsulta, type useGerirConsulta } from "@/hooks/useGerirConsulta";
import { MODOS } from "@/hooks/usePartilha";
import type { Consulta } from "@/types/consulta.types";
import type { ModoPartilha } from "@/types/partilha.types";

const BOTAO = "h-12 px-5 text-base";
interface Props { consulta: Consulta; fechar: () => void }

function Renomear({ consulta, fechar }: Props) {
  const { nome, erro, aGravar, carro, escrever, gravar } = useRenomearConsulta(consulta, fechar);
  return (
    <form noValidate className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); gravar(); }}>
      <Campo id="nome-consulta" rotulo="Nome" erro={erro} ajuda={`Até ${NOME_MAXIMO} caracteres. Se ficar vazio, volta a ser “${carro}”.`}>
        <Input id="nome-consulta" autoComplete="off" className="h-12 text-base" value={nome} placeholder={carro} aria-invalid={!!erro} aria-describedby="nome-consulta-nota" onChange={(e) => escrever(e.target.value)} disabled={aGravar} />
      </Campo>
      <BotoesJanela>
        <Button variant="discreto" className={BOTAO} onClick={fechar}>Voltar</Button>
        <Button type="submit" className={BOTAO} disabled={aGravar}>{aGravar ? "A guardar…" : "Guardar"}</Button>
      </BotoesJanela>
    </form>
  );
}

/** Uma pessoa, um grupo ou um link que abre a consulta. */
function Acesso({ icone, nome, detalhe, selo, aConfirmar, aTirar, ocupado, acao, aviso, perguntar, desistir, tirar }: {
  icone: ReactNode; nome: string; detalhe: string; selo?: string; aConfirmar: boolean; aTirar: boolean; ocupado: boolean; acao: ReactNode; aviso: string; perguntar: () => void; desistir: () => void; tirar: () => void;
}) {
  return (
    <li className="p-3">
      <div className="flex items-center gap-3">
        <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary max-sm:hidden [&_svg]:size-5">{icone}</span>
        <div className="min-w-0 flex-1"><p className="font-semibold wrap-anywhere">{nome}</p><p className="text-sm text-muted-foreground wrap-anywhere">{selo && <strong className="font-medium text-foreground">{selo} · </strong>}{detalhe}</p></div>
        {!aConfirmar && <Button variant="outline" className="h-11 shrink-0 gap-2 px-3 text-base" onClick={perguntar} disabled={ocupado} aria-label={`Remover o acesso: ${nome}`}>{acao}</Button>}
      </div>
      {aConfirmar && (
        <div className="mt-3 flex flex-col gap-3 rounded-lg bg-muted p-3">
          <p>{aviso}</p>
          <BotoesJanela>
            <Button variant="discreto" className="h-11 px-4 text-base" onClick={desistir} disabled={ocupado}>Manter</Button>
            <Button autoFocus variant="perigo" className="h-11 px-4 text-base" onClick={tirar} disabled={ocupado}>{aTirar ? "A remover…" : "Remover acesso"}</Button>
          </BotoesJanela>
        </div>
      )}
    </li>
  );
}

function Acessos({ consulta }: Pick<Props, "consulta">) {
  const a = useAcessosConsulta(consulta.id);
  const [aJuntar, setAJuntar] = useState(false), [modo, setModo] = useState<ModoPartilha>("tudo");
  const temContas = consulta.tipo !== "comparacao" && consulta.contas !== null;
  if (a.aCarregar) return <p role="status" className="text-muted-foreground">A ver quem a pode abrir…</p>;
  if (a.erro) return <div role="alert" className="flex flex-col items-start gap-4"><p>{a.erro}</p><Button variant="outline" className="h-11 px-4 text-base" onClick={a.repetir}>Tentar novamente</Button></div>;
  const comum = (id: string) => ({ aConfirmar: a.aConfirmar === id, aTirar: a.aTirar === id, ocupado: a.aTirar !== null, perguntar: () => a.perguntar(id), desistir: () => a.perguntar(null) });
  const ninguem = !a.conversas.length && !a.links.length;
  return (
    <div className="flex flex-col gap-6">
      {ninguem && <p>{a.responsavel ? "Ainda não a partilhou. O responsável e os gerentes da loja veem sempre todas as consultas." : "Ainda não a partilhou com ninguém."}</p>}
      {!ninguem && a.responsavel && <p className="text-muted-foreground">O responsável e os gerentes da loja veem sempre todas as consultas.</p>}
      {a.erroTirar && <p role="alert" className="text-destructive">{a.erroTirar}</p>}
      {a.conversas.length > 0 && (
        <section aria-labelledby="acessos-pessoas">
          <h3 id="acessos-pessoas" className="mb-2 text-lg font-semibold">Pessoas com acesso</h3>
          <ul className="divide-y rounded-xl border">
            {a.conversas.map((v) => <Acesso key={v.id} {...comum(v.id)} icone={<Users />} nome={v.nome} selo={v.ve} detalhe={v.detalhe} acao={<><UserX aria-hidden className="size-5" /><span className="max-sm:sr-only">Remover</span></>} aviso={`${v.grupo ? "Este grupo" : "Esta pessoa"} deixa de ver a consulta. A mensagem e o PDF são eliminados da conversa.`} tirar={() => a.retirar(v.id)} />)}
          </ul>
          <Paginacao {...a.paginasConversas} nome="pessoas com acesso" inicio="acessos-pessoas" />
        </section>
      )}
      {a.links.length > 0 && (
        <section aria-labelledby="acessos-links">
          <h3 id="acessos-links" className="text-lg font-semibold">Links públicos</h3>
          <p className="mb-2 text-sm text-muted-foreground">Abrem a quem os tiver, mesmo sem conta.</p>
          <ul className="divide-y rounded-xl border">
            {a.links.map((l) => <Acesso key={l.id} {...comum(l.id)} icone={<Link2 />} nome={l.titulo} detalhe={l.detalhe} acao={<><Link2Off aria-hidden className="size-5" /><span className="max-sm:sr-only">Desativar</span></>} aviso="O link deixa de funcionar. Para partilhar novamente, tem de criar outro." tirar={() => a.desativar(l.id)} />)}
          </ul>
          <Paginacao {...a.paginasLinks} nome="links públicos" inicio="acessos-links" />
        </section>
      )}
      {a.comEquipa && (aJuntar ? (
        <div className="flex flex-col gap-5 border-t pt-5">
          {temContas && <Seletor nome="modo-acesso" legenda="O que quer mostrar?" legendaVisivel opcoes={MODOS} valor={modo} mudar={setModo} />}
          <EnviarParaChat legenda="Enviar a" consulta={consulta.id} comContas={!temContas || modo === "tudo"} />
        </div>
      ) : <Button variant="outline" className="h-12 gap-2 text-base" onClick={() => setAJuntar(true)}><UserPlus aria-hidden className="size-5" />Adicionar pessoas da loja</Button>)}
    </div>
  );
}

function Cancelar({ consulta, fechar }: Props) {
  const { perdem, erro, aCancelar, confirmar } = useCancelarConsulta(consulta, fechar);
  return (
    <div className="flex flex-col gap-5">
      {perdem && <p className="wrap-anywhere">{perdem}</p>}
      {erro && <p role="alert" className="text-destructive">{erro}</p>}
      <BotoesJanela>
        <Button variant="discreto" className={BOTAO} onClick={fechar} disabled={aCancelar}>Voltar</Button>
        <Button variant="perigo" className={BOTAO} onClick={confirmar} disabled={aCancelar}>{aCancelar ? "A cancelar…" : "Cancelar consulta"}</Button>
      </BotoesJanela>
    </div>
  );
}

/** As janelas de uma consulta da lista. */
export function GerirConsulta({ janela, consulta: c, titulo, fechar }: Pick<ReturnType<typeof useGerirConsulta>, "janela" | "consulta" | "fechar"> & { titulo: string }) {
  if (!janela || !c) return null;
  const numero = <span className="whitespace-nowrap">{c.numero}</span>, texto = <>{titulo} · {numero}</>;
  if (janela === "nome") return <Janela aberta titulo="Renomear a consulta" texto={<>Para a encontrar mais depressa. O nome não aparece no PDF nem nos links. {numero}</>} fechar={fechar}><Renomear key={c.id} consulta={c} fechar={fechar} /></Janela>;
  if (janela === "acessos") return <Janela aberta titulo="Quem pode ver" texto={texto} fechar={fechar}><Acessos key={c.id} consulta={c} /></Janela>;
  return <Janela aberta titulo="Cancelar esta consulta?" texto={<>{texto}. Sai da lista e ninguém a abre enquanto estiver cancelada. Fica em Canceladas e pode reativá-la.</>} fechar={fechar}><Cancelar key={c.id} consulta={c} fechar={fechar} /></Janela>;
}
