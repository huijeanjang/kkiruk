import * as T from 'three'
import {conditions} from '../base/settings'
import {audio} from '../base/sound'
import {remember} from '../play/travel'

// Two rare sky moments: a rainbow when the rain clears in daylight, and far-off fireworks
// on a clear night. onBoom lets the gulls react to the first burst of a show.
export function skyshow(scene:T.Scene,onBoom:()=>void){
  const bow=new T.Mesh(new T.RingGeometry(27,31,96,1,0,Math.PI),new T.ShaderMaterial({
    transparent:true,depthWrite:false,fog:false,uniforms:{alpha:{value:0}},
    vertexShader:`varying float r;void main(){r=length(position.xy);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying float r;uniform float alpha;
      void main(){
        float u=(r-27.)/4.;
        vec3 c=u<.17?vec3(.55,.35,.95):u<.34?vec3(.3,.5,1.):u<.5?vec3(.35,.85,.55):u<.67?vec3(1.,.93,.4):u<.84?vec3(1.,.62,.3):vec3(1.,.36,.36);
        float edge=smoothstep(0.,.12,u)*smoothstep(1.,.88,u);
        gl_FragColor=vec4(c,alpha*edge*.55);
      }`
  }))
  bow.position.set(8,-4,-95)
  bow.visible=false
  bow.renderOrder=-4
  scene.add(bow)
  let bowAt=-100,wet=0

  const most=16,count=most*70
  const position=new Float32Array(count*3),color=new Float32Array(count*3)
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(position,3))
  geometry.setAttribute('color',new T.BufferAttribute(color,3))
  const sparks=new T.Points(geometry,new T.PointsMaterial({size:.55,vertexColors:true,transparent:true,depthWrite:false,fog:false,blending:T.AdditiveBlending}))
  sparks.frustumCulled=false
  sparks.visible=false
  scene.add(sparks)
  const palette=[0xff5a6e,0xffd65a,0x6ee0ff,0xb88cff,0x7dff9a,0xffffff].map(c=>new T.Color(c))
  type Burst={at:number,x:number,y:number,color:T.Color,dirs:T.Vector3[]}
  const bursts:Burst[]=[]
  let showAt=-100,due=-1,boomed=-1,forced=false,lasts=10
  const tint=new T.Color()

  function show(t:number,n=6,centre=0,gap=1.25){
    showAt=t
    lasts=n*gap+3
    boomed=-1
    bursts.length=0
    for(let k=0;k<n;k++){
      const dirs=Array.from({length:70},()=>new T.Vector3().randomDirection())
      bursts.push({at:t+.4+k*gap+Math.random()*gap*.4,x:centre+(n>6?((k*7)%n/n-.5)*34:-22+Math.random()*44),y:13+Math.random()*7,color:palette[(k+Math.floor(Math.random()*6))%6],dirs})
    }
    position.fill(-100)
    if(n===6)remember('멀리서 터진 불꽃놀이',4,'rare')
  }

  return Object.assign((t:number)=>{
    const {h,w}=conditions(t)
    const rain=scene.userData.rain??0,day=scene.userData.daylight??0
    // Rainbow: the moment the rain lets up in daylight.
    if(rain>.6)wet=1
    if(wet&&rain<.25){wet=0;if(day>.4)bowAt=t}
    const age=t-bowAt
    const strength=age<0||age>48?0:Math.min(1,age/6,(48-age)/8)*Math.max(0,day)
    bow.visible=strength>.003
    bow.material.uniforms.alpha.value=strength

    // Fireworks: rarely, once it is properly dark and dry.
    const night=(h>=20||h<=3)&&w!=='rain'&&w!=='fog'
    if(!night)due=-1
    else if(due<0)due=t+150+Math.random()*260
    if(forced||night&&t>due&&t-showAt>20){forced=false;due=t+240+Math.random()*360;show(t)}
    const live=t-showAt<lasts
    sparks.visible=live
    if(!live)return
    for(let k=0;k<bursts.length;k++){
      const b=bursts[k],u=t-b.at
      if(u>=0&&boomed<k){boomed=k;audio('boom');if(k===0)onBoom()}
      for(let j=0;j<70;j++){
        const n=(k*70+j)*3
        if(u<-.8||u>2.4){position[n+1]=-100;continue}
        if(u<0){
          // The rising trail: one bright point climbing to the burst.
          const rise=1+u/.8
          position[n]=b.x;position[n+1]=j?-100:b.y-9*(1-rise);position[n+2]=-70
          color[n]=color[n+1]=color[n+2]=.9
          continue
        }
        const d=b.dirs[j],spread=7*(1-Math.exp(-u*2.6))
        position[n]=b.x+d.x*spread
        position[n+1]=b.y+d.y*spread-1.2*u*u
        position[n+2]=-70+d.z*spread*.5
        const fade=Math.max(0,1-u/2.4)
        tint.copy(b.color).multiplyScalar(fade*(.7+.3*Math.sin(u*30+j)))
        color[n]=tint.r;color[n+1]=tint.g;color[n+2]=tint.b
      }
    }
    geometry.attributes.position.needsUpdate=true
    geometry.attributes.color.needsUpdate=true
  },{
    // Test panel.
    rainbow:(t:number)=>{bowAt=t-6},
    fireworks:()=>{forced=true},
    // The big show when the whole bag is full, over the lighthouse.
    celebrate:(t:number)=>show(t,most,-13,.8)
  })
}
