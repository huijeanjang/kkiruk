import * as T from 'three'
type Point=[number,number,number]
const materials=new Map<number,T.MeshLambertMaterial>()
const shapes=new Map<string,T.BufferGeometry>()
function shape(parent:T.Object3D,color:number,key:string,make:()=>T.BufferGeometry,...p:Point){
  if(!materials.has(color)) materials.set(color,new T.MeshLambertMaterial({color,side:T.DoubleSide}))
  if(!shapes.has(key)) shapes.set(key,make())
  const mesh=new T.Mesh(shapes.get(key),materials.get(color))
  mesh.position.set(...p)
  parent.add(mesh)
  return mesh
}
export function box(parent:T.Object3D,color:number,w:number,h:number,d:number,...p:Point){
  const mesh=shape(parent,color,'cube',()=>new T.BoxGeometry(),...p)
  mesh.scale.set(w,h,d)
  return mesh
}
function poly(parent:T.Object3D,color:number,v:Point[],faces:number[][]){
  return shape(parent,color,JSON.stringify([v,faces]),()=>{
    const g=new T.BufferGeometry()
    const vertices=faces.flatMap(f=>f.slice(2).flatMap((k,i)=>[v[f[0]],v[f[i+1]],v[k]])).flat()
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    g.computeVertexNormals()
    return g
  },0,0,0)
}
const white=0xfffef7,ink=0x233448
// Stable across visits; the second and third cohorts use different permutations.
const habits=['watch','retreat','yield','rush','doze','follow','preen'] as const
// young: a first-year chick, mottled brown with a dark bill.
// streak: a red stripe down the left cheek.
export function gull(i:number,young=false,streak=false){
  const coat=young?0xc4b09a:white,dark=young?0x5c4c3e:ink
  const habit=habits[(i+Math.floor(i/12)*2)%7]
  const band=[0x00b6bf,0x8d6ec3,0xf3bc38,0xe64f47,0x5797e3,0x87bc56,0xec8aa1][habits.indexOf(habit)]
  const root=new T.Group()
  // Cross sections along the bird's spine, from tail to bill.
  function hull(parent:T.Group,sections:number[][]){
    const points:Point[]=[],faces:number[][]=[]
    for(const [z,y,w,h] of sections){
      const k=points.length
      points.push([-w,y,z],[-w*.52,y+h,z],[w*.52,y+h,z],[w,y,z],[0,y-h,z])
      if(k)for(let j=0;j<5;j++){
        const a=k+j,b=k+(j+1)%5
        faces.push([a-5,b-5,b,a])
      }
    }
    const n=points.length
    faces.push([0,1,2,3,4],[n-1,n-2,n-3,n-4,n-5])
    return poly(parent,coat,points,faces)
  }
  const body=hull(root,[[-.87,.035,.105,.05],[-.1,0,.265,.195],[.32,0,.205,.158],[.55,.045,.125,.09]])
  body.scale.set(1,1+.07*Math.cos(i*3),1)
  const mantle=young?0x8f7a63:[0xd8e0e7,0xc5ced9,0xeeeae1,0xd3dce1,0xaeb9c6][i%5]
  poly(root,coat,[[-.08,0,-.58],[.08,0,-.58],[.245,.095,-1.16],[-.245,.095,-1.16]],[[0,1,2,3]])
  const head=new T.Group()
  root.add(head)
  head.position.set(0,.063,.345)
  // Where a scarf goes: under the head, moving a little with it.
  const collar=new T.Group()
  root.add(collar)
  hull(head,[[-.08,0,.167,.105],[.176,.035,.151,.128],[.34,.012,.081,.061]])
  if(young){}
  else if(i===7){
    box(head,ink,.316,.06,.264,0,.174,.125)
    box(head,white,.344,.093,.305,0,.238,.116)
    box(head,ink,.288,.019,.13,0,.15,.298)
    box(head,0xffbd35,.057,.066,.02,0,.225,.276)
  }else if(i%11===8){
    box(head,0xe4472d,.28,.072,.24,0,.176,.117)
    box(head,0xe4472d,.18,.056,.154,0,.234,.117)
    box(head,white,.067,.067,.067,0,.288,.117)
  }
  if(!young&&i%13===10)box(head,0x28788c,.317,.054,.116,0,-.038,-.04)
  poly(head,young?0x3b3532:[0xffae14,0xf5931f,0xffc62b][i%3],[[-.075,.045,.305],[.075,.045,.305],[0,-.05,.3],[0,-.024,.63]],[[0,1,3],[1,2,3],[2,0,3]])
  if(streak){
    // Follows the cheek from the crown to the jaw, just behind the eye.
    const at=(z:number,lift=.007):Point[]=>{
      const k=(z+.08)/.256,w=.167-.016*k,y=.035*k,h=.105+.023*k
      return [[w*.52+lift,y+h+lift,z],[w+lift,y,z],[w*.3+lift,y-h*.7-lift,z]]
    }
    poly(head,0xe02f2f,[...at(.095),...at(.143)],[[0,1,4,3],[1,2,5,4]])
  }
  const wings=[-1,1].map(s=>{
    const eye=box(head,0x16171d,.039,.041,.04,s*.119,.062,.22)
    const leg=new T.Group()
    root.add(leg)
    leg.position.set(s*.088,-.105,-.07)
    if(s===1&&!young)box(leg,band,.048,.048,.061,0,0,-.116)
    box(leg,young?0xc99a8c:0xf39321,.026,.026,.23,0,0,-.115)
    box(leg,young?0xd8a99b:0xffa724,.075,.125,.028,0,.04,-.23)
    const arm=new T.Group(),tip=new T.Group()
    root.add(arm)
    arm.scale.x=s
    arm.position.set(s*.105,.082,0)
    arm.add(tip)
    tip.position.x=1.04
    poly(arm,coat,[[0,0,.275],[1.04,0,.225],[1.04,0,-.225],[0,0,-.42]],[[0,1,2,3]])
    poly(tip,mantle,[[0,0,.225],[.79,0,-.096],[.67,0,-.33],[0,0,-.225]],[[0,1,2,3]])
    poly(tip,dark,[[.79,0,-.096],[1.02,0,-.28],[.94,0,-.385],[.67,0,-.33]],[[0,1,2,3]])
    const folded=new T.Group()
    root.add(folded)
    const points:Point[]=[[s*.18,.105,.22],[s*.27,-.046,.02],[s*.207,-.014,-.55],[s*.12,.165,-.15],[s*.123,.147,-.5],[s*.201,.081,-1.035],[s*.148,.151,-.95]]
    poly(folded,mantle,points,[[0,1,3],[3,1,2,4]])
    poly(folded,dark,points,[[4,2,5,6]])
    return {arm,tip,s,leg,folded,eye}
  })
  // effort: 0 glides between lazy beats, 1 flaps hard. reach: one wing (and the leg on its
  // side) stretched out while perched, signed by side. gear: legs lowered for a landing.
  return {root,head,collar,habit,leg:wings[0].leg,flap(t:number,busy:boolean|number,fold=0,standing=false,sleep=0,ruffle=0,hop=0,reach=0,gear=0,stride=0){
    const effort=Math.min(1,Number(busy))
    collar.position.set(0,head.position.y-.085,head.position.z+.065)
    collar.rotation.set(head.rotation.x*.35,head.rotation.y*.4,0,'YXZ')
    const lazy=.26*Math.max(0,Math.sin(t*1.32)-.17)
    const a=lazy+(.46-lazy)*effort
    // While gliding the tips give a little to the air.
    const glide=(1-effort)*(lazy<.01?1:0)
    for(const w of wings){
      const {arm,tip,s,leg,folded,eye}=w
      const k=Math.sign(reach)===s?Math.abs(reach):0
      const own=fold*(1-.8*k)
      eye.scale.y=.041*(1-.87*sleep)
      const down=standing||gear>.05
      leg.visible=down||fold<.86
      leg.rotation.x=-.12-(standing?fold*1.45:gear*1.3)
      leg.position.y=-.158+fold*.053
      leg.scale.set(1,down?1:.52,down?1:1.65)
      arm.visible=own<.96
      folded.visible=own>.82
      folded.rotation.z=s*.14*ruffle
      folded.position.y=.022*Math.abs(ruffle)
      leg.rotation.x+=hop*(.52+s*.21)+k*.75+s*stride*.45
      arm.scale.x=s*(1-own*.93)
      arm.rotation.y=s*own*1.22+s*k*.35
      arm.rotation.z=s*(.14+a*Math.sin(t*9)+.05*glide*Math.sin(t*.9))*(1-own)-s*k*.62
      tip.rotation.z=(-.255+a*.64*Math.sin(t*9-.78)+.06*glide*Math.sin(t*7.3))*(1-own)-k*.3
    }
  }}
}
export function snack(){
  const stick=new T.Group()
  box(stick,0xff8c21,.11,.62,.105,0,0,0)
  for(let i=-2;i<=2;i++)box(stick,0xffac42,.12,.056,.115,0,i*.114,0).rotation.z=.12
  const bread=new T.Group(),fish=new T.Group()
  box(bread,0xc37a32,.4,.45,.105,0,0,0)
  box(bread,0xffe7ae,.344,.398,.119,0,0,0)
  box(bread,0xd89744,.445,.1,.11,0,.219,0)
  poly(fish,0x86bcd1,[[0,.36,0],[-.11,.07,0],[0,.08,.108],[.11,.07,0],[0,.08,-.108],[0,-.235,0]],[[0,1,2],[0,2,3],[0,3,4],[0,4,1],[5,2,1],[5,3,2],[5,4,3],[5,1,4]])
  poly(fish,0x275773,[[0,-.19,0],[-.13,-.32,0],[.13,-.32,0]],[[0,1,2]])
  box(fish,ink,.045,.041,.15,0,.199,0)
  const group=new T.Group()
  group.add(stick,bread,fish)
  choose(group,0)
  return group
}
export function choose(group:T.Group,k:number){
  group.children.forEach((child,i)=>child.visible=i===k)
}

// Build the two torn slices once, sharing the original crust and crumb colours.
export function bittenBread(){
  return [1,2].map(n=>{
    const slice=new T.Group()
    for(const crust of [true,false]){
      const w=crust?.20:.174, bottom=crust?-.225:-.197, depth=crust?.106:.117
      const outline=new T.Shape()
      outline.moveTo(-w,bottom)
      outline.lineTo(w,bottom)
      const edge=.25-n*.156
      for(let j=0;j<=20;j++){
        const x=w*(1-j/10)
        const y=edge-.042*Math.abs(Math.sin(j*Math.PI/5))+.016*Math.sin(j*.61+n)
        outline.lineTo(x,y)
      }
      outline.closePath()
      const mesh=new T.Mesh(new T.ExtrudeGeometry(outline,{depth,bevelEnabled:false}),
        new T.MeshLambertMaterial({color:crust?0xc37a32:0xffe7ae}))
      mesh.position.set(0,.078*n,-depth/2)
      slice.add(mesh)
    }
    return slice
  })
}
