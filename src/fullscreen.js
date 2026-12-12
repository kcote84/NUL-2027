// Une petite fenêtre d'ordinateur ne suffit pas à identifier un téléphone.
export function phonePlatform(nav,screen,coarse){
  const ua=nav.userAgent||''
  if(/iPhone|iPod/i.test(ua))return 'ios'
  if(/iPad/i.test(ua))return null
  const short=Math.min(screen.width,screen.height)
  const compact=coarse&&short>0&&short<=600
  if(/Macintosh/i.test(ua)&&nav.maxTouchPoints>1&&compact)return 'ios'
  if(nav.userAgentData?.mobile||/Mobile|Windows Phone/i.test(ua)||compact)return 'android'
  return null
}

// Une web app lancée depuis son icône peut masquer la barre du navigateur
// sans exposer de fullscreenElement, en particulier sur iPhone.
export function requiresFullscreen(phone,fullscreen,displayMode,nav){
  return Boolean(phone)&&!fullscreen.active()&&!displayMode.matches&&!(phone==='ios'&&nav.standalone===true)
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
