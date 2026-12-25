import * as T from 'three'
import {box} from '../models/model'

// The grip stays rigid; successive sections contribute more of the tip deflection.
// The golden rod: a slim gilded blank with dark thread at the guides, a turned walnut handle and a
// drilled reel. Metal needs something to reflect, so it gets a small painted sky and sea.
function reflections(){
  const c=document.createElement('canvas')
  c.width=256;c.height=128
  const pen=c.getContext('2d')!,sky=pen.createLinearGradient(0,0,0,128)
  sky.addColorStop(0,'#fffdf4');sky.addColorStop(.3,'#ffe9bd');sky.addColorStop(.47,'#fff8e2')
  sky.addColorStop(.53,'#8f6a35');sky.addColorStop(.72,'#cfa35c');sky.addColorStop(1,'#7d5a2c')
  pen.fillStyle=sky;pen.fillRect(0,0,256,128)
  // Two soft windows of light, so highlights run along the shaft.
  pen.fillStyle='#ffffff'
  pen.fillRect(40,12,26,46);pen.fillRect(170,20,14,38)
  pen.fillStyle='#5a3c1c'
  pen.fillRect(100,0,22,64);pen.fillRect(214,0,16,64)
  const map=new T.CanvasTexture(c)
  map.mapping=T.EquirectangularReflectionMapping
  map.colorSpace=T.SRGBColorSpace
  return map
}
function add(g:T.Object3D,geometry:T.BufferGeometry,material:T.Material,x=0,y=0,z=0){
  const m=new T.Mesh(geometry,material)
  m.position.set(x,y,z)
  g.add(m)
  return m
}
export function goldenParts(){
  const envMap=reflections()
  const metal=(color:number,roughness:number)=>new T.MeshStandardMaterial({color,metalness:1,roughness,envMap})
  const gold=metal(0xffcf63,.24),satin=metal(0xeab552,.4),steel=metal(0x3a3a40,.42)
  const wood=new T.MeshStandardMaterial({color:0x4a2a1a,roughness:.48,envMap,envMapIntensity:.35})
  const thread=new T.MeshStandardMaterial({color:0x2a1712,roughness:.6})
  // Ten lengths of one continuous taper, each centred on its middle; they overlap to hide the bends.
  const wide=(k:number)=>.0118*(1-k/10)**.85+.0026
  const guides=[1,3,5,7,8,9]
  const shaft=Array.from({length:10},(_,i)=>{
    const g=new T.Group(),r=wide(i+.5)
    add(g,new T.CylinderGeometry(wide(i+1),wide(i),.0885,14),gold)
    if(guides.includes(i)){
      // Thread, a thin foot along the shaft and a ring standing clear of it.
      const ring=.0135-.001*i
      add(g,new T.CylinderGeometry(r+.0011,r+.0013,.022,12),thread)
      add(g,new T.CylinderGeometry(r+.0016,r+.0016,.0022,12),satin,0,.0118)
      add(g,new T.CylinderGeometry(r+.0016,r+.0016,.0022,12),satin,0,-.0118)
      add(g,new T.CylinderGeometry(.0012,.0012,.012,6),steel,0,0,r+.005).rotation.x=Math.PI/2
      add(g,new T.TorusGeometry(ring,.0013,8,22),satin,0,0,r+.009+ring).rotation.x=Math.PI/2
    }
    if(i===9)add(g,new T.TorusGeometry(.0052,.0014,8,18),gold,0,.049,0)
    return g
  })
  const turned=(points:[number,number][],material:T.Material)=>new T.Mesh(new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),24),material)
  const grip=new T.Group()
  grip.add(
    // Butt cap, rear grip, reel seat, fore grip and the winding check where the blank comes out.
    turned([[0,-.566],[.016,-.565],[.0225,-.558],[.0235,-.546],[.022,-.54]],gold),
    turned([[.0215,-.541],[.0245,-.52],[.0255,-.49],[.0235,-.455],[.0205,-.43],[.0205,-.424]],wood),
    turned([[.0205,-.425],[.0222,-.423],[.0222,-.416],[.0188,-.413],[.0188,-.352],[.0222,-.349],[.0222,-.342],[.0205,-.34]],satin),
    turned([[.0205,-.341],[.0222,-.325],[.021,-.3],[.0165,-.272],[.0145,-.262]],wood),
    turned([[.0148,-.263],[.0162,-.26],[.0162,-.254],[.0125,-.246],[.0115,-.24]],gold))
  // The reel: a dark cage behind a gilded face drilled along its upper half, on a short foot.
  const reel=new T.Group(),R=.086
  const face=new T.Shape().absarc(0,0,R,0,Math.PI*2,false)
  const hole=(x:number,y:number,r:number)=>face.holes.push(new T.Path().absarc(x,y,r,0,Math.PI*2,true))
  for(let k=0;k<7;k++)hole(.066*Math.cos(k*Math.PI/6),.066*Math.sin(k*Math.PI/6),.0095)
  // A gull in flight is cut out below the hub, with a pale one set into the opening.
  const gull=(s:number)=>{
    const p=new T.Path(),at=(x:number,y:number):[number,number]=>[x*s,-.044+y*s]
    p.moveTo(...at(0,.004))
    p.quadraticCurveTo(...at(.012,.02),...at(.024,.017))
    p.quadraticCurveTo(...at(.036,.014),...at(.045,.001))
    p.quadraticCurveTo(...at(.033,.007),...at(.024,.006))
    p.quadraticCurveTo(...at(.013,.004),...at(.007,-.009))
    p.quadraticCurveTo(...at(0,-.019),...at(-.007,-.009))
    p.quadraticCurveTo(...at(-.013,.004),...at(-.024,.006))
    p.quadraticCurveTo(...at(-.033,.007),...at(-.045,.001))
    p.quadraticCurveTo(...at(-.036,.014),...at(-.024,.017))
    p.quadraticCurveTo(...at(-.012,.02),...at(0,.004))
    return p
  }
  face.holes.push(gull(1.18))
  add(reel,new T.ExtrudeGeometry(new T.Shape(gull(.98).getPoints(6)),{depth:.004,bevelEnabled:false}),new T.MeshStandardMaterial({color:0xfff6e2,roughness:.4}),0,0,.0215)
  add(reel,new T.ExtrudeGeometry(face,{depth:.005,bevelEnabled:true,bevelSize:.0015,bevelThickness:.0015,bevelSegments:2,curveSegments:40}),satin,0,0,.021)
  add(reel,new T.CylinderGeometry(R-.008,R-.008,.036,36),steel).rotation.x=Math.PI/2
  add(reel,new T.TorusGeometry(R+.001,.0045,10,48),gold,0,0,.024)
  add(reel,new T.TorusGeometry(R+.001,.0045,10,48),gold,0,0,-.02)
  add(reel,new T.CylinderGeometry(.017,.019,.008,24),gold,0,0,.031).rotation.x=Math.PI/2
  add(reel,new T.CylinderGeometry(.007,.007,.004,6),steel,0,0,.036).rotation.x=Math.PI/2
  // A slim crank across the face with a turned wooden knob.
  const arm=add(reel,new T.CapsuleGeometry(.0055,.07,4,10),gold,0,.035,.036)
  arm.scale.z=.6
  const knob=turned([[0,.04],[.007,.039],[.0105,.034],[.01,.024],[.0065,.012],[.0075,.004],[.0075,0]],wood)
  knob.rotation.x=Math.PI/2
  knob.position.set(0,.072,.036)
  reel.add(knob)
  const shiny=[gold,satin,steel]
  return {shaft,grip,reel,dim(darkness:number){for(const m of shiny)m.envMapIntensity=1.15-.8*darkness}}
}
// The whole rod in one piece and unbent, for the moment it is handed over.
export function goldenRod(){
  const {shaft,grip,reel}=goldenParts(),g=new T.Group()
  shaft.forEach((part,i)=>part.position.y=-.3+(i+.5)*.085)
  reel.position.set(-.03,-.37,.045)
  reel.scale.setScalar(.68)
  g.add(...shaft,grip,reel)
  return g
}
export function pole(rod:T.Group){
  const shaft=Array.from({length:10},(_,i)=>{
    const r=.023-.00115*i
    return box(rod,i===9?0xf75938:i===8?0xffde8e:0x27394d,r,.091,r,0,0,0)
  })
  const tip=new T.Vector3(),fancy=goldenParts()
  let golden=false
  for(const g of [...fancy.shaft,fancy.grip]){g.visible=false;rod.add(g)}
  const lamp=new T.Mesh(new T.SphereGeometry(.011,10,8),new T.MeshBasicMaterial({color:0xfff6ab,transparent:true}))
  const texture=document.createElement('canvas')
  texture.width=texture.height=64
  const pen=texture.getContext('2d')!,fade=pen.createRadialGradient(32,32,0,32,32,32)
  fade.addColorStop(0,'#fffbe1');fade.addColorStop(.23,'#ffce62b0');fade.addColorStop(1,'#ffb44000')
  pen.fillStyle=fade;pen.fillRect(0,0,64,64)
  const halo=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(texture),blending:T.AdditiveBlending,depthWrite:false}))
  halo.scale.setScalar(.084)
  lamp.add(halo)
  rod.add(lamp)
  // A gleam that runs up the golden rod now and then.
  const gleam=new T.Sprite(new T.SpriteMaterial({map:halo.material.map,blending:T.AdditiveBlending,depthWrite:false,transparent:true}))
  gleam.visible=false
  rod.add(gleam)
  return Object.assign((load:number,side:number,darkness:number,time:number)=>{
    tip.set(0,-.30,0)
    for(const [i,part] of shaft.entries()){
      const u=(i+.5)/shaft.length
      part.rotation.set(-load*u*u,0,side*u*u,'ZXY')
      const segment=new T.Vector3(0,.085,0).applyQuaternion(part.quaternion)
      part.position.copy(tip).addScaledVector(segment,.5)
      fancy.shaft[i].position.copy(part.position)
      fancy.shaft[i].quaternion.copy(part.quaternion)
      tip.add(segment)
    }
    if(golden)fancy.dim(darkness)
    const run=time%7/1.1
    gleam.visible=golden&&run<1
    if(gleam.visible){
      const at=fancy.shaft[Math.min(9,Math.floor(run*10))]
      gleam.position.set(0,(run*10%1-.5)*.085,.012).applyQuaternion(at.quaternion).add(at.position)
      gleam.scale.setScalar(.04*Math.sin(Math.PI*run)+.001)
    }
    const strength=T.MathUtils.smoothstep(darkness,.21,.76)
    lamp.visible=strength>.001
    lamp.position.copy(tip)
    lamp.material.opacity=strength
    halo.material.opacity=strength*.64
    return rod.localToWorld(tip)
  },{reel:fancy.reel,gild(on:boolean){
    golden=on
    for(const part of shaft)part.visible=!on
    for(const g of [...fancy.shaft,fancy.grip])g.visible=on
  }})
}

