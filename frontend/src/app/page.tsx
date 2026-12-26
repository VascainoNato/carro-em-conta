"use client";

import { CarFront, CircleCheck, CircleX, Store, Tag, User } from "lucide-react";
import { useState } from "react";
import { CartaoCaminho } from "@/components/CartaoCaminho";
import { CenaMetodo } from "@/components/CenaMetodo";
import { EscolhaModelo } from "@/components/EscolhaModelo";
import { Janela } from "@/components/Janela";
import { ListaMarcas } from "@/components/ListaMarcas";
import { ListaPontos } from "@/components/ListaPontos";
import { QuadroCarro } from "@/components/QuadroCarro";
import { TituloRotativo } from "@/components/TituloRotativo";
import { useCatalogo } from "@/hooks/useCatalogo";
import { useCena } from "@/hooks/useCena";
import { useRotacao } from "@/hooks/useRotacao";
import { aparecer } from "@/lib/aparecer";
import { comCarro, PERCURSOS } from "@/lib/percurso";

const FRASES = ["Quanto custa, mesmo, um carro usado?", "Quanto vale o carro que quer vender?", "Esse preço é bom ou está caro?", "Até quanto deve pagar por ele?"];
const METODO = [
  { titulo: "Diga-nos que carro é", texto: "Marca, modelo, versão, ano e quilómetros.", pontos: ["O combustível e a caixa são opcionais.", "Não precisa de criar conta."] },
  { titulo: "Procuramos os parecidos", texto: "Só contam carros à venda em Portugal, com ano e quilómetros próximos.", pontos: ["Tiramos os repetidos que reconhecemos.", "Se houver poucos, alargamos a procura."] },
  { titulo: "Mostramos o preço", texto: "Dizemos se é bom, normal ou caro, e em que anúncios nos baseámos.", pontos: ["Pode ver os carros que usámos.", "Com menos de 3 parecidos, não damos preço."] },
];
const DADOS = ["Marca", "Modelo", "Versão", "Ano", "Quilómetros", "Combustível", "Caixa"];
const ESCALA = {
  baixo: { titulo: "Muito barato", texto: "Pode ser uma boa compra ou esconder um problema. Confirme o estado e os documentos." },
  meio: { titulo: "Preço do mercado", texto: "Metade custa menos, metade custa mais." },
  alto: { titulo: "Caro", texto: "Há carros parecidos por menos. Negoceie ou procure outro." },
};
const RECEBE = [
  { titulo: "O preço do mercado", texto: "E a partir de que valor é barato ou caro." },
  { titulo: "Se o preço é bom", texto: "Bom, normal ou caro, se vai comprar." },
  { titulo: "Por quanto anunciar", texto: "E quanto pode receber, se vai vender." },
  { titulo: "As contas do negócio", texto: "Com lucro e IVA, para profissionais." },
  { titulo: "Um relatório de comparação", texto: "Em breve, para guardar ou mostrar." },
];
const NAO_FAZEMOS = [
  { titulo: "Recomendações", texto: "Comparamos. Confirmar e decidir é consigo." },
  { titulo: "Verificar o histórico do carro", texto: "Peça os documentos e uma inspeção." },
  { titulo: "Garantir o valor da venda", texto: "O preço final depende da negociação." },
  { titulo: "Vender ou intermediar", texto: "O negócio é entre si e a outra pessoa." },
  { titulo: "Aconselhamento fiscal", texto: "Confirme o IVA com o seu contabilista." },
];

