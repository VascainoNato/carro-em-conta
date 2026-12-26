import { comParametros, enviar, ErroHttp, pedir } from "@/lib/http";
import type { PedidoRecuperacao } from "@/types/recuperacao.types";
import type { AlteracaoConta, Concelho, Conta, Disponibilidade, MoradaPostal, NovaConta, NovoStand, PedidoCodigo } from "@/types/conta.types";

/** A conta de quem tem sessão aberta, ou null. */
export const obterConta = (signal?: AbortSignal) =>
  pedir<Conta>("/conta", { signal }).catch((e: unknown) => {
    if (e instanceof ErroHttp && e.codigo === "SEM_SESSAO") return null;
    throw e;
  });
export const obterConcelhos = (signal?: AbortSignal) => pedir<Concelho[]>("/concelhos", { signal });
export const procurarCodigoPostal = (codigo: string) => pedir<MoradaPostal>(comParametros("/codigos-postais", { codigo }));
/** O email vai no corpo para não ficar nos registos do servidor. Devolve null enquanto a API não tiver esta verificação. */
export const verificarConta = (dados: { email: string; nif?: string }) =>
  enviar<Disponibilidade>("/contas/disponibilidade", dados).catch((e: unknown) => {
    if (e instanceof ErroHttp && e.codigo === "NAO_ENCONTRADO") return null;
    throw e;
  });
export const criarConta = (conta: NovaConta) => enviar<PedidoCodigo>("/contas", conta);
export const pedirCodigo = (email: string) => enviar<PedidoCodigo>("/sessoes/codigos", { email });
/** Segue para uma pessoa decidir. A resposta é igual, exista ou não a conta. */
export const pedirRecuperacao = (pedido: PedidoRecuperacao) => enviar<null>("/contas/recuperacoes", pedido);
export const abrirSessao = (entradaId: string, codigo: string) => enviar<Conta>("/sessoes", { entradaId, codigo });
export const entrarComSenha = (dados: { email: string; senha: string }) => enviar<Conta>("/sessoes/senha", dados);
/** Fecha as outras sessões. A atual só não é precisa em contas sem palavra-passe, ou logo depois de entrar com um código. */
export const definirSenha = (dados: { senha: string; atual?: string }) => enviar<Conta>("/conta/senha", dados, undefined, "PUT");
export const passarALojista = (stand: NovoStand) => enviar<Conta>("/conta/tipo", { tipo: "lojista", ...stand }, undefined, "PUT");
/** Apaga o nome do stand e o NIF, e fecha a loja. Com vendedores, a API só o faz com "fecharLoja". */
export const passarAParticular = (fecharLoja = false) => enviar<Conta>("/conta/tipo", { tipo: "particular", ...(fecharLoja && { fecharLoja }) }, undefined, "PUT");
export const alterarConta = (dados: AlteracaoConta) => enviar<Conta>("/conta", dados, undefined, "PATCH");
export const fecharSessao = () => pedir<null>("/sessoes/atual", { method: "DELETE" });
