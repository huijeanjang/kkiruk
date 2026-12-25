import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {box,gull} from '../models/model'
import {audio} from '../base/sound'
import {remember} from '../play/travel'
import {conditions,festive} from '../base/settings'
import {innerHeight} from '../base/viewport'

export let railSurface=1.87
const V=T.Vector3,red=0xe03832,cream=0xfff6de,gold=0xffb82e,green=0x08795a,wood=0x8a4826
function group(p:T.Object3D,x=0,y=0,z=0){
  const g=new T.Group()
  p.add(g);g.position.set(x,y,z)
  return g
}
const paint=new Map<number,T.MeshLambertMaterial>()
const sphere=new T.IcosahedronGeometry(1,0),cone=new T.ConeGeometry(1,1,9)
function piece(p:T.Object3D,c:number,x:number,y:number,z:number,r:number,h=r,geo:T.BufferGeometry=sphere){
  if(!paint.has(c))paint.set(c,new T.MeshLambertMaterial({color:c,flatShading:true}))
  const m=new T.Mesh(geo,paint.get(c))
  p.add(m);m.position.set(x,y,z);m.scale.set(r,h,r)
  return m
}
// Bake the static coloured decorations into one draw call, keeping movable parts separate.
function bake(g:T.Group){
  const parts:T.BufferGeometry[]=[]
  g.updateWorldMatrix(true,true)
  const inv=g.matrixWorld.clone().invert()
  g.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    const a=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
    a.deleteAttribute('uv')
    a.applyMatrix4(inv.clone().multiply(o.matrixWorld))
    const c=o.material.color,cols=new Float32Array(a.attributes.position.count*3)
    for(let i=0;i<cols.length;i+=3)c.toArray(cols,i)
    a.setAttribute('color',new T.BufferAttribute(cols,3))
    parts.push(a)
  })
  g.clear()
  if(parts.length)g.add(new T.Mesh(mergeGeometries(parts),new T.MeshLambertMaterial({vertexColors:true,flatShading:true})))
}
// A snug loop around the neck, for a gull's collar: behind the head and close under the chin.
const loop=new T.TubeGeometry(new T.CatmullRomCurve3(
  [[-.1,.05,-.15],[.1,.05,-.15],[.185,.015,-.01],[.125,-.015,.125],[0,-.03,.175],[-.125,-.015,.125],[-.185,.015,-.01]].map(p=>new T.Vector3(...p)),true,'centripetal'),16,.066,6,true)
