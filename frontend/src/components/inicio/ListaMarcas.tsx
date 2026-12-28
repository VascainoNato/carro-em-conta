import { CarFront, ChevronDown, Search } from "lucide-react";
import { IconeComprar, IconeVender } from "@/components/base/IconesFerramenta";
import Link from "next/link";
import { useId, useRef, useState } from "react";
import { Garagem } from "@/components/cenas/Garagem";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { procurarCarro, type VistaMarca } from "@/hooks/useCatalogo";
import { comCarro } from "@/lib/percurso";

/** No telemóvel, só estas aparecem antes de se pedir a lista toda. */
const PRIMEIRAS = 8;
const ACAO = "foco flex min-h-12 items-center justify-center gap-2 rounded-lg border px-3 text-lg font-semibold transition-colors [&_svg]:size-5";

/** Todas as marcas numa grelha curta e uma só garagem, que abre com a marca escolhida. */
export function ListaMarcas({ marcas }: { marcas: VistaMarca[] }) {
  const id = useId();
  const garagem = useRef<HTMLDivElement>(null);
  const [nome, setNome] = useState(marcas[0].nome);
  const [modelo, setModelo] = useState("");
  const [texto, setTexto] = useState("");
  const [todas, setTodas] = useState(false);
  const [mudou, setMudou] = useState(false);
  const marca = marcas.find((m) => m.nome === nome) ?? marcas[0];
  const procura = procurarCarro(marcas, texto);

  function escolher(novaMarca: string, novoModelo = "") {
    setNome(novaMarca); setModelo(novoModelo); setMudou(true);
    // Num ecrã pequeno, a garagem está mais abaixo.
    garagem.current?.scrollIntoView({ block: "nearest", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr] lg:gap-8">
      <div className="min-w-0">
        <div className="relative">
          <Search aria-hidden className="pointer-events-none absolute inset-y-0 left-3.5 my-auto size-5 text-muted-foreground" />
          <Input type="search" aria-label="Procurar marca ou modelo" placeholder="Marca ou modelo, por exemplo Clio" autoComplete="off" maxLength={60} className="h-13 bg-card pl-11 text-lg md:text-lg" value={texto} onChange={(e) => setTexto(e.target.value)} />
        </div>
        <p role="status" className="sr-only">{texto.trim() ? `${procura.marcas.length} marcas e ${procura.modelos.length} modelos encontrados` : ""}</p>
        {procura.modelos.length > 0 && (
          <ul aria-label="Modelos encontrados" className="mt-4 divide-y overflow-hidden rounded-xl border bg-card">
            {procura.modelos.map((m) => (
              <li key={`${m.marca} ${m.valor}`}>
                <button type="button" aria-pressed={m.marca === nome && m.valor === modelo} onClick={() => escolher(m.marca, m.valor)} className="flex min-h-12 w-full items-center gap-3 px-4 text-left outline-none hover:bg-secondary focus-visible:bg-secondary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset aria-pressed:bg-secondary aria-pressed:text-primary">
                  <CarFront aria-hidden className="size-5 shrink-0 text-primary" /><span><span className="text-muted-foreground">{m.marca}</span> <span className="font-semibold">{m.rotulo}</span></span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {procura.marcas.length > 0 && (
          <ul aria-label="Marcas" className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
            {procura.marcas.map((m, i) => (
              <li key={m.nome} className={!texto.trim() && !todas && i >= PRIMEIRAS ? "max-sm:hidden" : ""}>
                <button type="button" aria-pressed={m.nome === nome} onClick={() => escolher(m.nome)}
                  className="foco flex min-h-14 w-full flex-col justify-center rounded-lg border bg-card px-3 py-1.5 text-left transition-colors hover:border-primary aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground">
                  <span className="font-heading leading-tight font-semibold">{m.nome}</span>
                  <span className="text-sm tabular-nums opacity-80">{m.anuncios}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {!texto.trim() && !todas && marcas.length > PRIMEIRAS && <Button variant="outline" className="mt-3 h-12 w-full gap-2 bg-card text-base sm:hidden" onClick={() => setTodas(true)}>Ver as {marcas.length} marcas<ChevronDown aria-hidden className="size-5" /></Button>}
        {!procura.marcas.length && !procura.modelos.length && (
          <div className="mt-4 flex flex-col items-start gap-4 rounded-xl border bg-card p-5">
            <p>Ainda não temos anúncios de «{texto.trim()}». Confirme como se escreve ou veja as marcas todas.</p>
            <Button variant="outline" className="h-11 px-4 text-base" onClick={() => setTexto("")}>Ver todas as marcas</Button>
          </div>
        )}
      </div>

      <div ref={garagem} data-mudou={mudou || undefined} className="entra garagem scroll-my-4 overflow-hidden rounded-xl border bg-card">
        {/* A chave muda com a marca, para o portão voltar a abrir. */}
        <Garagem key={marca.nome} nome={marca.nome} />
        <div className="flex flex-col gap-5 p-5 md:p-6">
          <div aria-live="polite">
            <h3 className="text-2xl font-bold tracking-tight">{marca.nome}</h3>
            <p className="text-muted-foreground tabular-nums">{marca.anuncios} · {marca.quantos}</p>
          </div>
          {marca.escolhas.length > 0 && (
            <div>
              <label htmlFor={`${id}-modelo`} className="mb-2 block font-heading font-semibold">Que modelo?</label>
              <select id={`${id}-modelo`} value={modelo} onChange={(e) => setModelo(e.target.value)} className="foco lista h-12 w-full cursor-pointer rounded-lg border border-input bg-card px-3 text-lg">
                {marca.escolhas.map((e) => <option key={e.valor} value={e.valor}>{e.rotulo}</option>)}
              </select>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Link href={comCarro("/comprar", { marca: marca.nome, modelo })} className={`${ACAO} border-primary bg-primary text-primary-foreground [--detalhe-icone:currentColor] hover:bg-primary/85`}><IconeComprar />Comprar</Link>
            <Link href={comCarro("/vender", { marca: marca.nome, modelo })} className={`${ACAO} border-primary/50 text-primary hover:border-primary hover:bg-secondary`}><IconeVender />Vender</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
