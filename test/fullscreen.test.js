import test from 'node:test'
import assert from 'node:assert/strict'
import {fullscreenControls,phonePlatform,requiresFullscreen,fitsPhoneScreen,phoneDisplay,visibleArea} from '../src/fullscreen.js'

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

test('L’absence de permission ou de méthode signale un refus',()=>{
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

test('Le mode téléphone ne dépend ni de la rotation ni de la taille de la fenêtre sur ordinateur',()=>{
  for(const screen of [{width:390,height:844},{width:844,height:390}]){
    assert.equal(phonePlatform({userAgent:'iPhone Mobile Safari'},screen,true),'ios')
    assert.equal(phonePlatform({userAgent:'Android Mobile FB_IAB'},screen,false),'android')
    assert.equal(phonePlatform({userAgent:'Android'},screen,false),'android')
    assert.equal(phonePlatform({userAgent:'Linux',maxTouchPoints:5},screen,false),'android')
    assert.equal(phonePlatform({userAgentData:{mobile:true}},screen,false),'android')
    assert.equal(phonePlatform({},screen,true),'android')
    assert.equal(phonePlatform({userAgent:'Windows NT 10.0'},screen,false),null)
  }
  assert.equal(phonePlatform({maxTouchPoints:10},{width:1920,height:1080},true),null)
  assert.equal(phonePlatform({maxTouchPoints:5},{width:1080,height:2400},true,{innerWidth:412,innerHeight:784}),'android')
  assert.equal(phonePlatform({userAgent:'iPad Mobile Safari'},{width:820,height:1180},true),null)
})

test('Un signal de plein écran avec une barre de navigation ne suffit pas à lancer la partie',()=>{
  const f=fixture()
  const win={screen:{width:576,height:1280},innerWidth:576,innerHeight:1096,navigator:{}}
  const mode={matches:false}
  const state=()=>phoneDisplay('android',f,mode,win)
  assert.equal(state(),'window')
  assert.equal(phoneDisplay(null,f,mode,win),'ready')
  f.root.requestFullscreen=()=>{f.doc.fullscreenElement=f.root}
  f.enter()
  assert.ok(f.active())
  assert.equal(state(),'cropped')
  win.innerHeight=1280
  assert.equal(state(),'rotate')
  win.visualViewport={width:576,height:1096,scale:1}
  assert.equal(state(),'cropped')
  win.visualViewport.height=1280
  assert.equal(state(),'rotate')
  f.doc.fullscreenElement=null
  assert.equal(state(),'window')
  mode.matches=true
  assert.equal(state(),'rotate')
  win.visualViewport.height=1096
  assert.equal(state(),'cropped')
})

test('Android en onglet intégré avec une fausse taille d’écran et sans agrandissement',()=>{
  const win={screen:{width:576,height:1096},innerWidth:576,innerHeight:1096,navigator:{}}
  const before=visibleArea(win)
  const f={active:()=>true}
  const state=()=>phoneDisplay('android',f,{matches:true},win,before)
  assert.equal(state(),'rotate')
  win.innerWidth=1096
  win.innerHeight=576
  assert.equal(state(),'cropped')
  win.innerWidth=1280
  win.screen={width:1280,height:576}
  assert.equal(state(),'ready')
  win.visualViewport={width:1096,height:576,scale:1}
  assert.equal(state(),'cropped')
  win.visualViewport=null
  assert.equal(phoneDisplay('android',{active:()=>false},{matches:true},win),'ready')
  assert.equal(phoneDisplay('ios',{active:()=>false},{matches:true},{...win,innerWidth:576,innerHeight:1280}),'ready')
})

test('Contrôle des deux axes en paysage, des pixels CSS et des espaces réservés au système',()=>{
  const win={screen:{width:412,height:915},innerWidth:915,innerHeight:412}
  const fits=()=>fitsPhoneScreen('android',win)
  assert.ok(fits())
  win.innerHeight=364
  assert.ok(!fits())
  win.innerHeight=412
  win.innerWidth=856
  assert.ok(!fits())
  win.innerWidth=891
  assert.ok(fits())
  win.visualViewport={width:445.5,height:206,scale:2}
  assert.ok(fits())
  win.visualViewport.height=0
  assert.ok(!fits())
  const iphone={screen:{width:393,height:852},innerWidth:393,innerHeight:793}
  assert.ok(fitsPhoneScreen('ios',iphone))
  iphone.innerHeight=716
  assert.ok(!fitsPhoneScreen('ios',iphone))
})

test('Le match attend la confirmation et se rebloque à la sortie, y compris après un double toucher',()=>{
  const f=fixture(),mode={matches:false}
  const blocked=()=>requiresFullscreen('android',f,mode,{})
  assert.equal(f.available(),false)
  assert.ok(blocked())
  let requests=0
  f.root.requestFullscreen=options=>{assert.equal(options.navigationUI,'hide');requests++}
  f.doc.exitFullscreen=()=>assert.fail('Deuxième toucher interprété comme une sortie')
  assert.equal(f.available(),true)
  f.enter();f.enter()
  assert.ok(blocked())
  assert.equal(requests,1)
  f.doc.fullscreenElement=f.root
  f.doc.dispatchEvent(new Event('fullscreenchange'))
  f.enter()
  assert.equal(blocked(),false)
  f.doc.fullscreenElement=null
  f.doc.dispatchEvent(new Event('fullscreenchange'))
  assert.ok(blocked())
  assert.deepEqual(f.changes,[true,false])
})

test('L’app installée sans barre fonctionne sans API plein écran. Un navigateur refusé reste bloqué',async()=>{
  const f=fixture(),mode={matches:false}
  f.root.requestFullscreen=()=>Promise.reject(Error('Non autorisé'))
  f.enter()
  await Promise.resolve()
  assert.deepEqual(f.failures,[true])
  assert.equal(requiresFullscreen('ios',f,mode,{standalone:false}),true)
  assert.equal(requiresFullscreen('ios',f,mode,{standalone:true}),false)
  assert.equal(requiresFullscreen(null,f,mode,{}),false)
  assert.equal(requiresFullscreen('android',f,mode,{}),true)
  assert.equal(requiresFullscreen('android',f,mode,{standalone:true}),true)
  mode.matches=true
  assert.equal(requiresFullscreen('android',f,mode,{}),false)
  mode.matches=false
  assert.equal(requiresFullscreen('android',f,mode,{}),true)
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
