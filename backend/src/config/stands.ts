/** Quantas lojas recebem cada pedido de um particular, e até que distância, em linha reta entre concelhos. */
export const STANDS_POR_PEDIDO = 3, STANDS_KM = 100;
/** A mesma pessoa e o mesmo modelo não voltam a chegar à mesma loja antes disto. */
export const STANDS_DIAS_REPETIR = 7;
/** Contando cada loja. */
export const STANDS_POR_DIA = 15;
/** Depois disto, o registo do pedido é apagado. O aviso da loja também só dura 90 dias. */
export const STANDS_DIAS = 90;
/** Um carro da garagem da loja é semelhante até esta diferença de anos. Os km seguem margemKm, como nas consultas. */
export const STANDS_ANOS = 2;
