/** As partes do site pela ordem em que aparecem no cabeçalho e no rodapé. O carro anda para a direita ao avançar nesta ordem. */
const ZONAS = ["", "painel", "comprar", "vender", "comparar", "avancado", "partilha", "entrar", "recuperar", "criar-conta", "convite", "termos", "privacidade", "estado"];
const PASSOS = ["carro", "valores", "contas", "resultado", "morada", "codigo", "caso"];

const zonaDe = (caminho: string) => caminho.split("/")[1];

/** As páginas de entrar, criar conta e recuperar o acesso. */
export const eDaConta = (caminho: string) => ["entrar", "recuperar", "criar-conta", "convite"].includes(zonaDe(caminho));

/** Estas páginas têm uma cena ao lado do formulário e ocupam o ecrã todo por baixo do cabeçalho. */
export const ocupaEcra = (caminho: string) => eDaConta(caminho) || caminho === "/painel/conta";

/** Com sessão, estas páginas abrem dentro do painel: o cabeçalho e o menu lateral ficam no sítio e só muda o conteúdo. Editar a conta ocupa o ecrã todo, sem menu, e tem o seu Voltar. */
export const noPainel = (caminho: string) => !ocupaEcra(caminho) && ["painel", "comprar", "vender", "comparar", "avancado"].includes(zonaDe(caminho));

/** O chat tem a altura do ecrã e desliza por dentro. */
export const encheEcra = (caminho: string) => caminho === "/painel/chat";
/** O quadro da loja e o dos pedidos, que é um separador das consultas, só o fazem no computador. No telemóvel, vê-se uma coluna de cada vez e a página desliza. */
export const encheNoComputador = (caminho: string) => caminho === "/painel/quadro" || caminho === "/painel/consultas";

/** O rodapé aparece na página inicial e nas consultas: comprar, vender, comparar e calculadora. */
export const temRodape = (caminho: string) => ["", "comprar", "vender", "comparar", "avancado"].includes(zonaDe(caminho));

function posicaoDe(endereco: string) {
  const url = new URL(endereco, "http://site");
  const zona = ZONAS.indexOf(zonaDe(url.pathname));
  return zona * 100 + url.pathname.split("/").length * 10 + PASSOS.indexOf(url.searchParams.get("passo") ?? "") + 1;
}

/** Os passos de criar conta, tal como os de recuperar o acesso, são uma só jornada: a página muda sem o carro atravessar o ecrã. */
export const naMesmaJornada = (de: string, para: string) => zonaDe(de) === zonaDe(para) && ["criar-conta", "recuperar", "convite"].includes(zonaDe(de));

export type Sentido = "frente" | "tras";
export const sentidoDe = (de: string, para: string): Sentido => (posicaoDe(para) < posicaoDe(de) ? "tras" : "frente");
