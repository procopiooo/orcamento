/**
 * Permite abrir o app instalado sem internet.
 * Com conexão, busca sempre a versão mais nova; a cópia guardada só é usada
 * quando a rede falha ou demora demais.
 */
const CACHE = 'prezzoto-v1';
const ESPERA_MAXIMA = 5000;
const ARQUIVOS = [
  './',
  './style.css',
  './script.js',
  './imagens.js',
  './manifest.webmanifest',
  './vendor/tailwind.css',
  './vendor/html2pdf.bundle.min.js',
  './vendor/fontes/inter-latin.woff2',
  './vendor/fontes/montserrat-latin.woff2',
  './imagem/logo-web.png',
  './imagem/icones/icone-192.png'
];

self.addEventListener('install', (evento) => {
  self.skipWaiting();
  evento.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ARQUIVOS)));
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n.startsWith('prezzoto-') && n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (evento) => {
  const { request } = evento;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;

  const rede = fetch(request).then(async (resposta) => {
    if (resposta.ok) {
      const cache = await caches.open(CACHE);
      await cache.put(request, resposta.clone());
    }
    return resposta;
  });
  evento.waitUntil(rede.catch(() => {}));

  const guardado = () => caches.match(request, { ignoreSearch: true });
  const demora = new Promise((pronto) => setTimeout(pronto, ESPERA_MAXIMA)).then(guardado);

  evento.respondWith(
    Promise.race([rede, demora.then((copia) => copia || rede)]).catch(async (erro) => {
      const copia = await guardado();
      if (copia) return copia;
      throw erro;
    })
  );
});
