/** Um laço de presente, para pousar no tejadilho do carro. */
export function Laco({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 100 62" className={className}>
      <path fill="#b32d2e" d="M44 34 27 62l12-3 6 3 8-24zM56 34l17 28-12-3-6 3-8-24z" />
      <path className="fill-mau" d="M50 30C38 8 16-2 7 5s0 32 8 36 27-2 35-11zM50 30C62 8 84-2 93 5s0 32-8 36-27-2-35-11z" />
      <path fill="#0f2747" fillOpacity=".22" d="M46 29C35 18 22 12 15 15s2 17 8 18 15-1 23-4zM54 29c11-11 24-17 31-14s-2 17-8 18-15-1-23-4z" />
      <rect x="41" y="20" width="18" height="20" rx="6" fill="#f05a5b" />
    </svg>
  );
}
