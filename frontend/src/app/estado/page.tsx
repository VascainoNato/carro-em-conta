"use client";

import { ListaEstado } from "@/components/base/ListaEstado";
import { TituloPagina } from "@/components/ecras/TituloPagina";
import { useHealth } from "@/hooks/useHealth";

export default function Pagina() {
  const { servicos, fontes } = useHealth();
  return (
    <>
      <TituloPagina titulo="Estado do serviço" texto="Ligações e data da última recolha de cada fonte." />
      <div className="contentor grid items-start gap-6 pt-8 md:grid-cols-2">
        <ListaEstado titulo="Serviços" itens={servicos} />
        {fontes.length > 0 && <ListaEstado titulo="Fontes de dados" itens={fontes} />}
      </div>
    </>
  );
}
