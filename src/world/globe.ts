import * as T from 'three'
import {box} from '../models/model'

// The snow globe: a small lighthouse and a gull under glass, found only in the Christmas present.
// It stands on a little shelf inside the rail until it is put away; a tap shakes it, which brings
// snow to the sea for a little while.
const lambert=(color:number)=>new T.MeshLambertMaterial({color,flatShading:true})
let original:T.Group|undefined
const count=34
export function snowGlobe(){
  if(original)return original.clone()
  const g=new T.Group(),inside=new T.Group()
  const cylinder=(parent:T.Object3D,color:number,top:number,bottom:number,h:number,y:number,x=0,z=0,sides=14)=>{
    const m=new T.Mesh(new T.CylinderGeometry(top,bottom,h,sides),lambert(color))
    m.position.set(x,y,z)
    parent.add(m)
    return m
  }
  cylinder(g,0x7a4a2c,.135,.165,.075,-.165)
  cylinder(g,0xe0b04a,.139,.139,.016,-.122)
  g.add(inside)
  // Snowy ground, a striped lighthouse and one gull looking up at it.
  const ground=new T.Mesh(new T.SphereGeometry(.15,14,6,0,Math.PI*2,0,Math.PI/2),lambert(0xffffff))
  ground.scale.y=.3
  ground.position.y=-.105
  inside.add(ground)
  for(let j=0;j<4;j++)cylinder(inside,j%2?0xffffff:0xe5493f,.031-j*.003,.034-j*.003,.036,-.045+j*.036,.045,-.02,10)
  const lamp:T.Mesh=cylinder(inside,0xffe08a,.017,.017,.026,.094,.045,-.02,8)
  lamp.name='lamp'
  lamp.material=new T.MeshBasicMaterial({color:0xffe08a})
  cylinder(inside,0xe5493f,.002,.028,.026,.12,.045,-.02,8)
  const gull=new T.Group()
  gull.position.set(-.05,-.043,.045)
  box(gull,0xffffff,.062,.034,.036,0,0,0)
  box(gull,0x9fb0bd,.045,.012,.04,.012,.018,0)
  box(gull,0xffffff,.028,.03,.028,-.03,.028,0)
  box(gull,0xf5a623,.02,.009,.01,-.052,.026,0)
  for(const s of [-1,1])box(gull,0x193048,.006,.007,.004,-.036,.033,s*.0145)
  inside.add(gull)
  const flakes=new T.Group()
  flakes.name='flakes'
  const flake=new T.OctahedronGeometry(.0062),white=new T.MeshBasicMaterial({color:0xffffff})
  for(let j=0;j<count;j++)flakes.add(new T.Mesh(flake,white))
  g.add(flakes)
  const glass=new T.Mesh(new T.SphereGeometry(.175,18,12),new T.MeshPhongMaterial({color:0xcdeeff,transparent:true,opacity:.24,shininess:90,specular:0xffffff,depthWrite:false}))
  glass.position.y=.025
  glass.renderOrder=3
  g.add(glass)
  swirl(g,99)
  original=g
  return g.clone()
}
// The shelf. home is out of the gulls' way: below their feet, beside the fishbowl.
const home=new T.Vector3(.16,1.69,-3.72)
export function globeShelf(scene:T.Scene,camera:T.Camera){
  const g=new T.Group(),ball=snowGlobe()
  box(g,0xb98352,.4,.035,.3,0,-.2,.0)
  for(const s of [-1,1])box(g,0x8d5b36,.03,.2,.05,s*.15,-.11,-.14)
  g.add(ball)
  g.position.copy(home)
  g.visible=false
  scene.add(g)
  // The lamp of the little lighthouse comes on after dark.
  const lamp=ball.getObjectByName('lamp') as T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=32
  const pen=canvas.getContext('2d')!,fade=pen.createRadialGradient(16,16,0,16,16,16)
  fade.addColorStop(0,'#fff3c0');fade.addColorStop(.3,'#ffd98070');fade.addColorStop(1,'#ffd98000')
  pen.fillStyle=fade;pen.fillRect(0,0,32,32)
  const glow=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(canvas),blending:T.AdditiveBlending,depthWrite:false,fog:false}))
  glow.position.set(.045,.094,.03)
  glow.scale.setScalar(.24)
  ball.add(glow)
  const unlit=new T.Color(0xb9a25e),lit=new T.Color(0xfff0b0)
  let shaken=-100,since=-100
  return {
    shake(t:number){shaken=t},
    get since(){return since},
    get on(){return g.visible},
    at:()=>g.getWorldPosition(new T.Vector3()),
    hit(x:number,y:number,width:number,height:number){
      if(!g.visible)return false
      const c=g.getWorldPosition(new T.Vector3()).project(camera)
      return c.z<1&&Math.hypot(x-(1+c.x)*width/2,y-(1-c.y)*height/2)<Math.max(26,height*.05)
    },
    update(t:number,out:boolean){
      if(out&&!g.visible)since=t
      g.visible=out
      if(!out)return
      g.scale.setScalar(.6+.4*T.MathUtils.smoothstep(t-since,0,.25))
      // Lifted, shaken, set down again; the flakes inside keep falling for a while.
      const u=t-shaken,up=T.MathUtils.smoothstep(u,0,.2)*(1-T.MathUtils.smoothstep(u,.85,1.15))
      ball.position.set(.05*up*Math.sin(u*27),.2*up,0)
      ball.rotation.z=.34*up*Math.sin(u*27+.6)
      swirl(ball,u)
      const dark:number=scene.userData.darkness??0
      lamp.material.color.copy(unlit).lerp(lit,dark)
      glow.material.opacity=dark*(.8+.1*Math.sin(t*1.3))
    }
  }
}
const noise=(j:number,k:number)=>{const v=Math.sin(j*127.1+k*311.7)*43758.5;return v-Math.floor(v)}
// u: seconds since the last shake. The flakes whirl up, then settle on the ground.
export function swirl(g:T.Object3D,u:number){
  g.getObjectByName('flakes')?.children.forEach((f,j)=>{
    const seed=noise(j,1),a=noise(j,2)*6.28+u*(1.1+seed)*Math.exp(-u*.12),r=.13*Math.sqrt(.06+.94*noise(j,3))
    const floor=-.062-.045*(r/.14)**2,up=T.MathUtils.smoothstep(u,0,.5)
    const y=Math.max(floor,floor+up*(.05+.17*seed)-Math.max(0,u-1.5)*.017*(.7+.6*seed))
    const wide=Math.min(r,Math.sqrt(Math.max(0,.155**2-(y-.025)**2)))
    f.position.set(Math.cos(a)*wide,y,Math.sin(a)*wide)
  })
}
