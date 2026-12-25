import * as T from 'three'
import {box,snack} from '../models/model'
import {pools,specimen,lies} from './catch'
import {sway} from '../models/creatures'
import {goldenRod} from './fishingFX'
import {audio} from '../base/sound'
import {remember} from '../play/travel'
import {count as stat} from '../base/stats'
import {nightfall} from '../base/settings'

// What a filled section of the fishing bag leaves behind for good, in the order of the sections;
// the last one is for filling all of them. Each is given once in a small scene and can be put
// away and taken out again from the bag.
export const prizes=[
  {id:'float',name:'새우깡 찌',text:'물고기를 다 모아 새우깡 찌를 얻었다'},
  {id:'bowl',name:'작은 어항',text:'바다 생물을 다 모아 작은 어항을 얻었다'},
  {id:'raft',name:'표류물 뗏목',text:'표류물을 다 모아 뗏목을 얻었다'},
  {id:'rod',name:'황금 낚싯대',text:'별난 물건을 다 모아 황금 낚싯대를 얻었다'},
  {id:'tower',name:'등대',text:'도감을 다 채우자 바다에 등대가 솟았다'}
] as const
const key='sea-rewards'
const state={got:[] as string[],off:[] as string[],looked:[] as string[],fish:'흰동가리'}
try{
  const saved=JSON.parse(localStorage.getItem(key)||'{}')
  for(const list of ['got','off','looked'] as const)if(Array.isArray(saved?.[list]))state[list]=saved[list]
  if(pools.slice(0,2).flat().some(e=>e[0]===saved?.fish))state.fish=saved.fish
}catch{}
const save=()=>{try{localStorage.setItem(key,JSON.stringify(state))}catch{}}
let playing=-1
// How far the raft holds floating gulls off: grows once it is out, so none of them jumps aside.
let berth=0
export const got=(k:number)=>state.got.includes(prizes[k].id)&&playing!==k
export const shown=(k:number)=>got(k)&&!state.off.includes(prizes[k].id)
export function toggle(k:number){
  const {id}=prizes[k]
  if(state.off.includes(id))state.off=state.off.filter(x=>x!==id)
  else state.off.push(id)
  save()
  return shown(k)
}

// Which catch lives in the fishbowl.
export const bowlFish=()=>state.fish
export function setBowlFish(name:string){state.fish=name;save()}
export const unseen=()=>state.got.some(id=>!state.looked.includes(id))
export function looked(){state.looked=[...state.got];save()}

const V=T.Vector3,ease=T.MathUtils.smoothstep,lerp=T.MathUtils.lerp
const find=(type:string)=>specimen(pools.flat().find(e=>e[1]===type)!)
const lambert=(color:number)=>new T.MeshLambertMaterial({color,flatShading:true})
function put(parent:T.Object3D,geometry:T.BufferGeometry,material:T.Material,x=0,y=0,z=0){
  const m=new T.Mesh(geometry,material)
  m.position.set(x,y,z)
  parent.add(m)
  return m
}

