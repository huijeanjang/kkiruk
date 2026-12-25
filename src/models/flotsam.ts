import * as T from 'three'
import {box} from './model'

// Models of the flotsam and oddities in the fishing bag, facing +z and standing on their base.
// The life ring, keyboard and treasure chest are still built in catch.ts.
const navy=0x193048,cream=0xfff8de,yellow=0xffbc38
const paints=new Map<string,T.MeshLambertMaterial>()
function paint(color:number,opacity=1){
  const key=color+'/'+opacity
  if(!paints.has(key))paints.set(key,new T.MeshLambertMaterial({color,flatShading:true,side:T.DoubleSide,transparent:opacity<1,opacity,depthWrite:opacity===1}))
  return paints.get(key)!
}
function add(g:T.Object3D,geometry:T.BufferGeometry,color:number,x=0,y=0,z=0,opacity=1){
  const m=new T.Mesh(geometry,paint(color,opacity))
  m.position.set(x,y,z)
  if(opacity<1)m.renderOrder=2
  g.add(m)
  return m
}
// Turned on a lathe: [radius,height] from the bottom up.
const turned=(points:number[][],sides=14)=>new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),sides)
const tube=(top:number,bottom:number,h:number,sides=12)=>new T.CylinderGeometry(top,bottom,h,sides)
const ball=(r:number)=>new T.SphereGeometry(r,10,7)
// A flat outline given some thickness, centred on z=0.
function slab(points:number[][],thick:number,bevel=0){
  const g=new T.ExtrudeGeometry(new T.Shape(points.map(([x,y])=>new T.Vector2(x,y))),{depth:thick,bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,bevelSegments:1})
  return g.translate(0,0,-thick/2)
}
// A round bar from one point to another.
function rail(g:T.Object3D,color:number,a:number[],b:number[],r:number,end=r){
  const from=new T.Vector3(...a),to=new T.Vector3(...b),way=to.clone().sub(from)
  const m=add(g,tube(end,r,way.length(),6),color)
  m.position.copy(from).addScaledVector(way,.5)
  m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),way.normalize())
  return m
}
const shade=(c:number,k:number)=>new T.Color(c).lerp(new T.Color(k<0?0:0xffffff),Math.abs(k)).getHex()

