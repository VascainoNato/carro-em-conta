import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { fontesDoAmbiente } from './fontes.ts';
import { lerAmbiente } from '../config/ambiente.ts';
import { carregarConcelhos } from './concelhos.ts';
import { agente, recolherWeb } from './web.ts';
import { fonteAutorizada, guardar, registarFonte } from './comparar.ts';
import { fontesPorRecolher, pedidosGastos, ultimasRecolhas } from '../models/execucao.model.ts';
import { classificar } from '../config/versoes.ts';
import { marcarRepetidos, reclassificar } from '../models/anuncio.model.ts';
import { refazerCatalogo } from '../models/catalogo.model.ts';
import { refazerZonas } from '../models/zona.model.ts';
import { autorizarFonte } from '../models/fonte.model.ts';
import { criarBoss, prepararFila } from '../fila/fila.ts';
import { hoje } from '../config/datas.ts';
import { lerCsv } from './csv.ts';
import { escolherRecolhas, limitesApi, orcamentoDeHoje } from '../config/orcamento.ts';
import { custoDe, pesquisasApi } from '../config/modelos.ts';
import { chaveApi, nomeFonteApi, PREFIXO, recolherApi } from './thecarapi.ts';
import { mercado } from '../services/mercado.service.ts';

const ambiente = lerAmbiente();
const fontes = fontesDoAmbiente(ambiente);
const obter = (n?: string) => fontes.find(f => f.nome === n) ?? (() => { throw new Error(`Fontes: ${fontes.map(f => f.nome).join(', ')}`); })();

// A TheCarApi só existe com dados reais. Cada pesquisa é uma fonte, para que tirar uma da lista não encerre as outras.
const daApi = ambiente === 'real' ? pesquisasApi.map(p => ({ nome: nomeFonteApi(p), pesquisa: p })) : [];
const obterApi = (n?: string) => daApi.filter(f => n === PREFIXO || f.nome === n);

async function guardarApi(db: pg.Client, lista: typeof daApi) {
  const ultimas = await ultimasRecolhas(db, lista.map(f => f.nome));
  let restantes: number | null = null;
  for (const f of lista) {
    await fonteAutorizada(db, f.nome);
    // Perguntar também gasta um pedido: se já se sabe que não cabe, passa à seguinte.
    const custo = custoDe(f.pesquisa, ultimas.get(f.nome)?.total);
    if (restantes !== null && custo > restantes) { console.log(`${f.nome}: fica para outro dia (custa cerca de ${custo} pedidos e restam ${restantes}).`); continue; }
    const r = await recolherApi(f.pesquisa, { chave: chaveApi() });
    restantes = r.restantes ?? restantes;
    // Sem nada lido não há o que gravar, e o erro não deve parecer um mercado vazio.
    if (r.anuncios.length) console.log(await guardar(db, f.nome, r, hoje()));
    if (!r.completa) { console.error(`${f.nome}: ${r.nota}`); process.exitCode = 1; }
    if (r.semAcesso) return;
  }
}

