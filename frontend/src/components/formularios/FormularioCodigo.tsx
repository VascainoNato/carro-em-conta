import { useEffect, useId, useRef } from "react";
import { CampoCodigo } from "@/components/campos/CampoCodigo";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { formatarEspera } from "@/lib/formatar";
import type { VistaCodigo } from "@/types/conta.types";

interface Props extends VistaCodigo { botao: string }

export function FormularioCodigo({ codigo, erro, aviso, falhas, faltam, pausa, aConfirmar, aReenviar, botao, escrever, confirmar, reenviar }: Props) {
  const id = useId();
  const campo = useRef<HTMLInputElement>(null);
  // Ao chegar e depois de cada falha, pode-se escrever logo.
  useEffect(() => { campo.current?.focus({ preventScroll: true }); }, [falhas]);
  return (
    <form noValidate className="mt-8 flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); confirmar(); }}>
      <div className="flex flex-col gap-2">
        <Label htmlFor={id} className="text-base">Código de confirmação de 6 dígitos</Label>
        <CampoCodigo id={id} ref={campo} valor={codigo} erro={Boolean(erro)} descricao={`${id}-nota`} escrever={escrever} />
        <p id={`${id}-nota`} role="alert" className="text-sm font-medium text-destructive empty:hidden">{erro}</p>
      </div>
      <Button type="submit" className="h-13 text-lg" disabled={aConfirmar || pausa > 0}>{aConfirmar ? "A confirmar…" : pausa > 0 ? `Tente daqui a ${formatarEspera(pausa)}` : botao}</Button>
      <div className="border-t pt-5">
        <p role="status" className="mb-1 text-bom empty:hidden">{!pausa && aviso}</p>
        <p className="text-muted-foreground">Não recebeu o código? Verifique também a pasta de spam.</p>
        <Button type="button" variant="ghost" className="-ml-3 h-12 px-3 text-base text-primary tabular-nums" disabled={faltam > 0 || aReenviar || aConfirmar} onClick={reenviar}>
          {aReenviar ? "A enviar…" : faltam > 0 ? `Pedir novo código daqui a ${formatarEspera(faltam)}` : "Pedir novo código"}
        </Button>
      </div>
    </form>
  );
}
