import { Autocomplete } from "@base-ui/react/autocomplete";
import { Search, X } from "lucide-react";
import Link from "next/link";
import { IconeConsulta } from "@/components/consultas/IconeConsulta";
import { Input } from "@/components/ui/input";
import { usePesquisaConsultas } from "@/hooks/usePesquisaConsultas";
import type { VistaConsulta } from "@/types/consulta.types";
import type { Tom } from "@/types/ecra.types";

const CORES: Record<Tom, string> = { bom: "text-bom", atencao: "text-atencao", mau: "text-mau" };

/** Procura nas consultas já feitas. Cada uma abre o resultado que teve. */
export function PesquisaConsultas() {
  // Numa ligação, a lista não se fecha sozinha: é "escolher" que a fecha.
  const { texto, escrever, aberta, mudar, escolher, linhas, titulo, vazia } = usePesquisaConsultas();
  return (
    <div role="search" className="relative w-full">
      <Autocomplete.Root mode="none" items={linhas} itemToStringValue={(c: VistaConsulta) => c.titulo} value={texto} open={aberta} onOpenChange={mudar} autoHighlight openOnInputClick onValueChange={escrever}>
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" />
        <Autocomplete.Input aria-label="Procurar nas suas consultas" render={<Input type="text" enterKeyHint="search" autoComplete="off" maxLength={100} placeholder="Veículo, nome ou número" className="h-11 px-10 text-base" />} />
        <Autocomplete.Clear aria-label="Limpar" className="foco absolute top-0 right-0 flex size-11 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:text-foreground"><X aria-hidden className="size-5" /></Autocomplete.Clear>
        <Autocomplete.Portal>
          <Autocomplete.Positioner sideOffset={6} collisionPadding={16} className="z-30 outline-none">
            <Autocomplete.Popup className="max-h-[min(26rem,var(--available-height))] w-(--anchor-width) overflow-y-auto overscroll-contain rounded-xl border bg-popover p-1.5 shadow-lg transition duration-150 ease-out data-ending-style:opacity-0 data-starting-style:-translate-y-1 data-starting-style:opacity-0 motion-reduce:transition-none">
              <Autocomplete.Status className="px-3 pt-1.5 pb-1 text-sm text-muted-foreground empty:hidden">{linhas.length > 0 ? titulo : null}</Autocomplete.Status>
              <Autocomplete.Empty className="px-3 py-3 text-muted-foreground empty:hidden">{vazia}</Autocomplete.Empty>
              <Autocomplete.List>
                {(c: VistaConsulta) => (
                    <Autocomplete.Item key={c.id} value={c} onClick={escolher} render={<Link href={c.href} />} className="flex min-h-14 cursor-pointer items-center gap-3 rounded-lg px-3 py-2 outline-none data-highlighted:bg-secondary">
                      <IconeConsulta tipo={c.tipo} cor className="size-5 shrink-0" />
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold wrap-anywhere">{c.titulo}</span>
                        <span className="block text-sm text-muted-foreground">{c.nome} · {c.quando}{c.veredicto && <> · <span className={`font-medium ${CORES[c.veredicto.tom]}`}>{c.veredicto.mensagem}</span></>} · <span className="whitespace-nowrap">{c.numero}</span></span>
                      </span>
                      <span className="max-w-[45%] shrink-0 text-right">
                        <span className="block text-sm text-muted-foreground">{c.rotulo}</span>
                        <span className="block font-semibold tabular-nums">{c.valor}</span>
                      </span>
                    </Autocomplete.Item>
                )}
              </Autocomplete.List>
            </Autocomplete.Popup>
          </Autocomplete.Positioner>
        </Autocomplete.Portal>
      </Autocomplete.Root>
    </div>
  );
}
