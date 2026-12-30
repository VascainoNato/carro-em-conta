import type { Metadata } from "next";
import { Documento } from "@/components/ecras/Documento";
import { TituloPagina } from "@/components/ecras/TituloPagina";
import type { Seccao } from "@/types/documento.types";

export const metadata: Metadata = { title: "Termos e condições | TabelAuto", description: "O que o TabelAuto faz, o que não faz e as regras de utilização do site." };

const SECCOES: Seccao[] = [
  { id: "objetivo", titulo: "O que é o TabelAuto", paragrafos: [
    "O TabelAuto ajuda a perceber quanto custa um veículo usado em Portugal. Compara o veículo que indicar com outros semelhantes que estão anunciados e mostra o preço de mercado.",
    "É uma ferramenta de apoio, um atalho para comparar. Não faz recomendações: cabe a quem o utiliza, particular ou profissional, confirmar a informação e decidir.",
    "Ao utilizar o site, aceita estes termos. Se não concordar com eles, não deve utilizá-lo.",
  ] },
  { id: "o-que-fazemos", titulo: "O que fazemos", paragrafos: ["Com os dados que escrever, o site pode dar-lhe:"], pontos: [
    "o preço de mercado de veículos semelhantes ao seu;",
    "uma indicação sobre o preço pedido: bom, normal ou caro;",
    "uma estimativa do valor a anunciar e do que pode receber de um particular ou de um stand;",
    "para profissionais, o preço máximo de compra, o lucro e uma conta simplificada do IVA;",
    "a comparação de até três modelos e a lista de veículos usados nas contas;",
    "a posição do preço de um anúncio no mercado, a partir do link;",
    "avisos sobre os veículos da sua garagem, incluindo os prazos do IUC, da inspeção e do seguro.",
  ] },
  { id: "o-que-nao-fazemos", titulo: "O que não fazemos", paragrafos: ["O TabelAuto é uma ferramenta de informação. Por isso:"], pontos: [
    "não recomendamos que compre, venda ou recuse um veículo: indicações como «bom preço» ou «caro» resultam apenas da comparação com o mercado;",
    "não vendemos nem compramos veículos, e não somos intermediários em nenhum negócio, mesmo quando envia uma consulta a um stand através do site;",
    "não publicamos anúncios em seu nome;",
    "não verificamos o estado, o histórico, os quilómetros nem os documentos de nenhum veículo;",
    "não garantimos que um veículo se venda, nem por que valor ou em quanto tempo;",
    "não damos aconselhamento financeiro, fiscal ou jurídico, e não substituímos uma avaliação ou inspeção feita por um profissional.",
  ] },
  { id: "relatorio", titulo: "Relatório de comparação", paragrafos: [
    "O site cria um relatório em PDF com o resultado da sua consulta: a compra ou a venda de um veículo, as contas do negócio ou a comparação de modelos. Pode vê-lo, descarregá-lo e partilhá-lo. Se tiver sessão iniciada, também o enviamos para o email da sua conta.",
    "O relatório é uma comparação feita com anúncios, com os preços do dia da consulta. Não é um relatório pericial, uma peritagem, uma avaliação oficial nem uma recomendação. Quem o utilizar deve confirmar os dados do veículo e os valores antes de tomar uma decisão.",
  ] },
  { id: "precos", titulo: "Como chegamos aos preços", paragrafos: [
    "Usamos os preços pedidos em anúncios de carros usados em Portugal, recolhidos com regularidade. São preços de anúncio, não preços de venda: o valor final depende da negociação.",
    "O preço de mercado é o valor mediano: metade dos veículos semelhantes custa menos e metade custa mais. Procuramos primeiro veículos do mesmo modelo, com ano e quilómetros próximos. Se houver poucos, alargamos a procura. Se indicar um intervalo ou todos os modelos de uma marca, contam os veículos à venda que cabem nessa pesquisa, e um intervalo muito largo torna o preço menos exato.",
    "Com menos de três veículos semelhantes, não apresentamos preço. Com menos de quinze, avisamos que o valor serve só como orientação.",
    "Quando um anúncio deixa de aparecer, dizemos que saiu do mercado. Isso não quer dizer que o veículo tenha sido vendido.",
  ] },
  { id: "estimativas", titulo: "Estimativas e IVA", paragrafos: [
    "O desconto de negociação e o valor que um stand costuma pagar são regras práticas, iguais para todos os veículos. O seu caso pode ser diferente.",
    "Os prazos do IUC e da inspeção são calculados com as regras gerais e com o que indicar. Há exceções: confirme sempre a data no Portal das Finanças, nos documentos do veículo ou na apólice.",
    "O IVA é calculado de forma simplificada sobre a margem. Confirme sempre o valor com o seu contabilista antes de tomar uma decisão.",
  ] },
  { id: "anuncios", titulo: "Anúncios e sites de terceiros", paragrafos: [
    "Os anúncios pertencem a quem os publicou. Podem ter erros, estar desatualizados ou ter saído do site de origem quando os abrir.",
    "As ligações levam-no a sites que não controlamos, com os seus próprios termos e políticas de privacidade. As marcas e os nomes dos modelos pertencem aos respetivos titulares e servem apenas para identificar os veículos.",
  ] },
  { id: "utilizacao", titulo: "Como pode utilizar o site", paragrafos: ["Pode utilizar o site para as suas decisões pessoais ou profissionais. Para ver um resultado, é preciso ter conta. Não é permitido:"], pontos: [
    "usar programas para copiar dados do site em grande quantidade;",
    "tentar aceder a zonas reservadas, sobrecarregar o serviço ou impedir o seu funcionamento;",
    "enviar no chat conteúdos ilegais, ofensivos ou ficheiros que possam causar danos;",
    "apresentar os resultados como uma avaliação oficial ou certificada.",
  ] },
  { id: "loja", titulo: "Lojas, colaboradores e chat", paragrafos: [
    "O profissional que cria a loja é responsável por quem convida e pelos acessos que dá. Pode nomear gerentes. Deve avisar a equipa de que o responsável e os gerentes veem as consultas feitas na loja.",
    "O chat serve para o trabalho da loja e para as conversas entre particulares e stands. Cada pessoa responde pelo que envia e deve ter o direito de o partilhar.",
    "Se o responsável fechar a loja, as conversas e os ficheiros são eliminados e as pessoas da equipa passam a ter uma conta de particular. Não é possível anular esta ação.",
  ] },
  { id: "stands", titulo: "Pedidos de propostas a stands", paragrafos: [
    "Numa conta de particular, pode pedir propostas aos stands da zona que escolher. Eles veem o veículo, o seu primeiro nome e, num mapa, o local da sua morada, e decidem se aceitam o pedido. Só quem o aceitar recebe o nome completo e o email. Falar com um stand ou receber uma proposta não o obriga a fazer negócio. Não recomendamos nenhum stand, e não verificamos os stands nem o que propõem.",
    "O stand só pode usar estes dados, incluindo o local da morada, para responder ao pedido. Não os pode usar para publicidade nem dar a outras pessoas.",
  ] },
  { id: "responsabilidade", titulo: "Responsabilidade", paragrafos: [
    "Procuramos que a informação esteja certa e atualizada, mas não garantimos que esteja sempre completa, sem erros ou disponível. A decisão de comprar, vender ou anunciar é sua.",
    "Dentro dos limites da lei, não respondemos por prejuízos que resultem de decisões tomadas apenas com base nos resultados do site. Nada nestes termos retira direitos que a lei reconhece aos consumidores.",
  ] },
  { id: "alteracoes", titulo: "Alterações a estes termos", paragrafos: ["Podemos alterar estes termos quando o site mudar. A data da última atualização está sempre no início da página."] },
  { id: "lei", titulo: "Lei aplicável", paragrafos: ["Estes termos seguem a lei portuguesa. Os consumidores mantêm o direito de recorrer às entidades de resolução de litígios de consumo e aos tribunais competentes."] },
  { id: "responsavel", titulo: "Responsável pelo site e contactos", paragrafos: ["O nome do responsável, a morada, o número de contribuinte e os contactos serão publicados aqui antes da abertura do site ao público."] },
];

export default function Termos() {
  return (
    <>
      <TituloPagina titulo="Termos e condições" texto="O que o site faz, o que não faz e as regras para o utilizar." />
      <Documento atualizado="30 de dezembro de 2026" aviso="Versão provisória. O site ainda está em desenvolvimento e falta identificar o responsável." seccoes={SECCOES} />
    </>
  );
}
