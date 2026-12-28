import type { Metadata } from "next";
import { Documento } from "@/components/ecras/Documento";
import { TituloPagina } from "@/components/ecras/TituloPagina";
import type { Seccao } from "@/types/documento.types";

export const metadata: Metadata = { title: "Política de privacidade | TabelAuto", description: "Que dados o TabelAuto usa, quais guarda e quais não recolhe." };

const SECCOES: Seccao[] = [
  { id: "resumo", titulo: "Em resumo", paragrafos: [], pontos: [
    "Pode usar o site sem criar conta. Se criar, guardamos o nome, o email e a morada; nas contas de profissional, também o nome e o NIF do stand.",
    "Não pedimos o telefone nem a matrícula, e não usamos publicidade nem ferramentas que sigam a sua navegação.",
    "Sem sessão iniciada, os dados do carro servem só para calcular o resultado e não ficam guardados. Com ela, ficam no seu histórico até a conta ser eliminada. Enviamos também o resultado, em PDF, para o email da conta. Do PDF guardamos uma cópia durante 24 horas; dos links partilhados, até deixarem de funcionar.",
    "Se fizer parte de uma loja, o responsável dela vê as consultas que fizer nessa conta, e as mensagens e ficheiros do chat ficam guardados.",
  ] },
  { id: "carro", titulo: "Dados do carro que escreve", paragrafos: [
    "A marca, o modelo, o ano, os quilómetros e os valores que escrever são enviados para o nosso servidor, que faz as contas e devolve o resultado. Sem sessão iniciada, não os guardamos na base de dados.",
    "Com a sessão iniciada, guardamos cada consulta (compra, venda, comparação ou contas da calculadora) e o resultado, para os ver no seu painel. Se der um nome a uma consulta, também o guardamos; esse nome não aparece no PDF nem nos links.",
    "Pode cancelar uma consulta no painel. Uma consulta cancelada deixa de abrir para todas as pessoas, incluindo o responsável da loja, mas não é eliminada: continua guardada, e só quem a fez a pode reativar. As consultas, ativas ou canceladas, só são eliminadas com a conta.",
    "Enviamos também cada resultado, em PDF, para o email da sua conta. Esse email fica na sua caixa de correio, mesmo que cancele a consulta no painel.",
  ] },
  { id: "partilha", titulo: "PDF e links partilhados", paragrafos: [
    "Quando abre ou descarrega um resultado em PDF, ou quando o enviamos para o email da sua conta, guardamos uma cópia do ficheiro, que é eliminada ao fim de 24 horas. Leva os dados do carro, os valores que escreveu e, com a sessão iniciada, o seu primeiro nome ou o nome do stand.",
    "Quando partilha um resultado, guardamos esses mesmos dados para a página do link, que funciona durante 90 dias. Quem tiver o link pode ver a página. Pode escolher partilhar só o preço de mercado, sem os seus valores.",
    "Com a sessão iniciada, pode desativar em “Consultas” os links que criou. Se a conta for eliminada, todos deixam de funcionar.",
  ] },
  { id: "conta", titulo: "Conta e início de sessão", paragrafos: [
    "Criar conta é opcional. Pedimos o nome, o email, a morada e o concelho. Aos profissionais, pedimos também o nome e o NIF do stand. Guardamos ainda a data de criação e a versão dos termos que aceitou.",
    "Para preencher a morada, o nosso servidor envia só o código postal à GEO API PT, um serviço externo. Não enviamos o seu nome, email nem endereço IP.",
    "Não há palavra-passe. Para iniciar sessão, enviamos para o seu email um código válido durante 10 minutos, que só pode ser usado uma vez. Não guardamos o código tal como o recebe.",
    "Para impedir abusos, registamos quando foi pedido cada código para o mesmo email, mesmo que não chegue a criar conta.",
  ] },
  { id: "loja", titulo: "Lojas e colaboradores", paragrafos: [
    "Um profissional pode convidar vendedores para a sua loja. Para isso, dá-nos o email de cada um, que usamos só para enviar o convite. O convite é válido durante 7 dias.",
    "O responsável da loja vê o nome, o email e as consultas que cada vendedor fizer desde que entrou nela. Não vê as consultas anteriores.",
    "Pode também suspender o acesso de um vendedor. Os dados dessa pessoa ficam guardados, mas ela não consegue iniciar sessão. Quem estiver suspenso e quiser eliminar a conta pode pedi-lo pelos contactos desta página.",
  ] },
  { id: "chat", titulo: "Chat da loja", paragrafos: [
    "Guardamos as mensagens, os áudios, as fotografias, os vídeos e os documentos enviados no chat, e até que mensagem cada pessoa leu. Só os vê quem está na conversa. O responsável da loja não vê as conversas privadas em que não participa.",
    "Ficam guardados enquanto a loja existir. Quem enviou uma mensagem pode eliminá-la para todos. Se o responsável fechar a loja, eliminamos as conversas e os ficheiros.",
    "Retiramos das fotografias dados como o local onde foram tiradas. Nos vídeos e documentos não o fazemos: seguem como os escolher.",
    "O microfone só é usado enquanto grava uma mensagem de áudio, e o navegador pede-lhe autorização primeiro.",
  ] },
  { id: "recuperar", titulo: "Pedidos para recuperar a conta", paragrafos: [
    "Se perder o acesso ao email da conta, pode pedir para a recuperar. Pedimos o email antigo, o que usa agora, o nome, o código postal, o motivo e uma mensagem. Aos profissionais, também o nome e o NIF do stand.",
    "O pedido é enviado por email a quem gere o site, que compara as respostas com os dados da conta. Servem só para confirmar que a conta é sua e para lhe responder.",
  ] },
  { id: "pesquisas", titulo: "Pesquisas sem resultado", paragrafos: [
    "Na calculadora e na comparação de modelos, pode escrever o nome de um carro. Se não encontrarmos nenhum, guardamos o texto escrito, a data e o número de vezes que foi pesquisado, para sabermos que modelos faltam.",
    "Esse registo não inclui quem fez a pesquisa. Por favor, não escreva dados pessoais no campo de pesquisa.",
  ] },
  { id: "registos", titulo: "Registos técnicos", paragrafos: [
    "Para detetar erros, o servidor regista o endereço do serviço pedido, se correu bem e quanto tempo demorou. Não regista o que escreveu nem o seu endereço IP.",
  ] },
  { id: "cookies", titulo: "Cookies e armazenamento no navegador", paragrafos: [
    "Ao iniciar sessão, o site guarda um cookie que serve só para manter a sessão iniciada, até 30 dias ou até a terminar. Sem sessão iniciada, não usa cookies.",
    "Guarda também uma indicação no seu navegador para não repetir a animação de entrada na mesma visita. Essa indicação não o identifica, não é enviada para o servidor e desaparece quando fecha o separador.",
  ] },
  { id: "anuncios", titulo: "Dados dos anúncios", paragrafos: [
    "Dos anúncios de carros guardamos dados do veículo, como o título, o preço, o ano, os quilómetros e a ligação para o original. Não recolhemos nomes, telefones, descrições nem fotografias.",
  ] },
  { id: "terceiros", titulo: "Ligações para outros sites", paragrafos: [
    "Quando abre um anúncio, sai do TabelAuto. A partir daí aplica-se a política de privacidade do site que visitar.",
  ] },
  { id: "direitos", titulo: "Os seus direitos", paragrafos: [
    "O Regulamento Geral sobre a Proteção de Dados dá-lhe o direito de pedir acesso, correção ou eliminação dos seus dados pessoais, entre outros. Os dados da sua conta e as suas consultas estão disponíveis no seu painel, depois de iniciar sessão, e pode corrigir o nome e a morada em “Editar conta”. Para eliminar a conta e as consultas, faça o pedido pelos contactos desta página. Se não tiver conta, em regra não conseguimos associar nenhum registo a si.",
    "Pode também apresentar queixa à Comissão Nacional de Proteção de Dados (CNPD).",
  ] },
  { id: "responsavel", titulo: "Responsável pelos dados e contactos", paragrafos: [
    "O nome e os contactos do responsável pelo tratamento de dados serão publicados aqui antes da abertura do site ao público. Se o serviço de alojamento ou outra alteração mudar o que aqui se descreve, esta página será atualizada primeiro.",
  ] },
];

export default function Privacidade() {
  return (
    <>
      <TituloPagina titulo="Política de privacidade" texto="Que dados usamos, quais guardamos e quais não recolhemos." />
      <Documento atualizado="27 de dezembro de 2026" aviso="Versão provisória. O site ainda está em desenvolvimento e falta identificar o responsável." seccoes={SECCOES} />
    </>
  );
}
