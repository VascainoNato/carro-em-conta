"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useState } from "react";
import { z } from "zod";
import { formatarData, formatarValor } from "@/lib/formatar";
import { ErroHttp } from "@/lib/http";
import { escreverEuros } from "@/lib/mascara";
import { CAMINHOS, INTERVALO, precoDaProposta, textoPreco } from "@/lib/preco";
import { regras, validar, type Erros } from "@/lib/regras";
import { criarProposta, desativarProposta, obterPropostas } from "@/services/processo.service";
import { useAcoes, useFormulario } from "@/stores/formulario.store";
import { abrirJanelaProposta, useQuadroStore } from "@/stores/quadro.store";
import type { CampoFormulario, CampoIntervalo, CampoOpcoes, CampoTexto } from "@/types/ecra.types";
import type { PedidoProposta, Proposta } from "@/types/proposta.types";
import { usePedido } from "./useAtender";
import { usePrecoVisto } from "./usePrecoVisto";
import { mensagemDe } from "./useCodigo";
import { chaveProcessos } from "./useColunas";
import { useConta } from "./useConta";
import { montarConsulta } from "./useConsultas";
import { acertarProcessos, useDetalhe } from "./useProcesso";

const chavePropostas = (contaId: string | undefined, id: string) => [...chaveProcessos(contaId), "propostas", id];
const urlDe = (codigo: string) => `${window.location.origin}/proposta/${codigo}`;
function useCopiar() {
  const [copiado, setCopiado] = useState<string | null>(null);
  return { copiado, copiar: (codigo: string) => void navigator.clipboard?.writeText(urlDe(codigo)).then(() => setCopiado(codigo), () => {}) };
}

function detalheDe(p: Proposta): string {
  const ate = formatarData(p.validaAte), estado = { valida: `Válida até ${ate}`, expirada: `Fora da validade desde ${ate}`, desativada: "Desativada" }[p.estado];
  return [estado, p.email && (p.enviadaEm ? `Enviada para ${p.email}` : p.estado === "valida" ? `A enviar para ${p.email}` : null)].filter(Boolean).join(" · ");
}

export function usePropostas(id: string) {
  const cliente = useQueryClient(), contaId = useConta().conta?.id, chave = chavePropostas(contaId, id), copia = useCopiar();
  const { data, error } = useQuery({ queryKey: chave, queryFn: ({ signal }) => obterPropostas(id, signal), enabled: contaId !== undefined, retry: false, meta: { discreto: true } });
  const fim = useMutation({ mutationFn: (proposta: string) => desativarProposta(id, proposta), meta: { discreto: true }, onSuccess: (lista) => cliente.setQueryData(chave, lista) });
  return {
    ...copia, propostas: (data ?? []).map((p) => ({ id: p.id, codigo: p.codigo, cliente: p.cliente, preco: precoDaProposta(p), detalhe: detalheDe(p), aberta: p.estado !== "desativada" })),
    erro: fim.error ? "Não foi possível desativar a proposta. Tente novamente." : error ? "Não foi possível ver as propostas." : null,
    aDesativar: fim.isPending ? fim.variables : null, desativar: (proposta: string) => { if (!fim.isPending) fim.mutate(proposta); },
  };
}

interface Escrito { cliente: string; precoEm: string; precoDe: string; preco: string; dias: string; mensagem: string; email: string }
const VAZIO: Escrito = { cliente: "", precoEm: "certo", precoDe: "", preco: "", dias: "7", mensagem: "", email: "" }, SEM_ERROS: Erros<Escrito> = {};
const DIAS = ["3", "7", "15", "30"].map((valor) => ({ valor, rotulo: `${valor} dias` }));
const ESQUEMA = z.object({
  cliente: regras.texto(1, 80, "Indique o nome do cliente."), preco: regras.preco("Indique o preço."), dias: z.string().transform(Number), mensagem: regras.textoOpcional(1000).transform((t) => t || null),
  email: z.string().trim().transform((t) => t || null).pipe(z.email("Indique o email completo, por exemplo nome@exemplo.pt.").nullable()),
});