export function accessory(g:T.Group,n:number){
  if(n===11){
    piece(g,red,0,.105,0,.22,.29,cone)
    piece(g,red,.059,.212,0,.095,.2,cone).rotation.z=-1.09
    piece(g,cream,.17,.225,0,.073)
    piece(g,cream,0,0,0,.245,.079)
  }else if(n===12){
    box(g,red,.32,.046,.094,0,0,0)
    for(const s of [-1,1]){
      box(g,wood,.048,.254,.05,s*.156,.113,0).rotation.z=-s*.39
      box(g,wood,.04,.137,.043,s*.226,.134,0).rotation.z=-s*1.05
      box(g,wood,.037,.12,.042,s*.139,.189,0).rotation.z=s*.32
    }
  }else if(n===13){
    piece(g,red,0,0,0,1,1,loop)
    // Stripes meet edge to edge: overlapping ones flicker between red and cream.
    for(let j=0;j<5;j++)box(g,j%2?cream:red,.092,.05,.045,.11+j*.006,-.1-j*.05,.185-j*.004).rotation.z=.12
    box(g,red,.115,.1,.085,.1,-.035,.165).rotation.z=.35
  }else if(n===14){
    // Bauble hanging from its hook, so it swings from the top.
    box(g,gold,.016,.05,.016,0,-.02,0)
    box(g,gold,.075,.045,.075,0,-.06,0)
    piece(g,0x2f86d6,0,-.17,0,.12)
    piece(g,0x1f6bb0,0,-.17,0,.124,.03)
    piece(g,cream,.05,-.13,.08,.025)
  }else if(n===15){
    // Candy cane lying on its side, crook to the right.
    for(let j=0;j<7;j++)box(g,j%2?cream:red,.045,.046,.046,-.16+j*.045,0,0)
    for(let k=0;k<5;k++){
      const a=-Math.PI/2+k*Math.PI/4
      box(g,k%2?red:cream,.046,.046,.046,.14+.055*Math.cos(a),.055+.055*Math.sin(a),0).rotation.z=a
    }
    box(g,red,.046,.046,.046,.105,.11,0)
  }else if(n===16){
    // Two bells on a red bow, hanging from the top.
    box(g,red,.15,.04,.05,0,-.01,0)
    for(const s of [-1,1])box(g,red,.07,.05,.04,s*.05,.02,0).rotation.z=s*.6
    for(const [x,y] of [[-.065,-.13],[.07,-.15]]){
      box(g,0x2a6a3a,.012,.09,.012,x*.6,(y-.01)/2,0)
      piece(g,0xffc22e,x,y,0,.072)
      box(g,0x5a3a10,.06,.012,.02,x,y-.015,.066)
    }
  }else if(n===17){
    // Five-pointed tree-top star, standing up.
    for(let k=0;k<5;k++){
      const a=k*2*Math.PI/5
      piece(g,0xffd84a,.1*Math.sin(a),.1*Math.cos(a),0,.045,.12,cone).rotation.z=-a
    }
    piece(g,0xffe98a,0,0,0,.075,.075)
  }else if(n===18){
    // Balloon on a string, held at the bill.
    box(g,0xf4f4f4,.008,.9,.008,0,.45,0)
    piece(g,0xff5a6e,0,.93,0,.035,.05,cone)
    piece(g,0xff5a6e,0,1.12,0,.19,.23)
    piece(g,0xffb3bd,-.07,1.2,.11,.04)
  }else if(n===19){
    // A small bow.
    for(const s of [-1,1])piece(g,0xff7fae,s*.07,0,0,.07,.1,cone).rotation.z=s*Math.PI/2
    for(const s of [-1,1])box(g,0xff7fae,.03,.08,.02,s*.03,-.06,0).rotation.z=s*.35
    piece(g,0xe85a92,0,0,0,.035)
  }else if(n===20){
    // Scallop shell: a fan of ridges.
    for(let k=0;k<7;k++){
      const a=(k-3)*.32
      const r=box(g,k%2?0xffc9b5:0xffe2d4,.03,.16,.02,.075*Math.sin(a),.075*Math.cos(a),0)
      r.rotation.z=-a
    }
    box(g,0xffc9b5,.07,.035,.022,0,-.01,0)
  }else if(n===21){
    // Folded paper boat.
    box(g,0xf7f7f2,.3,.045,.1,0,0,0)
    for(const s of [-1,1])box(g,0xf7f7f2,.09,.045,.1,s*.17,.03,0).rotation.z=-s*.6
    piece(g,0xffffff,0,.12,0,.1,.18,new T.ConeGeometry(1,1,3)).rotation.y=Math.PI/2
  }else if(n===22){
    // Lucky pouch for the new year, hanging from its cord.
    box(g,0xffc22e,.012,.06,.012,0,-.02,0)
    piece(g,0xd8283a,0,-.17,0,.12,.13)
    piece(g,0xd8283a,0,-.07,0,.07,.06,cone).rotation.z=Math.PI
    box(g,0xffc22e,.2,.025,.2,0,-.1,0)
    piece(g,0xffc22e,0,-.18,.115,.035)
  }else if(n===23){
    // A cherry twig in blossom.
    box(g,0x6b4026,.34,.025,.025,0,0,0).rotation.z=.1
    box(g,0x6b4026,.12,.02,.02,.06,.05,0).rotation.z=.8
    for(const [x,y] of [[-.12,.03],[.02,.04],[.1,.1],[.14,-.01]]){
      piece(g,0xffc0d6,x,y,0,.045)
      piece(g,0xff8fb5,x,y,.02,.016)
    }
  }else if(n===24){
    // Straw hat with a red band.
    const brim=piece(g,0xe8c46a,0,0,0,.27,.02)
    brim.scale.z=.27
    piece(g,0xe8c46a,0,.07,0,.14,.1)
    box(g,0xd8352f,.26,.03,.26,0,.03,0)
  }else if(n===25){
    // Maple leaf.
    for(let k=0;k<5;k++){
      const a=(k-2)*.62
      const lobe=piece(g,0xe8542a,.08*Math.sin(a),.08*Math.cos(a),0,.06,.12,cone)
      lobe.rotation.z=-a
      lobe.scale.z=.015
    }
    box(g,0x9a3a1a,.015,.09,.015,0,-.05,0)
  }
  bake(g)
}
export function parcel(g:T.Group,sock=false){
  if(sock){
    // Leg, heel and a rounded foot in one piece, with knitted heel and toe.
    const part=(points:number[][],color:number,thick:number)=>{
      const shape=new T.ExtrudeGeometry(new T.Shape(points.map(([x,y])=>new T.Vector2(x,y))),{depth:thick,bevelEnabled:true,bevelSize:.012,bevelThickness:.014,bevelSegments:1})
      const m=new T.Mesh(shape.translate(0,0,-thick/2),new T.MeshLambertMaterial({color,flatShading:true}))
      g.add(m)
    }
    part([[-.095,.02],[-.1,-.24],[-.09,-.315],[-.05,-.355],[.13,-.36],[.21,-.345],[.25,-.29],[.235,-.225],[.18,-.195],[.12,-.185],[.095,-.14],[.095,.02]],red,.1)
    part([[.175,-.358],[.215,-.345],[.255,-.29],[.24,-.222],[.185,-.192],[.165,-.27]],cream,.106)
    part([[-.103,-.235],[-.093,-.317],[-.052,-.358],[-.01,-.36],[-.035,-.27]],cream,.106)
    box(g,cream,.25,.095,.16,0,.04,0)
    for(const y of [-.06,-.13])box(g,green,.222,.026,.136,0,y,0)
    return
  }
  box(g,red,.39,.34,.32,0,0,0)
  box(g,gold,.068,.346,.329,0,0,0)
  box(g,gold,.395,.069,.326,0,0,0)
  for(const s of [-1,1])box(g,cream,.16,.06,.063,.064*s,.207,0).rotation.z=s*.51
}
function wreath(p:T.Group,x:number){
  const g=group(p,x,1.52,.12)
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8
    piece(g,i%2?green:0x145448,.21*Math.cos(a),.21*Math.sin(a),0,.083)
    if(i%3===1)piece(g,red,.21*Math.cos(a),.21*Math.sin(a),.065,.036)
  }
  for(const s of [-1,1]){
    box(g,red,.117,.081,.05,.062*s,.192,.1).rotation.z=s*.3
    box(g,red,.042,.11,.044,.043*s,.139,.089).rotation.z=s*.4
  }
}
function sleigh(scene:T.Object3D){
  const team=group(scene),sled=group(team,-4,0,0)
  box(sled,red,2.2,.82,.94,0,0,0)
  box(sled,gold,2.7,.095,1,0,-.64,0)
  box(sled,red,.2,1.42,1,-1,.25,0)
  box(sled,gold,.78,.09,.96,1.54,-.413,0).rotation.z=.67
  piece(sled,wood,-.6,.71,0,.62)
  piece(sled,red,.46,.56,0,.55)
  piece(sled,cream,.52,1.09,0,.415)
  const hat=group(sled,.51,1.36,0);accessory(hat,11);hat.scale.setScalar(2)
  for(const side of [-1,1])box(team,gold,8,.043,.044,.94,.17,side*.47)
  bake(sled)
  const pullers=Array.from({length:6},(_,j)=>{
    const b=gull(j)
    team.add(b.root)
    b.root.rotation.y=Math.PI/2
    b.root.position.set(-1+Math.floor(j/2)*2.5+j%2*.78,.25+j%2*.64,(j%2?1:-1)*1.47)
    b.root.scale.setScalar(1.24)
    return b
  })
  team.visible=false
  return {team,pullers}
}

