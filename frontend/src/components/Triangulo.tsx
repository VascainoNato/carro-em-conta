/** O triângulo de sinalização de um carro avariado. */
export function Triangulo({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 44 42" className={className}>
      <path d="M5 40h34" stroke="#c6d3e6" strokeWidth="3" strokeLinecap="round" />
      <path d="M22 6 38 34H6z" fill="#0f2747" stroke="#fff" strokeWidth="9" strokeLinejoin="round" />
      <path d="M22 6 38 34H6z" fill="none" stroke="#ff3b3c" strokeWidth="6" strokeLinejoin="round" />
    </svg>
  );
}
