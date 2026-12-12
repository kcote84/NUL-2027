import { squads, colors } from './teams.js'
import { portrait } from './render.js?v=6'
import { icon, padPoint } from './ui.js?v=5'

const posts=['Aile gauche','Centre','Aile droite','Déf. gauche','Déf. droite']
const hint='Glisse un joueur sur un autre ou touche les deux.'
const picture='<canvas width="128" height="124" aria-hidden="true"></canvas>'
const position=i=>i<12?'Trio '+(1+Math.floor(i/3))+', '+posts[i%3]:'Duo '+(1+Math.floor((i-12)/2))+', '+posts[3+i%2]

export function exchange(order,from,to){
  if(from===to||![from,to].every(i=>Number.isInteger(i)&&i>=0&&i<18))return order
  const next=order.slice()
  next[from]=order[to]
  next[to]=order[from]
  return next
}

function group(defence){
  const columns=defence?posts.slice(3):posts.slice(0,3)
  const count=columns.length
  const rows=Array.from({length:defence?3:4},(_,row)=>{
    const items=columns.map((_,col)=>{
      const index=(defence?12:0)+row*count+col
      return `<button class="skater" data-position="${index}" aria-pressed="false">
        ${picture}<span><b></b><strong></strong></span></button>`
    }).join('')
    return `<i class="lineNo">${row+1}</i>${items}`
  }).join('')
  const keeper=defence?`<i class="lineNo">G</i><div class="keeper">${picture}<span><b></b><strong></strong></span><small>Gardien</small></div>`:''
  return `<div class="units ${defence?'pairs':'trios'}" role="group" aria-label="${defence?'Défense et gardien':'Attaque'}">
    <span></span>${columns.map(post=>'<span class="post">'+post+'</span>').join('')}${rows}${keeper}</div>`
}

export function editLines({team,initial,logo,panel,closeBtn,back,start,turned,tap}){
  const card=panel('editor',`<header>
    <h3>Tes trios</h3><span class="club"><i class="disc team${team}"></i>${colors[team]}</span>
    <p role="status" aria-live="polite">${hint}</p><button class="round expand" aria-label="Plein écran"></button>${closeBtn}
  </header>
  <div class="board">${group(false)}${group(true)}</div>
  <footer>
    <button class="minor" id="undo" disabled>Annuler l’échange</button>
    <button class="minor" id="reset" disabled>${icon('cycle')} Réinitialiser</button>
    <button class="primary" id="begin">Commencer le match ${icon('next')}</button>
  </footer>`)
  const find=s=>card.querySelector(s)
  const board=find('.board'),tiles=[...card.querySelectorAll('.skater')]
  const status=find('[role=status]'),reset=find('#reset'),undo=find('#undo')
  const original=squads[team],history=[]
  let order=initial,selected=null,drag=null,suppressClick=false
  function paint(el,p){
    portrait(el.querySelector('canvas'),p,logo)
    el.querySelector('b').textContent='nº '+p.no
    const name=el.querySelector('strong')
    name.textContent=p.name
    name.classList.toggle('long',p.name.length>=12)
  }
  function select(i){
    if(selected!==null)tiles[selected].setAttribute('aria-pressed','false')
    selected=i
    if(i!==null)tiles[i].setAttribute('aria-pressed','true')
    status.textContent=i===null?hint:order[i].name+' · Choisis un autre joueur.'
  }
  function show(next,message){
    select(null)
    tiles.forEach((tile,i)=>{
      if(order[i]===next[i]&&tile.hasAttribute('aria-label'))return
      const p=next[i]
      paint(tile,p)
      tile.setAttribute('aria-label',position(i)+', '+p.name+' nº '+p.no)
    })
    order=next
    reset.disabled=order.every((p,i)=>p===original[i])
    undo.disabled=!history.length
    status.textContent=message
  }
  function swap(a,b){
    const next=exchange(order,a,b)
    if(next===order)return
    history.push(order)
    show(next,next[b].name+' ↔ '+next[a].name)
    tap()
  }
  paint(find('.keeper'),original[18])
  show(order,hint)
  find('#back').onclick=back
  find('#begin').onclick=()=>{if(!drag)start(order)}
  reset.onclick=()=>{
    if(drag)return
    history.length=0
    show(original,'Alignement de départ rétabli.')
    tap()
  }
  undo.onclick=()=>{
    if(drag||!history.length)return
    show(history.pop(),'Échange annulé.')
    tap()
  }
  // Les boutons restent utilisables au clavier et en deux touches sans glissement.
  tiles.forEach((tile,i)=>{
    tile.onclick=e=>{
      if(drag||(e.detail&&suppressClick))return
      if(selected!==null&&selected!==i)swap(selected,i)
      else{select(selected===i?null:i);tap()}
    }
    tile.onpointerdown=e=>{
      if(drag||e.button!==0||!e.isPrimary)return
      suppressClick=false
      const rect=board.getBoundingClientRect()
      drag={tile,i,id:e.pointerId,rect,origin:padPoint(e.clientX,e.clientY,rect,turned()),target:null}
      try{tile.setPointerCapture(e.pointerId)}catch{}
    }
  })
  board.oncontextmenu=e=>e.preventDefault()
  function move(e){
    if(!drag||e.pointerId!==drag.id)return
    const {tile,rect,origin}=drag
    const point=padPoint(e.clientX,e.clientY,rect,turned())
    const dx=point.x-origin.x,dy=point.y-origin.y
    if(!drag.moved){
      if(Math.hypot(dx,dy)<7)return
      drag.moved=true
      suppressClick=true
      select(null)
      tile.classList.add('dragging')
      board.classList.add('moving')
    }
    tile.style.transform='translate('+dx+'px,'+dy+'px)'
    const over=document.elementFromPoint(e.clientX,e.clientY)?.closest('.skater')
    const target=over&&over!==tile&&board.contains(over)?over:null
    if(drag.target===target)return
    drag.target?.classList.remove('destination')
    drag.target=target
    target?.classList.add('destination')
    status.textContent=target?order[drag.i].name+' ↔ '+order[+target.dataset.position].name:hint
  }
  function cancel(){
    if(!drag)return
    const {tile,id,target,moved}=drag
    drag=null
    if(moved){
      tile.style.removeProperty('transform')
      tile.classList.remove('dragging')
      target?.classList.remove('destination')
      board.classList.remove('moving')
      status.textContent=hint
    }
    if(tile.hasPointerCapture?.(id))tile.releasePointerCapture(id)
  }
  function finish(e){
    if(!drag||drag.id!==e.pointerId)return
    if(e.type==='pointerup')move(e)
    const {i,target}=drag
    cancel()
    if(e.type==='pointerup'&&target)swap(i,+target.dataset.position)
  }
  const handlers={pointermove:move,pointerup:finish,pointercancel:finish,lostpointercapture:finish,blur:cancel,resize:cancel}
  for(const [type,fn] of Object.entries(handlers))window.addEventListener(type,fn)
  return ()=>{
    cancel()
    for(const [type,fn] of Object.entries(handlers))window.removeEventListener(type,fn)
  }
}
