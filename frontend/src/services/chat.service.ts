import { comParametros, enviar, pedir, pedirComMeta } from "@/lib/http";
import type { AnexoChat, Conversa, Evento, FicheiroEscolhido, Mensagem, PaginaMensagens, Pessoa } from "@/types/chat.types";

const conversa = (id: string) => `/chat/conversas/${encodeURIComponent(id)}`;
export const urlAnexo = (id: string) => `/api/chat/anexos/${id}`;

export const obterPessoas = (signal?: AbortSignal) => pedir<Pessoa[]>("/chat/pessoas", { signal });
export const obterConversas = (p: { quantas: number; aberta?: string | null }, signal?: AbortSignal) => pedir<Conversa[]>(comParametros("/chat/conversas", p), { signal });
export async function obterMensagens(id: string, antes: number | null, signal?: AbortSignal): Promise<PaginaMensagens> {
  const { dados, meta } = await pedirComMeta<Mensagem[]>(comParametros(`${conversa(id)}/mensagens`, { antes }), { signal });
  return { mensagens: dados, haMais: meta?.haMais === true };
}
export const abrirDireta = (pessoa: string) => enviar<{ id: string }>("/chat/conversas/direta", { pessoa });
export const guardarGrupo = ({ id, ...grupo }: { id: string | null; nome: string; pessoas: string[] }) =>
  id ? enviar<{ id: string }>(`${conversa(id)}/grupo`, grupo, undefined, "PUT") : enviar<{ id: string }>("/chat/conversas/grupo", grupo);
export const enviarMensagem = (id: string, m: { chave: string; texto: string; anexo?: string }) => enviar<Mensagem>(`${conversa(id)}/mensagens`, m);
export const enviarConsulta = (id: string, m: { chave: string; consulta: string; texto: string; comContas: boolean }) => enviar<Mensagem>(`${conversa(id)}/consultas`, m);
/** A API precisa da conversa para saber de quem é o ficheiro. */
export const enviarAnexo = (conversa: string, { tipo, ficheiro }: FicheiroEscolhido) =>
  pedir<AnexoChat>(comParametros("/chat/anexos", { tipo, nome: ficheiro.name, conversa }), { method: "POST", headers: { "content-type": "application/octet-stream" }, body: ficheiro });
export const marcarLida = (id: string, ate: number) => enviar<null>(`${conversa(id)}/lida`, { ate }, undefined, "PUT");
export const apagarMensagem = (id: number) => pedir<null>(`/chat/mensagens/${id}`, { method: "DELETE" });

/** O servidor fecha com este número quem já não tem acesso ao chat. */
const SEM_ACESSO = 4001;
const ESPERA_MAXIMA = 30_000;
let aberta: WebSocket | null = null;

interface Ouvintes { ligou: () => void; desligou: () => void; recebeu: (e: Evento) => void; semAcesso: () => void }

/** A única ligação do chat. Se cair, tenta outra vez, com uma espera cada vez maior. Devolve como a fechar. */
export function abrirLigacao({ ligou, desligou, recebeu, semAcesso }: Ouvintes): () => void {
  let falhas = 0, relogio: ReturnType<typeof setTimeout> | undefined, acabou = false;
  const ligar = () => {
    clearTimeout(relogio);
    const ws = new WebSocket(`${window.location.protocol === "https:" ? "wss" : "ws"}://${window.location.host}/api/chat/ligacao`);
    aberta = ws;
    ws.onopen = () => { falhas = 0; ligou(); };
    ws.onmessage = (m) => { try { recebeu(JSON.parse(String(m.data)) as Evento); } catch { /* Um recado que esta versão do site não conhece. */ } };
    ws.onclose = (e) => {
      if (acabou || aberta !== ws) return;
      aberta = null;
      desligou();
      if (e.code === SEM_ACESSO) return semAcesso();
      relogio = setTimeout(ligar, Math.min(ESPERA_MAXIMA, 1000 * 2 ** falhas++) * (0.75 + Math.random() / 2));
    };
  };
  // Ao voltar a haver rede, não espera pelo relógio.
  const jaHaRede = () => { if (!aberta) { falhas = 0; ligar(); } };
  window.addEventListener("online", jaHaRede);
  ligar();
  return () => { acabou = true; clearTimeout(relogio); window.removeEventListener("online", jaHaRede); aberta?.close(); aberta = null; };
}
export const avisarQueEscreve = (id: string) => { if (aberta?.readyState === WebSocket.OPEN) aberta.send(JSON.stringify({ tipo: "escrever", conversa: id })); };
