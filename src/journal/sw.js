// Cache only application files. Session credentials and reports never go in Cache Storage.
const storeName='rb-shell-BUILDID'
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(storeName)
 await c.addAll(SHELLFILES)
 await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith('rb-shell-')&&k!==storeName)await caches.delete(k)
 await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url)
 if(u.origin!==location.origin||u.pathname.startsWith('/api/')||e.request.method!=='GET')return
 e.respondWith((async()=>{
  const c=await caches.open(storeName)
  return (await c.match(u.pathname,{ignoreSearch:true}))||fetch(e.request)
 })())
})
