import { clamp } from './rules.js'
import { rink } from './game.js?v=6'

const tau=Math.PI*2
const ink='#07172d',cyan='#00c4ff'
const skin=['#f2b68b','#f8c49e','#da9569','#e7a273','#804731']
const hair=['#251b1c','#503025','#77412a','#af6c39','#643f30']
function path(c,points,col,w=1,close=false,fill=null){
  c.beginPath();c.moveTo(points[0],points[1])
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
  if(close)c.closePath()
  paint(c,fill,col,w)
}
function paint(c,fill,stroke,w){
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}
}
function oval(c,x,y,rx,ry,fill,stroke=null,w=1){
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau);paint(c,fill,stroke,w)
}
function rectangle(c,x,y,w,h,r){
  if(!r)return c.rect(x,y,w,h)
  if(c.roundRect)return c.roundRect(x,y,w,h,r)
  // Les anciens navigateurs intégrés disposent de arcTo, sans roundRect.
  r=Math.min(r,w/2,h/2)
  c.moveTo(x+r,y)
  c.arcTo(x+w,y,x+w,y+h,r)
  c.arcTo(x+w,y+h,x,y+h,r)
  c.arcTo(x,y+h,x,y,r)
  c.arcTo(x,y,x+w,y,r)
  c.closePath()
}
function slab(c,x,y,w,h,fill,r=0,stroke=null,t=1){
  c.beginPath();rectangle(c,x,y,w,h,r);paint(c,fill,stroke,t)
}
function textAt(c,s,x,y,size,col,align='center',display=true){
  c.font=(display?'italic 900 ':'700 ')+size+'px '+(display?'Display':'Body')+', sans-serif'
  c.textAlign=align;c.textBaseline='middle';c.fillStyle=col;c.fillText(s,x,y)
}
function grad(c,x,y,x2,y2,...cols){
  const g=c.createLinearGradient(x,y,x2,y2)
  cols.forEach((v,i)=>g.addColorStop(i/(cols.length-1),v))
  return g
}
function seedRand(seed){
  return ()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296)
}
function segment(c,a,b,col,w,outline=ink){
  if(outline)path(c,[...a,...b],outline,w+3.4)
  path(c,[...a,...b],col,w)
}
function badge(c,img,x,y,size){
  if(img&&img.width)c.drawImage(img,x-size*.44,y-size/2,size*.88,size)
}

