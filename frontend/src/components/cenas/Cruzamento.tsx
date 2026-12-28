import { House, Store } from "lucide-react";

/** Antes de escolher o perfil, a estrada ainda se divide: para casa ou para o stand. */
export function Cruzamento() {
  return (
    <div className="edificio">
      <svg viewBox="0 0 640 330">
        <path d="M200 330V60M440 330V60" stroke="#8d9db5" strokeWidth="13" />
        <rect x="110" y="10" width="420" height="150" rx="16" fill="#1f56c4" /><rect x="118" y="18" width="404" height="134" rx="11" fill="none" stroke="#fff" strokeWidth="5" />
        <path d="M320 24v122" stroke="#fff" strokeWidth="4" />
        <g fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round"><path d="M190 52h58M206 36l-16 16 16 16" /><path d="M392 52h58M434 36l16 16-16 16" /></g>
        <g className="fill-white font-heading text-[30px] font-bold"><text x="219" y="126" textAnchor="middle">Casa</text><text x="421" y="126" textAnchor="middle">Stand</text></g>
        <House x="136" y="100" width="34" height="34" color="#ffc933" strokeWidth={2.4} /><Store x="470" y="100" width="34" height="34" color="#ffc933" strokeWidth={2.4} />
      </svg>
    </div>
  );
}
