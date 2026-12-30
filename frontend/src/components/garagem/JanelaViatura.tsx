import { Check } from "lucide-react";
import { useEffect, useRef } from "react";
import { useStore } from "zustand";
import { Janela } from "@/components/base/Janela";
import { PlacaAcao } from "@/components/base/PlacaAcao";
import { CampoNaoSei } from "@/components/campos/CampoNaoSei";
import { CampoIva } from "@/components/campos/CampoVisto";
import { ListaCampos } from "@/components/campos/ListaCampos";
import { CenaGaragem } from "@/components/cenas/CenaGaragem";
import { Etapas } from "@/components/formularios/Etapas";
import { Button } from "@/components/ui/button";
import { useJanelaViatura } from "@/hooks/useJanelaViatura";
import { FormularioAtual } from "@/stores/formulario.store";

type Vista = ReturnType<typeof useJanelaViatura>;

/** Só existe com a janela aberta: assim, ao abrir, o cursor não salta para o título do passo. */
function Formulario({ j }: { j: Vista }) {
  const meio = useRef<HTMLDivElement>(null), titulo = useRef<HTMLHeadingElement>(null), visto = useRef(j.passo), falhas = useStore(j.loja, (s) => s.falhas);
  // Ao mudar de passo, volta-se ao topo e o leitor de ecrã lê o título. Se houver um campo por corrigir, o cursor vai para ele.
  useEffect(() => {
    if (visto.current === j.passo) return;
    visto.current = j.passo;
    if (meio.current) meio.current.scrollTop = 0;
    titulo.current?.focus({ preventScroll: true });
  }, [j.passo]);
  useEffect(() => { if (falhas) meio.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(); }, [falhas]);
  const gravar = j.aEnviar ? "A guardar…" : j.novo ? "Adicionar" : "Guardar";
  return (
    <form noValidate className="flex min-h-0 flex-1 flex-col" onSubmit={(e) => { e.preventDefault(); j.submeter(); }}>
      <div ref={meio} className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-y">
        <CenaGaragem placa={j.placa} avanco={j.avanco} />
        <div className="px-4 py-5 md:px-6">
          {!j.pronto ? !j.erro && <p role="status" className="text-muted-foreground">A carregar…</p> : (
            <>
              <Etapas compacta etapas={j.etapas} />
              <h3 ref={titulo} tabIndex={-1} className="mt-5 font-heading text-xl font-semibold outline-none">{j.titulo}</h3>
              <p className="mt-1 mb-5 text-muted-foreground">{j.texto}</p>
              <FormularioAtual value={j.loja}>
                <div key={j.passo} className="grid items-start gap-x-6 gap-y-5 sm:grid-cols-2">
                  {j.campos.map(({ campo, naoSei }) => (naoSei ? <CampoNaoSei key={campo.id} rotulo={campo.rotulo} {...naoSei}><ListaCampos campos={[campo]} /></CampoNaoSei> : <ListaCampos key={campo.id} campos={[campo]} />))}
                  {j.iva && <div className="border-t pt-4 sm:col-span-full"><CampoIva {...j.iva} /></div>}
                </div>
              </FormularioAtual>
            </>
          )}
        </div>
      </div>
      {j.erro && <p role="alert" className="px-4 pt-3 text-destructive md:px-6">{j.erro}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-6">
        <Button variant="outline" className="h-11 px-5 text-base" onClick={j.voltar ?? j.fechar} disabled={j.aEnviar}>{j.voltar ? "Voltar" : "Cancelar"}</Button>
        <div className="flex gap-3">
          {!j.novo && j.continuar && <Button variant="outline" className="h-11 px-5 text-base" onClick={j.continuar} disabled={!j.pronto || j.aEnviar}>Continuar</Button>}
          <PlacaAcao submeter icone={j.novo && j.continuar ? undefined : <Check aria-hidden />} desativado={!j.pronto || j.aEnviar}>{j.novo && j.continuar ? "Continuar" : gravar}</PlacaAcao>
        </div>
      </div>
    </form>
  );
}

/** Juntar um veículo à garagem, ou alterar o que lá está, por passos. */
export function JanelaViatura() {
  const j = useJanelaViatura();
  return (
    <Janela larga="formulario" aberta={j.aberta} fechar={j.fechar} titulo={j.novo ? "Adicionar veículo" : "Alterar veículo"} texto={j.daLoja ? "Toda a equipa vê os veículos da garagem da loja." : "Os veículos da sua garagem só aparecem na sua conta."}>
      <Formulario j={j} />
    </Janela>
  );
}
