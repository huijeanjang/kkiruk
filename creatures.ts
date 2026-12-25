import * as T from 'three'

// Models of the fish and sea life in the fishing bag. Everything is built nose up (+y) with its
// back towards +x and its flanks facing ±z, so a quarter turn lays it down swimming to the left.
// Parts named 'limb' wave while the catch is shown; userData.rest is their resting angle.
const V=T.Vector3,navy=0x193048,white=0xfff8de
const skin=new T.MeshLambertMaterial({vertexColors:true,flatShading:true})
const paints=new Map<string,T.MeshLambertMaterial>()
function paint(color:number,opacity=1){
  const key=color+'/'+opacity
  if(!paints.has(key))paints.set(key,new T.MeshLambertMaterial({color,flatShading:true,side:T.DoubleSide,transparent:opacity<1,opacity,depthWrite:opacity===1}))
  return paints.get(key)!
}
const mix=(a:number,b:number,k:number)=>new T.Color(a).lerp(new T.Color(b),k).getHex()
const sphere=new T.SphereGeometry(1,10,7)

// Centre x, y, then the reach towards the back, the belly and the sides.
type Ring=[number,number,number,number,number]
function smooth(rings:Ring[],n:number){
  const at=(q:number)=>{
    const j=Math.min(rings.length-2,Math.floor(q)),u=q-j
    const p=[rings[Math.max(0,j-1)],rings[j],rings[j+1],rings[Math.min(rings.length-1,j+2)]]
    return p[1].map((_,c)=>{
      const [a,b,d,e]=p.map(r=>r[c]),v=.5*(2*b+(d-a)*u+(2*a-5*b+4*d-e)*u*u+(3*b-a-3*d+e)*u**3)
      return c>1?Math.max(.002,v):v
    }) as Ring
  }
  return Array.from({length:n},(_,k)=>at(k/(n-1)*(rings.length-1)))
}
// A tube through the rings. tone(u,h) colours each facet: u runs nose to tail, h is 1 on the back
// and -1 on the belly.
function hull(rings:Ring[],tone:(u:number,h:number,side:number)=>number,sides=10){
  const position:number[]=[],color:number[]=[],shade=new T.Color()
  const loops=rings.map(([x,y,up,down,z],j)=>{
    const a=rings[Math.max(0,j-1)],b=rings[Math.min(rings.length-1,j+1)]
    const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l,ny=(b[0]-a[0])/l
    return Array.from({length:sides+1},(_,k)=>{
      const q=(k+.5)*2*Math.PI/sides,r=Math.cos(q)*(Math.cos(q)>0?up:down)
      return [x+nx*r,y+ny*r,Math.sin(q)*z]
    })
  })
  const face=(hex:number,...points:number[][])=>{
    shade.setHex(hex)
    for(const p of points){position.push(...p);color.push(shade.r,shade.g,shade.b)}
  }
  for(let j=0;j<rings.length-1;j++)for(let k=0;k<sides;k++){
    const q=(k+1)*2*Math.PI/sides,hex=tone((j+.5)/(rings.length-1),Math.cos(q),Math.sin(q))
    const [a,b,c,d]=[loops[j][k],loops[j][k+1],loops[j+1][k],loops[j+1][k+1]]
    face(hex,a,b,c);face(hex,b,d,c)
  }
  for(const [j,flip] of [[0,true],[rings.length-1,false]] as const)for(let k=0;k<sides;k++){
    const q=(k+1)*2*Math.PI/sides,centre=[rings[j][0],rings[j][1],0],a=loops[j][k],b=loops[j][k+1]
    face(tone(j?1:0,Math.cos(q),Math.sin(q)),centre,flip?b:a,flip?a:b)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('color',new T.Float32BufferAttribute(color,3))
  g.computeVertexNormals()
  return new T.Mesh(g,skin)
}
// A thin plate, for fins and tails.
function plate(points:number[][],color:number,z=0,thick=.02){
  const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
  const m=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:thick,bevelEnabled:false}),paint(color))
  m.geometry.translate(0,0,-thick/2)
  m.position.z=z
  return m
}
function ball(color:number,x:number,y:number,z:number,w:number,h=w,d=w,opacity=1){
  const m=new T.Mesh(sphere,paint(color,opacity))
  m.position.set(x,y,z)
  m.scale.set(w,h,d)
  return m
}
// A plain dark eye, looking out along z.
function eye(g:T.Object3D,x:number,y:number,z:number,r=.03){
  r*=.86
  g.add(ball(navy,x,y,z,r,r*1.1,r*.7))
}
const eyes=(g:T.Object3D,x:number,y:number,z:number,r=.03)=>{for(const s of [-1,1])eye(g,x,y,s*z,r)}
// A soft tapering arm hanging from (x,y), waving about its root.
function limb(g:T.Object3D,x:number,y:number,z:number,length:number,width:number,angle:number,curl:number,color:number,tip=color){
  const rings=smooth([0,.35,.7,1].map((u):Ring=>[curl*u*u,-length*u,width*(1-.8*u),width*(1-.8*u),width*(1-.8*u)]),7)
  const arm=hull(rings,u=>u>.72?tip:color,6)
  arm.name='limb'
  arm.position.set(x,y,z)
  arm.rotation.z=arm.userData.rest=angle
  g.add(arm)
}

