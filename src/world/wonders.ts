import * as T from 'three'
import {pools,specimen,type Entry} from '../fishing/catch'
import {railRod,snarl} from '../models/flotsam'
import {remember} from '../play/travel'
import {ko} from '../base/i18n'
import {audio} from '../base/sound'

// The two oddities that act on their own once put out: a pair of sea portals that gulls fly
// through, and the rod that fishes by itself from the rail.
const V=T.Vector3,ease=T.MathUtils.smoothstep,clamp=T.MathUtils.clamp
type Bird={i:number,root:T.Group,mode:string,settled:boolean,job:T.Vector3|null}
type Hooks<B>={
  birds:B[]
  // Where a gull's velocity lives, so it leaves a portal at speed.
  velocity:(b:B)=>T.Vector3
  free:(b:B)=>boolean
  burst:(p:T.Vector3,water?:boolean)=>void
  fizz:(p:T.Vector3,n:number,power?:number)=>void
  // The gull has the catch in its bill.
  snatch:(b:B,e:Entry)=>void
}
const random=<X>(list:X[])=>list[Math.floor(Math.random()*list.length)]

export function wonders<B extends Bird>(scene:T.Scene,camera:T.PerspectiveCamera,hooks:Hooks<B>){
  // ---- Portals: what goes into one comes out of the other.
  const portal=pools[3].find(e=>e[1]==='portal')!
  const rings=[0,1].map(()=>{
    const g=new T.Group(),spin=specimen(portal)
    g.add(spin)
    g.visible=false
    scene.add(g)
    return {g,spin,kick:-9}
  })
  let opened=-1,until=0,last=0,nextRun=0,nextItem=0,shut=true
  type Run={b:B,from:number,at:number,out:boolean,size:number}
  let run:Run|undefined,been:number[]=[]
  type Item={g:T.Group,v:T.Vector3,at:number,turn:number}
  let items:Item[]=[]
  const ahead=new V()
  function open(t:number){
    const yaw=camera.rotation.y,depth=8.6,wide=Math.tan(camera.fov*Math.PI/360)*camera.aspect*depth
    const off=clamp(wide*.56,1.25,3.4)
    ahead.set(-Math.sin(yaw),0,-Math.cos(yaw))
    rings.forEach(({g},k)=>{
      const s=k?1:-1
      g.position.set(s*off*Math.cos(yaw),3.55+.25*s,-s*off*Math.sin(yaw)).addScaledVector(ahead,depth)
      // Turned a little towards each other.
      g.rotation.set(0,yaw-s*.3,0)
      g.visible=true
      hooks.fizz(g.position,8,1.2)
    })
    opened=t
    until=t+15
    nextRun=t+1.3
    nextItem=t+4.6
    been=[]
    shut=false
    audio('treasure')
  }
  function release(){
    if(run)run.b.root.scale.setScalar(run.size)
    run=undefined
  }
  function close(){
    release()
    rings.forEach(r=>r.g.visible=false)
    shut=true
  }
  // Something from another part of the sea drops out of a ring.
  function toss(k:number,t:number){
    if(items.length>4)return
    const g=specimen(random(random([pools[0],pools[1],pools[2]]))),ring=rings[k]
    g.position.copy(ring.g.position)
    g.scale.setScalar(.01)
    scene.add(g)
    items.push({g,v:ahead.clone().multiplyScalar(-1.5).add(new V((k?-1:1)*(.3+Math.random()*.8),2.6+Math.random(),0)),at:t,turn:(Math.random()<.5?-1:1)*(2+Math.random()*3)})
    ring.kick=t
    hooks.fizz(ring.g.position,6,1)
    audio('squeak')
  }
  function portals(t:number,dt:number){
    for(const o of items){
      o.v.y-=5.6*dt
      o.g.position.addScaledVector(o.v,dt)
      o.g.rotation.z+=o.turn*dt
      o.g.scale.setScalar(.85*ease(t-o.at,0,.35)+.01)
      if(o.g.position.y<.1){
        o.g.position.y=.1
        hooks.burst(o.g.position,true)
        hooks.fizz(o.g.position,10,1)
        audio('water')
        o.g.removeFromParent()
      }
    }
    items=items.filter(o=>o.g.parent)
    if(shut)return
    const grow=ease(t,opened,opened+.8)*(1-ease(t,until-.7,until))
    rings.forEach((r,k)=>{
      r.spin.rotation.z=(k?-1:1)*t*1.7
      r.g.scale.setScalar(Math.max(.001,2.7*grow*(1+.16*Math.sin(Math.PI*clamp((t-r.kick)/.4,0,1))+.02*Math.sin(t*3+k))))
    })
    if(run){
      const {b,from,size}=run,p=b.root.position,u=t-run.at
      if(!b.root.visible)release()
      else if(!run.out){
        const mouth=rings[from].g.position
        b.job=mouth.clone().addScaledVector(ahead,.35)
        const near=p.distanceTo(mouth)
        b.root.scale.setScalar(size*(.12+.88*ease(near,.35,1.5)))
        if(near<.42){
          // In here, out there.
          const exit=rings[1-from]
          hooks.fizz(mouth,8,1)
          rings[from].kick=exit.kick=t
          p.copy(exit.g.position)
          hooks.velocity(b).copy(ahead).multiplyScalar(-6)
          hooks.fizz(p,10,1.3)
          audio('throw');audio('call')
          run.out=true
          run.at=t
          if(!been.length)remember('바다 포털로 들어간 갈매기가 반대편으로 나왔다',.35,'rare')
          been.push(b.i)
        }else if(u>4)release()
      }else{
        b.root.scale.setScalar(size*(.12+.88*ease(u,0,.45)))
        const exit=rings[1-from].g.position
        b.job=exit.clone().addScaledVector(ahead,-3.2).add(new V((from?-1:1)*1.6,.9,0))
        if(u>.75){release();nextRun=t+.7}
      }
    }else if(t>nextRun&&t<until-3){
      const mouth=(b:B)=>rings[b.root.position.x<rings[0].g.position.x+(rings[1].g.position.x-rings[0].g.position.x)/2?0:1].g.position
      const b=hooks.birds.filter(b=>b.mode==='fly'&&!b.settled&&!been.includes(b.i)&&hooks.free(b)).sort((a,c)=>a.root.position.distanceTo(mouth(a))-c.root.position.distanceTo(mouth(c)))[0]
      if(b)run={b,from:mouth(b)===rings[0].g.position?0:1,at:t,out:false,size:b.root.scale.x}
      else{nextRun=t+.8;been=been.slice(1)}
    }
    if(t>nextItem&&t<until-1.5){nextItem=t+5;toss(Math.random()<.5?0:1,t)}
    if(t>until)close()
  }

  // ---- The rod: clamped to the rail, it casts, waits, strikes and swings its catch out.
  const pole=railRod()
  pole.g.visible=false
  scene.add(pole.g)
  const lineGeo=new T.BufferGeometry()
  const points=18
  lineGeo.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(points*3),3))
  const line=new T.Line(lineGeo,new T.LineBasicMaterial({color:0xf1fcff}))
  line.frustumCulled=line.visible=false
  const float=new T.Group()
  {
    const top=new T.Mesh(new T.SphereGeometry(.075,10,6),new T.MeshLambertMaterial({color:0xe34434,flatShading:true}))
    const low=new T.Mesh(new T.SphereGeometry(.076,10,4,0,Math.PI*2,Math.PI/2,Math.PI/2),new T.MeshLambertMaterial({color:0xfff8de,flatShading:true}))
    float.add(top,low)
  }
  float.visible=false
  scene.add(line,float)
  let cast=-1,step=0,side=1,rodUntil=0,out=false
  let catching:{g:T.Object3D,entry:Entry|null,taken:boolean}|undefined
  const water=new V(),tip=new V(),end=new V(),land=new V()
  function throwLine(t:number){
    if(!out||cast>=0)return
    cast=t
    step=0
    water.set(pole.g.position.x+side*(1.1+Math.random()*.5),.08,-9.2-Math.random()*1.4)
    rodUntil=t+20
  }
  function hoist(x:number,rail:number,t:number){
    pole.g.position.set(x,rail,-4-.055*x)
    side=x-Math.tan(-camera.rotation.y)*4>0?-1:1
    pole.g.visible=line.visible=float.visible=true
    out=true
    cast=-1
    rodUntil=t+20
    throwLine(t+.7)
  }
  function drop(){
    catching?.g.removeFromParent()
    catching=undefined
  }
  function stow(){
    drop()
    pole.g.visible=line.visible=float.visible=out=false
    cast=-1
  }
  const strike=3.7,lift=5.1
  function angling(t:number){
    if(!out)return
    const u=cast<0?-1:t-cast
    // Lean: back for the throw, forward as it goes, then settled over the water.
    const back=ease(u,0,.42)*(1-ease(u,.42,.62)),heave=ease(u,lift,lift+.22)*(1-ease(u,lift+.6,lift+1.3))
    const pull=u>strike&&u<lift?ease(u,strike,strike+.18):0
    const shake=pull*Math.sin(t*34)*.05
    const bend=(u>.42&&u<.95?-.5*Math.sin(Math.PI*(u-.42)/.53):0)-.5*back+1.25*pull+shake*3-.45*heave+.03*Math.sin(t*1.8)
    pole.lean(side,.62-.85*back-.62*heave+.12*pull+shake,bend)
    pole.crank(u>strike&&u<lift+.4?t*16:0)
    pole.tip(tip)
    if(u<0||u<.56)end.copy(tip).add(new V(.03*Math.sin(t*2.3)-side*.35*back,-.42+.2*back,.3*back))
    else if(u<1.25){
      const q=(u-.56)/.69
      end.copy(tip).lerp(water,q)
      end.y+=Math.sin(Math.PI*q)*1.1
    }else if(u<lift){
      end.copy(water)
      // A nibble, a moment of nothing, then the real pull.
      const nibble=u>2.5&&u<2.75?.09:0
      end.y+=.03*Math.sin(t*4)-nibble-.2*pull
      if(pull)end.x+=.35*Math.sin(t*5.5)*pull
    }
    if(u>=.5&&step<1){step=1;audio('throw')}
    if(u>=1.25&&step<2){step=2;hooks.burst(water,true);hooks.fizz(water,6,.6);audio('water')}
    if(u>=2.5&&step<3){step=3;hooks.fizz(water,3,.4)}
    if(u>=strike&&step<4){step=4;hooks.burst(water,true);audio('strike');audio('reel')}
    if(pull&&Math.random()<.12)hooks.fizz(end.clone().setY(.1),2,.7)
    if(u>=lift&&step<5){
      step=5
      const r=Math.random(),entry=r<.55?random(pools[0].slice(0,6)):r<.8?random(pools[2]):null
      const g=entry?specimen(entry):snarl()
      g.scale.setScalar(entry&&pools[0].includes(entry)?.8:.72)
      scene.add(g)
      catching={g,entry,taken:false}
      land.set(pole.g.position.x-side*.5,.1,-5.6)
      hooks.burst(water,true);hooks.fizz(water,18,1.6)
      audio('water')
      if(!entry)remember('낚싯대가 이번에도 낚싯줄을 낚았다',.55,'rare')
      else if(!pools[0].includes(entry))remember(ko('낚싯대가 혼자서 {x}(을)를 낚았다',{x:entry[0]}),.55)
    }
    if(catching&&!catching.taken){
      // Swung up over the water, high past the tip, and down again near the rail.
      const {g,entry}=catching,q=(u-lift)/1.7
      if(q<1){
        g.position.copy(water).lerp(land,q)
        g.position.y+=4*3.5*q*(1-q)
        g.rotation.z=u*(entry?5:3)
        if(q<.55)end.copy(g.position).add(new V(0,.12,0))
        if(entry&&pools[0].includes(entry)&&q>.12){
          const b=hooks.birds.filter(b=>b.mode==='fly'&&hooks.free(b)).sort((a,c)=>a.root.position.distanceTo(g.position)-c.root.position.distanceTo(g.position))[0]
          if(b){
            b.job=g.position.clone()
            if(b.root.position.distanceTo(g.position)<.75){
              catching.taken=true
              g.removeFromParent()
              hooks.snatch(b,entry)
            }
          }
        }
      }else{
        hooks.burst(g.position.setY(.1),true)
        hooks.fizz(g.position,12,1)
        audio('water')
        drop()
      }
    }
    // Once the catch is off, the float swings back under the tip.
    if(u>=lift&&!(catching&&!catching.taken&&(u-lift)/1.7<.55)){
      const home=tip.clone().add(new V(.12*Math.sin(t*5)*Math.exp(lift-u+1),-.42,0))
      end.lerp(home,.16)
    }
    if(u>lift+2){drop();cast=-1}
    float.position.copy(end)
    const taut=u>strike&&u<lift+1?0:u<0||u<.56||u>lift?.02:.35
    const at=lineGeo.attributes.position as T.BufferAttribute
    for(let j=0;j<points;j++){
      const q=j/(points-1)
      at.setXYZ(j,T.MathUtils.lerp(tip.x,end.x,q),T.MathUtils.lerp(tip.y,end.y,q)-taut*4*q*(1-q)*Math.min(1,tip.distanceTo(end)*.3),T.MathUtils.lerp(tip.z,end.z,q))
    }
    at.needsUpdate=true
    if(cast<0&&t>rodUntil)stow()
  }
  const screen=(p:T.Vector3)=>{const q=p.clone().project(camera);return {x:(1+q.x)*innerWidth/2,y:(1-q.y)*innerHeight/2,z:q.z}}
  return {
    portal:open,
    rod:hoist,
    // Both go away at once when something else is taken out.
    clear(){close();stow()},
    active:()=>!shut||out,
    // Where the finger hint points, or null.
    spot(){return !shut?rings[0].g.position.clone():out&&cast<0?pole.g.position.clone().add(new V(0,.5,0)):null},
    railX:()=>out?pole.g.position.x:null,
    tap(x:number,y:number,t:number){
      if(!shut&&t>opened+.6&&t<until-.7)for(const [k,{g}] of rings.entries()){
        const c=screen(g.position),r=Math.max(34,innerHeight/2/Math.tan(camera.fov*Math.PI/360)/g.position.distanceTo(camera.position)*.95)
        if(c.z<1&&Math.hypot(x-c.x,y-c.y)<r){
          // A knock on one ring, an answer from the other.
          rings[k].kick=t
          toss(1-k,t)
          until=Math.max(until,t+9)
          nextItem=t+5
          return true
        }
      }
      if(out&&cast<0){
        const foot=screen(pole.g.position),c=screen(tip)
        const q=clamp(((x-foot.x)*(c.x-foot.x)+(y-foot.y)*(c.y-foot.y))/((c.x-foot.x)**2+(c.y-foot.y)**2||1),0,1)
        if(Math.hypot(x-foot.x-(c.x-foot.x)*q,y-foot.y-(c.y-foot.y)*q)<36){throwLine(t);audio('rustle');return true}
      }
      return false
    },
    update(t:number){
      const dt=clamp(t-last,0,.05)
      last=t
      portals(t,dt)
      angling(t)
    }
  }
}
