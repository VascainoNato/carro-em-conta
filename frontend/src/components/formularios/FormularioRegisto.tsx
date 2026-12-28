import Link from "next/link";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { useStore } from "zustand";
import { ListaCampos } from "@/components/campos/ListaCampos";
import { Button } from "@/components/ui/button";
import { FormularioAtual, type LojaFormulario } from "@/stores/formulario.store";
import type { CampoEscolha, CampoFormulario, CampoTexto } from "@/types/ecra.types";

interface Props {
  /** O que se escreve, os erros e o que cada campo faz. */
  loja: LojaFormulario;
  /** Cada linha tem um campo, ou dois lado a lado. */
  linhas: (CampoTexto | CampoFormulario | CampoEscolha)[][];
  /** Só no último passo antes do código. */
  termos: { aceites: boolean; erro?: string } | null;
  /** O que se aceita na caixa. Sem isto, os termos do site. */
  textoTermos?: ReactNode;
  /** Por cima do botão, como o aviso de que ficou guardado. */
  nota?: ReactNode;
  /** O que o botão diz enquanto espera. */
  aEspera?: string;
  botao: string; aEnviar: boolean; erro: string | null;
}
const LIGACAO = "foco rounded-sm text-primary underline underline-offset-4";

export function FormularioRegisto({ loja, linhas, termos, textoTermos, nota, aEspera, botao, aEnviar, erro }: Props) {
  const falhas = useStore(loja, (s) => s.falhas), avancar = useStore(loja, (s) => s.avancar), alterar = useStore(loja, (s) => s.alterar);
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (falhas) form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(); }, [falhas]);
  return (
    <FormularioAtual value={loja}>
      <form ref={form} noValidate className="mt-7 flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); avancar(); }}>
        {linhas.map((l) => <div key={l[0].id} className={`grid items-start gap-x-4 gap-y-5 ${l.length > 1 ? "min-[24rem]:grid-cols-[2fr_3fr]" : ""}`}><ListaCampos campos={l} /></div>)}
        {termos && (
          <div>
            {/* Abrem à parte, para não se perder o que já está escrito. */}
            <label className="flex min-h-11 items-start gap-3 py-1.5">
              <input type="checkbox" className="mt-0.5 size-5 shrink-0 cursor-pointer rounded-sm accent-primary aria-invalid:outline-2 aria-invalid:outline-offset-1 aria-invalid:outline-destructive" checked={termos.aceites} onChange={(e) => alterar("termos", e.target.checked ? "sim" : "")}
                aria-invalid={Boolean(termos.erro)} aria-describedby={termos.erro ? `${id}-termos` : undefined} />
              <span>{textoTermos ?? <>Li e aceito os <Link href="/termos" target="_blank" className={LIGACAO}>termos</Link> e a <Link href="/privacidade" target="_blank" className={LIGACAO}>política de privacidade</Link>.</>}</span>
            </label>
            {termos.erro && <p id={`${id}-termos`} className="campo-erro text-sm font-medium text-destructive">{termos.erro}</p>}
          </div>
        )}
        {nota}
        {erro && <p role="alert" className="text-destructive">{erro}</p>}
        <Button type="submit" className="h-13 text-lg" disabled={aEnviar}>{aEnviar ? aEspera ?? (termos ? "A enviar…" : "A verificar…") : botao}</Button>
      </form>
    </FormularioAtual>
  );
}
