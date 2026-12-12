import { squads } from './teams.js'

// Le sommaire appartient à une seule partie. Les numéros peuvent être partagés.
export class Scorebook {
  constructor(){
    this.goals=[]
    this.totals=[0,0]
    this.resetChain()
  }
  resetChain(){
    this.chain=[]
    this.last=[null,null]
  }
  possession(p){
    if(p.goalie)return
    const a=squads[p.side][p.slot]
    this.last[p.side]=a
    if(this.chain[0]?.side!==a.side)this.chain=[]
    this.chain=[a,...this.chain.filter(other=>other.id!==a.id)].slice(0,3)
  }
  record(side,period,left){
    const clean=this.chain[0]?.side===side
    const scorer=this.last[side]
    const assists=clean?this.chain.slice(1,3):[]
    const goal={side,period,elapsed:1200-left,scorer,assists}
    this.totals[side]++
    this.goals.push(goal)
    this.resetChain()
    return goal
  }
  summary(side){
    const rows=squads[side].map(player=>({player,goals:0,assists:0,points:0}))
    const periods=[0,0,0]
    const events=this.goals.filter(g=>g.side===side)
    for(const g of events){
      periods[g.period-1]++
      if(g.scorer){
        rows[g.scorer.slot].goals++
        rows[g.scorer.slot].points++
      }
      for(const a of g.assists){
        rows[a.slot].assists++
        rows[a.slot].points++
      }
    }
    rows.sort((a,b)=>b.points-a.points||b.goals-a.goals||a.player.slot-b.player.slot)
    return {rows,periods,events}
  }
}
