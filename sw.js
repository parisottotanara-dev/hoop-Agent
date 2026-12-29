/* Hoop Agent — service worker: rende il gioco installabile e giocabile anche offline.
   Strategia "prima la rete": con internet si usano sempre i file aggiornati,
   senza internet si gioca con la copia salvata sul telefono. */
'use strict';

const CACHE = 'hoop-agent-v135';
const APP = [
  './', './index.html', './style.css', './manifest.webmanifest',
  './names.js', './nations.js', './events.js', './events_extra.js', './traits.js', './tuning.js', './records_data.js', './art.js', './map_data.js', './president.js', './club_staff.js', './trades.js', './club_life.js', './allstar.js', './game.js',
  './fonts/barlow-condensed-latin-800-italic.woff2', './fonts/barlow-condensed-latin-700-normal.woff2', './fonts/barlow-latin-500-normal.woff2', './fonts/barlow-latin-700-normal.woff2',
  './img/hero/afro.webp', './img/hero/buzz.webp', './img/hero/chain.webp', './img/hero/cornrows.webp', './img/hero/canestro.webp', './img/hero/corpo.webp', './img/hero/divisa.webp', './img/hero/dreads.webp', './img/hero/full.webp', './img/hero/goatee.webp', './img/hero/goggles.webp', './img/hero/headband.webp', './img/hero/long.webp', './img/hero/longbeard.webp', './img/hero/mask.webp', './img/hero/mohawk.webp', './img/hero/mustache.webp', './img/hero/palla.webp', './img/hero/short.webp', './img/hero/stubble.webp', './img/hero/sun.webp', './img/hero/tatarm.webp', './img/hero/tatface.webp', './img/hero/wavy.webp',
  './icons/icon.svg', './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-512-maskable.png',
  // la voce di Coach Gigi nel tutorial e nelle missioni
  './voice/t1.mp3', './voice/t2.mp3', './voice/t3.mp3', './voice/t4.mp3', './voice/t5.mp3', './voice/t6.mp3', './voice/t7.mp3', './voice/first1.mp3', './voice/first2.mp3', './voice/first3.mp3', './voice/first4.mp3', './voice/first5.mp3', './voice/first6.mp3', './voice/first7.mp3', './voice/first8.mp3', './voice/team1.mp3', './voice/team2.mp3', './voice/team3.mp3', './voice/team4.mp3', './voice/team5.mp3', './voice/team6.mp3', './voice/team7.mp3', './voice/team8.mp3', './voice/team9.mp3',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(APP.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  const font = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (url.origin !== location.origin && !font) return;
  e.respondWith(
    // cache: 'no-cache' chiede sempre al sito se il file è cambiato (niente copie vecchie di 10 minuti)
    fetch(font ? e.request : e.request.url, font ? undefined : { cache: 'no-cache', credentials: 'same-origin' }).then(res => {
      if (res && (res.ok || res.type === 'opaque')) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
      }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('./index.html')))
  );
});
