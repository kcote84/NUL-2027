const version='nul-2027-10'
const local=['./','./index.html','./app.webmanifest','./style.css','./assets/body.woff2','./assets/display.woff2','./assets/duel.webp','./assets/embleme.png','./assets/icone.png','./assets/icone-192.png','./src/teams.js','./src/rules.js','./src/score.js','./src/game.js','./src/render.js','./src/ui.js','./src/lineup.js','./src/fullscreen.js','./src/main.js']
// Le navigateur attend la fermeture des pages de la version précédente.
// Aucun changement de contrôleur ni rechargement forcé pendant un match.
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(
  local.map(path=>new Request(path,{cache:'reload'}))
))))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const key of await caches.keys())if(key!==version&&key.startsWith('nul-2027-'))await caches.delete(key)
})()))
const paths=new Set(local.map(v=>new URL(v,self.registration.scope).href))
// Seule la page de dépannage, jamais mise en cache, demande une activation.
// Ne rien changer si une autre page du jeu est encore ouverte sur cet appareil.
self.addEventListener('message',e=>{
  const scope=self.registration.scope
  const from=e.source?.url
  const port=e.ports?.[0]
  if(!from||!port||e.data!=='nul-check-release')return
  const page=new URL(from)
  page.search='';page.hash=''
  if(page.href!==new URL('relancer.html',scope).href)return
  e.waitUntil((async()=>{
    if(self.registration.waiting){
      const pages=await self.clients.matchAll({type:'window',includeUncontrolled:true})
      if(pages.some(p=>p.id!==e.source.id&&p.url.startsWith(scope))){
        port.postMessage('busy')
        return
      }
      await self.skipWaiting()
    }
    port.postMessage(version)
  })())
})
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return
  const url=new URL(event.request.url)
  url.search=''
  if(!paths.has(url.href))return
  event.respondWith(caches.open(version).then(c=>c.match(url.href)).catch(()=>null)
    .then(cached=>cached||fetch(event.request)))
})
