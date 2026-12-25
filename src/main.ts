import {christmas,accessory,parcel,railSurface} from './world/winter'
import {festive} from './base/settings'
import {followViewport,innerWidth,innerHeight,left as vx,top as vy} from './base/viewport'
import {openPost} from './play/post'
import {snowGlobe,globeShelf} from './world/globe'
import {wonders} from './world/wonders'
import {sway} from './models/creatures'
import {finds,globe,displayGlobe,takeFind,spendFind,day,feed,returning,favorite,known,nickname,visits,remember,festiveLoot,everydayLoot,petted} from './play/travel'
import {friends} from './play/friends'
import {specimen,pools,type Entry} from './fishing/catch'
import {photos} from './play/photo'
import {encounters} from './world/events'
import {skyshow} from './world/skyshow'
import {urchinTern,spinyUrchin} from './world/tern'
import {fishing,filled,casts,fill} from './fishing/fishing'
import {letter} from './fishing/prizes'
import {rewards} from './fishing/rewards'
import {equipment} from './base/settings'
import {bittenBread,choose} from './models/model'
import * as T from 'three'
import {gull,snack,box} from './models/model'
import {sea} from './world/sea'
import {audio} from './base/sound'
import {nudges,done,guide,knows,hide as hideHint} from './play/nudge'
import {count as stat,testing} from './base/stats'
import {coaching,areas,seen,advance} from './play/coach'
import {showPetting} from './play/tours'
import {t,ko,clock as hhmm} from './base/i18n'

