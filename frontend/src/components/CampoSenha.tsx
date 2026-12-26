import { Circle, CircleCheck, Eye, EyeOff } from "lucide-react";
import { useId, useState } from "react";
import { Campo } from "@/components/Campo";
import { Input } from "@/components/ui/input";
import { useFormularioAtual } from "@/stores/formulario.store";
import type { CampoTexto } from "@/types/ecra.types";

interface Caixa { id: string; valor: string; erro?: boolean; descricao?: string; autoComplete?: string; className?: string; escrever: (t: string) => void; aoSair?: () => void }

/** Escreve-se escondida e pode ver-se, para confirmar o que lá está. */
export function CaixaSenha({ id, valor, erro, descricao, autoComplete, className = "h-11 text-base", escrever, aoSair }: Caixa) {
  const [visivel, setVisivel] = useState(false);
  return (
    <div className="relative">
      <Input id={id} type={visivel ? "text" : "password"} autoComplete={autoComplete} autoCapitalize="none" spellCheck={false} maxLength={128} className={`${className} pr-12`} value={valor} onChange={(e) => escrever(e.target.value)} onBlur={aoSair} aria-invalid={Boolean(erro)} aria-describedby={descricao} />
      <button type="button" onClick={() => setVisivel((v) => !v)} aria-pressed={visivel} aria-label="Mostrar a palavra-passe" title={visivel ? "Esconder" : "Mostrar"} className="foco absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground">
        {visivel ? <EyeOff aria-hidden className="size-5" /> : <Eye aria-hidden className="size-5" />}
      </button>
    </div>
  );
}

/** A palavra-passe num formulário. Com requisitos, cada um acende-se quando fica cumprido. */
export function CampoSenha({ campo }: { campo: CampoTexto }) {
  const alterar = useFormularioAtual((s) => s.alterar), conferir = useFormularioAtual((s) => s.conferir);
  const id = useId();
  const descricao = [campo.erro || campo.ajuda ? `${id}-nota` : null, campo.requisitos ? `${id}-regras` : null].filter(Boolean).join(" ") || undefined;
  return (
    <div>
      <Campo id={id} rotulo={campo.rotulo} erro={campo.erro} ajuda={campo.ajuda}>
        <CaixaSenha id={id} valor={campo.valor} erro={Boolean(campo.erro)} descricao={descricao} autoComplete={campo.autoComplete} escrever={(t) => alterar(campo.id, t)} aoSair={() => conferir(campo.id)} />
      </Campo>
      {campo.requisitos && (
        <ul id={`${id}-regras`} aria-label="A palavra-passe precisa de" className="mt-2.5 grid gap-x-4 gap-y-1.5 text-sm min-[26rem]:grid-cols-2">
          {campo.requisitos.map((r) => (
            <li key={r.texto} className={`flex items-start gap-1.5 transition-colors ${r.certo ? "font-medium text-bom" : "text-muted-foreground"}`}>
              {r.certo ? <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0" /> : <Circle aria-hidden className="mt-0.5 size-4 shrink-0" />}{r.texto}<span className="sr-only">{r.certo ? " (cumprido)" : " (falta)"}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
