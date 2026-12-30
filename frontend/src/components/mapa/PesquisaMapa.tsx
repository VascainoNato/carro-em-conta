import { Autocomplete } from "@base-ui/react/autocomplete";
import { useId, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { lugarDe, procurarLugar } from "@/lib/mapa";
import type { LugarMapa } from "@/types/pedido.types";

/** Ir direto a um concelho ou distrito, sem procurar no mapa. */
export function PesquisaMapa({ irPara }: { irPara: (l: LugarMapa) => void }) {
  const id = useId(), [texto, escrever] = useState("");
  const mudar = (t: string) => { const lugar = lugarDe(t); if (lugar) irPara(lugar); escrever(lugar ? "" : t); };
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>Ir para um concelho ou distrito</Label>
      <Autocomplete.Root mode="none" items={procurarLugar(texto)} value={texto} onValueChange={mudar} autoHighlight openOnInputClick={false}>
        <Autocomplete.Input render={<Input id={id} autoComplete="off" placeholder="Coimbra" className="h-11 bg-card text-base" />} />
        <Autocomplete.Portal>
          <Autocomplete.Positioner sideOffset={4} className="z-30 outline-none">
            <Autocomplete.Popup className="max-h-[min(16rem,var(--available-height))] w-(--anchor-width) overflow-y-auto overscroll-contain rounded-lg border bg-popover py-1 shadow-md">
              <Autocomplete.Empty className="px-3 py-3 text-muted-foreground empty:hidden">Não encontrámos esse lugar.</Autocomplete.Empty>
              <Autocomplete.List>{(s: string) => <Autocomplete.Item key={s} value={s} className="flex min-h-11 cursor-pointer items-center px-3 outline-none data-highlighted:bg-secondary data-highlighted:text-primary">{s}</Autocomplete.Item>}</Autocomplete.List>
            </Autocomplete.Popup>
          </Autocomplete.Positioner>
        </Autocomplete.Portal>
      </Autocomplete.Root>
    </div>
  );
}