function rinkArt(c,logo){
  const rng=seedRand(27)
  const {x:X,y:Y,r:R,mouth:M,net:G}=rink
  const red='#de4765',blue='#287fcb',ice='#eff8ff'
  c.lineJoin='round';c.lineCap='round'
  c.save()
  c.shadowColor='#000816';c.shadowBlur=36;c.shadowOffsetY=22
  slab(c,-X-17,-Y-28,2*X+34,2*Y+58,'#020d1b',R+18)
  c.restore()
  for(let j=0;j<2;j++){
    const sign=j===0?-1:1
    slab(c,-428,sign*(Y+44)-15,856,28,'#021120',9,'#3d556d',3)
    for(let k=0;k<2;k++){
      const side=k===0?-1:1
      for(let i=0;i<11;i++){
        const xx=(151+23*i)*side, yy=sign*(Y+47)
        oval(c,xx,yy,10,9,k?'#536277':'#f4faff','#061627',1.4)
        oval(c,xx,yy-sign*4,7,6,k?'#071221':'#becadd',ink,1.5)
      }
    }
    path(c,[-128,sign*(Y+46),128,sign*(Y+46)],cyan,2)
  }
  slab(c,-X-19,-Y-31,2*X+38,2*Y+57,'#aad4e9',R+22,'#132940',6)
  slab(c,-X-15,-Y-30,2*X+30,2*Y+54,'#173758',R+20,'#a0e5ff',2)
  slab(c,-X-12,-Y-29,2*X+24,2*Y+49,'#f6f9ff',R+11,'#385673',3)
  slab(c,-X-9,-Y-9,2*X+18,2*Y+25,'#246caa',R+9)
  slab(c,-X-4,-Y-5,2*X+8,2*Y+10,'#ffbb3f',R+4)
  const boards=['NUL   /   2027','◆   RIVIÈRE-DU-LOUP   ◆','◆                              ◆','◆   RIVIÈRE-DU-LOUP   ◆','NUL   /   2027']
  for(let i=-2;i<=2;i++){
    const x=i*183
    textAt(c,boards[i+2],x,-Y-16,13,i===0?'#061933':'#224879')
    path(c,[x+92,-Y-28,x+92,-Y-6],'#a6b7c8',1.6)
    if(i!==0)path(c,[x-45,Y+9,x+45,Y+9],'#71b9ea',2)
  }
  c.save()
  slab(c,-X,-Y,2*X,2*Y,grad(c,0,-Y,0,Y,'#bad7ee','#f1faff','#e3f4ff','#f4fbff','#c3dff0'),R)
  c.clip()
  for(let n=0;n<16;n++){
    c.save();c.globalAlpha=.155
    path(c,[-600+n*88,-Y,-710+n*88,Y],'#fff',39);c.restore()
  }
  for(let s of [-1,1]){
    slab(c,s*211-5,-Y,10,Y*2,blue)
    slab(c,s*211-2,-Y,3,Y*2,'#5096df')
    slab(c,s*G-1.6,-Y,3.2,Y*2,red)
    for(let t of [-1,1]){
      const cx=s*360,cy=t*118
      oval(c,cx,cy,84,84,null,red,2.3)
      oval(c,cx,cy,8,8,red)
      path(c,[cx-6,cy-3,cx+6,cy-3],ice,1.2)
      path(c,[cx-6,cy+3,cx+6,cy+3],ice,1.2)
      for(let a of [-1,1])for(let b of [-1,1]){
        path(c,[cx+25*a,cy+7*b,cx+11*a,cy+7*b,cx+11*a,cy+19*b],red,2)
        path(c,[cx+14*a,cy+83*b,cx+14*a,cy+95*b],red,2.3)
      }
      oval(c,s*164,cy,7,7,red)
      path(c,[s*G,t*64,s*X,t*83],red,2)
    }
    c.beginPath();c.moveTo(s*G,-M-5)
    c.lineTo(s*(G-21),-M-5);c.bezierCurveTo(s*(G-83),-M-4,s*(G-83),M+4,s*(G-21),M+5)
    c.lineTo(s*G,M+5);c.closePath();paint(c,'#7bd4fc99',red,2.5)
    c.save();c.translate(s*130,0);c.rotate(-s*Math.PI/2);c.globalAlpha=.27
    textAt(c,'NUL  2027',0,3,25,'#296d96')
    c.restore()
  }
  slab(c,-5,-Y,10,Y*2,red)
  for(let y=-Y;y<Y;y+=18)slab(c,-2,y,4,8,'#f5faff')
  oval(c,0,0,92,92,'#eaf6ff',blue,3)
  oval(c,0,0,86,86,null,'#7eb4d699',1.5)
  c.save();c.globalAlpha=.72
  badge(c,logo,0,0,143)
  c.restore()
  c.save();c.globalAlpha=.8
  for(let i=0;i<12500;i++){
    const x=rng()*X*2-X,y=rng()*Y*2-Y,a=rng()*tau,l=5+rng()**2*55
    path(c,[x,y,x+Math.cos(a)*l,y+Math.sin(a)*l],i%3?'#ffffff73':'#4982b029',rng()*.7+.25)
  }
  c.restore()
  c.lineWidth=20;c.strokeStyle='#0d3d7113';c.beginPath();rectangle(c,-X,-Y,2*X,2*Y,R);c.stroke()
  c.restore()
  for(const s of [-1,1]){
    c.save();c.scale(s,1);c.translate(G,0)
    const outline=[0,-M,25,-M+2,37,-M+12,37,M-11,25,M-2,0,M]
    path(c,outline,'#742b3b',3,true,'#31546d75')
    c.save();c.clip()
    for(let n=-17;n<18;n++){
      path(c,[0,n*6,44,n*6+29],'#fafdff',1.2)
      path(c,[0,n*6,44,n*6-29],'#fff',1.2)
    }
    c.restore()
    path(c,[0,-M,23,-M,36,-M+12,36,M-12,23,M,0,M],'#e2223a',5)
    path(c,[0,-M,0,M],'#b80023',3.8)
    path(c,[-1,-M,-1,M],'#ff6676',1.4)
    for(const v of [-M,M])oval(c,0,v,4.2,4.2,'#fff','#db142f',2.7)
    c.restore()
  }
}

