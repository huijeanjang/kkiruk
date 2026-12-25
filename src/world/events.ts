import {conditions} from '../base/settings'
import {remember} from '../play/travel'
import * as T from 'three'
import {box} from '../models/model'
const ivory=0xfff9df,navy=0x24435d,red=0xf05b36,gold=0xffbd32,mint=0x35bbad
const round=new T.SphereGeometry(1,8,5),cone=new T.ConeGeometry(1,1,6)
const paints=new Map<number,T.MeshLambertMaterial>()
function oval(g:T.Object3D,c:number,x:number,y:number,z:number,a:number,b:number,d:number,point=false){
  if(!paints.has(c))paints.set(c,new T.MeshLambertMaterial({color:c,flatShading:true}))
  const m=new T.Mesh(point?cone:round,paints.get(c))
  m.position.set(x,y,z)
  m.scale.set(a,b,d)
  g.add(m)
  return m
}
function group(parent:T.Object3D,x=0,y=0,z=0){
  const g=new T.Group()
  parent.add(g)
  g.position.set(x,y,z)
  return g
}
function boat(g:T.Group,k:number){
  const colors=[red,ivory,navy,mint,gold,0x965944]
  oval(g,colors[k],0,.23,0,3,.62,.91)
  box(g,ivory,4.5,.14,1.28,0,.68,0)
  for(const sign of [-1,1])box(g,0xbdf8fb,4,.028,.18,-3.5,.06,sign*.89).rotation.y=sign*.15
  if(k===1||k===5){
    box(g,navy,.07,4.6,.08,0,2.92,0)
    for(const side of [-1,1]){
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute([.09*side,1,0,2.3*side,1.4,0,.09*side,side<0?5:4,0],3))
      g.add(new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide,color:k===5?navy:side<0?ivory:red})))
    }
    if(k===5){
      oval(g,ivory,-.8,2.55,.04,.42,.42,.06)
      for(const s of [-1,1]){
        box(g,navy,.14,.14,.1,-.8+s*.17,2.56,.08)
        box(g,ivory,1,.08,.07,-.8,1.94,.07).rotation.z=s*.39
      }
    }
  }else if(k===2){
    for(let j=0;j<4;j++)for(let h=0;h<2;h++)box(g,[red,gold,mint][(j+h)%3],.79,.58,1.04,-.94+j*.83,1.04+h*.61,0)
    box(g,ivory,.7,1.8,1,-1.8,1.52,0)
    box(g,navy,.78,.27,1.1,-1.8,2.2,0)
  }else if(k===4){
    oval(g,gold,1,1.24,0,.89,.82,.77)
    oval(g,red,1.82,1.13,0,.58,.19,.49)
    oval(g,navy,1.34,1.48,.67,.1,.1,.1)
    oval(g,gold,-.65,.73,0,1.42,.73,.89)
    for(let i=0;i<2;i++){
      const duck=group(g)
      duck.name='follower'+i
      oval(duck,gold,0,0,0,.57,.36,.43)
      oval(duck,gold,.33,.38,0,.35,.36,.34)
      oval(duck,navy,.48,.47,.29,.06,.06,.06)
      oval(duck,red,.72,.31,0,.19,.075,.19)
    }
  }else{
    const w=k===0?3.75:2.24
    box(g,ivory,w,1,1.09,0,1.16,0)
    for(let j=-2;j<=2;j++)box(g,navy,w*.14,.39,1.12,j*w*.18,1.29,0)
    box(g,colors[k],w+.24,.16,1.38,0,1.73,0)
    box(g,navy,.087,1.08,.08,-.51,2.26,0)
    box(g,red,.65,.34,.07,-.81,2.64,0)
    if(k===3)box(g,navy,.071,2.64,.07,-1.91,1.85,0).rotation.z=.34
  }
}
function sky(g:T.Group,k:number){
  if(k===0||k===4){
    oval(g,ivory,0,0,0,2.5,.4,.4)
    oval(g,navy,1.56,.15,.23,.53,.136,.16)
    box(g,red,.68,1.12,.16,-1.93,.51,0).rotation.z=.45
    box(g,0xadc4cb,.76,.09,5,0,0,0).rotation.y=-.31
    for(let j=0;j<5;j++)box(g,navy,.12,.12,.81,j*.33-.66,.06,0)
    if(k===4){
      box(g,ivory,3,.024,.024,-3.8,0,0)
      box(g,red,4,1.58,.06,-7.2,0,0)
      for(const s of [-1,1])box(g,ivory,1.33,.22,.12,-7.2+s*.57,.15,0).rotation.z=s*.36
    }
  }else if(k===1){
    oval(g,0x514e82,0,0,0,2.6,.46,2.6)
    oval(g,mint,0,.36,0,1.28,.93,1.22)
    for(let j=0;j<9;j++)oval(g,gold,2.38*Math.sin(j*.7),0,2.38*Math.cos(j*.7),.14,.14,.14)
    const beam=new T.Mesh(new T.ConeGeometry(1,1,24),new T.MeshBasicMaterial({color:0x91fff1,transparent:true,depthWrite:false,fog:false}))
    beam.name='beam'
    g.add(beam)
    const whale=group(g)
    whale.name='whale'
    const ink=0x223655
    oval(whale,ink,.28,0,0,1.52,.78,.68)
    oval(whale,ink,-.95,.05,0,1,.38,.4).rotation.z=-.25
    for(const side of [-1,1])oval(whale,ink,-1.88+side*.29,.64,0,.58,.18,.25).rotation.z=side*.8
    oval(whale,ink,-.1,-.62,.42,.56,.18,.18).rotation.z=.62
    oval(whale,ivory,1.06,.09,.51,.11,.11,.11)
    const halo=new T.Mesh(new T.RingGeometry(.92,1,30),new T.MeshBasicMaterial({color:0xdcfff9,transparent:true,depthWrite:false}))
    halo.rotation.x=-Math.PI/2
    halo.name='pool'
    g.add(halo)
  }else if(k===2){
    oval(g,red,0,0,0,1.66,1.97,1.66)
    oval(g,gold,0,0,0,1.7,.88,1.7)
    for(const s of [-1,1])box(g,navy,.05,1.42,.05,s*.53,-1.94,0).rotation.z=-s*.21
    box(g,0xb97139,1,.78,.84,0,-2.87,0)
  }else if(k!==3){
    for(let j=0;j<7;j++)for(const s of [-1,1]){
      box(g,navy,.94,.1,.32,-Math.abs(j-3)*1.6,j*.48+s*.08,s*.6).rotation.z=s*.25
    }
  }
}
function marine(g:T.Group,k:number){
  const parts:T.Group[]=[]
  // 6: a whole pod, built like the family.
  if(k===0||k===1||k===6){
    for(let j=0;j<(k===6?7:k?1:3);j++){
      const a=group(g)
      parts.push(a)
      oval(a,0x446e8a,0,0,0,1.7,.49,.5)
      oval(a,0xc2dfe5,.29,-.17,0,1.36,.37,.44)
      oval(a,0x446e8a,1.52,0,0,.64,.14,.18)
      oval(a,navy,1.08,.09,.39,.06,.06,.06)
      oval(a,0x3c6179,-.3,.51,0,.27,.71,.19,true).rotation.z=.43
      oval(a,0x446e8a,-1.68,0,0,.39,.076,.68)
      if(k===1)a.scale.set(2.6,3,2.2)
      if(k===6)a.scale.setScalar(.75+.25*(j%3===0?1:0))
    }
    if(k===1)for(let j=0;j<9;j++){
      const spray=group(g)
      parts.push(spray)
      oval(spray,0xd6f9ff,0,0,0,.11,.53,.11)
    }
  }else if(k===2){
    oval(g,0xb45355,0,0,0,1.85,1.78,1.52)
    for(const s of [-1,1]){
      oval(g,navy,s*.64,.47,1.38,.15,.19,.13)
      oval(g,0xa84c50,s*1.91,-.17,.52,.46,.26,.32)
    }
  }else if(k===3){
    oval(g,gold,0,.09,0,2.8,.94,.83)
    box(g,gold,.27,1.76,.24,.53,1.4,0)
    box(g,red,.82,.31,.34,.83,2.16,0)
    for(let j=-1;j<=1;j++)oval(g,navy,j,.39,.76,.21,.21,.14)
  }else if(k===4){
    oval(g,0x253e50,0,.36,0,.55,1.65,.16,true).rotation.z=.44
    oval(g,0xacf2ff,0,.01,0,1.92,.05,.64)
  }else{
    for(let j=0;j<6;j++){
      const a=group(g)
      parts.push(a)
      oval(a,j===0?red:gold,0,0,0,.67,.4,.48)
      oval(a,gold,.35,.47,0,.4,.4,.4)
      box(a,red,.35,.11,.24,.78,.41,0)
      box(a,navy,.07,.07,.07,.47,.57,.37)
    }
  }
  return parts
}
// Each lane draws without replacement. Everything lives in sea coordinates.
export function encounters(scene:T.Scene){
  let active=false,available=0
  function lane(type:'boat'|'air'|'sea',start:number){
    const models=Array.from({length:type==='sea'?7:6},(_,k)=>{
      const root=group(scene)
      root.visible=false
      if(type==='boat')boat(root,k)
      if(type==='air')sky(root,k)
      return {root,parts:type==='sea'?marine(root,k):[]}
    })
    let logged=false
    let queue:number[]=[],index=-1,end=0,span=0,sign=1
    // The test panel can ask a lane for one scene right away: it starts at once, already
    // close to the frame, so the model and motion can be checked without waiting.
    let wanted=-1,last=0,ahead=.18
    const stop=()=>{
      if(index>=0)models[index].root.visible=false
      if(index>=0)active=false
      index=-1
      start=Math.max(start,last+60)
    }
    const play=(t:number)=>{
      last=t
      if(t<start&&wanted<0)return
      if(index===-1){
        if(wanted<0&&(active||t<available))return
        const cued=wanted>=0
        active=true
        logged=false
        start=t
        if(!queue.length)queue=type==='air'?[0,1,2,4,5]:type==='sea'?[0,1,2,3,4,5,6]:[0,1,2,3,4,5]
        index=wanted>=0?wanted:queue.splice(Math.floor(Math.random()*queue.length),1)[0]
        wanted=-1
        span=2.1*(type==='boat'?21:type==='air'?[10,13,22,5,12,13][index]:[9,10,9,13,11,14,8][index])
        end=start+span
        sign=Math.random()<.5?-1:1
        // Scenes that cross the view begin off screen; a cued one skips the empty stretch.
        const still=type==='air'&&index===1||type==='sea'&&index===2
        if(cued&&!still){start=t-span*ahead;end=start+span}
      }
      const {root:g,parts}=models[index]
      if(t>end){
        g.visible=false
        active=false
        available=t+24+Math.random()*23
        start=t+(type==='boat'?68+Math.random()*56:115+Math.random()*105)
        index=-1
        return
      }
      g.visible=true
      const size=type==='sea'?[.60,.43,.53,.43,.58,.42,.6][index]:type==='boat'&&index===4?.43:.60
      g.scale.set(size*sign,size,size)
      const u=(t-start)/span,v=2*u-1
      if(!logged&&u>(type==='air'&&index===1?.55:.475)){
        logged=true
        const names={boat:['여객선','돛단배','컨테이너선','어선','오리배','해적선'],air:['여객기','UFO','열기구','유성우','현수막 비행기','철새들'],sea:['돌고래 가족','고래','수평선의 문어','잠수함','상어','오리 가족','돌고래 떼']}
        remember('오늘 마주친 '+names[type][index],.1,'routine')
      }
      if(type==='boat'){
        g.position.set(sign*v*54,.05*Math.sin(3*t),-32-index*1.9)
        g.rotation.z=.029*Math.sin(t*2)
        if(index===4)for(let j=0;j<2;j++){
          const duck=g.getObjectByName('follower'+j)!
          duck.position.set(-4.3-2*j-(j?2.6:0)*(1-T.MathUtils.smoothstep(u,.46,.54)),.26+.13*Math.sin(t*4+j),1.45)
          duck.rotation.z=.14*Math.sin(t*4+j)
        }
      }else if(type==='air'){
        if(index===1){
          const ease=T.MathUtils.smoothstep
          const depart=ease(u,.79,1),arrive=ease(u,0,.27)
          const x=sign*(3-55*(1-arrive)+56*depart)
          const altitude=10+.14*Math.sin(t*2)+depart*6
          const scale=.51
          g.scale.set(sign*scale,scale,scale)
          g.position.set(x,altitude,-54)
          g.rotation.z=.13*(1-arrive-depart)
          const beam=g.getObjectByName('beam') as T.Mesh<T.ConeGeometry,T.MeshBasicMaterial>
          const pool=g.getObjectByName('pool') as T.Mesh<T.RingGeometry,T.MeshBasicMaterial>
          const whale=g.getObjectByName('whale')!
          const on=ease(u,.29,.35)*(1-ease(u,.705,.76))
          const rise=ease(u,.37,.707)
          const tall=altitude/scale
          beam.visible=pool.visible=on>0
          beam.material.opacity=on*(.39+.05*Math.sin(t*5))
          beam.scale.set(3.7*on,tall,3.7*on)
          beam.position.y=-tall/2
          pool.position.y=-tall+.08
          pool.scale.setScalar(3.8+.28*Math.sin(t*4))
          pool.material.opacity=on
          whale.visible=u>.335&&rise<1
          whale.position.set(.18*Math.sin(t*3),-tall-1.15+rise*(tall+1.08),0)
          whale.rotation.z=.18*Math.sin(t*2.6)+rise*.65
          whale.scale.setScalar(1.25*(1-ease(rise,.87,1)))
        }else g.position.set(sign*62*v,[12,9,10,15,14,9][index]+(index===3?-v*12:Math.sin(t*.82)),-36)
      }else{
        g.position.set(sign*v*28,0,-18-index*1.7)
        if(index===0){
          parts.forEach((a,j)=>{
            const q=((t-start)*.34-j*.2+2)%1
            a.position.set(-j*3.6+2.5,4*3.1*q*(1-q)-1,-j*1.5)
            a.rotation.z=Math.atan2(6.2*(1-2*q),6)
          })
        }else if(index===1){
          g.position.x*=.71
          g.position.z=-25
          parts[0].position.y=-1.8+2.05*Math.sin(Math.PI*u)
          parts.slice(1).forEach((a,j)=>{
            const q=(u*4+j*.19)%1
            a.position.set(1.8+(j-4)*q*.63,1+q*(1-q)*19,0)
            a.visible=u>.32&&u<.68
          })
        }else if(index===2){
          const rise=T.MathUtils.smoothstep(Math.min(u,1-u),0,.23)
          g.position.set(sign*(2+v*2.6),-1.18+1.13*rise+.038*Math.sin(t*1.6),-47)
          g.rotation.y=.17*Math.sin(t*.8)
        }else if(index===6){
          // Closer in and quicker: leaps overlap all along the pod.
          g.position.set(sign*v*30,0,-14)
          parts.forEach((a,j)=>{
            const q=((t-start)*.62-j*.37+5)%1
            a.position.set(-j*2.3+6,4*2.4*q*(1-q)-.9,(j%2?1.2:-.8)+(j%3)*.5)
            a.rotation.z=Math.atan2(4.8*(1-2*q),6)
          })
        }else if(index===5){
          parts.forEach((a,j)=>a.position.set(-1.6*j,.29+.12*Math.sin(t*4+j),Math.sin(j+t*2)*.63))
        }else g.position.y=.08*Math.sin(t*3)-(index===3?2*v*v:0)
      }
    }
    return Object.assign(play,{cue:(k:number,from=.18)=>{stop();wanted=k;ahead=from},stop,waiting:()=>wanted>=0})
  }
  const lanes=[lane('boat',14+Math.random()*12),lane('air',106+Math.random()*27),lane('sea',64+Math.random()*18)]
  const streak=group(scene)
  const trail=new T.Mesh(new T.PlaneGeometry(8,.25),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{fade:{value:0}},
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float fade;
      void main(){float a=pow(v.x,2.)*(1.-smoothstep(.0,.49,abs(v.y-.5)));
      gl_FragColor=vec4(.8,.92,1.,a*fade);}`
  }))
  trail.position.x=-4
  streak.add(trail)
  const point=new T.Mesh(round,new T.MeshBasicMaterial({color:0xfff5dd,transparent:true,fog:false}))
  point.scale.setScalar(.105)
  streak.add(point)
  streak.visible=false
  let due=-1,started=-10,side=1,altitude=0,forced=false
  const visit=(t:number,reserved=false)=>{
    const {h,w}=conditions(t)
    const dark=(h>=19.5||h<=4.5)&&w==='clear'
    if(!dark)due=-1
    else if(due<0)due=t+6+Math.random()*6
    if(streak.visible){
      const u=(t-started)/1.88
      if(u>=1){streak.visible=false;available=Math.max(available,t+3)}
      else{
        streak.position.set(side*(u-.5)*26,altitude-u*9,-47)
        const fade=Math.sin(Math.PI*u)**.65
        trail.material.uniforms.fade.value=fade
        point.material.opacity=fade
        return true
      }
    }
    if(forced||dark&&t>=due&&!active&&!reserved){
      forced=false
      streak.visible=true
      started=t
      side=Math.random()<.5?1:-1
      altitude=16+Math.random()*10
      streak.rotation.z=-.334*side
      streak.scale.x=side
      streak.position.set(-13*side,altitude,-47)
      point.material.opacity=trail.material.uniforms.fade.value=0
      due=t+48+Math.random()*54
      remember('밤바다 위 별똥별',.83,'rare')
      return true
    }
    if(!active&&reserved&&!lanes.some(l=>l.waiting()))return false
    lanes.forEach(play=>play(t))
    return active
  }
  const order={boat:0,air:1,sea:2}
  return Object.assign(visit,{
    // Test panel: one scene at a time, so the others step aside.
    cue:(type:'boat'|'air'|'sea',k:number,from?:number)=>{lanes.forEach(l=>l.stop());streak.visible=false;lanes[order[type]].cue(k,from)},
    meteor:()=>{lanes.forEach(l=>l.stop());forced=true}
  })
}