export default function Inicio() {
  const catalogo = useCatalogo();
  // A marca fica guardada ao fechar, para o título não mudar enquanto a janela desaparece.
  const [marca, setMarca] = useState("");
  const [modelo, setModelo] = useState("");
  const [aberta, setAberta] = useState(false);
  const escolhas = catalogo?.marcas.find((m) => m.nome === marca)?.escolhas ?? [];
  const r = useRotacao(FRASES.length, 7000);
  const { cena, passo } = useCena(METODO.length);
  return (
    <>
      <section className="overflow-hidden bg-marinho text-white">
        <div className="contentor grid items-center gap-10 py-10 md:py-16 lg:grid-cols-2 lg:gap-16 lg:py-24">
          <div>
            <TituloRotativo frases={FRASES} atual={r.atual} anterior={r.anterior} terminar={r.terminar} />
            <p className="mt-4 max-w-prose text-lg text-marinho-texto md:text-xl">Comparamos com os carros parecidos à venda em Portugal, para comprar sem pagar a mais ou vender pelo preço certo.</p>
            <p className="mt-6 min-h-7 text-marinho-texto">{catalogo && <><strong className="font-heading text-xl font-semibold text-sol">{catalogo.total}</strong> anúncios recolhidos para comparar</>}</p>
          </div>
          <div className="relative z-10 rounded-2xl bg-card p-5 text-foreground md:p-7">
            <h2 className="mb-4 text-2xl font-bold tracking-tight">O que quer fazer?</h2>
            <div className="flex flex-col gap-3">
              <CartaoCaminho href="/comprar" icone={<CarFront />} titulo="Quero comprar" texto="Saber se o preço pedido é bom." />
              <CartaoCaminho href="/vender" icone={<Tag />} titulo="Quero vender" texto="Saber por quanto anunciar." />
            </div>
          </div>
        </div>
      </section>

      <section ref={aparecer} className="contentor grid gap-10 overflow-x-clip pt-14 lg:grid-cols-2 lg:gap-16 lg:pt-20">
        <div className="entra entra-esquerda">
          <h2 className="mb-5 flex items-center gap-3 text-2xl font-bold tracking-tight"><User aria-hidden className="size-6 text-primary" />Para particulares</h2>
          <div className="flex flex-col gap-3">
            <CartaoCaminho href="/comprar/particular" icone={<CarFront />} titulo="Vou comprar" texto={PERCURSOS["particular-comprar"].escolha} />
            <CartaoCaminho href="/vender/particular" icone={<Tag />} titulo="Vou vender" texto={PERCURSOS["particular-vender"].escolha} />
          </div>
        </div>
        <div className="entra entra-direita">
          <h2 className="mb-5 flex items-center gap-3 text-2xl font-bold tracking-tight"><Store aria-hidden className="size-6 text-primary" />Para profissionais</h2>
          <div className="flex flex-col gap-3">
            <CartaoCaminho href="/comprar/profissional" icone={<CarFront />} titulo="Vou comprar para revender" texto={PERCURSOS["lojista-comprar"].escolha} />
            <CartaoCaminho href="/vender/profissional" icone={<Tag />} titulo="Vou vender a um cliente" texto={PERCURSOS["lojista-vender"].escolha} />
          </div>
        </div>
      </section>

      <CenaMetodo titulo="Como chegamos ao preço" passos={METODO} dados={DADOS} escala={ESCALA} passo={passo} cena={cena} />

      <section id="o-que-recebe" ref={aparecer} className="overflow-x-clip pt-14 lg:pt-20">
        <div className="contentor">
          <h2 className="mb-6 text-2xl font-bold tracking-tight md:mb-8">O que recebe e o que fica do seu lado</h2>
          <div className="grid gap-6 lg:grid-cols-2">
            <QuadroCarro placa="Fazemos"><ListaPontos titulo="Fica a saber" icone={<CircleCheck className="text-bom" />} pontos={RECEBE} /></QuadroCarro>
            <QuadroCarro placa="Não fazemos" avariado><ListaPontos titulo="O que não fazemos" icone={<CircleX className="text-mau" />} pontos={NAO_FAZEMOS} /></QuadroCarro>
          </div>
        </div>
      </section>
      {catalogo && (
        <section ref={aparecer} className="contentor overflow-x-clip pt-14 lg:pt-20">
          <h2 className="text-2xl font-bold tracking-tight">Carros que já pode consultar</h2>
          <p className="mt-1 mb-5 text-muted-foreground">Escolha a garagem da marca que quer avaliar. A lista cresce à medida que recolhemos mais modelos.</p>
          <ListaMarcas marcas={catalogo.marcas} escolher={(m) => { setMarca(m); setModelo(""); setAberta(true); }} />
          <Janela aberta={aberta} fechar={() => setAberta(false)} titulo={`Quer comprar ou vender um ${marca}?`} texto="O formulário abre já com o carro escolhido.">
            {escolhas.length > 0 && <div className="mb-6"><EscolhaModelo legenda="Que modelo?" opcoes={escolhas} valor={modelo} mudar={setModelo} /></div>}
            <div className="flex flex-col gap-3" onClick={() => setAberta(false)}>
              <CartaoCaminho href={comCarro("/comprar", { marca, modelo })} icone={<CarFront />} titulo="Quero comprar" texto="Saber se o preço pedido é bom." />
              <CartaoCaminho href={comCarro("/vender", { marca, modelo })} icone={<Tag />} titulo="Quero vender" texto="Saber por quanto anunciar." />
            </div>
          </Janela>
        </section>
      )}
    </>
  );
}
