import { Paginacao } from "@/components/base/Paginacao";
import { LinhasConsulta } from "@/components/consultas/LinhaConsulta";
import { Button } from "@/components/ui/button";
import { useConsultasLoja } from "@/hooks/useEquipa";

/** O que a equipa consultou, com o nome de quem o fez. O responsável e os gerentes abrem, mas não apagam. */
export function ConsultasLoja() {
  const { linhas, paginacao, aMudar, aCarregar, erro, repetir, de, pessoas, filtrar } = useConsultasLoja();
  return (
    <section aria-labelledby="consultas-loja" className="mt-10 scroll-mt-20">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="sobre-estrada">
          <h2 id="consultas-loja" className="scroll-mt-20 text-xl font-bold tracking-tight">Consultas da loja</h2>
          <p className="mt-1 text-muted-foreground">O que cada pessoa consultou desde que entrou na loja.</p>
        </div>
        {pessoas.length > 1 && (
          <label className="flex items-center gap-3 font-medium max-sm:w-full">De
            <select value={de} onChange={(e) => filtrar(e.target.value)} className="lista h-11 w-64 rounded-lg border border-input bg-card pl-3 text-base font-normal outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:flex-1">
              <option value="">Toda a equipa</option>
              {pessoas.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
            </select>
          </label>
        )}
      </div>
      {aCarregar ? <p role="status" className="cartao text-muted-foreground">A carregar as consultas…</p>
        : erro ? <div role="alert" className="cartao flex flex-col items-start gap-4"><p>{erro}</p><Button variant="outline" className="h-11 px-4 text-base" onClick={repetir}>Tentar novamente</Button></div>
        : !linhas.length ? <p className="cartao text-muted-foreground">Ainda não há consultas.</p>
        : <LinhasConsulta linhas={linhas} qual={`${de}-${paginacao.pagina}`} aMudar={aMudar} />}
      {linhas.length > 0 && <Paginacao {...paginacao} nome="consultas da loja" inicio="consultas-loja" />}
    </section>
  );
}
