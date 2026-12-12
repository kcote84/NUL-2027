import test from 'node:test'
import assert from 'node:assert/strict'
import { squads, colors } from '../src/teams.js'
import { exchange } from '../src/lineup.js'
import { Game } from '../src/game.js'

const ids=players=>players.map(p=>p.id)

test('Échange entre deux postes sans modifier les trios d’origine ni déplacer le gardien',()=>{
  const base=squads[0], before=ids(base)
  for(let a=0;a<18;a++)for(let b=0;b<18;b++){
    const order=exchange(base,a,b)
    assert.equal(order[b],base[a])
    assert.equal(order[a],base[b])
    assert.equal(order[18],base[18])
    assert.deepEqual(ids(exchange(order,b,a)),before)
  }
  for(const i of [-1,1.2,18,19,null,undefined]){
    assert.equal(exchange(base,0,i),base)
    assert.equal(exchange(base,i,0),base)
  }
  assert.deepEqual(ids(base),before)
})

test('Un alignement doit contenir les 18 patineurs du club une seule fois et son gardien',()=>{
  const base=squads[0]
  for(const lineup of [base.slice(1),[...base,base[0]],squads[1],
    [base[1],...base.slice(1)],[squads[1][2],...base.slice(1)],
    [base[18],...base.slice(1,18),base[0]]]){
    assert.throws(()=>new Game({lineup}),/Alignement/)
  }
})

for(const team of [0,1]){
  test(colors[team]+' · postes à la mise au jeu, rotations, changement de côté et nouveau match',()=>{
    const original=squads[team],rival=squads[1-team]
    const lineup=exchange(exchange(exchange(original,1,17),0,2),12,7)
    const g=new Game({team,lineup})
    assert.deepEqual(ids(g.squad(1-team)),ids([...rival.slice(0,3),...rival.slice(12,14)]))
    assert.equal(g.goalie(team).id,original[18].id)
    assert.equal(g.human.id,original[17].id)
    assert.equal(g.human.stride,original[17].stride)
    const verify=()=>{
      const a=g.att*3,d=12+g.def*2
      const players=g.squad(team)
      assert.deepEqual(ids(players),ids([...lineup.slice(a,a+3),...lineup.slice(d,d+2)]))
      assert.deepEqual(players.map(p=>p.back),[false,false,false,true,true])
      assert.deepEqual(players.map(p=>Math.sign(p.lane)*g.dir(team)||0),[-1,0,1,-1,1])
    }
    verify()
    g.phase='play'
    for(let i=0;i<12;i++){
      assert.ok(g.shift(true))
      verify()
    }
    g.phase='break'
    g.next()
    verify()
    assert.equal(g.period,2)
    assert.equal(g.rosters[team][1],original[17])
    lineup[1]=original[1]
    assert.equal(g.rosters[team][1],original[17])
    const replay=new Game({team,lineup:g.rosters[team]})
    assert.equal(replay.human.id,original[17].id)
    assert.equal(new Game({team}).human.id,original[1].id)
  })
}

test('Une punition suit le patineur déplacé à la défense, puis il récupère son poste',()=>{
  const lineup=exchange(squads[1],0,12)
  const g=new Game({team:1,lineup})
  const moved=g.squad(1)[3]
  assert.equal(moved.id,squads[1][0].id)
  assert.ok(moved.back)
  g.box.minor(moved)
  g.faceoff()
  assert.equal(g.squad(1).length,4)
  assert.ok(!g.squad(1).some(p=>p.id===moved.id))
  assert.equal(new Set(ids(g.squad(1))).size,4)
  g.box.tick(120)
  g.faceoff()
  assert.equal(g.squad(1)[3].id,moved.id)
})

test('Les deux nº 17 échangés ont leurs propres buts et passes au sommaire',()=>{
  const club=squads[0]
  const lineup=exchange(exchange(club,7,1),8,12)
  const g=new Game({lineup})
  g.give(g.squad(0)[1])
  g.give(g.squad(0)[3])
  g.goal(0)
  const report=g.book.summary(0)
  assert.equal(report.events[0].scorer,club[8])
  assert.deepEqual(report.events[0].assists,[club[7]])
  assert.equal(report.rows.find(r=>r.player===club[8]).goals,1)
  assert.equal(report.rows.find(r=>r.player===club[7]).assists,1)
  assert.equal(report.rows.find(r=>r.player===club[12]).points,0)
})

test('Trois périodes avec des trios inversés et des attaquants à la défense',()=>{
  const lineup=[...squads[1].slice(0,18).reverse(),squads[1][18]]
  let seed=71
  const random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296)
  const g=new Game({team:1,lineup,demo:true,minutes:1,random})
  const used=new Set()
  for(let i=0;i<50000&&g.phase!=='final';i++){
    if(g.phase==='break')g.next()
    g.update(.01)
    if(!g.inPlay)continue
    const players=g.squad(1)
    assert.equal(new Set(ids(players)).size,g.box.strength(1))
    for(const p of players){
      used.add(p.id)
      assert.equal(p.back,lineup.indexOf(squads[1][p.slot])>=12)
      assert.ok(!g.box.out(p.id))
    }
  }
  assert.equal(g.phase,'final')
  assert.equal(g.period,3)
  assert.equal(used.size,18)
})
