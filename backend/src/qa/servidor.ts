import express from 'express';
import { hoje } from '../config/datas.ts';
import { SITES, simularMercado, type CarroFicticio, type Site } from './gerador.ts';
import { paginaAnuncio, paginaListagem } from './paginas.ts';

/** Imita os três sites na própria máquina, para testar a recolha sem falar com ninguém de fora. */
let cache: { data: string; carros: CarroFicticio[] } | undefined;
function carrosDeHoje() {
  const data = hoje();
  if (cache?.data !== data) for (const dia of simularMercado(data)) cache = dia;
  return cache!.carros;
}

const app = express();
app.get('/robots.txt', (_req, res) => { res.type('text').send('User-agent: *\nAllow: /\n'); });
app.get(['/:site/carros', '/:site/carros-motos-e-barcos/carros'], (req, res, next) => {
  const site = req.params.site as Site;
  if (!SITES.includes(site)) return next();
  res.send(paginaListagem(carrosDeHoje().filter(c => c.site === site), Math.max(1, Number(req.query.page) || 1)));
});
app.get(['/:site/carros/*resto', '/:site/d/anuncio/*resto'], (_req, res) => { res.send(paginaAnuncio()); });
app.listen(3399, '127.0.0.1', erro => {
  if (erro) { console.error(erro.message); process.exit(1); }
  console.log('Sites simulados em http://localhost:3399');
});
