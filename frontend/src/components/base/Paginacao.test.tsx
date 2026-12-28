import { fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import type { PorPagina } from "@/lib/paginas";
import { HABITUAL, irParaPagina, mostrarPorPagina, usePaginacaoStore } from "@/stores/paginacao.store";
import { Paginacao } from "@/components/base/Paginacao";

function Lista({ total, comeca = 1 }: { total: number; comeca?: number }) {
  const [pagina, mudarPagina] = useState(comeca), [porPagina, setPorPagina] = useState<PorPagina>(20);
  return <Paginacao nome="consultas" pagina={pagina} paginas={Math.ceil(total / porPagina)} total={total} porPagina={porPagina} mudarPagina={mudarPagina} mudarPorPagina={(n) => { setPorPagina(n); mudarPagina(1); }} />;
}
const estado = () => screen.getByRole("status").textContent, atual = () => within(screen.getByRole("navigation")).getByRole("button", { current: "page" }).getAttribute("aria-label");

test("muda de página pelos números e pelos botões, e diz onde se está", () => {
  render(<Lista total={278} />);
  expect([estado(), atual()]).toEqual(["1 a 20 de 278", "Página 1"]); expect(screen.getByRole("button", { name: "Anterior" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Página 14" }));
  expect([estado(), atual()]).toEqual(["261 a 278 de 278", "Página 14"]); expect(screen.getByRole("button", { name: "Seguinte" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Anterior" }));
  expect(atual()).toBe("Página 13");
});
test("a quantidade escolhe-se no semáforo, com três luzes, e volta à primeira página", () => {
  render(<Lista total={278} comeca={5} />); const sinais = within(screen.getByRole("group", { name: "Itens por página" }));
  expect(sinais.getAllByRole("radio").map((r) => r.getAttribute("aria-label"))).toEqual(["10 por página", "20 por página", "50 por página"]);
  fireEvent.click(sinais.getByRole("radio", { name: "50 por página" }));
  expect([estado(), atual()]).toEqual(["1 a 50 de 278", "Página 1"]); expect(sinais.getByRole("radio", { name: "50 por página" })).toBeChecked();
});
test("com uma só página não há por onde mudar, e uma lista curta não mostra nada", () => {
  const { container, rerender } = render(<Lista total={12} />);
  expect(screen.queryByRole("navigation")).toBeNull(); expect(estado()).toBe("1 a 12 de 12");
  rerender(<Lista total={10} />); expect(container).toBeEmptyDOMElement();
});
test("a quantidade fica guardada no navegador, a página não, e o que lá estiver estragado é ignorado", async () => {
  mostrarPorPagina("links", 50); irParaPagina("links", "", 3);
  expect(JSON.parse(localStorage.getItem("tabelauto-listas")!).state).toEqual({ porPagina: { links: 50 } });
  localStorage.setItem("tabelauto-listas", JSON.stringify({ state: { porPagina: { links: 50, consultas: 100, loja: 7, outra: 10 } }, version: 1 }));
  await usePaginacaoStore.persist.rehydrate();
  expect([usePaginacaoStore.getState().porPagina, HABITUAL.loja]).toEqual([{ links: 50 }, 20]);
});
