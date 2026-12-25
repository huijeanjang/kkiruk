import {conditions} from '../base/settings'
import * as T from 'three'
import {box} from '../models/model'
export function sea(scene:T.Scene){
  const sky=new T.Color(0x99dcff), peach=new T.Color(0xffb388)
  scene.background=sky.clone()
  const fog=scene.fog=new T.Fog(0xbce7fb,24,126)
  const sun=new T.DirectionalLight(0xfff2da,1.85)
  sun.position.set(-5,9,4)
  const ambient=new T.HemisphereLight(0xffffff,0xc5e3ff,2.05)
  scene.add(sun,ambient)
  const water=box(scene,0x139ec6,480,.1,240,0,-.05,-110)
  const clouds:T.Group[]=[]
  const underCloud=new T.MeshBasicMaterial()
  const cloudPaint=new T.MeshBasicMaterial()
  for(const [x,y,z,k] of [[-19,11,-33,1],[21,13,-34,1.3],[-8,14,-31,.48],[7,8,-31,.39],[-34,6,-38,.63],[-8.5,8.4,-40,.58],[11.5,5,-42,.69],[-4.5,4.6,-54,.28]]){
    const cloud=new T.Group()
    clouds.push(cloud)
    scene.add(cloud)
    cloud.userData.x=x
    const cloudGeo=new T.SphereGeometry(1,9,6)
    for(const [dx,dy,rx,ry] of [[0,.25,6,.79],[-3.1,.77,2.4,1.1],[-.7,1.49,2.64,2.16],[1.92,.98,2.3,1.52],[4.25,.52,1.74,.79]]){
      const puff=new T.Mesh(cloudGeo,cloudPaint)
      puff.scale.set(rx*k,ry*k,1.05*k)
      puff.position.set(dx*k,y+dy*k,z)
      cloud.add(puff)
    }
    const shadow=new T.Mesh(cloudGeo,underCloud)
    shadow.scale.set(5.9*k,.50*k,1.17*k)
    shadow.position.set(.26*k,y-.14*k,z+.14*k)
    cloud.add(shadow)
  }
  for(const [x,z,k] of [[-33,-48,1],[30,-54,.77],[-14,-50,.36],[10,-51,.25]]){
    for(let j=0;j<4;j++){
      const hill=new T.Mesh(new T.ConeGeometry((10-j)*k,(4+j%2*2)*k,5),new T.MeshLambertMaterial({color:j%2?0x569da4:0x41869b,flatShading:true}))
      hill.position.set(x+(j-1.5)*6*k,-.3,z+j)
      scene.add(hill)
    }
  }
  const foam=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),320)
  const cool=[0x65d5df,0xc6f7f8,0x078bb8].map(c=>new T.Color(c))
  const warm=[0xb998bf,0xffcab4,0x655882].map(c=>new T.Color(c))
  const crest=new T.Color()
  let lastStrength=-1
  foam.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(foam)
  const ripples=Array.from({length:320},(_,i)=>{
    const z=4+Math.random()*32
    foam.setColorAt(i,new T.Color([0x65d5df,0xc6f7f8,0x078bb8][i%3]))
    const m=new T.Object3D()
    m.scale.set(.23+Math.random()*1.52,.014,.065+Math.random()*.16)
    m.position.set((Math.random()-.5)*z*2.6,.015,-z)
    return m
  })
  const rail=new T.Group()
  scene.add(rail)
  for(const y of [1.81,1.21])box(rail,0xffffff,30,.12,.14,0,y,0)
  for(let x=-11;x<12;x+=2)box(rail,0xf5f9ff,.115,1.8,.115,x,.9,0)
  // Deck, toe board and shaded plank seams share the rail's local frame.
  box(rail,0x986947,30,.24,11,0,.59,5.36)
  for(let j=0;j<19;j++){
    box(rail,[0xd4a473,0xdeaf7c,0xd9a775,0xe2b585][j%4],30,.065,.385,0,.743,.1+j*.4)
  }
  box(rail,0xeaf3fa,30,.19,.19,0,.84,0)
  for(let x=-11;x<12;x+=2)box(rail,0xc4dae6,.24,.09,.26,x,.81,0)
  rail.position.z=-4
  rail.rotation.y=.055
  const disc=new T.Mesh(new T.CircleGeometry(3,20),new T.MeshBasicMaterial({color:0xfff3bd,fog:false}))
  disc.material.transparent=true
  scene.add(disc)
  const glow=new T.Mesh(new T.SphereGeometry(140,32,18),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,transparent:true,
    uniforms:{amount:{value:0},night:{value:0},dusk:{value:0},dawn:{value:0},cloud:{value:0},lightDir:{value:new T.Vector3()}},
    vertexShader:`varying vec3 ray;
      void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float amount,night,dusk,dawn,cloud;
      uniform vec3 lightDir;
      varying vec3 ray;
      void main(){
        vec3 dir=normalize(ray);
        float h=max(0.,dir.y);
        vec3 sky=mix(vec3(1.,.57,.235),vec3(1.,.285,.32),smoothstep(.01,.21,h));
        sky=mix(sky,vec3(.32,.21,.51),smoothstep(.11,.54,h));
        sky=mix(sky,vec3(.075,.10,.31),smoothstep(.38,.95,h));
        float d=distance(dir,lightDir);
        sky=mix(sky,vec3(1.,.81,.37),.86*exp(-d*8.));
        vec3 day=mix(vec3(.73,.985,1.),vec3(.058,.575,1.),smoothstep(.0,.32,h));
        day=mix(day,vec3(.012,.226,.79),smoothstep(.16,.73,h));
        day=mix(day,vec3(1.,.98,.79),.72*exp(-d*8.)+.25*exp(-d*23.));
        vec3 early=mix(vec3(.65,.84,.97),vec3(.21,.46,.8),smoothstep(.0,.17,h));
        early=mix(early,vec3(.055,.09,.32),smoothstep(.10,.55,h));
        early=mix(early,vec3(.985,.83,.84),.72*exp(-d*7.7));
        sky=mix(sky,early,dawn);
        vec3 dark=mix(vec3(.074,.132,.23),vec3(.009,.022,.095),smoothstep(.0,.34,h));
        dark=mix(dark,vec3(.003,.005,.035),smoothstep(.35,.77,h));
        dark+=vec3(.29,.39,.48)*(.35*exp(-d*10.)+.42*exp(-d*28.))*(1.-cloud);
        sky=mix(mix(day,sky,dusk),dark,night);
        vec3 haze=mix(vec3(.69,.79,.82),vec3(.216,.33,.48),smoothstep(0.,.65,h));
        sky=mix(sky,haze*(1.-.88*night),cloud*.84);
        gl_FragColor=vec4(sky,amount);
        #include <colorspace_fragment>
      }`
  }))
  glow.renderOrder=-10
  scene.add(glow)
  const shine=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({color:0xffdc88,transparent:true,depthWrite:false,fog:false}),104)
  const flecks=Array.from({length:shine.count},(_,i)=>({z:7+Math.pow(i/shine.count,1.8)*63,seed:Math.random()*9}))
  shine.frustumCulled=false
  scene.add(shine)
  const rose=new T.Color(0xff937e),cream=new T.Color(0xffcaaf)

  const blue=water.material.color.clone(),dusk=new T.Color(0x485899),haze=scene.fog.color.clone()
  const drops=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({color:0xe3f6ff,transparent:true,opacity:.69}),750)
  const particle=new T.Object3D()
  const seeds=Array.from({length:drops.count},()=>new T.Vector3(Math.random()*38-19,Math.random()*17,-1-Math.random()*21))
  drops.frustumCulled=false
  const flakes=drops.clone()
  flakes.material=drops.material.clone()
  scene.add(drops,flakes)
  const starGeo=new T.BufferGeometry().setFromPoints(seeds.map(p=>new T.Vector3(p.x*4,3+p.y*2.85,-66)))
  starGeo.setAttribute('seed',new T.Float32BufferAttribute(seeds.map(()=>Math.random()),1))
  const stars=new T.Points(starGeo,new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{clock:{value:0},alpha:{value:0}},
    vertexShader:`attribute float seed;uniform float clock;varying vec3 tint;varying float brightness;
      void main(){
        float power=pow(seed,3.);
        float tone=fract(seed*67.);
        tint=tone<.18?vec3(1.,.79,.61):tone>.77?vec3(.58,.81,1.):vec3(.91,.92,1.);
        brightness=(.26+.54*power)*(.91+.09*sin(clock*(.53+seed)+seed*277.));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize=3.+4.5*power;
      }`,
    fragmentShader:`varying vec3 tint;varying float brightness;uniform float alpha;
      void main(){
        vec2 r=gl_PointCoord-.5;
        float a=.74*exp(-dot(r,r)*75.)+.26*exp(-dot(r,r)*14.);
        gl_FragColor=vec4(tint,brightness*alpha*a);
      }`
  }))
  stars.renderOrder=-5
  scene.add(stars)
  const noonSea=new T.Color(0x029fbc),earlySea=new T.Color(0x447ca8)
  const earlyLight=new T.Color(0xbddaff),earlyHaze=new T.Color(0xb4d2eb)
  const glints=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({color:0xf3ffff,transparent:true,depthWrite:false,fog:false}),96)
  glints.frustumCulled=false
  scene.add(glints)
  const midnight=new T.Color(0x122749),grey=new T.Color(0x9cb3c3),deep=new T.Color(0x17355c)
  return (t:number)=>{
    const {h,w,oldH,oldW,mix}=conditions(t)
    const blend=(a:number,b:number)=>a+(b-a)*mix
    const weight=(key:string)=>blend(Number(oldW===key),Number(w===key))
    const sunAngle=(hour:number)=>Math.max(0,1-Math.abs(Math.abs(hour-12)-6)/2.8)
    const evening=blend(sunAngle(oldH),sunAngle(h))
    const night=blend(T.MathUtils.smoothstep(Math.abs(oldH-12),6,8),T.MathUtils.smoothstep(Math.abs(h-12),6,8))
    const overcast=.94*(1-weight('clear'))-.27*weight('cloud')
    // The gulls read these to hunch in the rain and puff up in the snow.
    scene.userData.rain=weight('rain')
    // A shaken snow globe adds a flurry of its own to any weather.
    const flurry:number=scene.userData.flurry??0
    scene.userData.snow=Math.max(weight('snow'),flurry*.7)
    scene.userData.cloud=weight('cloud')
    scene.userData.daylight=(1-evening)*(1-night)
    scene.userData.darkness=Math.max(night,.55*evening,.37*overcast)
    const dawn=blend(oldH<12?sunAngle(oldH):0,h<12?sunAngle(h):0)
    const day=(1-evening)*(1-night)*(1-overcast)
    const background=scene.background as T.Color
    background.copy(sky).lerp(peach,evening).lerp(grey,overcast).lerp(midnight,night)
    fog.color.copy(haze).lerp(background,.58+.42*night)
    fog.far=126-90*weight('fog')-61*weight('rain')
    fog.near=24-20*weight('fog')
    water.material.color.copy(blue).lerp(noonSea,day).lerp(dusk,evening).lerp(earlySea,dawn).lerp(grey,overcast*.33).lerp(deep,night)
    glints.visible=day>.005
    if(glints.visible){
      glints.material.opacity=day*.91
      for(let j=0;j<48;j++){
        const z=5+(j*7.257)%26
        const pulse=Math.max(0,Math.cos(t*(1.4+j%4*.38)+j*17.91))**9
        particle.position.set((Math.sin(j*13.27)*.39+.056)*z,.051+.018*Math.cos(t+j),-z)
        particle.rotation.set(-Math.atan2(3.2,z),0,0)
        const size=(z*.005+.024)*pulse
        particle.scale.set(1.55*size,.19*size,1)
        particle.updateMatrix();glints.setMatrixAt(j*2,particle.matrix)
        particle.scale.set(.16*size,.94*size,1)
        particle.updateMatrix();glints.setMatrixAt(j*2+1,particle.matrix)
      }
      glints.instanceMatrix.needsUpdate=true
    }
    sun.intensity=(1.85-.79*evening)*(1-.65*overcast)*(1-.82*night)
    ambient.intensity=2.05-1.23*night-.24*dawn
    ambient.color.setHex(0xffffff).lerp(new T.Color(0xaccbff),night)
    stars.visible=night*weight('clear')>.001
    stars.material.uniforms.alpha.value=night*weight("clear")
    stars.material.uniforms.clock.value=t
    disc.material.opacity=1-T.MathUtils.smoothstep(overcast,.46,.92)
    disc.visible=disc.material.opacity>.001
    disc.material.color.setHex(0xfff3bd).lerp(new T.Color(0xe3f6ff),night).lerp(new T.Color(0xfffff1),Math.max(dawn,day))
    const strength=(evening-dawn)*(1-overcast)*(1-night)
    if(Math.abs(strength-lastStrength)>.01){
      for(let i=0;i<foam.count;i++)foam.setColorAt(i,crest.copy(cool[i%3]).lerp(warm[i%3],strength))
      foam.instanceColor!.needsUpdate=true
      lastStrength=strength
    }
    disc.position.set(blend(oldH<12?-1:1,h<12?-1:1)*(14-8*evening-6*night-3.8*day),23-16*evening-4*night-1.6*dawn,-60)
    disc.scale.setScalar(1-.29*night)
    const reflection=Math.max(strength,.55*night*(1-overcast),.84*dawn*(1-overcast),day*.91)
    glow.visible=true
    shine.visible=reflection>.001
    glow.material.uniforms.amount.value=1
    glow.material.uniforms.cloud.value=overcast
    glow.material.uniforms.dusk.value=evening
    glow.material.uniforms.dawn.value=evening>0?dawn/evening:0
    glow.material.uniforms.night.value=night
    glow.material.uniforms.lightDir.value.copy(disc.position).normalize()
    cloudPaint.color.set(0xffffff).lerp(cream,strength).lerp(grey,overcast).lerp(midnight,night*.84)
    cloudPaint.color.lerp(earlyHaze,dawn*.74)
    underCloud.color.copy(cloudPaint.color).lerp(earlyLight,.46*(1-night)).multiplyScalar(.83)
    fog.color.lerp(rose,strength*.66).lerp(earlyHaze,dawn*.87)
    fog.far*=1-.34*dawn
    sun.color.set(0xfff2da).lerp(cream,strength).lerp(earlyLight,dawn)
    if(shine.visible){
      shine.material.opacity=.87*reflection
      shine.material.color.setHex(0xffdc88).lerp(new T.Color(0x94c7ed),night).lerp(earlyLight,dawn).lerp(new T.Color(0xf6ffff),day)
      for(const [i,{z,seed}] of flecks.entries()){
        const phase=seed+t*(1.25+.17*seed)
        particle.position.set(z*(disc.position.x/60+.063*Math.sin(seed*13)+.015*Math.sin(phase)),.044,-z)
        particle.rotation.set(0,.025*Math.sin(phase),0)
        particle.scale.set(z*(.027+.023*Math.sin(phase)),.009,z*.009)
        particle.updateMatrix()
        shine.setMatrixAt(i,particle.matrix)
      }
      shine.instanceMatrix.needsUpdate=true
    }
    for(const layer of [drops,flakes]){
      const rain=layer===drops
      layer.material.opacity=(rain?weight('rain')*.35:Math.max(weight('snow')*.7,flurry*.95))*(1-night*.36)
      layer.visible=layer.material.opacity>.001
      if(!layer.visible)continue
      particle.rotation.set(0,0,0)
      particle.scale.set(rain?.013:.049,rain?.28:.05,.025)
      if(!rain)particle.scale.multiplyScalar(1+.35*flurry)
      particle.rotation.z=rain?.18:0
      seeds.forEach((p,i)=>{
        particle.position.set(p.x+Math.sin(t+p.y),17-(p.y+t*(rain?14:1.5))%17,p.z)
        particle.updateMatrix()
        layer.setMatrixAt(i,particle.matrix)
      })
      layer.instanceMatrix.needsUpdate=true
    }
    clouds.forEach((c,i)=>c.position.x=((c.userData.x+65+t*(.44+.11*i))%130)-65)
    for(const [i,m] of ripples.entries()){
      m.position.y=.008+.018*Math.sin(i+t*1.7)
      m.rotation.y=.042*Math.sin(i+t)
      m.updateMatrix()
      foam.setMatrixAt(i,m.matrix)
    }
    foam.instanceMatrix.needsUpdate=true
  }
}

