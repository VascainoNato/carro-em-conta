/** Nuvens que crescem e desaparecem. Cada uma sai um pouco depois da anterior. */
const NUVENS = [
  { left: "0%", bottom: "0%", width: "55%" }, { left: "-35%", bottom: "8%", width: "45%" }, { left: "20%", bottom: "28%", width: "42%" },
  { left: "-60%", bottom: "0%", width: "38%" }, { left: "-20%", bottom: "38%", width: "34%" }, { left: "-85%", bottom: "14%", width: "28%" },
];

/** Um fio de fumo que sai de um só ponto e sobe, em vez de ficar para trás. */
const A_SUBIR = ["22%", "40%", "10%", "32%", "48%", "16%"].map((left, i) => ({ left, bottom: "0%", width: i % 2 ? "44%" : "56%" }));

export function Fumo({ className, aSubir }: { className?: string; aSubir?: boolean }) {
  return (
    <span aria-hidden className={`pointer-events-none absolute ${className ?? ""}`}>
      {(aSubir ? A_SUBIR : NUVENS).map((n, i) => <span key={n.left} className="nuvem absolute aspect-square rounded-full bg-marinho-texto blur-[6px]" style={{ ...n, "--n": i }} />)}
    </span>
  );
}
