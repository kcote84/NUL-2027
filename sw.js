const version='nul-2027-9'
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
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return
  const url=new URL(event.request.url)
  url.search=''
  if(!paths.has(url.href))return
  event.respondWith(caches.open(version).then(c=>c.match(url.href)).catch(()=>null)
    .then(cached=>cached||fetch(event.request)))
})