type Look={
  h:number,t?:number,back?:number,belly?:number,tail?:'fork'|'round'|'moon',tailColor?:number
  fin?:'spiky'|'soft'|'two'|'sail'|'small',finColor?:number,eye?:number
  marks?:(u:number,h:number,side:number)=>number|undefined,long?:number,nose?:number,deep?:number
}
const band=(u:number,at:number,w:number)=>Math.abs(u-at)<w
const looks:Record<string,Look>={
  '멸치':{h:.06,back:0x3f6f92,belly:0xeaf3f4,fin:'small',eye:.03},
  '고등어':{h:.108,back:0x23527c,belly:0xe9f1ee,fin:'two',marks:(u,h)=>h>.25&&u>.2&&u<.9&&Math.floor(u*17)%2?0x123450:undefined},
  '전갱이':{h:.118,back:0x5a8597,belly:0xeef4ef,fin:'two',tailColor:0xd8c05c,marks:(u,h)=>u>.35&&u<.95&&Math.abs(h)<.35?0xb9cdca:undefined},
  '참돔':{h:.19,back:0xe5635f,belly:0xffd9cf,fin:'spiky',nose:.5,marks:(u,h,s)=>h>.2&&u>.3&&u<.8&&(Math.floor(u*17)*3+Math.round(h*3)+(s>0?1:0))%7===0?0x7fd0ee:undefined},
  '돌돔':{h:.188,back:0x77909d,belly:0xdfe7e6,fin:'spiky',nose:.5,marks:u=>[.17,.36,.55,.74,.92].some(x=>band(u,x,.045))?0x20303f:undefined},
  '갈치':{h:.05,t:.022,back:0xaebfd2,belly:0xf4f8fb,long:.5,fin:'sail',finColor:0xe9f1f8},
  '쥐치':{h:.185,t:.07,back:0x8f7a45,belly:0xddcf9d,fin:'soft',nose:.28,deep:1.05,marks:(u,h)=>u>.25&&u<.85&&(Math.floor(u*17)*5+Math.round(h*4))%6===0?0x6d5a30:undefined},
  '방어':{h:.122,back:0x2f6678,belly:0xeaf2ec,tail:'moon',tailColor:0xe0b83c,fin:'two',marks:(u,h)=>u>.1&&h>-.1&&h<.45?0xe3bf48:undefined},
  '벵에돔':{h:.165,back:0x33475a,belly:0x8495a4,fin:'soft',nose:.55},
  '우럭':{h:.152,t:.1,back:0x4a4148,belly:0xb9aaa4,fin:'spiky',eye:.036,nose:.6,marks:(u,h)=>h>-.3&&(Math.floor(u*17)*7+Math.round(h*5))%5===0?0x3a3339:undefined},
  '망둥어':{h:.082,t:.085,back:0xa07f4c,belly:0xf2e3c0,tail:'round',fin:'two',nose:.85,marks:(u,h)=>h>-.2&&[.3,.48,.66,.84].some(x=>band(u,x,.04))?0x856639:undefined},
  '꽁치':{h:.052,back:0x1f4f8f,belly:0xf0f6f7,long:.44,nose:.1,fin:'small'},
  '삼치':{h:.085,back:0x357d86,belly:0xeef5f2,tail:'moon',long:.43,fin:'small',marks:(u,h)=>u>.25&&u<.88&&Math.abs(h)<.75&&(Math.floor(u*17)+Math.round(h*2))%3===0?0x2a5f70:undefined},
  '금태':{h:.148,back:0xe8462a,belly:0xffc3a6,fin:'spiky',eye:.046},
  '숭어':{h:.102,t:.09,back:0x4d6a72,belly:0xe6ecea,fin:'two',marks:(u,h)=>u>.25&&Math.abs(h)<.6&&Math.round(h*5)%2===0?0x8aa1a4:undefined},
  '노랑촉수':{h:.115,back:0xf0a72a,belly:0xffeeb8,fin:'two',marks:(u,h)=>u>.12&&h>.1&&h<.6?0xf4793a:undefined},
  '흰동가리':{h:.142,t:.085,back:0xf4581a,belly:0xff8a3d,tail:'round',fin:'soft',eye:.032,marks:u=>[.24,.55,.88].some(x=>band(u,x,.055))?0xffffff:[.24,.55,.88].some(x=>band(u,x,.1))?0x2b2320:undefined},
  '날치':{h:.07,back:0x2757a0,belly:0xeef6fa,long:.4,fin:'small'},
  '청새치':{h:.108,back:0x23406f,belly:0xdde8ef,tail:'moon',long:.4,fin:'sail',finColor:0x3c5fae,nose:.25,marks:(u,h)=>u>.25&&u<.9&&h>-.4&&h<.8&&Math.floor(u*17)%3===0?0x6d9ad2:undefined},
  '복어':{h:.2,t:.2,back:0xc9a02e,belly:0xfff6dc,tail:'round',fin:'small',eye:.044,nose:.7,marks:(u,h)=>h>.3&&(Math.floor(u*17)*3+Math.round(h*4))%5===0?0x8a6a1d:undefined}
}
function fish(name:string,c:number){
  const g=new T.Group(),k=looks[name],{h}=k,t=k.t??Math.min(h*.62,.08),long=k.long??.35,end=-long*.74
  const side=c,back=k.back??mix(c,0,.2),belly=k.belly??mix(c,0xffffff,.55),finColor=k.finColor??mix(back,side,.35)
  const span=(u:number)=>long+(end-long)*u
  const shape:[number,number][]=[[0,.16*(k.nose??1)+.02],[.09,.34+.3*(k.nose??.6)],[.25,.9],[.42,1],[.62,.82],[.82,.42],[1,.2]]
  const rings=smooth(shape.map(([u,f]):Ring=>[0,span(u),h*f,h*f*(k.deep??.94),t*Math.sqrt(f)*(u>.8?.62:1)]),18)
  g.add(hull(rings,(u,q,s)=>k.marks?.(u,q,s)??(q>.55?back:q<-.55?belly:side)))
  const edge=(u:number)=>{const q=u*17,j=Math.min(16,Math.floor(q));return T.MathUtils.lerp(rings[j][2],rings[j+1][2],q-j)*.93}
  // Back fins follow the outline of the body.
  const crest=(from:number,to:number,rise:(q:number)=>number,color=finColor,sign=1,steps=8)=>{
    const us=Array.from({length:steps+1},(_,j)=>from+(to-from)*j/steps)
    g.add(plate([...us.map((u,j)=>[sign*(edge(u)+rise(j/steps)),span(u)-.02*rise(j/steps)/.05]),...us.reverse().map(u=>[sign*edge(u)*.6,span(u)])],color))
  }
  const size=.05+h*.28
  if(k.fin==='spiky'){
    crest(.24,.62,q=>size*(1-.35*q)*(Math.round(q*8)%2?.62:1))
    crest(.64,.84,q=>size*.8*Math.sin(Math.PI*(.25+.7*q)))
  }else if(k.fin==='soft')crest(.24,.84,q=>size*.95*Math.sin(Math.PI*(.12+.8*q)))
  else if(k.fin==='two'){
    crest(.28,.48,q=>size*(1-.85*q))
    crest(.56,.86,q=>size*.75*(1-.75*q))
  }else if(k.fin==='sail')crest(name==='청새치'?.16:.07,name==='청새치'?.78:.97,q=>name==='청새치'?.15*Math.sin(Math.PI*(.32+.62*q))**.8:.032)
  else crest(.5,.68,q=>size*.8*(1-.8*q))
  if(name!=='갈치')crest(.62,.84,q=>size*.75*(1-.7*q),finColor,-1)
  // Tail.
  const tail=k.tailColor??finColor,w=.09+h*.55,root=h*.17
  if(name==='갈치')g.add(plate([[root,end+.02],[0,end-.17],[-root,end+.02]],back))
  else if(k.tail==='round')g.add(plate([[root,end+.03],[w*.72,end-.06],[w*.74,end-.13],[w*.4,end-.185],[0,end-.2],[-w*.4,end-.185],[-w*.74,end-.13],[-w*.72,end-.06],[-root,end+.03]],tail))
  else if(k.tail==='moon')g.add(plate([[root,end+.03],[w*1.15,end-.17],[w*.5,end-.095],[0,end-.06],[-w*.5,end-.095],[-w*1.15,end-.17],[-root,end+.03]],tail))
  else g.add(plate([[root,end+.03],[w*.9,end-.11],[w,end-.19],[w*.45,end-.13],[0,end-.075],[-w*.45,end-.13],[-w,end-.19],[-w*.9,end-.11],[-root,end+.03]],tail))
  // Side fins stand a little off the body.
  for(const s of [-1,1]){
    const wing=name==='날치'
    const fin=wing?plate([[0,.04],[.07,0],[.3,-.2],[.27,-.32],[.16,-.33],[.04,-.2],[-.02,-.06]],0x8fc4ea,0,.012):plate([[.018,.02],[.03,-.07],[0,-.13],[-.035,-.1],[-.02,0]],mix(finColor,0xffffff,.12),0,.014)
    fin.position.set(wing?.02:-h*.22,span(.31),s*t*.95)
    fin.rotation.set(wing?0:-s*.5,wing?-s*.8:0,0)
    g.add(fin)
  }
  const r=k.eye??.03
  eyes(g,name==='망둥어'?h*.72:h*.24,span(.16),t*(name==='망둥어'?.55:.78),r)
  if(name==='청새치')g.add(hull([[.004,long+.24,.004,.004,.004],[0,long-.02,.022,.018,.02]],()=>back,6))
  if(name==='꽁치')g.add(hull([[0,long+.07,.004,.004,.004],[0,long-.02,.014,.014,.012]],()=>0xe9b95a,6))
  if(name==='쥐치')g.add(hull([[h+.13,span(.26),.004,.004,.004],[h*.7,span(.24),.014,.014,.014]],()=>back,6))
  if(name==='노랑촉수')for(const s of [-1,1])g.add(hull([[-h*.45,long-.04,.009,.009,.009],[-h-.03,long-.1,.009,.009,.009],[-h-.05,long-.19,.004,.004,.004]].map(p=>p as Ring),()=>0xfff3c9,5).translateZ(s*.025))
  if(name==='복어')for(let j=0;j<34;j++){
    // Short spines all over, none on the face or the tail.
    const u=.27+(j%6)*.085,a=j*2.4,f=h*.98,p=new V(Math.cos(a)*f*(1-.9*(u-.45)**2*4),span(u),Math.sin(a)*t*(1-.9*(u-.45)**2*4))
    const spine=new T.Mesh(new T.ConeGeometry(.012,.07,4),paint(Math.cos(a)<-.4?0xf2e2b4:back))
    spine.position.copy(p)
    spine.quaternion.setFromUnitVectors(new V(0,1,0),new V(p.x,(.45-u)*.4,p.z).normalize())
    g.add(spine)
  }
  return g
}

