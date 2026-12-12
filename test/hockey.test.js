import test from 'node:test'
import assert from 'node:assert/strict'
import {squads} from '../src/teams.js'
import {Box,clockText,lineFor} from '../src/rules.js'
import {Scorebook} from '../src/score.js'
import {Game,confine} from '../src/game.js'

const [wh,bl]=squads
const situation=b=>[b.strength(0),b.strength(1)]
function fresh(seed=6,extra={}){
  const random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296)
  return new Game({random, ...extra})
}
test('Deux clubs fixes, quatre trios, trois duos et un gardien',()=>{
  const ids=new Set()
  for(const roster of squads){
    assert.equal(roster.length,19)
    assert.ok(roster[18].goalie)
    const selected=new Set()
    for(let i=0;i<12;i++){
      const line=lineFor(roster,i%4,i%3,new Box())
      assert.equal(line.length,5)
      assert.equal(line.filter(p=>p.slot>=12).length,2)
      for(const p of line)selected.add(p.id)
    }
    assert.equal(selected.size,18)
    const labels=new Set()
    for(const p of roster){
      assert.match(p.name,/^[\p{L}-]+$/u)
      labels.add(p.name+' '+p.no)
      ids.add(p.id)
      assert.equal('goals' in p||'points' in p||'overall' in p,false)
    }
    assert.equal(labels.size,19)
  }
  assert.equal(ids.size,38)
})
test('Mineures successives, troisième en attente, plancher de trois',()=>{
  const b=new Box()
  assert.deepEqual(situation(b),[5,5])
  b.minor(bl[0]);b.tick(20)
  assert.deepEqual(situation(b),[5,4])
  b.minor(bl[1]);b.tick(30);b.minor(bl[2])
  assert.deepEqual(situation(b),[5,3])
  assert.equal(b.list[2].state,'wait')
  b.tick(71)
  assert.equal(b.active(1).find(p=>p.id===bl[2].id).left,119)
  assert.ok(b.out(bl[0].id))
  b.whistle()
  assert.equal(b.out(bl[0].id),false)
  b.tick(19)
  assert.deepEqual(situation(b),[5,4])
  b.tick(100)
  assert.deepEqual(situation(b),[5,5])
})
test('Un but en supériorité libère seulement la mineure la plus courte',()=>{
  const b=new Box()
  b.minor(wh[1]);b.tick(8);b.minor(wh[0])
  assert.equal(b.goal(0),false)
  assert.deepEqual(situation(b),[3,5])
  assert.equal(b.goal(1),true)
  assert.equal(b.out(wh[1].id),false)
  assert.deepEqual(situation(b),[4,5])
  assert.equal(b.active(0)[0].left,120)
})
test('Quatre contre quatre et trois contre trois à punitions distinctes',()=>{
  const b=new Box()
  b.minor(bl[0]);b.tick(20);b.minor(wh[0])
  assert.deepEqual(situation(b),[4,4]);assert.equal(b.goal(1),false)
  b.minor(bl[1]);assert.deepEqual(situation(b),[4,3])
  b.minor(wh[1]);assert.deepEqual(situation(b),[3,3])
  b.tick(100);assert.deepEqual(situation(b),[3,4])
  b.tick(20);assert.deepEqual(situation(b),[5,5])
})
test('Deux mineures simultanées à cinq et une mineure supplémentaire',()=>{
  const b=new Box()
  b.pair(bl[1],wh[2])
  assert.deepEqual(situation(b),[4,4]);assert.equal(b.goal(1),false)
  b.tick(18);b.minor(wh[0])
  assert.equal(b.goal(1),true);assert.ok(!b.out(wh[0].id))
  assert.deepEqual(situation(b),[4,4])
  b.tick(102);assert.deepEqual(situation(b),[5,5])
})
test('Pénalités coïncidentes avec un avantage en cours',()=>{
  const b=new Box()
  b.minor(wh[0]);b.tick(35);b.pair(bl[0],wh[1])
  assert.deepEqual(situation(b),[4,5])
  b.tick(120)
  assert.deepEqual(situation(b),[5,5])
  assert.ok(b.out(bl[0].id))
  b.whistle()
  assert.equal(b.list.length,0)
})
test('Une punition exclut le fautif même après rotation',()=>{
  const g=fresh()
  const p=g.sk[0]
  g.box.minor(p,'Obstruction');g.faceoff()
  for(let i=0;i<12;i++){
    assert.equal(g.squad(0).length,4)
    assert.ok(!g.sk.some(q=>q.id===p.id))
    g.shift(true);g.faceoff()
  }
})
test('Chrono arrêté et changement de côté sans effacer la punition',()=>{
  const g=fresh()
  g.box.minor(wh[0]);g.left=.1
  g.update(.01)
  assert.equal(g.left,.1);assert.equal(g.box.active(0)[0].left,120)
  g.drop();g.update(.01)
  assert.equal(g.phase,'break')
  const time=g.box.active(0)[0].left
  g.next()
  assert.equal(g.dir(0),-1);assert.equal(g.period,2);assert.equal(g.left,1200)
  assert.equal(g.box.active(0)[0].left,time);assert.equal(g.squad(0).length,4)
  assert.equal(clockText(59.9),'01:00')
  assert.equal(clockText(1200),'20:00')
})
test('But avant le coup de sifflet sur une mineure différée',()=>{
  for(const adv of [false,true]){
    const g=fresh()
    if(adv)g.box.minor(bl[3])
    g.drop();g.give(g.squad(0)[1])
    const who=g.squad(1)[0]
    g.signal(who,'Accrochage')
    assert.equal(g.phase,'play')
    g.goal(0)
    assert.equal(g.box.out(who.id),adv)
    assert.ok(!g.box.out(bl[3].id))
    assert.deepEqual(g.box.counts,[0,adv?2:0])
  }
})
test('Le sommaire compte les mineures imposées, même simultanées ou terminées',()=>{
  const b=new Box()
  b.pair(wh[1],bl[0])
  b.minor(bl[2])
  b.tick(120);b.whistle()
  assert.deepEqual(b.counts,[1,2])
  assert.deepEqual(situation(b),[5,5])
  assert.deepEqual(fresh().box.counts,[0,0])
})
test('Les délais des deux clubs suivent le cadran et se figent au sifflet',()=>{
  for(const minutes of [1,2,4]){
    const g=fresh(58,{minutes})
    g.foulWait=[550,720]
    g.advance(.5)
    assert.deepEqual(g.foulWait,[550,720])
    g.drop()
    g.advance(.2)
    for(const [i,t] of [550,720].entries())assert.ok(Math.abs(g.foulWait[i]-(t-4/minutes))<1e-7)
    const before=g.foulWait[1]
    g.signal(g.squad(0)[0],'Accrochage')
    g.assess()
    g.advance(.7)
    assert.equal(g.foulWait[1],before)
  }
})
test('Les deux couleurs de l’ordinateur peuvent être punies pour une faute défensive',()=>{
  for(const team of [0,1]){
    const g=fresh(2,{team})
    g.drop()
    const carrier=g.squad(team)[0], defender=g.squad(1-team)[0]
    g.give(carrier)
    g.sk=[carrier,defender]
    Object.assign(carrier,{x:0,y:0,vx:0,vy:0})
    Object.assign(defender,{x:35,y:0,vx:-125,vy:0})
    g.foulWait[team]=200
    g.foulWait[1-team]=0
    g.rng=()=>.55
    g.contacts()
    assert.equal(g.pending.who.id,defender.id)
    assert.equal(g.box.counts[1-team],0)
    g.give(defender)
    assert.equal(g.phase,'event')
    assert.equal(g.box.strength(1-team),4)
    assert.equal(g.box.strength(team),5)
    assert.equal(g.box.counts[1-team],1)
    assert.equal(g.foulWait[team],200)
  }
})
test('Une mise en échec sur le porteur en pleine glace ne vaut pas une charge contre la bande',()=>{
  for(const y of [0,230]){
    const g=fresh()
    g.drop()
    const carrier=g.squad(1)[0],h=g.squad(0)[0]
    g.sk=[carrier,h]
    g.give(carrier)
    Object.assign(carrier,{x:0,y})
    Object.assign(h,{x:0,y:y-33,vx:0,vy:335,hit:.18})
    g.foulWait=[0,70]
    g.contacts()
    assert.equal(g.box.counts[0],y===0?0:1)
    assert.equal(g.foulWait[1],70)
    assert.equal(g.inPlay,y===0)
    if(y)assert.equal(g.event.reason,'Donner de la bande')
  }
})
test('Des mises en échec fréquentes ne privent plus le joueur de ses avantages numériques',()=>{
  let us=0,cpu=0,advantages=0
  for(const team of [0,1])for(const difficulty of [0,1,2]){
    const g=fresh(345+team+10*difficulty,{team,difficulty,minutes:1})
    let hadAdvantage=false
    for(let i=0;i<40000&&g.phase!=='final';i++){
      if(g.phase==='break')g.next()
      const h=g.human,dir=g.dir(team)
      const dx=(g.onAttack?dir*475:g.puck.x)-h.x,dy=(g.onAttack?0:g.puck.y)-h.y
      const distance=Math.max(10,Math.hypot(dx,dy))
      if(g.phase==='face'&&g.delay<.55)g.act('pass')
      if(g.inPlay){
        if(g.box.strength(team)>g.box.strength(1-team))hadAdvantage=true
        if(!g.onAttack&&distance<85&&i%27===0)g.act('press')
        if(g.onAttack&&dir*h.x>310&&g.charging==null)g.act('press')
        if(g.onAttack&&(g.charging>.4||dir*h.x>411))g.act('release')
      }
      g.update(.01,{x:dx/distance,y:dy/distance,boost:g.onAttack})
    }
    assert.equal(g.phase,'final')
    if(hadAdvantage)advantages++
    us+=g.box.counts[team]
    cpu+=g.box.counts[1-team]
  }
  assert.ok(advantages>=5)
  assert.ok(cpu/(us+cpu)>.30&&cpu/(us+cpu)<.70)
  assert.ok((us+cpu)/6>=4&&(us+cpu)/6<=13)
})
test('Mise au jeu, charge du tir, passe et poursuite de la rondelle',()=>{
  const g=fresh(5,{team:1})
  g.delay=.35;g.act('pass')
  assert.ok(g.tap)
  g.drop();const p=g.squad(1)[1];g.give(p)
  g.act('pass')
  assert.equal(g.puck.flight.kind,'pass')
  const receiver=g.puck.flight.to
  assert.equal(g.selected,receiver.id)
  g.give(receiver);g.act('press')
  for(let j=0;j<17;j++)g.update(.01)
  assert.ok(g.charging>0)
  g.act('release')
  assert.equal(g.puck.flight.kind,'shot')
  assert.ok(g.puck.vx<0)
})
test('Rebond de bande et but uniquement au franchissement du filet',()=>{
  const obj={x:580,y:0,vx:650,vy:0}
  assert.equal(confine(obj,5,.7),true);assert.ok(obj.vx<0)
  const g=fresh()
  g.drop();g.give(g.squad(0)[0]);g.freePuck()
  Object.assign(g.puck,{x:499,y:0,vx:630,vy:0})
  g.loose(.01)
  assert.deepEqual(g.score,[1,0]);assert.equal(g.event.type,'goal')
  assert.equal(g.book.summary(0).rows[0].goals,1)
  const remain=g.left;g.update(.2);assert.equal(g.left,remain)
})
test('Un porteur termine son jeu pendant un changement de ligne',()=>{
  const g=fresh()
  g.drop();const p=g.puck.owner;g.shift(true)
  assert.equal(g.puck.owner.id,p.id)
  assert.equal(g.squad(p.side).length,5)
  g.goal(p.side)
  assert.equal(g.book.goals[0].scorer.id,p.id)
  assert.equal(g.book.goals[0].assists.length,0)
})
test('Sommaire cumulatif par équipe, deux aides au plus et aucun doublon',()=>{
  const b=new Scorebook()
  for(const p of [wh[0],wh[1],wh[2],wh[1],wh[3],wh[3]])b.possession(p)
  const first=b.record(0,1,1150)
  assert.deepEqual(first.assists,[wh[1],wh[2]])
  assert.equal(first.elapsed,50)
  b.possession(bl[5]);b.record(1,2,780)
  b.possession(wh[0]);b.possession(wh[1]);b.record(0,3,450)
  const a=b.summary(0)
  assert.deepEqual(a.periods,[1,0,1]);assert.deepEqual(b.totals,[2,1])
  assert.deepEqual(b.summary(1).periods,[0,1,0])
  assert.equal(a.rows.find(r=>r.player===wh[1]).points,2)
  assert.equal(a.rows.reduce((n,r)=>n+r.assists,0),3)
  assert.equal(a.rows.length,19)
})
test('Changement de possession, arrêt, but sans aide et remise à zéro',()=>{
  const g=fresh();g.drop();g.give(g.squad(0)[2]);g.give(g.squad(1)[0]);g.give(g.squad(0)[1]);g.goal(0)
  assert.equal(g.book.goals[0].assists.length,0)
  g.faceoff();g.drop();g.faceoff()
  assert.equal(g.book.chain.length,0)
  assert.equal(fresh().book.goals.length,0)
})
test('Même patinage, même chrono et même mineure de 1 à 144 images par seconde',()=>{
  const run=fps=>{
    const g=fresh(42,{minutes:1})
    g.box.minor(bl[16])
    g.drop()
    const input={x:.6,y:-.2,boost:false}
    for(let i=0;i<2*fps;i++)g.advance(1/fps,input)
    return [g.left,g.box.active(1)[0].left,g.sk.map(p=>[p.x,p.y]),g.puck.x,g.puck.y]
  }
  const reference=run(60)
  assert.ok(Math.abs(reference[0]-1160)<1e-6)
  assert.ok(Math.abs(reference[1]-80)<1e-6)
  for(const fps of [1,4,24,30,90,144])assert.deepEqual(run(fps),reference)
})
test('Le temps résiduel à la sirène ne déborde pas sur la période suivante',()=>{
  const g=fresh(42,{minutes:1})
  g.drop()
  g.left=1
  g.advance(1.12)
  assert.equal(g.phase,'break')
  assert.equal(g.left,0)
  g.next()
  const delay=g.delay
  g.advance(.01)
  assert.equal(g.delay,delay-.01)
  assert.equal(g.left,1200)
})
test('Écarts de patinage mesurables à commande identique',()=>{
  const times=squads.flat().filter(p=>!p.goalie).map(p=>{
    const g=fresh(1,{team:p.side})
    const sk=g.spawn(p.side,[p],0,0)[0];const d=g.dir(p.side)
    sk.x=-400*d;sk.y=0
    const other=g.squad(1-p.side)[0]
    other.y=200;other.stun=10
    g.sk=[sk,other];g.phase='play';g.give(sk)
    for(let i=0;i<700;i++){
      g.update(.01,{x:d,y:0,boost:false})
      if(sk.x*d>=400)return i
    }
    assert.fail('Parcours incomplet')
  })
  assert.ok(new Set(times).size>=20)
  assert.ok(Math.max(...times)>Math.min(...times)*1.25)
})
for(const level of [0,1,2])test('Match complet au niveau '+level,()=>{
  const g=fresh(123+level,{demo:true,minutes:1,difficulty:level})
  const trios=new Set(),duos=new Set(),intermissions=[]
  for(let i=0;i<50000&&g.phase!=='final';i++){
    if(g.phase==='break'){intermissions.push(g.period);g.next()}
    g.update(.01)
    if(!g.inPlay)continue
    trios.add(g.att);duos.add(g.def)
    assert.ok(Number.isFinite(g.puck.x+g.puck.y))
    assert.ok(g.human)
    for(const side of [0,1]){
      const players=g.squad(side)
      assert.equal(players.length,g.box.strength(side))
      assert.ok(players.every(p=>!g.box.out(p.id)))
    }
  }
  assert.equal(g.phase,'final')
  assert.equal(g.period,3)
  assert.deepEqual(intermissions,[1,2])
  assert.equal(trios.size,4);assert.equal(duos.size,3)
  assert.equal(g.book.goals.length,g.score[0]+g.score[1])
  for(const side of [0,1]){
    const tab=g.book.summary(side)
    assert.equal(tab.events.length,g.score[side])
    assert.ok(tab.events.every(ev=>ev.assists.every(a=>a.id!==ev.scorer?.id&&a.side===side)))
  }
})