const made:Record<string,(g:T.Group,c:number)=>void>={
  boot:(g,c)=>{
    // Rubber boot: a round shaft, a full toe and a heel.
    const shaft=add(g,turned([[.125,-.24],[.128,-.1],[.135,.1],[.15,.33]]),c,-.08)
    shaft.scale.z=.86
    const hollow=add(g,new T.CircleGeometry(.143,14),shade(c,-.55),-.08,.322)
    hollow.rotation.x=-Math.PI/2
    hollow.scale.y=.86
    const lip=add(g,new T.TorusGeometry(.148,.017,6,14),shade(c,.35),-.08,.33)
    lip.rotation.x=Math.PI/2
    lip.scale.y=.86
    const foot=add(g,ball(1),c,.085,-.19)
    foot.scale.set(.215,.115,.122)
    const sole=(x:number,r:number,sx:number)=>{const m=add(g,tube(r,r,.055,14),navy,x,-.29);m.scale.x=sx;return m}
    sole(.08,.128,1.72)
    sole(-.1,.122,1)
    box(g,shade(c,.35),.02,.09,.05,-.215,.24,0)
  },
  can:(g,c)=>{
    // Soda gone flat: dented in the middle, its ring pulled up.
    const metal=0xcfd8dc
    add(g,turned([[0,-.25],[.125,-.25],[.155,-.215],[.155,-.05],[.138,.02],[.155,.09],[.155,.205],[.125,.245]],16),c)
    add(g,turned([[.126,-.252],[.157,-.217]],16),metal)
    add(g,turned([[.157,.205],[.127,.247],[.127,.258],[.112,.258],[.108,.24],[0,.24]],16),metal)
    add(g,turned([[.157,-.17],[.157,-.145]],16),cream)
    add(g,turned([[.157,.13],[.157,.155]],16),cream)
    const hole=add(g,new T.CircleGeometry(.036,10),navy,0,.243,.052)
    hole.rotation.x=-Math.PI/2
    const pull=add(g,new T.TorusGeometry(.03,.009,5,10),metal,0,.27,-.01)
    pull.rotation.x=-.9
    // Three bubbles on the front, the last ones it had.
    for(const [x,y,r] of [[-.045,-.085,.028],[.03,-.055,.019],[.06,-.105,.013]])add(g,ball(r),cream,x,y,Math.sqrt(.15**2-x*x)).scale.z=.35
  },
  bottle:(g,c)=>{
    // A rolled letter shows through the glass.
    const letter=add(g,tube(.05,.05,.27,10),0xfff3d2,0,-.055)
    letter.rotation.z=.2
    const tie=add(g,tube(.054,.054,.03,10),0xe5493f,0,-.055)
    tie.rotation.z=.2
    add(g,turned([[0,-.24],[.135,-.24],[.15,-.215],[.15,.07],[.125,.15],[.06,.215],[.055,.33]],14),c,0,0,0,.5)
    add(g,turned([[.057,.3],[.072,.305],[.072,.335],[.057,.34]],12),shade(c,-.12))
    add(g,tube(.056,.046,.11,10),0xc98f56,0,.375)
  },
  cart:(g,c)=>{
    // A shopping cart: open basket, handle, frame, and a single wheel left.
    const dark=shade(c,-.28)
    const corner=(u:number,v:number,s:number)=>[T.MathUtils.lerp(-.27,.33,u)+(1-v)*(u?-.05:.07),T.MathUtils.lerp(-.06,.24+.0*u,v),s*T.MathUtils.lerp(.13,.18,v)]
    for(const v of [0,.36,.7,1]){
      const r=v===1?.014:.008
      for(const s of [-1,1])rail(g,c,corner(0,v,s),corner(1,v,s),r)
      for(const u of [0,1])rail(g,c,corner(u,v,-1),corner(u,v,1),r)
    }
    for(const s of [-1,1])for(let j=0;j<=6;j++)rail(g,c,corner(j/6,0,s),corner(j/6,1,s),.007)
    for(const u of [0,1])for(let j=1;j<4;j++)rail(g,c,corner(u,0,j/2-1),corner(u,1,j/2-1),.007)
    for(let j=1;j<6;j++)rail(g,c,corner(j/6,0,-1),corner(j/6,0,1),.007)
    for(const s of [-1,1]){
      rail(g,dark,[-.27,.24,s*.17],[-.37,.32,s*.17],.013)
      rail(g,dark,[-.2,-.06,s*.13],[-.24,-.24,s*.14],.014)
      rail(g,dark,[-.24,-.24,s*.14],[.27,-.24,s*.14],.014)
      rail(g,dark,[.27,-.24,s*.14],[.2,-.06,s*.13],.014)
    }
    rail(g,0xe5493f,[-.37,.32,-.19],[-.37,.32,.19],.024)
    const wheel=add(g,tube(.055,.055,.035,12),navy,.27,-.29,.14)
    wheel.rotation.x=Math.PI/2
    const hub=add(g,tube(.02,.02,.04,8),cream,.27,-.29,.14)
    hub.rotation.x=Math.PI/2
  },
  duck:(g,c)=>{
    const body=add(g,turned([[0,-.3],[.17,-.29],[.27,-.2],[.285,-.1],[.21,.0],[0,.045]],14),c)
    body.scale.z=.8
    // A tail tipped up, wings folded at the sides.
    const tail=add(g,new T.ConeGeometry(.1,.22,8),c,-.27,-.035)
    tail.rotation.z=.95
    tail.scale.z=.8
    add(g,ball(.165),c,.105,.14)
    for(const s of [-1,1]){
      const wing=add(g,ball(1),shade(c,-.1),-.05,-.105,s*.212)
      wing.scale.set(.145,.085,.04)
      wing.rotation.z=-.2
      add(g,ball(.024),navy,.185,.18,s*.125)
    }
    for(const [y,h,w] of [[.115,.022,.12],[.082,.016,.09]]){
      const bill=add(g,ball(1),y>.1?0xff7a22:0xe8641a,.272,y)
      bill.scale.set(w,h,.075)
    }
  },
  sandal:(g,c)=>{
    // A flip-flop seen from above, sole down on -z.
    const outline=Array.from({length:22},(_,j)=>{
      const a=j*Math.PI/11,y=Math.cos(a),x=Math.sin(a)
      return [x*(.135+.028*y-.03*(1-y*y)*(x>0?1:.2)),y*.34]
    })
    add(g,slab(outline,.035),shade(c,-.22),0,0,-.035)
    add(g,slab(outline.map(([x,y])=>[x*.97,y*.985]),.03),c)
    add(g,slab(outline.map(([x,y])=>[x*.72,y*.82]),.004),shade(c,.3),0,0,.016)
    for(const s of [-1,1]){
      const strap=new T.TubeGeometry(new T.QuadraticBezierCurve3(new T.Vector3(0,.18,.015),new T.Vector3(s*.06,.1,.15),new T.Vector3(s*.125,-.07,.005)),8,.019,6)
      add(g,strap,cream)
    }
    add(g,ball(.026),0xffd23f,0,.18,.03)
  },
  save:(g,c)=>{
    // A yellow waterproof disposable camera: lens, viewfinder, flash and shutter button.
    add(g,slab([[-.28,-.17],[-.3,-.15],[-.3,.13],[-.26,.17],[.26,.17],[.3,.13],[.3,-.15],[.28,-.17]],.13,.014),c)
    box(g,0x2b7fb5,.612,.075,.162,0,-.105,0)
    for(const [r,h,z,color] of [[.135,.06,.09,navy],[.108,.05,.125,0x41566a],[.078,.04,.14,0x5f8fb0]]){
      const m=add(g,tube(r,r,h,16),color,.07,.0,z)
      m.rotation.x=Math.PI/2
    }
    add(g,ball(.018),0xffffff,.045,.03,.16)
    box(g,0xe9f4f7,.12,.07,.03,-.19,.095,.075)
    box(g,navy,.09,.06,.03,.215,.115,.075)
    add(g,tube(.04,.04,.05,10),0xe34434,-.18,.2)
    const dial=add(g,tube(.05,.05,.03,10),navy,.2,.195)
    dial.scale.z=.9
    // The wrist cord.
    add(g,new T.TorusGeometry(.055,.009,5,12),0x2b7fb5,-.345,.07)
  },
  crown:(g,c)=>{
    // Worn by gulls too: a band with five points all the way round.
    const n=20,r=.29,low=-.197
    add(g,turned([[r-.01,low],[r+.018,low],[r+.018,low+.055],[r-.01,low+.055]],20),shade(c,-.14))
    const p:number[]=[]
    for(let j=0;j<n;j++){
      const at=(k:number)=>{const a=k*2*Math.PI/n,h=k%4===2?.2:k%4===0?-.03:.05,q=r+.022*(h+.2);return [[Math.sin(a)*r,low+.03,Math.cos(a)*r],[Math.sin(a)*q,h,Math.cos(a)*q]]}
      const [a,b]=at(j),[d,e]=at(j+1)
      p.push(...a,...d,...b,...d,...e,...b)
    }
    const wall=new T.BufferGeometry()
    wall.setAttribute('position',new T.Float32BufferAttribute(p,3))
    wall.computeVertexNormals()
    add(g,wall,c)
    for(let j=0;j<5;j++){
      const a=(j*4+2)*2*Math.PI/n
      add(g,ball(.036),cream,Math.sin(a)*(r+.01),.215,Math.cos(a)*(r+.01))
      const gem=add(g,new T.OctahedronGeometry(.045),j%2?0x3aa8d8:0xf64647,Math.sin(a)*(r+.012),-.075,Math.cos(a)*(r+.012))
      gem.rotation.y=a
      gem.scale.z=.6
    }
  },
  portal:(g,c)=>{
    add(g,new T.TorusGeometry(.275,.05,6,20),c)
    add(g,new T.TorusGeometry(.232,.018,5,20),0xc9b8ff,0,0,.02)
    add(g,new T.CircleGeometry(.24,20),0x2d1c78,0,0,-.012)
    // Arms of light winding into the middle.
    for(let k=0;k<4;k++){
      const line=(j:number,w:number)=>{const u=j/9,a=k*Math.PI/2+u*2.5,r=.225*(1-u)+.012;return [Math.cos(a+w)*r,Math.sin(a+w)*r]}
      const outline=[...Array.from({length:10},(_,j)=>line(j,0)),...Array.from({length:10},(_,j)=>line(9-j,.42*(9-j<9?1:.2)))]
      add(g,slab(outline,.01),k%2?0x59c8f0:0x9a7bff,0,0,k%2?.004:0)
    }
    add(g,ball(.035),0xfff3b8,0,0,.012)
    for(let j=0;j<6;j++){
      const a=j*Math.PI/3+.3
      add(g,new T.OctahedronGeometry(j%2?.026:.036),yellow,Math.cos(a)*.35,Math.sin(a)*.35,.02)
    }
  },
  stick:(g,c)=>{
    // An arcade stick: the lever leans over in its collar.
    add(g,slab([[-.31,-.27],[.31,-.27],[.31,-.12],[.27,-.08],[-.27,-.08],[-.31,-.12]],.3,.012),navy)
    box(g,0x2f7fb5,.645,.035,.33,0,-.215,0)
    const lever=new T.Group()
    lever.name='lever'
    lever.position.set(-.1,-.08,0)
    add(lever,tube(.022,.026,.28,8),0xd5dde0,0,.14)
    add(lever,ball(.098),c,0,.32)
    g.add(lever)
    add(g,turned([[.085,-.07],[.06,-.035],[.03,-.025]],12),0x41566a,-.1)
    for(const [x,z,color] of [[.1,.05,c],[.2,-.03,yellow],[.11,-.09,0x48ac71]])add(g,tube(.04,.043,.035,10),color,x,-.055,z)
  },
  ticket:(g,c)=>{
    // Admit one gull: notched ends, a stub behind a dotted line.
    const notch=(x:number,s:number)=>[-1,0,1].map(k=>[x-s*.055*Math.cos(k*Math.PI/2),s*-.055*k])
    const outline=[[-.39,-.18],[.39,-.18],...notch(.39,1).reverse(),[.39,.18],[-.39,.18],...notch(-.39,-1).reverse()]
    add(g,slab(outline,.026),c)
    const red=0xe5493f,z=.0165
    for(const y of [-.145,.145])box(g,red,.4,.014,.004,-.115,y,z)
    for(let j=0;j<7;j++)box(g,shade(c,-.4),.012,.026,.006,.16,-.15+j*.05,z)
    // The gull printed on it, a line of text below, bars on the stub.
    for(const s of [-1,1]){
      box(g,navy,.07,.022,.006,-.13+s*.029,.055,z).rotation.z=s*.62
      box(g,navy,.085,.022,.006,-.13+s*.092,.058,z).rotation.z=-s*.42
    }
    box(g,navy,.24,.02,.006,-.13,-.045,z)
    box(g,navy,.16,.02,.006,-.13,-.09,z)
    for(const [j,h] of [.02,.01,.026,.012].entries())box(g,navy,.1,h,.006,.255,-.105+j*.036,z)
  },
  anchor:(g,c)=>{
    const dark=shade(c,-.2)
    rail(g,c,[0,-.3,0],[0,.24,0],.042,.032)
    add(g,new T.TorusGeometry(.062,.016,6,12),dark,0,.3)
    rail(g,dark,[-.19,.16,0],[.19,.16,0],.024)
    for(const s of [-1,1]){
      add(g,ball(.034),dark,s*.2,.16)
      // Arms sweep up from the crown to pointed flukes.
      const arm=new T.TubeGeometry(new T.QuadraticBezierCurve3(new T.Vector3(0,-.31,0),new T.Vector3(s*.22,-.31,0),new T.Vector3(s*.285,-.1,0)),8,.036,7)
      add(g,arm,c)
      add(g,slab([[s*.2,-.115],[s*.3,.02],[s*.365,-.135],[s*.285,-.105]],.07,.004),c)
    }
    add(g,ball(.052),c,0,-.31)
    // A bit of its chain is still on.
    for(let j=0;j<3;j++){
      const link=add(g,new T.TorusGeometry(.034,.011,5,8),0x8796a5,.045+j*.05,.385+.012*j)
      link.rotation.set(j%2?1.2:0,0,-1.2)
      link.scale.y=1.3
    }
  },
  rod:(g,c)=>{
    // The tip stays at (.19,.38): the line it casts on the rail starts there.
    const a=[-.19,-.38,0],b=[.19,.38,0],at=(u:number,off=0)=>[a[0]+(b[0]-a[0])*u+off*.894,a[1]+(b[1]-a[1])*u-off*.447,0]
    rail(g,c,at(.26),b,.021,.008)
    rail(g,0xd9a566,a,at(.27),.032,.028)
    add(g,ball(.036),navy,...(a as [number,number,number]))
    for(const u of [.29,.45,.62,.8,.98]){
      rail(g,navy,at(u-.012),at(u+.012),.023-.012*u)
      if(u>.4){
        const eye=add(g,new T.TorusGeometry(.024-.009*u,.005,4,8),0xd5dde0,...(at(u,.036-.012*u) as [number,number,number]))
        eye.rotation.y=Math.PI/2
      }
    }
    const [x,y]=at(.33,.075),reel=add(g,tube(.062,.062,.07,12),navy,x,y)
    reel.rotation.x=Math.PI/2
    const drum=add(g,tube(.045,.045,.085,12),0xd5dde0,x,y)
    drum.rotation.x=Math.PI/2
    rail(g,navy,at(.33),[x,y,0],.013)
    rail(g,0xd5dde0,[x,y,.05],[x+.055,y-.035,.05],.009)
    add(g,ball(.02),0xe34434,x+.06,y-.038,.06)
    // The line it hooked: its own, looped round and ending in a float.
    const loop=new T.CatmullRomCurve3([[.19,.38,0],[.27,.24,.02],[.23,.05,.05],[.12,.0,.06],[.1,.1,.03],[.2,.1,-.03],[.27,-.04,0],[.25,-.17,0]].map(p=>new T.Vector3(...p)))
    add(g,new T.TubeGeometry(loop,30,.0055,4),0xf6f3e6)
    add(g,ball(.042),0xe34434,.25,-.21)
    add(g,turned([[.0,-.25],[.03,-.24],[.043,-.215]],10),cream,.25)
  },
  present:(g,c)=>{
    // The lid lifts on its back edge like the chest's, so opening works the same way.
    const green=0x1f7a5a,ribbon=0xffd45c
    box(g,c,.6,.31,.46,0,-.11,0)
    box(g,shade(c,-.45),.54,.012,.4,0,.047,0)
    box(g,ribbon,.105,.316,.47,0,-.109,0)
    box(g,ribbon,.61,.316,.095,0,-.109,0)
    for(const [x,y] of [[-.19,-.05],[-.19,-.2],[.19,-.05],[.19,-.2]])add(g,new T.OctahedronGeometry(.03),cream,x,y,.232).scale.z=.2
    const lid=new T.Group()
    lid.name='lid'
    lid.position.set(0,.045,-.23)
    g.add(lid)
    box(lid,shade(c,-.1),.65,.095,.51,0,.05,.23)
    box(lid,ribbon,.11,.101,.518,0,.05,.23)
    box(lid,ribbon,.658,.101,.1,0,.05,.23)
    for(const s of [-1,1]){
      const bow=add(lid,new T.TorusGeometry(.075,.026,6,12),ribbon,s*.088,.155,.23)
      bow.scale.set(1.15,.72,1.5)
      bow.rotation.z=s*.45
      const end=box(lid,ribbon,.055,.15,.02,s*.07,.108,.31)
      end.rotation.set(-1.25,0,s*.5)
    }
    add(lid,ball(.042),ribbon,0,.135,.23)
    // A sprig of holly tucked under the bow.
    for(const s of [-1,1]){const leaf=add(lid,ball(1),green,.05+s*.045,.125,.31);leaf.scale.set(.055,.016,.026);leaf.rotation.y=s*.6}
    add(lid,ball(.02),0xf4f0e0,.05,.14,.325)
  }
}
// The rod as it stands on the rail: clamped at the foot, jointed so that it can bend.
export function railRod(){
  const g=new T.Group(),lean=new T.Group(),joints:T.Group[]=[]
  box(g,navy,.13,.1,.2,0,.0,0)
  box(g,0xd5dde0,.05,.05,.24,0,.04,0)
  lean.position.y=.05
  g.add(lean)
  add(lean,tube(.036,.04,.36,10),0xd9a566,0,.16)
  add(lean,ball(.042),navy,0,-.03)
  const drum=new T.Group()
  drum.position.set(0,.3,.085)
  lean.add(drum)
  add(drum,tube(.07,.07,.07,12),navy).rotation.x=Math.PI/2
  add(drum,tube(.05,.05,.085,12),0xd5dde0).rotation.x=Math.PI/2
  rail(drum,0xd5dde0,[0,0,.05],[.07,0,.05],.01)
  add(drum,ball(.022),0xe34434,.075,0,.065)
  let parent:T.Object3D=lean
  const long=.27,count=5
  for(let j=0;j<count;j++){
    const joint=new T.Group()
    joint.position.y=j?long:.33
    parent.add(joint)
    const r=.026-.004*j
    add(joint,tube(r-.004,r,long+.01,8),0x905f49,0,long/2)
    add(joint,tube(r+.004,r+.004,.03,8),navy,0,.01)
    const eye=add(joint,new T.TorusGeometry(.024-.003*j,.005,4,8),0xd5dde0,0,long*.9,.03)
    eye.rotation.x=Math.PI/2
    joints.push(joint)
    parent=joint
  }
  const top=new T.Vector3(0,long,0)
  return {
    g,
    // Tilted out over the water and to one side; bend is spread over the joints.
    lean(side:number,tilt:number,bend:number){
      lean.rotation.set(-tilt*.75,0,-side*tilt*.62)
      joints.forEach((o,j)=>{const k=bend*(.08+.07*j);o.rotation.set(-k*.75,0,-side*k*.62)})
      g.updateMatrixWorld(true)
    },
    crank(angle:number){drum.rotation.z=angle},
    tip:(p:T.Vector3)=>joints[count-1].localToWorld(p.copy(top))
  }
}
// A ball of tangled fishing line.
export function snarl(){
  const g=new T.Group()
  for(let k=0;k<4;k++){
    const loop=new T.CatmullRomCurve3(Array.from({length:12},(_,j)=>{const a=j*Math.PI/6,r=.17+.06*Math.sin(j*2.7+k*1.9);return new T.Vector3(Math.cos(a)*r,Math.sin(a)*r,.05*Math.sin(j*1.7+k))}),true)
    const m=add(g,new T.TubeGeometry(loop,40,.012,4,true),k%2?0xf6f3e6:0x9fd3e8)
    m.rotation.set(k*.8,k*1.1,k*.5)
  }
  return g
}
const cast=new Map<string,T.Group>()
// Null for whatever catch.ts builds itself.
export function thing(type:string,color:number):T.Group|null{
  if(!made[type])return null
  let model=cast.get(type)
  if(!model){
    made[type](model=new T.Group(),color)
    cast.set(type,model)
  }
  return model.clone()
}