function face(c,p,shirt,accent,ref,bare){
  const hue=ref?'#eeaf7e':skin[p.tone]
  const hc=ref?'#d74913':hair[+p.look[0]]
  const beard=ref?2:+p.look[1],style=ref?2:+p.look[2]
  for(const i of [-1,1])oval(c,10.1*i,1,2.7,3.6,hue,ink,1)
  c.beginPath();c.moveTo(-10,-5);c.quadraticCurveTo(0,-17,10,-5)
  c.lineTo(8.6,7);c.quadraticCurveTo(0,16,-8.6,7);c.closePath()
  paint(c,hue,ink,1.5)
  path(c,[-8,1,-7,6,-3,8],'#4b171d3b',2.5)
  if(beard===1||beard===2||beard===3){
    path(c,[-9,-2,-8,6,-4,10,1,11,7,8,9,3,9,-2],hc,beard===2?4:2)
  }
  if(beard>=2)path(c,[-5,6,-2,4,2,4,5,6],hc,beard===3?2.7:1.8)
  path(c,[-2.5,7,2,7],ink,1.15)
  for(let i of [-1,1]){
    oval(c,4.4*i,.7,1.23,1.56,ink)
    path(c,[2*i,-1.4,6.3*i,-2.9],hc,1.6)
    if(beard===3)slab(c,4.8*i-3.4,-1.8,6.8,5.3,'#b8eaff47',1.4,ink,1)
  }
  if(bare||ref){
    if(style!==4||ref){
      c.beginPath();c.moveTo(-10,1);c.lineTo(-12,-6);c.lineTo(-8,-12)
      c.lineTo(-9,-16+style);c.lineTo(-4,-14);c.lineTo(3,-17+style)
      c.lineTo(10,-12);c.lineTo(9,-9);c.lineTo(12,-6);c.lineTo(10,1)
      c.lineTo(7,-6);c.lineTo(1,-7);c.lineTo(-5,-5);c.lineTo(-8,-6);c.closePath()
      paint(c,hc,ink,1.4)
      path(c,[-6,-11,-2,-12,4,-12],'#ffffff40',1.8)
    }else oval(c,0,-7.4,7.1,3.8,hue)
    return
  }
  if(style===1||style===3)for(const i of [-1,1])path(c,[10*i,-4,10*i,4,12*i,8],hc,3.3)
  c.beginPath();c.moveTo(-12.2,1.4);c.bezierCurveTo(-15,-20,15,-20,12.2,1.4)
  c.lineTo(8,-3);c.quadraticCurveTo(0,-5,-8,-3);c.closePath();paint(c,shirt,ink,1.7)
  path(c,[-9,-8,-5,-11,2,-12],'#ffffff8c',1.8)
  path(c,[-5,-9,-4,-7],accent,1.2);path(c,[5,-9,4,-7],accent,1.2)
  slab(c,-10,-3.4,20,6.7,'#a3d8f14a',2.6,'#a0c5d5',.8)
  if(p.goalie){
    for(let i of [-6,-2,2,6])path(c,[i,-1,i*.8,8],'#dfeaf5',1.2)
    for(let y of [3,6,9])path(c,[-9,y,9,y],'#dfeaf5',1.1)
  }
}
function torso(c,p,logo,ref=false,bare=false){
  const dark=p.side===1
  const shirt=ref?'#fbfbfb':dark?'#162335':'#fcfdff'
  const shade=ref?'#a7bbce':dark?'#040b16':'#b6c9db',accent=dark?'#e1ebf6':ink
  c.save()
  c.lineCap='round';c.lineJoin='round'
  for(const j of [-1,1]){
    const sleeve=[j*18,22]
    segment(c,[j*11,9],sleeve,shirt,9)
    path(c,[j*12,16,j*21,12],ref?'#f56123':accent,4.2)
    if(!ref)path(c,[j*13,19,j*21,16],accent,1.2)
    oval(c,sleeve[0],sleeve[1],5.1,5.4,ink,'#4f6a81',.9)
  }
  c.beginPath();c.moveTo(-15,8);c.lineTo(-7,4);c.lineTo(7,4);c.lineTo(15,8);c.lineTo(13,28)
  c.lineTo(-13,28);c.closePath();paint(c,grad(c,-15,0,15,0,shade,shirt,shirt,shade),ink,1.9)
  if(ref){
    for(let i=-2;i<=2;i++)path(c,[i*5,8,i*5,27],ink,2.5)
    path(c,[-12,26,12,26],ink,2.8)
  }else{
    path(c,[-12,24.5,12,24.5],accent,2.6)
    path(c,[-6,8,0,13,6,8],accent,2.2)
    badge(c,logo,0,18,bare?14.5:13)
  }
  c.translate(0,-2)
  face(c,p,shirt,accent,ref,bare)
  c.restore()
}
export function portrait(canvas,p,logo){
  const c=canvas.getContext('2d')
  c.save();c.clearRect(0,0,canvas.width,canvas.height)
  c.translate(canvas.width/2,canvas.height*.42)
  c.scale(canvas.height/47,canvas.height/47)
  torso(c,p,logo,p.ref,true)
  c.restore()
}
function sprite(p,logo,ref=false){
  const im=document.createElement('canvas')
  im.width=154;im.height=136
  const c=im.getContext('2d')
  c.translate(77,51);c.scale(3,3)
  torso(c,p,logo,ref)
  return im
}
export class View {
  constructor(canvas,logo){
    this.canvas=canvas
    this.logo=logo
    this.ctx=canvas.getContext('2d',{alpha:false})
    this.sprites=new Map()
    this.plate=document.createElement('canvas')
    this.plate.width=2540;this.plate.height=1272
    this.redraw()
  }
  redraw(){
    this.sprites.clear()
    const c=this.plate.getContext('2d')
    c.setTransform(2,0,0,2,1270,636)
    c.clearRect(-635,-318,1270,636)
    rinkArt(c,this.logo)
  }
  size(){
    const el=this.canvas, px=Math.min(2,window.devicePixelRatio||1)
    const w=Math.round(el.clientWidth*px),h=Math.round(el.clientHeight*px)
    // Pendant l'ouverture ou la rotation, l'espace peut être nul. Les boucles
    // du décor avancent par multiples de l'échelle, qui doit rester positive.
    if(!(w>=32&&h>=32))return false
    if(this.w===w&&this.h===h)return true
    this.w=el.width=w;this.h=el.height=h
    this.scale=Math.min(w/1215,h/584)
    if(!this.bg)this.bg=document.createElement('canvas')
    this.bg.width=w;this.bg.height=h
    const c=this.bg.getContext('2d')
    const s=this.scale
    slab(c,0,0,w,h,grad(c,0,0,w,h,'#102c4c','#0b1528','#17345c'))
    const rng=seedRand(197)
    for(let y=0;y<h+10*s;y+=22*s){
      for(let x=rng()*s*8;x<w;x+=21*s){
        if(Math.abs(x-w/2)<450*s&&Math.abs(y-h/2)<259*s)continue
        const col=['#37669a','#274467','#122c51','#48637f','#182f49','#94aabd','#1278a6'][Math.floor(rng()*7)]
        oval(c,x,y,9*s,10*s,col)
        oval(c,x,y,6*s,6*s,'#071a31')
      }
    }
    c.fillStyle='#000a1c88';c.fillRect(0,0,w,h)
    c.drawImage(this.plate,w/2-635*s,h/2-318*s,1270*s,636*s)
    return true
  }
  draw(g){
    if(!this.size())return
    const c=this.ctx,s=this.scale
    c.drawImage(this.bg,0,0)
    c.save();c.translate(this.w/2,this.h/2);c.scale(s,s)
    c.lineJoin='round';c.lineCap='round'
    const h=g.human,b=g.puck
    if(h){
      oval(c,h.x,h.y+2,25.5,13,'#0bcffd36','#005d83',4)
      oval(c,h.x,h.y+2,25.5,13,null,'#00ecfb',2.6)
      if(g.charging!=null){
        c.beginPath();c.ellipse(h.x,h.y+2,30,17,0,Math.PI,Math.PI+tau*g.charging)
        paint(c,null,'#ff8a0d',5)
      }
    }
    const ref={...g.ref,ref:true,id:99,vx:0,vy:0,phase:g.ref.step}
    for(const p of [...g.sk,...g.keepers,ref].sort((a,b)=>a.y-b.y))this.person(c,p,g)
    for(const f of g.effects){
      const festive=f.kind==='goal'
      c.globalAlpha=Math.min(1,f.life*4)
      slab(c,f.x,f.y,festive?7:4,festive?3:2,festive?(f.vx>0?'#f9ad13':'#00c2ff'):'#fff')
    }
    c.globalAlpha=1
    if(g.phase!=='face'&&length(b.vx,b.vy)>250){
      path(c,[b.x-b.vx*.038,b.y-b.vy*.038,b.x,b.y],'#0f477060',6)
    }
    if(b.owner)oval(c,b.x,b.y,10,8,'#ffc100da','#fff',1.5)
    oval(c,b.x,b.y+1,7.6,6.2,'#060911','#fff',1.25)
    oval(c,b.x,b.y-1.6,6.8,4.4,'#18202d','#050910',1.3)
    if(h){
      const anchorY=h.y<-186?h.y+34:h.y-65
      const w=Math.min(180,Math.max(68,12*h.name.length+34))
      const x=clamp(h.x,-567+w/2,567-w/2)
      const y=anchorY
      slab(c,x-w/2,y-13,w,25,ink,7,'#4bf3ff',1.8)
      textAt(c,h.name+'  '+h.no,x,y,18,'#fff','center',false)
      const a=y<h.y?1:-1
      path(c,[x-7,y+a*14,x+7,y+a*14,x,y+a*22],'#01778b',1,true,'#1fe7ff')
    }
    if(g.pending)textAt(c,'!',ref.x+22,ref.y-57,32,'#d33c00')
    if(g.event?.type==='goal'){
      const d=g.dir(g.event.side)
      oval(c,d*549,-8,10,10,'#ff2734','#fff',3)
    }
    c.restore()
  }
  person(c,p,g){
    const ref=p.ref,keeper=p.goalie,selected=g.selected===p.id
    if(!this.sprites.has(p.id))this.sprites.set(p.id,sprite(p,this.logo,ref))
    const front=this.sprites.get(p.id)
    const speed=ref?.7:Math.min(1,length(p.vx,p.vy)/190)
    const step=Math.sin(p.phase)*speed
    const a=p.angle,dx=Math.cos(a),dy=Math.sin(a)
    c.save();c.translate(p.x,p.y)
    oval(c,1,1,20,8,'#192e5145')
    if(keeper&&p.down>0)c.scale(1.16,.8)
    if(p.stun>0)c.rotate(-.95)
    const helmetY=(keeper?-30:-32)+Math.abs(step)*2.7
    if(!ref){
      const endX=dx*25,endY=dy*25
      const bottom=dy>-.15
      if(!bottom){
        segment(c,[dx*15,-12],[endX,endY],'#647a8d',2.3)
        path(c,[endX,endY,endX+dx*11,endY+dy*11],ink,5)
      }
    }
    for(let foot of [-1,1]){
      const spread=keeper?(p.down>0?21:12):8
      const x=foot*spread+dx*foot*step*9,y=foot*step*3
      if(keeper){
        slab(c,x-6,y-14,13,19,'#fff',3,ink,1.5)
        path(c,[x-4,y-7,x+4,y-7],'#54728a',2)
        path(c,[x-4,y-3,x+4,y-3],'#54728a',2)
      }else{
        segment(c,[foot*6,-12],[x,y-3],ref?ink:p.side?'#172234':'#f6fbff',7)
        path(c,[x-3,y-5,x+3,y-5],p.side&&!ref?'#fff':'#3d536a',1.7)
        path(c,[x-4,y+3,x+6,y+3],'#7f9aab',2)
        slab(c,x-6+dx*3,y-3,12,6,ink,3)
      }
    }
    slab(c,-12,-15,24,8,ink,3)
    const hX=dx*(keeper?3:5.5)
    c.save();c.translate(hX*.45,helmetY)
    c.rotate(dx*(ref?.05:.115))
    if(keeper)c.scale(1.13,1)
    c.drawImage(front,-25.66,-17,51.33,45.33)
    c.restore()
    if(ref){
      if(g.pending||g.event?.type==='penalty'){
        segment(c,[15,-21],[21,-49],'white',7)
        path(c,[14,-32,22,-30],'#f95f05',4)
        oval(c,21,-50,4.8,5.8,'#eea57d',ink,1.5)
      }
    }else{
      if(dy>-.15){
        const swing=p.swing>0?Math.sin(p.swing*12.5)*10:0
        const x=dx*25+dy*swing,y=dy*25-dx*swing
        const hx=dx>=0?17:-17
        path(c,[-hx*.58,-12,hx,-9,x,y],ink,4.8)
        path(c,[-hx*.58,-12,hx,-9,x,y],'#627c91',1.7)
        path(c,[x,y,x+dx*9-4*dy,y+dy*9+dx*4],ink,5.4)
        oval(c,hx,-9,5,4,ink,'#506278',1)
      }
      if(p===g.puck.owner&&!selected){
        path(c,[-7,-56,7,-56,0,-48],ink,1.2,true,'#ffbd23')
      }
    }
    c.restore()
  }
}
function length(x,y){return Math.hypot(x,y)}
