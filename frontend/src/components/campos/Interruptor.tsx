import { Roda } from "@/components/cenas/Roda";

/** Um sim ou não que muda logo: a roda corre pela estrada. O texto fica em quem o usa, dentro da mesma "label". Para marcar vários de uma lista, ou aceitar os termos, usa-se a caixa de visto. */
export function Interruptor({ ligado, mudar }: { ligado: boolean; mudar: (ligado: boolean) => void }) {
  return (
    <span className="interruptor">
      <input type="checkbox" role="switch" checked={ligado} onChange={(e) => mudar(e.target.checked)} />
      <Roda />
    </span>
  );
}