const pale=(c:number,k=.5)=>mix(c,0xffffff,k)
const others:Record<string,(c:number,g:T.Group)=>void>={
  // Flatfish: seen from above, both eyes on the same side.
  '광어':(c,g)=>{
    const out=(r:number,rx:number,ry:number)=>Array.from({length:22},(_,j)=>{const a=j*Math.PI/11;return [rx*Math.sin(a)*(1+(j%2?r:0)),.03+ry*Math.cos(a)]})
    g.add(plate(out(.1,.235,.31),mix(c,0,.22),-.012,.016))
    g.add(hull(smooth([[0,.37,.02,.02,.012],[0,.28,.12,.12,.035],[0,.05,.19,.19,.05],[0,-.18,.11,.11,.035],[0,-.31,.035,.035,.018]],18),(u,_,s)=>s<0?0xf3ead6:(Math.floor(u*17)*5+Math.round(_*4))%6===0?mix(c,0,.3):c,14))
    g.add(plate([[.03,-.28],[.12,-.4],[.09,-.45],[-.09,-.45],[-.12,-.4],[-.03,-.28]],mix(c,0,.22)))
    eye(g,.045,.265,.055,.03);eye(g,-.055,.225,.055,.03)
  },
  '산갈치':(c,g)=>{
    const wave=(y:number)=>.05*Math.sin(y*6.5)
    const rings=smooth([.56,.5,.4,.2,0,-.2,-.4,-.56].map((y,j):Ring=>{const r=[.03,.06,.068,.07,.066,.056,.036,.008][j];return [wave(y),y,r,r,.026]}),26)
    g.add(hull(rings,(u,h)=>u>.08&&(Math.floor(u*25)*3+Math.round(h*2))%8===0?0x6f8aa0:h<-.7?pale(c,.6):c))
    const red=0xf0483e,top=rings.slice(3)
    g.add(plate([...top.map(([x,y,up],j)=>[x+up+.035*(j%2?1:.7),y]),...[...top].reverse().map(([x,y,up])=>[x+up*.6,y])],red))
    // The crown of long red rays and the two oars under the chin.
    for(let j=0;j<4;j++)g.add(hull(smooth([[wave(.5)+.05,.49-j*.02,.01,.01,.01],[.17+j*.02,.56-j*.03,.007,.007,.007],[.25+j*.015,.5-j*.075,.012,.012,.006]],6),()=>red,5))
    for(const s of [-1,1])g.add(hull(smooth([[0,.4,.007,.007,.007],[-.12,.3,.006,.006,.006],[-.16,.12,.014,.014,.006]],6),()=>red,5).translateZ(s*.02))
    eyes(g,wave(.49)+.012,.49,.026,.026)
  },
  '해파리':(c,g)=>{
    const bell=new T.Mesh(new T.SphereGeometry(1,14,6,0,Math.PI*2,0,Math.PI*.56),paint(c,.72))
    bell.scale.set(.255,.27,.21)
    bell.position.y=.1
    bell.renderOrder=2
    g.add(bell,ball(pale(c,.65),0,.15,0,.13,.12,.1))
    for(let j=0;j<12;j++){const a=j*Math.PI/6;g.add(ball(pale(c,.3),.235*Math.cos(a),.062,.195*Math.sin(a),.05,.036,.045))}
    for(let j=-2;j<=2;j++)limb(g,j*.085,.05,j%2?.07:-.05,.46-.03*Math.abs(j),.014,j*.1,(j%2?1:-1)*.08,pale(c,.25))
    for(const s of [-1,1])limb(g,s*.035,.06,.02,.3,.045,s*.06,-s*.05,pale(c,.7))
    eye(g,-.075,.14,.195,.028);eye(g,.075,.14,.195,.028)
  },
  '문어':(c,g)=>{
    g.add(hull(smooth([[0,.42,.05,.05,.04],[0,.37,.16,.16,.13],[0,.24,.215,.215,.175],[0,.1,.16,.16,.135],[0,0,.15,.15,.125],[0,-.05,.1,.1,.09]],12),(u,h,s)=>s<0&&u<.6&&Math.round(h*4+u*20)%5===0?mix(c,0,.18):u>.72?mix(c,0,.08):c,12))
    for(let j=-3;j<=3;j++)limb(g,j*.043,-.01,j%2?.06:-.03,.36-.012*Math.abs(j),.046,j*.3,j===0?.07:Math.sign(j)*.12,c,pale(c,.3))
    eye(g,-.075,.1,.125,.032);eye(g,.075,.1,.125,.032)
    g.add(ball(pale(c,.25),0,.03,.128,.035,.028,.03))
  },
  '갑오징어':(c,g)=>{
    const dark=0xc98f6b
    g.add(plate(Array.from({length:20},(_,j)=>{const a=j*Math.PI/10;return [.2*Math.sin(a)*(j%2?1.06:.98),.17+.27*Math.cos(a)]}),pale(c,.35),-.03,.016))
    g.add(hull(smooth([[0,.42,.03,.03,.03],[0,.34,.11,.11,.08],[0,.17,.15,.15,.11],[0,0,.12,.12,.095],[0,-.06,.095,.095,.08],[0,-.13,.08,.08,.065]],18),(u,h,s)=>s>0&&u<.68&&Math.floor(u*17)%3===1&&Math.abs(h)>.2?dark:c,12))
    for(let j=-2;j<=2;j++)limb(g,j*.03,-.11,.01,.2,.026,j*.16,j*.02,c,dark)
    for(const s of [-1,1])limb(g,s*.05,-.1,-.02,.36,.017,s*.22,s*.06,c,dark)
    eye(g,-.062,-.065,.078,.03);eye(g,.062,-.065,.078,.03)
  },
  '불가사리':(c,g)=>{
    for(let j=0;j<5;j++){
      const arm=hull(smooth([[0,.4,.02,.02,.022],[0,.35,.05,.05,.045],[0,.2,.085,.085,.07],[0,0,.13,.13,.09]],7),(_,h,s)=>s<0?pale(c,.45):Math.abs(h)>.8?mix(c,0,.1):c,8)
      const dots=new T.Group()
      dots.rotation.z=j*Math.PI*.4
      dots.add(arm)
      for(let n=0;n<3;n++)dots.add(ball(pale(c,.55),0,.13+n*.085,.082-n*.013,.02-n*.003))
      g.add(dots)
    }
    g.add(ball(pale(c,.55),0,0,.088,.024))
  },
  '쥐가오리':(c,g)=>{
    // From above: broad pointed wings, two horns by the mouth and a whip of a tail.
    const wing=(s:number)=>{
      const m=plate([[0,.24],[.1,.23],[.26,.13],[.52,-.06],[.36,-.06],[.2,-.12],[.08,-.23],[0,-.25]].map(([x,y])=>[x*s,y]),c,0,.03)
      const w=new T.Group()
      w.name='limb'
      w.userData.rest=0
      w.userData.axis='y'
      w.add(m)
      return w
    }
    g.add(wing(1),wing(-1))
    g.add(hull(smooth([[0,.26,.08,.08,.02],[0,.16,.13,.13,.06],[0,-.02,.11,.11,.062],[0,-.2,.045,.045,.03],[0,-.27,.015,.015,.014]],12),(u,h,s)=>s<0?0xf1f5f2:u>.2&&u<.42&&Math.abs(h)>.5?0xc9d8e4:c,12))
    for(const s of [-1,1]){
      g.add(hull(smooth([[s*.085,.22,.022,.022,.02],[s*.1,.31,.02,.02,.016],[s*.075,.37,.008,.008,.008]],6),()=>c,6))
      eye(g,s*.118,.2,.045,.024)
    }
    g.add(hull([[0,-.24,.012,.012,.012],[.03,-.42,.007,.007,.007],[0,-.58,.003,.003,.003]],()=>c,5))
  },
  '꽃게':(c,g)=>{
    // A wide shell with a point at each side, open claws, and paddles for the last legs.
    const dark=mix(c,0,.16),claw=0xef6444
    g.add(plate([[-.1,.13],[0,.145],[.1,.13],[.2,.1],[.34,.03],[.2,-.06],[.1,-.13],[-.1,-.13],[-.2,-.06],[-.34,.03],[-.2,.1]],dark,0,.05))
    g.add(hull(smooth([[0,.13,.09,.09,.035],[0,.08,.19,.19,.075],[0,0,.225,.225,.095],[0,-.08,.15,.15,.07],[0,-.13,.08,.08,.03]],10),(u,h,s)=>s<0?0xf1e6d0:(Math.floor(u*9)*3+Math.round(h*3))%7===0?pale(c,.35):c,12))
    for(const s of [-1,1]){
      for(let j=0;j<3;j++)g.add(hull([[s*.17,-.02-j*.045,.022,.022,.022],[s*(.35-j*.02),.0-j*.075,.02,.02,.02],[s*(.45-j*.045),-.13-j*.07,.006,.006,.006]],()=>j%2?dark:c,6))
      g.add(plate([[.1,-.1],[.2,-.17],[.27,-.27],[.23,-.33],[.16,-.28],[.13,-.19],[.06,-.13]].map(([x,y])=>[x*s,y]),dark,-.02))
      g.add(hull(smooth([[s*.17,.07,.035,.035,.035],[s*.33,.12,.04,.04,.038],[s*.34,.2,.035,.035,.035]],7),()=>c,8))
      const pincer=new T.Group()
      pincer.position.set(s*.34,.2,.01)
      pincer.rotation.z=s*.35
      pincer.add(hull(smooth([[0,-.02,.03,.03,.03],[0,.05,.07,.07,.05],[s*.025,.13,.045,.045,.035],[s*.02,.21,.022,.022,.02],[-s*.015,.265,.006,.006,.006]],10),u=>u>.75?0xfff0dc:claw,8))
      pincer.add(hull(smooth([[-s*.035,.07,.03,.03,.028],[-s*.075,.14,.022,.022,.02],[-s*.06,.215,.005,.005,.005]],7),u=>u>.7?0xfff0dc:claw,7))
      g.add(pincer,hull([[s*.065,.1,.013,.013,.013],[s*.07,.175,.013,.013,.013]],()=>dark,6))
      eye(g,s*.07,.19,.015,.032)
    }
  },
  '해마':(c,g)=>{
    // Neck, round belly, then a tail that curls forward.
    const line:Ring[]=[[-.03,.3,.05,.05,.05],[-.055,.22,.05,.05,.045],[-.05,.12,.07,.085,.065],[-.015,.0,.08,.105,.075],[-.015,-.12,.06,.075,.055],[-.045,-.23,.04,.045,.038],[-.03,-.34,.03,.03,.028],[.04,-.39,.025,.025,.023],[.095,-.35,.02,.02,.018],[.08,-.29,.014,.014,.013],[.045,-.31,.008,.008,.008]]
    const rings=smooth(line.map(([x,y,a,b,z])=>[x,y,b,a,z] as Ring),30)
    g.add(hull(rings,(u,h)=>h>.55&&u>.1&&u<.6?pale(c,.5):Math.floor(u*29)%3===0?mix(c,0,.14):c))
    g.add(ball(c,-.015,.335,0,.085,.075,.065))
    g.add(hull(smooth([[.03,.325,.034,.034,.03],[.13,.3,.02,.02,.019],[.19,.288,.026,.026,.022]],7),()=>c,8))
    for(let j=0;j<4;j++)g.add(plate([[-.055+j*.028,.39],[-.05+j*.028,.455-Math.abs(j-1.2)*.018],[-.025+j*.028,.39]],mix(c,0xf0672a,.5)))
    const fan=plate([[-.09,.1],[-.2,.12],[-.215,.03],[-.185,-.045],[-.085,-.03]],pale(c,.35),0,.012)
    g.add(fan)
    eyes(g,.012,.352,.058,.024)
  },
  '개복치':(c,g)=>{
    const rings=smooth([[0,.3,.05,.05,.03],[0,.22,.17,.17,.07],[0,.05,.25,.25,.095],[0,-.12,.24,.24,.07],[0,-.23,.2,.2,.03]],14)
    g.add(hull(rings,(u,h)=>h<-.5?pale(c,.6):(Math.floor(u*13)*3+Math.round(h*3))%7===0?pale(c,.3):h>.6?mix(c,0,.12):c,12))
    // Scalloped rudder instead of a tail, tall fins above and below.
    g.add(plate([[.2,-.2],[.19,-.27],[.12,-.265],[.09,-.3],[.02,-.285],[-.03,-.305],[-.1,-.27],[-.14,-.285],[-.19,-.26],[-.2,-.2]],mix(c,0,.16)))
    for(const s of [-1,1])g.add(plate([[s*.2,.02],[s*.5,-.17],[s*.49,-.24],[s*.36,-.21],[s*.17,-.19]],mix(c,0,.16)))
    for(const s of [-1,1]){const f=plate([[0,.03],[.05,-.03],[.02,-.09],[-.04,-.06]],mix(c,0,.16),0,.014);f.position.set(0,.06,s*.1);f.rotation.x=-s*.5;g.add(f)}
    eyes(g,.05,.2,.072,.03)
    g.add(ball(0x5d6a70,-.005,.31,0,.03,.016,.022))
  },
  '아귀':(c,g)=>{
    const rings=smooth([[-.02,.3,.1,.13,.12],[0,.24,.18,.2,.16],[0,.08,.2,.2,.155],[0,-.1,.12,.12,.09],[0,-.24,.05,.05,.035]],14)
    g.add(hull(rings,(u,h)=>u<.02?0x2a1a33:h<-.5?mix(c,0xffffff,.25):(Math.floor(u*13)*5+Math.round(h*3))%7===0?mix(c,0,.2):c,12))
    // An open mouth full of teeth.
    for(let j=0;j<9;j++){
      const a=j*2*Math.PI/9,tooth=new T.Mesh(new T.ConeGeometry(.014,.065,4),paint(white))
      tooth.position.set(-.035+Math.cos(a)*.092,.315,Math.sin(a)*.092)
      g.add(tooth)
    }
    g.add(plate([[.05,-.21],[.14,-.31],[.12,-.38],[0,-.35],[-.12,-.38],[-.14,-.31],[-.05,-.21]],mix(c,0,.15)))
    g.add(plate([[.17,.02],[.27,-.05],[.24,-.12],[.1,-.13]],mix(c,0,.15)))
    for(const s of [-1,1]){const f=plate([[0,.03],[.05,-.05],[0,-.12],[-.06,-.06]],mix(c,0,.15),0,.016);f.position.set(-.06,.02,s*.15);f.rotation.x=-s*.6;g.add(f)}
    g.add(hull(smooth([[.18,.2,.013,.013,.013],[.31,.27,.01,.01,.01],[.3,.41,.008,.008,.008],[.22,.45,.006,.006,.006]],10),()=>mix(c,0,.25),5))
    const lamp=new T.Mesh(sphere,new T.MeshLambertMaterial({color:0xffd75a,emissive:0xc98a18,flatShading:true}))
    lamp.position.set(.2,.45,0)
    lamp.scale.setScalar(.046)
    g.add(lamp)
    eyes(g,.1,.2,.14,.03)
  },
  '곰치':(c,g)=>{
    // Thick neck, open jaws and one long fin down the whole back.
    const wave=(y:number)=>.085*Math.sin((y-.3)*7.6)*(y<.3?1:0)
    const rings=smooth([.36,.28,.16,.02,-.14,-.3,-.44,-.54].map((y,j):Ring=>{const r=[.05,.082,.105,.098,.085,.066,.044,.012][j];return [wave(y),y,r,r,[.05,.066,.075,.07,.06,.046,.028,.01][j]]}),28)
    const spot=0x4f5a1f
    g.add(hull(rings,(u,h,s)=>(Math.floor(u*27)*7+Math.round(h*3)*3+(s>0?2:0))%9<2?spot:h<-.6?pale(c,.45):c))
    const top=rings.slice(6)
    g.add(plate([...top.map(([x,y,up],j)=>[x+up+.045*Math.min(1,j/3),y]),[rings[27][0],-.59],...[...top].reverse().map(([x,y,up])=>[x+up*.5,y])],mix(c,0,.25)))
    g.add(hull(smooth([[.045,.47,.018,.012,.022],[.035,.4,.036,.02,.042],[.02,.32,.05,.03,.055]],7),(_,h)=>h<-.5?0xd9727a:c,8))
    g.add(hull(smooth([[-.075,.43,.01,.014,.018],[-.055,.37,.018,.025,.036],[-.03,.3,.03,.04,.05]],7),(_,h)=>h>.5?0xd9727a:pale(c,.2),8))
    for(const s of [-1,1])for(let j=0;j<2;j++){
      const tooth=new T.Mesh(new T.ConeGeometry(.007,.032,4),paint(white))
      tooth.position.set(.022,.455-j*.035,s*.018)
      tooth.rotation.z=Math.PI/2
      g.add(tooth)
    }
    eyes(g,.055,.385,.04,.021)
  },
  '해삼':(c,g)=>{
    // A plump red one: soft pointed bumps in rows and a flower of feelers at the mouth.
    const rings=smooth([[0,.29,.06,.06,.06],[.015,.22,.115,.11,.115],[.03,.05,.14,.13,.14],[.02,-.12,.125,.12,.125],[0,-.26,.07,.07,.075],[-.005,-.3,.03,.03,.03]],14)
    g.add(hull(rings,(_,h)=>h<-.6?pale(c,.35):h>.6?mix(c,0,.12):c,12))
    for(let j=0;j<6;j++)for(const a of [-1.25,-.45,.45,1.25]){
      const u=.2-j*.085+(Math.abs(a)>1?.04:0),r=.135-.9*(u-.02)**2,bump=new T.Mesh(new T.ConeGeometry(.03,.075,6),paint(pale(c,.42)))
      const out=new V(Math.cos(a),0,Math.sin(a))
      bump.position.set(.025+out.x*r,u,out.z*r)
      bump.quaternion.setFromUnitVectors(new V(0,1,0),out)
      g.add(bump)
    }
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4
      g.add(hull([[Math.cos(a)*.03,.28,.012,.012,.012],[Math.cos(a)*.085,.35,.01,.01,.01]],()=>0xffd9a0,5).translateZ(Math.sin(a)*.055),ball(0xffe9bd,Math.cos(a)*.09,.36,Math.sin(a)*.06,.02))
    }
  },
  '클리오네':(c,g)=>{
    const glass=new T.Mesh(hull(smooth([[0,.3,.05,.05,.045],[0,.25,.085,.085,.075],[0,.17,.06,.06,.055],[0,.08,.095,.095,.08],[0,-.08,.075,.075,.065],[0,-.25,.03,.03,.028],[0,-.33,.006,.006,.006]],18),()=>c,12).geometry,paint(c,.62))
    glass.renderOrder=2
    // The orange heart shows through.
    g.add(glass,hull(smooth([[0,.1,.015,.015,.015],[0,.04,.045,.045,.04],[0,-.05,.035,.035,.03],[0,-.13,.008,.008,.008]],9),u=>u<.6?0xff6a3a:0xffa35c,8),ball(0xff8a5a,0,.265,-.01,.03,.028,.025))
    for(const s of [-1,1]){
      const wing=plate([[0,.045],[.1,.1],[.21,.1],[.25,.04],[.19,-.03],[.08,-.05],[0,-.03]].map(([x,y])=>[x*s,y]),0xf2fbff,0,.014)
      wing.material=paint(0xf2fbff,.8)
      wing.name='limb'
      wing.position.set(s*.065,.1,0)
      wing.rotation.z=wing.userData.rest=s*.18
      g.add(wing,hull([[s*.035,.36,.004,.004,.004],[s*.03,.29,.02,.02,.018]],()=>0xffb08a,6))
      eye(g,s*.036,.245,.07,.014)
    }
  },
  '앵무조개':(c,g)=>{
    // A shell grown along a spiral, striped on its upper half.
    const turns=Array.from({length:30},(_,j):Ring=>{
      const u=j/29,a=.5+u*Math.PI*2.35,d=.02+.15*u**1.5,r=.02+.125*u**1.35
      return [d*Math.cos(a),.05+d*Math.sin(a),r,r,r*.86]
    })
    g.add(hull(turns,(u,h)=>u>.97?0x6b2f1f:Math.floor(u*29)%4<2&&u<.86&&h<.75?0xb4532c:c,12))
    const [x,y]=turns[29],away=.5+Math.PI*2.35+Math.PI/2
    const face=new T.Group()
    face.position.set(x,y,0)
    face.rotation.z=away+Math.PI/2
    g.add(face)
    face.add(ball(0xe9a57e,0,-.01,0,.115,.07,.095))
    for(let j=-3;j<=3;j++)limb(face,j*.026,-.05,j%2?.03:-.03,.16-.012*Math.abs(j),.017,j*.2,j*.012,0xf3bd98)
    eyes(face,-.05,-.03,.088,.026)
  },
  '갯민숭달팽이':(c,g)=>{
    const gold=0xffd23f,wave=(j:number)=>j%2?1.1:.98
    const skirt=plate(Array.from({length:26},(_,j)=>{const a=j*Math.PI/13;return [.15*Math.sin(a)*wave(j),.3*Math.cos(a)*(j%2?1.02:1)]}),gold,0,.022)
    // Its skirt lies flat under the body, which stands on its belly (towards -x).
    skirt.rotation.y=Math.PI/2
    skirt.position.x=-.045
    g.add(skirt)
    g.add(hull(smooth([[-.01,.28,.04,.03,.05],[0,.2,.09,.04,.095],[0,.02,.105,.045,.115],[0,-.16,.075,.04,.085],[-.01,-.28,.02,.02,.025]],16),(u,h)=>h>.75&&u>.08?0xffffff:h>.2&&h<.6?mix(c,0,.2):c,14))
    for(const s of [-1,1])g.add(hull(smooth([[.17,.265,.012,.012,.012],[.125,.235,.02,.02,.018],[.06,.21,.014,.014,.014]],6),u=>u<.45?0xff7a3c:gold,6).translateZ(s*.04))
    for(let j=0;j<6;j++){
      const a=j*Math.PI/3
      g.add(hull([[.17,-.13+Math.cos(a)*.055,.005,.005,.01],[.12,-.13+Math.cos(a)*.035,.014,.014,.014],[.06,-.13,.01,.01,.01]],()=>0xff7a3c,5).translateZ(Math.sin(a)*.045))
    }
    eyes(g,.03,.235,.076,.014)
  },
  '정원장어':(c,g)=>{
    // Stands upright and peers sideways, the way they poke out of the sand.
    const rings=smooth([[.14,.33,.02,.02,.022],[.09,.36,.04,.038,.038],[.02,.36,.045,.042,.04],[-.035,.3,.042,.04,.038],[-.045,.18,.038,.038,.036],[.0,0,.036,.036,.034],[.03,-.2,.032,.032,.03],[-.01,-.38,.016,.016,.015],[-.03,-.45,.005,.005,.005]],34)
    g.add(hull(rings,(u,h,s)=>[.5,.7].some(x=>band(u,x,.028))||band(u,.34,.028)?0x33302e:u>.18&&(Math.floor(u*33)*5+Math.round(h*3)+(s>0?1:0))%7===0?0x4a4541:c))
    g.add(plate([...rings.slice(9).map(([x,y,up])=>[x-up-.02,y]),...rings.slice(9).reverse().map(([x,y])=>[x,y])],0xffe9b8,0,.01))
    eyes(g,.085,.375,.034,.024)
  }
}
const cast=new Map<string,T.Group>()
// Null for whatever is still drawn from simple blocks in catch.ts.
export function creature(name:string,color:number):T.Group|null{
  if(!looks[name]&&!others[name])return null
  let model=cast.get(name)
  if(!model){
    if(looks[name])model=fish(name,color)
    else others[name](color,model=new T.Group())
    cast.set(name,model)
  }
  return model.clone()
}
// Arms, wings and feelers wave while a catch is held up.
export function sway(model:T.Object3D,t:number){
  let n=0
  model.traverse(o=>{
    if(o.name!=='limb')return
    const {rest,axis}=o.userData,swing=.16*Math.sin(5*t+n++*(axis?Math.PI:1))
    if(axis)o.rotation.y=swing*1.6
    else o.rotation.z=rest+swing
  })
}