export function spray(scene:T.Scene){
  const droplets=new T.InstancedMesh(new T.OctahedronGeometry(.058),new T.MeshBasicMaterial({color:0xe9fcff,transparent:true,opacity:.9,depthWrite:false}),64)
  droplets.frustumCulled=false
  const marker=new T.Object3D()
  const drops=Array.from({length:droplets.count},()=>({p:new T.Vector3(),v:new T.Vector3(),life:0}))
  const rings=Array.from({length:7},()=>{
    const mesh=new T.Mesh(new T.RingGeometry(.93,1,36),new T.MeshBasicMaterial({color:0xe2fcff,transparent:true,depthWrite:false}))
    mesh.rotation.x=-Math.PI/2
    mesh.visible=false
    scene.add(mesh)
    return {mesh,age:5,force:0}
  })
  scene.add(droplets)
  let tail=0,ring=0
  function splash(p:T.Vector3,force:number){
    const wave=rings[ring++%rings.length]
    wave.age=0
    wave.force=force
    wave.mesh.position.set(p.x,.036,p.z)
    for(let i=0;i<Math.round(18*force);i++){
      const d=drops[tail++%drops.length],a=i*2.4,s=(.75+Math.random()*1.35)*force
      d.p.set(p.x,.075,p.z)
      d.v.set(s*Math.sin(a),(1.45+Math.random()*3.15)*Math.sqrt(force),s*Math.cos(a))
      d.life=.8
    }
  }
  function update(dt:number,on:boolean){
    let count=0
    for(const d of drops){
      if(!on)d.life=0
      if(d.life<=0)continue
      d.life-=dt
      d.v.y-=12*dt
      d.p.addScaledVector(d.v,dt)
      if(d.p.y<0){d.life=0;continue}
      marker.position.copy(d.p)
      marker.scale.set(.8,1.15+Math.abs(d.v.y)*.28,.8)
      marker.rotation.z=-.2*d.v.x
      marker.updateMatrix()
      droplets.setMatrixAt(count++,marker.matrix)
    }
    droplets.visible=count>0
    droplets.count=count
    if(count)droplets.instanceMatrix.needsUpdate=true
    for(const w of rings){
      w.age=on?w.age+dt:5
      w.mesh.visible=w.age<1
      if(!w.mesh.visible)continue
      w.mesh.scale.setScalar(.16+(1-(1-w.age)**2)*1.52*w.force)
      w.mesh.material.opacity=(1-w.age)*.9
    }
  }
  return {splash,update}
}