let renderer:T.WebGLRenderer
try{renderer=new T.WebGLRenderer({antialias:true})}
catch(e){
  // No 3D on this device or browser: say so plainly instead of leaving a blank screen.
  const notice=document.createElement('p')
  notice.id='no3d'
  notice.textContent=t('이 브라우저에서는 바다를 열 수 없어요. 다른 브라우저로 열어 주세요.')
  document.body.append(notice)
  throw e
}
document.body.append(renderer.domElement)
const scene=new T.Scene(), camera=new T.PerspectiveCamera(62,1,.05,260)
camera.position.y=3.2
camera.rotation.x=.035
scene.add(camera)
const animateSea=sea(scene)
const visitSea=encounters(scene)
const held=snack()
const torn=bittenBread()
held.add(...torn)
choose(held,0)
camera.add(held)
held.position.z=-1
held.rotation.set(-.48,-.4,.48)
held.scale.setScalar(.56)
// Screen areas for the guides to light up: the snack in hand, and the gull being petted.
areas.held=()=>held.visible&&kind!==3?screenArea(held):null
areas.gull=()=>{
  const b=pupil??birds[tags.who]
  if(!b)return null
  // From bill to tail and crown to feet; the wings' own boxes would light up half the screen.
  camera.updateMatrixWorld()
  const view=renderer.domElement.getBoundingClientRect()
  const points=[[0,.05,-1.1],[0,.1,.98],[0,.42,.45],[-.27,-.36,0],[.27,-.36,0]].map(p=>b.root.localToWorld(new V(...p)).project(camera))
  const xs=points.map(p=>(1+p.x)/2*view.width),ys=points.map(p=>(1-p.y)/2*view.height)
  const l=Math.max(8,Math.min(...xs)),r=Math.min(view.width-8,Math.max(...xs)),top=Math.min(...ys)
  return r>l?new DOMRect(view.left+l,view.top+top,r-l,Math.max(...ys)-top):null
}
function screenArea(object:T.Object3D){
  camera.updateMatrixWorld()
  object.updateMatrixWorld(true)
  const box=new T.Box3()
  object.traverseVisible(o=>{
    const mesh=o as T.Mesh
    if(!mesh.isMesh)return
    mesh.geometry.boundingBox||mesh.geometry.computeBoundingBox()
    box.union(mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld))
  })
  if(box.isEmpty())return null
  const view=renderer.domElement.getBoundingClientRect()
  let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity
  for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
    const p=new V(x,y,z).project(camera)
    const sx=view.left+(p.x+1)/2*view.width,sy=view.top+(1-p.y)/2*view.height
    l=Math.min(l,sx);r=Math.max(r,sx);t=Math.min(t,sy);b=Math.max(b,sy)
  }
  l=Math.max(l,view.left);t=Math.max(t,view.top);r=Math.min(r,view.right);b=Math.min(b,view.bottom)
  return r>l&&b>t?new DOMRect(l,t,r-l,b-t):null
}
function resize(){
  camera.aspect=innerWidth/innerHeight
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6))
  renderer.setSize(innerWidth,innerHeight)
  held.position.x=Math.min(.55,.375*camera.aspect)
}
followViewport(resize)
const hint=document.querySelector('aside')!
let hintUntil=0,heldUntil=0,time=0,last=-20,count=0
const V=T.Vector3
const wakePlane=new T.PlaneGeometry(2.8,3.5)
const birds=Array.from({length:36},(_,i)=>{
  const b=gull(i)
  scene.add(b.root)
  const prize=snack()
  prize.scale.setScalar(.73)
  prize.position.set(0,-.01,.55)
  prize.rotation.z=Math.PI/2
  prize.visible=false
  b.head.add(prize)
  const wake=new T.Mesh(wakePlane,new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{clock:{value:0},splash:{value:0},light:{value:1}},
    vertexShader:`varying vec2 v;
      void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float clock,splash,light;
      void main(){
        vec2 p=v+vec2(.012*sin(clock*2.+v.y*12.),.015*cos(clock+v.x*11.));
        float r=length(p);
        float shade=.27*(1.-smoothstep(.12,.46,r));
        float arc=0.;
        for(int k=0;k<2;k++){
          float t=fract(clock*.39+float(k)*.5);
          float radius=.28+.64*t;
          float ripple=abs(r-radius);
          float mask=smoothstep(-.34,.61,sin(p.x*12.+clock)+.78*cos(p.y*10.-clock*.81));
          float w=max(.012,.64*fwidth(r));
          arc+=(1.-smoothstep(.0,w+.013,ripple))*mask*sin(t*3.14159);
        }
        float foam=arc*(.58+.38*splash)*light;
        gl_FragColor=vec4(mix(vec3(.02,.19,.26),vec3(.85,.98,1.),foam/(foam+shade+.001)),shade+foam);
      }`
  }))
  wake.rotation.x=-Math.PI/2
  wake.visible=false
  scene.add(wake)
  return {...b,i,yieldAt:-60,hopStart:-10,hopFrom:0,hopTo:0,hopDuration:.45,seat:NaN,mood:0,moodUntil:0,restRate:1,onBar:false,picking:false,blink:0,blinkAt:Math.random()*4,twitch:0,preen:-10,job:null as T.Vector3|null,react:0,arrive:0,nap:0,out:false,arrived:0,wake,mode:'fly' as 'rail'|'water'|'fly',until:0,yaw:0,delay:Math.random()*1.7,settled:false,look:0,lookUntil:0,peck:-30,prize,carryPath:new V(),carryUntil:-30,fed:-30,priority:0,fold:0,target:-1,bite:0,velocity:new V(),launch:-10,moodAt:0,side:1,called:false,skyUntil:0,pet:0,pettedAt:-99,petSide:1,rough:0,walk:false,echo:false}
})
const food=Array.from({length:16},()=>{
  const mesh=snack()
  mesh.visible=false
  scene.add(mesh)
  return {mesh,droppedBy:-1,kind:0,flight:1.65,miss:0,notice:0,ignored:false,pending:false,start:new V(),end:new V(),age:0,lift:0}
})
type Food=typeof food[number]
function trajectory(f:Food,age:number){
  const u=Math.min(1,age/f.flight)
  const p=f.start.clone().lerp(f.end,u)
  p.y+=4*f.lift*u*(1-u)
  if(u===1)p.y+=.04*Math.sin(age*5)
  return p
}
const baseCount=7
const clamp=T.MathUtils.clamp,damp=T.MathUtils.damp
function orbit(i:number,t:number){
  // High arcs cross the upper sky independently of the player's view.
  if(i===1||i===6||i>=12&&i%6===2){
    const a=t*(.31+i%4*.041)+i*2.31
    return new V(Math.sin(a)*(6+i%5),9.55+2.15*Math.cos(a*1.47+i),-14+2.1*Math.cos(a*.82))
  }
  if(i>=12){
    const a=i*2.4+t*(.17+i%6*.032)
    return new V(Math.sin(a)*(5+i%9),2.1+i%8+Math.cos(a*1.72)*1.55,-16-i%13+6*Math.cos(a))
  }
  const phase=t*(.26+i*.014)+[.04,3.8,2.52,1,4,2,5,3,1,4,2,5][i]
  const depth=[11,16,19,13,16,11,19,14,17,12,21,15][i]+3.1*Math.sin(phase*1.68+i)
  return new V(Math.sin(phase)*(4+i%4)+1.4*Math.sin(t*.21+i),[4.4,6,3.3,5.4,4.9,2.8,5.6][i%7]+1.13*Math.sin(phase*1.83+i),-depth)
}
type Bird=typeof birds[number]
// Filled in once the scene is ready; the first gulls are already being placed before that.
let treasures:ReturnType<typeof rewards>|undefined
// The gull that sits still for the petting tutorial.
let pupil:Bird|undefined
// A tutorial or a reward scene is on: other scenes wait.
const staged=()=>!!pupil||!!treasures?.busy()
// A keepsake waiting on the rail for a gull to come and take it.
let errand:{index:number,obj:T.Object3D,x:number,b?:Bird,since:number}|undefined
const aboard=(b:Bird)=>b.mode==='water'&&(b.i===1||b.i===4)&&!!treasures?.seat(0)
// Highest point of the top bar plus the distance from the body pivot to the soles.
function anchor(b:Bird,x:number){
  return new V(x,railSurface+.349*b.root.scale.x,-4-Math.tan(.055)*x)
}
// Things lying on the rail, filled in once they exist: a gift takes its place from everybody,
// loose props only from gulls choosing where to land.
let parcels=():number[]=>[],litter=():number[]=>[]
const clearance=.98
const cluttered=(x:number)=>[...parcels(),...litter()].some(at=>Math.abs(at-x)<clearance)
// The usual perch, or the nearest free one when something lies there.
function perchSeat(b:Bird){
  const home=rest(b,time,true).x
  if(!cluttered(home))return vacant(b,home)?home:undefined
  for(let d=.15;d<3.2;d+=.15)for(const x of home>0?[home+d,home-d]:[home-d,home+d])if(!cluttered(x)&&vacant(b,x))return x
}
// Check both destinations and occupied perches, including the span of a short hop.
function vacant(b:Bird,x:number,leaving=false){
  if(Math.abs(x)>7.4)return false
  if(!leaving){
    const at=b.settled&&b.mode==='rail'?b.root.position.x:x
    if(parcels().some(p=>p>Math.min(at,x)-clearance&&p<Math.max(at,x)+clearance))return false
  }
  if(young.state==='perch'&&birds[young.parent]?.mode==='rail'&&Math.abs(baby.root.position.x-x)<.95)return false
  const start=b.settled&&b.mode==='rail'?b.root.position.x:x
  return birds.every(a=>{
    if(a===b||!a.root.visible)return true
    const seat=a.onBar?a.job?.x:a.mode==='rail'?rest(a,time).x:undefined
    if(seat===undefined)return true
    const from=time-a.hopStart<a.hopDuration?a.hopFrom:seat
    return Math.max(start,x)+1.61<=Math.min(from,seat)||Math.max(from,seat)+1.61<=Math.min(start,x)
  })
}
function hop(b:Bird,x:number){
  if(!b.settled||b.mode!=='rail'||Math.abs(x-b.root.position.x)<.035||time-b.hopStart<b.hopDuration)return
  b.walk=false
  b.hopFrom=b.root.position.x
  b.hopTo=x
  b.hopStart=time
  b.hopDuration=.28+Math.min(.34,.18*Math.abs(x-b.hopFrom))
}
function onRail(b:Bird,x:number){
  if(b.fold===1&&Math.abs(b.root.position.x-x)<.035&&Math.abs(b.root.position.z+4)<.35)x=b.root.position.x
  if(!vacant(b,x))return false
  hop(b,x)
  b.job=anchor(b,x)
  b.onBar=true
  return true
}
function rest(b:Bird,t:number,checkRail=false){
  const {i}=b
  if(checkRail||b.mode==='rail'){
    const x=Number.isFinite(b.seat)?b.seat:i===returning?-.12:i===7?-.18:b.habit==='yield'?-.93:[-.67,2.76,-3.9,.15,-2.15,1.74,-5.25][i%7]
    return anchor(b,x)
  }
  const afloat=(x:number,y:number,z:number,dx:number,dz:number)=>treasures?.skirt(new V(x,y,z),dx,dz)??new V(x+dx,y,z+dz)
  if(i>=12)return afloat((i%8-3.5)*3.1,.07+.032*Math.sin(t*2+i),-10-4*Math.floor((i-12)/8),Math.sin(t*.4+i),Math.cos(t*.29+i))
  // With the raft out, two of them rest on it instead of the water.
  const plank=aboard(b)?treasures!.seat(i===1?1:-1):null
  if(plank)return plank.setY(plank.y+.349*b.root.scale.x)
  const z=[10,15,12,17,13.4,16.8,18,13,16,11,23,19][i]
  const x=[-1,3,-3,.3,1.68,-1.94,4,-4,5,-3,2,0][i]
  return afloat(x,.07+.026*Math.sin(t*2+i),-z,.52*Math.sin(.31*t+i),.42*Math.cos(t*.24+i))
}
function change(b:Bird,mode:'fly'|'rail'|'water',duration:number){
  if(b===pupil&&mode!=='rail')return
  if(mode==='fly'&&b.settled)b.launch=time
  b.mode=mode
  b.seat=NaN
  b.moodUntil=0
  b.until=time+(mode==='rail'?18+Math.random()**1.4*48:duration)
  b.settled=false
  if(mode==='rail'&&cluttered(rest(b,time,true).x))b.seat=perchSeat(b)??NaN
}
// The regular and every gull with a name stay around when the crowd leaves.
function stays(i:number){return i===returning||!!known.names[i]}
for(const b of birds){
  const {i,root}=b
  root.visible=i<baseCount||stays(i)
  root.scale.setScalar(.865+.055*Math.sin(i*4.17))
  if(i===returning)change(b,'rail',16)
  else if(i===3&&returning<0)change(b,'rail',13)
  else if(i===4||i===5)change(b,'water',i===4?22:15)
  else change(b,'fly',5+i*2.1)
  b.settled=b.mode!=='fly'
  b.fold=b.settled?1:0
  root.position.copy(b.settled?rest(b,0):orbit(i,0))
  b.yaw=b.settled?(i===3||i===returning?-1.02:i):Math.atan2(orbit(i,.1).x-root.position.x,orbit(i,.1).z-root.position.z)
}
let robbed=-1,theft=-30,dive=-30
function flightSpeed(b:Bird){
  return [17,13,20,22,10,17,18,15][b.i%8]
}
// Estimate the first reachable point using current momentum and the time needed to turn.
function interception(b:Bird,f:Food,reaction:number){
  const p=b.root.position
  const v=b.velocity
  const speed=flightSpeed(b)
  let lo=0,hi=.035
  const reachable=(dt:number)=>{
    const d=trajectory(f,f.age+dt).sub(p).addScaledVector(v,-Math.min(dt,.1))
    const turn=1-clamp((d.x*Math.sin(b.yaw)+d.z*Math.cos(b.yaw))/(d.length()||1),-1,1)
    return d.length()<.76+speed*Math.max(0,dt-reaction-.075-.067*turn)
  }
  while(hi<3.6&&!reachable(hi)){lo=hi;hi+=.055}
  for(let j=0;j<5;j++){
    const mid=(lo+hi)*.5
    if(reachable(mid))hi=mid
    else lo=mid
  }
  return hi
}
function assign(){
  if(time-dispersed<4||!food.some(f=>f.mesh.visible&&!f.ignored))return
  const free=birds.filter(b=>b.root.visible&&!b.out&&b.target<0&&b.bite<=0&&!reserved(b.i))
  for(const [id,f] of food.entries()){
    if(!free.length)return
    if(f.ignored||!f.mesh.visible||birds.some(b=>b.target===id))continue
    const choices=free.filter(b=>b.i!==f.droppedBy&&(b.i!==12||f.droppedBy>=0||f.age>=f.flight)).map(b=>{
      const toFood=trajectory(f,f.age+.23).sub(b.root.position).normalize()
      const behind=(1-toFood.x*Math.sin(b.yaw)-toFood.z*Math.cos(b.yaw))*.5
      const reaction=.025+Math.random()*.23+behind*.28+b.fold*.12+b.nap*.26+f.notice+
        (b.habit==='doze'?b.fold*.39:b.habit==='yield'?.17:0)
      const eta=interception(b,f,reaction)
      const loyalty=b.i===returning&&f.kind===favorite?.23:0
      const interest=Math.random()**2*.68+(f.droppedBy>=0&&b.i===12?-.45:0)
      const taste=b.habit==='rush'?-.22:b.habit==='preen'&&f.kind===2?-.19:b.habit==='doze'&&f.kind===1?-.14:0
      return {b,reaction,eta,score:eta+interest-loyalty+taste}
    }).sort((a,b)=>a.score-b.score)
    if(!choices.length)continue
    let pick=choices[0]
    const thief=choices.find(c=>c.b.i===3)
    if(thief&&time-theft>5&&pick!==thief&&thief.eta<pick.eta+.23&&Math.random()<.43&&pick.b.i!==returning){
      robbed=pick.b.i
      theft=time
      pick=thief
    }
    const {b,reaction,eta}=pick
    b.target=id
    b.react=time+reaction
    b.arrive=f.age+eta
    free.splice(free.indexOf(b),1)
  }
}
const up=new V(0,1,0)
// pet: the perched gull a drag strokes instead of turning the view; rubbed: how far it has been
// stroked, in pixels; px, py, pt: the last move.
let press:{stick:boolean,x:number,y:number,id:number,t:number,drag:boolean,yaw:number,pitch:number,pet:number,rubbed:number,px:number,py:number,pt:number}|undefined
let stolen=false,visitor=0,callAt=6
let offerUntil=-1,lastInput=0,quietPeck=-30,stayExtended=false
function cancelHand(){
  offerUntil=-1
  stayExtended=false
  teasing=false
}
document.addEventListener('pointerdown',()=>{lastInput=time;quietPeck=-30;if(!press)cancelHand()},true)
document.addEventListener('pointerup',()=>lastInput=time,true)
const offerPoint=new V()
const canvas=renderer.domElement
camera.rotation.order='YXZ'
canvas.onpointerdown=e=>{
  if(e.button!==0||press||bagPointer>=0)return
  e.preventDefault()
  // During the petting tutorial only its gull answers.
  if(pupil&&petTarget(e.clientX-vx,e.clientY-vy)!==pupil)return
  canvas.setPointerCapture(e.pointerId)
  audio('start')
  stolen=false
  visitor=birds.filter(b=>freeForPlay(b)).sort((a,b)=>a.root.position.lengthSq()-b.root.position.lengthSq())[0]?.i??0
  camera.updateMatrixWorld()
  offerPoint.set(held.position.x,-.16,-2.32).applyMatrix4(camera.matrixWorld)
  offerPoint.y=Math.max(2.15,offerPoint.y)
  const tip=held.localToWorld(new V(0,.27,0)).project(camera)
  const stick=!paused&&!pupil&&!finder.active&&hasFood&&kind!==3&&(e.clientY-vy)>innerHeight*.56&&Math.abs((e.clientX-vx)-innerWidth*(.5+tip.x*.5)-innerHeight*.035)<Math.max(32,innerHeight*.073)&&(e.clientY-vy)>innerHeight*(.5-tip.y*.5)-14
  if(stick){dragX=(e.clientX-vx);dragY=(e.clientY-vy)}
  const pet=!stick&&!paused&&!finder.active&&kind!==3?petTarget(e.clientX-vx,e.clientY-vy)?.i??-1:-1
  press={stick,x:(e.clientX-vx),y:(e.clientY-vy),id:e.pointerId,t:time,drag:false,yaw:camera.rotation.y,pitch:camera.rotation.x,pet,rubbed:0,px:e.clientX-vx,py:e.clientY-vy,pt:e.timeStamp}
}
// The perched gull closest to the finger, anywhere from its bill to its tail.
function petTarget(x:number,y:number){
  // The tutorial lights up an area around its gull: all of it counts.
  if(pupil){
    const r=areas.gull(),px=x+vx,py=y+vy
    return r&&px>r.left-14&&px<r.right+14&&py>r.top-14&&py<r.bottom+14?pupil:undefined
  }
  let best:Bird|undefined,nearest=1
  for(const b of birds){
    if(!b.root.visible||b.mode!=='rail'||!b.settled||b.picking||b.out||b.job||b.i===balanced)continue
    const [tail,bill,low,high]=[[0,.06,-.95],[0,.12,.85],[0,0,0],[0,.45,0]].map(p=>b.root.localToWorld(new V(...p)).project(camera))
    if(low.z>1)continue
    const sx=(p:T.Vector3)=>(p.x+1)*innerWidth/2,sy=(p:T.Vector3)=>(1-p.y)*innerHeight/2
    const dx=sx(bill)-sx(tail),dy=sy(bill)-sy(tail)
    const u=clamp(((x-sx(tail))*dx+(y-sy(tail))*dy)/(dx*dx+dy*dy||1),0,1)
    const reach=Math.max(30,1.1*Math.hypot(sx(high)-sx(low),sy(high)-sy(low)))
    const d=Math.hypot(sx(tail)+dx*u-x,sy(tail)+dy*u-y)/reach
    if(d<nearest){nearest=d;best=b}
  }
  return best
}
// Slow strokes soothe; rough, fast rubbing sends the gull off.
function stroke(b:Bird,x:number,y:number,ms:number){
  if(!press)return
  const d=Math.hypot(x-press.px,y-press.py),v=d/Math.max(8,ms)*1000
  press.px=x;press.py=y
  press.rubbed+=d
  if(b===pupil)rubbed+=d
  if(b.mode!=='rail'||!b.settled)return
  b.rough=Math.max(0,b.rough+(v>2400?d/260:-d/900))
  if(b.rough>1&&b!==pupil){
    b.rough=0;b.pet=0
    clearToy(b.i)
    change(b,'fly',8)
    audio('call')
    return
  }
  b.pet=Math.min(1,b.pet+d/220)
  if(b.pet>.3)done('pet')
  tags.show(b.i,time)
  if(Math.abs(x-press.x)>4)b.petSide=x>press.x?1:-1
  b.mood=0
  b.moodUntil=time+1.5
  b.until=Math.max(b.until,time+6)
  b.nap=0
}
canvas.onpointermove=e=>{
  if(!press||press.id!==e.pointerId)return
  const dx=(e.clientX-vx)-press.x,dy=(e.clientY-vy)-press.y
  if(Math.hypot(dx,dy)>12)press.drag=true
  if(!press.drag||stolen)return
  if(press.pet>=0){
    stroke(birds[press.pet],e.clientX-vx,e.clientY-vy,e.timeStamp-press.pt)
    press.pt=e.timeStamp
    return
  }
  offerUntil=-1
  if(press.stick){
    if(teasing||time-press.t>.23||dy< -22){
      if(!teasing){
        teaseAt=time
        // Once per offer, not once per finger movement.
        stat('hand')
        pursuer=birds.filter(b=>b.mode!=='rail'&&freeForPlay(b)).sort((a,b)=>a.root.position.distanceToSquared(offerPoint)-b.root.position.distanceToSquared(offerPoint))[0]?.i??-1
      }
      teasing=true
      done('hand')
      track((e.clientX-vx),(e.clientY-vy))
    }
    return
  }
  if(time-press.t>.32&&time-press.t<.48)insult=time
  hush()
  done('look')
  camera.rotation.y=T.MathUtils.clamp(press.yaw+dx/innerHeight*1.2/camera.zoom,-.63,.63)
  camera.rotation.x=T.MathUtils.clamp(press.pitch+dy/innerHeight/camera.zoom,-1.04,.36)

}
canvas.onlostpointercapture=e=>{if(press?.id===e.pointerId){press=undefined;cancelHand()}}
canvas.onpointerup=e=>{
  if(press?.id!==e.pointerId)return
  const startPoint=press
  const {stick,drag,pet,rubbed:length}=press
  press=undefined
  if(drag&&pet>=0){
    // A stroke along the back ends with a contented shake. Measured in distance, not in b.pet, which
    // fades with time: slow or short strokes count as well.
    const b=birds[pet]
    if(length>70&&b.mode==='rail'&&b.settled){
      b.mood=8;b.moodAt=time;b.moodUntil=time+1
      stat('pet')
      // The same gull counts it once in a while, so friendship takes some time together.
      if(time-b.pettedAt>25){
        b.pettedAt=time
        petted(b.i)
        tags.warm(time)
      }
    }
    return
  }
  if(paused||finder.active||(!hasFood&&kind!==3))return
  if(!drag&&!stick&&!finder.active&&touchProp((e.clientX-vx),(e.clientY-vy)))return
  if(!drag&&!stick&&(kind!==3||rod.inspect()==='idle')&&treasures?.tap(e.clientX-vx,e.clientY-vy,time,innerWidth,innerHeight))return
  if(kind===3){
    hush()
    if(!drag){
      rod.cast((e.clientX-vx),(e.clientY-vy),time)
      const state=rod.inspect()
      if(state==='cast')done('cast')
      if(state==='wind')done('hook')
    }
    else if(rod.inspect()==='show'&&(e.clientY-vy)-startPoint.y>54&&(e.clientY-vy)-startPoint.y>Math.abs((e.clientX-vx)-startPoint.x)
      &&Math.abs(startPoint.x-innerWidth/2)<Math.min(innerWidth*.4,innerHeight*.3)
      &&Math.abs(startPoint.y-innerHeight/2)<innerHeight*.21)document.getElementById('use')!.click()
    return
  }
  if(stolen){cancelHand();return}
  const duration=time-startPoint.t
  if(!drag&&duration>=.32){
    offerUntil=time+1.85
    return
  }
  hush()
  if(stick&&teasing){
    const near=mouthAt((e.clientX-vx),(e.clientY-vy))
    if(near){handFeed(near);return}
    teasing=false
    if(offerUntil>time){offerUntil=time+1.85;stayExtended=true;return}
    const rise=startPoint.y-(e.clientY-vy)
    const side=(e.clientX-vx)-startPoint.x
    const flick=rise>Math.max(80,innerHeight*.125)&&rise>Math.abs(side)*.8&&duration<.46
    if(flick&&!landing((e.clientX-vx),(e.clientY-vy))){
      const power=rise/innerHeight
      toss(clamp(side/innerWidth*1.8,-1,1),clamp(.06+power*1.16+power/Math.max(.15,duration)*.1,.15,1))
    }else putDown((e.clientX-vx),(e.clientY-vy))
    return
  }
  if(stick){
    audio('eat')
    if(drag&&portion===1){
      portion=.5
      toss(-.25,.38,false,-1)
    }else{
      insult=chewed=time
      burst(held.localToWorld(new V(0,.21,0)))
      portion-=1/[2,3,2][kind]
      if(portion<.001){
        last=time
        consume()
      }
    }
  }else if(!drag)toss((e.clientX-vx)/innerWidth*2-1,1-(e.clientY-vy)/innerHeight)
}
let rally=-30,insult=-30,scare=-30,shakeAt=-30
let portion=1,chewed=-10,bagPointer=-1,bagY=0
let kind=0,hasBag=true,hasFood=true
function consume(){
  portion=1
  if(!hasBag){
    hasFood=held.visible=false
    document.querySelector('#tools span')!.textContent=t('먹이 선택')
  }
}
const dialog=document.querySelector('dialog')!
const rod=fishing(scene,camera,explain,place,()=>document.querySelector<HTMLButtonElement>('#items button:last-child')!.click(),i=>trinkets[i].clone())
equipment(k=>{
  cancelHand()
  kind=k
  if(k===3)rodSince=time
  // Picking food again after a theft is exactly what the refill hint points to.
  if(!hasBag&&k!==3)done('refill')
  hasBag=hasFood=true
  portion=1
  choose(held,k)
  held.visible=k!==3
  bag.hidden=k===3
  bag.dataset.kind=String(k)
  bag.setAttribute('aria-label',t('{food} 봉지. 누르면 흔들기, 위로 밀면 쏟기',{food:['새우깡','식빵','멸치'][k]??'먹이'}))
  bag.disabled=false
  bag.style.opacity='1'
})
const bag=document.querySelector<HTMLButtonElement>('#bag')!
const finder=photos(renderer,scene,camera,[held,...rod.gear])
const loot=new T.Group()
const oldPack=new T.Group()
loot.add(oldPack)
birds[3].head.add(loot)
loot.position.set(0,-.27,.61)
loot.visible=false
box(oldPack,0xe73d21,.39,.56,.105,0,0,0)
box(oldPack,0xffedba,.395,.25,.113,0,.036,0)
box(oldPack,0xff8421,.414,.053,.112,0,-.237,0)
for(let i=-1;i<=1;i++)box(oldPack,0xffb62b,.056,.19,.052,i*.089,.3,0).rotation.z=-i*.29
let heist=-40,raidAt=42,snatched=-40
// Test panel: start an event at once, skipping the waits that keep normal play calm.
let forceRaid=false,forceGift=false,forcePeek=false
function summon(b:Bird){
  if(playing(b.i))clearToy(b.i)
  b.target=-1
  b.carryUntil=0
  b.out=false
  if(b.root.visible)return
  b.root.visible=true
  b.arrived=time
  b.fold=0
  b.root.position.copy(orbit(b.i,time))
  change(b,'fly',8)
}
const grabPoint=new V(),escapePoint=new V()
// Match the actual package when a bird takes it.
const stolenPacks=[...bag.querySelectorAll('svg')].map((art,i)=>{
  if(!i)return oldPack
  const svg=art.cloneNode(true) as SVGSVGElement
  svg.setAttribute('width','240')
  svg.setAttribute('height','292')
  const texture=new T.TextureLoader().load('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg)))
  texture.colorSpace=T.SRGBColorSpace
  const pack=new T.Mesh(new T.PlaneGeometry(.52,.635),new T.MeshBasicMaterial({map:texture,side:T.DoubleSide,alphaTest:.28}))
  loot.add(pack)
  return pack
})
function raid(){
  const thief=birds[3]
  const forced=forceRaid&&hasBag&&!finder.active&&kind!==3&&!dialog.open&&!staged()&&!press&&bagPointer<0&&time-heist>2.7
  if(forced)summon(thief)
  if(forced||!playing(3)&&time-lastInput<15&&time-dispersed>10&&hasBag&&!finder.active&&time>raidAt&&kind!==3&&camera.rotation.x>-.22&&!dialog.open&&!staged()&&!press&&bagPointer<0&&thief.target<0&&time-peek>6){
    forceRaid=false
    heist=time
    raidAt=time+62+Math.random()*45
    grabPoint.set(-.62*camera.aspect,-.74,-1.95).applyMatrix4(camera.matrixWorld)
    escapePoint.set(.18,1.65,-8).applyMatrix4(camera.matrixWorld)
  }
  if(time-heist<2.7&&snatched<heist){
    if(finder.active||kind===3||bagPointer>=0||press||dialog.open)heist=-40
    else if(thief.root.position.distanceTo(grabPoint)<.39){
      if(bag.classList.contains('clipped')){
        bag.classList.remove('clipped')
        audio('rustle')
        heist=-40
        thief.head.add(toys[4])
        toys[4].position.set(0,-.01,.54)
        clipTaken=time
        remember('봉지 대신 집게를 물어 갔다',.1,'normal')
        return
      }
      stolenPacks.forEach((model,i)=>model.visible=i===kind)
      snatched=time
      hasBag=false
      known.thefts++
      stat('theft')
      remember(ko('봉지를 뺏긴 날 · {n}번째',{n:known.thefts}),.42,'normal','theft')
      audio('rustle')
      bag.animate([{transform:'translateY(-35%) rotate(14deg)',opacity:1},{transform:'translateY(-85%) scale(.3)',opacity:0}],{duration:180})
    }
  }
  const age=time-snatched
  loot.visible=age<3.35
  loot.rotation.y=1.1*Math.sin(age*2.3)
  loot.rotation.z=.34*Math.sin(age*8)
  bag.style.opacity=hasBag?'1':age<6.3?'0':'.76'
  bag.classList.toggle('empty',!hasBag)
  bag.disabled=!hasBag&&age<6.3
  bag.style.pointerEvents=bag.disabled?'none':'auto'
}
function invite(){
  const b=birds.find(b=>!b.root.visible)
  if(!b)return
  b.root.visible=true
  b.out=false
  b.arrived=time
  b.fold=0
  b.root.position.copy(orbit(b.i,time))
  b.root.position.x=(b.i%2?1:-1)*(14+b.i%9)
  change(b,'fly',12)
  b.velocity.set(0,0,0)
}
// A reward's notice stays its full time: touches and lesser notes leave it alone.
function hush(){
  if(time>=heldUntil)hint.style.opacity='0'
}
function explain(text:string,held=false){
  if(time<heldUntil)return
  if(held)heldUntil=time+2.8
  hint.textContent=t(text)
  hint.style.opacity='1'
  hintUntil=time+2.8
}
function shake(pour:boolean){
  if(time-shakeAt<.38)return
  shakeAt=time
  done('bag')
  if(pour)done('pour')
  stat(pour?'pour':'shake')
  audio('rustle')
  bag.animate((pour?[68,90,145,150,0]:[0,24,-18,20,-12,0]).map((a,i)=>({
    transform:'translateY('+((i<4&&(pour||i))?(pour?-60:-14):0)+'px) rotate('+(a-10)+'deg)'
  })),{duration:pour?720:460})
  if(!hasBag){rally=time;insult=time;return}
  if(pour){
    portion=1
    hush()
    // Now and then the whole bag goes up in a shower of snacks and a crowd arrives.
    const shower=forceShower||Math.random()<.08
    forceShower=false
    for(let j=0;j<(shower?22:7);j++)invite()
    scare=time
    rally=-30
    if(shower){
      showerAt=time
      for(let j=0;j<16;j++)toss((j%8-3.5)*.3,.18+Math.floor(j/8)*.34,true,j)
      remember('새우깡 비',.9,'rare')
      setTimeout(()=>audio('call'),350)
    }else for(let j=0;j<9;j++)toss((j%5-2)*.39,.22+Math.floor(j/5)*.31,true,j)
  }else{
    invite()
    invite()
    rally=time
    last=time

  }
}
bag.onpointerdown=e=>{
  if(press||bagPointer>=0)return
  bagPointer=e.pointerId
  bagY=(e.clientY-vy)
  bag.setPointerCapture(e.pointerId)
  bag.style.transform='translateY(-12px) rotate(3deg)'
  audio('start')
}
bag.onpointermove=e=>{
  if(e.pointerId!==bagPointer)return
  const lift=clamp(bagY-(e.clientY-vy),0,75)
  bag.style.transform='translateY('+(-12-lift)+'px) rotate('+(3+lift*1.35)+'deg)'
}
bag.onpointerup=e=>{
  if(e.pointerId!==bagPointer)return
  bag.style.transform=''
  shake(bagY-(e.clientY-vy)>32)
  bagPointer=-1
}
bag.onlostpointercapture=()=>{bagPointer=-1;bag.style.transform=''}
bag.onclick=e=>{if(e.detail===0)shake(false)}
function toss(x:number,y:number,pour=false,j=0){
  const f=food.find(f=>!f.mesh.visible&&!f.pending)
  if(!f)return
  f.kind=kind
  choose(f.mesh,kind)
  f.droppedBy=-1
  f.ignored=false
  const rush=pour?1:Math.max(0,1-(time-last)/.95)
  f.notice=(.015+Math.random()**1.85*.49)*(.68+y*1.12)+rush*.13
  f.miss=[.066,.044,.102][kind]+rush*.11
  const amount=pour?1:portion
  if(!pour){
    done('throw')
    stat('throw')
    tosses++
    audio('throw')
    count=time-last>5?1:count+1
    if(count%2===0)invite()
  }
  last=time
  if(!pour&&j!==-1)consume()
  const reach=clamp((y-.12)/.8,0,1)
  const depth=5.35+reach**1.35*[27,21,30][kind]
  f.flight=.93+reach*1.38
  f.age=pour?-.035*j:0
  f.mesh.scale.y=amount
  f.start.set(pour?-.41*camera.aspect:held.position.x,-.31,-1).applyMatrix4(camera.matrixWorld)
  f.end.set(x*depth*camera.aspect*.54,.11,-depth).applyAxisAngle(up,camera.rotation.y)
  f.end.z=Math.min(-5.15,f.end.z)
  if(!pour&&y<.38){
    skips=time-lastSkip<4?skips+1:1
    lastSkip=time
    if(skips===3){
      skips=0
      pendingShoal=f.end.clone().multiplyScalar(1.36)
    }
  }
  f.lift=(pour?1.1+(j%3)*.48+(time===showerAt?1.6+(j%4)*.5:0):1.32)+[4.85,4,5.3][kind]*y+Math.max(-.12,camera.rotation.x)*4
  f.mesh.visible=!pour
  f.pending=pour
  f.mesh.position.copy(f.start)
  assign()
}
let skips=0,lastSkip=-10,jumpAt=-20
let pendingShoal:T.Vector3|undefined
const shoal=new V()
const fish=Array.from({length:5},(_,i)=>{
  const body=new T.Group()
  body.visible=false
  scene.add(body)
  const color=i===4?0xffab25:0x58dadb
  const flank=new T.Mesh(new T.OctahedronGeometry(1),new T.MeshLambertMaterial({color,flatShading:true}))
  flank.scale.set(.67,.28,.19)
  body.add(flank)
  box(body,color,.22,.32,.07,-.62,0,0).rotation.z=.78
  box(body,0x162d42,.077,.077,.08,.31,.06,.092)
  return body
})
function leap(){
  fish.forEach((body,i)=>{
    const u=(time-jumpAt-i*.22)/1.14
    if(body.visible&&u>=1){
      burst(body.position,true)
      audio('water')
    }
    body.visible=u>=0&&u<1
    if(!body.visible)return
    body.position.copy(shoal)
    body.position.x+=(u-.5)*5-i*.34
    body.position.y=4*u*(1-u)*(i===4?4.6:2.4+i*.38)
    body.position.z-=i*.54
    body.rotation.z=Math.atan2((1-2*u)*12,5)
  })
}
const crumbs=Array.from({length:54},()=>({
  mesh:box(scene,0xffad37,.065,.07,.078,0,0,0),v:new V(),life:0
}))
let cursor=0
function burst(pos:T.Vector3,water=false){
  for(let i=0;i<9;i++){
    const c=crumbs[cursor++%crumbs.length]
    c.life=.48
    c.mesh.position.copy(pos)
    c.mesh.material=water?spray:gold
    c.v.set(Math.cos(i*2.4)*2,1+Math.random()*2,Math.sin(i*2.4)*2)
  }
}
const gold=crumbs[0].mesh.material,spray=new T.MeshLambertMaterial({color:0xcfffff})
// Predict close passes in world space. Steer the velocity, never displace the mesh.
function avoid(b:Bird,desired:T.Vector3){
  const p=b.root.position
  for(const other of birds){
    if(b===other||!other.root.visible)continue
    if(p.distanceToSquared(other.root.position)>49)continue
    const d=p.clone().sub(other.root.position)
    if(d.lengthSq()>49)continue
    const v=b.velocity.clone().sub(other.velocity)
    const eta=clamp(-d.dot(v)/(v.lengthSq()+.01),0,.48)
    const near=d.clone().addScaledVector(v,eta)
    const clearance=1.35+1.72*(1-Math.max(b.fold,other.fold))
    if(near.length()>=clearance)continue
    const side=b.i>other.i?1:-1
    if(near.lengthSq()<.36)near.y+=side*.48
    const weight=b.priority>other.priority?.15:1
    desired.addScaledVector(near.normalize(),weight*6*(1-clamp(d.addScaledVector(v,eta).length()/clearance,0,1))**2)
  }
}
function carry(b:Bird,k:number,amount:number){
  choose(b.prize,k)
  const size=k===1?.69:.58
  b.prize.scale.set(size,size*amount,size)
  b.fed=time
  b.prize.userData.length=size*amount
  b.prize.position.set(0,k===1?-.087:-.012,.55)
  b.prize.rotation.z=k===1?.32:Math.PI/2
  b.carryPath.copy(b.root.position)
  if(k===1){
    const away=b.root.position.clone().sub(camera.position)
    away.y=0
    away.normalize().multiplyScalar(clamp(b.root.position.length(),6.6,24))
    b.carryPath.set(away.x,Math.max(3.7,b.root.position.y+.5),away.z)
  }
  b.carryUntil=time+(k===1?3.6+Math.random()*3:k===2?1.9+Math.random():.65+Math.random()*.9)
  if(b.habit==='retreat'){
    b.carryUntil=Math.max(b.carryUntil,time+4.8)
    b.carryPath.set(b.root.position.x<0?-7:7,2.6,-14)
    if(b.mode!=='fly')change(b,'fly',7)
  }
  b.bite=.45
}
function moveBird(b:Bird,dt:number,offering:boolean){
  const {i,root,velocity,head}=b,p=root.position
  if(!root.visible)return
  if(b.target>=0&&!food[b.target].mesh.visible)b.target=-1
  const f=food[b.target]
  const lure=offering&&i===visitor&&!f
  const grab=i===3&&snatched<heist&&time-heist<2.7
  const flee=i===3&&time-snatched<3.35
  const leaving=b.out
  const closeup=!sidePeek&&i===2&&time-peek<3.35&&!f&&!lure&&!offering
  const scared=i===1&&time-scare<1.25
  const interested=!(b.habit==='doze'&&b.nap>.35)&&b.mode!=='rail'&&(time-rally>b.delay&&time-rally<4+b.delay||time-feint<1.5&&time-feint>b.delay*.35)&&i%4!==2
  const chase=i===robbed&&time-theft<2.9&&birds[3].root.visible
  const splash=i===5&&time-dive<1.4
  const giving=i===courier&&time-giftStart<6
  const stealing=!!b.job
  const scatter=time-dispersed<4&&!f&&!lure
  const reacting=b!==pupil&&(giving||stealing||scatter||grab||flee||closeup||f||lure||scared||leaving||chase||splash||interested&&i%3!==1)
  if(reacting){
    if(b.mode!=='fly')change(b,'fly',6)
    b.until=Math.max(b.until,time+3)
  }else if(time>b.until&&i!==balanced){
    if(b.mode==='fly'){
      const perch=kind!==3&&(i<=7||b.habit==='watch'||b.habit==='yield'||!!known.names[i])&&(i===7||Math.random()<(known.names[i]?.85:b.habit==='watch'?.88:b.habit==='yield'?.63:.38))&&birds.filter(a=>a.mode==='rail').length<2&&perchSeat(b)!==undefined
      change(b,perch?'rail':'water',12+Math.random()*16)
    }else change(b,'fly',7+Math.random()*18)
  }
  b.bite=Math.max(0,b.bite-dt)
  b.prize.visible=!flee&&time<b.carryUntil
  if(b.prize.visible){
    const swallow=1-T.MathUtils.smoothstep(time,b.carryUntil-.47,b.carryUntil)
    b.prize.position.z=.32+.23*swallow
    b.prize.scale.x=b.prize.scale.z=(b.prize.children[1].visible?.69:.58)*swallow
    b.prize.scale.y=b.prize.userData.length*swallow
  }
  const planked=aboard(b),water=b.mode==='water'&&!planked,rail=b.mode==='rail'
  const dest=orbit(i,time+.54)
  let rate=2.1,speed=9,landing=0
  b.priority=grab||flee||closeup?45:lure?40:f?25-b.target:b.settled?35:0
  if((stealing||giving)&&!lure){
    dest.copy(stealing?b.job!:giftSpot)
    rate=5
    speed=stealing?19:11
    b.priority=55
  }else if(scatter){
    dest.set((i%2?1:-1)*(21+i%8),6+i%5,-18-i%6)
    speed=12
  }else if(grab||flee){
    dest.copy(grab?grabPoint:escapePoint)
    if(flee){
      dest.x+=1.35*Math.sin((time-snatched)*1.93)
      dest.y+=Math.sin((time-snatched)*3)
    }
    speed=grab?20:8
    rate=5
  }else if(closeup){
    const age=time-peek
    dest.copy(face).addScaledVector(edge,1-T.MathUtils.smoothstep(age,.93,1.95)+T.MathUtils.smoothstep(age,2.8,3.35))
    speed=22
    rate=5.5
  }else if(lure){
    dest.copy(offerPoint)
    rate=6
    speed=16
    if(p.distanceTo(dest)<.16&&time-last>.22){
      offerUntil=-1
      stolen=true
      teasing=false
      feed(i,kind)
      carry(b,kind,portion)
      consume()
      last=time
      b.fed=time
      b.bite=.48
      if(kind!==1)burst(offerPoint)
      audio('eat')
    }
  }else if(scared){
    b.target=-1
    dest.set(-6,6,-16)
  }else if(f){
    const delta=f.mesh.position.clone().sub(p)
    const beak=new V(0,.1,.69*b.root.scale.x).applyQuaternion(root.quaternion)
    const distance=delta.distanceTo(beak)
    const horizon=Math.max(.025,b.arrive-f.age)
    if(time<b.react){
      dest.copy(p).addScaledVector(velocity,.19)
      rate=4.3
    }else{
      if(horizon<.06&&distance>1.12)b.arrive=f.age+interception(b,f,0)
      const dtAim=Math.max(.035,b.arrive-f.age)
      dest.copy(trajectory(f,b.arrive)).addScaledVector(beak,-.8)
      dest.y=Math.max(.22,dest.y)
      rate=1/Math.max(.047,dtAim-.072)
      speed=flightSpeed(b)
    }
    if(time>=b.react&&(distance<.49||delta.length()<.53)&&p.z<-2.65){
      b.target=-1
      const strain=clamp(velocity.length()/flightSpeed(b),0,1)
      if(f.miss>0&&Math.random()<f.miss+.085*strain){
        f.droppedBy=i
        f.ignored=Math.random()<.46
        f.miss=0
        f.notice=.08
        f.start.copy(f.mesh.position)
        f.end.copy(f.start).add(new V(i%2?1.3:-1.3,0,-1.2))
        f.end.y=.09
        f.flight=.93
        f.lift=.38
        f.age=0
        b.bite=.3
      }else if(i===5&&time-dive>7)dive=time
      else{
        feed(i,f.kind)
        carry(b,f.kind,f.mesh.scale.y)
        b.fed=time
        b.bite=.48
        if(f.kind!==1)burst(f.mesh.position)
        f.mesh.visible=false
        audio('eat')
        if(Math.random()<.25)audio('call')
      }
    }
  }else if(splash){
    dest.copy(p)
    dest.y=time-dive<.8?-.3:4
    rate=6
    speed=13
    if(p.y<.24&&velocity.y<-.5){burst(p,true);dive=time-.81;velocity.y=0}
  }else if(leaving){
    dest.set(i%2?32:-32,6,-26)
    if(Math.abs(p.x)>29){root.visible=false;b.wake.visible=false;return}
  }else if(water||rail||planked){
    dest.copy(rest(b,time))
    const distance=p.distanceTo(dest)
    if(!b.settled)landing=1-T.MathUtils.smoothstep(distance,.35,2.4)
    if(!b.settled&&distance<.19){
      b.settled=true
      if(water){burst(p,true);audio('water')}
    }
    if(!b.settled&&distance>2.2)dest.y+=Math.min(1.35,(distance-2.2)*.4)
    rate=3.1
    speed=7
  }else if(b.habit==='retreat'&&b.prize.visible){
    dest.copy(b.carryPath)
    dest.y+=.55*Math.sin((time-b.fed)*1.8)
    speed=7.4
  }else if(b.prize.visible&&b.prize.children[1].visible){
    const elapsed=time-b.fed
    dest.copy(b.carryPath)
    dest.x+=(i%2?1:-1)*(elapsed-1.1)*1.24
    dest.y+=Math.sin(elapsed*2)*.33
    speed=5.2
  }else if(b.bite>0){
    dest.copy(p).add(new V(i%2?3:-3,3,-3))
  }else if(chase){
    dest.copy(birds[3].root.position).add(new V(0,.7,-1.5))
    speed=14
  }else if(interested){
    const angle=i*2.4+(time-Math.max(rally,feint)-b.delay)*(.61+i*.019)
    dest.set(Math.sin(angle)*(1.7+i%4),2.7+i%3+.73*Math.cos(angle*1.4),-8+Math.cos(angle)*2.3-i*.38)
  }else if(time>jumpAt&&time<jumpAt+2.3&&i%2){
    dest.copy(shoal).add(new V(i%3?3:-3,4+i*.42,-i))
  }else if(b.habit==='watch'&&time-b.fed<6){
    dest.set(2.3*Math.sin(time*1.65),3.7+.44*Math.sin(time*2),-6.5)
  }
  const desired=dest.sub(p).multiplyScalar(rate).clampLength(0,speed)
  if(!b.settled&&!closeup&&!grab&&!flee&&!giving&&!stealing)avoid(b,desired)
  const reaching=teasing&&i===pursuer&&stealing
  const blend=b.settled?13:f?15:reaching||stealing||lure?17:5
  velocity.lerp(desired,1-Math.exp(-blend*dt))
  p.addScaledVector(velocity,dt)
  if(p.y<.06){p.y=.06;velocity.y=Math.max(0,velocity.y)}
  const hopPhase=(time-b.hopStart)/b.hopDuration
  const hopping=hopPhase<1&&(rail||b.onBar)
  const grounded=!hopping&&(rail&&b.settled||b.onBar&&!!b.job&&p.distanceToSquared(b.job)<.012)
  // A walk along the rail: small steps with a bob, instead of one hop.
  const steps=Math.max(3,Math.round(Math.abs(b.hopTo-b.hopFrom)/.16))
  const stepping=hopping&&b.walk?Math.sin(hopPhase*Math.PI*steps):0
  if(hopping){
    p.copy(anchor(b,T.MathUtils.lerp(b.hopFrom,b.hopTo,b.walk?hopPhase:T.MathUtils.smoothstep(hopPhase,0,1))))
    p.y+=b.walk?.02*Math.abs(stepping):4*hopPhase*(1-hopPhase)*(.14+.11*Math.abs(b.hopTo-b.hopFrom))
    velocity.set(0,0,0)
  }else if(grounded){
    p.copy(b.onBar?anchor(b,b.job!.x):rest(b,time))
    velocity.set(0,0,0)
  }
  b.fold=hopping?(b.walk?1:.98):grounded?1:damp(b.fold,b.settled?1:0,7,dt)

  // Keep the last heading when nearly still and take the shorter turn across ±π.
  const horizontal=Math.hypot(velocity.x,velocity.z)
  let yaw=b.yaw
  const tapping=grounded&&i===beggar&&time<peckEnd
  if(i===postBird&&collected<0&&p.distanceTo(approach)<1.8)yaw=camera.rotation.y
  else if(i===demonstrator)yaw=0
  else if(tapping)yaw=camera.rotation.y+(byBag?-.24:-.51)
  else if(b.picking)yaw=b.job!.x>row.find(q=>q.mesh.visible)!.mesh.position.x?-1.5:1.5
  else if(lure||i===beggar&&time<peckEnd)yaw=camera.rotation.y
  else if(reaching)yaw=Math.atan2(velocity.x,velocity.z)
  else if(grounded&&winter.pecking(i))yaw=0
  else if(stealing&&velocity.length()<2)yaw=.47
  else if(giving&&p.distanceTo(giftSpot)<1)yaw=0
  else if(grab||closeup&&p.distanceTo(face)<3)yaw=Math.atan2(-p.x,-p.z)
  else if(hopping&&b.walk)yaw=Math.sign(b.hopTo-b.hopFrom)*1.25
  else if(b.settled&&rail&&b.mood===5)yaw=Math.atan2(-p.x,-p.z)+.14
  // On the raft two of them stand side by side, facing out.
  else if(b.settled&&planked)yaw=(i===1?.3:-.12)+.12*Math.sin(.34*time+i)
  else if(b.settled)yaw=rail?(i%2?-1.02:1.1):i+.45*Math.sin(.34*time+i)
  else if(horizontal>.48)yaw=Math.atan2(velocity.x,velocity.z)
  const turn=Math.atan2(Math.sin(yaw-b.yaw),Math.cos(yaw-b.yaw))
  const limit=f||lure||closeup||reaching||b.picking?5.4:2.85
  b.yaw+=clamp(turn*(1-Math.exp(-6*dt)),-limit*dt,limit*dt)
  const launch=clamp(1-(time-b.launch)/.9,0,1)
  const pitch=-.5*landing-.25*launch+(i===demonstrator?.04:i===beggar&&time<peckEnd?0:lure&&p.distanceTo(offerPoint)<1?0:closeup&&p.distanceTo(face)<1?-.06:b.settled?0:clamp(-Math.atan2(velocity.y,horizontal+1),-.55,.62))
  root.rotation.set(grounded?0:damp(root.rotation.x,pitch,7,dt),b.yaw,grounded?0:damp(root.rotation.z,b.settled?0:clamp(-turn*.35,-.3,.3),4,dt),'YXZ')
  // A perched gull shifts its weight from foot to foot.
  if(grounded)root.rotation.z=.022*Math.sin(time*.8*b.restRate+i*1.3)
  if(hopping&&b.walk)root.rotation.set(0,b.yaw,.06*stepping,'YXZ')
  // Weather: gusts with the rain and cloud, a hunch in the rain, a puffed-up ball in the snow.
  const rain:number=scene.userData.rain??0,snow:number=scene.userData.snow??0
  const gust=(.8*rain+.45*(scene.userData.cloud??0))*Math.max(0,Math.sin(time*.53+1.3)+.6*Math.sin(time*1.37+i*.2))
  if(grounded)root.rotation.x=.07*gust
  else if(!b.settled)root.rotation.z+=.1*gust*Math.sin(time*5+i)
  if(time>b.lookUntil){
    const quick=Math.random()<.34
    b.lookUntil=time+(quick?.18+Math.random()*.25:.65+Math.random()*2.35)
    b.look=(Math.random()-.5)*1.48
    if(b.settled&&Math.random()<.55)b.twitch=time
    if(water&&time-b.peck>4&&Math.random()<.2)b.peck=time
    if(grounded&&time-b.preen>6&&Math.random()<.12)b.preen=time
    if(b.settled&&Math.random()<.14)b.skyUntil=time+.6+Math.random()*1.2
  }
  if(time>b.blinkAt){
    b.blinkAt=time+(Math.random()<.11?.22:1.2+Math.random()*5)
    b.blink=time
  }
  if(grounded&&time>b.moodUntil){
    // Long rests alternate with short inspections; avoid a fixed sleep / departure cycle.
    const draw=Math.random()
    // 6 stretches one wing, 7 calls with the head thrown back, 8 shakes out its feathers.
    b.mood=draw<.2&&b.mood!==1?1:draw<.38?2:draw<.52?3:draw<.64?4:draw<.72?6:draw<.8?7:draw<.87?8:0
    if(b.habit==='watch'&&draw<.78)b.mood=5
    if(b.habit==='doze'&&draw<.61)b.mood=1
    if(b.habit==='preen'&&draw<.62)b.mood=3
    if(b.habit==='rush'&&draw<.64)b.mood=2
    if(rain>.5&&draw>.8)b.mood=8
    b.echo=false
    // 9: a few steps along the rail to a free spot.
    if(draw>.87&&draw<.95&&!(b.habit==='watch'||b.habit==='doze')){
      const x=b.root.position.x+(Math.random()<.5?-1:1)*(.45+Math.random()*.9)
      if(vacant(b,x)){b.seat=x;hop(b,x);b.walk=true;b.hopDuration=.45+Math.abs(x-b.hopFrom)*1.05}
      b.mood=0
    }
    b.restRate=.67+Math.random()*.92
    b.moodAt=time
    b.side=Math.random()<.5?-1:1
    b.called=false
    b.moodUntil=time+(b.mood===1?2.3+Math.random()**1.3*12:b.mood===6?1.9+Math.random()*.8:b.mood===7?1.8:b.mood===8?1:1.5+Math.random()*4.8)
    if(b.mood===1)b.until=Math.max(b.until,b.moodUntil+3+Math.random()*6)
    if(b.mood===3)b.preen=time
    if(b.mood===4)b.twitch=time
  }
  const begging=grounded&&kind!==3&&hasFood&&(b.mood===2||tapping)
  const watching=grounded&&(b.mood===5||playing(i))&&!tapping&&!teasing&&!b.picking
  const curious=watching||begging||teasing||prompt>0||time-insult<2.2||interested||offering||b.picking
  if(teasing&&b.settled&&Math.abs(hand.x)>.08)root.rotation.y+=.09*Math.sin(4*hand.x)
  const offset=(teasing?Math.atan2(offerPoint.x-p.x,offerPoint.z-p.z):Math.atan2(-p.x,-p.z))-b.yaw
  const glance=watching?clamp(Math.atan2(Math.sin(offset),Math.cos(offset)),-1.05,1.05):begging?clamp(-b.yaw+.2,-.84,.84):teasing?clamp(Math.atan2(Math.sin(offset),Math.cos(offset)),-.87,.87):prompt>0?.56:clamp(Math.atan2(Math.sin(offset),Math.cos(offset)),-.53,.53)
  const bath=time-b.peck
  const dip=water&&b.settled?Math.sin(Math.PI*clamp(bath/1.25,0,1))**2:0
  const shake=water&&b.settled?Math.sin(Math.PI*clamp((bath-1.24)/1.08,0,1)):0
  const groom=grounded&&!curious?Math.sin(Math.PI*clamp((time-b.preen)/1.13,0,1))**2:0
  const bob=b.settled&&!groom?Math.sin(Math.PI*clamp((time-b.twitch)/.26,0,1))**2:0
  const blink=Math.sin(Math.PI*clamp((time-b.blink)/.126,0,1))
  const calm=grounded&&!curious&&!b.picking
  const mu=clamp((time-b.moodAt)/Math.max(.1,b.moodUntil-b.moodAt),0,1)
  const swell=Math.sin(Math.PI*mu)
  const reach=calm&&b.mood===6?b.side*T.MathUtils.smoothstep(swell,0,.55):0
  // Long call: a dip, the head thrown back, then a few short bows.
  const calling=calm&&b.mood===7?mu:-1
  const call=calling<0?0:calling<.2?.42*Math.sin(Math.PI*calling/.2):calling<.55?-1.05*Math.sin(Math.PI*(calling-.2)/.35):.28*Math.abs(Math.sin((calling-.55)*Math.PI*6.7))*(1-calling)/.45
  if(calling>.25&&!b.called){
    b.called=true
    audio('call')
    if(!b.echo)chorus={i,t:time}
  }
  const fluff=calm&&b.mood===8?swell:0
  const sky=b.settled&&time<b.skyUntil&&!curious?1:0
  // Being stroked: eyes close, feathers loosen, the head leans into the finger.
  b.pet=Math.max(0,b.pet-dt*(press?.pet===i?.15:.6))
  if(!grounded)b.pet=0
  const pet=b.pet
  if(fluff)root.rotation.z+=.07*fluff*Math.sin(38*time)
  const lean=b.picking&&pickingAt>=0?.69*T.MathUtils.smoothstep(time-pickingAt,.28,.47):i===demonstrator?.73*T.MathUtils.smoothstep(time-started,1.35,1.79):0
  const stretch=grounded&&!curious&&!b.picking&&b.mood===4?Math.sin(Math.PI*clamp((b.moodUntil-time)/1.45,0,1))**2:0
  const ruffle=grounded&&Math.max(groom,fluff)>.1?Math.sin(31*time)*Math.max(groom,fluff):grounded?.45*pet*Math.sin(5*time)+.55*snow+.22*gust*Math.sin(23*time+i):0
  const nod=(grounded&&winter.pecking(i)?.94+.26*Math.sin(time*12):0)-.23*stretch+(tapping?.15+peckBounce*.58:0)+lean+.16*bob+(i===lowBite?.84:.34)*Math.sin(b.bite/.48*Math.PI)+1.05*dip+.37*groom
  const play=playOf(i)
  const dancing=!!play&&play.kind===1&&time-play.start<4.55
  const beat=dancing?Math.sin((time-play!.start)*Math.PI/.32):0
  const sleepy=groom<.02&&bath>2.5&&b.settled&&!curious&&!dancing&&time-last>2&&(rail?b.mood===1:(i===3||i%3===1||b.habit==='doze')&&Math.sin(.43*time+i*2)>.06)
  b.nap=damp(b.nap,sleepy?1:0,sleepy?1.55:4,dt)
  const droop=b.nap*(.55+.21*Math.sin(time*1.7*b.restRate+i)+.08*Math.sin(time*.67+i))
  // Sitting on the shrimp chip float: pecks, then a puzzled look.
  const puzzled=i===4?rod.puzzled():null
  head.rotation.x=damp(head.rotation.x,(puzzled?.nod??0)*1.05+nod+.25*Math.abs(beat)+droop+(begging?.28:0)-(teasing?hand.y*.69:0)-(rail?.15:.02)+call-.45*sky+.18*pet+(grounded?.12*rain:0)-(b.settled?0:root.rotation.x*.55),b.nap>.5?6:18,dt)
  head.rotation.y=damp(head.rotation.y,groom*1.72+shake*.4*Math.sin(24*time)+.5*fluff*Math.sin(27*time)+(b.picking||i===demonstrator||lure||i===beggar&&time<peckEnd?0:closeup?-.08:curious?glance:b.look*(b.settled?1:.18)),groom?10:22,dt)
  // In the air the head stays level while the body banks.
  head.rotation.z=damp(head.rotation.z,(puzzled?.tilt??0)*.6+(dancing?.29*beat:watching?.24*Math.sign(b.look):closeup?.28*Math.sin(time*3):b.settled?b.look*(.23-.23*pet):0)+.32*pet*b.petSide-(b.settled?0:root.rotation.z*.8),8,dt)
  head.position.y=.063+.058*stretch+.014*ruffle+b.fold*.112-.038*bob-.075*droop-.32*dip-.13*(puzzled?.nod??0)+.035*Math.max(0,-call)-.03*pet-(grounded?.045*Math.max(rain,snow):0)
  head.position.z=.345+.077*stretch+(tapping?.09*peckBounce:0)+.067*bob+.09*dip-.09*groom+(rail?prompt*.11:0)+(teasing&&rail?.13*Math.abs(Math.sin(5*time)):0)
  const standing=planked&&b.settled||!!b.job&&velocity.length()<1.35&&((['boot','cart','ring'].includes(propType)&&actor===i)||(i===4&&rod.perched()))
  // Hard beats to climb, take off or brake for a landing; glides otherwise.
  const effort=f||lure||shake>.01?1:Math.max(clamp((velocity.y-.5)/1.3,0,1),launch,.75*landing)
  b.flap(time*(i===4?1.32:1+i*.03)+i*1.7,effort,standing?1:b.fold*(1-.81*shake),grounded||hopping||standing,Math.max(b.nap,blink,.92*T.MathUtils.smoothstep(pet,.15,.5)),ruffle,hopping&&!b.walk?Math.sin(hopPhase*Math.PI):0,reach,landing,stepping)
  b.wake.visible=water&&b.settled
  b.wake.position.set(p.x,.025,p.z)
  if(b.wake.visible){
    const wave=time*(1.32+.13*(i%5))+i*2.3
    root.rotation.x=.055*Math.sin(wave)+.12*dip
    root.rotation.z=.072*Math.cos(wave*.73)
    b.wake.rotation.set(-Math.PI/2,b.yaw,0,'YXZ')
    const u=b.wake.material.uniforms
    u.clock.value=time*(.84+.064*(i%7))+i*1.63
    u.splash.value=dip+shake
    u.light.value=1-.67*(scene.userData.darkness??0)
  }
}
let teasing=false,feint=-20,railSnack=-20,headSnack=-20,balanced=-1
const row=Array.from({length:6},()=>{
  const mesh=snack()
  mesh.visible=false
  scene.add(mesh)
  mesh.rotation.z=Math.PI/2
  mesh.scale.setScalar(.51)
  return {mesh,at:0,kind:0,donor:-1}
})
const treat=snack()
treat.scale.setScalar(.38)
treat.rotation.z=1.57
let movedAt=-10,dragX=0,dragY=0,teaseAt=0,pursuer=-1,prompt=0,placed=false,nextHint=3.2
const hand=new V()
function track(x:number,y:number){
  if(Math.hypot(dragX-x,dragY-y)>3||movedAt<teaseAt)movedAt=time
  dragX=x;dragY=y
  const hit=mouthAt(x,y)
  if(hit&&contact!==hit.i){contact=hit.i;contactAt=time;lockX=x;lockY=y}
  hand.set(clamp((2*x/innerWidth-1)*.6*camera.aspect,-1.3,1.3),clamp((1-2*y/innerHeight)*.6,-.45,.49),-1)
  offerPoint.copy(hand).multiplyScalar(2.35).applyMatrix4(camera.matrixWorld)
}
let contact=-1,contactAt=0,lowBite=-1,lockX=0,lockY=0
function mouthAt(x:number,y:number){
  let best:Bird|undefined,nearest=Infinity
  for(const b of birds){
    if(!b.root.visible||b.mode!=='rail'||!b.settled||b.picking||b.out||b.target>=0||time<b.carryUntil||b.i===demonstrator||playing(b.i))continue
    if(b.i===contact&&Math.hypot(x-lockX,y-lockY)<28)return b
    const mouth=b.head.localToWorld(new V(0,0,.49)).project(camera)
    const feet=anchor(b,b.root.position.x)
    feet.y=railSurface
    feet.project(camera)
    const mx=(1+mouth.x)*innerWidth/2,my=(1-mouth.y)*innerHeight/2
    const fx=(1+feet.x)*innerWidth/2,fy=(1-feet.y)*innerHeight/2
    const radius=clamp(innerHeight*.046,25,49)
    const dist=Math.min(Math.hypot(x-mx,y-my),Math.hypot(x-fx,y-fy),Math.hypot(x-mx,y-fy))
    if(y>=my-radius*.61&&dist<radius&&dist<nearest){best=b;nearest=dist}
  }
  return best
}
function handFeed(b:Bird){
  const tip=b.head.localToWorld(new V(0,0,.51))
  lowBite=dragY>(1-tip.clone().project(camera).y)*innerHeight/2+22?b.i:-1
  b.nap=0
  b.until=Math.max(time+3,b.until)
  b.bite=.48
  if(b.i===beggar)peckEnd=-1
  feed(b.i,kind)
  carry(b,kind,portion)
  if(kind!==1)burst(tip)
  audio('eat')
  stolen=true
  contact=-1
  last=time
  consume()
  cancelHand()
}
function landing(x:number,y:number){
  const at=new V(x/innerWidth*2-1,1-y/innerHeight*2,.5).unproject(camera)
  const dir=at.sub(camera.position).normalize()
  if(dir.z>=-.2)return null
  const hit=camera.position.clone().addScaledVector(dir,-4/(dir.z+.055*dir.x))
  const perched=birds.find(b=>{
    if(!b.settled||b.mode!=='rail')return false
    const pos=b.head.getWorldPosition(new V()).project(camera)
    return Math.hypot((pos.x+1)*innerWidth/2-x,(1-pos.y)*innerHeight/2-y)<45
  })
  if(perched&&hit.y>2.16&&balanced<0)return {perched,hit:perched.head.localToWorld(new V(0,.29,.1))}
  if(Math.abs(hit.y-railSurface)>.34||row.every(q=>q.mesh.visible))return null
  for(let n=0;n<=9;n++){
    const ax=hit.x+Math.ceil(n/2)*(n%2?1:-1)*.36
    if(Math.abs(ax)>7||row.some(q=>q.mesh.visible&&Math.abs(q.mesh.position.x-ax)<.33))continue
    if(gift.visible&&gift.parent===scene&&Math.abs(ax-gift.position.x)<.4)continue
    const point=new V(ax,railSurface+.04,-4-.055*ax)
    if(Math.abs(point.clone().project(camera).x)<.97)return {perched:null,hit:point}
  }
  return null
}
const preview=snack()
preview.rotation.z=Math.PI/2
preview.traverse(o=>{
  if(o instanceof T.Mesh){
    o.material=o.material.clone()
    o.material.transparent=true
    o.material.opacity=.76
    o.material.depthTest=false
    o.renderOrder=6
  }
})
const halos=Array.from({length:2},()=>{
  const ring=new T.Mesh(new T.RingGeometry(.115,.134,32),new T.MeshBasicMaterial({color:0xfffbda,transparent:true,depthTest:false}))
  ring.renderOrder=5
  scene.add(ring)
  return ring
})
scene.add(preview)
function invitation(){
  prompt=0
  preview.visible=false
  for(const h of halos)h.visible=false
  if(finder.active||kind===3||!hasFood||dialog.open)return
  const idle=!placed&&lesson===0&&!press&&time-last>2&&time>=nextHint
  if(idle){
    const age=time-nextHint
    if(age>1.8){nextHint=time+16;return}
    prompt=Math.sin(age*Math.PI/1.8)**2
  }
  if(time<offerUntil||stolen||!press?.stick&&!idle)return
  if(contact>=0)return
  const target=teasing?landing(dragX,dragY):null
  if(target){
    preview.visible=true
    choose(preview,kind)
    preview.position.copy(target.hit)
    preview.scale.setScalar(target.perched?.38:.51)
    preview.scale.y*=portion
  }
  const focus=target?.hit??new V(-.32,1.9,-3.98)
  halos.forEach((h,i)=>{
    if(i===1){
      if(!teasing||target||balanced>=0)return
      const bird=birds.find(b=>b.mode==='rail'&&b.settled)
      if(!bird)return
      h.position.copy(bird.head.localToWorld(new V(0,.29,.1)))
      const pos=h.position.clone().project(camera)
      const distance=Math.hypot((pos.x+1)*innerWidth/2-dragX,(1-pos.y)*innerHeight/2-dragY)
      h.visible=distance<145
      if(h.visible)halos[0].visible=false
      h.material.opacity=clamp((145-distance)/100,0,.85)
      h.scale.setScalar(.75+.12*Math.sin(time*7))
      h.quaternion.copy(camera.quaternion)
      return
    }
    h.position.copy(focus)
    if(row.some(q=>q.mesh.visible&&Math.abs(q.mesh.position.x-focus.x)<.31))return
    h.visible=true
    h.quaternion.copy(camera.quaternion)
    h.material.opacity=idle?prompt:.99
    h.scale.setScalar(1.17+.12*Math.sin(6*time))
  })
}
function chaseSnack(){
  if(time<offerUntil||!teasing||time-teaseAt<.25||hand.y<-.23||pursuer<0||preview.visible||time-dispersed<4)return
  const b=birds[pursuer]
  if(!b.root.visible||b.out||reserved(b.i)||b.target>=0)return
  // A single banking fly-by follows the moving hand. No stationary airborne pecks.
  const u=(time-teaseAt-.25)/2.1
  if(u>=1)return
  const side=pursuer%2?1:-1
  const depth=5.8+6*(2*u-1)**2
  b.job=new V(hand.x*depth*.6+side*8*(u-.5),Math.max(.38,hand.y*depth+.48)+2*(2*u-1)**2,-depth).applyMatrix4(camera.matrixWorld)
  b.job.y=Math.max(3.05,b.job.y)
}
function putDown(x:number,y:number){
  const target=landing(x,y)
  if(target?.perched){
    const {perched}=target
    placed=true
    balanced=perched.i
    headSnack=time
    choose(treat,kind)
    treat.scale.y=.38*portion
    perched.head.add(treat)
    treat.position.set(0,.29,.1)
    consume()
    remember('잠깐, 머리 위에 뭐가…')
    return
  }
  if(target){
    placed=true
    const slot=row.find(q=>!q.mesh.visible)
    if(!slot)return
    slot.mesh.position.copy(target.hit)
    audio('rustle')
    choose(slot.mesh,kind)
    slot.mesh.visible=true
    slot.mesh.scale.y=.51*portion
    slot.donor=-1
    slot.kind=kind
    slot.at=railSnack=time
    consume()
    return
  }
  feint=time
  insult=time
  audio('throw')
}
function reserved(i:number){
  return birds[i]===pupil||errand?.b?.i===i||winter.owns(i)||(i===postBird&&time-postFlight<9)||playing(i)||time<birds[i].carryUntil||(i===courier&&time-giftStart<6)||(i===3&&time-heist<5)||(i===2&&time-peek<3.5)||
    (i===1&&time-scare<1.8)||(i===5&&time-dive<1.6)||i===balanced||
    (i===visitor&&(teasing||time<offerUntil))||birds[i].job!==null
}
// Short scenes use the same food meshes and the same rail as the player.
const sample=snack()
sample.rotation.z=Math.PI/2
sample.scale.setScalar(.5)
let pickingAt=-1,eater=-1
let idleAt=5,lesson=0,demonstrator=-1,started=0,exampleKind=0
let beggar=-1,byBag=false,tapCount=0,peckBounce=0,peckEnd=-1,nextTap=0,tapAt=-10
function idleScene(){
  const quiet=kind!==3&&hasFood&&!press&&!dialog.open&&!staged()&&!finder.active&&bagPointer<0&&time-lastInput>3&&time>offerUntil&&time-dispersed>7&&time-peek>4&&time-heist>6&&time-giftStart>6&&Math.abs(camera.rotation.y)<.36&&Math.abs(camera.rotation.x)<.23
  peckBounce=0
  if(!quiet){
    peckEnd=-1
    quietPeck=-30
    sample.removeFromParent()
    demonstrator=-1
    return
  }
  if(time>idleAt&&demonstrator<0&&time>peckEnd+2){
    const actor=birds.filter(b=>freeForPlay(b)&&b.mode==='fly').sort((a,b)=>a.root.position.lengthSq()-b.root.position.lengthSq())[0]
    if(!actor)return
    const showRail=lesson%4===0&&!placed&&!row.some(q=>q.mesh.visible)
    if(showRail){
      demonstrator=actor.i
      started=time
      exampleKind=kind
      choose(sample,kind)
      actor.head.add(sample)
      sample.position.set(0,-.028,.52)
    }else{
      byBag=lesson%4===2&&hasBag
      const seated=birds.find(a=>a.mode==='rail'&&freeForPlay(a)&&Math.abs(a.root.position.x)<1.6)
      const bird=seated??actor
      beggar=bird.i
      const x=clamp((byBag?.19-.365*camera.aspect*3.25:.135+camera.aspect*1.17)-camera.rotation.y*4,-2.4,2.4)
      if(!vacant(bird,x)){idleAt=time+3;return}
      if(bird.mode!=='rail')change(bird,'rail',24)
      else hop(bird,x)
      bird.seat=bird.settled&&Math.abs(bird.root.position.x-x)<.035?bird.root.position.x:x
      bird.mood=2
      bird.moodUntil=time+8
      quietPeck=time
      peckEnd=time+(byBag?5+Math.random()*2:6.2+Math.random()*5)
      bird.until=Math.max(bird.until,peckEnd+6+Math.random()*10)
      tapAt=-10
      nextTap=time+1.65
      tapCount=0
    }
    lesson++
    idleAt=time+(lesson===1?9:11+Math.random()*6)
  }
  if(demonstrator>=0){
    const b=birds[demonstrator],age=time-started
    if(age>4.2||!freeForPlay(b)){
      sample.removeFromParent()
      demonstrator=-1
      return
    }
    const lower=T.MathUtils.smoothstep(age,.75,1.52)
    const aim=new V(-.53,3.31-1.16*lower,-6.1+1.46*lower)
    b.job=aim
    if(age>1.85&&b.root.position.distanceTo(aim)<.19){
      const slot=row.find(q=>!q.mesh.visible)
      if(slot){
        choose(slot.mesh,exampleKind)
        slot.mesh.position.set(-.53,railSurface+.04,-3.971)
        slot.mesh.visible=true
        slot.mesh.scale.y=.51
        slot.donor=b.i
        slot.kind=exampleKind
        slot.at=railSnack=time
        audio('rustle')
        b.bite=.45
      }
      sample.removeFromParent()
      demonstrator=-1
    }
  }
  if(time>=peckEnd||beggar<0)return
  const b=birds[beggar]
  if(b.out||reserved(b.i)||b.target>=0||b.mode!=='rail'){peckEnd=-1;return}
  if(!b.settled||time-b.hopStart<b.hopDuration||Math.abs(b.root.position.x-b.seat)>.04)return
  if(time>=nextTap){
    tapAt=time
    nextTap=time+(Math.random()<.39?.53+Math.random()*.29:1.15+Math.random()*1.85)
    tapCount++
  }
  peckBounce=Math.sin(Math.PI*clamp((time-tapAt)/.40,0,1))**2
  if(time-tapAt>=.2&&time-tapAt-.2<frameStep){
    audio('rustle')
    if(byBag){
      bag.animate([{transform:'rotate(-10deg)'},{transform:'translateY(-18px) rotate(6deg)'},{transform:'rotate(-10deg)'}],310)
      if(tapCount===2)rally=time
    }
  }
}
function railMeals(){
  if(balanced>=0&&time-headSnack>2.3){
    const b=birds[balanced]
    b.head.remove(treat)
    burst(b.root.position)
    b.bite=.48
    if(kind===3&&b.mode==='rail')change(b,'fly',7)
    balanced=-1
  }
  if(time-railSnack<2.4||press?.stick){pickingAt=eater=-1;return}
  const item=row.find(q=>q.mesh.visible)
  if(!item)return
  const candidates=birds.filter(b=>b.i!==item.donor&&b.root.visible&&!reserved(b.i)&&!b.out&&b.bite<=0&&b.target<0).sort((a,b)=>a.root.position.distanceTo(item.mesh.position)-b.root.position.distanceTo(item.mesh.position))
  const b=candidates.find(b=>b.i===eater)??candidates[0]
  if(!b)return
  const x=item.mesh.position.x
  if(eater!==b.i){pickingAt=-1;eater=b.i}
  const dx=x<0?.69:-.69
  if(!onRail(b,x+dx)&&!onRail(b,x-dx)){eater=pickingAt=-1;return}
  b.picking=true
  if(pickingAt<0&&time-b.hopStart>=b.hopDuration&&b.root.position.distanceTo(b.job!)<.115)pickingAt=time
  if(pickingAt>=0&&time-pickingAt>.54){
    pickingAt=eater=-1
    b.picking=false
    item.mesh.visible=false
    b.bite=.48
    carry(b,item.kind,item.mesh.scale.y/.51)
    if(item.donor<0)feed(b.i,item.kind)
    else{
      change(b,'rail',25)
      b.seat=b.job!.x
      b.job=null
      b.onBar=false
      b.settled=true
    }
    if(item.kind!==1)burst(item.mesh.position)
    audio('eat')
  }
}
const prop=new T.Group()
scene.add(prop)
let propName='',propAt=-50,propType='',actor=0,claimed=false
const crown=specimen(pools[3].find(e=>e[1]==='crown')!)
crown.scale.setScalar(.5)
crown.position.set(0,.32,.12)
function wear(i:number){
  known.crown=i
  birds[i].head.add(crown)
}
if(known.crown>=0)wear(known.crown)
const shellBase=new V()
let duckStart=0,lastTouch=-10,signal=0
// Props that answer a tap. propHit marks the one big moment (pop, drop, cast, punch); -10 before it.
const tappable=['duck','stick','keys','save','cart','can','anchor','ticket']
let propTaps=0,propHit=-10,dropped=false,jolt=-10
const propFrom=new V(),propLand=new V(),dropV=new V()
// A fizz of small spray bits rising from a point; power scales speed and spread.
function fizz(pos:T.Vector3,n:number,power=1){
  for(let i=0;i<n;i++){
    const c=crumbs[cursor++%crumbs.length]
    // Same size range as burst(): scale follows life.
    c.life=.3+.07*power
    c.mesh.position.copy(pos)
    c.mesh.material=spray
    c.v.set((Math.random()-.5)*power,1.1+Math.random()*2.4*power,(Math.random()-.5)*power)
  }
}
function startle(){
  for(const b of birds)if(b.root.visible&&b.mode==='rail'&&b.i!==balanced)change(b,'fly',6)
}
let flurryUntil=-1
const shelf=globeShelf(scene,camera)
function shakeGlobe(){
  shelf.shake(time)
  flurryUntil=time+13
  audio('bells')
}
// The portals and the rod on the rail run their own scenes.
const marvels=wonders(scene,camera,{
  birds,velocity:b=>b.velocity,free:b=>freeForPlay(b)&&time-dispersed>4&&b.i!==balanced,burst,fizz,
  snatch:(b,e)=>{
    feed(b.i,2)
    carry(b,2,1)
    b.carryUntil=time+2.2
    audio('eat')
    remember(ko('낚싯대가 낚은 {x}(을)를 갈매기가 채 갔다',{x:e[0]}),.1)
  }
})
// The waterproof camera has a timer: the gulls strike a pose, then it flashes.
let snapAt=-1
function pose(){
  if(snapAt>0)return
  snapAt=time+1.1
  audio('reel')
  for(const b of birds)if(b.root.visible&&b.mode==='rail'&&b.settled&&!reserved(b.i)){b.mood=Math.random()<.7?6:7;b.side=b.i%2?1:-1;b.called=false;b.moodAt=time+.2;b.moodUntil=time+2.3}
}
function snap(){
  if(snapAt<0||time<snapAt)return
  snapAt=-1
  audio('treasure')
  remember(ko('방수 카메라로 찍은 풍경 · {time}',{time:hhmm()}),.02,'rare')
  const light=document.createElement('div')
  light.style.cssText='position:fixed;inset:0;z-index:2;background:#fff;pointer-events:none'
  document.body.append(light)
  light.animate([{opacity:.75},{opacity:0}],{duration:420,easing:'ease-out'}).onfinish=()=>light.remove()
}
function touchProp(x:number,y:number){
  if(rod.inspect()==='idle'&&marvels.tap(x,y,time)){done('prop');return true}
  if(rod.inspect()==='idle'&&shelf.hit(x,y,innerWidth,innerHeight)){shakeGlobe();done('prop');return true}
  if(!prop.visible||!tappable.includes(propType)||rod.inspect()!=='idle')return false
  // Finished props let the tap through to the usual throw.
  if(propHit>=0&&['can','anchor','ticket'].includes(propType))return false
  const center=prop.getWorldPosition(new V()).project(camera)
  const dx=x-(1+center.x)*innerWidth/2,dy=y-(1-center.y)*innerHeight/2
  const width=propType==='keys'?Math.max(56,innerHeight*.098):48
  if(center.z>1||Math.abs(dx)>width||Math.abs(dy)>45)return false
  lastTouch=time
  propAt=time
  if(propType==='keys'){
    signal=clamp(Math.floor((dx/width+1)*4),0,7)
    audio('key',signal)
  }else if(propType==='stick'){
    signal=dx<0?-1:1
    audio('reel')
  }else if(propType==='duck'){
    audio('squeak')
    burst(prop.position,true)
  }else if(propType==='cart'){
    audio('rustle')
  }else if(propType==='can'){
    const top=prop.getWorldPosition(new V()).add(new V(0,.2,0))
    if(++propTaps<3){
      // Flat soda: a sorry little fizz.
      fizz(top,1+propTaps,.45)
      audio('throw')
    }else{
      propHit=time
      fizz(top,30,2.2)
      burst(top,true)
      audio('strike');audio('water')
      startle()
      remember('세 번 흔든 캔이 결국 터졌다',.2)
    }
  }else if(propType==='anchor'){
    propHit=time
    // Thrown clear of the hull so the splash shows beyond the rail.
    dropV.set(0,1.7,-4.6)
    audio('rustle')
  }else if(propType==='ticket'){
    propHit=time
    box(prop.children[0],0x1d2a38,.07,.07,.075,.3,.08,0)
    audio('reel')
  }else pose()
  done('prop')
  return true
}
function place(entry:Entry){
  if(entry[1]==='sock'&&sock.visible){explain('난간에 이미 양말이 있다');return false}
  const type=entry[1]
  stat('prop')
  if(type==='sock'){
    sock.visible=true
    sockAt=time+16+Math.random()*21
    audio('rustle')
    remember('난간에 양말을 걸어 두었다')
    return
  }
  if(type==='bottle'){audio('rustle');void openPost(true,sendPost);return}
  lastTouch=-10
  marvels.clear()
  prop.removeFromParent()
  scene.add(prop)
  prop.clear()
  prop.add(type==='urchin'?spinyUrchin():specimen(entry))
  propName=entry[0]
  propType=type
  propAt=time
  claimed=false
  propTaps=0
  propHit=-10
  dropped=false
  actor=returning>=0&&birds[returning].root.visible?returning:0
  const center=-4*Math.tan(camera.rotation.y)/(1-.055*Math.tan(camera.rotation.y))
  const x=[.32,-.56,.95,-1.05].map(dx=>center+dx).find(x=>parcels().every(p=>Math.abs(p-x)>.6)&&birds.every(b=>b.mode!=='rail'||Math.abs(b.root.position.x-x)>.68))??center
  prop.position.set(x,2.06,-4-.055*x)
  prop.rotation.set(0,0,0)
  prop.scale.setScalar(.69)
  prop.visible=true
  if(type==='portal'||type==='rod'){
    prop.visible=false
    propType=''
    if(type==='rod')marvels.rod(x,railSurface+.05,time)
    else marvels.portal(time)
    remember(ko('{x} 꺼내기',{x:entry[0]}),2)
  }else if(type==='crown'){
    wear(actor)
    prop.visible=false
    propType=''
    remember(ko('{name}에게 왕관을 씌웠다',{name:nickname(actor)}),.1,'rare')
  }else if(pools[0].includes(entry)){
    propType='bait'
    prop.rotation.z=1.57
    prop.scale.setScalar(.48)
  }else if(type==='duck'){
    duckStart=time
    prop.scale.setScalar(1.28)
  }else if(type==='shell'){
    prop.scale.setScalar(.38)
  }else if(type==='octo'||type==='boot'){
    camera.rotation.x=-.56
    prop.position.set(0,1.07,-2.8)
  }
  if(propType&&!['boot','duck','octo'].includes(type)){
    if(['shrimp','eel','horse','cucumber','slug','sword','angler','sun','puff','fish','stripe','squid','jelly','rod','anchor'].includes(type))prop.rotation.z=Math.PI/2
    if(['keys','ring','shell','star','sandal','ticket','ray'].includes(type))prop.rotation.x=-Math.PI*.41
    if(type==='sandal')prop.rotation.z=Math.PI/2
    if(type==='keys')prop.rotation.x=-.58
    prop.rotation.y=.055
    prop.updateMatrixWorld(true)
    const bounds=new T.Box3().setFromObject(prop,true)
    prop.position.y+=railSurface-bounds.min.y
    prop.position.z+=prop.position.z-bounds.getCenter(new V()).z
  }
  propFrom.copy(prop.position)
  // The life ring is thrown overboard and lands a little out to sea.
  if(type==='ring')propLand.set(prop.position.x*.5+.6,.1,-11.5)
  if(type==='keys')explain('키보드를 눌러 연주할 수 있다')
  if(type==='save'){explain('카메라를 누르면 한 장 더 찍는다');pose();return}
  if(type==='stick'){explain('레버 왼쪽이나 오른쪽을 탭할 수 있다');signal=1;lastTouch=time}
  if(type==='shell'){shellBase.copy(prop.position);audio('surf')}
  if(propType)remember(ko('{x} 꺼내기',{x:entry[0]}),.44)
}
function playWithProps(){
  const flurry:number=scene.userData.flurry??0
  scene.userData.flurry=time<flurryUntil?Math.min(1,flurry+frameStep/1.6):Math.max(0,flurry-frameStep/4)
  shelf.update(time,known.globeOut&&!!known.finds[globe])
  marvels.update(time)
  snap()
  if(!propType)return
  const t=time-propAt,b=birds[actor]
  // The urchin waits longer, until some gull is free to take it.
  if(t>(propType==='urchin'?60:20)||t>8&&['bait','octo'].includes(propType)){
    if(propType==='octo')audio('water')
    prop.visible=false
      propType=''
    return
  }
  const pulse=Math.sin(Math.PI*clamp((time-lastTouch)/.42,0,1))
  if(propType==='shell'){
    const q=T.MathUtils.smoothstep(t,0,.72)*(1-T.MathUtils.smoothstep(t,3.4,4.2))
    prop.position.copy(shellBase).lerp(new V(.29*camera.aspect,-.12,-.91).applyMatrix4(camera.matrixWorld),q)
    prop.rotation.z=q*.62
    return
  }
  if(propType==='keys'){
    prop.children[0].children.slice(1).forEach((key,i)=>key.position.z=.058+(i%8===signal?.08*pulse:0))
    return
  }
  if(propType==='stick'){
    const model=prop.children[0]
    model.getObjectByName('lever')!.rotation.z=-signal*.5*pulse
    // A small flight of gulls follows the lever, banking over in a line.
    birds.filter(a=>a.mode==='fly'&&freeForPlay(a)&&a.i!==balanced).slice(0,3).forEach((a,k)=>{
      a.job=new V(signal*(2.3-1.5*k)+.4*Math.sin(t*1.3),3.2+.75*k+.45*Math.cos(t*2-k*.6),-8.2-1.5*k)
    })
    return
  }
  // The camera jolts as its shutter clicks.
  if(propType==='save'){prop.rotation.z=.12*pulse*Math.sin(t*40);return}
  const hit=time-propHit,dt=frameStep
  if(propType==='can'){
    if(propHit<0){prop.rotation.z=.2*pulse*Math.sin((time-lastTouch)*30);return}
    // Pops off the rail, spins once and clatters back down.
    prop.position.y=propFrom.y+Math.max(0,3.1*hit-4.9*hit*hit)
    prop.rotation.z=hit<.63?hit*10:0
    if(hit>3.5){prop.visible=false;propType=''}
    return
  }
  if(propType==='anchor'){
    if(propHit<0)return
    if(prop.position.y>-1.6){
      dropV.y-=9.8*dt
      prop.position.addScaledVector(dropV,dt)
      prop.rotation.z=Math.PI/2*Math.max(0,1-hit*1.6)
      if(!dropped&&prop.position.y<.1){
        dropped=true
        const sea=prop.position.clone().setY(.1)
        burst(sea,true);fizz(sea,24,2)
        audio('water');audio('strike')
        jolt=time
        startle()
        remember('닻을 내렸다',.2)
      }
    }else{prop.visible=false;propType=''}
    return
  }
  if(propType==='ticket'){
    if(propHit<0)return
    const u=Math.max(0,hit-.45)
    if(u>0&&!claimed){
      claimed=true
      // A ticket for the ferry: it answers with its horn and comes past.
      visitSea.cue('boat',0,.37)
      audio('horn')
      remember('티켓을 쓰자 여객선이 찾아왔다',6.5,'rare')
    }
    prop.position.set(propFrom.x+u*2.6,propFrom.y+u*1.5+.25*Math.sin(u*5),propFrom.z-u*1.4)
    prop.rotation.set(-Math.PI*.41+u*4,.055+u*2.3,u*3)
    if(u>3.6){prop.visible=false;propType=''}
    return
  }
  if(propType==='sandal'&&claimed){
    if(!dropped){
      // Off to look for the other one, then it gives up over the water.
      const u=time-propHit
      if(!b.out&&!reserved(b.i))b.job=new V(Math.sin(u*1.3)*3.2,4.2+.5*Math.sin(u*2.2),-9+Math.cos(u*1.3)*2.4)
      if(u>4.6){scene.attach(prop);dropped=true;dropV.set(0,0,0)}
      return
    }
    if(prop.position.y>.12){
      dropV.y-=9.8*dt
      prop.position.addScaledVector(dropV,dt)
      prop.rotation.z+=dt*5
      if(prop.position.y<=.12){
        prop.position.y=.12
        burst(prop.position,true)
        audio('water')
        propAt=Math.min(propAt,time-14)
      }
    }else prop.position.y=.12+.04*Math.sin(time*2.5)
    return
  }
  if(propType==='urchin'){
    if(!claimed){
      if((!freeForPlay(b)||time<b.carryUntil||b.i===balanced)&&time-dispersed>4)
        actor=birds.find(a=>freeForPlay(a)&&time>a.carryUntil&&a.i!==balanced)?.i??actor
      const taker=birds[actor]
      // A moment on the rail first, so the player sees what was put there.
      if(t<1.2||!freeForPlay(taker)||time-dispersed<4)return
      taker.job=prop.position.clone().add(new V(0,.13,-.39))
      if(taker.root.position.distanceTo(taker.job)<.48){
        taker.head.add(prop)
        prop.position.set(0,-.1,.62)
        prop.rotation.set(0,0,0)
        prop.scale.setScalar(.5)
        claimed=true
        propHit=propAt=time
        audio('call')
      }
      return
    }
    // Off to the right with it; out of sight, the tern takes over and comes back that way.
    b.job=new V(propFrom.x+1.4*hit+1.1*hit*hit,propFrom.y+.6+Math.min(1.8,hit*.9),-4.6-Math.min(4,hit*1.5))
    if(b.root.position.x>17||hit>6){
      prop.visible=false
      propType=''
      tern.cue()
    }
    return
  }
  const spot=prop.position.clone()
  if(propType==='duck'){
    prop.rotation.z=.45*pulse
    prop.position.set(Math.sin((time-duckStart)*.73)*1.35,.28+Math.cos(t*3)*.05+.49*pulse,-8-Math.min(20,time-duckStart)*.42)
    spot.copy(prop.position).add(new V(-1.25,.28,.2))
  }else if(propType==='octo'){
    prop.position.set(.38*Math.sin(t*2),1.04+Math.min(1,t/6)*.12-Math.max(0,t-6)*.76,-2.45-t*.31)
    sway(prop.children[0],t*1.6)
    spot.copy(prop.position).add(new V(.87,.4,-.25))
  }else if(propType==='boot')spot.add(new V(0,.36,0))
  else if(propType==='cart'){
    // No wheels: a tap sets it rocking, and the passenger with it.
    prop.rotation.z=.24*pulse*Math.sin((time-lastTouch)*16)
    spot.add(new V(0,.4,0))
  }else if(propType==='ring'){
    const q=clamp(t/1.1,0,1)
    if(q<1){
      prop.position.copy(propFrom).lerp(propLand,q)
      prop.position.y+=Math.sin(Math.PI*q)*2.2
      prop.rotation.set(-Math.PI*.41-q*Math.PI*.09,.055,q*6)
      prop.scale.setScalar(.69+q*1.25)
      return
    }
    if(!claimed){claimed=true;burst(propLand,true);fizz(propLand,12,1.2);audio('water')}
    // Bobs and drifts on the swell, with a gull riding in it.
    const drift=t-1.1
    prop.position.set(propLand.x+Math.sin(drift*.35)*1.1+drift*.1,.1+.06*Math.sin(t*2.4),propLand.z-drift*.08)
    prop.rotation.set(-Math.PI/2+.08*Math.sin(t*2.1),0,.08*Math.cos(t*1.7))
    spot.copy(prop.position).add(new V(0,.3,0))
  }else if(propType==='sandal'){
    spot.add(new V(0,.13,-.2))
    if(b.root.position.distanceTo(spot)<.5){
      b.head.add(prop)
      prop.position.set(0,-.04,.58)
      prop.rotation.set(0,0,Math.PI/2)
      prop.scale.setScalar(.55)
      claimed=true
      propHit=time
      remember('갈매기가 슬리퍼 짝을 찾으러 갔다')
    }
  }else if(propType==='bait'){
    if(claimed)return
    spot.add(new V(0,.13,-.39))
    if(b.root.position.distanceTo(spot)<.48){
      b.head.add(prop)
      prop.position.set(0,-.04,.58)
      claimed=true
      feed(actor,2)
      remember(ko('난간에 올린 {x}도 채 갔다',{x:propName}))
    }
  }else return
  if(!b.out&&b.target<0&&!reserved(b.i)&&time-dispersed>4)b.job=spot
}
let socialAt=9,socialStart=-50,socialKind=day%5
let leader=0,pal=1
const dailyFriends=day%2===0?[7,8]:[9,10]
const freeForPlay=(b:Bird)=>b.root.visible&&!b.out&&!reserved(b.i)&&b.target<0&&b.bite<=0
function socialize(){
  if(time-dispersed<5||row.some(r=>r.mesh.visible&&r.donor>=0))return
  if(time>socialAt){
    const candidates=birds.filter(b=>b.mode!=='rail'&&freeForPlay(b))
    const rest=candidates.find(b=>b.settled)
    if(candidates.length<2)return
    socialKind=(socialKind+1)%5
    leader=(rest??candidates[0]).i
    pal=candidates.find(b=>b.i!==leader)!.i
    socialStart=time
    socialAt=time+12+Math.random()*10
  }
  const u=time-socialStart
  const a=birds[leader],b=birds[pal]
  if(u<5&&a.mode!=='rail'&&b.mode!=='rail'&&freeForPlay(a)&&freeForPlay(b)){
    const aim=a.root.position.clone()
    if(socialKind===0||socialKind===1){
      b.job=aim.add(new V(1.05,.29,-.18))
      if(u>2&&u<2.1&&a.bite<.1){
        a.nap=0
        a.bite=.48
        a.until=time+.42
        audio('call')
        if(a.settled)remember('옆자리에서 잠을 깨웠다',.1,'routine')
      }
    }else if(socialKind===2){
      b.job=aim.add(new V(.32,1.17+Math.sin(u*2)*.29,-.21))
      if(u>3)a.job=aim.clone().add(new V(-2,1.6,-3))
    }else if(socialKind===3){
      if(!onRail(b,.93))return
      if(u<3)onRail(a,-.93)
      else a.job=new V(-3.42,4.32,-4.13)
    }else b.job=aim.add(new V(2.45,.52,-1.65))
  }
  const [one,two]=dailyFriends.map(i=>birds[i])
  if(freeForPlay(one)&&freeForPlay(two)&&time%22<13)two.job=one.root.position.clone().add(new V(3.15,.45,-.83))
  const regular=birds[returning]
  if(regular&&freeForPlay(regular)&&visits>=2){
    if(time<3&&kind===favorite)regular.mood=2
    const friend=birds[regular.i===0?1:0]
    if(time<12&&visits>=3&&freeForPlay(friend))friend.job=regular.root.position.clone().add(new V(2.4,1.15,-1.4))
    if(time-theft<2&&time-theft>.15&&regular.i!==3)regular.job=birds[3].root.position.clone().add(new V(-1,.3,-.75))
  }
  const followed=birds.find(x=>time-x.fed<2.8)
  if(followed){
    const companion=birds.find(b=>b!==followed&&b.habit==='follow'&&b.mode!=='rail'&&freeForPlay(b))
    if(companion)companion.job=followed.root.position.clone().add(new V(1.75,1,-1.56))
  }
  for(const b of birds){
    if(!freeForPlay(b)||b.i===beggar&&time<peckEnd)continue
    if(b.habit==='yield'&&b.mode==='rail'&&b.settled&&time-b.yieldAt>8){
      const other=birds.find(a=>a!==b&&a.root.visible&&a.mode==='fly'&&a.root.position.distanceToSquared(b.root.position)<5.6)
      if(other){
        const step=b.root.position.x+(other.root.position.x>b.root.position.x?-1:1)*.94
        if(vacant(b,step)){hop(b,step);b.seat=step}
        else change(b,'fly',5)
        b.yieldAt=time
      }
    }
    if(b.habit==='watch'&&b.mode==='fly'&&time-last<4&&time-b.fed>6&&b.i<7)
      b.job=new V(1.4*Math.sin(time*1.2),3.6+.26*Math.sin(time*2),-7.8)
  }
  if(time-snatched>3.35&&time-snatched<6.3){
    birds[0].head.add(loot)
    loot.position.set(0,.2,.035)
    loot.rotation.set(0,0,Math.PI)
    loot.visible=true
    if(freeForPlay(birds[0]))birds[0].job=new V(.25,3.64,-5.9)
  }else if(loot.parent!==birds[3].head){
    birds[3].head.add(loot)
    loot.position.set(0,-.27,.61)
  }
}
let arrival=3,turnover=17,closeAt=25,peek=-50
const face=new V(),edge=new V()
let peeks=0,sidePeek=0
const curiousBird=gull(0)
const closeHead=curiousBird.head
camera.add(closeHead)
closeHead.visible=false
function leanIn(){
  const age=time-peek
  closeHead.visible=!!sidePeek&&age<3.35
  if(!closeHead.visible)return
  const reach=T.MathUtils.smoothstep(age,0,.93)-T.MathUtils.smoothstep(age,2.42,3.35)
  const scale=Math.min(1.05,camera.aspect*1.38)/camera.zoom
  const edgeX=.60*camera.aspect/camera.zoom
  closeHead.scale.setScalar(scale)
  closeHead.position.set(sidePeek*(edgeX+scale*(.82-.86*reach)),(.085+.02*Math.sin(age*3))/camera.zoom,-1)
  closeHead.rotation.set(.12*Math.sin(age*3),-sidePeek*1.34,sidePeek*(.28+.18*Math.sin(age*4)),'YXZ')
  curiousBird.flap(time,false,1,false,Math.sin(Math.PI*clamp((age-1.71)/.14,0,1)))
}
let dispersed=-50,giftAt=returning>=0&&visits>=3?5:32,giftStart=-50,delivered=-50
const gift=new T.Group(),giftSpot=new V()
const trinkets=finds.map(({color},index)=>{
  const g=new T.Group()
  gift.add(g)
  if(index===0){
    const cap=new T.Mesh(new T.CylinderGeometry(.133,.138,.09,14),new T.MeshLambertMaterial({color}))
    g.add(cap)
    for(let j=0;j<14;j++){
      const a=j*Math.PI/7
      box(g,0xb73523,.017,.075,.019,.136*Math.cos(a),-.005,.136*Math.sin(a))
    }
    box(g,0xffffff,.145,.012,.037,0,.046,0).rotation.y=.47
  }else if(index===1){
    const bud=new T.Mesh(new T.IcosahedronGeometry(.098,1),new T.MeshLambertMaterial({color}))
    g.add(bud)
    bud.position.x=-.073
    box(g,color,.221,.077,.074,.067,-.044,0)
    box(g,0x35465c,.068,.045,.03,-.097,.023,.087)
    box(g,0xa4adbf,.032,.073,.072,.175,-.044,0)
  }else if(index===2){
    box(g,color,.38,.023,.029,0,0,0)
    for(const d of [-1,1]){
      box(g,color,.132,.027,.028,-.207,d*.034,0).rotation.z=-d*.57
      for(let j=-1;j<=1;j++)box(g,color,.022,.111,.022,j*.077,d*.038,0).rotation.z=-d*.44
    }
    box(g,color,.125,.132,.073,.18,0,0).rotation.z=.785
    box(g,0x35465c,.025,.025,.02,.19,.017,.04)
    g.rotation.x=-.64
  }else if(index===3){
    box(g,color,.44,.076,.082,0,0,0)
    box(g,0xf76734,.072,.082,.088,.20,0,0)
    box(g,0xffda62,.37,.019,.084,-.026,.027,0)
  }else if(index===4){
    for(const d of [-1,1])box(g,color,.37,.042,.09,0,d*.038,0).rotation.z=d*.135
    box(g,0x595868,.039,.11,.11,0,0,0)
  }else if(index===5){
    box(g,color,.48,.033,.039,0,.065,0)
    for(const side of [-1,1])box(g,color,.026,.025,.23,side*.207,.045,-.11).rotation.y=side*.29
    for(const side of [-1,1]){
      box(g,color,.202,.156,.043,.128*side,0,0)
      box(g,0x212538,.17,.126,.046,.128*side,0,0)
      box(g,0x93ccdc,.014,.074,.01,.128*side-.038,.015,.024).rotation.z=-.53
    }
  }else if(index===6){
    g.add(new T.Mesh(new T.CylinderGeometry(.215,.216,.016,16),new T.MeshLambertMaterial({color})))
    box(g,0xe74a28,.34,.02,.126,0,0,0)
    box(g,0xffffff,.22,.023,.034,0,0,0)
    box(g,0xdadfea,.092,.02,.115,0,.023,.212).rotation.x=-.52
  }else if(index===7){
    box(g,color,.35,.033,.034,-.04,0,0)
    const scoop=new T.Mesh(new T.SphereGeometry(1,10,6),new T.MeshPhongMaterial({color}))
    scoop.scale.set(.122,.088,.027)
    scoop.position.set(.197,.042,0)
    scoop.rotation.z=.48
    g.add(scoop)
  }else if(index===8){
    g.add(new T.Mesh(new T.TorusGeometry(.094,.019,6,14),new T.MeshLambertMaterial({color:0xffba30})))
    const gem=new T.Mesh(new T.OctahedronGeometry(.086),new T.MeshLambertMaterial({color}))
    gem.position.y=.129
    g.add(gem)
  }else if(index===9){
    box(g,0xf1d09d,.025,.31,.025,0,-.075,0)
    const rotor=new T.Group()
    rotor.position.set(0,.095,.036)
    g.add(rotor)
    ;[color,0xff5241,0xffdb49,0x65cb8a].forEach((c,i)=>{
      const blade=new T.Group()
      blade.rotation.z=i*Math.PI/2
      rotor.add(blade)
      box(blade,c,.087,.148,.016,.036,.081,0).rotation.z=-.36
    })
    box(rotor,0xffffff,.047,.047,.04,0,0,.016)
  }else if(index===10){
    box(g,0x38adba,.053,.053,.15,0,0,-.074)
    box(g,color,.09,.04,.14,0,0,.07)
    box(g,0xffdd58,.102,.069,.062,0,0,.154)
    g.rotation.y=1.13
  }else if(index===globe)g.add(snowGlobe())
  else accessory(g,index)
  return g
})
// The carried gift and its reusable version have independent transforms.
const toys=trinkets.map(object=>object.clone())
// Every gull on the rail can hold its own keepsake at the same time, each a fresh copy.
type Play={b:Bird,kind:number,start:number,obj:T.Object3D,jingled:number,dropped?:boolean}
const plays:Play[]=[]
let clipTaken=-100
const playOf=(i:number)=>plays.find(p=>p.b.i===i&&time-p.start<8)
const playing=(i:number)=>!!playOf(i)
function clearToy(i?:number){
  for(let k=plays.length-1;k>=0;k--){
    if(i!==undefined&&plays[k].b.i!==i)continue
    plays[k].obj.removeFromParent()
    plays.splice(k,1)
  }
}
function playFind(index:number){
  if(!known.finds[index]||!trinkets[index])return
  // An ornament: the box takes it out and puts it away.
  if(index===globe){
    dialog.close()
    displayGlobe(!known.globeOut)
    done('toy')
    if(!known.globeOut){audio('rustle');return}
    stat('toy')
    shakeGlobe()
    remember('스노우볼을 흔들자 바다에도 눈이 내렸다',1.6)
    return
  }
  if(kind===3&&rod.inspect()!=='idle'){
    dialog.close()
    explain('낚시를 마치면 꺼낼 수 있다')
    return
  }
  dialog.close()
  if(index===4){
    if(bag.classList.contains('clipped')){explain('이미 집게가 꽂혀 있다');return}
    if(kind===3)document.querySelector<HTMLButtonElement>('#items button')!.click()
    if(!spendFind(index))return
    stat('toy')
    if(!hasBag)document.querySelectorAll<HTMLButtonElement>('#items button')[kind].click()
    bag.classList.add('clipped')
    bag.animate([{rotate:'0deg'},{rotate:'13deg'},{rotate:'0deg'}],320)
    audio('rustle')
    return
  }
  const options=birds.filter(b=>{
    if(!freeForPlay(b)||b.picking||b.i===balanced||b.i===known.crown||b.mode!=='rail'||!b.settled||time-b.hopStart<b.hopDuration)return false
    const face=b.head.getWorldPosition(new V()).project(camera)
    return Math.abs(face.x)<.95&&Math.abs(face.y)<.92&&face.z<1
  })
  const b=options.sort((a,b)=>a.head.getWorldPosition(new V()).distanceToSquared(camera.position)-b.head.getWorldPosition(new V()).distanceToSquared(camera.position))[0]
  done('toy')
  if(kind===3)document.querySelector<HTMLButtonElement>('#items button')!.click()
  cancelHand()
  putAway()
  if(b)return giveToy(b,index)
  // Nobody on the rail: set it down there, and a gull comes over for it.
  const obj=trinkets[index].clone()
  obj.visible=true
  obj.scale.setScalar(1.3)
  const ahead=clamp(-4*Math.tan(camera.rotation.y),-4.5,4.5)
  const x=[0,.7,-.7,1.1,-1.1].map(d=>ahead+d).find(x=>parcels().every(p=>Math.abs(p-x)>.6))??ahead
  obj.position.copy(anchor(birds[0],x)).setY(railSurface+.14)
  scene.add(obj)
  errand={index,obj,x,since:time}
  audio('call')
}
function putAway(){
  errand?.obj.removeFromParent()
  errand=undefined
}
// The nearest free gull flies in beside the keepsake; one with a name goes first.
function errands(){
  if(!errand)return
  const {obj,x,index}=errand
  obj.position.y=railSurface+.14+.05*Math.abs(Math.sin(time*4))
  if(kind===3){putAway();return}
  if(time-errand.since>20){
    putAway()
    explain('받으러 온 갈매기가 없다')
    return
  }
  let b=errand.b
  if(b&&(!b.root.visible||b.out||b.mode!=='rail'))b=errand.b=undefined
  if(b){
    b.until=Math.max(b.until,time+4)
    if(b.settled&&b.fold>.9){
      putAway()
      giveToy(b,index)
    }
    return
  }
  if(time-dispersed<4.5)return
  const seat=[-.3,.3,-1.2,1.2,-2.1,2.1].map(d=>x+d).find(s=>parcels().every(p=>Math.abs(p-s)>=clearance)&&birds.every(a=>!a.root.visible||a.mode!=='rail'||Math.abs(rest(a,time).x-s)>=1.61))
  if(seat===undefined)return
  const next=birds.filter(a=>freeForPlay(a)&&a.mode!=='rail'&&a.i!==balanced&&a.i!==known.crown)
    .sort((a,c)=>Number(!!known.names[c.i])-Number(!!known.names[a.i])||a.root.position.distanceToSquared(obj.position)-c.root.position.distanceToSquared(obj.position))[0]
  if(!next)return
  change(next,'rail',20)
  next.seat=seat
  errand.b=next
}
function giveToy(b:Bird,index:number){
  if(!spendFind(index))return
  clearToy(b.i)
  const obj=trinkets[index].clone()
  obj.visible=true
  plays.push({b,kind:index,start:time,obj,jingled:-9})
  b.head.add(obj)
  b.nap=0
  b.preen=-20
  if(index===3){
    change(b,'fly',10)
    obj.position.set(0,-.025,.53)
    obj.rotation.z=.13
    audio('throw')
  }else{
    b.until=Math.max(time+10,b.until)
    b.mood=5
    b.moodUntil=time+8
    if(index===0){
      obj.position.set(0,(b.i===7||b.i%11===8)?.36:.20,.15)
      obj.rotation.z=.27
      obj.scale.setScalar(1.24)
    }else if(index===1){
      obj.position.set(-.149,.048,.04)
      obj.scale.setScalar(.67)
      obj.rotation.set(0,.09,-1.44)
      audio('melody')
    }else if(index>=5){
      obj.rotation.set(0,0,0)
      if(index===11||index===12)obj.position.set(0,(b.i===7||b.i%11===8)?.37:.17,.119)
      if(index===13){b.collar.add(obj);obj.position.set(0,0,0)}
      // Bauble and bells hang from the bill, the cane sits in it, the star goes on top.
      if(index===14||index===16)obj.position.set(0,-.03,.58)
      if(index===15)obj.position.set(.02,-.03,.52)
      if(index===17)obj.position.set(0,(b.i===7||b.i%11===8)?.43:.25,.1)
      const crown=(b.i===7||b.i%11===8)?.36:.19
      // Balloon, shell, boat and pouch at the bill; bow, hat and leaf on the head; the twig in the bill.
      if(index===18||index===20||index===21)obj.position.set(0,-.03,.58)
      if(index===22)obj.position.set(0,-.03,.58)
      if(index===23)obj.position.set(.02,-.03,.52)
      if(index===19)obj.position.set(.07,crown-.02,.08)
      if(index===24)obj.position.set(0,crown,.1)
      if(index===25){obj.position.set(0,crown+.02,.06);obj.rotation.set(-.4,0,.3)}
      if(index===5){
        obj.scale.setScalar(.88)
        obj.position.set(0,.181,.203)
        obj.rotation.x=-.62
      }
      if(index===6){
        obj.position.set(0,(b.i===7||b.i%11===8)?.36:.197,.1)
        obj.rotation.z=-.17
      }
      if(index===7)obj.position.set(.135,-.04,.47)
      if(index===8)obj.position.set(0,-.039,.41)
      if(index===9)obj.position.set(.162,.113,.481)
      if(index===10)obj.position.set(0,-.045,.653)
    }else{
      obj.position.set(0,-.03,.485)
      obj.rotation.set(.1,0,.06)
      obj.scale.setScalar(1.26)
    }
    if(index!==1)audio('rustle')
  }

}
document.getElementById('pearls')!.onclick=e=>{
  const item=(e.target as HTMLElement).closest<HTMLElement>('[data-find]')
  if(item)playFind(Number(item.dataset.find))
}
// One call sets off others nearby; when the rain stops, everyone shakes it off.
// Fireworks startle the gulls on the rail into the air.
const skies=skyshow(scene,()=>{
  for(const b of birds)if(b.root.visible&&b.mode==='rail'&&b.i!==balanced)change(b,'fly',8)
  setTimeout(()=>audio('call'),250)
})
const tern=urchinTern(scene)
// What a filled fishing bag leaves on the rail and out at sea.
treasures=rewards(scene,camera,{
  filled,
  dress:rod.dress,
  splash:fizz,
  note:text=>{heldUntil=0;explain(text,true)},
  cheer:()=>{
    for(const b of birds)if(b.root.visible&&b.mode==='rail'&&b.settled){b.mood=7;b.moodAt=time;b.moodUntil=time+1.8;b.called=false}
    audio('call')
  },
  rumble:()=>{jolt=time-.25},
  finale:()=>{
    startle()
    skies.celebrate(time)
  },
  letter:()=>letter(casts())
})
// A brown first-year chick now and then tags along after one parent: it lands clumsily beside
// it, begs with quick little bobs and flaps hard to keep up when the parent takes off.
const baby=gull(99,true)
baby.root.scale.setScalar(.6)
baby.root.visible=false
scene.add(baby.root)
const young={parent:-1,state:'off' as 'off'|'fly'|'perch'|'leave',due:110+Math.random()*150,leaveAt:0,landed:-10,beg:-10,begAt:0,v:new V(),yaw:0,fold:0,seen:false,lift:-10,forced:false}
function nest(p:Bird){
  // Beside the parent: on the rail a little to one side, on the water a little behind.
  const q=p.root.position
  if(p.mode==='rail'){
    for(const side of [1,-1]){
      const x=q.x+side*.95
      if(Math.abs(x)<7.4&&!cluttered(x)&&birds.every(a=>a===p||!a.root.visible||a.mode!=='rail'||Math.abs(a.root.position.x-x)>.9))
        return new V(x,railSurface+.349*.6,-4-Math.tan(.055)*x)
    }
    return null
  }
  const spot=new V(q.x+.9,.06,q.z+.7)
  return treasures?.skirt(spot)??spot
}
function chick(dt:number){
  const b=baby.root,p=birds[young.parent]
  if(young.state==='off'){
    if(!young.forced&&time<young.due)return
    const parent=birds.find(a=>a.i<baseCount&&a.root.visible&&!a.out&&a.settled&&(a.mode==='rail'||a.mode==='water')&&!a.job&&a.target<0&&a.i!==balanced&&nest(a))
    if(!parent){young.due=time+20;return}
    young.forced=false
    young.parent=parent.i
    young.state='fly'
    young.leaveAt=time+80+Math.random()*60
    b.visible=true
    b.position.set(parent.root.position.x<0?-16:16,6,-12)
    young.v.set(0,0,0)
    return
  }
  if(!p.root.visible||p.out||time>young.leaveAt)young.state='leave'
  let target:T.Vector3|null=null
  if(young.state==='leave'){
    target=new V(b.position.x<0?-30:30,9,-24)
    if(Math.abs(b.position.x)>26){b.visible=false;young.state='off';young.due=time+300+Math.random()*240;return}
  }else if(p.settled&&(p.mode==='rail'||p.mode==='water'))target=nest(p)
  if(!target){
    // Following: just behind and above the parent, wobbling a little.
    target=p.root.position.clone().add(new V(-Math.sin(p.yaw)*1.4,.5+.3*Math.sin(time*3),-Math.cos(p.yaw)*1.4))
    if(young.state==='perch'){young.state='fly';young.lift=time}
  }
  const settled=young.state==='perch'
  if(!settled){
    const d=target.clone().sub(b.position)
    const near=d.length()
    young.v.lerp(d.multiplyScalar(2.6).clampLength(0,young.state==='leave'?10:12),1-Math.exp(-4*dt))
    b.position.addScaledVector(young.v,dt)
    if(near<.14&&young.state==='fly'&&p.settled){
      young.state='perch'
      young.landed=time
      if(!young.seen){young.seen=true;remember('아기 갈매기를 데려왔다',1.2,'rare')}
      if(p.mode==='water'){burst(b.position,true);audio('water')}
    }
    const flat=Math.hypot(young.v.x,young.v.z)
    if(flat>.4)young.yaw=Math.atan2(young.v.x,young.v.z)
  }else{
    b.position.copy(target)
    young.v.set(0,0,0)
    // Face roughly where the parent faces, then turn to it to beg.
    young.yaw=p.yaw+(time-young.beg<1.6?Math.sign(p.root.position.x-b.position.x)*.9:0)
    if(time>young.begAt){
      young.beg=time
      young.begAt=time+2.2+Math.random()*3
      if(Math.random()<.6)audio('squeak')
      p.look=clamp(Math.atan2(Math.sin(Math.atan2(b.position.x-p.root.position.x,b.position.z-p.root.position.z)-p.yaw),Math.cos(Math.atan2(b.position.x-p.root.position.x,b.position.z-p.root.position.z)-p.yaw)),-.74,.74)
      p.lookUntil=time+1.2
    }
  }
  b.rotation.y+=clamp(Math.atan2(Math.sin(young.yaw-b.rotation.y),Math.cos(young.yaw-b.rotation.y)),-4*dt,4*dt)
  // A clumsy landing: a few wobbly beats and a tilt before it folds its wings.
  const wobble=settled?Math.max(0,1-(time-young.landed)/.9):0
  young.fold=damp(young.fold,settled?1-.6*wobble:0,6,dt)
  const pitch=settled?0:clamp(-Math.atan2(young.v.y,Math.hypot(young.v.x,young.v.z)+1),-.5,.5)
  b.rotation.x=damp(b.rotation.x,pitch,6,dt)
  b.rotation.z=settled?.16*wobble*Math.sin(time*16)+(p.mode==='water'?.06*Math.sin(time*1.4):0):damp(b.rotation.z,.12*Math.sin(time*4),3,dt)
  if(settled&&p.mode==='water')b.position.y=.06+.02*Math.sin(time*2+1)
  const begging=Math.max(0,1-(time-young.beg)/1.4)
  baby.head.rotation.x=damp(baby.head.rotation.x,settled?-.35*begging+.25*Math.abs(Math.sin((time-young.beg)*15))*begging-.1:0,14,dt)
  baby.head.rotation.y=damp(baby.head.rotation.y,0,10,dt)
  baby.flap(time*1.6,settled?wobble:Math.max(.55,clamp((young.v.y+.4)/1.2,0,1),time-young.lift<.8?1:0),young.fold,settled&&p.mode==='rail',0,0,0,0,0)
}
let chorus={i:-1,t:-10},heard=-10,wet=0,showerAt=-1,forceShower=false
function weatherMoods(){
  // After a snack shower most of the crowd heads off again together.
  if(showerAt>=0&&time-showerAt>13){
    showerAt=-1
    birds.filter(b=>b.root.visible&&!b.out&&b.i>=baseCount&&!stays(b.i)&&!b.job&&b.target<0).forEach((b,k)=>{if(k%3){b.out=true;change(b,'fly',10)}})
  }
  if(chorus.t>heard){
    heard=chorus.t
    const caller=birds[chorus.i]
    for(const b of birds){
      if(b===caller||!b.root.visible||!b.settled)continue
      const d=b.root.position.distanceTo(caller.root.position)
      if(d>6)continue
      const offset=Math.atan2(caller.root.position.x-b.root.position.x,caller.root.position.z-b.root.position.z)-b.yaw
      b.look=clamp(Math.atan2(Math.sin(offset),Math.cos(offset)),-.74,.74)
      b.lookUntil=time+1.4+Math.random()
      if(b.mode==='rail'&&Math.random()<.55){
        b.mood=7;b.echo=true;b.called=false
        b.moodAt=time+.45+Math.random()*.8
        b.moodUntil=b.moodAt+1.8
      }
    }
  }
  const rain=scene.userData.rain??0
  if(rain>.6)wet=1
  if(wet&&rain<.2){
    wet=0
    for(const b of birds){
      if(!b.root.visible||!b.settled)continue
      if(b.mode==='rail'){b.mood=8;b.moodAt=time+Math.random()*1.2;b.moodUntil=b.moodAt+1}
      else if(b.mode==='water')b.peck=time+Math.random()*1.5
    }
  }
}
const boats:{obj:T.Object3D,v:T.Vector3,at:number}[]=[]
function toyScene(){
  if(toys[4].parent&&time-clipTaken>3.3)toys[4].removeFromParent()
  for(let k=boats.length-1;k>=0;k--){
    const {obj,v,at}=boats[k],age=time-at
    if(obj.position.y>.08){v.y-=9.8*frameStep;obj.position.addScaledVector(v,frameStep);obj.rotation.z+=frameStep*2}
    else{
      if(v.y<-1){burst(obj.position,true);audio('water')}
      v.set(.12*Math.sin(at),0,-.35)
      obj.position.addScaledVector(v,frameStep)
      obj.position.y=.08+.03*Math.sin(time*2+at)
      obj.rotation.set(.08*Math.sin(time*1.7),obj.rotation.y+frameStep*.2,.06*Math.sin(time*2.1))
      obj.scale.setScalar(Math.min(obj.scale.x,1.2*Math.max(0,1-(age-14)/4)))
    }
    if(age>18){obj.removeFromParent();boats.splice(k,1)}
  }
  for(const p of [...plays])play(p)
}
function play(p:Play){
  const {b,kind:toyKind,obj}=p,u=time-p.start
  if(!b.root.visible||b.out||u>8||time-dispersed<4||b.target>=0){clearToy(b.i);return}
  if(toyKind===5)obj.rotation.z=.055*Math.sin(u*3)
  if(toyKind===6)obj.rotation.z=-.17+.11*Math.sin(6*u)
  if(toyKind===7)obj.rotation.z=.55*Math.sin(4*u)
  if(toyKind===8)obj.rotation.z=.35*Math.sin(u*7)
  if(toyKind===14)obj.rotation.z=.45*Math.sin(u*3)
  if(toyKind===15)obj.rotation.z=.08*Math.sin(u*5)
  if(toyKind===16){
    // Shaken in bursts, with a jingle each time.
    const shake=Math.max(0,Math.sin(u*2.2))
    obj.rotation.z=.35*Math.sin(u*14)*shake
    if(shake>.95&&u-p.jingled>2){p.jingled=u;audio('bells')}
  }
  if(toyKind===17)obj.rotation.y=u*1.6
  if(toyKind===18){obj.rotation.z=.2*Math.sin(u*1.3);obj.rotation.x=-.15+.1*Math.sin(u*.9)}
  if(toyKind===22)obj.rotation.z=.4*Math.sin(u*3)
  if(toyKind===23)obj.rotation.z=.1*Math.sin(u*4)
  if(toyKind===25)obj.rotation.z=.3+.15*Math.sin(u*6)*Math.max(0,Math.sin(u*1.1))
  if(toyKind===20){
    // Tossed up and caught again.
    const q=(u%1.8)/.75
    obj.position.y=-.03+(q<1?4*q*(1-q)*.5:0)
    obj.rotation.x=q<1?q*Math.PI*2:0
  }
  if(toyKind===21&&u>1.4&&!p.dropped){
    // Tossed over the rail into the sea, where it drifts off on its own.
    p.dropped=true
    scene.attach(obj)
    boats.push({obj,v:new V(0,1.4,-2.6),at:time})
    p.obj=new T.Group()
  }
  if(toyKind===9)obj.children[1].rotation.z=-8*u+Math.sin(3*u)
  if(toyKind===10){
    const horn=obj.children,puff=Math.max(0,Math.sin(4*u))**3
    if(puff>.55&&horn[1].scale.z<=2.65)audio('throw')
    horn[1].scale.z=1+3*puff
    horn[1].position.z=.07*horn[1].scale.z
    horn[2].position.z=.154+.42*puff
  }
  if(toyKind===3){
    b.job=new V(Math.sin(u*1.47)*2.6,3.85+.68*Math.sin(u*2),-8.6+Math.cos(u)*1.4)
    const followers=birds.filter(a=>a!==b&&a.mode==='fly'&&freeForPlay(a)).slice(0,2)
    followers.forEach((a,j)=>{
      const past=Math.max(0,u-.65-j*.49)
      a.job=new V(Math.sin(past*1.47)*2.6+(j?1:-1),4.45+j*.75,-10.7-j*1.5)
    })
  }else if(b.mode!=='rail')clearToy(b.i)
}
const stationery=new T.Group()
gift.add(stationery)
box(stationery,0xfff7d9,.49,.31,.018,0,0,0)
box(stationery,0xec5636,.085,.078,.022,.166,.089,0)
for(let i=0;i<3;i++)box(stationery,0x54879c,.19,.009,.023,-.083,.055-.047*i,0)
const pencil=new T.Group()
box(pencil,0xffb521,.39,.038,.039,0,0,0)
box(pencil,0x193d50,.05,.037,.039,-.215,0,0)
box(pencil,0xef6455,.055,.038,.038,.2,0,0)
pencil.position.set(.124,-.045,.034)
pencil.rotation.z=.95
stationery.add(pencil)
const postcard=document.createElement('canvas')
postcard.width=postcard.height=512
const print=postcard.getContext('2d')!
const inkMap=new T.CanvasTexture(postcard)
inkMap.colorSpace=T.SRGBColorSpace
const outbound=new T.Mesh(new T.PlaneGeometry(.5,.5),new T.MeshBasicMaterial({map:inkMap,side:T.DoubleSide}))
const handoff=new V(),approach=new V(),escape=new V()
let collected=-1,waitingPost=false
const postDelay=()=>55-235*Math.log(1-Math.random())
let mailAt=postDelay(),postFlight=-50,postBird=-1
function sendPost(drawing:HTMLCanvasElement){
  print.fillStyle='#fff9e4'
  print.fillRect(0,0,512,512)
  print.drawImage(drawing,20,20,472,472)
  inkMap.needsUpdate=true
  camera.updateMatrixWorld()
  handoff.set(-.19*camera.aspect,-.51,-2.65).applyMatrix4(camera.matrixWorld)
  handoff.y=Math.max(1.7,handoff.y)
  approach.copy(handoff).add(new V(0,.22,-.83).applyAxisAngle(new V(0,1,0),camera.rotation.y))
  escape.set(1,0,0).applyQuaternion(camera.quaternion)
  scene.add(outbound)
  outbound.position.copy(handoff)
  outbound.quaternion.copy(camera.quaternion)
  outbound.rotateZ(-.13)
  waitingPost=true
  collected=postBird=-1
  audio('rustle')
}
function postalFlight(){
  if(waitingPost){
    const b=birds.filter(a=>freeForPlay(a)&&!a.picking&&a.i!==1&&a.i!==4&&a.mode==='fly')
      .sort((a,b)=>a.root.position.distanceToSquared(approach)-b.root.position.distanceToSquared(approach))[0]
    if(!b)return
    waitingPost=false
    postBird=b.i
    postFlight=time
  }
  if(postBird<0)return
  const b=birds[postBird],age=time-postFlight
  if(collected<0){
    b.job=approach.clone()
    const d=b.root.position.distanceTo(approach)
    const q=T.MathUtils.smoothstep(age,.48,.9)*(1-T.MathUtils.smoothstep(d,.12,.78))
    outbound.position.copy(handoff).lerp(b.head.localToWorld(new V(0,-.24,.56)),q)
    if(q>.98||age>3.5){
      b.head.add(outbound)
      outbound.position.set(0,-.24,.56)
      outbound.rotation.set(.12,0,-.08)
      collected=time
      audio('throw')
    }
  }else{
    const t=time-collected
    if(t>5){outbound.removeFromParent();postBird=-1;return}
    b.job=approach.clone().addScaledVector(escape,.6*t*t)
    b.job.y+=1.4*t
    b.job.z-=2.5*t
    outbound.rotation.x=.15+.19*Math.sin(9*t)
  }
}
const winter=christmas(scene,birds,freeForPlay,i=>playing(i)||i===known.crown||i===balanced,onRail)
const sock=new T.Group(),present=new T.Group(),fullSock=new T.Group()
parcel(sock,true);parcel(present);parcel(fullSock)
sock.add(fullSock)
sock.position.set(.6,1.72,-3.89)
fullSock.position.set(0,.12,0)
fullSock.scale.setScalar(.52)
scene.add(sock);gift.add(present)
sock.visible=fullSock.visible=present.visible=false
let sockAt=Infinity,forSock=false,courier=6,firstBox=true,detour=-10
const sockButton=document.getElementById('stocking')!
function unwrap(){
  const i=festiveLoot()
  takeFind(i);audio('treasure')
  explain(t('{name}(을)를 소품함에 보관했다',{name:finds[i].name}))
  document.getElementById('journal')!.classList.add('fresh')
  remember(ko('선물 속 {x}',{x:finds[i].name}))
}
sockButton.onclick=()=>{
  if(!fullSock.visible)return
  sockButton.hidden=true
  sock.visible=fullSock.visible=false
  unwrap()
}
let tint=0
const pickup=document.querySelector<HTMLButtonElement>('#pearl')!
pickup.onclick=()=>{
  if(!gift.visible||gift.parent!==scene||finder.active)return
  gift.visible=false
  pickup.hidden=true
  if(tint===-2){unwrap();return}
  if(tint===-1){audio("rustle");void openPost(true,sendPost);return}
  takeFind(tint)
  stat('gift')
  audio('eat')
  const log=document.getElementById('journal')!
  log.classList.add('fresh')
  const start=pickup.style, end=log.getBoundingClientRect()
  const icon=document.createElement('i')
  icon.style.cssText='pointer-events:none;position:fixed;z-index:3;width:14px;height:14px;border-radius:50%;background:#'+finds[tint].color.toString(16)+';box-shadow:0 0 0 2px white'
  document.body.append(icon)
  icon.animate([{left:start.left,top:start.top,transform:'translate(-50%,-50%) scale(1.6)'},{left:end.left-vx+end.width/2+'px',top:end.top-vy+'px',transform:'scale(.4)'}],{duration:560,easing:'ease-in'}).onfinish=()=>{icon.remove();log.animate([{scale:1.14},{scale:1}],240)}
  explain(t('{name}(을)를 소품함에 보관했다',{name:finds[tint].name}))
}
gift.visible=false
document.getElementById('shoo')!.onclick=()=>{
  cancelHand()
  dispersed=time
  giftStart=peek=heist=-50
  audio('rustle')
  for(const b of birds){
    if(!b.root.visible)continue
    b.target=-1
    b.out=b.i>=baseCount&&!stays(b.i)
    change(b,'fly',8)
  }
}
// Where the next gift goes: one of two spots in view on a phone, whichever is clear.
let giftX=-.51
const giftAhead=()=>gift.visible&&(gift.parent===scene||!forSock)
parcels=()=>giftAhead()?[giftX]:[]
litter=()=>{
  const lying=prop.visible&&!claimed&&Math.abs(prop.position.z+4)<.6&&Math.abs(prop.position.y-railSurface)<.7
  const standing=marvels.railX()
  return [...lying?[prop.position.x]:[],...standing===null?[]:[standing],...errand?[errand.x]:[]]
}
function giftPlace(){
  const chickAt=young.state==='perch'?[baby.root.position.x]:[]
  const perched=birds.filter(b=>b.root.visible&&b.mode==='rail').map(b=>rest(b,time).x)
  return [-.51,.3].find(x=>[...perched,...chickAt].every(p=>Math.abs(p-x)>=clearance)&&litter().every(p=>Math.abs(p-x)>.6))??-.51
}
// A gull standing where a gift lies, or is about to, walks aside or takes off.
function makeRoom(){
  for(const at of parcels())for(const b of birds){
    if(b.mode!=='rail'||!b.settled||b===pupil||!b.root.visible||!freeForPlay(b)||b.job||time-b.hopStart<b.hopDuration)continue
    const from=b.root.position.x
    if(Math.abs(from-at)>=clearance-.03)continue
    const away=from<at?-1:1
    const x=[away,-away].map(s=>at+s*(clearance+.02)).find(x=>!cluttered(x)&&vacant(b,x,true))
    if(x===undefined||x!==at+away*(clearance+.02)){change(b,'fly',6);continue}
    b.seat=x
    hop(b,x)
    b.walk=true
    b.hopDuration=.45+Math.abs(x-b.hopFrom)*1.05
  }
}
function presents(){
  makeRoom()
  sockButton.hidden=true
  if(sock.visible&&fullSock.visible){
    const pos=fullSock.getWorldPosition(new V()).project(camera)
    sockButton.hidden=Math.abs(pos.x)>1||Math.abs(pos.y)>1||pos.z>1
    sockButton.style.left=(1+pos.x)*innerWidth*.5+'px'
    sockButton.style.top=(1-pos.y)*innerHeight*.5+'px'
  }
  if(time-giftStart>6)courier=festive()||time>sockAt?6:returning>=0&&visits>=3?returning:6
  const giver=birds[courier]
  pickup.hidden=true
  postalFlight()
  const post=time<=sockAt&&time>mailAt&&time-delivered>26
  const forced=forceGift&&(time>giftAt||post||time>sockAt)&&time-giftStart>6&&!winter.owns(giver.i)&&!finder.active&&!press&&!dialog.open&&!staged()
  if(forced)summon(giver)
  if(forced||time-giftStart>6&&!winter.owns(giver.i)&&!playing(giver.i)&&(time>giftAt||post||time>sockAt)&&time>offerUntil&&!finder.active&&time-dispersed>10&&time-peek>4&&time-last>2&&time>giver.carryUntil&&giver.target<0&&giver.root.visible&&!giver.out&&!giver.job&&!press&&!dialog.open&&!staged()){
    forceGift=false
    forSock=time>sockAt
    if(post){
      mailAt=time+postDelay()
      giftAt=Math.max(giftAt,time+58)
    }else giftAt=time+74+Math.random()*66
    giftStart=time
    giftX=giftPlace()
    giver.head.add(gift)
    gift.position.set(0,-.06,.59)
    gift.visible=true
    stationery.visible=post
    present.visible=forSock||!post&&festive()&&(firstBox||Math.random()<.45)
    if(present.visible&&!forSock)firstBox=false
    tint=post?-1:present.visible?-2:everydayLoot()
    trinkets.forEach((g,j)=>g.visible=j===tint)
    pickup.firstElementChild!.textContent=t(post?'그림 편지':tint===-2?'선물 열기':finds[tint].name)
    gift.scale.setScalar(1)
    giftSpot.set(forSock?.6:giftX,2.22,-4.38)
  }
  if(gift.parent===giver.head){
    if(tint===-2&&time-giftStart<2.7&&time-last<.65&&kind===0)detour=time
    if(tint===-2&&time-detour<1.15)giftSpot.set(1.6,3.37,-5.4)
    else giftSpot.set(forSock?.6:giftX,2.22,-4.38)
    if(time-giftStart>6){
      if(gift.visible&&tint===-1)mailAt=time+12
      gift.visible=false;return
    }
    if(time-detour>=1.15&&giver.root.position.distanceTo(giftSpot)<.24){
      scene.add(gift)
      if(forSock){
        fullSock.visible=true;gift.visible=false;giftStart=-50;sockAt=Infinity
        remember('양말에 뭔가 들어 있다',.1,'rare');audio('bells')
        return
      }
      gift.position.set(giftX,1.87,-4-Math.tan(.055)*giftX)
      delivered=time
      gift.scale.setScalar(1.25)
      gift.updateMatrixWorld(true)
      gift.position.y+=railSurface-new T.Box3().setFromObject(tint===-2?present:trinkets[tint]??stationery,true).min.y
      remember(tint===-2?'산타가 두고 간 상자':tint<0?'갈매기가 종이와 펜을 물어왔다':ko('{name}의 선물 · {x}',{name:nickname(giver.i),x:finds[tint].name}),.65,tint===-2?'rare':'normal',tint===-2?'santa':'gift')
      giftStart=-50
      audio('throw')
    }
  }else if(gift.visible&&!teasing){
    const pos=gift.position.clone().project(camera)
    if(pos.z<1&&pos.z>0&&Math.abs(pos.x)<1&&Math.abs(pos.y)<1){
      pickup.hidden=false
      pickup.style.left=(pos.x+1)*innerWidth*.5+'px'
      let y=(1-pos.y)*innerHeight*.5
      if(kind===3&&rod.inspect()==='show'){
        const haul=document.getElementById('haul')!.getBoundingClientRect()
        if(y>(haul.top-vy)-30&&y<(haul.bottom-vy)+54)y=(haul.top-vy)-31
      }
      pickup.style.top=y+'px'
    }
  }
}
function traffic(){
  if(time-dispersed<13&&!forcePeek)return
  const visitors=birds.filter(b=>b.root.visible&&!b.out)
  const desired=Math.min(birds.length,7+Math.floor(time/3.8)+(time-last<13?6:0))
  if(time>arrival){
    if(visitors.length<desired)invite()
    arrival=time+1.1+Math.random()*1.5
  }
  if(time>turnover){
    const pool=visitors.filter(b=>b.i>baseCount&&!stays(b.i)&&!b.job&&b.target<0&&time-b.arrived>9)
    if(pool.length){
      const b=pool[Math.floor(Math.random()*pool.length)]
      b.out=true
      change(b,'fly',10)
    }
    turnover=time+3+Math.random()*4
  }
  const forced=forcePeek&&kind!==3&&!dialog.open&&!staged()&&!press
  if(forced&&!(peeks%2))summon(birds[2])
  if(forced||!playing(2)&&time-heist>7&&kind!==3&&time>closeAt&&!birds[2].job&&!press&&birds[2].target<0&&!dialog.open&&!staged()&&camera.rotation.x>-.3){
    forcePeek=false
    peek=time
    sidePeek=peeks%2===1?(peeks%4===1?1:-1):0
    remember(sidePeek?'옆에서 빼꼼':'렌즈에 불쑥 들어온 얼굴',1.52,'routine','peek')
    const side=[-1,0,1,-1,1][peeks%5]
    const corner=peeks%5>=3
    peeks++
    face.set(side*.49*camera.aspect,corner?.36:-.16,-1.49).applyMatrix4(camera.matrixWorld)
    edge.set(side*1.6*camera.aspect,corner?.85:0,0).applyQuaternion(camera.quaternion)
    // A cued peek starts just out of frame, where the approach begins.
    if(forced&&!sidePeek)birds[2].root.position.copy(face).addScaledVector(edge,1.3)
    closeAt=time+25+Math.random()*23
  }
}
let winterSky=false,frameStep=0
// Food thrown this visit: what the hints measure "busy feeding" by.
let tosses=0
// First-visit gestures, in the order a new player tends to need them. Rect centres for buttons.
let rodSince=0
// Button rects are in page coordinates; hints, like the canvas, use the visible viewport (mobile zoom, keyboard).
const centre=(el:Element)=>{const r=el.getBoundingClientRect();return {x:r.left+r.width/2-vx,y:r.top+r.height/2-vy}}
const onScreen=(p:T.Vector3)=>{p.project(camera);return p.z<1&&Math.abs(p.x)<.95&&Math.abs(p.y)<.95?{x:(1+p.x)*innerWidth/2,y:(1-p.y)*innerHeight/2}:null}
const feeding=()=>kind!==3&&hasFood&&held.visible
// Hints follow what the player does, not the clock: a gesture is suggested once the player has been
// busy with something nearby for a while without trying it (throwing a lot but never pouring, say).
// The first time petting would be hinted at, a short tutorial takes over: the screen dims around a
// gull on the rail, which stays put until it has been stroked, then a card explains names.
let stroked=false,rubbed=0,forceLesson=false
const restingGull=()=>birds.find(a=>a.root.visible&&a.mode==='rail'&&a.settled&&!a.job&&!a.picking&&!playing(a.i)&&a.i!==balanced)
const petSpot=(b:Bird)=>{
  const at=onScreen(b.root.localToWorld(new V(0,.14,-.05)))
  return at&&{x:at.x,y:at.y,dx:Math.min(34,innerWidth*.06),rub:true}
}
function petLesson(quiet:boolean){
  if(!pupil){
    if(!forceLesson&&seen('sea-intro-pet')||!quiet||kind===3||treasures?.busy())return
    const practiced=!forceLesson&&knows('pet')
    // Someone who pets already only hears about names, right after the next stroke.
    if(practiced?tags.who<0:!forceLesson&&tosses<12&&time<60)return
    const b=practiced?birds[tags.who]:birds.find(a=>a.root.visible&&a.mode==='rail'&&a.settled&&!reserved(a.i)&&!a.picking&&a.target<0&&time-a.hopStart>a.hopDuration&&petSpot(a))
    if(!b||b.mode!=='rail')return
    forceLesson=false
    stroked=practiced
    rubbed=0
    hideHint()
    pupil=b
    showPetting(practiced,()=>{pupil=undefined;guide(null);hold()})
    hold()
  }
  const b=pupil!
  b.until=Math.max(b.until,time+9)
  b.job=null
  b.onBar=b.picking=false
  if(time>b.moodUntil-.5){b.mood=0;b.moodUntil=time+1}
  if(tags.who>=0)tags.show(b.i,time)
  // Turn towards a gull near the edge of the screen, so all of it can be seen and reached.
  const across=b.root.position.clone().project(camera).x
  if(!press&&Math.abs(across)>.35)camera.rotation.y=clamp(camera.rotation.y-Math.sign(across)*frameStep*.5,-.63,.63)
  // Short strokes add up.
  if(rubbed>70)stroked=true
  if(stroked&&!press){guide(null);advance()}
  else guide(press||stroked?null:petSpot(b))
}
// Freezes the sea, birds and all. Looking around, the camera and its zoom still work.
let paused=false,pausedInCamera=false
const pauseButton=document.getElementById('pause')!
function hold(){
  for(const el of document.querySelectorAll<HTMLElement>('#bag,#tools,#shoo,#journal,#gear,#crank,#haul,#stocking,#pearl,#tag'))el.inert=paused||!!pupil
  document.querySelector('header')!.inert=pauseButton.inert=!!pupil
}
function pause(on:boolean){
  if(paused===on)return
  paused=on
  pausedInCamera=on&&finder.active
  cancelHand()
  hideHint()
  document.body.classList.toggle('paused',on)
  pauseButton.setAttribute('aria-label',t(on?'이어 하기':'일시정지'))
  if(on)stat('pause')
  hold()
}
pauseButton.onclick=()=>pause(!paused)
// A pause made for a photo ends with the photo.
document.getElementById('leave')!.addEventListener('click',()=>{if(pausedInCamera)pause(false)})
const tags=friends(birds.map(b=>b.leg),i=>remember(ko('갈매기에게 이름을 지어 줬다 · {name}',{name:nickname(i)}),.6))
const hints=nudges([
  // After a gull runs off with the bag, point once at the tool button where a new one waits.
  {gesture:'refill',after:0,spot:()=>!hasBag&&kind!==3&&time-snatched>6.3?centre(document.getElementById('tools')!):null},
  // Nothing thrown yet: show the very first tap.
  {gesture:'throw',after:8,spot:()=>feeding()?{x:innerWidth*.5,y:innerHeight*.4}:null},
  {gesture:'hand',after:0,spot:()=>{
    if(tosses<6||!feeding()||portion<1)return null
    const tip=onScreen(held.localToWorld(new V(0,.27,0)))
    return tip&&{x:tip.x+innerHeight*.035,y:Math.max(tip.y+innerHeight*.04,innerHeight*.6),dy:-innerHeight*.2}
  }},
  // Pushing the bag upward pours a whole handful: many players never find it alone.
  {gesture:'pour',after:0,spot:()=>tosses>=10&&kind!==3&&hasBag&&!bag.disabled?{...centre(bag),dy:-70}:null},
  {gesture:'look',after:25,spot:()=>({x:innerWidth*.62,y:innerHeight*.5,dx:-innerWidth*.22})},
  // Stroking: rub along the back of a gull resting on the rail, once the player has fed for a while.
  {gesture:'pet',after:0,spot:()=>{
    if(tosses<12&&time<60||!seen('sea-intro-pet'))return null
    const b=restingGull()
    return b?petSpot(b):null
  }},
  {gesture:'bag',after:0,spot:()=>tosses>=16&&kind!==3&&hasBag&&!bag.disabled?centre(bag):null},
  {gesture:'tools',after:0,spot:()=>(tosses>=25||time>100)&&kind!==3?centre(document.getElementById('tools')!):null},
  {gesture:'cast',after:0,spot:()=>kind===3&&rod.inspect()==='idle'&&time-rodSince>6?{x:innerWidth*.5,y:innerHeight*.38}:null},
  // Something set on the rail does a little trick when tapped; point at it soon after it lands.
  {gesture:'prop',after:0,eager:true,times:3,spot:()=>marvels.spot()?onScreen(marvels.spot()!):known.globeOut&&time-shelf.since>2.5&&time-shelf.since<20?onScreen(shelf.at()):prop.visible&&tappable.includes(propType)&&propHit<0&&time-propAt>2.5?onScreen(prop.getWorldPosition(new V())):null},
  // Once the box holds a keepsake, point at it; a gull flies in if none is on the rail.
  {gesture:'toy',after:0,spot:()=>!errand&&!plays.length&&finds.some((_,i)=>known.finds[i])?centre(document.getElementById('journal')!):null},
  {gesture:'hook',after:0,urgent:true,times:3,spot:()=>kind===3&&rod.inspect()==='bite'?onScreen(rod.gear[2].getWorldPosition(new V())):null}
])
function update(dt:number){
  // A cast keeps its timing while a window covers the sea: the float, bite and reel all wait.
  if(kind===3&&dialog.open&&(rod.inspect()!=='idle'||!document.getElementById("post")!.hidden))return
  frameStep=dt
  time+=dt
  if(press&&!press.drag&&!stolen&&time-press.t>.32&&kind!==3&&hasFood&&!finder.active)offerUntil=time+.16
  const near=teasing&&press?.stick&&!stolen&&hasFood?mouthAt(dragX,dragY):undefined
  if(contact!==(near?.i??-1)){contact=near?.i??-1;contactAt=time;lockX=dragX;lockY=dragY}
  if(near&&time-contactAt>.16&&time-movedAt>.05)handFeed(near)
  const still=!near&&teasing&&!stolen&&time-movedAt>.92&&hand.y>-.23&&!landing(dragX,dragY)
  if(still)offerUntil=time+.16
  const offering=!finder.active&&hasFood&&kind!==3&&time<offerUntil&&!stolen
  if(offering){
    const b=birds[visitor]
    if(time<b.carryUntil||b.target>=0||b.out||!b.root.visible||time-giftStart<6&&gift.parent===b.head)
      visitor=birds.find(a=>a.root.visible&&time>a.carryUntil&&!a.out&&a.target<0&&gift.parent!==a.head&&a.i!==balanced)?.i??0
  }
  if(offering||time>hintUntil)hush()
  const thud=Math.max(0,1-(time-jolt)/.6)
  camera.position.set(thud*.05*Math.sin(time*61),3.2+thud*.04*Math.sin(time*47),0)
  camera.updateMatrixWorld()
  if(time>callAt){
    audio('call')
    callAt=time+7+Math.random()*11
  }
  invitation()
  const quiet=!coaching()&&!dialog.open&&!finder.active&&!press&&bagPointer<0&&prompt===0&&time-lastInput>1.5&&time-dispersed>5&&time-heist>6&&time-peek>4&&time-giftStart>6
  hints(time,quiet&&!staged())
  const extended=teasing||offering&&stayExtended
  const snapped=teasing&&preview.visible
  held.position.x=damp(held.position.x,extended?hand.x:Math.min(.55,.375*camera.aspect)-prompt*.052,24,dt)
  held.scale.setScalar(damp(held.scale.x,snapped?.26:.56,21,dt))
  if(kind===1&&portion!==.5)choose(held,portion===1?1:portion>.5?3:4)
  else{
    if(kind===1)choose(held,1)
    held.scale.y*=portion
  }
  const chomp=Math.sin(Math.PI*clamp((time-chewed)/.26,0,1))
  held.position.y=T.MathUtils.damp(held.position.y,extended?hand.y-(contact>=0?.08:snapped?.112:0):time-feint<.28?-.21:offering?-.23:-.56+.139*(1-portion)-chomp*.076-(byBag?0:peckBounce*.043)+prompt*.099-.6*Math.max(0,1-(time-last)*2.1),17,dt)
  held.position.z=T.MathUtils.damp(held.position.z,offering?-1.32:-1,9,dt)
  if(offering){
    offerPoint.set(held.position.x-.057,held.position.y+.13,-1.32).multiplyScalar(1.77).applyMatrix4(camera.matrixWorld)
    offerPoint.y=Math.max(1.14,offerPoint.y-.14)
    offerPoint.addScaledVector(camera.getWorldDirection(new V()),.77)
  }
  for(const c of crumbs){
    c.life-=dt
    c.mesh.visible=c.life>0
    c.v.y-=dt*10
    c.mesh.position.addScaledVector(c.v,dt)
    c.mesh.scale.setScalar(Math.max(0,c.life*.18))
  }
  rod.update(kind===3,time)
  if(rod.inspect()==='cast'){
    for(const b of birds)if(b.mode==='rail'&&b.i!==balanced)change(b,'fly',7)
  }
  for(const b of birds){b.job=null;b.onBar=false;b.picking=false}
  for(const i of [1,4]){
    const spot=rod.actors(i,birds[i].head)
    if(spot&&!(gift.visible&&gift.parent===birds[i].head)&&birds[i].target<0&&time-dispersed>4)birds[i].job=spot.clone()
  }
  chaseSnack()
  idleScene()
  railMeals()
  playWithProps()
  toyScene()
  socialize()
  weatherMoods()
  chick(frameStep)
  presents()
  winter.update(time,time-dispersed>5&&time-peek>4&&!dialog.open&&!staged())
  raid()
  traffic()
  leanIn()
  const jumping=time-jumpAt<2.7
  const busy=visitSea(time,jumping||!!pendingShoal||winterSky)
  winterSky=winter.sky(time,busy||jumping||!!pendingShoal)
  if(!busy&&!winterSky&&pendingShoal&&!jumping){
    shoal.copy(pendingShoal)
    pendingShoal=undefined
    jumpAt=time+.64
  }
  animateSea(time)
  skies(time)
  tern(time,dialog.open||!!pupil||finder.active||!!treasures?.busy())
  const calm=!dialog.open&&!finder.active&&!coaching()
  treasures?.(time,dt,calm&&seen('sea-intro')&&!press&&bagPointer<0&&rod.inspect()==='idle'&&time>4&&time-lastInput>.7&&time>offerUntil&&time-giftStart>6&&time-heist>5&&time-peek>4,!calm,!!press)
  leap()
  petLesson(quiet)
  errands()
  for(const f of food){
    if(f.pending){
      f.age+=dt
      if(f.age<0)continue
      f.pending=false
      f.mesh.visible=true
    }
    if(!f.mesh.visible)continue
    if(f.age<f.flight&&f.age+dt>=f.flight){burst(f.end,true);audio('water')}
    f.age+=dt
    f.mesh.position.copy(trajectory(f,f.age))
    f.mesh.rotation.set(Math.min(f.age,f.flight)*6,.4,Math.min(f.age,f.flight)*8+.94)
    if(f.age>(f.ignored?4.5:8))f.mesh.visible=false
  }
  assign()
  const steps=Math.ceil(dt*60)||1
  for(let j=0;j<steps;j++)for(const b of birds)moveBird(b,dt/steps,offering&&!stolen)
  const met=birds[tags.who],there=!!met&&met.root.visible&&met.mode==='rail'
  if(there)met.until=Math.max(met.until,time+(tags.naming?6:3))
  if(there&&tags.naming)tags.show(met.i,time)
  tags.update(time,there&&!dialog.open&&!finder.active?onScreen(met.root.position.clone().add(new V(0,.62,0))):null,innerWidth)
}
if(location.hash==='#postcard')void openPost(true,sendPost)
const clock=new T.Clock()
let speed=1
// ?test opens the test panel, online only with the review key (the review and stats pages link
// here with it). Its code loads only then, so players never download it.
async function admin(){
  if(!document.documentElement.hasAttribute('data-post'))return true
  const fromLink=location.hash.length>40?location.hash.slice(1):''
  if(fromLink)history.replaceState(null,'',location.pathname+location.search)
  const key=fromLink||sessionStorage.getItem('review-key')||''
  if(!key)return false
  const r=await fetch('/admin',{method:'POST',headers:{Authorization:'Bearer '+key}}).catch(()=>null)
  if(!r?.ok)return false
  sessionStorage.setItem('review-key',key)
  return true
}
if(testing)void admin().then(ok=>ok?import('./debug'):undefined).then(m=>m?.panel({
  speed:(v:number)=>{speed=v},
  place:(e:Entry)=>{
    if(kind===3&&rod.inspect()!=='idle')return explain('낚시를 마치면 꺼낼 수 있다')
    dialog.close()
    place(e)
  },
  give:(i:number)=>{takeFind(i);document.getElementById('journal')!.classList.add('fresh')},
  play:(i:number)=>{if(!known.finds[i])takeFind(i);playFind(i)},
  gift:()=>{giftAt=time;mailAt=Math.max(mailAt,time+40);forceGift=true},
  letter:()=>{mailAt=time;delivered=-50;forceGift=true},
  theft:()=>{forceRaid=true},
  peek:()=>{forcePeek=true},
  sock:()=>{sockAt=time;forceGift=true},
  leap:()=>{shoal.set(0,0,-9);pendingShoal=undefined;jumpAt=time},
  encounter:(type:'boat'|'air'|'sea',k:number)=>visitSea.cue(type,k),
  meteor:()=>visitSea.meteor(),
  sky:(k:number)=>winter.cue(k),
  rig:(e:Entry)=>rod.rig(e),
  fill,
  hurry:()=>rod.hurry(),
  chase:()=>rod.chase(),
  sit:()=>rod.sit(),
  shower:()=>{forceShower=true},
  rainbow:()=>skies.rainbow(time),
  fireworks:()=>skies.fireworks(),
  tern:()=>tern.cue(),
  reward:(k:number)=>treasures?.cue(k),
  baby:()=>{young.forced=true;young.due=0},
  petting:()=>{forceLesson=true},
  befriend:()=>{
    const b=restingGull()
    if(!b)return explain('난간에 앉은 갈매기가 필요하다')
    known.pets[b.i]+=10
    tags.show(b.i,time)
    tags.warm(time)
  },
  pose:(m:number)=>{
    const b=birds.find(a=>a.root.visible&&a.mode==='rail'&&a.settled&&a.i!==balanced)
    if(!b)return
    if(m<0){change(b,'fly',6);return}
    b.mood=m;b.moodAt=time;b.side=Math.random()<.5?-1:1;b.called=false
    b.moodUntil=time+(m===6?2.4:m===7?1.8:1)
  },
  moment:(text:string)=>remember(text,0,'rare'),
}))
renderer.setAnimationLoop(()=>{
  const step=Math.min(clock.getDelta(),.05)*speed
  if(!paused)update(step)
  finder.render()
})

