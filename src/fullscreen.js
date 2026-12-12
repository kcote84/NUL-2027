// Une petite fenêtre d'ordinateur ne suffit pas à identifier un téléphone.
export function phonePlatform(nav,screen,coarse,viewport=screen){
  const ua=nav.userAgent||''
  if(/iPhone|iPod/i.test(ua))return 'ios'
  if(/iPad/i.test(ua))return null
  const short=Math.min(screen.width,screen.height)
  const narrow=Math.min(viewport.innerWidth,viewport.innerHeight)<=600
  const compact=(coarse||nav.maxTouchPoints>0||/Android/i.test(ua))&&
    ((short>0&&short<=600)||(narrow&&coarse))
  if(/Macintosh/i.test(ua)&&nav.maxTouchPoints>1&&compact)return 'ios'
  if(nav.userAgentData?.mobile||/Mobile|Windows Phone|Android.*; wv\)/i.test(ua)||compact)return 'android'
  return null
}

// Une web app lancée depuis son icône peut masquer la barre du navigateur
// sans exposer de fullscreenElement, en particulier sur iPhone.
export function requiresFullscreen(phone,fullscreen,displayMode,nav){
  return Boolean(phone)&&!fullscreen.active()&&!displayMode.matches&&!(phone==='ios'&&nav.standalone===true)
}

// Le navigateur intégré peut confirmer le plein écran tout en gardant sa barre.
// Comparer les deux axes en pixels CSS, avant la rotation éventuelle de la glace.
export function fitsPhoneScreen(phone,win){
  const {width,height}=win.screen
  const view=win.visualViewport
  const scale=view?.scale||1
  const w=Math.min(win.innerWidth,view?view.width*scale:Infinity)
  const h=Math.min(win.innerHeight,view?view.height*scale:Infinity)
  if(!(width>0&&height>0&&w>0&&h>0))return false
  // Une encoche ou la zone système d’une app iOS peuvent réduire la surface.
  // Les côtés sont parfois intervertis pendant le verrouillage en paysage.
  const longGap=Math.max(width,height)-Math.max(w,h)
  const shortGap=Math.min(width,height)-Math.min(w,h)
  return longGap<=(phone==='ios'?64:32)&&shortGap<=32
}

export function visibleArea(win){
  const view=win.visualViewport
  const scale=view?.scale||1
  return Math.min(win.innerWidth,view?view.width*scale:Infinity)*
    Math.min(win.innerHeight,view?view.height*scale:Infinity)
}

export function phoneDisplay(phone,fullscreen,displayMode,win,before=0){
  if(!phone)return 'ready'
  if(requiresFullscreen(phone,fullscreen,displayMode,win.navigator))return 'window'
  if(!fitsPhoneScreen(phone,win))return 'cropped'
  if(phone==='android'){
    // Une rotation CSS de la patinoire ne fait pas pivoter la barre du navigateur.
    if(win.innerWidth<=win.innerHeight)return 'rotate'
    // Certains onglets donnent à screen la taille de leur propre fenêtre.
    // Après une demande explicite, il faut aussi avoir gagné de la place.
    if(before>0&&visibleArea(win)<=before)return 'cropped'
  }
  return 'ready'
}

// Le document reste le même de l'accueil à la patinoire. Certains navigateurs
// intégrés annoncent le plein écran, puis ignorent la demande sans la rejeter.
export function fullscreenControls(doc,orientation,onChange,onFailure){
  const root=doc.documentElement
  const active=()=>Boolean(doc.fullscreenElement||doc.webkitFullscreenElement||doc.webkitIsFullScreen)
  const standard=()=>doc.fullscreenEnabled!==false&&typeof root.requestFullscreen==='function'
  const webkit=()=>(doc.webkitFullscreenEnabled??doc.fullscreenEnabled)!==false&&typeof root.webkitRequestFullscreen==='function'
  const available=()=>standard()||webkit()
  let current=active(),pending=null

  function clear(){
    clearTimeout(pending.timer)
    pending=null
  }
  function sync(){
    const full=active()
    if(pending&&pending.enter===full)clear()
    if(full===current)return
    current=full
    onChange(full)
    // Un refus de la rotation ne doit pas faire échouer le plein écran.
    try{
      if(full)orientation?.lock?.('landscape')?.catch(()=>{})
      else orientation?.unlock?.()
    }catch{}
  }
  function failed(request){
    sync()
    if(!request||request!==pending)return
    clear()
    onFailure(request.enter)
  }
  function toggle(enterOnly=false){
    sync()
    if(pending||(current&&enterOnly))return
    const request={enter:!current}
    pending=request
    request.timer=setTimeout(()=>failed(request),2000)
    try{
      let result
      if(current){
        const exit=doc.exitFullscreen||doc.webkitExitFullscreen||doc.webkitCancelFullScreen
        if(!exit)return failed(request)
        result=exit.call(doc)
      }else if(standard()){
        result=root.requestFullscreen({navigationUI:'hide'})
      }else if(webkit()){
        result=root.webkitRequestFullscreen()
      }else return failed(request)
      // Sur WebKit, seule la notification peut confirmer la transition.
      if(result?.then)result.then(sync,()=>failed(request))
      else sync()
    }catch{failed(request)}
  }
  for(const event of ['fullscreenchange','webkitfullscreenchange'])doc.addEventListener(event,sync)
  for(const event of ['fullscreenerror','webkitfullscreenerror'])doc.addEventListener(event,()=>failed(pending))
  return {active,available,toggle,enter:()=>toggle(true)}
}
