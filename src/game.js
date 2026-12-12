import { squads } from './teams.js'
import { Scorebook } from './score.js'
import { Box, clamp, lineFor } from './rules.js'

export const rink={x:570,y:256,r:110,net:502,mouth:48,depth:37}
const {x:X,y:Y,r:R,net:G,mouth:M}=rink
const length=(x,y)=>Math.hypot(x,y)
const dist=(p,q)=>length(p.x-q.x,p.y-q.y)
const approach=(v,t,m)=>v+clamp(t-v,-m,m)
const shotGraceSeconds=2
const levels=[
  {pace:.89,react:.60,strip:.46,save:.945,err:1.31},
  {pace:.95,react:.47,strip:.61,save:1,err:1.04},
  {pace:1.04,react:.29,strip:.88,save:1.12,err:.82}
]
export function confine(p,r,bounce=0){
  const x=clamp(p.x,-X+R,X-R),y=clamp(p.y,-Y+R,Y-R)
  const d=length(p.x-x,p.y-y)
  if(d<=R-r)return false
  const nx=(p.x-x)/d,ny=(p.y-y)/d
  p.x=x+nx*(R-r)
  p.y=y+ny*(R-r)
  const dot=(p.vx*nx+p.vy*ny)
  if(dot>0){p.vx-=(1+bounce)*dot*nx;p.vy-=(1+bounce)*dot*ny}
  return true
}
export function neutral(){return {x:0,y:0,boost:false}}

