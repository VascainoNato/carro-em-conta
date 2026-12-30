import type { Metadata } from "next";
import { Documento } from "@/components/ecras/Documento";
import { TituloPagina } from "@/components/ecras/TituloPagina";
import type { Seccao } from "@/types/documento.types";

export const metadata: Metadata = { title: "Política de privacidade | TabelAuto", description: "Que dados o TabelAuto usa, quais guarda e quais não recolhe." };

const SECCOES: Seccao[] = [
  { id: "resumo", titulo: "Em resumo", paragrafos: [], pontos: [
    "Pode preencher uma consulta sem conta, mas para ver o resultado é preciso criar uma. Na conta, guardamos o nome, o email e a morada; nas contas de profissional, também o nome e o NIF do stand.",
    "Não pedimos o telefone nem a matrícula, e não usamos publicidade nem ferramentas que sigam a sua navegação.",
    "Sem sessão iniciada, a consulta que preencher fica guardada até 7 dias, à espera de que crie conta ou inicie sessão. Depois, fica no seu histórico até a conta ser eliminada. Enviamos também o resultado, em PDF, para o email da conta. Só damos os seus dados a stands se o autorizar. Do PDF guardamos uma cópia durante 24 horas; dos links partilhados, até deixarem de funcionar.",
    "Se pedir propostas, os stands da zona que escolher veem no mapa o local da sua morada e o seu primeiro nome. O apelido e o email só seguem para o stand que aceitar o pedido.",
    "Se fizer parte de uma loja, o responsável e os gerentes dela veem as consultas que fizer nessa conta, e as mensagens e ficheiros do chat ficam guardados.",
  ] },
  { id: "carro", titulo: "Dados do veículo que escreve", paragrafos: [
    "A marca, o modelo, o ano, os quilómetros e os valores que escrever são enviados para o nosso servidor, que faz as contas e devolve o resultado. Sem sessão iniciada, guardamo-los até 7 dias, sem os ligar a nenhuma pessoa. Passam para o seu histórico quando criar conta ou iniciar sessão no mesmo navegador; se não o fizer, são eliminados.",
    "Com a sessão iniciada, guardamos cada consulta (compra, venda, comparação, avaliação de um anúncio ou contas da calculadora) e o resultado, para os ver no seu painel. Numa conta de particular, guardamos também o que pretende (comprar, vender ou só saber o valor) e quando. Se der um nome a uma consulta, também o guardamos; esse nome não aparece no PDF nem nos links.",
    "Pode cancelar uma consulta no painel. Uma consulta cancelada deixa de abrir para todas as pessoas, incluindo o responsável e os gerentes da loja, mas não é eliminada: continua guardada, e só quem a fez a pode reativar. As consultas, ativas ou canceladas, só são eliminadas com a conta.",
    "Enviamos também cada resultado, em PDF, para o email da sua conta. Esse email fica na sua caixa de correio, mesmo que cancele a consulta no painel.",
  ] },
  { id: "partilha", titulo: "PDF e links partilhados", paragrafos: [
    "Quando abre ou descarrega um resultado em PDF, ou quando o enviamos para o email da sua conta, guardamos uma cópia do ficheiro, que é eliminada ao fim de 24 horas. Leva os dados do veículo, os valores que escreveu e, com a sessão iniciada, o seu primeiro nome ou o nome do stand.",
    "Quando partilha um resultado, guardamos esses mesmos dados para a página do link, que funciona durante 90 dias. Quem tiver o link pode ver a página. Pode escolher partilhar só o preço de mercado, sem os seus valores.",
    "Com a sessão iniciada, pode desativar em “Consultas” os links que criou. Se a conta for eliminada, todos deixam de funcionar.",
  ] },
  { id: "conta", titulo: "Conta e início de sessão", paragrafos: [
    "A conta serve para ver os resultados e para os guardar. Pedimos o nome, o email, a morada e o concelho. Aos profissionais, pedimos também o nome e o NIF do stand. Guardamos ainda a data de criação e a versão dos termos que aceitou.",
    "Para preencher a morada, o nosso servidor envia só o código postal à GEO API PT, um serviço externo. Fazemos o mesmo se pedir propostas a stands, para saber onde fica a morada no mapa: a rua e o número são comparados no nosso servidor. Não enviamos o seu nome, email nem endereço IP.",
    "Não há palavra-passe. Para iniciar sessão, enviamos para o seu email um código válido durante 10 minutos, que só pode ser usado uma vez. Não guardamos o código tal como o recebe.",
    "Para impedir abusos, registamos quando foi pedido cada código para o mesmo email, mesmo que não chegue a criar conta.",
  ] },
  { id: "loja", titulo: "Lojas e colaboradores", paragrafos: [
    "Um profissional pode convidar vendedores e gerentes para a sua loja, e os gerentes podem convidar vendedores. Para isso, dão-nos o email de cada pessoa, que usamos só para enviar o convite. O convite é válido durante 7 dias.",
    "O responsável e os gerentes da loja veem o nome, o email e as consultas que cada pessoa fizer desde que entrou nela. Não veem as consultas anteriores.",
    "Guardamos durante 90 dias os avisos que mostramos no site, como a entrada de uma pessoa na loja ou uma mudança de função. Alguns seguem também por email.",
    "Uma loja pode enviar uma proposta a um cliente. Guardamos o nome do cliente, a mensagem, o preço e, se a loja o indicar, o email, que usamos só para enviar essa proposta e apagamos 90 dias depois do fim da validade. O cliente vê o nome e o email de quem fez a consulta. Quem tiver o link pode ver a proposta, até a loja a desativar ou passarem 90 dias do fim da validade.",
    "Podem também suspender o acesso de um vendedor. Só o responsável pode suspender um gerente. Os dados dessa pessoa ficam guardados, mas ela não consegue iniciar sessão. Quem estiver suspenso e quiser eliminar a conta pode pedi-lo pelos contactos desta página.",
  ] },
  { id: "stands", titulo: "Pedidos de propostas a stands", paragrafos: [
    "Numa conta de particular, pode pedir propostas a stands. Escolhe a zona, vê tudo o que segue e só enviamos depois de autorizar. Os stands dessa zona, incluindo os que entrarem enquanto o pedido estiver aberto, veem o veículo com o ano e os quilómetros, se quer comprar ou vender, quando, o concelho, o seu primeiro nome e, num mapa, o local da sua morada. Não veem o apelido, o email, a morada escrita, os preços nem as contas.",
    "O ponto no mapa é o da morada que a conta tem quando faz o pedido. Se não encontrarmos a porta, é um ponto aproximado: o da rua, o da zona do código postal ou o do concelho. Nos pedidos feitos antes desta versão da política, os stands veem só o concelho.",
    "O apelido e o email só seguem para o stand que aceitar o pedido. A partir daí, esse stand responde pelo uso que lhes der. Os stands são contas de profissional criadas no site: não verificamos a sua atividade.",
    "Se escolher falar com um stand, abre-se uma conversa entre si, quem trata do pedido e o responsável da loja. Mais ninguém da loja a vê.",
    "Pode pausar ou encerrar cada pedido no Mercado. Em pausa, os stands que ainda não o aceitaram deixam de o ver. Ao encerrar, o local e o nome deixam de aparecer no pedido, e o email também. Há três exceções: os emails que os stands já receberam, as conversas que teve com eles e o stand com quem confirmou um negócio, que continua a ver o seu nome e email.",
    "Guardamos os pedidos, com a data em que os autorizou, até a conta ser eliminada. Em “Editar conta”, pode escolher que a opção deixe de aparecer.",
  ] },
  { id: "garagem", titulo: "Garagem", paragrafos: [
    "Se guardar um veículo na garagem, registamos o modelo, o ano, os quilómetros, o nome que lhe der e o preço de mercado de cada semana. Servem para mostrar a evolução do preço e para os avisos que escolher, no site e por email. Se escolher lembretes, guardamos também o escalão do IUC e as datas da matrícula, da próxima inspeção e do seguro que indicar; não pedimos o número da matrícula. Pode remover o veículo quando quiser, e o histórico e as datas são eliminados com ele.",
    "A garagem de uma loja é vista por toda a equipa. Pode ter também a data de entrada, o preço de compra, as despesas, o lucro pretendido e o preço anunciado de cada veículo. Se a loja for fechada, eliminamos estes dados.",
    "No Mercado, pode criar avisos para um modelo. Guardamos o veículo e a zona que escolher até eliminar o aviso ou a conta. Quem gere uma loja recebe também um resumo semanal da loja, no site e por email, que pode desligar em “Editar conta”.",
    "O ficheiro do stock que uma loja envia segue por email para a equipa do TabelAuto e não fica guardado no site. Do envio, registamos o nome do ficheiro, a data, o estado e quem o enviou. Não inclua dados de clientes no ficheiro.",
  ] },
  { id: "chat", titulo: "Chat", paragrafos: [
    "Guardamos as mensagens, os áudios, as fotografias, os vídeos e os documentos enviados no chat, e até que mensagem cada pessoa leu. Só os vê quem está na conversa. O responsável e os gerentes da loja não veem as conversas privadas em que não participam.",
    "Ficam guardados enquanto a loja existir. Numa conversa entre um particular e um stand, são eliminados também quando o particular elimina a conta. Quem enviou uma mensagem pode eliminá-la para todos. Se o responsável fechar a loja, eliminamos as conversas e os ficheiros.",
    "Retiramos das fotografias dados como o local onde foram tiradas. Nos vídeos e documentos não o fazemos: seguem como os escolher.",
    "O microfone só é usado enquanto grava uma mensagem de áudio, e o navegador pede-lhe autorização primeiro.",
  ] },
  { id: "recuperar", titulo: "Pedidos para recuperar a conta", paragrafos: [
    "Se perder o acesso ao email da conta, pode pedir para a recuperar. Pedimos o email antigo, o que usa agora, o nome, o código postal, o motivo e uma mensagem. Aos profissionais, também o nome e o NIF do stand.",
    "O pedido é enviado por email a quem gere o site, que compara as respostas com os dados da conta. Servem só para confirmar que a conta é sua e para lhe responder.",
  ] },
  { id: "anuncio-colado", titulo: "Anúncios que cola", paragrafos: [
    "Em “Avaliar um anúncio”, procuramos o link entre os anúncios que já temos. Não abrimos a página do anúncio. Se colar o título ou o texto, lemos só os dados do veículo (marca, modelo, ano, quilómetros, combustível, caixa e preço): o texto não fica guardado.",
    "Com a consulta guardamos o link, sem a parte que serve para seguir a navegação, e os dados do veículo que confirmar.",
  ] },
  { id: "pesquisas", titulo: "Pesquisas sem resultado", paragrafos: [
    "Na calculadora e na comparação de modelos, pode escrever o nome de um veículo. Se não encontrarmos nenhum, guardamos o texto escrito, a data e o número de vezes que foi pesquisado, para sabermos que modelos faltam.",
    "Esse registo não inclui quem fez a pesquisa. Por favor, não escreva dados pessoais no campo de pesquisa.",
  ] },
  { id: "registos", titulo: "Registos técnicos", paragrafos: [
    "Para detetar erros, o servidor regista o endereço do serviço pedido, se correu bem e quanto tempo demorou. Não regista o que escreveu nem o seu endereço IP.",
  ] },
  { id: "cookies", titulo: "Cookies e armazenamento no navegador", paragrafos: [
    "Ao iniciar sessão, o site guarda um cookie que serve só para manter a sessão iniciada, até 30 dias ou até a terminar. Se preencher uma consulta sem sessão iniciada, guarda outro, até 7 dias, que serve só para lhe abrir esse resultado depois de criar conta ou iniciar sessão.",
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
      <Documento atualizado="30 de dezembro de 2026" aviso="Versão provisória. O site ainda está em desenvolvimento e falta identificar o responsável." seccoes={SECCOES} />
    </>
  );
}