// A giant shrimp chip with a red and cream float cap. body turns about the waterline:
// upright at 0, flat on the water at a quarter turn.
export function snackFloat(){
  const g=new T.Group(),body=new T.Group(),chip=snack()
  chip.scale.setScalar(2.3)
  body.add(chip)
  box(body,0xfff8e3,.3,.08,.29,0,.73,0)
  box(body,0xff4f28,.24,.11,.23,0,.82,0)
  put(body,new T.TorusGeometry(.045,.015,6,12),lambert(0x7c8b93),0,.91,0)
  body.rotation.z=.5
  g.add(body)
  return {g,body}
}
function goldRod(){
  const g=goldenRod(),holder=new T.Group()
  g.scale.setScalar(1.55)
  g.rotation.z=-.6
  holder.add(g)
  return holder
}
function fishbowl(){
  const g=new T.Group(),fish=new T.Group()
  const water=new T.MeshLambertMaterial({color:0x7fdcf0,transparent:true,opacity:.3,depthWrite:false})
  const glass=new T.MeshLambertMaterial({color:0xf2fdff,transparent:true,opacity:.2,depthWrite:false})
  put(g,new T.SphereGeometry(.178,18,10,0,Math.PI*2,Math.PI*.36,Math.PI*.64),water).renderOrder=2
  put(g,new T.SphereGeometry(.195,18,12,0,Math.PI*2,Math.PI*.24,Math.PI*.76),glass).renderOrder=3
  put(g,new T.TorusGeometry(.134,.013,6,20),lambert(0xf7ffff),0,.142,0).rotation.x=Math.PI/2
  put(g,new T.CylinderGeometry(.115,.075,.045,12),lambert(0xf2d08a),0,-.145,0)
  for(const [x,h] of [[-.06,.15],[-.035,.1],[.07,.12]])box(g,0x3aa66a,.018,h,.018,x,-.12+h/2,-.05)
  box(g,0xe98b76,.05,.045,.05,.045,-.105,.045)
  // Two cords over the rail.
  for(const s of [-1,1])box(g,0xe9dcc0,.014,.24,.014,s*.128,.25,-.01)
  g.add(fish)
  let name=''
  // Swimmers circle, crawlers sit on the sand, the rest hover.
  const tank={g,fish,way:'swim' as 'swim'|'sit'|'hover',size:1,model:null as T.Object3D|null,stock(){
    if(name===state.fish)return
    name=state.fish
    const entry=pools.flat().find(e=>e[0]===name)!,model=specimen(entry),type=entry[1]
    tank.way=['shell','star','crab','urchin','cucumber','slug','garden'].includes(type)?'sit':['jelly','octo','squid','horse','ray','angel','nautilus'].includes(type)?'hover':'swim'
    // Catch models hang nose up with their back to +x; lay swimmers down heading for +x.
    if(lies(entry))model.rotation.set(0,Math.PI,Math.PI/2)
    const box=new T.Box3().setFromObject(model),size=box.getSize(new V())
    model.position.sub(box.getCenter(new V()))
    tank.model=model
    fish.clear()
    fish.add(model)
    tank.size=Math.min(.21/size.x,.15/size.y,.2/size.z)
  }}
  tank.stock()
  return tank
}
// Planks tied together, with a mast and whatever drifted by. Origin at the waterline; deck at .16.
const deck=.16
function driftRaft(){
  const g=new T.Group()
  for(let k=0;k<5;k++)box(g,[0xb98352,0xa87243,0xc59361][k%3],2.3-(k%2)*.22,.14,.27,(k%3-1)*.05,.09,(k-2)*.29)
  for(const x of [-.72,.72])box(g,0xeadfc4,.09,.17,1.5,x,.095,0)
  box(g,0x7d5232,.075,1.75,.075,0,1,-.38)
  box(g,0x7d5232,.9,.05,.05,.1,1.62,-.38)
  // A towel for a sail and the single boot flying from the top of the mast.
  const sail=box(g,0xfff1d6,.76,.78,.025,.14,1.2,-.36)
  sail.rotation.y=.12
  for(const y of [.98,1.2,1.42])box(g,0x4aa5b5,.77,.09,.035,.14,y,-.355).rotation.y=.12
  const add=(type:string,s:number,x:number,y:number,z:number)=>{
    const o=find(type)
    o.scale.setScalar(s)
    o.position.set(x,y,z)
    g.add(o)
    return o
  }
  add('boot',.62,0,2.02,-.38)
  add('duck',.8,1.02,.34,.5)
  const ring=add('ring',.85,-.2,.36,.62)
  ring.rotation.x=-.25
  return g
}
const height=8.4
function lighthouse(){
  const g=new T.Group(),white=lambert(0xfffaf0),red=lambert(0xe5433a),rock=lambert(0x6f8a92),dark=lambert(0x2b3d4f)
  for(const [x,z,r] of [[0,0,2.5],[-2,.5,1.5],[1.9,.7,1.7],[.6,1.4,1.4]]){
    const m=put(g,new T.IcosahedronGeometry(r,0),rock,x,.1,z)
    m.scale.y=.45
    m.rotation.y=x*2
  }
  const wide=(y:number)=>1.25-.55*(y-.6)/(height-2.2)
  for(let k=0;k<6;k++){
    const h=(height-2.2)/6,y=.6+k*h
    put(g,new T.CylinderGeometry(wide(y+h),wide(y),h,12),k%2?red:white,0,y+h/2,0)
  }
  const top=height-1.6
  box(g,0x2b3d4f,.36,.7,.1,0,1.05,1.2)
  for(const y of [2.9,5])box(g,0x2b3d4f,.24,.36,.1,0,y,wide(y))
  put(g,new T.CylinderGeometry(1.02,.88,.2,12),dark,0,top+.1,0)
  const lamp=new T.MeshBasicMaterial({color:0xfff0b0})
  put(g,new T.CylinderGeometry(.5,.5,.85,10),lamp,0,top+.62,0)
  for(let k=0;k<5;k++)box(g,0x2b3d4f,.06,.86,.06,.53*Math.sin(k*1.257),top+.62,.53*Math.cos(k*1.257))
  put(g,new T.ConeGeometry(.82,.72,12),red,0,top+1.4,0)
  // After dark the lamp just glows, breathing slowly. About once a minute a single faint beam
  // makes one unhurried turn.
  const beams=new T.Group()
  beams.position.y=top+.62
  g.add(beams)
  const light=new T.MeshBasicMaterial({color:0xffedb0,transparent:true,depthWrite:false,fog:false,blending:T.AdditiveBlending,side:T.DoubleSide,vertexColors:true})
  const cone=new T.ConeGeometry(1.7,30,14,1,true)
  cone.translate(0,-15,0)
  // Bright at the lamp, gone by the far end.
  const ends=cone.attributes.position
  cone.setAttribute('color',new T.Float32BufferAttribute(Array.from({length:ends.count},(_,k)=>Array(3).fill(ends.getY(k)>-1?1:0)).flat(),3))
  put(beams,cone,light).rotation.z=Math.PI/2
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=64
  const pen=canvas.getContext('2d')!,fade=pen.createRadialGradient(32,32,0,32,32,32)
  fade.addColorStop(0,'#fff8dc');fade.addColorStop(.25,'#ffe29a90');fade.addColorStop(1,'#ffd27000')
  pen.fillStyle=fade;pen.fillRect(0,0,64,64)
  const halo=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(canvas),blending:T.AdditiveBlending,depthWrite:false,fog:false}))
  halo.position.set(0,top+.62,.7)
  g.add(halo)
  let turn=-1,rest=30,last=0
  return {g,sweep(){turn=0},update(t:number,dark:number,power:number){
    const dt=Math.min(.1,Math.max(0,t-last))
    last=t
    if(turn>=0){turn+=dt/16;if(turn>=1){turn=-1;rest=55}}
    else if(dark>.4&&(rest-=dt)<0)turn=0
    // Starts and ends pointing away from the player.
    beams.rotation.y=Math.PI/2+Math.max(0,turn)*Math.PI*2
    light.opacity=turn<0?0:.24*dark*power*ease(turn,0,.15)*(1-ease(turn,.85,1))
    beams.visible=light.opacity>.004
    lamp.color.setHex(0x8fa3ad).lerp(new T.Color(0xfff0b0),power)
    halo.scale.setScalar((1.6+dark*(2.4+.25*Math.sin(t*.7)))*power+.001)
    halo.material.opacity=.35+.45*dark
  }}
}

