const paths={
  expand:'M9 4H4v5m11-5h5v5M9 20H4v-5m11 5h5v-5',
  compress:'M4 9h5V4m11 5h-5V4M4 15h5v5m11-5h-5v5',
  volume:'M3 9h4l5-5v16l-5-5H3zM15 8q4 4 0 8m3-11q7 7 0 14',
  mute:'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',
  check:'M5 13l4 4 10-11',
  next:'M5 5l7 7-7 7m8-14 7 7-7 7',
  people:'M15 20v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M16 4a3.5 3.5 0 0 1 0 6.5M18 13.5q4 1 4 6',
  controller:'M9 6h6q5-2 6 4l1 7q-1 5-5 0l-2-2H9l-2 2q-4 5-5 0l1-7q1-6 6-4ZM6 11h4m-2-2v4m7-1h.2m2-2h.2',
  cycle:'M3 10a9 9 0 0 1 15-4l2 2m0-5v5h-5m6 6a9 9 0 0 1-15 4l-2-2m0 5v-5h5',
  pause:'M7 5h3v14H7zm7 0h3v14h-3z',
  bolt:'M14 2 5 14h6l-1 8 9-13h-6z',
  close:'M6 6l12 12m0-12L6 18',
  rotate:'M7 8l8 8 4-4-8-8zM2 12a10 10 0 0 0 10 10m-3-3 3 3-3 2M22 12A10 10 0 0 0 15 2'
}
export function icon(name){
  return '<svg viewBox="0 0 24 24" fill="'+(['pause','bolt'].includes(name)?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(name==='check'?3.2:2)+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[name]+'"/></svg>'
}
// Les coordonnées tactiles restent celles de l'écran lorsque le jeu est tourné en CSS.
export function padPoint(x,y,rect,sideways){
  return sideways?{x:y-rect.top,y:rect.right-x}:{x:x-rect.left,y:y-rect.top}
}
export function kit(dark,logo){
  const color=dark?'#121b29':'#f7fbff',edge=dark?'#ecf4ff':'#0e1b31',line=dark?'#bccbd9':'#e9f5ff'
  return '<svg viewBox="0 0 80 72" aria-hidden="true"><path fill="'+color+'" stroke="'+line+'" stroke-width="1.7" stroke-linejoin="round" d="M29 6L13 12 2 45l12 6 8-16-3 30h42l-3-30 8 16 12-6-11-33-16-6Q40 16 29 6Z"/><path fill="'+edge+'" d="M28 6Q40 15 52 6l-4 7-8 5-9-5ZM21 52h38v5H21zM7 29l13 5-2 5-12-5zM73 29 60 34l2 5 12-5z"/><path d="M20 60h40M6 37l11 5M74 37l-11 5" stroke="'+edge+'" stroke-width="2.4"/><image x="27" y="20" width="26" height="29" href="'+logo+'"/></svg>'
}
export class Sound {
  constructor(){this.enabled=true}
  start(){
    if(!this.enabled)return
    try{
      const Engine=window.AudioContext||window.webkitAudioContext
      if(!Engine)return
      if(!this.ac)this.ac=new Engine()
      if(this.ac.state==='suspended')this.ac.resume().catch(()=>{})
    }catch{}
  }
  play(event){
    if(!this.enabled||!this.ac)return
    const ac=this.ac
    const tone=(freq,duration,type='sine',volume=.055,wait=0,end=freq)=>{
      const o=ac.createOscillator(),amp=ac.createGain(),at=ac.currentTime+wait
      o.type=type;o.frequency.setValueAtTime(freq,at)
      o.frequency.exponentialRampToValueAtTime(end,at+duration)
      amp.gain.setValueAtTime(.0001,at)
      amp.gain.exponentialRampToValueAtTime(volume,at+.01)
      amp.gain.exponentialRampToValueAtTime(.0001,at+duration)
      o.connect(amp);amp.connect(ac.destination);o.start(at);o.stop(at+duration+.02)
    }
    if(event==='goal'||event==='final'||event==='break'){
      for(let f of [139,175,207])tone(f,1.6,'sawtooth',.037,0,f*.97)
      if(event==='goal')for(let n=0;n<4;n++)tone([392,493,587,784][n],.37,'triangle',.09,.4+n*.124)
    }else if(event==='penalty'||event==='save'){
      tone(1740,.27,'sine',.07,0,2230);tone(2030,.31,'sine',.034,.01,1930)
      if(event==='penalty')tone(1900,.34,'sine',.052,.19,2160)
    }else if(event==='post'){tone(993,.52,'triangle',.09);tone(1514,.34,'sine',.047)}
    else if(['shot','pass','catch','hit','block','board','drop'].includes(event)){
      tone(160,.12,'triangle',event==='hit'?.19:.12,0,42)
      tone(event==='shot'?1150:580,.052,'square',event==='shot'?.036:.016,0,130)
    }else if(event==='tap')tone(460,.13,'triangle',.075,0,750)
  }
}
