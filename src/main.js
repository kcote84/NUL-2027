import { squads, colors } from './teams.js'
import { Game, neutral } from './game.js?v=6'
import { clockText, clamp } from './rules.js'
import { View, portrait } from './render.js?v=6'
import { icon, kit, Sound, padPoint } from './ui.js?v=5'
import { editLines } from './lineup.js?v=7'
import { fullscreenControls, phonePlatform, phoneDisplay, visibleArea } from './fullscreen.js?v=10'

const $=id=>document.getElementById(id)
const all=s=>[...document.querySelectorAll(s)]
const logo=$('logo'),sound=new Sound()
const control={x:0,y:0,boost:false},keys=new Set()
const prefs={team:0,difficulty:1,minutes:2}
const small=matchMedia('(pointer:coarse),(max-height:540px)')
const vertical=matchMedia('(orientation:portrait)')
const phone=$('phoneStart')&&phonePlatform(navigator,window.screen,matchMedia('(pointer:coarse)').matches,window)
const appMode=matchMedia(phone==='ios'?'(display-mode: fullscreen), (display-mode: standalone)':'(display-mode: fullscreen)')
let game=null,screen='home',paused=false,showTouch=small.matches
let view,sourceFocus=null,raf=0,prev=0
let tilt=false,anchor=null,sensorValue=null,tipTimer=0
let joy=null,turbo=false,sideways=false
let stopEditing=null
let helpTimer=0,fitTimer=0,phoneView=''
let beforeFull=0
const fullscreen=fullscreenControls(document,window.screen.orientation,full=>{
  if(phone){
    if(!full)beforeFull=0
    if(!full&&game&&!paused)showPause()
    syncPhone()
    return
  }
  hideFullHelp()
  bindFullscreen()
},enter=>phone?syncPhone(true):showFullHelp(enter))
const displayState=()=>phoneDisplay(phone,fullscreen,appMode,window,beforeFull)
const needsFull=()=>displayState()!=='ready'
const tiltSupport=typeof window.DeviceOrientationEvent!=='undefined' && window.isSecureContext
function on(id,fn){$(id).onclick=fn}
function display(id,visible){$(id).hidden=!visible}
function set(id,value){const el=$(id);if(el.textContent!==value)el.textContent=value}
function setupIcons(){
  all('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon))
  all('.shield').forEach(el=>el.src=logo.src)
  all('.choice').forEach(el=>el.innerHTML=icon('check'))
  all('.kit').forEach((el,i)=>el.innerHTML=kit(i===1,logo.src))
  all('.chev').forEach(el=>el.innerHTML=icon('next'))
  bindSound()
  bindFullscreen()
}
function bindFullscreen(){
  const full=fullscreen.active()
  const label=full?'Quitter le plein écran':'Plein écran'
  all('.expand').forEach(el=>{
    el.hidden=Boolean(phone)
    if(phone)return
    el.title=label
    el.setAttribute('aria-label',label)
    el.innerHTML=icon(full?'compress':'expand')+(el.classList.contains('round')?'':label)
    el.onclick=()=>{
      hideFullHelp()
      // Demande directe pendant le geste, sans attendre la rotation ni le son.
      fullscreen.toggle()
      if(!full&&vertical.matches&&!sideways)turn(true)
    }
  })
}
// On garde les menus, les trios et le match en mémoire derrière cet écran.
function syncPhone(refused=false){
  if(!phone)return
  const mode=displayState()
  const cropped=mode==='cropped'
  const blocked=mode!=='ready'
  const gate=$('phoneStart')
  if(blocked&&game&&!paused)showPause()
  const rotate=phone==='ios'&&!blocked&&vertical.matches
  if(sideways!==rotate)turn(rotate)
  const wasBlocked=!gate.hidden
  display('gameShell',!blocked)
  display('phoneStart',blocked)
  if(!cropped||refused){
    clearTimeout(fitTimer)
    fitTimer=0
  }
  if(!blocked){
    phoneView=''
    if(wasBlocked&&screen==='pause')$('resume')?.focus({preventScroll:true})
    return
  }
  // L’événement fullscreenchange peut précéder la fin de l’animation des barres.
  // La glace reste inaccessible jusqu’à ce que la fenêtre ait la bonne taille.
  if(cropped&&!refused&&phoneView!=='exit'&&phoneView!=='cropped'){
    if(fitTimer)return
    phoneView='checking'
    fitTimer=setTimeout(()=>syncPhone(true),1200)
    display('phoneHelp',false)
    display('phoneLinks',false)
    display('phoneCopy',false)
    display('phoneLink',false)
    display('phoneClock',false)
    display('enterPhone',true)
    $('enterPhone').disabled=true
    set('phoneAction','Vérification…')
    return
  }
  if(mode==='window'&&!refused&&(phoneView==='pending'||phoneView==='refused'))return
  const turnDevice=mode==='rotate'
  const leave=(turnDevice||cropped)&&fullscreen.active()
  const next=turnDevice?'rotate':cropped?(leave?'exit':'cropped'):refused?'refused':'entry'
  if(next===phoneView)return
  phoneView=next
  const supported=fullscreen.available()
  const help=turnDevice||cropped||refused||!supported
  const inProgress=Boolean(game&&game.phase!=='final')
  display('phonePrompt',!help&&!inProgress)
  display('phoneClock',!help&&inProgress)
  display('phoneHelp',help)
  display('phoneLinks',!inProgress&&(phone==='android'||help))
  display('openChrome',phone==='android')
  display('phoneCopy',help||phone==='android')
  display('phoneLink',false)
  display('enterPhone',leave||(!turnDevice&&(supported||inProgress)))
  $('enterPhone').disabled=false
  set('phoneCopy','Copier le lien')
  let label=inProgress?'Retour au plein écran':'Jouer en plein écran'
  if(help)label=leave?'Revenir au navigateur':'Réessayer en plein écran'
  set('phoneAction',label)
  if(help){
    set('phoneNotice',turnDevice?'Tourne ton téléphone':inProgress?'Match en pause':cropped?'Écran incomplet':phone==='ios'?'Joue depuis l’écran d’accueil':'Plein écran bloqué ici')
    set('phoneStay',cropped?'Les barres occupent encore une partie de l’écran. Garde cet onglet ouvert et repasse en plein écran.':'Le navigateur a refusé le plein écran. Garde cet onglet ouvert et réessaie pour retrouver ton match.')
    display('phoneStay',inProgress&&!turnDevice)
    display('rotateSteps',turnDevice)
    display('iosSteps',phone==='ios'&&!inProgress)
    display('androidSteps',phone!=='ios'&&!inProgress&&!turnDevice)
  }else if(inProgress)set('phoneClock','Match en pause · P'+game.period+' · '+clockText(game.left))
  gate.scrollTop=0
}
function enterPhone(){
  if(!needsFull()){syncPhone();return}
  if(fullscreen.active()){
    fullscreen.toggle()
    return
  }
  phoneView='pending'
  beforeFull=phone==='android'?visibleArea(window):0
  $('enterPhone').disabled=true
  set('phoneAction','Ouverture…')
  // Appel synchrone pendant le toucher. Seul le navigateur confirme l’entrée.
  fullscreen.enter()
}
function hideFullHelp(){
  clearTimeout(helpTimer)
  if($('fullHelp'))display('fullHelp',false)
}
function showFullHelp(enter){
  if(!$('fullHelp')||screen==='match')return
  hideFullHelp()
  display('fullLink',false)
  display('copyFull',enter)
  set('copyFull','Copier le lien')
  display('fullHelp',true)
  const notice=game?'Plein écran indisponible ici. Ta partie reste dans cet onglet.':'Plein écran indisponible ici. Tu peux jouer ou ouvrir le lien dans Safari ou Chrome.'
  set('fullStatus',enter?notice:'Utilise les commandes de ton navigateur pour quitter le plein écran.')
  helpTimer=setTimeout(hideFullHelp,8000)
}
function bindSound(){
  all('.sound').forEach(el=>{
    el.setAttribute('aria-pressed',String(sound.enabled))
    el.innerHTML=icon(sound.enabled?'volume':'mute')
    el.onclick=()=>{sound.enabled=!sound.enabled;sound.start();sound.play('tap');bindSound()}
  })
}
function selectGroup(nodes,prop,key){
  const select=el=>{
    prefs[prop]=Number(el.dataset[key])
    for(const item of nodes)item.setAttribute('aria-pressed',String(item===el))
    sound.start();sound.play('tap')
  }
  for(const el of nodes)el.onclick=()=>select(el)
}
function clean(){
  keys.clear()
  joy=null;turbo=false
  if(game)game.charging=null
  Object.assign(control,neutral())
  $('pad').removeAttribute('style');$('thumb').removeAttribute('style')
  all('#touch .down').forEach(e=>e.classList.remove('down'))
}
function panel(type,html){
  hideFullHelp()
  stopEditing?.();stopEditing=null
  if($('modal').hidden)sourceFocus=document.activeElement
  $('home').inert=true
  $('match').inert=true
  $('card').className=type
  $('card').innerHTML=html
  if($('card').querySelector('.expand'))bindFullscreen()
  display('modal',true)
  $('card').scrollTop=0
  $('card').querySelector('button:not(:disabled):not(.expand)')?.focus({preventScroll:true})
  return $('card')
}
function closePanel(){
  hideFullHelp()
  stopEditing?.();stopEditing=null
  display('modal',false)
  $('home').inert=false
  $('match').inert=false
  if(sourceFocus?.isConnected)sourceFocus.focus({preventScroll:true})
  sourceFocus=null
}
function back(){
  if(!game){closePanel();screen='home'}
  else if(screen==='editor')interval()
  else if(screen==='tips'||screen==='roster'||screen==='confirm')showPause()
  else if(screen==='intermission-exit')interval()
  else if(paused&&screen==='pause')resume()
}
const closeBtn='<button class="round" id="back" aria-label="Retour">'+icon('close')+'</button>'
function chooseLines(){
  if(needsFull())return syncPhone()
  screen='editor'
  sound.start();sound.play('tap')
  const team=prefs.team
  stopEditing=editLines({
    team,initial:game?.rosters[team]??squads[team],logo,panel,closeBtn,back,start,
    turned:()=>sideways,tap:()=>sound.play('tap')
  })
}
function roster(team){
  screen='roster'
  const members=game?.rosters[team]??squads[team]
  const rows=(start,n,count,kind)=>Array.from({length:n},(_,i)=>{
    const items=members.slice(start+i*count,start+(i+1)*count)
    return `<div class="lineRow ${kind}"><i>${count===1?'G':i+1}</i>${items.map(p=>`<div class="player"><canvas width="128" height="124" data-id="${p.slot}"></canvas><span><b>nº ${p.no}</b>${p.name}</span></div>`).join('')}</div>`
  }).join('')
  panel('roster',`<div class="rosterTop"><h3>Alignements</h3><div class="options" id="rosterSides">${colors.map((s,i)=>`<button aria-pressed="${team===i}">${s}</button>`).join('')}</div>${closeBtn}</div>
    <div class="rosterGrid"><div><h2 class="label">Attaquants</h2>${rows(0,4,3,'trio')}</div>
    <div><h2 class="label">Défenseurs</h2>${rows(12,3,2,'duo')}<h2 class="label goalieLabel">Gardien</h2>${rows(18,1,1,'solo')}</div></div>`)
  all('#rosterSides button').forEach((el,i)=>el.onclick=()=>roster(i))
  all('[data-id]').forEach(el=>portrait(el,squads[team][+el.dataset.id],logo))
  on('back',back)
}
function tiltText(){return !tiltSupport?'Manette tactile':tilt?'Revenir au tactile':'Activer l’inclinaison'}
function guide(){
  screen='tips'
  const duration=game?'':`<div class="pref"><b>Durée par période</b><div class="options">${[1,2,4].map(n=>`<button data-min="${n}" aria-pressed="${prefs.minutes===n}">${n} min</button>`).join('')}</div></div>`
  panel('guide',`<header><h3>Commandes</h3>${closeBtn}</header>
    <div class="hintGrid">
      <div><b>Patiner</b><p>Glisse le pouce à gauche. Maintiens l’éclair pour accélérer. Au clavier, flèches et Maj.</p></div>
      <div><b>Mise au jeu</b><p>Touche Passe ou X au signal « GO » pour prendre l’avantage à la mise au jeu.</p></div>
      <div><b>Avec la rondelle</b><p>Passe ou X vers un coéquipier. Tiens Tir ou Espace et relâche. Vise en haut ou en bas avec la direction.</p></div>
      <div><b>En défense</b><p>Changer ou X sélectionne un autre joueur. Contact ou Espace charge le porteur. Attention aux punitions !</p></div>
      <div><b>Changement de ligne</b><p>Le banc change automatiquement. Appuie sur A · D ou L pour avancer d’un trio et d’un duo.</p></div>
      <div><b>Chrono</b><p>Trois périodes de 20 minutes accélérées. Une mineure dure 2 minutes au cadran. Pause avec Échap.</p></div>
    </div>${duration}<div class="pref"><div><b>Pilotage</b><p id="tiltStatus">${tilt?'Incline ton appareil pour patiner.':tiltSupport?'Tiens le téléphone en position de jeu.':'Clavier ou manette à l’écran.'}</p></div>
    <button id="tilt" class="minor" ${tiltSupport?'':'disabled'}>${tiltText()}</button></div>
    <footer><button class="primary" id="ready">Compris</button></footer>`)
  selectGroup(all('[data-min]'),'minutes','min')
  on('back',back);on('ready',back);on('tilt',toggleTilt)
}
async function toggleTilt(){
  const status=$('tiltStatus'),button=$('tilt')
  const fallback=()=>{tilt=false;sensorValue=null;anchor=null;button.textContent=tiltText();status.textContent='Manette tactile active.'}
  if(tilt){fallback();return}
  try{
    if(typeof DeviceOrientationEvent.requestPermission==='function'&&await DeviceOrientationEvent.requestPermission()!=='granted')throw Error('indisponible')
    tilt=true;anchor=null;sensorValue=null
    status.textContent='Garde le téléphone stable…'
    button.textContent=tiltText()
    setTimeout(()=>{
      if(!tilt)return
      if(anchor)status.textContent='Inclinaison active. Touche la manette pour recentrer.'
      else{fallback();status.textContent='Capteur indisponible. Utilise la manette.'}
    },1250)
  }catch{fallback();status.textContent='Capteur indisponible. Utilise la manette.'}
}
window.addEventListener('deviceorientation',e=>{
  if(!tilt||e.beta==null||e.gamma==null)return
  const angle=sideways?90:(window.screen.orientation?.angle??window.orientation)
  const sign=angle===270||angle===-90?-1:1
  const b=e.beta*Math.PI/180,g=e.gamma*Math.PI/180
  const u=Math.sin(b)*sign,v=-Math.sin(g)*Math.cos(b)*sign
  if(!anchor)anchor=[u,v]
  const adjust=x=>Math.sign(x)*clamp((Math.abs(x)-.045)*3.9,0,1)
  sensorValue={x:adjust(u-anchor[0]),y:adjust(v-anchor[1])}
})
function matchSummary(){
  const g=game
  return `<div class="scoreBig">Blancs <span>${g.score[0]} – ${g.score[1]}</span> Noirs</div>`
}
function showPause(){
  if(!game||['break','final'].includes(game.phase))return
  paused=true;clean();screen='pause'
  panel('compact',`<header><button class="round sound" aria-label="Son"></button><h3>Pause</h3><button class="round expand" aria-label="Plein écran"></button>${closeBtn}</header>${matchSummary()}
  <p>Période ${game.period} · ${clockText(game.left)} · ${game.box.strength(0)} contre ${game.box.strength(1)}</p>
  <small class="gameVersion">${document.querySelector('#phoneStart .gameVersion')?.textContent||''}</small>
  <button class="primary" id="resume">Reprendre</button>
  <footer><button class="minor" id="seeTeams">Alignements</button><button class="minor" id="seeGuide">Commandes</button><button class="minor exit" id="quit">Quitter</button></footer>`)
  bindSound();on('back',resume);on('resume',resume)
  on('seeTeams',()=>roster(game.user));on('seeGuide',guide)
  on('quit',()=>{
    screen='confirm'
    panel('compact','<h3>Quitter le match ?</h3><button id="stay" class="primary">Continuer à jouer</button><footer><button class="minor exit" id="leave">Retour au menu</button></footer>')
    on('stay',resume);on('leave',home)
  })
}
function resume(){
  if(!game)return
  if(needsFull())return syncPhone()
  clean();closePanel();screen='match';paused=false
  prev=performance.now()
  sound.start()
}
function nameAndNumber(p){
  return p?p.name+' nº '+p.no:'But d’équipe'
}
function showSheet(team){
  const g=game
  const {rows,periods,events}=g.book.summary(team)
  const list=events.slice().reverse().map(ev=>{
    const assists=ev.assists.length?ev.assists.map(nameAndNumber).join(' et '):'Sans aide'
    return `<li><time>P${ev.period} · ${clockText(Math.floor(ev.elapsed+.00001))}</time><div><b>${nameAndNumber(ev.scorer)}</b><small>${assists}</small></div></li>`
  }).join('')
  all('#tabs button').forEach((el,i)=>el.setAttribute('aria-pressed',String(team===i)))
  $('sheet').innerHTML=`<div class="details">
      <div class="byPeriod">${periods.map((value,i)=>`<span>P${i+1} <b>${i<g.period?value:'–'}</b></span>`).join('')}<span>Total <b>${events.length}</b></span></div>
      <div class="penaltyTotals"><strong>Punitions</strong>${colors.map((label,i)=>`<span>${label} <b>${g.box.counts[i]}</b></span>`).join('')}</div>
      <h2 class="label">Buts et passes</h2>
      <ol class="scoring">${list||'<li class="empty">Aucun but pour les '+colors[team]+'.</li>'}</ol></div>
    <div class="rows">
      <table><thead><tr><th>Joueur</th><th>Buts</th><th>Passes</th><th>Pts</th></tr></thead><tbody>
      ${rows.map(({player:p,goals,assists,points})=>`<tr class="${points?'earned':''}"><td><span>${p.no}</span>${p.name}</td><td>${goals}</td><td>${assists}</td><td>${points}</td></tr>`).join('')}
      </tbody></table>
    </div>`
}
function interval(){
  clean()
  const g=game,final=g.phase==='final',s=g.score
  paused=true;screen=g.phase
  const win=s[0]===s[1]?'Match nul':'Victoire des '+colors[s[0]>s[1]?0:1]
  const title=final?win:(g.period===1?'1er entracte':'2e entracte')
  panel('report',`<header><h3>${title}</h3>${matchSummary()}</header>
    <div class="switch"><div id="tabs" class="options" role="group" aria-label="Équipe du sommaire">
    ${colors.map((label,i)=>`<button><i class="disc team${i}"></i>${label}</button>`).join('')}</div>
    <span>${final?'Sommaire final':'Cumul après la période '+g.period}</span></div>
    <section id="sheet" aria-label="Sommaire du match"></section>
    <footer><button class="minor" id="menu">Retour au menu</button>
    <button class="primary" id="next">${final?'Rejouer':'Jouer la période '+(g.period+1)} ${icon('next')}</button></footer>`)
  all('#tabs button').forEach((el,i)=>el.onclick=()=>showSheet(i))
  showSheet(g.user)
  on('next',()=>{
    if(needsFull())return syncPhone()
    if(final)chooseLines();else{g.next();resume()}
  })
  on('menu',()=>{
    if(final){home();return}
    screen='intermission-exit'
    panel('compact','<h3>Quitter le match ?</h3><button id="stay" class="primary">Revoir le sommaire</button><footer><button class="minor exit" id="leave">Retour au menu</button></footer>')
    on('stay',interval);on('leave',home)
  })
}
function home(){
  cancelAnimationFrame(raf)
  game=null;paused=false;screen='home';clean()
  closePanel();display('home',true);display('match',false)
  bindSound();$('play').focus({preventScroll:true})
}
function toast(msg,seconds){
  $('toast').innerHTML=msg
  display('toast',true);tipTimer=seconds
}
function event(type,info){
  sound.play(type)
  if(type==='busy')toast('Changement indisponible',.72)
  if(type==='line')toast('Trio '+(game.att+1)+' · Duo '+(game.def+1),1.15)
  if(type==='drop'&&game.left>1199)toast('Tu attaques '+(game.dir(game.user)>0?'à droite <b>→</b>':'à gauche <b>←</b>'),2.3)
  if(type==='penalty'||type==='goal'||type==='save'){
    const el=$('bill')
    el.className=type
    if(type==='goal')el.innerHTML=`<h3>But des ${colors[info.side]} !</h3>${info.who?`<small>${info.who.name} · nº ${info.who.no}</small>`:''}`
    if(type==='goal'&&info.assists.length)el.innerHTML+='<small>Aides · '+info.assists.map(a=>a.name).join(' et ')+'</small>'
    if(type==='save')el.innerHTML='<h3>'+game.goalie(info.side).name+' fait l’arrêt !</h3>'
    if(type==='penalty'){
      const name=p=>p.name+' nº '+p.no
      const club=colors[info.who.side]
      const title=info.pair?'Rudesse · 2 min chacun':'Punition aux '+club
      const detail=info.pair
        ?club+' · '+name(info.who)+' / '+colors[info.pair.side]+' · '+name(info.pair)
        :info.reason+' · 2 min · '+name(info.who)
      el.innerHTML=`<canvas width="144" height="148"></canvas><h3>${title}</h3><small>${detail}</small>`
      portrait(el.querySelector('canvas'),{ref:true},logo)
    }
  }
  if(type==='break'||type==='final')interval()
}
function refreshHud(){
  const g=game,a=g.box.strength(0),b=g.box.strength(1)
  set('s0',g.score[0]);set('s1',g.score[1]);set('per','P'+g.period);set('time',clockText(g.left))
  const advantage=a===b?null:a>b?0:1
  set('count',a+' contre '+b+(advantage===null?'':' · Avantage '+colors[advantage]))
  $('count').classList.toggle('odd',a!==b)
  $('count').classList.toggle('ours',advantage===g.user)
  for(const s of [0,1]){
    const times=g.box.active(s).map(p=>clockText(p.left))
    if(g.box.list.some(p=>p.side===s&&p.state==='wait'))times.push('+')
    set('box'+s,times.join(' · '))
  }
  display('bill',g.phase==='event')
  display('draw',g.phase==='face')
  display('toast',tipTimer>0&&g.inPlay&&!g.pending)
  display('alert',!!g.pending)
  if(g.pending)set('alert','Punition à retardement · '+colors[g.pending.who.side])
  if(g.phase==='face'){
    const direction=g.dir(g.user)>0?'→':'←'
    const msg=g.tap?'Prêt !':g.delay>.7?'Mise au jeu · '+colors[g.user]+' '+direction:'GO · '+(showTouch?'Passe':'X')+' !'
    set('draw',msg)
  }
  set('lineText','A'+(g.att+1)+' · D'+(g.def+1))
  set('primaryAction',g.onAttack||g.userShotInFlight||g.phase==='face'?'Tir':'Contact')
  set('secondaryAction',g.onAttack||g.phase==='face'?'Passe':'Changer')
  $('sprint').classList.toggle('low',g.tired===true)
}
function tick(now){
  if(!game)return
  const elapsed=Math.max(0,(now-prev)/1000)
  prev=Math.max(prev,now)
  // Si l'appareil se réveille, éviter de jouer un long passage sans le joueur.
  if(!paused&&needsFull())syncPhone()
  if(!paused&&elapsed>2)showPause()
  if(!paused){
    tipTimer-=elapsed
    game.advance(elapsed,poll())
    refreshHud()
    view.draw(game)
  }
  raf=requestAnimationFrame(tick)
}
function start(lineup){
  if(needsFull())return syncPhone()
  cancelAnimationFrame(raf)
  sound.start();sound.play('tap')
  clean();closePanel();display('match',true);display('home',false)
  paused=false;screen='match';tipTimer=0
  if(!view){
    try{view=new View($('rink'),logo)}
    catch(error){
      console.error(error)
      if($('loadHelp'))display('loadHelp',true)
      else home()
      return
    }
  }
  game=new Game({...prefs,lineup,emit:event})
  prev=performance.now()
  raf=requestAnimationFrame(tick)
}
function action(code){if(game&&!paused)game.act(code)}
function poll(){
  let x=0,y=0
  for(const code of keys){
    if(['ArrowUp','KeyW','KeyZ'].includes(code))y--
    if(['ArrowDown','KeyS'].includes(code))y++
    if(['ArrowLeft','KeyA','KeyQ'].includes(code))x--
    if(['ArrowRight','KeyD'].includes(code))x++
  }
  if(x||y)return {x,y,boost:turbo||keys.has('ShiftLeft')||keys.has('ShiftRight')}
  const v=tilt&&!joy&&sensorValue?sensorValue:control
  return {x:v.x,y:v.y,boost:turbo||keys.has('ShiftLeft')||keys.has('ShiftRight')}
}
document.addEventListener('keydown',e=>{
  if(needsFull())return
  const code=e.code
  if(code==='Escape'){
    if($('fullHelp')&&!$('fullHelp').hidden){hideFullHelp();return}
    if(screen==='match')showPause()
    else back()
    return
  }
  if(!$('modal').hidden&&code==='Tab'&&(sideways||!vertical.matches)){
    const buttons=all('#card button:not(:disabled),#fullHelp:not([hidden]) button:not([hidden]),#fullHelp input:not([hidden])')
    const first=buttons[0],last=buttons[buttons.length-1]
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus()}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus()}
    return
  }
  if(!game||paused||e.ctrlKey||e.altKey||e.metaKey)return
  if(code==='KeyP'){showPause();return}
  if(['ArrowUp','ArrowLeft','ArrowRight','ArrowDown','Space','KeyX','KeyL','KeyW','KeyQ','KeyZ','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight'].includes(code)){
    e.preventDefault()
    if(e.repeat)return
    keys.add(code)
    if(code==='KeyX')action('pass')
    if(code==='Space')action('press')
    if(code==='KeyL')action('shift')
  }
})
document.addEventListener('keyup',e=>{
  if(keys.has(e.code)&&e.code==='Space')action('release')
  keys.delete(e.code)
})
function watch(id,down,up){
  const el=$(id)
  let pointer=null
  el.addEventListener('pointerdown',e=>{
    if(paused||!game||pointer!=null)return
    e.preventDefault()
    pointer=e.pointerId
    try{el.setPointerCapture(e.pointerId)}catch{}
    el.classList.add('down')
    down(e)
  })
  const end=e=>{
    if(pointer!==e.pointerId)return
    el.classList.remove('down');pointer=null;up(e)
  }
  for(const t of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(t,end)
}
watch('primaryAction',()=>action('press'),e=>{
  if(e.type==='pointercancel'&&game)game.charging=null
  else action('release')
})
watch('secondaryAction',()=>action('pass'),()=>{})
watch('sprint',()=>{turbo=true},()=>{turbo=false})
const zone=$('padZone'),pad=$('pad')
function movePad(e){
  if(!joy||joy.id!==e.pointerId)return
  const pos=padPoint(e.clientX,e.clientY,joy.rect,sideways)
  const dx=pos.x-joy.x,dy=pos.y-joy.y,r=Math.max(Math.hypot(dx,dy),joy.r)
  control.x=dx/r;control.y=dy/r
  $('thumb').style.transform='translate('+(control.x*joy.r)+'px,'+(control.y*joy.r)+'px)'
}
watch('padZone',e=>{
  const rect=zone.getBoundingClientRect(),radius=pad.offsetWidth/2
  joy={id:e.pointerId,rect,...padPoint(e.clientX,e.clientY,rect,sideways),r:radius*.64}
  pad.style.left=joy.x-radius+'px'
  pad.style.top=joy.y-radius+'px'
  if(tilt)anchor=null
  movePad(e)
},()=>{
  joy=null;control.x=control.y=0
  pad.removeAttribute('style');$('thumb').removeAttribute('style')
})
zone.addEventListener('pointermove',movePad)
document.addEventListener('pointerdown',e=>{
  if($('fullHelp')&&!$('fullHelp').hidden&&!$('fullHelp').contains(e.target))hideFullHelp()
  if(e.pointerType==='touch'&&!showTouch){document.body.classList.add('touch');showTouch=true}
},{passive:true})
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&game&&!paused)showPause()
  if(!document.hidden)syncPhone()
})
window.addEventListener('blur',()=>{if(game&&!paused)showPause()})
function listenMedia(query,fn){
  if(query.addEventListener)query.addEventListener('change',fn)
  else query.addListener(fn)
}
function updateTouch(){showTouch=sideways||small.matches||document.body.classList.contains('touch')}
function turn(enabled){
  if(!enabled)hideFullHelp()
  sideways=enabled&&phone!=='android'&&vertical.matches
  document.documentElement.classList.toggle('sideways',sideways)
  if($('upright'))display('upright',sideways&&!phone)
  anchor=null;sensorValue=null
  clean()
  updateTouch()
}
listenMedia(vertical,()=>{
  if(phone)syncPhone()
  else turn(false)
  if(vertical.matches&&game&&!paused)showPause()
})
listenMedia(small,updateTouch)
$('match').addEventListener('contextmenu',e=>e.preventDefault())
on('play',chooseLines);on('lineups',()=>roster(prefs.team));on('guide',guide)
on('pause',showPause);on('lines',()=>action('shift'))
async function copyLink(button,field){
  field.value=$('gameLink').value
  try{
    await navigator.clipboard.writeText(field.value)
    set(button,'Lien copié !')
  }catch{
    field.hidden=false
    field.focus()
    field.select()
    field.setSelectionRange(0,field.value.length)
    set(button,'Sélectionner le lien')
  }
}
selectGroup(all('[data-side]'),'team','side')
selectGroup(all('[data-level]'),'difficulty','level')
setupIcons()
if(phone){
  document.body.classList.add('touch')
  updateTouch()
  on('enterPhone',enterPhone)
  on('phoneCopy',()=>copyLink('phoneCopy',$('phoneLink')))
  listenMedia(appMode,()=>syncPhone())
  window.addEventListener('pageshow',()=>syncPhone())
  window.addEventListener('resize',()=>syncPhone())
  window.visualViewport?.addEventListener('resize',()=>syncPhone())
  syncPhone()
}
// Une page précédente peut encore être présente dans le cache HTTP.
if($('sideways')){
  on('sideways',()=>turn(true))
  on('upright',()=>turn(false))
  on('copy',()=>copyLink('copy',$('gameLink')))
  if($('fullHelp')){
    on('dismissFull',hideFullHelp)
    on('copyFull',()=>{clearTimeout(helpTimer);copyLink('copyFull',$('fullLink'))})
  }
  display('sideways',!phone);display('copy',true);display('loadHelp',false)
}
document.documentElement.setAttribute('data-ready','')
Promise.all([logo.decode?.(),document.fonts?.ready]).then(()=>{if(view){view.redraw();view.w=0}}).catch(()=>{})
try{
  if(location.protocol==='https:'&&location.hostname!=='localhost'&&navigator.serviceWorker){
    navigator.serviceWorker.register('./sw.js').catch(()=>{})
  }
}catch{} // Le jeu fonctionne aussi sans accès au cache hors ligne.
