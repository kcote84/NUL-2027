const version='nul-2027-4'
const local=['./','./index.html','./app.webmanifest','./style.css','./assets/body.woff2','./assets/display.woff2','./assets/duel.webp','./assets/embleme.png','./assets/icone.png','./src/teams.js','./src/rules.js','./src/score.js','./src/game.js','./src/render.js','./src/ui.js','./src/main.js']
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(
  local.map(path=>new Request(path,{cache:'reload'}))
)).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const key of await caches.keys())if(key!==version&&key.startsWith('nul-2027-'))await caches.delete(key)
  await self.clients.claim()
})()))
const paths=new Set(local.map(v=>new URL(v,self.registration.scope).href))
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return
  const url=new URL(event.request.url)
  url.search=''
  if(!paths.has(url.href))return
  event.respondWith(caches.open(version).then(async c=>(await c.match(url.href))||fetch(event.request)))
})
