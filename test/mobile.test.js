import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {padPoint} from '../src/ui.js'
import {View} from '../src/render.js'

test('Manette tactile dans les quatre directions, téléphone libre ou bloqué en portrait',()=>{
  const normal={left:10,top:20,right:410}
  const turned={left:0,top:10,right:370}
  for(const [x,y] of [[90,100],[50,100],[130,100],[90,60],[90,140]]){
    assert.deepEqual(padPoint(10+x,20+y,normal,false),{x,y})
    assert.deepEqual(padPoint(370-y,10+x,turned,true),{x,y})
  }
})
test('Une surface de taille nulle ne lance pas la boucle du décor',t=>{
  const previous=globalThis.window
  globalThis.window={devicePixelRatio:2}
  t.after(()=>{if(previous===undefined)delete globalThis.window;else globalThis.window=previous})
  const view=Object.create(View.prototype)
  for(const [clientWidth,clientHeight] of [[0,390],[844,0],[0,0],[1,1]]){
    view.canvas={clientWidth,clientHeight}
    assert.equal(view.size(),false)
    assert.equal(view.bg,undefined)
  }
  view.canvas={clientWidth:844,clientHeight:390}
  view.w=1688;view.h=780
  assert.equal(view.size(),true)
})
test('Installation en attente sans prise de contrôle, puis nettoyage ciblé à l’activation',async()=>{
  const events={},deleted=[],installed=[]
  const src=readFileSync(new URL('../sw.js',import.meta.url),'utf8')
  const sw={
    registration:{scope:'https://example.org/NUL-2027/'},
    addEventListener:(key,fn)=>{events[key]=fn},
    skipWaiting:()=>assert.fail('Activation forcée'),
    clients:{claim:()=>assert.fail('Reprise des pages ouvertes')}
  }
  const caches={
    async open(key){installed.push(key);return {async addAll(files){
      const names=files.map(f=>f.url)
      assert.ok(names.includes('./src/lineup.js'))
      for(const path of ['./src/game.js','./src/main.js','./src/fullscreen.js','./style.css','./app.webmanifest','./assets/icone-192.png','./assets/icone.png'])assert.ok(names.includes(path))
    }}},
    async keys(){return ['autre-jeu','nul-2027-9',...installed]},
    async delete(key){deleted.push(key)}
  }
  runInNewContext(src,{self:sw,caches,URL,Request:class{constructor(path){this.url=path}}})
  const run=async name=>{
    let done
    events[name]({waitUntil(promise){done=promise}})
    assert.ok(done)
    await done
  }
  await run('install')
  assert.notEqual(installed[0],'nul-2027-9')
  assert.deepEqual(deleted,[])
  await run('activate')
  assert.deepEqual(deleted,['nul-2027-9'])
})

test('Le lien de dépannage attend la fermeture des autres onglets NUL sans recharger un match',async()=>{
  const scope='https://example.org/NUL-2027/'
  const clients=[{url:scope+'relancer.html?source=test',id:'check'},{url:scope+'?game',id:'ice'}]
  let activated=0
  const events={},messages=[]
  const sw={
    registration:{scope,waiting:{}},
    addEventListener:(key,fn)=>{events[key]=fn},
    clients:{matchAll:async()=>clients},
    skipWaiting:async()=>{activated++}
  }
  const src=readFileSync(new URL('../sw.js',import.meta.url),'utf8')
  assert.ok(!src.match(/const local=.*/)[0].includes('relancer.html'))
  runInNewContext(src,{self:sw,URL})
  async function check(source){
    let done
    events.message({source,data:'nul-check-release',ports:[{postMessage:v=>messages.push(v)}],waitUntil:p=>{done=p}})
    await done
  }
  await check(clients[1])
  assert.deepEqual(messages,[])
  await check(clients[0])
  assert.equal(activated,0)
  assert.deepEqual(messages,['busy'])
  clients[1]={id:'other',url:'https://example.org/autre/'}
  await check(clients[0])
  assert.equal(activated,1)
  assert.match(messages[1],/^nul-2027-\d+$/)
})

test('Le manifeste demande le plein écran en paysage depuis la même adresse, avec les deux tailles d’icône',()=>{
  const manifest=JSON.parse(readFileSync(new URL('../app.webmanifest',import.meta.url),'utf8'))
  assert.equal(manifest.start_url,'./')
  assert.equal(manifest.display,'fullscreen')
  assert.equal(manifest.orientation,'landscape')
  for(const size of [192,512]){
    const icon=manifest.icons.find(i=>i.sizes===size+'x'+size)
    const png=readFileSync(new URL('../'+icon.src,import.meta.url))
    assert.equal(png.readUInt32BE(16),size)
    assert.equal(png.readUInt32BE(20),size)
  }
})