type Hooks={
  filled:()=>boolean[]
  dress:(float:boolean,gold:boolean)=>void
  splash:(p:T.Vector3,n:number,power:number)=>void
  note:(text:string)=>void
  cheer:()=>void
  rumble:()=>void
  finale:()=>void
  letter:()=>void
}
export function rewards(scene:T.Scene,camera:T.PerspectiveCamera,hooks:Hooks){
  const tank=fishbowl(),{g:bowl,fish}=tank,raft=driftRaft(),tower=lighthouse()
  const bobber=snackFloat().g,rod=goldRod()
  const models=[bobber,bowl,raft,rod,tower.g]
  for(const m of models){m.visible=false;scene.add(m)}
  const homes=[null,new V(-.36,1.55,-3.72),new V(2.75,0,-14),null,new V(-9.6,0,-47)]
  const sizes=[.52,2,.42,.62,1]
  const sparks=new T.Group()
  scene.add(sparks)
  sparks.visible=false
  const glint=new T.MeshBasicMaterial({color:0xffe27a,fog:false})
  for(let k=0;k<12;k++)put(sparks,new T.OctahedronGeometry(.028),glint)
  const foam=new T.Group(),froth=lambert(0xf4feff)
  scene.add(foam)
  foam.visible=false
  for(let k=0;k<16;k++)put(foam,new T.IcosahedronGeometry(1,0),froth)
  // Everything alive in the bag leaps out of the sea to celebrate the last reward.
  const party=new T.Group()
  scene.add(party)
  party.visible=false
  const leapers=()=>pools.slice(0,2).flat().filter(e=>!['shell','star','urchin','cucumber','slug','garden','angel'].includes(e[1])).map((e,j)=>{
    const holder=new T.Group(),model=specimen(e)
    holder.add(model)
    party.add(holder)
    const a=.2+((j*7)%27/26-.5)*1.05,r=10+(j*5)%7
    return {holder,x:-r*Math.sin(a),z:-r*Math.cos(a),at:8.4+j*.5,side:j%2?1:-1,high:2+(j*3)%4*.45,wet:0}
  })
  let dancers:ReturnType<typeof leapers>=[]
  const from=new V(),spot=new V(),home=new V()
  let clock=0,wait=2.5,step=0,puff=0,leapAt=-10,steer=false,forced:number[]=[]

  const next=()=>{
    if(forced.length)return forced.shift()!
    const done=hooks.filled()
    const k=prizes.findIndex((p,i)=>!state.got.includes(p.id)&&(i<4?done[i]:done.every(Boolean)))
    return k
  }
  function finish(){
    playing=-1
    wait=1.4
    sparks.visible=foam.visible=party.visible=false
    nightfall(0)
  }
  function announce(k:number){
    hooks.note(prizes[k].text)
    remember(prizes[k].text,.7,'rare')
    audio('treasure')
    hooks.cheer()
  }
  // Out of the sea, a turn in front of the player, then off to its place.
  function present(k:number,t:number){
    const m=models[k],u=clock,size=sizes[k]
    if(step===0){
      from.set(0,0,-1).applyQuaternion(camera.quaternion).setY(0).normalize().multiplyScalar(9.5).setY(.05)
      if(clock>puff){puff=clock+.14;hooks.splash(from,3,.6)}
      if(u<1)return
      step=1
      hooks.splash(from,26,2)
      audio('water');audio('strike')
    }
    camera.updateMatrixWorld()
    spot.set(0,.12+.03*Math.sin(t*2.2),-2.9).applyMatrix4(camera.matrixWorld)
    m.visible=true
    const out=ease(u,1,2),back=ease(u,4.9,5.9)
    if(homes[k])home.copy(homes[k]!)
    else home.set(.46*camera.aspect,-.62,-1).applyMatrix4(camera.matrixWorld)
    m.position.copy(from).lerp(spot,out)
    m.position.y+=1.5*Math.sin(Math.PI*out)*(1-out)
    if(back)m.position.lerp(home,back).add(new V(0,.7*Math.sin(Math.PI*back),0))
    m.scale.setScalar(lerp(size*lerp(.5,1,out),homes[k]?1:.12,back))
    m.rotation.set(0,(camera.rotation.y+(u-1)*2.1+.4)*(1-back),0)
    if(step===1&&u>2){step=2;announce(k)}
    sparks.visible=u>1.9&&u<5.3
    sparks.position.copy(m.position)
    sparks.quaternion.copy(camera.quaternion)
    sparks.children.forEach((s,j)=>{
      const a=j*2.4+t*.7,r=.52+.16*Math.sin(t*1.7+j*1.9)
      s.position.set(r*Math.cos(a),r*.8*Math.sin(a),.1*Math.sin(j))
      s.scale.setScalar(Math.max(.01,Math.sin(t*4+j*2.1))*(1-back))
    })
    if(u>=5.9){
      if(k===2){hooks.splash(home,18,1.5);audio('water')}
      else audio('rustle')
      if(!homes[k])m.visible=false
      finish()
    }
  }
  // The last one is too big to hand over. Night falls, the sea shakes and it comes up on the
  // horizon; the lamp lights, fireworks open over it, the player's own catches leap, and a
  // letter of thanks arrives as the sky goes back to what it was.
  function surface(t:number,held:boolean,dt:number){
    const u=clock,m=tower.g,rise=1-(1-T.MathUtils.clamp((u-2.4)/4.2,0,1))**2.2
    nightfall(ease(u,0,2.4)*(1-ease(u,23,27)))
    if(step===0){step=1;steer=true;audio('surf');puff=2;party.clear();dancers=leapers()}
    if(held)steer=false
    if(steer){
      camera.rotation.y=T.MathUtils.damp(camera.rotation.y,.2,2.4,dt)
      camera.rotation.x=T.MathUtils.damp(camera.rotation.x,u<7?.035:.1,1.8,dt)
    }
    if(u<6.4&&u>puff){puff=u+.62;hooks.rumble();if(u>3.4&&u<4.8)audio('water')}
    m.visible=true
    m.position.copy(homes[4]!).setY(-height-1+(height+1)*rise)
    m.rotation.set(0,0,(1-rise)*.02*Math.sin(t*23))
    foam.visible=u>1.8&&u<8
    foam.position.copy(homes[4]!)
    foam.children.forEach((f,j)=>{
      const a=j*.393,s=(.5+.3*Math.sin(t*7+j*2.3))*ease(u,1.8,2.6)*(1-ease(u,6.4,8))
      f.position.set((3+.4*Math.sin(t*3+j))*Math.cos(a),.1,2.4*Math.sin(a))
      f.scale.set(1.2*s+.001,s+.001,s+.001)
    })
    if(step===1&&u>7.2){step=2;announce(4);tower.sweep();hooks.finale()}
    party.visible=u>8
    for(const d of dancers){
      const q=(u-d.at)/1.5
      d.holder.visible=q>0&&q<1
      if(q>0&&d.wet===0||q>=1&&d.wet===1){
        d.wet++
        hooks.splash(from.set(d.x+d.side*(q<1?-.8:.8),.05,d.z),4,1)
        if(d.wet===1&&d.at%1<.45)audio('water')
      }
      if(!d.holder.visible)continue
      d.holder.position.set(d.x+d.side*(q*2-1)*.8,d.high*4*q*(1-q)-.3,d.z)
      // Nose first along the arc.
      d.holder.rotation.set(0,0,-d.side*Math.PI*(.1+.8*q))
      d.holder.scale.setScalar(1.25)
    }
    if(step===2&&u>24.5&&!held){step=3;hooks.letter()}
    if(u>27&&step===3){m.rotation.z=0;party.clear();dancers=[];finish()}
  }
  return Object.assign((t:number,dt:number,free:boolean,paused:boolean,held:boolean)=>{
    const dark=scene.userData.darkness??0
    if(!paused){
      if(playing>=0){
        clock+=dt
        if(playing===4)surface(t,held,dt)
        else present(playing,t)
      }else if(!free)wait=Math.max(wait,.8)
      else if((wait-=dt)<0){
        wait=.6
        const k=next()
        if(k>=0){
          playing=k
          clock=step=puff=0
          // Recorded at once: closing the page halfway through does not lose it.
          if(!state.got.includes(prizes[k].id)){state.got.push(prizes[k].id);stat('reward_'+prizes[k].id)}
          save()
        }
      }
    }
    hooks.dress(shown(0),shown(3))
    if(playing!==1)bowl.visible=shown(1)
    if(playing!==2)raft.visible=shown(2)
    berth=T.MathUtils.clamp(berth+(shown(2)?dt:-dt)/4,0,1)
    if(playing!==4)tower.g.visible=shown(4)
    if(bowl.visible){
      if(playing!==1){bowl.position.copy(homes[1]!);bowl.rotation.set(0,0,0);bowl.scale.setScalar(1)}
      tank.stock()
      sway(tank.model!,t*.6)
      const way=tank.way,a=way==='swim'?t*.9:0,q=T.MathUtils.clamp((t-leapAt)/.95,0,1),arc=Math.sin(Math.PI*q)
      fish.position.set(way==='sit'?.02*Math.sin(t*.25):way==='hover'?.03*Math.sin(t*.5):.06*Math.cos(a),(way==='sit'?-.07:-.01+.02*Math.sin(t*1.3))+(q<1?.62*arc:0),.045*Math.sin(a)+(q<1?.2*arc:0))
      // Side-on to its circle, so it always swims forwards.
      fish.rotation.set(0,way==='swim'?(Math.sin(a)>0?Math.PI:0):.4*Math.sin(t*.4),q<1?Math.PI*2*q:way==='sit'?0:.12*Math.sin(t*(way==='swim'?5:1.4)))
      fish.scale.setScalar(tank.size*(1+.7*(q<1?arc:0)))
      if(q>=1&&leapAt>0){leapAt=-10;hooks.splash(bowl.position.clone().setY(bowl.position.y+.17),6,.5);audio('water')}
    }
    if(raft.visible&&playing!==2){
      raft.position.copy(homes[2]!).setY(.03*Math.sin(t*1.5))
      raft.scale.setScalar(1)
      raft.rotation.set(.025*Math.sin(t*1.1),.32+.06*Math.sin(t*.3),.03*Math.sin(t*1.5+1))
    }
    if(tower.g.visible){
      if(playing!==4)tower.g.position.copy(homes[4]!)
      tower.update(t,dark,playing===4?ease(clock,6.8,7.6):1)
    }
  },{
    // A tap on the bowl makes the fish jump.
    tap(x:number,y:number,t:number,width:number,view:number){
      if(!shown(1)||t-leapAt<1)return false
      const c=bowl.getWorldPosition(new V()).project(camera)
      if(c.z>1)return false
      const r=Math.max(26,view*.05)
      if(Math.hypot(x-(1+c.x)*width/2,y-(1-c.y)*view/2)>r)return false
      leapAt=t
      hooks.splash(bowl.position.clone().setY(bowl.position.y+.17),6,.5)
      audio('water')
      return true
    },
    // Where a gull stands on the raft, or null while there is none.
    seat(side:number){
      if(!shown(2))return null
      raft.updateMatrixWorld()
      return raft.localToWorld(new V(side<0?-.8:.48,deck,.1))
    },
    // Gulls on the water keep their distance from the raft.
    // p is where one belongs, dx and dz how far it has drifted from there.
    skirt(p:T.Vector3,dx=0,dz=0){
      const c=homes[2]!,push=(w:number,h:number)=>{
        const x=(p.x-c.x)/w,z=(p.z-c.z)/h,d=Math.hypot(x,z)
        if(d>=1)return 0
        const by=1-d
        p.x=c.x+w*(d>.01?x/d:-1)
        p.z=c.z+h*(d>.01?z/d:0)
        return by
      }
      // Beside the raft they drift less: pushing the drift itself would whip them round it.
      const calm=berth?1-.65*Math.min(1,push(2.55*berth,2.25*berth)*4):1
      p.x+=dx*calm
      p.z+=dz*calm
      if(berth)push(2.2*berth,1.9*berth)
      return p
    },
    busy:()=>playing>=0,
    // Test panel.
    cue:(k:number)=>{forced.push(k)}
  })
}
