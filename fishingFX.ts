import * as T from 'three'
import {box} from './model'

// The grip stays rigid; successive sections contribute more of the tip deflection.
export function pole(rod:T.Group){
  const shaft=Array.from({length:10},(_,i)=>{
    const r=.023-.00115*i
    return box(rod,i===9?0xf75938:i===8?0xffde8e:0x27394d,r,.091,r,0,0,0)
  })
  const tip=new T.Vector3()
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
  return (load:number,side:number,darkness:number)=>{
    tip.set(0,-.30,0)
    for(const [i,part] of shaft.entries()){
      const u=(i+.5)/shaft.length
      part.rotation.set(-load*u*u,0,side*u*u,'ZXY')
      const segment=new T.Vector3(0,.085,0).applyQuaternion(part.quaternion)
      part.position.copy(tip).addScaledVector(segment,.5)
      tip.add(segment)
    }
    const strength=T.MathUtils.smoothstep(darkness,.21,.76)
    lamp.visible=strength>.001
    lamp.position.copy(tip)
    lamp.material.opacity=strength
    halo.material.opacity=strength*.64
    return rod.localToWorld(tip)
  }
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
