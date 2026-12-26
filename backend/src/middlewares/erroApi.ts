import type { CodigoErro, DetalheErro, RespostaErro } from '../types/api.types.ts';

/** Erro previsto, com mensagem que pode ser mostrada ao utilizador. */
export class ErroApi extends Error {
  readonly estado: number;
  readonly codigo: CodigoErro;
  readonly campos?: RespostaErro['erro']['campos'];
  readonly detalhe?: DetalheErro;
  constructor(estado: number, codigo: CodigoErro, mensagem: string, campos?: RespostaErro['erro']['campos'], detalhe?: DetalheErro) {
    super(mensagem);
    this.estado = estado; this.codigo = codigo; this.campos = campos; this.detalhe = detalhe;
  }
}

/** Arredonda para cima: quem esperar o que a mensagem diz já pode repetir. */
function daquiA(segundos: number): string {
  const minutos = Math.ceil(segundos / 60), horas = Math.ceil(segundos / 3600);
  if (minutos < 60) return minutos <= 1 ? 'daqui a um minuto' : `daqui a ${minutos} minutos`;
  return horas === 1 ? 'daqui a uma hora' : `daqui a ${horas} horas`;
}

export const demasiadosPedidos = (motivo: string, segundos: number) =>
  new ErroApi(429, 'DEMASIADOS_PEDIDOS', `${motivo} Tente novamente ${daquiA(segundos)}.`, undefined, { tentarEmSegundos: segundos });
