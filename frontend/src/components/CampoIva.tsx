export function CampoIva({ valor, mudar }: { valor: boolean; mudar: (valor: boolean) => void }) {
  return (
    <label className="flex min-h-11 w-fit items-center gap-3">
      <input type="checkbox" className="size-5 accent-primary" checked={valor} onChange={(e) => mudar(e.target.checked)} />
      Contar com IVA sobre a margem (23%)
    </label>
  );
}
