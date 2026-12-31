/* Race Intelligence 245 V5.0.0. Cache local public assets only; never cache map tiles. */
const CACHE="race245-v5.0.0";
const ROOT=new URL(self.registration.scope);
const local=p=>new URL(p,ROOT).href;
const shell=["./","index.html","styles.css?v=5.0.0","app.js?v=5.0.0","intel.js?v=5.0.0","live.js?v=5.0.0","performance.js?v=5.0.0","hilux-capa.webp?v=5.0.0","manifest.webmanifest","icon-192.png","icon-512.png","hilux-frente.webp?v=5.0.0","hilux-traseira.webp?v=5.0.0","hilux-frontal.webp?v=5.0.0","hilux-dunas.webp?v=5.0.0"].map(local);
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(c=>c.addAll(shell)).then(()=>self.skipWaiting())));
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("race245-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",event=>{
 const request=event.request,u=new URL(request.url);
 if(request.method!=="GET"||u.origin!==ROOT.origin||!u.href.startsWith(ROOT.href))return;
 const isData=u.pathname===new URL("data/snapshot.json",ROOT).pathname;
 const isPage=request.mode==="navigate";
 const key=isData?local("data/snapshot.json"):isPage?local("index.html"):request;
 if(!isData&&!isPage&&!shell.includes(u.href))return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  try{
   const response=await fetch(request,{cache:"no-store"});
   if(response.ok){await cache.put(key,response.clone());return response}
   throw Error("HTTP "+response.status);
  }catch(e){
   const saved=await cache.match(key);
   if(saved&&isData){const headers=new Headers(saved.headers);headers.set("X-RI-Offline","1");return new Response(await saved.blob(),{status:200,headers})}
   return saved||new Response("Sem ligação. Volta a tentar quando estiver online.",{status:503,headers:{"Content-Type":"text/plain; charset=utf-8"}});
  }
 })());
});
