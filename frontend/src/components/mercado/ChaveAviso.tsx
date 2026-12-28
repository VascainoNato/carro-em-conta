/** Uma chave de carro metida na ignição. Desligada, está direita e apagada; ligada, roda e a ignição acende. */
function Chave({ ligada }: { ligada: boolean }) {
  const roda = "transition-transform duration-500 ease-out motion-reduce:transition-none";
  return (
    <svg viewBox="0 0 68 48" aria-hidden className="h-9 w-[3.1875rem]">
      <circle cx="17" cy="24" r="15.5" fill="#26344d" />
      <circle cx="17" cy="24" r="12.5" fill="#0f1a2e" strokeWidth="2.5" className={`transition-colors duration-500 motion-reduce:transition-none ${ligada ? "stroke-sol" : "stroke-[#76859d]"}`} />
      <g className={roda} style={{ transformOrigin: "17px 24px", transform: ligada ? "rotate(-24deg)" : undefined }}>
        {/* A argola e a etiqueta ficam sempre penduradas para baixo. */}
        <g className={roda} style={{ transformOrigin: "57px 25px", transform: ligada ? "rotate(24deg)" : undefined }}>
          <rect x="53" y="31" width="8.500" height="14" rx="2.500" className="fill-sol" stroke="#0f2747" strokeWidth="1" />
          <circle cx="57" cy="28.500" r="4.500" fill="none" stroke="#8b99ae" strokeWidth="1.500" />
        </g>
        <path d="M13 19.500h5v9h-5z" fill="#c3cddb" />
        <rect x="17" y="15.500" width="43" height="17" rx="5" fill="#33425c" stroke="#0f1a2e" strokeWidth="1" />
        <path d="M52 16h3a4.500 4.500 0 0 1 4.500 4.500v7A4.500 4.500 0 0 1 55 32h-3z" fill="#c3cddb" />
        <circle cx="56" cy="27.500" r="1.500" fill="#26344d" />
        <g fill="#0f1a2e"><rect x="21" y="18.500" width="8.500" height="11" rx="2" /><rect x="31" y="18.500" width="8.500" height="11" rx="2" /><rect x="41" y="18.500" width="8.500" height="11" rx="2" /></g>
        <g fill="none" stroke="#fff" strokeWidth="1.200" strokeLinecap="round" strokeLinejoin="round">
          <path d="M23.500 24h3.500v2.500h-3.500zM24.200 24v-1a1 1 0 0 1 2 0v1" /><path d="M33 25.500v-1.500l1-1.800h2.500l1 1.800v1.500zM33 24h4.500" /><path d="M43.500 24h3.500v2.500h-3.500zM44.200 24v-1a1 1 0 0 1 2-.3" />
        </g>
      </g>
    </svg>
  );
}

/** Liga e desliga o aviso de um carro. "ligado" a null: ainda não se sabe. */
export function ChaveAviso({ carro, ligado, mudar, className = "" }: { carro: string; ligado: boolean | null; mudar: () => void; className?: string }) {
  const estado = ligado === null ? "" : ligado ? "Ligado" : "Desligado", titulo = ligado ? "Aviso criado" : "Criar aviso";
  return (
    <button type="button" disabled={ligado === null} aria-label={`${titulo} para ${carro}${estado && `. ${estado}`}${ligado ? ". Desligar" : ""}`} title={ligado ? "Desligar o aviso" : "Criar aviso"} onClick={mudar}
      className={`foco flex w-22 cursor-pointer flex-col items-center gap-0.5 rounded-lg py-1 transition-colors hover:bg-muted disabled:cursor-default ${className}`}>
      <span className={`text-sm font-semibold whitespace-nowrap ${ligado ? "" : "text-primary"}`}>{titulo}</span>
      <Chave ligada={!!ligado} />
      <span className={`flex h-4 items-center gap-1.5 text-xs ${ligado ? "font-semibold text-bom-forte" : "text-muted-foreground"}`}>{estado && <span aria-hidden className={`size-2 rounded-full ${ligado ? "bg-bom" : "border border-current"}`} />}{estado}</span>
    </button>
  );
}
