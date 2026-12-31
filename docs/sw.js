const prefix='vector-ege:'+self.registration.scope+':';
const version=prefix+'5ccc280db778444a';
const local=path=>new URL(path,self.registration.scope).href;
const assets=['index.html','app.js','style.css','manifest.webmanifest','icon-192.png','icon-512.png','pdf.min.js','pdf.worker.min.js','pdf-license.txt'].map(local);
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(version);
  await cache.addAll(assets.map(url=>new Request(url,{cache:'reload'})));
  // Новые открытия сразу используют полную сборку. Текущие занятия не перезагружаем.
  await self.skipWaiting();
 })());
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith(prefix)&&name!==version)await caches.delete(name);
  await self.clients.claim();
 })());
});
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET')return;
 const url=new URL(event.request.url);url.search='';url.hash='';
 const key=url.href===local('./')?local('index.html'):url.href;
 if(!assets.includes(key))return;
 event.respondWith(caches.open(version).then(cache=>cache.match(key)).then(hit=>hit||fetch(event.request)));
});