export async function correr([cmd, ...a]: string[]) {
  const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  try {
    if (cmd === 'bd') {
      await db.query(await readFile(new URL('../../db/schema.sql', import.meta.url), 'utf8'));
      const mudaram = await reclassificar(db, classificar);
      if (mudaram) console.log(`${mudaram} anúncios com o modelo ou a versão acertados.`);
      const boss = await criarBoss(db, 'preparar');
      try { await prepararFila(boss); } finally { await boss.stop({ graceful: false }); }
      await marcarRepetidos(db);
      await refazerCatalogo(db);
      await refazerZonas(db);
      await carregarConcelhos(db);
      for (const f of fontes) await registarFonte(db, f.nome, f.autorizacaoRef);
      for (const f of daApi) await registarFonte(db, f.nome, null);
      console.log('Base de dados pronta.');
    } else if (cmd === 'testar-fonte') { // lê 1 página e mostra o resultado, sem gravar
      const api = obterApi(a[0])[0];
      let r;
      if (api) r = await recolherApi(api.pesquisa, { chave: chaveApi(), maxPaginas: 1 }); // a chave da conta já dá acesso à leitura
      else {
        const f = obter(a[0]);
        await fonteAutorizada(db, f.nome);
        r = await recolherWeb({ ...f, listagens: f.listagens.slice(0, 1) }, { ua: agente(), maxPaginas: 1 });
      }
      console.table(r.anuncios.slice(0, 15), ['idExterno', 'titulo', 'preco', 'ano', 'km', 'combustivel', 'caixa', 'modelo', 'distrito']);
      const falta = (k: 'ano' | 'km' | 'distrito') => r.anuncios.filter(x => (x[k] ?? null) === null).length;
      console.log(`${r.anuncios.length} anúncios; sem ano: ${falta('ano')}; sem km: ${falta('km')}; sem distrito: ${falta('distrito')}. ${r.nota ?? ''}`);
    } else if (cmd === 'autorizar') {
      const api = obterApi(a[0]), ref = a[1]?.trim();
      const nomes = api.length ? api.map(f => f.nome) : [obter(a[0]).nome];
      if (!ref) throw new Error('Uso: npm run autorizar -- piscapisca "referência do documento assinado"');
      if (ambiente === 'real' && /^SIM-/i.test(ref)) throw new Error('Uma referência simulada não autoriza um site real.');
      for (const nome of nomes) {
        if (!await autorizarFonte(db, nome, ref)) throw new Error('Corra "npm run bd" primeiro.');
        console.log(`${nome}: autorização registada.`);
      }
    } else if (cmd === 'recolher') {
      const api = a.length ? a.flatMap(obterApi) : obterApi(PREFIXO);
      if (api.length) try { await guardarApi(db, api); } catch (e) { console.error(PREFIXO, (e as Error).message); process.exitCode = 1; }
      for (const f of a[0] ? (api.length ? [] : [obter(a[0])]) : fontes) try {
        await fonteAutorizada(db, f.nome);
        const data = hoje();
        console.log(await guardar(db, f.nome, await recolherWeb(f, { ua: agente() }), data));
      } catch (e) { console.error(f.nome, e); process.exitCode = 1; }
    } else if (cmd === 'recolher-em-falta') { // usado pelo agendador: só o que está autorizado e ainda não foi recolhido hoje
      const falta = await fontesPorRecolher(db, [...daApi, ...fontes].map(f => f.nome), hoje());
      const nomes = daApi.map(f => f.nome), ultimas = await ultimasRecolhas(db, nomes);
      const orcamento = orcamentoDeHoje(hoje(), await pedidosGastos(db, `${PREFIXO}_`, hoje()), limitesApi());
      const api = escolherRecolhas(daApi.filter(f => falta.includes(f.nome)).map(f => ({ ...f, custo: custoDe(f.pesquisa, ultimas.get(f.nome)?.total), ultima: ultimas.get(f.nome)?.data ?? null })), orcamento);
      if (api.length) await guardarApi(db, api);
      const web = fontes.filter(x => falta.includes(x.nome));
      for (const f of web) console.log(await guardar(db, f.nome, await recolherWeb(f, { ua: agente() }), hoje()));
      return api.length + web.length;
    } else if (cmd === 'importar') {
      const [nome, ficheiro] = a;
      if (!nome || !ficheiro) throw new Error('Uso: npm run importar -- nome-do-stand ficheiro.csv');
      await registarFonte(db, nome, 'Ficheiro entregue pelo próprio stand');
      console.log(await guardar(db, nome, { anuncios: lerCsv(await readFile(ficheiro, 'utf8')), completa: true, nota: null }, hoje()));
    } else if (cmd === 'media') {
      const [marca, modelo, ano] = a;
      if (!marca || !modelo || !ano) throw new Error('Uso: npm run media -- renault clio 2020');
      console.log(await mercado(db, { marca, modelo, ano: Number(ano) }));
    } else throw new Error('Comandos: bd, autorizar, testar-fonte, recolher, recolher-em-falta, importar, media');
  } finally { await db.end(); }
}
if (process.argv[1]?.endsWith('cli.ts')) correr(process.argv.slice(2)).catch(e => { console.error(e.message); process.exit(1); });