export class Game {
  constructor({team=0,lineup,difficulty=1,minutes=2,random=Math.random,emit=()=>{},demo=false}={}){
    this.user=team
    // L'ordre décrit les postes. Le slot d'origine identifie toujours le joueur au sommaire.
    this.rosters=squads.slice()
    if(lineup){
      const club=squads[team]
      if(lineup.length!==club.length||lineup[18]!==club[18]||!club.every(p=>lineup.includes(p))){
        throw new Error('Alignement incomplet ou invalide')
      }
      this.rosters[team]=lineup.slice()
    }
    this.level=levels[difficulty]
    this.difficulty=difficulty
    this.rng=random
    this.demo=demo
    this.emit=emit
    this.rate=20/minutes
    this.period=1
    this.left=1200
    this.book=new Scorebook()
    this.score=this.book.totals
    this.relief=null
    this.box=new Box()
    this.att=0
    this.def=0
    this.sk=[]
    this.keepers=[]
    this.total=0
    this.protectedUntil=new Map()
    this.remainder=0
    this.benchTime=0
    this.ref={x:-40,y:-195,angle:0,step:0}
    this.effects=[]
    this.pending=null
    // Chaque club a son propre délai, en secondes du cadran de la patinoire.
    this.foulWait=[0,1].map(()=>60+this.rng()*1250)
    this.event=null
    this.tap=0
    this.stamina=1
    this.controlLock=0
    this.input=neutral()
    this.faceoff(0,0,2.25)
  }
  dir(s){return ((this.period%2===1)!==Boolean(s))?1:-1}
  get human(){return this.sk.find(p=>p.id===this.selected)}
  get onAttack(){return this.puck.owner?.side===this.user}
  get userShotInFlight(){return this.puck.flight?.kind==='shot'&&this.puck.last.side===this.user}
  shotProtected(p){return (this.protectedUntil.get(p.id)??0)-this.total>1e-7}
  get inPlay(){return this.phase==='play'}
  get periodTeams(){return this.dir(0)>0?[0,1]:[1,0]}
  squad(s){return this.sk.filter(p=>p.side===s)}
  goalie(s){return this.keepers[s]}
  nearest(s,target,ignore){
    let best=1e8,chosen
    for(const p of this.sk){
      if(p.side!==s||p===ignore)continue
      const d=dist(p,target)+p.stun*180
      if(d<best){best=d;chosen=p}
    }
    return chosen
  }
  send(type,data={}){this.emit(type,data)}
  particles(x,y,n,kind='ice'){
    if(this.demo)return
    for(let k=0;k<n;k++){
      const a=this.rng()*6.283,s=30+this.rng()*135
      this.effects.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:.18+this.rng()*.3,kind})
    }
  }
  spawn(s,a,tx,ty){
    const d=this.dir(s)
    const n=a.length-2
    return a.map((p,i)=>{
      const back=i>=n
      const wing=back?(i===n?-1:1):n===3?i-1:n===2?i:0
      // La gauche et la droite sont celles du joueur face au but adverse.
      const lane=back?d*wing*95:n===2&&wing===1?(ty>0?-101:101):d*wing*113
      const delta=back?220:wing===0?28:78
      const px=tx-d*delta
      const x=clamp(px,-G+18,G-18)
      const y=clamp(ty+lane,-Y+30,Y-30)
      return {...p,back,wing,lane,x,y,vx:0,vy:0,angle:d>0?0:Math.PI,
        phase:this.rng()*6.28,stun:0,lock:0,swing:0,hit:0,skillWait:0,think:0,aim:0}
    })
  }
  units(x=0,y=0){
    return this.rosters.flatMap((roster,s)=>this.spawn(s,lineFor(roster,this.att,this.def,this.box),x,y))
  }
  refresh(change=false){
    const old=this.sk, current=this.human
    const next=this.units()
    const carrier=this.puck.owner
    this.relief=null
    if(carrier&&!this.box.out(carrier.id)&&!next.some(p=>p.id===carrier.id)){
      // Le porteur finit son jeu avant de rentrer au banc.
      const idx=next.findIndex(p=>p.side===carrier.side&&p.back===carrier.back)
      if(idx!==-1){
        this.relief=carrier.id
        const {back,wing,lane}=next[idx]
        next[idx]={...carrier,back,wing,lane}
      }
    }
    const occupied=new Set(next.map(p=>p.id))
    const free=old.filter(p=>!occupied.has(p.id))
    for(const player of next){
      let source=old.find(p=>p.id===player.id)
      if(!source){
        const j=free.findIndex(q=>q.side===player.side && q.back===player.back)
        const k=j===-1?free.findIndex(q=>q.side===player.side):j
        if(k!==-1)source=free.splice(k,1)[0]
      }
      if(source){
        for(const f of ['x','y','vx','vy','angle','phase','stun','lock','hit','swing','skillWait','think','aim'])player[f]=source[f]
        if(source===this.puck.owner)this.puck.owner=player
        if(source===current)this.selected=player.id
      }else{
        player.x=70*this.dir(player.side)
        player.y=Y-27
        player.vy=-100
      }
    }
    this.sk=next
    if(this.puck.owner&&!next.includes(this.puck.owner))this.freePuck()
    if(!this.human)this.selected=this.nearest(this.user,this.puck).id
    if(this.onAttack)this.selected=this.puck.owner.id
    if(change)this.send('line')
  }
  shift(force=false){
    if(!force&&(!this.inPlay||this.benchTime<3||this.pending||this.charging!=null||this.puck.flight))return false
    this.att=(this.att+1)%4
    this.def=(this.def+1)%3
    this.benchTime=0
    if(this.inPlay)this.refresh(true)
    return true
  }
  faceoff(x=0,y=0,delay=1.35){
    this.phase='face'
    this.book.resetChain()
    this.relief=null
    this.event=null
    this.box.whistle()
    if(this.benchTime>this.shiftAfter*.55)this.shift(true)
    this.sk=this.units(x,y)
    this.keepers=this.rosters.map((roster,side)=>({...roster[18],x:-this.dir(side)*(G-20),y:0,vx:0,vy:0,down:0,stun:0,angle:this.dir(side)>0?0:Math.PI,phase:0}))
    this.puck={x,y,vx:0,vy:0,owner:null,flight:null,age:0,last:null}
    this.selected=this.nearest(this.user,this.puck).id
    this.controlLock=0
    this.charging=null
    this.pending=null
    this.tap=0
    this.delay=delay
    this.input=neutral()
    this.ref.x=x
    this.ref.y=y-93
    this.ref.angle=1.5
    this.effects=[]
    this.send('face')
  }
  get shiftAfter(){return 185/this.rate}
  drop(){
    const edge=this.tap>0?.84:[.60,.5,.43][this.difficulty]
    const s=this.rng()<(this.demo?.5:edge)?this.user:1-this.user
    this.phase='play'
    const p=this.nearest(s,this.puck)
    this.give(p)
    this.puck.owner.think=.38
    this.send('drop')
  }
  give(p){
    const was=this.puck.flight
    if(this.pending&&this.pending.who.side===p.side){
      this.assess()
      return
    }
    this.book.possession(p)
    this.puck.owner=p
    this.puck.flight=null
    this.puck.age=0
    this.puck.last=p
    p.think=(p.side===this.user?.50:this.level.react)*(.68+this.rng()*.4)
    p.aim=(this.rng()-.5)*172
    this.charging=null
    if(p.side===this.user){this.selected=p.id;this.controlLock=.45}
    else if(this.controlLock<=0){this.selected=this.nearest(this.user,p).id}
    if(was)this.send('catch')
    this.stick()
  }
  stick(){
    const b=this.puck,p=b.owner
    b.x=p.x+Math.cos(p.angle)*24
    b.y=p.y+Math.sin(p.angle)*24
    b.vx=p.vx;b.vy=p.vy
    confine(b,5)
    if(Math.abs(b.y)<M+4)b.x=clamp(b.x,-G+5,G-5)
  }
  freePuck(){
    const b=this.puck
    if(b.owner)b.owner.lock=.27
    this.charging=null
    b.age=0
    b.owner=null
    b.flight=null
  }
  launch(p,angle,speed,kind,to=null){
    this.freePuck()
    const b=this.puck
    const distance=Math.abs(p.x)>G-30?9:22
    b.x=p.x+Math.cos(angle)*distance;b.y=p.y+Math.sin(angle)*distance
    b.vx=Math.cos(angle)*speed;b.vy=Math.sin(angle)*speed
    b.last=p;b.flight={kind,to,from:p.id}
    p.angle=angle;p.swing=.25;p.lock=.26
    // Temps réel de simulation, sans accélération du cadran. L'identifiant
    // suit le tireur même si une rotation recrée les patineurs sur la glace.
    if(kind==='shot')this.protectedUntil.set(p.id,this.total+shotGraceSeconds)
    if(to&&to.side===this.user){this.selected=to.id;this.controlLock=.85}
    this.send(kind)
  }
  shoot(power=.5,ai=false){
    const p=this.puck.owner
    if(!this.inPlay||!p||p.stun>0)return
    const d=this.dir(p.side),dx=d*G-p.x, keeper=this.goalie(1-p.side)
    const val=ai?0:this.input.y
    const sign=Math.abs(val)>.22?Math.sign(val):Math.abs(keeper.y)>4?-Math.sign(keeper.y):this.rng()>.5?1:-1
    const target=sign*(23+10*power)
    const error=(this.rng()+this.rng()-1)*p.scatter*(ai&&p.side!==this.user?this.level.err:1)*(1.4-.42*power)
    const angle=Math.atan2(target-p.y,dx)+error
    this.launch(p,angle,p.release*(.84+.34*power),'shot')
  }
  pass(ai=false){
    const p=this.puck.owner
    if(!this.inPlay||!p)return
    const d=this.dir(p.side)
    const directed=!ai&&length(this.input.x,this.input.y)>.3
    let best=-Infinity,to
    for(const m of this.sk){
      if(m.side!==p.side||p===m||m.stun>0)continue
      const l=Math.max(1,dist(p,m)),ax=(m.x-p.x)/l,ay=(m.y-p.y)/l
      const safe=dist(m,this.nearest(1-m.side,m))
      let score=(directed?(ax*this.input.x+ay*this.input.y)*5:ax*d*1.35)+Math.min(safe,170)/140-l/600
      if(l<48)score-=1.3
      if(ai)score+=.5*d*m.x/G+this.rng()*.55
      if(score>best){best=score;to=m}
    }
    if(!to)return
    const t=Math.min(.45,dist(p,to)/p.feed)
    const angle=Math.atan2(to.y+to.vy*t*.81-p.y,to.x+to.vx*t*.81-p.x)+(this.rng()+this.rng()-1)*p.drift
    this.launch(p,angle,p.feed,'pass',to)
  }
  act(key){
    if(this.phase==='face'&&key==='pass'&&this.delay<=.7){this.tap=.7;return}
    if(!this.inPlay||this.demo)return
    const h=this.human
    if(key==='shift'){if(!this.shift())this.send('busy');return}
    if(key==='pass'){
      if(this.onAttack){this.pass();return}
      this.selected=(this.nearest(this.user,this.puck)===h?this.nearest(this.user,this.puck,h):this.nearest(this.user,this.puck)).id
      this.controlLock=1.6
    }
    if(key==='press'){
      if(this.onAttack){this.charging=0;return}
      // Le bouton Tir ne devient pas Contact pendant le trajet de notre tir.
      if(this.userShotInFlight)return
      if(h.stun<=0&&h.skillWait<=0){
        h.skillWait=.86
        const target=this.puck.owner||this.puck
        const a=Math.atan2(target.y-h.y,target.x-h.x)
        h.hit=.21;h.angle=a;h.vx=Math.cos(a)*335;h.vy=Math.sin(a)*335
      }
    }
    if(key==='release'&&this.charging!=null&&this.onAttack)this.shoot(this.charging)
  }
  next(){
    if(this.phase!=='break')return
    this.period++
    this.left=1200
    this.shift(true)
    this.faceoff(0,0,2)
  }
  stop(type,seconds,info={}){
    this.phase='event'
    this.event={type,...info}
    this.box.whistle()
    this.delay=seconds
    this.charging=null
    this.send(type,this.event)
  }
  signal(who,reason,pair=null){
    if(!this.inPlay||this.pending||this.box.out(who.id))return
    // En cas de rudesse simultanée, examiner chaque joueur séparément.
    if(pair&&this.shotProtected(pair))pair=null
    if(this.shotProtected(who)){
      if(!pair)return
      who=pair
      pair=null
    }
    // Une faute signalée peut être annulée par un but. Dans les deux cas,
    // elle ne repousse pas la prochaine faute possible du club adverse.
    this.foulWait[who.side]=45+this.rng()*1710
    if(pair)this.foulWait[pair.side]=45+this.rng()*1710
    this.pending={who,reason,pair}
    this.send('arm')
    if(pair||this.puck.owner?.side===who.side)this.assess()
  }
  assess(){
    if(!this.pending)return
    const {who,reason,pair}=this.pending
    if(pair)this.box.pair(who,pair)
    else this.box.minor(who,reason)
    this.pending=null
    const x=pair?0:-this.dir(who.side)*360
    const y=pair?0:(this.puck.y<0?-118:118)
    this.stop('penalty',2.05,{who,pair,reason,x,y})
  }
  goal(side){
    const goal=this.book.record(side,this.period,this.left)
    const ended=this.box.goal(side)
    const who=goal.scorer
    const next=this.pending
    if(next&&(ended||next.who.side===side))this.box.minor(next.who,next.reason)
    this.pending=null
    this.particles(this.dir(side)*G,0,85,'goal')
    this.stop('goal',2.25,{side,who,assists:goal.assists,x:0,y:0})
  }
  freeze(s){
    if(this.pending){this.assess();return}
    this.stop('save',.72,{side:s,x:-this.dir(s)*360,y:this.puck.y<0?-118:118})
  }
  // Le cadran et la physique avancent par centièmes, même si une image tarde.
  advance(seconds,input=neutral()){
    this.remainder+=Math.max(0,seconds)
    while(this.remainder>=.01-1e-9){
      if(this.phase==='break'||this.phase==='final')break
      this.remainder-=.01
      this.update(.01,input)
    }
    if(this.phase==='break'||this.phase==='final')this.remainder=0
  }
  update(dt,input=neutral()){
    this.input=input
    this.total+=dt
    for(const fx of this.effects){fx.life-=dt;fx.x+=fx.vx*dt;fx.y+=fx.vy*dt;fx.vx*=.96;fx.vy*=.96}
    if(this.effects.length)this.effects=this.effects.filter(fx=>fx.life>0)
    if(this.phase==='event'){
      this.delay-=dt
      if(this.delay<=0)this.faceoff(this.event.x,this.event.y,1.04)
      return
    }
    if(this.phase==='face'){
      this.delay-=dt
      if(this.delay<=0)this.drop()
      return
    }
    if(!this.inPlay)return
    const delta=Math.min(this.left,dt*this.rate)
    this.left-=delta
    this.foulWait[0]-=delta
    this.foulWait[1]-=delta
    this.benchTime+=dt
    this.controlLock-=dt
    if(this.box.tick(delta)||(this.relief!=null&&this.puck.owner?.id!==this.relief&&!this.puck.flight))this.refresh()
    if(this.left<=1e-6){
      if(this.pending){this.box.minor(this.pending.who,this.pending.reason);this.pending=null}
      this.box.whistle()
      this.left=0
      this.charging=null
      this.phase=this.period<3?'break':'final'
      this.send(this.phase)
      return
    }
    if(this.benchTime>=this.shiftAfter&&!this.puck.owner&&!this.puck.flight)this.shift()
    else if(this.benchTime>this.shiftAfter+2)this.shift()
    const b=this.puck
    if(!this.onAttack&&this.controlLock<=0){
      const closest=this.nearest(this.user,b)
      if(dist(closest,b)+55<dist(this.human,b))this.selected=closest.id
    }
    if(this.charging!=null)this.charging=Math.min(1,this.charging+dt*1.65)
    if(this.stamina<=.02)this.tired=true
    if(this.stamina>.45)this.tired=false
    const boost=input.boost&&this.stamina>.02&&!this.tired
    this.stamina=clamp(this.stamina+dt*(boost?-.52:.27),0,1)
    const chasers=[0,1].map(s=>this.nearest(s,b))
    for(const p of this.sk){
      p.stun-=dt;p.lock-=dt;p.think-=dt;p.swing-=dt;p.hit-=dt;p.skillWait-=dt
      if(p.stun<=0&&p.hit<=0){
        if(!this.demo&&p===this.human){
          const speed=p.stride*(boost?1.35:1.03)*(this.charging!=null?.88:1)
          this.glide(p,input.x,input.y,speed,dt)
        }else this.computer(p,dt,chasers[p.side])
      }
      if(p.stun>0){p.vx*=Math.exp(-dt*6);p.vy*=Math.exp(-dt*6)}
      p.x+=p.vx*dt;p.y+=p.vy*dt
      p.phase+=dt*(2+length(p.vx,p.vy)/16)
      confine(p,17)
      this.netGuard(p)
    }
    this.contacts()
    if(!this.inPlay)return
    this.moveRef(dt)
    this.moveKeepers(dt)
    if(!this.inPlay)return
    if(b.owner)this.stick()
    else this.loose(dt)
    if(this.inPlay&&b.owner)this.poke(dt)
  }
  glide(p,x,y,speed,dt){
    const l=length(x,y)
    if(l>1){x/=l;y/=l}
    const f=1-Math.exp(-dt*(l>.04?p.drive:5.4))
    p.vx+=(x*speed-p.vx)*f
    p.vy+=(y*speed-p.vy)*f
    if(l>.1&&p.swing<=0){
      const a=Math.atan2(y,x)-p.angle
      p.angle+=Math.atan2(Math.sin(a),Math.cos(a))*Math.min(1,dt*17)
    }
  }
  computer(p,dt,chaser){
    const b=this.puck,d=this.dir(p.side),opp=p.side!==this.user
    const pace=opp?this.level.pace:.96,own=b.owner===p,forward=p.x*d
    let tx,ty
    if(own){
      const delta=G-forward
      const nearest=this.nearest(1-p.side,p),under=dist(nearest,p)
      const close=delta<189&&Math.abs(p.y)<151
      if(p.think<=0 && b.age>.46){
        if((close||delta<108||under<50&&delta<319)&&delta>22){
          this.shoot(.4+this.rng()*.55,true)
          return
        }
        if(delta<15||under<66||this.rng()<.105){this.pass(true);return}
        p.think=.3+this.rng()*.33
      }
      tx=d*(G-106)
      ty=p.aim*clamp(delta/385,.18,1)
      if(under<162&&under>35&&nearest.x*d>forward&&delta>180)
        ty+=p.y>=nearest.y?138:-138
      if(delta<35){tx=d*(G-114);ty=0}
    }else if(b.flight?.to?.id===p.id){
      tx=b.x+b.vx*.17
      ty=b.y+b.vy*.17
    }else if(!b.owner&&p===chaser){
      tx=b.x+b.vx*.085;ty=b.y+b.vy*.085
    }else if(b.owner?.side===p.side||(!b.owner&&b.last?.side===p.side&&b.flight)){
      const toward=b.x*d
      tx=d*(p.back?clamp(toward-181,-389,225):clamp(toward+118+(p.wing===0?37:0),-314,383))
      ty=(p.lane||((b.y<0?1:-1)*62))+(p.back?.13:.21)*b.y
      if(!p.back&&Math.abs(ty-b.y)<62&&Math.abs(tx-b.x)<112)ty+=ty>=0?69:-69
    }else{
      if(chaser===p){
        tx=b.x+b.vx*.12
        ty=b.y+b.vy*.12
      }else{
        const toward=b.x*d
        const shade=p.back?.32:.54
        tx=d*(p.back?clamp(toward-148,-400,116):clamp(toward-20,-294,375))
        ty=b.y*shade+(p.lane||32)*(p.back?.73:.93)
        if(p.back&&toward<-292&&p.lane*b.y>0){ty=b.y*.68;tx=d*Math.max(-415,toward-40)}
      }
    }
    tx=clamp(tx,-544,544);ty=clamp(ty,-230,230)
    if(Math.abs(p.x)>G-55&&Math.abs(p.y)<M+39&&Math.sign(tx)===Math.sign(p.x)&&Math.abs(tx)>G){
      ty=(ty<0?-1:1)*(M+44)
    }
    const dx=tx-p.x,dy=ty-p.y,scale=Math.max(own?18:34,length(dx,dy))
    this.glide(p,dx/scale,dy/scale,p.stride*pace*(own?.97:1.02),dt)
  }
  netGuard(p){
    if(Math.abs(p.x)>G-16&&Math.abs(p.x)<G+rink.depth+13&&Math.abs(p.y)<M+13){
      const x=Math.abs(p.x)
      if(x<G+4){p.x=Math.sign(p.x)*(G-16);p.vx=0}
      else if(x>G+rink.depth){p.x=Math.sign(p.x)*(G+rink.depth+13);p.vx=0}
      else {p.y=(p.y<0?-1:1)*(M+13);p.vy=0}
    }
  }
  stickFoul(defender,carrier){
    if(this.pending||this.foulWait[defender.side]>0||this.shotProtected(defender))return
    const roll=this.rng()
    if(roll<.07)this.signal(defender,'Rudesse',carrier)
    else this.signal(defender,roll<.38?'Accrochage':roll<.69?'Faire trébucher':'Coup de bâton')
  }
  contacts(){
    const n=this.sk.length
    for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
      const a=this.sk[i],b=this.sk[j]
      let dx=b.x-a.x,dy=b.y-a.y
      const l=length(dx,dy)||.01
      if(l>39)continue
      dx/=l;dy/=l
      if(l<32){
        const f=(32-l)*.5
        a.x-=dx*f;a.y-=dy*f;b.x+=dx*f;b.y+=dy*f
        confine(a,16);confine(b,16);this.netGuard(a);this.netGuard(b)
      }
      if(a.side===b.side||a.stun>0||b.stun>0)continue
      const h=a.hit>0?a:b.hit>0?b:null,other=h===a?b:a
      const carrier=this.puck.owner
      if(h){
        const carrying=other===carrier
        const late=!carrying&&!(this.puck.last===other&&this.puck.age<.3)
        // Une charge sur le porteur en pleine glace est régulière. Pour une
        // charge contre la bande, vérifier aussi le sens du contact et les coins.
        const nx=other.x-clamp(other.x,-X+R,X-R),ny=other.y-clamp(other.y,-Y+R,Y-R)
        const boarding=carrying&&length(nx,ny)>R-48&&h.vx*nx+h.vy*ny>0
        h.hit=0
        this.send('hit')
        other.vx=h.vx*.65;other.vy=h.vy*.65;other.stun=.57
        this.particles(other.x,other.y,16)
        if(carrying){this.freePuck();this.puck.vx=h.vx*.54;this.puck.vy=h.vy*.54}
        if(!this.pending&&(late||boarding)&&!this.shotProtected(h)){
          // Les gestes risqués répétés augmentent le risque de punition.
          this.foulWait[h.side]-=1.5*this.rate
          if(this.foulWait[h.side]<=0){
            this.signal(h,boarding?'Donner de la bande':'Obstruction')
            if(!this.puck.owner)this.assess()
            return
          }
        }
        continue
      }
      if(this.pending)continue
      const approachA=a.vx*dx+a.vy*dy,approachB=-b.vx*dx-b.vy*dy
      if(carrier===a||carrier===b){
        const defender=carrier===a?b:a
        if((defender===a?approachA:approachB)>40)this.stickFoul(defender,carrier)
      }else if(Math.max(approachA,approachB)>95&&approachA+approachB>60){
        const offender=approachA>approachB?a:b
        if(this.foulWait[offender.side]<=-45){
          this.signal(offender,'Obstruction')
          if(!carrier)this.assess()
        }
      }
      if(!this.inPlay||this.pending)return
    }
  }
  poke(dt){
    const b=this.puck,carrier=b.owner
    b.age+=dt
    if(b.age<.31)return
    const p=this.nearest(1-carrier.side,b)
    if(!p||p.stun>0||p.lock>0)return
    const l=Math.min(dist(p,b),dist(p,carrier)+4)
    const assist=p.side===this.user?(p===this.human?1.16:.64):this.level.strip
    if(l<43&&this.rng()<dt*assist*3.1){
      p.swing=.13;carrier.lock=.43
      this.stickFoul(p,carrier)
      if(this.inPlay)this.give(p)
    }
  }
  moveKeepers(dt){
    const b=this.puck
    for(const k of this.keepers){
      const d=this.dir(k.side),x=d*b.x+G
      k.down-=dt
      const q=clamp(b.y*Math.min(.85,69/Math.max(66,x)),-M+11,M-11)
      const pace=k.side===this.user?1:this.level.save
      k.y=approach(k.y,q,k.slide*pace*dt*(k.down>0?.29:1))
      k.x=approach(k.x,d*(-G+clamp(x*.16,12,27)),dt*89)
      k.angle=Math.atan2(b.y-k.y,b.x-k.x)
      if(b.owner&&b.owner.side!==k.side&&dist(k,b)<25)this.freeze(k.side)
    }
  }
  moveRef(dt){
    const a=this.ref,b=this.puck
    const dx=clamp(b.x*.69,-330,330)-a.x,dy=(b.y>60?-202:b.y< -60?202:(a.y<0?-202:202))-a.y
    const k=Math.min(1,dt*168/Math.max(1,length(dx,dy)))
    a.x+=dx*k;a.y+=dy*k
    a.angle=Math.atan2(b.y-a.y,b.x-a.x)
    a.step+=dt*10
  }
  loose(dt){
    if(!this.inPlay)return
    const b=this.puck
    b.age+=dt
    const prev=b.x
    b.x+=b.vx*dt;b.y+=b.vy*dt
    const drag=Math.exp(-dt*(b.flight?.kind==='shot'?.36:1.05))
    b.vx*=drag;b.vy*=drag
    let v=length(b.vx,b.vy)
    const d=b.x>=0?1:-1,def=this.dir(0)===d?1:0,k=this.goalie(def)
    if(d*b.vx>0 && Math.abs(b.x-k.x)<13 && prev*d<G && k.down<=0){
      const radius=def===this.user?24:24*this.level.save
      const dy=b.y-k.y
      if(Math.abs(dy)<radius+3 && Math.abs(b.y)<M+7){
        k.down=.48
        this.send('block')
        if(this.rng()<.16||v<255){this.freeze(def);return}
        this.particles(b.x,b.y,8)
        b.vx=-d*(145+this.rng()*155);b.vy=(dy<0?-1:1)*(130+this.rng()*159)
        b.flight=null;b.x=k.x-d*17;b.age=0
        return
      }
    }
    if(d*prev<G&&d*b.x>=G&&Math.abs(b.y)<M-4){
      this.goal(1-def)
      return
    }
    if(Math.abs(b.x)>G-3&&Math.abs(b.x)<G+rink.depth+4&&Math.abs(b.y)<M+4){
      if(d*prev<G-2){b.vx=-d*Math.abs(b.vx)*.72;b.x=d*(G-4);this.send('post')}
      else if(d*prev>G+rink.depth+2){b.vx=-b.vx*.74;b.x=d*(G+rink.depth+5)}
      else{b.vy=-b.vy*.72;b.y=(b.y<0?-1:1)*(M+5)}
      b.flight=null
    }
    if(confine(b,5,.76)){
      b.flight=null
      if(v>148)this.send('board')
    }
    if(v<85||b.age>1.6)b.flight=null
    if(b.age>.08){
      let closest=null,range=999
      for(const p of this.sk){
        if(p.lock>0||p.stun>0)continue
        if(b.flight?.kind==='shot'&&p.side===b.last.side&&v>350)continue
        const target=b.flight?.to?.id===p.id, l=dist(p,b)
        const radius=target?p.touch+12:b.flight?.kind==='shot'&&v>365?9:b.flight&&p.side!==b.last.side?16:p.touch+4
        if(l<radius&&l<range){closest=p;range=l}
      }
      if(closest){
        if(b.flight?.kind==='shot'&&v>425){
          b.vx*=-.28;b.vy*=.4;b.flight=null;b.age=0;this.send('block')
        }else this.give(closest)
        return
      }
    }
    // Remise en jeu si la rondelle se coince derrière un filet.
    if(b.age>4.2&&v<20)this.freeze(def)
  }
}
