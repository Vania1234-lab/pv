'use strict';
// Cache exclusivamente de arquivos públicos da instalação. Nenhum dado de aluno,
// login, saldo, questões, mural, painel administrativo ou chamada ao Supabase.
const SCOPE = new URL(self.registration.scope);
const PREFIX = 'pv-game-pwa:' + SCOPE.pathname + ':';
const CACHE = PREFIX + 'v23-banco-da-vila-v23-4-museu-20261229';
const at = path => new URL(path, SCOPE).href;
const STATIC = [
  'pv-museum-v23.js', 'pv-museum-v23.css', 'images/pv-museu-v23.png',
  'pv-bank-v23.js', 'pv-bank-v23.css', 'images/pv-banco-v23.png', 'images/pv-banco-funcionarios-v23.png',
  'pv-cafe-v21.js', 'pv-cafe-v21.css', 'images/pv-cafe-v22.png', 'offline.html', 'termos.html', 'manifest.webmanifest', 'pv-install.js', 'pv-audio.js', 'pv-audio.css', 'pv-school-v11.js', 'pv-school-v11.css', 'pv-commercial.css', 'pv-commercial.js', 'pv-pix-real.js', 'pv-commercial.css?v=14.3', 'pv-commercial.js?v=14.3', 'pv-pix-real.js?v=14.3', 'images/pv-comercial.png',
  'icons/pv-192.png', 'icons/pv-512.png',
  'icons/pv-maskable-512.png', 'icons/apple-touch-icon.png'
].map(at);
const STATIC_SET = new Set(STATIC);
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(STATIC.map(url => new Request(url, {cache: 'reload'})))));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== SCOPE.origin) return;
  const isGame = url.pathname === SCOPE.pathname || url.pathname === new URL('index.html', SCOPE).pathname;
  if (request.mode === 'navigate' && isGame) {
    // Sempre buscar a versão atual do jogo; não guardar HTML de sessões.
    event.respondWith(fetch(request, {cache: 'no-cache'}).catch(async () =>
      (await caches.open(CACHE)).match(at('offline.html')).then(response => response || Response.error())
    ));
    return;
  }
  if (!STATIC_SET.has(url.href)) return;
  event.respondWith((async () => {
    // Rede primeiro para evitar servir ícones ou instruções desatualizados.
    try {
      return await fetch(request);
    } catch {
      return (await (await caches.open(CACHE)).match(request)) || Response.error();
    }
  })());
});
