// Les durées sont exprimées en secondes au cadran de la patinoire.
export class Box {
  constructor(){
    this.list = []
    this.seq = 0
    this.counts = [0,0]
  }
  active(s){return this.list.filter(p=>p.side===s && p.state==='clock')}
  strength(s){return 5-this.active(s).length}
  out(id){return this.list.some(p=>p.id===id)}
  record(player,reason,state,paired=false){
    if(this.out(player.id)) throw Error('Joueur déjà au banc des punitions')
    this.counts[player.side]++
    this.list.push({id:player.id,side:player.side,state,reason,left:120,paired,index:this.seq++})
  }
  minor(player,reason){
    this.record(player,reason,this.strength(player.side)>3?'clock':'wait')
  }
  pair(a,b){
    const state = this.active(0).length+this.active(1).length ? 'offset' : 'clock'
    this.record(a,'Rudesse',state,true)
    this.record(b,'Rudesse',state,true)
  }
  startNext(s){
    for(const p of this.list){
      if(this.strength(s)<=3) break
      if(p.side===s && p.state==='wait') p.state='clock'
    }
  }
  goal(side){
    const other=1-side
    if(this.strength(side)<=this.strength(other))return false
    const short=this.active(other).filter(p=>!p.paired).sort((a,b)=>a.left-b.left||a.index-b.index)[0]
    if(!short)return false
    this.list=this.list.filter(p=>p!==short)
    this.startNext(other)
    return true
  }
  whistle(){
    this.list=this.list.filter(p=>p.state!=='hold')
  }
  tick(dt){
    let change=false
    while(dt>1e-7){
      const running=this.list.filter(p=>p.state==='clock'||p.state==='offset')
      if(!running.length)break
      const delta=Math.min(dt,...running.map(p=>p.left))
      dt-=delta
      for(const p of running)p.left-=delta
      const expired=running.filter(p=>p.left<=1e-7)
      for(const p of expired){
        p.left=0
        if(p.state==='offset'||this.list.some(q=>q.side===p.side&&q.state==='wait')){
          p.state='hold'
        }else this.list=this.list.filter(q=>q!==p)
      }
      if(expired.length){
        this.startNext(0)
        this.startNext(1)
        // Lorsqu'une place se libère, le premier retenu peut quitter le banc.
        for(const s of [0,1]){
          const h=this.list.find(p=>p.side===s && p.state==='hold' && !p.paired)
          if(h && this.strength(s)>3)this.list=this.list.filter(q=>q!==h)
        }
        change=true
      }
    }
    return change
  }
}

export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
export function clockText(t){
  const n=Math.max(0,Math.ceil(t-1e-7))
  return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
}
export function lineFor(group,attack,defence,box){
  const side=group[0].side, n=box.strength(side)
  const pick=(offset,count,start,span)=>{
    let a=[]
    for(let i=0;i<span&&a.length<count;i++){
      const p=group[offset+((start+i)%span)]
      if(!box.out(p.id))a.push(p)
    }
    return a
  }
  const att=pick(0,n-2,attack*3,12), def=pick(12,2,defence*2,6)
  const selected=[...att,...def]
  for(const p of group){
    if(selected.length>=n)break
    if(!p.goalie&&!selected.includes(p)&&!box.out(p.id))selected.push(p)
  }
  return selected
}
