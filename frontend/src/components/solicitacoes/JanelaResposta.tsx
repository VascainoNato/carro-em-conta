import { BotoesJanela } from "@/components/base/BotoesJanela";
import { Janela } from "@/components/base/Janela";
import { Button } from "@/components/ui/button";
import { CampoTexto } from "@/components/campos/CampoTexto";
import { FormularioAtual } from "@/stores/formulario.store";
import { useResponderStand } from "@/hooks/useSolicitacoes";
import type { RespostaCliente } from "@/types/solicitacao.types";

/** O que cada resposta quer dizer, antes de a enviar. */
const TEXTOS: Record<RespostaCliente, { titulo: (stand: string) => string; texto: string; botao: string }> = {
  falar: { titulo: (s) => `Falar com ${s}?`, texto: "Falar com o stand não é aceitar o preço. Abre-se uma conversa no chat com quem trata do seu pedido e com o responsável do stand.", botao: "Enviar e abrir o chat" },
  recusar: { titulo: () => "Não tem interesse nesta proposta?", texto: "O stand é avisado, deixa de ver o seu contacto e já não pode enviar-lhe outra proposta por este pedido. Os outros stands continuam a tratar dele.", botao: "Não tenho interesse" },
  confirmar: { titulo: (s) => `Fez negócio com ${s}?`, texto: "O stand deu o negócio como feito. Confirme só se já chegaram a acordo.", botao: "Confirmar o negócio" },
  "ainda-nao": { titulo: () => "O negócio ainda não está feito?", texto: "O stand é avisado e a conversa continua aberta.", botao: "Ainda não está feito" },
};

export function JanelaResposta() {
  const { alvo, loja, campo, aEnviar, erro, enviar, fechar } = useResponderStand(), t = TEXTOS[alvo?.resposta ?? "falar"];
  return (
    <Janela aberta={!!alvo} fechar={fechar} titulo={t.titulo(alvo?.stand ?? "")} texto={t.texto}>
      {alvo && <p className="mb-5 rounded-lg bg-muted p-3 font-medium wrap-anywhere">{alvo.nome}</p>}
      {campo && <form noValidate className="mb-5" onSubmit={(e) => { e.preventDefault(); enviar(); }}><FormularioAtual value={loja}><CampoTexto campo={campo} /></FormularioAtual></form>}
      {erro && <p role="alert" className="mb-4 text-destructive">{erro}</p>}
      <BotoesJanela>
        <Button variant="discreto" className="h-11 px-5 text-base" onClick={fechar} disabled={aEnviar}>Voltar</Button>
        <Button variant={alvo?.resposta === "recusar" ? "perigo" : "default"} className="h-11 px-5 text-base" onClick={enviar} disabled={aEnviar}>{aEnviar ? "A enviar…" : t.botao}</Button>
      </BotoesJanela>
    </Janela>
  );
}
