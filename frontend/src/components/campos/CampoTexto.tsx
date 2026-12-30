import { Autocomplete } from "@base-ui/react/autocomplete";
import { useId } from "react";
import { Campo } from "@/components/campos/Campo";
import { Input } from "@/components/ui/input";
import { useFormularioAtual } from "@/stores/formulario.store";
import type { CampoTexto as Texto } from "@/types/ecra.types";

const LIMITE = 40;

export function CampoTexto({ campo }: { campo: Texto }) {
  const alterar = useFormularioAtual((s) => s.alterar), conferir = useFormularioAtual((s) => s.conferir);
  // O Next mantém escondidas as páginas anteriores: um id fixo ficaria repetido.
  const id = useId();
  const comum = { id, onBlur: () => conferir(campo.id), className: "h-11 text-base", "aria-invalid": Boolean(campo.erro), "aria-describedby": campo.erro || campo.ajuda ? `${id}-nota` : undefined };
  return (
    <Campo id={id} rotulo={campo.rotulo} erro={campo.erro} ajuda={campo.ajuda}>
      {campo.sugestoes ? (
        <Autocomplete.Root mode="none" items={campo.sugestoes} value={campo.valor} onValueChange={(t) => alterar(campo.id, t)} limit={LIMITE} autoHighlight openOnInputClick={false}>
          <Autocomplete.Input render={<Input {...comum} autoComplete="off" />} />
          <Autocomplete.Portal>
            <Autocomplete.Positioner sideOffset={4} className="z-30 outline-none">
              <Autocomplete.Popup className="max-h-[min(16rem,var(--available-height))] w-(--anchor-width) overflow-y-auto overscroll-contain rounded-lg border bg-popover py-1 shadow-md">
                <Autocomplete.Empty className="px-3 py-3 text-muted-foreground empty:hidden">Não encontrámos esse concelho.</Autocomplete.Empty>
                <Autocomplete.List>
                  {(s: string) => <Autocomplete.Item key={s} value={s} className="flex min-h-11 cursor-pointer items-center px-3 outline-none data-highlighted:bg-secondary data-highlighted:text-primary">{s}</Autocomplete.Item>}
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ) : campo.area ? (
        <textarea {...comum} rows={campo.linhas ?? 4} maxLength={campo.maximo ?? 1000} value={campo.valor} onChange={(e) => alterar(campo.id, e.target.value)}
          className="w-full rounded-lg border border-input bg-card px-2.5 py-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:bg-destructive/5 aria-invalid:ring-3 aria-invalid:ring-destructive/20" />
      ) : (
        <Input {...comum} type={campo.tipo ?? "text"} autoComplete={campo.autoComplete} value={campo.valor} onChange={(e) => alterar(campo.id, e.target.value)}
          {...(campo.tipo === "email" && { autoCapitalize: "none", spellCheck: false, placeholder: "nome@exemplo.pt" })} />
      )}
    </Campo>
  );
}