/** O preço certo ou os dois do intervalo, com as regras do preço que o gerente aprova. */
function lerEscrito(v: Escrito): { dados: PedidoProposta | null; erros: Erros<Escrito> } {
  const intervalo = v.precoEm === "intervalo", r = validar(ESQUEMA, v), i = intervalo ? validar(INTERVALO, { precoDe: v.precoDe, precoAte: v.preco }) : null, erros = { ...r.erros, ...(i && { preco: i.erros.precoAte, precoDe: i.erros.precoDe }) };
  if (!r.dados || (i && !i.dados)) return { dados: null, erros };
  return { dados: { ...r.dados, precoDe: i?.dados?.precoDe ?? null }, erros };
}
/** O que a loja diz ao cliente, se não escrever outra coisa. */
const mensagemPadrao = (nome: string) => `Olá, ${nome.split(" ")[0]}! Enviamos-lhe a nossa proposta. Estamos disponíveis para responder às suas perguntas.`;

export function useJanelaProposta(id: string) {
  const aberta = useQuadroStore((s) => s.proposta === id), { data } = useDetalhe(id), contacto = usePedido(data?.pedido ?? null).data?.contacto ?? null, cliente = useQueryClient(), contaId = useConta().conta?.id, { copiado, copiar } = useCopiar();
  const { loja, escrito, erros, setEscrito, setErros, falhar, limpar } = useFormulario(VAZIO, SEM_ERROS);
  const { mutate, data: lista, isPending, error, reset } = useMutation({
    mutationFn: (p: PedidoProposta) => criarProposta(id, p), meta: { discreto: true },
    onSuccess: (propostas) => { cliente.setQueryData(chavePropostas(contaId, id), propostas); acertarProcessos(cliente, contaId); },
    // Entretanto pode ter mudado o estado, ou o máximo aprovado.
    onError: () => acertarProcessos(cliente, contaId),
  });
  const consulta = data?.consulta, { maximo = null, minimo = null, aprovado = null } = data?.proposta ?? {}, venda = data?.proposta.operacao === "vender", outras = !!data?.proposta.outrasContas, intervalo = escrito.precoEm === "intervalo";
  // Ao vender, o preço a anunciar é o ponto de partida. Ao comprar, só o preço por onde começar, se foi aprovado: o máximo é da loja e fica na ajuda.
  const comecar = useEffectEvent(() => { limpar(); reset(); const inicio = outras ? null : venda ? consulta && "valor" in consulta ? consulta.valor : null : aprovado?.de ?? null; if (inicio || contacto) setEscrito({ ...VAZIO, preco: escreverEuros(inicio), ...(contacto && { cliente: contacto.nome, email: contacto.email, mensagem: mensagemPadrao(contacto.nome) }) }); });
  // Num pedido de cliente, o nome e o email já se sabem.
  useEffect(() => { if (aberta) comecar(); }, [aberta, contacto?.email]);
  function submeter() {
    if (isPending) return;
    const { dados, erros: e } = lerEscrito(escrito);
    if (!dados) return falhar(e);
    if (maximo !== null && dados.preco > maximo) return falhar({ preco: `O máximo aprovado é ${formatarValor(maximo)}.` });
    if (minimo !== null && (dados.precoDe ?? dados.preco) < minimo) return falhar({ [intervalo ? "precoDe" : "preco"]: `O mínimo aprovado é ${formatarValor(minimo)}.` });
    mutate(dados);
  }
  useAcoes(loja, { alterar: (campo, valor) => { if (error) reset(); setEscrito((v) => ({ ...v, [campo]: valor })); setErros((e) => ({ ...e, [campo]: undefined })); }, avancar: submeter });
  const daApi: Erros<Escrito> = error instanceof ErroHttp ? Object.fromEntries(error.campos.map((c) => [c.campo, c.mensagem])) : {}, erroDe = (c: keyof Escrito) => erros[c] ?? daApi[c];
  const ler = (t: string) => regras.preco("").safeParse(t).data ?? null, ate = ler(escrito.preco), de = intervalo ? ler(escrito.precoDe) : ate, completo = ate !== null && de !== null && (!intervalo || de < ate);
  const precos = usePrecoVisto(aberta ? id : null, data?.processo.versao, completo ? { de: intervalo ? de : null, ate } : null, null, true);
  // Do outro lado do intervalo, o negócio é melhor para a loja: diz-se, e a proposta segue.
  const fora = !aprovado || !completo ? null : !venda && aprovado.de !== null && de < aprovado.de ? "Este preço está abaixo do intervalo aprovado." : venda && ate > aprovado.ate ? "Este preço está acima do que foi aprovado para anunciar." : null;
  const limite = outras ? venda ? "O preço a que vende ao cliente. As contas desta consulta dão outro valor: o máximo a pagar para ter o veículo." : "O preço a que compra ao cliente. As contas desta consulta são de venda e não dão um limite." : !aprovado ? undefined : aprovado.de !== null ? `Aprovado: ${textoPreco(aprovado)}. O cliente não vê este intervalo.` : maximo !== null ? `Máximo aprovado: ${formatarValor(maximo)}. O cliente não vê este valor.` : undefined;
  const ajuda = [limite, fora].filter(Boolean).join(" ") || undefined, euros = (c: "precoDe" | "preco", rotulo: string): CampoFormulario => ({ id: c, rotulo, valor: escrito[c], mascara: "euros", erro: erroDe(c) });
  const campos: (CampoIntervalo | CampoTexto | CampoFormulario | CampoOpcoes)[] = [
    { id: "cliente", rotulo: "Nome do cliente", valor: escrito.cliente, erro: erroDe("cliente"), autoComplete: "off" },
    { id: "precoEm", legenda: "Como quer indicar o preço", valor: escrito.precoEm, botoes: CAMINHOS.slice(1) },
    intervalo ? { id: "intervalo", tipo: "preco", rotulo: "Intervalo de preço", caixa: null, marcado: true, exato: null, limites: [euros("precoDe", "De"), euros("preco", "Até")], ajuda } : { ...euros("preco", "Preço"), ajuda },
    { id: "dias", legenda: "Validade", valor: escrito.dias, botoes: DIAS },
    { id: "mensagem", rotulo: "Mensagem (opcional)", valor: escrito.mensagem, area: true, erro: erroDe("mensagem"), ajuda: contacto ? "O cliente lê-a com a proposta. Se quiser falar com o stand, é também a primeira mensagem do chat." : undefined },
    { id: "email", rotulo: "Email do cliente (opcional)", tipo: "email", valor: escrito.email, erro: erroDe("email"), autoComplete: "off", ajuda: "Se o indicar, enviamos a proposta com o PDF. O email é apagado 90 dias depois do fim da validade." },
  ];
  const nova = lista?.[0];
  return {
    aberta, loja, /** Até ao preço, para o que ele dá à loja se ver logo a seguir. */ campos: campos.slice(0, 3), resto: campos.slice(3), precos, /** De que contas sai o lucro. */ nota: outras && venda && consulta && "valor" in consulta && consulta.valor ? `Só para a loja, se pagar ${formatarValor(consulta.valor)} pelo veículo, o máximo das contas:` : "Só para a loja:", submeter, aEnviar: isPending, comEmail: escrito.email.trim() !== "", fechar: () => abrirJanelaProposta(null), erro: Object.keys(daApi).length ? null : mensagemDe(error),
    carro: consulta ? montarConsulta(consulta, new Date()).titulo : "A carregar a consulta…",
    criada: nova ? { url: urlDe(nova.codigo), copiado: copiado === nova.codigo, copiar: () => copiar(nova.codigo), texto: nova.email ? `A proposta segue por email para ${nova.email}. Também pode partilhar o link.` : "Ainda não foi enviada. Copie o link e envie-o ao cliente." } : null,
  };
}
