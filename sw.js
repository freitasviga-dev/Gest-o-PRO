/* Parque Sorte Certa · funcionamento offline.
   - Guarda todos os arquivos do parque quando o site é aberto pela primeira vez.
   - Com internet, busca sempre a versão mais nova (assim as mudanças do ajustes.js chegam logo).
   - Sem internet, usa a cópia guardada.
   Se você acrescentar ou trocar arquivos do parque, a VERSAO abaixo muda sozinha quando você sobe o pacote novo. */
const VERSAO = '2.0.0-0a2d218592';
const CACHE = 'parque-' + VERSAO;
const ARQUIVOS = [
  "./",
  "./ajustes.js",
  "./alvo.html",
  "./balao.html",
  "./banqueiro.html",
  "./bingao.html",
  "./bingo.html",
  "./cabo.html",
  "./caracara.html",
  "./corrida.html",
  "./diamantes.html",
  "./dice.html",
  "./duelodados.html",
  "./entrar.html",
  "./foguete.html",
  "./fonte-bitter-700.woff",
  "./fonte-bitter-900.woff",
  "./fonte-fira-400.woff",
  "./fonte-fira-500.woff",
  "./fonte-fira-700.woff",
  "./fruteira.html",
  "./goal.html",
  "./hilo.html",
  "./hotline.html",
  "./icone-192.png",
  "./icone-512.png",
  "./icone-apple.png",
  "./icone-maskable-512.png",
  "./index.html",
  "./joquempo.html",
  "./manifest.webmanifest",
  "./memoria.html",
  "./mines.html",
  "./mira.html",
  "./moeda.html",
  "./oeste.html",
  "./painel.html",
  "./parque.css",
  "./parque.js",
  "./perfil.html",
  "./placar.html",
  "./plinko.html",
  "./ponto.html",
  "./portas.html",
  "./premios.html",
  "./raspadinha.html",
  "./reflexo.html",
  "./regras.html",
  "./roda.html",
  "./roleta.html",
  "./salas.html",
  "./sequencia.html",
  "./tabuleiro.html",
  "./torre.html",
  "./vfoguete.html",
  "./vinte.html",
  "./vroleta.html"
];

self.addEventListener('install', ev => {
  ev.waitUntil(caches.open(CACHE).then(c => Promise.all(ARQUIVOS.map(u =>
    fetch(new Request(u, { cache: 'reload' })).then(r => { if (r.ok) return c.put(u, r); }).catch(() => {})
  ))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', ev => {
  ev.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.indexOf('parque-') === 0 && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const IMUTAVEIS = /\.(woff2?|png|webmanifest)$/i;

function daRede(req, limite) {
  return new Promise((ok, falha) => {
    const t = setTimeout(() => falha(new Error('lento')), limite);
    /* "no-cache" confere com o servidor antes de usar a cópia do navegador: uma mudança no ajustes.js chega na hora */
    let pedido = req; try { if (req.mode !== 'navigate') pedido = new Request(req, { cache: 'no-cache' }); } catch (e) { pedido = req; }
    fetch(pedido).then(r => { clearTimeout(t); ok(r); }, e => { clearTimeout(t); falha(e); });
  });
}

self.addEventListener('fetch', ev => {
  const req = ev.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  ev.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const guardada = () => cache.match(req, { ignoreSearch: true });
    if (IMUTAVEIS.test(url.pathname)) {
      const c = await guardada(); if (c) return c;
      try { const r = await fetch(req); if (r.ok) cache.put(req, r.clone()); return r; } catch (e) { return Response.error(); }
    }
    /* páginas, scripts e estilos: rede primeiro (3 s), cópia guardada se não der */
    try {
      const r = await daRede(req, req.mode === 'navigate' ? 3500 : 6000);
      if (r && r.ok) { cache.put(url.pathname.split('/').pop() ? req : new Request(url.origin + url.pathname + 'index.html'), r.clone()); }
      return r;
    } catch (e) {
      const c = await guardada(); if (c) return c;
      if (req.mode === 'navigate') { const i = await cache.match('index.html'); if (i) return i; }
      return Response.error();
    }
  })());
});
