import { ErroHttp } from "@/lib/http";

const HORA = 3_600_000, TODOS = "todos";
/** Sem um proxy que indique o IP, o limite é um só para todos e mais largo. */
const SEM_IP = 20;
const cheio = () => new ErroHttp("DEMASIADOS_PEDIDOS", "Há demasiados pedidos. Tente novamente daqui a pouco.");

/** Limite por hora, em memória. */
export function criarLimite(porIp: number) {
  const contas = new Map<string, { n: number; ate: number }>();
  return (req: Request) => {
    // O último valor é o do proxy; os anteriores podem vir do cliente.
    const ip = (process.env.PROXY_INDICA_IP === "sim" && req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim()) || TODOS;
    const agora = Date.now(), c = contas.get(ip);
    if (contas.size > 10_000) for (const [k, v] of contas) if (v.ate <= agora) contas.delete(k);
    if (!c || c.ate <= agora) contas.set(ip, { n: 1, ate: agora + HORA });
    else if (++c.n > (ip === TODOS ? porIp * SEM_IP : porIp)) throw cheio();
  };
}

/** Desenhar um PDF ocupa o servidor: só alguns de cada vez, e uma fila curta à espera. */
export function criarFila(aoMesmoTempo: number, espera: number) {
  let ativos = 0;
  const fila: (() => void)[] = [];
  return async <T>(fazer: () => Promise<T>): Promise<T> => {
    if (ativos >= aoMesmoTempo) {
      if (fila.length >= espera) throw cheio();
      await new Promise<void>((r) => fila.push(r)); // Quem acaba passa-lhe o lugar.
    } else ativos++;
    try { return await fazer(); } finally {
      const seguinte = fila.shift();
      if (seguinte) seguinte(); else ativos--;
    }
  };
}
