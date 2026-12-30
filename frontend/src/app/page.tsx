"use client";

import { CircleCheck, CircleX, Store, User } from "lucide-react";
import { CartaoCaminho } from "@/components/inicio/CartaoCaminho";
import { CenaMetodo } from "@/components/inicio/CenaMetodo";
import { IconeComprar, IconeVender } from "@/components/base/IconesFerramenta";
import { ListaMarcas } from "@/components/inicio/ListaMarcas";
import { ListaPontos } from "@/components/inicio/ListaPontos";
import { Planos } from "@/components/inicio/Planos";
import { QuadroCarro } from "@/components/inicio/QuadroCarro";
import { TituloRotativo } from "@/components/inicio/TituloRotativo";
import { useCatalogo } from "@/hooks/useCatalogo";
import { useCena } from "@/hooks/useCena";
import { useRotacao } from "@/hooks/useRotacao";
import { aparecer } from "@/lib/aparecer";
import { PERCURSOS } from "@/lib/percurso";

const FRASES = ["Quanto custa, afinal, um veículo usado?", "Quanto vale o veículo que quer vender?", "Esse preço é bom ou demasiado alto?", "Até quanto deve pagar por ele?"];
const METODO = [
  { titulo: "Indique o veículo", texto: "Marca, modelo, versão, ano e quilómetros.", pontos: ["O combustível e a caixa são opcionais.", "Não precisa de criar conta."] },
  { titulo: "Procuramos veículos semelhantes", texto: "Consideramos apenas veículos à venda em Portugal, com ano e quilómetros próximos.", pontos: ["Retiramos os anúncios repetidos que identificamos.", "Se houver poucos, alargamos a pesquisa."] },
  { titulo: "Apresentamos o preço", texto: "Indicamos se é bom, normal ou caro e em que anúncios nos baseámos.", pontos: ["Pode consultar os veículos utilizados.", "Com menos de 3 veículos semelhantes, não indicamos preço."] },
];
const DADOS = ["Marca", "Modelo", "Versão", "Ano", "Quilómetros", "Combustível", "Caixa"];
const ESCALA = {
  baixo: { titulo: "Muito barato", texto: "Pode ser uma boa compra ou esconder um problema. Confirme o estado e os documentos." },
  meio: { titulo: "Preço de mercado", texto: "Metade custa menos, metade custa mais." },
  alto: { titulo: "Caro", texto: "Há veículos semelhantes por menos. Negoceie ou procure outro." },
};
const RECEBE = [
  { titulo: "O preço de mercado", texto: "E a partir de que valor um veículo é barato ou caro." },
  { titulo: "Se o preço é bom", texto: "Se vai comprar: bom, normal ou caro." },
  { titulo: "Por quanto anunciar", texto: "E quanto poderá receber pela venda." },
  { titulo: "As contas do negócio", texto: "Para profissionais, com lucro e IVA." },
  { titulo: "Um relatório de comparação", texto: "Em PDF, para guardar ou partilhar." },
];
const NAO_FAZEMOS = [
  { titulo: "Recomendações", texto: "Comparamos preços. A decisão é sua." },
  { titulo: "Verificar o histórico do veículo", texto: "Peça os documentos e uma inspeção." },
  { titulo: "Garantir o valor da venda", texto: "O preço final depende da negociação." },
  { titulo: "Vender veículos ou intermediar negócios", texto: "O negócio é entre si e a outra parte." },
  { titulo: "Aconselhamento fiscal", texto: "Confirme o IVA com o seu contabilista." },
];

