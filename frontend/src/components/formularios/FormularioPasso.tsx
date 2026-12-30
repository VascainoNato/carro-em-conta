import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { useStore } from "zustand";
import { ListaCampos } from "@/components/campos/ListaCampos";
import { Button } from "@/components/ui/button";
import { FormularioAtual, type LojaFormulario } from "@/stores/formulario.store";
import type { GrupoCampos } from "@/types/avaliacao.types";

interface Props {
  /** O que se escreve, os erros e o que cada campo faz. */ loja: LojaFormulario;
  grupos: GrupoCampos[]; botao: string; /** O que o botão diz enquanto se espera. */ espera?: string; voltar: ReactNode; aEnviar: boolean; erro: string | null;
  /** O que vem antes e depois dos campos. */
  antes?: ReactNode; depois?: ReactNode;
}

export function FormularioPasso({ loja, grupos, botao, espera = "A comparar…", voltar, aEnviar, erro, antes, depois }: Props) {
  const falhas = useStore(loja, (s) => s.falhas), avancar = useStore(loja, (s) => s.avancar);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (falhas) form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [falhas]);

  return (
    <FormularioAtual value={loja}>
      <form ref={form} noValidate className="cartao flex flex-col gap-7" onSubmit={(e) => { e.preventDefault(); avancar(); }}>
        {antes}
        {grupos.map((g) => (
          <fieldset key={g.titulo} className="relative min-w-0">
            {g.titulo && <legend className="mb-3 font-heading text-lg font-semibold">{g.titulo}</legend>}
            {g.retirar && <Button type="button" variant="ghost" aria-label={`Remover o ${g.titulo}`} className="absolute -top-12 right-0 h-11 px-3 text-base" onClick={g.retirar}><X aria-hidden />Remover</Button>}
            <div className="grid items-start gap-x-5 gap-y-4 sm:grid-cols-2">
              <ListaCampos campos={g.campos} />
            </div>
          </fieldset>
        ))}
        {depois}
        {erro && <p role="alert" className="text-destructive">{erro}</p>}
        <div className="flex flex-col-reverse gap-3 border-t pt-5 sm:flex-row sm:items-center sm:justify-between">
          {voltar}
          <Button type="submit" className="h-12 px-8 text-base" disabled={aEnviar}>{aEnviar ? espera : botao}</Button>
        </div>
      </form>
    </FormularioAtual>
  );
}
