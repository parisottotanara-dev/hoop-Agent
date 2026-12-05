// Prepara map_data.js: contorni dei paesi (mondo) e degli Stati americani, già proiettati e semplificati.
// Dati: world-atlas (Natural Earth, pubblico dominio) e us-atlas (US Census, pubblico dominio), licenza ISC.
// Uso: in una cartella con  npm install world-atlas@2.0.2 us-atlas@3.0.1 topojson-client@3.1.0 topojson-simplify@3.0.3 d3-geo@3.1.1
//      node /percorso/tools/build_map.mjs /percorso/del/gioco/map_data.js
import { createRequire } from 'module';
import { writeFileSync } from 'fs';
const require = createRequire(process.cwd() + '/');
const topo = require('topojson-client'), simp = require('topojson-simplify');
const d3 = await import(require.resolve('d3-geo'));
const out = process.argv[2] || 'map_data.js';

// codici a tre lettere dei paesi che servono al gioco (nazionalità e campionati)
const ISO = { 840: 'USA', 124: 'CAN', 250: 'FRA', 36: 'AUS', 688: 'SRB', 724: 'ESP', 276: 'DEU', 566: 'NGA', 686: 'SEN', 380: 'ITA',
  300: 'GRC', 440: 'LTU', 792: 'TUR', 705: 'SVN', 120: 'CMR', 76: 'BRA', 32: 'ARG', 826: 'GBR', 428: 'LVA', 499: 'MNE', 376: 'ISR',
  246: 'FIN', 214: 'DOM' };

// mondo
const w0 = require('world-atlas/countries-110m.json');
const wFine = simp.simplify(simp.presimplify(JSON.parse(JSON.stringify(w0))), 0.02);
const wCoarse = simp.simplify(simp.presimplify(JSON.parse(JSON.stringify(w0))), 0.2);
const feats = topo.feature(wFine, wFine.objects.countries).features.filter(f => f.id !== '010');
const coarseFeats = Object.fromEntries(topo.feature(wCoarse, wCoarse.objects.countries).features.map(f => [f.id, f]));
const W = 1000, H = 560;
const proj = d3.geoNaturalEarth1().rotate([-10, 0]).fitExtent([[4, 4], [W - 4, H - 4]], { type: 'FeatureCollection', features: feats });
// l'Europa si ingrandisce di più: lì un decimale, altrove numeri interi e niente isolette minuscole
const fine = d3.geoPath(proj).digits(1), coarse = d3.geoPath(proj).digits(0);
const inEurope = f => { const [lo, la] = d3.geoCentroid(f); return lo > -25 && lo < 45 && la > 33 && la < 72; };
const dropTiny = f => {
  if (f.geometry.type !== 'MultiPolygon') return f;
  const polys = f.geometry.coordinates.filter(pl => coarse.area({ type: 'Polygon', coordinates: pl }) > 6);
  return { ...f, geometry: { type: 'MultiPolygon', coordinates: polys.length ? polys : f.geometry.coordinates } };
};
const world = feats.map(f => [ISO[+f.id] || '', inEurope(f) ? fine(f) : coarse(dropTiny(coarseFeats[f.id] || f))]).filter(x => x[1]);

// Stati americani (proiezione Albers già fatta, 975 x 610)
let u = require('us-atlas/states-albers-10m.json');
u = simp.simplify(simp.presimplify(u), 4);
const sp = d3.geoPath().digits(0);
const states = topo.feature(u, u.objects.states).features.map(f => [f.properties.name, sp(f), ...sp.centroid(f).map(Math.round)]);
// dove mettere il bollino di ogni paese: al centro del suo pezzo più grande
const lbl = {};
for (const f of feats) {
  const k = ISO[+f.id]; if (!k) continue;
  let g = f.geometry;
  if (g.type === 'MultiPolygon') { const big = g.coordinates.map(c => ({ type: 'Polygon', coordinates: c })).sort((a, b) => d3.geoArea(b) - d3.geoArea(a))[0]; g = big; }
  lbl[k] = proj(d3.geoCentroid(g)).map(v => Math.round(v * 10) / 10);
}
lbl.USA = proj([-98.5, 39.5]).map(v => Math.round(v * 10) / 10); lbl.CAN = proj([-100, 56]).map(v => Math.round(v * 10) / 10);

// punto di una città (longitudine, latitudine) sulla mappa del mondo
const pt = (lon, lat) => proj([lon, lat]).map(v => Math.round(v * 10) / 10);
const CITIES = {
  Madrid: [-3.7, 40.4], Barcellona: [2.17, 41.39], Vitoria: [-2.67, 42.85], Valencia: [-0.38, 39.47], Malaga: [-4.42, 36.72],
  'Las Palmas': [-15.43, 28.12], Badalona: [2.25, 41.45], Tenerife: [-16.25, 28.46], Bilbao: [-2.93, 43.26], Manresa: [1.83, 41.73],
  Saragozza: [-0.89, 41.65], Girona: [2.82, 41.98],
  Milano: [9.19, 45.46], Bologna: [11.34, 44.49], Venezia: [12.33, 45.44], Brescia: [10.21, 45.54], Tortona: [8.86, 44.9],
  Trento: [11.12, 46.07], Sassari: [8.56, 40.73], 'Reggio Emilia': [10.63, 44.7], Trieste: [13.77, 45.65], Napoli: [14.27, 40.85],
  Treviso: [12.24, 45.67], 'Cantù': [9.13, 45.74],
  Monaco: [7.42, 43.74], Lione: [4.83, 45.76], Parigi: [2.35, 48.86], Strasburgo: [7.75, 48.58], 'Le Mans': [0.2, 48.0],
  Cholet: [-0.88, 47.06], 'Bourg-en-Bresse': [5.23, 46.2], Nanterre: [2.2, 48.89], Limoges: [1.26, 45.83], Digione: [5.04, 47.32],
  Pau: [-0.37, 43.3], 'Saint-Quentin': [3.29, 49.85],
  Istanbul: [28.98, 41.01], Ankara: [32.85, 39.93], Bursa: [29.06, 40.19], Smirne: [27.14, 38.42], 'Aliağa': [26.97, 38.8],
  Trebisonda: [39.72, 41.0],
  Atene: [23.73, 37.98], Pireo: [23.65, 37.94], Salonicco: [22.94, 40.64], Patrasso: [21.73, 38.25], Rodi: [28.22, 36.43],
  Lavrio: [24.05, 37.71], Karditsa: [21.92, 39.36],
  Toronto: [-79.38, 43.65],
};
const cities = Object.fromEntries(Object.entries(CITIES).map(([k, [lo, la]]) => [k, pt(lo, la)]));

const js = `/* Hoop Agent — contorni per la Mappa dei clienti. File generato da tools/build_map.mjs, non modificarlo a mano.
   Mondo: Natural Earth 1:110m (pubblico dominio). Stati Uniti: US Census (pubblico dominio). */
'use strict';
const MAP_W = ${W}, MAP_H = ${H}, US_W = 975, US_H = 610;
const MAP_WORLD = ${JSON.stringify(world)};
const MAP_US = ${JSON.stringify(states)};
const MAP_CITY = ${JSON.stringify(cities)};
const MAP_LBL = ${JSON.stringify(lbl)};
`;
writeFileSync(out, js);
console.log('scritto', out, Math.round(js.length / 1024), 'KB', world.length, 'paesi', states.length, 'Stati');