type Bird={i:number,root:T.Group,head:T.Group,collar:T.Group,nap:number,mode:string,settled:boolean,job:T.Vector3|null,until:number}
export function christmas<B extends Bird>(scene:T.Scene,birds:B[],free:(b:B)=>boolean,hide:(i:number)=>boolean,seat:(b:B,x:number)=>boolean){
  const world=group(scene),rail=group(world,0,0,-4),deck=group(rail)
  rail.rotation.y=.055
  const cable=new T.CatmullRomCurve3(Array.from({length:97},(_,j)=>new V(j/8-6,1.68-.21*Math.cos(j/8*Math.PI*.5)**2,.083)))
  deck.add(new T.Mesh(new T.TubeGeometry(cable,96,.01,4,false),new T.MeshLambertMaterial({color:0x144638})))
  const lights=[red,gold,0x49e6bb,0xffebe2].map(color=>new T.MeshStandardMaterial({color,emissive:color}))
  const sparkPositions:number[]=[],sparkColors:number[]=[]
  for(let j=0;j<41;j++){
    const v=cable.getPoint(j/40)
    box(deck,0x174732,.04,.07,.04,v.x,v.y-.03,v.z)
    const bulb=new T.Mesh(sphere,lights[(j*3)%4])
    bulb.position.copy(v);bulb.position.y-=.093
    bulb.scale.set(.046,.065,.046);rail.add(bulb)
    sparkPositions.push(v.x,v.y-.093,v.z+.04)
    sparkColors.push(...bulb.material.color.toArray())
  }
  const dots=new T.BufferGeometry()
  dots.setAttribute('position',new T.Float32BufferAttribute(sparkPositions,3))
  dots.setAttribute('color',new T.Float32BufferAttribute(sparkColors,3))
  const halos=new T.Points(dots,new T.ShaderMaterial({
    transparent:true,depthWrite:false,vertexColors:true,blending:T.AdditiveBlending,
    uniforms:{glow:{value:0},height:{value:1}},
    vertexShader:`uniform float height; varying vec3 hue;
      void main(){hue=color;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=height*.28/max(1.,-p.z);}`,
    fragmentShader:`uniform float glow;varying vec3 hue;
      void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(hue,glow*(1.-smoothstep(.0,.50,d))*.42);}`
  }))
  rail.add(halos)
  for(const x of [-5,-2.5,2.5,5])wreath(deck,x)
  const drift=box(rail,0xfffdfa,16,.055,.163,0,1.868,0)
  const tree=group(deck,-2.43,.79,.78)
  box(tree,wood,.19,.64,.2,0,.32,0)
  for(let i=0;i<4;i++)piece(tree,[0x075747,0x0a7452,0x188159,0x229b66][i],0,.81+.37*i,0,.73-.121*i,1.13,cone)
  const bulbs:number[]=[], hues:number[]=[], sizes:number[]=[]
  for(let i=0;i<27;i++){
    const a=i*2.4,r=.6-i*.015
    piece(tree,[gold,cream,red][i%3],r*Math.cos(a),.45+i*.06,r*Math.sin(a),.063)
    bulbs.push(r*Math.cos(a),.45+i*.06,r*Math.sin(a))
    hues.push(...new T.Color([0xffbd57,0xfff1bf,0xff5249][i%3]).toArray())
    sizes.push(.36)
  }
  bulbs.push(0,2.52,0);hues.push(1,.73,.21);sizes.push(.82)
  const glints=new T.BufferGeometry()
  glints.setAttribute('position',new T.Float32BufferAttribute(bulbs,3))
  glints.setAttribute('color',new T.Float32BufferAttribute(hues,3))
  glints.setAttribute('size',new T.Float32BufferAttribute(sizes,1))
  const glow=new T.Points(glints,new T.ShaderMaterial({
    transparent:true,depthWrite:false,vertexColors:true,blending:T.AdditiveBlending,
    uniforms:{...halos.material.uniforms,clock:{value:0}},
    vertexShader:`uniform float height,clock;attribute float size;varying vec3 tint;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        tint=color*(.86+.14*sin(clock*1.7+position.y*9.));
        gl_Position=projectionMatrix*p;
        vec4 front=projectionMatrix*(p+vec4(0.,0.,size*.22,0.));
        gl_Position.z=front.z/front.w*gl_Position.w;
        gl_PointSize=height*size/max(1.,-p.z);
      }`,
    fragmentShader:`uniform float glow;varying vec3 tint;
      void main(){
        float d=length(gl_PointCoord-.5);
        float a=pow(max(0.,1.-2.*d),2.)+.65*(1.-smoothstep(.04,.12,d));
        gl_FragColor=vec4(tint,glow*a);
      }`
  }))
  glow.position.copy(tree.position);rail.add(glow)
  for(let i=0;i<5;i++){
    const a=i*2*Math.PI/5
    piece(tree,gold,.089*Math.sin(a),2.52+.089*Math.cos(a),0,.09,.245,cone).rotation.z=-a
  }
  const ornament=piece(rail,gold,-2.08,2.07,1.12,.132)
  const man=group(deck,2.38,.8,.77)
  man.rotation.y=-.57
  piece(man,0xeaffff,0,.41,0,.52)
  piece(man,0xffffff,0,1.04,0,.373)
  piece(man,red,0,.794,0,.38,.092)
  for(const s of [-1,1]){
    piece(man,0x182b44,s*.119,1.13,.319,.041)
    box(man,wood,.038,.65,.038,s*.55,.685,0).rotation.z=-s*.97
  }
  for(const y of [.37,.57])piece(man,0x263447,0,y,.47,.053)
  box(man,0x25384a,.76,.055,.6,0,1.318,0)
  box(man,0x25384a,.43,.272,.42,0,1.45,0)
  const nose=piece(rail,0xff842c,2.14,1.81,1.145,.076,.31,cone)
  nose.rotation.set(Math.PI/2,0,.57)
  bake(deck)
  const santa=birds[6],deer=birds[3],scarf=birds[5]
  const hat=group(santa.head,0,.172,.124);accessory(hat,11)
  const antlers=group(deer.head,0,.17,.112);accessory(antlers,12)
  const ruby=new T.Mesh(sphere,new T.MeshStandardMaterial({color:red,emissive:0xff251c}))
  // Sits on the tip of the bill (tip at z .63), not through it.
  ruby.position.set(0,-.022,.665);ruby.scale.setScalar(.068);deer.head.add(ruby)
  const wool=group(scarf.collar);accessory(wool,13)
  const tail=group(scarf.root,.145,.083,.25)
  for(let j=0;j<11;j++)box(tail,j%2?cream:red,.106,.043,.136,0,0,-j*.135)
  bake(tail)
  const caps=birds.map(b=>piece(b.head,0xf3fcff,0,.164,.125,.151,.056))
  caps.forEach(cap=>{cap.visible=false;cap.scale.y=0})
  drift.scale.y=0
  const sleighScene=sleigh(world)
  const aurora=new T.Mesh(new T.CylinderGeometry(72,72,42,128,1,true),new T.ShaderMaterial({
    side:T.BackSide,transparent:true,depthWrite:false,uniforms:{phase:{value:0},fade:{value:0}},
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float phase,fade;void main(){
      float x=(v.x-.5)*56.54866776+10.5+phase*.19;
      float y=v.y-.31-.13*sin(x)-.042*sin(x*3.+phase*.34);
      float a=smoothstep(-.045,.016,y)*exp(-max(0.,y)*6.)*(.77+.13*sin(63.*x)+.1*sin(145.*x));
      gl_FragColor=vec4(mix(vec3(.12,1.,.78),vec3(.59,.38,1.),smoothstep(.0,.29,y)),a*fade*.54*(1.-smoothstep(.84,1.,v.y)));
    }`
  }))
  aurora.position.set(0,20,0);aurora.renderOrder=-4;world.add(aurora)
  let next=18,kind=0,start=-50,bird:B|undefined,other:B|undefined,off=-10,grabbed=false,bulbSeat=-.6
  let last=0,bells=11,skyStart=-80,skyAt=36,skyKind=0,slip=8,slipAt=-20,wantKind=-1
  const stolenOrnament=ornament.clone(),stolenNose=nose.clone()
  function finish(){
    stolenOrnament.removeFromParent();stolenNose.removeFromParent()
    bird=other=undefined;grabbed=false
  }
  function sky(t:number,busy:boolean){
    const dark=scene.userData.darkness>.85
    if(!festive()||!dark){
      aurora.visible=sleighScene.team.visible=false
      skyStart=-80
      // A sky the test panel asked for waits for the dark instead of being put off.
      if(wantKind<0)skyAt=t+35
      return false
    }
    if(t>=skyAt&&(!busy||wantKind>=0)){
      skyStart=t
      skyKind=wantKind>=0?wantKind:Math.random()<.32?1:0
      wantKind=-1
      skyAt=t+124+Math.random()*110
    }
    const age=t-skyStart,u=age/(skyKind?25:18)
    if(u>=1){aurora.visible=sleighScene.team.visible=false;return false}
    if(skyKind){
      aurora.visible=true
      aurora.material.uniforms.phase.value=t
      aurora.material.uniforms.fade.value=Math.sin(Math.PI*u)
      if(age>8&&age<9)remember('겨울 바다의 오로라',.1,'rare')
    }else{
      const {team,pullers}=sleighScene
      if(!team.visible)audio('bells')
      team.visible=true
      team.position.set(58*(u-.5),14+3*Math.sin(u*Math.PI),-42)
      team.rotation.z=.12*Math.cos(u*Math.PI)
      pullers.forEach((b,j)=>b.flap(t*1.13+j*.47,false))
      if(age>8&&age<9)remember('산타 썰매를 끄는 여섯 갈매기',.1,'rare')
    }
    return true
  }
  function update(t:number,allow:boolean){
    const on=world.visible=festive(),dt=Math.min(.1,t-last)
    last=t
    hat.visible=on&&!hide(santa.i)
    ruby.visible=antlers.visible=on&&!hide(deer.i)
    tail.visible=wool.visible=on&&!hide(scarf.i)&&scarf.mode!=='water'
    const {w,oldW,mix}=conditions(t)
    const snow=on?T.MathUtils.lerp(Number(oldW==='snow'),Number(w==='snow'),mix):0
    drift.scale.y=T.MathUtils.damp(drift.scale.y,snow*.055,.13,dt)
    drift.visible=on&&drift.scale.y>.004
    railSurface=drift.visible?drift.position.y+drift.scale.y*.5:1.87
    for(const b of birds){
      const cap=caps[b.i],was=cap.visible
      const gain=snow&&b.settled&&b.nap>.42&&!hide(b.i)&&b.i!==6&&b.i!==3&&b.i!==7&&b.i%11!==8
      cap.scale.y=T.MathUtils.damp(cap.scale.y,gain?.082:0,gain?.56:12,dt)
      cap.visible=on&&cap.scale.y>.01
      if(was&&!cap.visible&&on)b.head.rotation.z+=.23
      if(on&&cap.scale.y>.012&&!gain)b.head.rotation.z+=Math.sin(t*47)*.13
    }
    if(!on){finish();ornament.visible=nose.visible=true;next=t+16;return}
    if(t>bells){audio('bells');bells=t+46+Math.random()*44}
    if(t>slip){slipAt=t;slip=t+15+Math.random()*16}
    const fall=T.MathUtils.smoothstep(t-slipAt,0,.65)*(1-T.MathUtils.smoothstep(t-slipAt,1.6,2.1))
    hat.rotation.x=.91*fall;hat.position.y=.172-.082*fall
    if(t-slipAt>1.5&&t-slipAt<2.1)santa.head.rotation.z=.45*Math.sin(t*29)
    tail.rotation.x=.16*Math.sin(t*5)
    tail.rotation.y=.2*Math.sin(t*3)
    scene.userData.darkness??=0
    ruby.material.emissiveIntensity=.13+1.65*scene.userData.darkness
    halos.material.uniforms.glow.value=t<off?0:scene.userData.darkness
    glow.material.uniforms.clock.value=t
    halos.material.uniforms.height.value=innerHeight*Math.min(devicePixelRatio,1.6)
    lights.forEach((m,i)=>m.emissiveIntensity=t<off?0:.24+(1.35+.28*Math.sin(t*2+i))*scene.userData.darkness)
    if(!allow){if(bird){finish();next=t+12;ornament.visible=nose.visible=true}return}
    if(!bird&&t>next){
      const list=birds.filter(b=>b.i!==6&&b.i!==5&&b.mode==='fly'&&free(b))
      if(list.length<2||kind===2&&(!free(scarf)||list.length<3))return
      bird=list[0];other=list[1];start=t
      if(kind===0){
        const x=[-.6,.6,-1.8,1.8,-3,3].find(x=>seat(list[0],x))
        if(x===undefined){finish();next=t+2;return}
        bulbSeat=x
      }
    }
    if(!bird)return
    const u=t-start
    const target=kind===0?new V(-.6,1.67,-3.94):kind===1?ornament.getWorldPosition(new V()):kind===3?nose.getWorldPosition(new V()):new V()
    const p=bird.root.position
    if(kind===0&&u<4.1){
      if(!seat(bird,bulbSeat)){finish();next=t+2;return}
      if(bird.job&&p.distanceTo(bird.job)<.13){
        bird.head.rotation.x=.93+.27*Math.sin(t*12)
        if(!grabbed&&u>2){grabbed=true;off=t+5;audio('reel');remember('전구를 건드린 범인')}
      }
    }else if(kind===2){
      scarf.job=new V(Math.sin(u*.89)*2.88,4.54+.32*Math.sin(u*2),-8.4)
      const end=tail.localToWorld(new V(0,0,-1.33))
      bird.job=end.addScaledVector(bird.root.getWorldDirection(new V()),-.79)
    }else if(!grabbed&&kind!==0){
      bird.job=target.clone().add(new V(0,.38,-.72))
      if(p.distanceTo(bird.job)<.19){
        grabbed=true
        {
          const object=kind===1?stolenOrnament:stolenNose
          if(kind===1)ornament.visible=false
          else nose.visible=false
          bird.head.add(object);object.position.set(0,-.083,.56)
          object.rotation.set(0,0,1.36)
          remember(kind===1?'트리에서 사라진 장식':'눈사람의 당근을 물고 튀었다')
        }
      }
    }else{
      bird.job=new V(3.27*Math.sin(u*1.28),4.46+.65*Math.cos(u*2),-7.8)
      if(kind===1&&other)other.job=new V(3.27*Math.sin((u-.53)*1.28),4.96+.65*Math.cos((u-.53)*2),-8.45)
    }
    if(u>8){
      finish();next=t+21+Math.random()*21;kind=(kind+1)%4
      if(kind===0){ornament.visible=true;nose.visible=true}
    }
  }
  // Test panel: 0 sleigh, 1 aurora, as soon as the night is dark enough.
  const cue=(k:number)=>{wantKind=k;skyAt=0}
  return {update,sky,cue,pecking:(i:number)=>kind===0&&bird?.i===i,owns:(i:number)=>bird?.i===i||other?.i===i||!!bird&&kind===2&&i===scarf.i}
}

