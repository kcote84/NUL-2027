// Le document reste le même de l'accueil à la patinoire. Certains navigateurs
// intégrés annoncent le plein écran, puis ignorent la demande sans la rejeter.
export function fullscreenControls(doc,orientation,onChange,onFailure){
  const root=doc.documentElement
  const active=()=>Boolean(doc.fullscreenElement||doc.webkitFullscreenElement||doc.webkitIsFullScreen)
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
  function toggle(){
    sync()
    if(pending)return
    const request={enter:!current}
    pending=request
    request.timer=setTimeout(()=>failed(request),2000)
    try{
      let result
      if(current){
        const exit=doc.exitFullscreen||doc.webkitExitFullscreen||doc.webkitCancelFullScreen
        if(!exit)return failed(request)
        result=exit.call(doc)
      }else if(doc.fullscreenEnabled!==false&&root.requestFullscreen){
        result=root.requestFullscreen({navigationUI:'hide'})
      }else if((doc.webkitFullscreenEnabled??doc.fullscreenEnabled)!==false&&root.webkitRequestFullscreen){
        result=root.webkitRequestFullscreen()
      }else return failed(request)
      // Sur WebKit, seule la notification peut confirmer la transition.
      if(result?.then)result.then(sync,()=>failed(request))
      else sync()
    }catch{failed(request)}
  }
  for(const event of ['fullscreenchange','webkitfullscreenchange'])doc.addEventListener(event,sync)
  for(const event of ['fullscreenerror','webkitfullscreenerror'])doc.addEventListener(event,()=>failed(pending))
  return {active,toggle}
}
