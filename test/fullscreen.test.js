import test from 'node:test'
import assert from 'node:assert/strict'
import {fullscreenControls} from '../src/fullscreen.js'

function fixture(){
  const doc=new EventTarget()
  const root=doc.documentElement={}
  const changes=[],failures=[],locks=[]
  const orientation={
    lock:mode=>{locks.push(mode)},
    unlock:()=>locks.push('unlock')
  }
  const controls=fullscreenControls(doc,orientation,full=>changes.push(full),enter=>failures.push(enter))
  return {doc,root,orientation,changes,failures,locks,...controls}
}

test('Demande depuis le geste initial, document entier et libération du paysage',async()=>{
  const f=fixture()
  const options=[]
  f.doc.fullscreenEnabled=true
  f.root.requestFullscreen=function(opts){
    options.push(opts)
    f.doc.fullscreenElement=this
    f.doc.dispatchEvent(new Event('fullscreenchange'))
    return Promise.resolve()
  }
  f.doc.exitFullscreen=function(){
    this.fullscreenElement=null
    return Promise.resolve()
  }
  f.toggle()
  assert.deepEqual(options,[{navigationUI:'hide'}])
  await Promise.resolve()
  assert.equal(f.doc.fullscreenElement,f.root)
  assert.ok(f.active())
  f.toggle()
  await Promise.resolve()
  assert.ok(!f.active())
  assert.deepEqual(f.changes,[true,false])
  assert.deepEqual(f.locks,['landscape','unlock'])
  assert.deepEqual(f.failures,[])
})

test('WebKit sans promesse, deux boutons successifs et sortie par le navigateur',()=>{
  const f=fixture()
  let calls=0
  f.root.webkitRequestFullscreen=()=>{calls++}
  f.toggle()
  f.toggle()
  assert.equal(calls,1)
  assert.equal(f.active(),false)
  f.doc.webkitFullscreenElement=f.root
  f.doc.dispatchEvent(new Event('webkitfullscreenchange'))
  f.doc.webkitExitFullscreen=function(){this.webkitFullscreenElement=null}
  f.toggle()
  assert.equal(f.active(),false)
  f.doc.webkitFullscreenElement=f.root
  f.doc.dispatchEvent(new Event('webkitfullscreenchange'))
  f.doc.webkitFullscreenElement=null
  f.doc.dispatchEvent(new Event('webkitfullscreenchange'))
  assert.deepEqual(f.changes,[true,false,true,false])
  assert.deepEqual(f.failures,[])
})

test('L’absence de permission ou de méthode laisse le jeu utilisable',()=>{
  const f=fixture()
  f.toggle()
  f.doc.fullscreenEnabled=false
  let calls=0
  f.root.requestFullscreen=()=>{calls++}
  f.toggle()
  assert.equal(calls,0)
  assert.deepEqual(f.failures,[true,true])
  assert.deepEqual(f.locks,[])
  assert.equal(f.active(),false)
})

test('Un seul avis après un refus signalé par événement et par promesse, puis nouvel essai',async()=>{
  const f=fixture()
  f.root.requestFullscreen=()=>{
    f.doc.dispatchEvent(new Event('fullscreenerror'))
    return Promise.reject(Error('refusé'))
  }
  f.toggle()
  await Promise.resolve()
  assert.deepEqual(f.failures,[true])
  f.root.requestFullscreen=()=>{f.doc.fullscreenElement=f.root}
  f.orientation.lock=()=>Promise.reject(Error('rotation impossible'))
  f.toggle()
  await Promise.resolve()
  assert.deepEqual(f.changes,[true])
  assert.deepEqual(f.failures,[true])
  f.doc.exitFullscreen=()=>{throw Error('sortie impossible')}
  f.toggle()
  assert.deepEqual(f.failures,[true,false])
  assert.ok(f.active())
})

test('Navigateur silencieux, nouvelle tentative puis rejet tardif de la première demande',async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const f=fixture()
  let reject
  f.root.requestFullscreen=()=>new Promise((_,fail)=>{reject=fail})
  f.toggle()
  t.mock.timers.tick(2000)
  assert.deepEqual(f.failures,[true])
  f.root.requestFullscreen=()=>{}
  f.toggle()
  reject(Error('trop tard'))
  await Promise.resolve()
  f.doc.fullscreenElement=f.root
  f.doc.dispatchEvent(new Event('fullscreenchange'))
  t.mock.timers.tick(3000)
  assert.deepEqual(f.changes,[true])
  assert.deepEqual(f.failures,[true])
})