export default function Inicio() {
  const catalogo = useCatalogo();
  const r = useRotacao(FRASES.length, 7000);
  const { cena, passo } = useCena(METODO.length);
  return (
    <>
      <section className="overflow-hidden bg-marinho text-white">
        <div className="contentor grid items-center gap-10 py-10 md:py-16 lg:grid-cols-2 lg:gap-16 lg:py-24">
          <div>
            <TituloRotativo frases={FRASES} atual={r.atual} anterior={r.anterior} terminar={r.terminar} />
            <p className="mt-4 max-w-prose text-lg text-marinho-texto md:text-xl">Comparamos com veículos semelhantes à venda, para que compre sem pagar a mais ou venda pelo preço certo.</p>
            <p className="mt-6 min-h-7 text-marinho-texto">{catalogo && <><strong className="font-heading text-xl font-semibold text-sol">{catalogo.total}</strong> anúncios recolhidos para comparar</>}</p>
          </div>
          <div className="relative z-10 rounded-2xl bg-card p-5 text-foreground md:p-7">
            <h2 className="mb-4 text-2xl font-bold tracking-tight">O que quer fazer?</h2>
            <div className="flex flex-col gap-3">
              <CartaoCaminho href="/comprar" ferramenta="comprar" icone={<IconeComprar />} titulo="Quero comprar" texto="Saber se o preço pedido é bom." />
              <CartaoCaminho href="/vender" ferramenta="vender" icone={<IconeVender />} titulo="Quero vender" texto="Saber por quanto anunciar." />
            </div>
          </div>
        </div>
      </section>

      <section ref={aparecer} className="contentor grid gap-10 overflow-x-clip pt-14 lg:grid-cols-2 lg:gap-16 lg:pt-20">
        <div className="entra entra-esquerda">
          <h2 className="sobre-estrada mb-5 flex w-fit items-center gap-3 text-2xl font-bold tracking-tight"><User aria-hidden className="size-6 text-primary" />Para particulares</h2>
          <div className="flex flex-col gap-3">
            <CartaoCaminho href="/comprar/particular" ferramenta="comprar" icone={<IconeComprar />} titulo="Vou comprar" texto={PERCURSOS["particular-comprar"].escolha} />
            <CartaoCaminho href="/vender/particular" ferramenta="vender" icone={<IconeVender />} titulo="Vou vender" texto={PERCURSOS["particular-vender"].escolha} />
          </div>
        </div>
        <div className="entra entra-direita">
          <h2 className="sobre-estrada mb-5 flex w-fit items-center gap-3 text-2xl font-bold tracking-tight"><Store aria-hidden className="size-6 text-primary" />Para profissionais</h2>
          <div className="flex flex-col gap-3">
            <CartaoCaminho href="/comprar/profissional" ferramenta="comprar" icone={<IconeComprar />} titulo="Vou comprar para revender" texto={PERCURSOS["lojista-comprar"].escolha} />
            <CartaoCaminho href="/vender/profissional" ferramenta="vender" icone={<IconeVender />} titulo="Vou vender a um cliente" texto={PERCURSOS["lojista-vender"].escolha} />
          </div>
        </div>
      </section>

      <CenaMetodo titulo="Como chegamos ao preço" passos={METODO} dados={DADOS} escala={ESCALA} passo={passo} cena={cena} />

      <section id="o-que-recebe" ref={aparecer} className="overflow-x-clip pt-14 lg:pt-20">
        <div className="contentor">
          <h2 className="sobre-estrada mb-6 w-fit text-2xl font-bold tracking-tight md:mb-8">O que fazemos e o que fica a seu cargo</h2>
          <div className="grid gap-6 lg:grid-cols-2">
            <QuadroCarro placa="Fazemos"><ListaPontos titulo="Fica a saber" icone={<CircleCheck className="text-bom" />} pontos={RECEBE} /></QuadroCarro>
            <QuadroCarro placa="Não fazemos" avariado><ListaPontos titulo="O que não fazemos" icone={<CircleX className="text-mau" />} pontos={NAO_FAZEMOS} /></QuadroCarro>
          </div>
        </div>
      </section>

      <Planos />

      {catalogo && (
        <section id="marcas" ref={aparecer} className="contentor scroll-mt-4 overflow-x-clip pt-14 lg:pt-20">
          <h2 className="sobre-estrada w-fit text-2xl font-bold tracking-tight">Veículos que já pode consultar</h2>
          <p className="mt-1 mb-5 text-muted-foreground">Pesquise ou escolha uma marca para ver os modelos disponíveis. A lista é alargada à medida que recolhemos mais anúncios.</p>
          <ListaMarcas marcas={catalogo.marcas} />
        </section>
      )}
    </>
  );
}
