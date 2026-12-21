import {parcel} from './winter'
import {festive} from './settings'
import * as T from 'three'
import {box} from './model'

// Name, body plan, colour, maximum length in cm.
export type Entry=[string,string,number,number]
export const pools:Entry[][]=[
[
 ['멸치','long',0x89b2bf,17],['고등어','stripe',0x3876a1,52],['전갱이','fish',0x85aab7,43],['참돔','tall',0xf58880,81],['돌돔','stripe',0x90a8b4,62],
 ['갈치','long',0xc4dcea,148],['광어','flat',0x978762,94],['쥐치','tall',0xbaa76d,34],['방어','fish',0x468794,129],
 ['벵에돔','tall',0x526578,54],['우럭','stripe',0x726772,61],['망둥어','fish',0xc7a36c,23],['꽁치','long',0x468ac4,38],
 ['삼치','stripe',0x509ca0,98],['금태','tall',0xff6036,39],['숭어','fish',0x69858e,77],['노랑촉수','fish',0xffbe3c,32]
],[
 ['조개껍데기','shell',0xffcdb2,13],['복어','puff',0xe8c347,47],['흰동가리','stripe',0xff6925,12],['해파리','jelly',0xb792ee,42],['문어','octo',0xd05c56,115],
 ['갑오징어','squid',0xffd5b7,41],['불가사리','star',0xff7e34,28],['꽃게','crab',0x4394ad,26],['왕새우','shrimp',0xf39570,31],
 ['쥐가오리','ray',0x284268,520],['해마','horse',0xf5b225,21],['성게','urchin',0x4a355a,15],['개복치','sun',0x9ca8ac,250],
 ['청새치','sword',0x34649b,380],['아귀','angler',0x69537d,82],['곰치','eel',0x86ae47,120],['해삼','cucumber',0x825944,29]
],[
 ['왼쪽 장화','boot',0xf5af24,28],['김 빠진 캔','can',0xd74244,13],['구명환','ring',0xf25531,62],['바다에 빠진 키보드','keys',0x385588,44],
 ['메시지가 든 병','bottle',0x56ba95,23],['바퀴 빠진 카트','cart',0x89a3a9,91],['고무 오리','duck',0xf6c529,15],['짝 잃은 슬리퍼','sandal',0xec7da6,29]
],[
 ['방수 카메라','save',0xf6c637,14],['보물상자','chest',0xb27032,73],['왕관','crown',0xffc528,24],['작동하는 바다 포털','portal',0x7761e7,131],
 ['조이스틱','stick',0xe93d36,25],['티켓','ticket',0xfece68,11],['닻','anchor',0x516275,104],['낚싯줄을 낚은 낚싯대','rod',0x905f49,155],['크리스마스 선물','present',0xd92e31,32],['한쪽짜리 크리스마스 양말','sock',0xdd4431,38]
]]
export const tiers=['물고기','바다 생물','표류물','바다의 별난 물건']
export function draw(){
  const u=Math.random(),tier=u<.72?0:u<.94?1:u<.985?2:3
  if(festive()&&Math.random()<.06){
    const entry=pools[3].at(Math.random()<.5?-1:-2)!
    return {entry,tier:3,length:entry[3]}
  }
  const pool=tier===3?pools[3].slice(0,-2):pools[tier],entry=pool[Math.floor(Math.random()*pool.length)]
  return {entry,tier,length:Math.round(entry[3]*(tier<2?.35+.65*Math.random():1))}
}
// Bag icons: each catch is drawn once from its own model, lit like the sea, and kept as an image.
const portraits=new Map<string,string>()
let studio:{renderer:T.WebGLRenderer,scene:T.Scene,camera:T.OrthographicCamera}|null|undefined
const lying=['shrimp','eel','cucumber','sword','angler','sun','puff','rod','anchor']
export function portrait(entry:Entry){
  const cached=portraits.get(entry[0])
  if(cached)return cached
  if(studio===undefined){
    try{
      const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
      renderer.setPixelRatio(1)
      renderer.setSize(128,128)
      const scene=new T.Scene()
      const sun=new T.DirectionalLight(0xfff2da,1.85)
      sun.position.set(1,2,3)
      scene.add(sun,new T.HemisphereLight(0xffffff,0xc5e3ff,2.05))
      studio={renderer,scene,camera:new T.OrthographicCamera(-1,1,1,-1,.1,20)}
    }catch{studio=null}
  }
  if(!studio)return ''
  const {renderer,scene,camera}=studio
  const model=specimen(entry)
  // Fish and long creatures lie sideways, as they do on the rail.
  if(pools[0].includes(entry)||lying.includes(entry[1]))model.rotation.z=Math.PI/2
  model.rotation.y=.35
  scene.add(model)
  const box=new T.Box3().setFromObject(model),centre=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3())
  const half=Math.max(size.x,size.y)*.58
  camera.left=-half;camera.right=half;camera.top=half;camera.bottom=-half
  camera.position.set(centre.x,centre.y,centre.z+5)
  camera.lookAt(centre)
  camera.updateProjectionMatrix()
  renderer.render(scene,camera)
  scene.remove(model)
  const url=renderer.domElement.toDataURL('image/png')
  portraits.set(entry[0],url)
  return url
}
const navy=0x193048,white=0xfff8de,yellow=0xffbc38
const geometry=new T.SphereGeometry(1,8,6)
const paints=new Map<number,T.MeshLambertMaterial>()
export function specimen(entry:Entry){
  const [,type,c]=entry,g=new T.Group()
  function ball(color:number,x:number,y:number,w:number,h:number,z=0,d=.13){
    if(!paints.has(color))paints.set(color,new T.MeshLambertMaterial({color,flatShading:true}))
    const m=new T.Mesh(geometry,paints.get(color))
    m.position.set(x,y,z)
    m.scale.set(w,h,d)
    g.add(m)
    return m
  }
  function bar(color:number,x:number,y:number,w:number,h:number,angle=0,z=0,d=.09){
    const m=box(g,color,w,h,d,x,y,z)
    m.rotation.z=angle
    return m
  }
  function eyes(y:number){
    for(const s of [-1,1])ball(navy,s*.092,y,.031,.041,.141,.026)
  }
  const arms=(n:number,dist:number,len:number,w:number,color=c)=>{
    for(let j=0;j<n;j++){
      const a=j*2*Math.PI/n
      bar(color,-dist*Math.sin(a),dist*Math.cos(a),w,len,a)
    }
  }
  switch(type){
    case 'jelly':case 'octo':case 'squid':
      ball(c,0,.13,.24,type==='squid'?.32:.2)
      for(let j=-3;j<=3;j++)bar(c,j*.069,-.18,.038,.38-.05*Math.cos(j),j*.09)
      eyes(.13);break
    case 'shell':
      for(let n=-3;n<=3;n++)ball(n%2?c:white,.09*n,.04-.015*n*n,.09,.29).rotation.z=-n*.22
      break
    case 'star':case 'urchin':
      arms(type==='star'?5:19,.213,.318,type==='star'?.13:.032)
      ball(c,0,0,.2,.2);break
    case 'crab':
      ball(c,0,0,.25,.17);eyes(.08)
      for(const s of [-1,1]){
        for(let j=0;j<3;j++)bar(c,s*.25,-j*.065,.27,.032,-s*.59)
        bar(c,s*.264,.10,.24,.065,s*.75)
        ball(0xef6444,s*.36,.2,.092,.117)
      }break
    case 'shrimp':
      for(let n=0;n<7;n++){
        const r=.126-.011*n
        ball(n%2?0xffb587:c,.11*Math.sin(n*.56),.16-n*.082,r,.093,0,r)
      }
      ball(c,-.034,.24,.143,.16)
      for(const side of [-1,1]){
        bar(0xe87951,-.079+side*.055,-.378,.089,.163,side*.56)
        bar(c,-.066,.401,.015,.24,.49,side*.06,.015)
        for(let n=0;n<3;n++)bar(0xed865e,-.039,.124-.066*n,.016,.145,1.18,side*.055,.016)
        ball(navy,.018,.287,.029,.029,side*.122,.027)
      }
      break
    case 'horse':case 'eel':case 'cucumber':
      for(let j=0;j<10;j++)ball(c,.08*Math.sin(j*.72),.32-j*.074,.125-j*.006,.098)
      if(type==='horse')bar(c,.11,.32,.23,.065)
      if(type!=='cucumber')eyes(.34)
      break
    case 'boot':bar(c,-.08,.08,.25,.54);bar(c,.04,-.18,.49,.18);bar(navy,.04,-.29,.52,.055);break
    case 'can':case 'bottle':
      bar(c,0,0,.31,.48,0,0,.21);bar(white,0,0,.32,.14,.22,0,.22)
      bar(navy,0,.26,.32,.045)
      if(type==='bottle'){bar(c,0,.31,.12,.21);bar(yellow,0,.42,.14,.04)}
      break
    case 'ring':case 'portal':
      arms(16,.274,.094,.12)
      if(type==='ring')arms(4,.275,.106,.094,white)
      else {ball(0x5033ba,0,0,.18,.18);bar(yellow,0,0,.125,.125,.785,.156)}
      break
    // A yellow waterproof disposable camera: lens, viewfinder, flash and shutter button.
    case 'save':
      bar(c,0,0,.6,.38)
      bar(navy,0,-.14,.6,.07)
      ball(navy,.08,.01,.2,.2)
      ball(0x5f8fb0,.08,.01,.11,.11,.02)
      bar(white,-.19,.1,.13,.08)
      bar(navy,.2,.12,.09,.07)
      bar(0xe34434,-.17,.21,.1,.05)
      break
    case 'keys':case 'ticket':
      bar(c,0,0,.78,.36)
      for(let j=0;j<24;j++)bar(type==='keys'?white:navy,(j%8-3.5)*.09,(Math.floor(j/8)-1)*.093,.062,type==='keys'?.061:.023,0,.058)
      break
    case 'cart':
      for(let i=-3;i<=3;i++)bar(c,i*.097,.04,.025,.35)
      for(let i=-1;i<=1;i++)bar(c,0,.04+i*.153,.66,.028)
      bar(yellow,-.33,.255,.21,.055);ball(navy,.225,-.21,.07,.07)
      break
    case 'duck':ball(c,0,-.11,.302,.19);ball(c,.106,.136,.17,.17);ball(navy,.152,.172,.03,.03,.13);bar(0xff7722,.29,.085,.21,.085);break
    case 'sandal':ball(c,0,0,.18,.36);for(const s of [-1,1])bar(white,s*.061,.056,.05,.24,s*.55,.13);break
    case 'sock':parcel(g,true);break
    case 'present':case 'chest':{
      if(type==='present'){
        box(g,yellow,.109,.316,.48,0,-.112,0)
      }
      const lid=new T.Group()
      lid.name='lid'
      lid.position.set(0,.045,-.207)
      g.add(lid)
      bar(c,0,-.11,.78,.31,0,0,.43)
      bar(0x4e2930,0,.044,.73,.016,0,0,.39)
      for(const y of [-.23,.026])bar(0x613329,0,y,.81,.048,0,0,.46)
      for(let i=-2;i<=2;i++)bar(yellow,i*.133,.062,.114,.029,0,0,.18)
      box(lid,c,.79,.134,.43,0,.071,.207)
      box(lid,0xde8d42,.79,.062,.32,0,.166,.207)
      for(const side of [-1,1]){
        bar(yellow,side*.289,-.108,.061,.312,0,0,.47)
        box(lid,yellow,.063,.204,.443,side*.289,.1,.207)
        for(const y of [-.19,-.041])ball(navy,side*.289,y,.013,.013,.24,.009)
      }
      box(lid,yellow,.146,.157,.04,0,.005,.46)
      if(type==='present'){
        box(lid,yellow,.109,.22,.482,0,.11,.21)
        for(const side of [-1,1])box(lid,yellow,.26,.09,.113,side*.1,.274,.19).rotation.z=side*.43
      }
      box(lid,navy,.032,.066,.012,0,0,.486)
      break
    }
    case 'crown':bar(c,0,-.102,.64,.19);for(let j=-1;j<=1;j++){bar(c,j*.228,.054,.142,.31,-j*.34);ball(0xf64647,j*.277,.21,.056,.056)}break
    case 'stick':bar(navy,0,-.16,.59,.21);bar(white,0,.06,.062,.28);ball(c,0,.23,.115,.115);bar(c,.18,-.05,.095,.057);break
    case 'anchor':bar(c,0,0,.073,.68);bar(c,0,.17,.39,.059);for(const s of [-1,1])bar(c,s*.137,-.216,.353,.076,s*.62);break
    case 'rod':bar(c,0,0,.044,.84,-.46);ball(navy,-.07,-.157,.085,.085);bar(white,.17,.02,.009,.68);bar(0xe34434,.17,-.27,.06,.13);break
    default:{
      const w=type==='long'?.07:type==='flat'||type==='tall'?.214:type==='ray'?.39:['sun','puff','angler'].includes(type)?.28:.147
      ball(c,0,.056,w,.313)
      if(type!=='sun')for(const s of [-1,1])bar(c,s*.069,-.31,.108,.229,s*.68)
      for(const s of [-1,1])bar(c,s*w,.01,.092,.152,s*.69)
      if(type==='stripe')for(let j=-1;j<=1;j++)bar(entry[0]==='흰동가리'?white:navy,0,j*.123,.22,.037,0,.122)
      if(type==='angler'){bar(navy,0,.35,.03,.21);ball(yellow,0,.46,.06,.06)}
      if(type==='sword')bar(navy,0,.415,.024,.29)
      if(type==='puff')arms(16,.28,.111,.022)
      for(const s of [-1,1])ball(navy,s*w*.48,.227,.025,.03,.104,.02)
    }
  }
  return g
}
