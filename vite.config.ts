import { defineConfig } from 'vite';

let base = '/';

export default defineConfig({
  plugins: [{
    name: 'offline-reader',
    configResolved(config) { base = config.base; },
    generateBundle(_, bundle) {
      const files = Object.keys(bundle).filter(name => /^assets\/(index-|Reader-)/.test(name));
      this.emitFile({type:'asset',fileName:'pdf-assets.json',source:JSON.stringify(Object.keys(bundle)
        .filter(name => /^assets\/(PdfPages-|pdf.worker-)/.test(name)).map(name => base + name))});
      this.emitFile({type:'asset',fileName:'sw.js',source:`
const base = ${JSON.stringify(base)};
const pdfCache = 'study-local-pdf-v1';
const cacheName = ${JSON.stringify('study-reader-' + files.join('_'))};
self.addEventListener('install', event => event.waitUntil(
  caches.open(cacheName).then(cache => cache.addAll(${JSON.stringify([base + 'index.html', ...files.map(name => base + name)])}))
));
self.addEventListener('activate', event => event.waitUntil(Promise.all([
  self.clients.claim(), caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('study-reader-') && key !== cacheName).map(key => caches.delete(key))))
])));
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin || !new URL(request.url).pathname.startsWith(base)) return;
  event.respondWith((async () => {
    if (new URL(request.url).pathname.endsWith('.pdf')) {
      const stored = await (await caches.open(pdfCache)).match(request.url,{ignoreVary:true});
      if (!stored) return fetch(request);
      const range = request.headers.get('Range');
      if (!range) return stored;
      const match = /^bytes=(\\d+)-(\\d*)$/.exec(range);
      if (!match) return fetch(request);
      const file = await stored.blob();
      const start = Number(match[1]);
      const end = match[2] ? Math.min(Number(match[2]),file.size-1) : file.size-1;
      if (start > end) return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+file.size}});
      return new Response(file.slice(start,end+1),{status:206,headers:{
        'Content-Type':'application/pdf','Accept-Ranges':'bytes','Content-Length':String(end-start+1),
        'Content-Range':'bytes '+start+'-'+end+'/'+file.size
      }});
    }
    const cache = await caches.open(cacheName);
    if (request.mode === 'navigate' && /^\\/(library|catalog|settings|reader|notebook|$)/.test(('/' + new URL(request.url).pathname.slice(base.length)))) return await cache.match(base + 'index.html') || fetch(request);
    const cached = await cache.match(request,{ignoreVary:true}) || await (await caches.open(pdfCache)).match(request,{ignoreVary:true});
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok && !request.url.endsWith('.pdf')) await cache.put(request,response.clone());
    return response;
  })());
});
`});
    }
  }]
});
