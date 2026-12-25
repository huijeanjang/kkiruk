import {count as stat,caughtOne} from '../base/stats'
import {innerWidth,innerHeight} from '../base/viewport'
import {journal as showHistory,remember,known,finds,takeFind,festiveLoot,everydayFinds,everydayLoot} from '../play/travel'
import * as T from 'three'
import {box} from '../models/model'
import {pole,spray} from './fishingFX'
import {audio} from '../base/sound'
import {type Entry,draw,pick,seasonal,spent,pools,specimen,tiers,portrait} from './catch'
import {snackFloat} from './rewards'
import {sway} from '../models/creatures'
import {shelf} from './prizes'
import {t,t as say,ko,word} from '../base/i18n'

const V=T.Vector3,clamp=T.MathUtils.clamp
const ui=(name:string)=>document.getElementById(name)!
const haul=ui('haul'),journal=ui('journal')
type State='idle'|'cast'|'wait'|'bite'|'wind'|'show'|'release'|'stolen'
type RecordRow={count:number,best:number,kept:number}
let book:Record<string,RecordRow>={}
try{book=JSON.parse(localStorage.getItem('gull-log')||'{}')||{}}catch{}
// Renamed catches: move records saved under the old names.
for(const [old,name] of [["다음 판 입장권","티켓"],["수압에 눌린 보물상자","보물상자"],["심해용 조이스틱","조이스틱"],["잠수왕의 왕관","왕관"],["세이브 포인트 부표","방수 카메라"],["부표","방수 카메라"],["선장의 비상용 닻","닻"]])if(book[old]){
  const a=book[old],b=book[name]
  book[name]=b?{count:a.count+b.count,best:Math.max(a.best,b.best),kept:a.kept+b.kept}:a
  delete book[old]
}
const caught=(name:string)=>!!book[name]
// Which sections are complete, leaving out what only turns up at Christmas.
export const filled=()=>pools.map(pool=>pool.every(e=>seasonal(e)||caught(e[0])))
// Everything ever landed.
export const casts=()=>Object.values(book).reduce((n,row)=>n+row.count,0)
// Test panel: everything not caught yet, seasonal catches included, one of each kept.
export function fill(){
  for(const [name,,,size] of pools.flat())if(!book[name])book[name]={count:1,best:size,kept:1}
  log()
}
export function log(){
  try{localStorage.setItem('gull-log',JSON.stringify(book))}catch{}
  const list=ui('entries')
  list.replaceChildren()
  let found=0,all=0,bonus=0
  pools.forEach((pool,i)=>{
    const heading=document.createElement('h4'),count=document.createElement('span')
    const grid=document.createElement('div')
    grid.className='slots'
    heading.textContent=t(tiers[i])
    heading.append(count)
    list.append(heading,grid)
    let mine=0,extra=0
    // Slots keep the pool order, so every catch always lands in the same place.
    pool.forEach(entry=>{
      const name=entry[0],row=book[name]
      if(!row){
        grid.append(Object.assign(document.createElement('i'),{textContent:seasonal(entry)?'❄':'?'}))
        return
      }
      if(seasonal(entry))extra++
      else mine++
      const slot=document.createElement('button'),icon=new Image()
      slot.dataset.name=name
      slot.setAttribute('aria-label',word(name))
      slot.title=word(name)
      icon.alt=''
      icon.src=portrait(entry)
      slot.append(icon)
      // A number is how many uses are left; a dot marks what can be taken out again and again.
      if(row.kept)slot.append(Object.assign(document.createElement('b'),spent(entry)?{textContent:String(row.kept)}:{className:'dot'}))
      grid.append(slot)
    })
    const size=pool.filter(e=>!seasonal(e)).length
    count.textContent=mine+' / '+size+(extra?' +'+extra:'')
    found+=mine
    all+=size
    bonus+=extra
  })
  ui('bagCount').textContent=found+' / '+all+(bonus?' +'+bonus:'')
  shelf(caught,casts)
  ui('total').textContent=''
}
export function fishing(scene:T.Scene,camera:T.PerspectiveCamera,notify:(s:string)=>void,place:(e:Entry)=>false|void,equip:()=>void,prize:(index:number)=>T.Group){
  log()
  const rod=new T.Group(),bob=new T.Group(),handle=new T.Group(),catchFish=new T.Group()
  camera.add(rod)
  rod.add(handle)
  scene.add(bob,catchFish)
  const flex=pole(rod),fx=spray(scene)
  const butt=[box(rod,0xdba05e,.055,.26,.055,0,-.41,0),box(rod,0x27394d,.026,.14,.026,0,-.32,0)]
  handle.position.set(-.045,-.19,.069)
  const spool=new T.Mesh(new T.CylinderGeometry(.084,.084,.059,14),new T.MeshLambertMaterial({color:0xc2d3d6}))
  spool.rotation.x=Math.PI/2
  handle.add(spool)
  box(handle,0x233448,.022,.134,.025,0,.06,.052)
  box(handle,0xe58e38,.045,.045,.083,0,.122,.089)
  box(bob,0xff4f28,.14,.27,.14,0,.095,0)
  box(bob,0xfff8e3,.16,.13,.16,0,-.05,0)
  // Rewards: a giant shrimp chip for a float and a golden rod.
  const plain=[...bob.children],{g:chip,body:chipBody}=snackFloat()
  chip.visible=false
  chip.scale.setScalar(.68)
  bob.add(chip)
  // Visiting gulls fall for it: they stay longer, peck at it, then tilt their heads.
  const leaveAt=()=>chip.visible?5:3.8
  const pecks=[.55,.95,1.35]
  let pecked=0
  const winder=[...handle.children]
  handle.add(flex.reel)
  flex.reel.visible=false
  let golden=false
  function dress(float:boolean,shiny:boolean){
    chip.visible=float
    for(const o of plain)o.visible=!float
    if(golden===shiny)return
    golden=shiny
    flex.gild(shiny)
    flex.reel.visible=shiny
    for(const o of [...butt,...winder])o.visible=!shiny
  }
  const line=new T.Line(new T.BufferGeometry().setFromPoints(Array.from({length:17},()=>new V())),new T.LineBasicMaterial({color:0xf1fcff}))
  line.frustumCulled=false
  scene.add(line)
  const tip=new V(),origin=new V(),hook=new V(),finish=new V(),drop=new V()
  let state:State='idle',time=0,start=0,next=0,progress=0,spin=0,lastTick=0
  // Test panel: the next cast lands this entry, and no gull steals it.
  let rigged:Entry|undefined,testCatch=false,testChase=false,testSit=false
  let viewing=false
  let landed=draw(caught),dash=false,jump=false,pirate=false,seen=false,active=false
  let carrier:T.Group|undefined,percher:T.Group|undefined
  journal.onclick=()=>{log();showHistory();document.querySelectorAll<HTMLElement>('dialog section').forEach(s=>s.hidden=s.id!=='log');document.querySelector('dialog')!.showModal()}
  const struggle=1.04
  let windowTime=1.22,perfect=false,lastSplash=-10,deep=false,stirred=false
  let backlash=0,tension=0,pullAt=-10
  // Before a bite the float twitches: small taps, and now and then a dip that almost goes
  // under and bobs back up. Times are seconds before the bite, so they follow `next`.
  type Twitch={at:number,depth:number,len:number,fake:boolean,done:boolean}
  let twitches:Twitch[]=[]
  function plan(){
    twitches=[]
    if(trick)return
    let at=-.42-Math.random()*.12
    twitches.push({at,depth:.07+Math.random()*.04,len:.2,fake:false,done:false})
    const fakeOut=Math.random()<.62
    for(let k=0;k<1+Math.floor(Math.random()*3);k++){
      at-=.42+Math.random()*.6
      if(at<-2.7)break
      const fake=fakeOut&&k===0&&at<-.9
      twitches.push({at,depth:fake?.27+Math.random()*.08:.05+Math.random()*.07,len:fake?.52:.17+Math.random()*.06,fake,done:false})
      // A quick second tap right after, like a fish mouthing the bait.
      if(!fake&&Math.random()<.4)twitches.push({at:at+.24,depth:.05,len:.15,fake:false,done:false})
    }
  }
  // Placed from the catch's own path, so the miss always lines up with it.
  function chase(a:number){
    const jaw=predator.userData.jaw as T.Group
    const side=new V(1,0,0).applyQuaternion(camera.quaternion)
    side.y=0
    side.normalize()
    predator.rotation.set(0,Math.atan2(-side.z,side.x),0)
    let back=0,y=-.08+.03*Math.sin(a*30),tilt=0,open=0
    // Out in open water, well before the catch reaches the rail.
    if(a<.2){
      // Trailing just under the surface, closing in from behind.
      back=.6+1.6*(1-a/.2)
    }else if(a<.36){
      const s=(a-.2)/.16
      back=.6-.45*s
      y=-.08+(hook.y-.62+.08)*Math.sin(Math.PI*.5*s)
      tilt=.7*s
      open=Math.sin(Math.PI*Math.min(1,s*1.4))
      if(chaseStep===0){chaseStep=1;fx.splash(predator.position,1.05);audio('water');remember('큰 물고기가 쫓아왔다',.3,'rare')}
    }else{
      const s=Math.min(1,(a-.36)/.24)
      back=.15-.5*s
      const peak=hook.y-.62
      y=peak+(-.9-peak)*s*s
      tilt=.7-1.6*s
      if(chaseStep===1&&y<0){chaseStep=2;fx.splash(predator.position,.95);audio('water')}
    }
    predator.position.copy(hook).addScaledVector(side,-back)
    predator.position.y=y
    predator.rotation.z=tilt
    jaw.rotation.z=-.75*open
    predator.visible=a<.6||y>-.6
  }
  // Fast drop, slower rise.
  function twitch(elapsed:number){
    let y=0
    for(const w of twitches){
      const u=(elapsed-w.at)/w.len
      if(u<=0||u>=1)continue
      y+=w.depth*(u<.28?T.MathUtils.smoothstep(u,0,.28):1-T.MathUtils.smoothstep(u,.28,1))
    }
    return y
  }
  const reelOrigin=new V(),right=new V(),haulPoint=new V()
  function movingSpot(t:number){
    return spot.set(2.26*Math.sin(t*.63),0,-15.4-2.18*Math.cos(t*.46))
  }
  let opened=-1
  function label(type:string){
    const verbs:Record<string,string>={present:'풀어 보기',sock:'걸기',chest:'열기',bottle:'편지 꺼내기',shell:'귀에 대기',keys:'연주',duck:'띄우기',crown:'씌우기',portal:'포털 열기',stick:'조종하기',save:'찍기'}
    ui('use').textContent=t(verbs[type]??'사용')
  }
  function reset(){
    opened=-1
    ui('release').hidden=false
    ui('use').hidden=false
    contest=0
    state='idle'
    viewing=false
    progress=0
    ui('keep').hidden=false
    pirate=false
    haul.hidden=true
    catchFish.visible=false
    if(catchFish.parent!==scene)scene.add(catchFish)
    catchFish.scale.setScalar(1)
  }
  ui('entries').onclick=e=>{
    const name=(e.target as HTMLElement).closest<HTMLElement>('[data-name]')?.dataset.name
    if(!name||!book[name])return
    if(state!=='idle'){ui('total').textContent=t('낚시를 마친 뒤 꺼낼 수 있다');return}
    const tier=pools.findIndex(pool=>pool.some(row=>row[0]===name))
    const entry=pools[tier].find(row=>row[0]===name)!
    const {best,kept}=book[name]
    landed={entry,tier,length:best}
    equip()
    document.querySelector('dialog')!.close()
    reset()
    state='show'
    start=time
    viewing=true
    catchFish.clear()
    catchFish.add(specimen(entry))
    ui('keep').hidden=true
    // Anything caught once can be looked at; only kept ones can be put to use.
    ui('use').hidden=!kept
    ui('release').textContent=t(kept?'다시 넣기':'닫기')
    label(entry[1])
    ui('name').textContent=spent(entry)?t(tier<2?'{name} · 최대 {best}cm · 보관 {kept}':'{name} · 보관 {kept}',{name,best,kept}):tier<2?t('{name} · 최대 {best}cm',{name,best}):word(name)
  }
  let trick=0,early=-10,hooked=false,recorded=false,contest=0
  // A big fish that sometimes chases a small catch: it trails the line with its fin up,
  // lunges at the catch with its mouth open, and drops back empty. Seen side-on, head to +x.
  const predator=new T.Group(),spot=new V()
  {
    const skin=new T.MeshLambertMaterial({color:0x2c6f8c,flatShading:true})
    const belly=new T.MeshLambertMaterial({color:0xa9d6df,flatShading:true})
    const top=new T.Mesh(new T.OctahedronGeometry(1),skin)
    top.scale.set(.62,.17,.2)
    top.position.y=.02
    const under=new T.Mesh(new T.OctahedronGeometry(1),belly)
    under.scale.set(.56,.13,.18)
    under.position.set(.02,-.035,0)
    predator.add(top,under)
    box(predator,0x245f79,.2,.18,.04,-.04,.2,0).rotation.z=-.5
    for(const s of [-1,1])box(predator,0x245f79,.26,.07,.04,-.7,s*.09,0).rotation.z=s*.62
    for(const s of [-1,1])box(predator,0x245f79,.14,.04,.03,.1,-.12,s*.1).rotation.z=.5
    for(const s of [-1,1]){
      box(predator,0xffffff,.07,.07,.02,.38,.06,s*.15)
      box(predator,0x10161d,.035,.045,.025,.395,.06,s*.155)
    }
    // Lower jaw, hinged at the back of the mouth.
    const jaw=new T.Group()
    jaw.position.set(.42,-.02,0)
    box(jaw,0x245f79,.24,.045,.16,.1,0,0)
    box(jaw,0xd94a4a,.18,.02,.12,.09,.03,0)
    predator.add(jaw)
    predator.userData.jaw=jaw
  }
  predator.visible=false
  scene.add(predator)
  predator.scale.setScalar(2.1)
  // 0 trailing, 1 lunged, 2 fell back.
  let chaseStep=0
  function cast(x:number,y:number,t:number){
    if(state==='show'&&['chest','present'].includes(landed.entry[1])&&opened<0){
      const ray=new T.Raycaster()
      ray.setFromCamera(new T.Vector2(2*x/innerWidth-1,1-2*y/innerHeight),camera)
      if(ray.intersectObject(catchFish,true).length)ui('use').click()
      return
    }
    if(state==='bite'){
      pullAt=t
      perfect=t-next<.32
      reelOrigin.copy(hook)
      reelOrigin.y=.025
      fx.splash(reelOrigin,perfect?1.25:.85)
      state='wind'
      start=t
      hooked=true
      audio('reel')
      return
    }
    if(state==='wind'&&contest>t){
      pullAt=t
      backlash=.16*(1-(contest-t)/struggle)
      contest=0
      audio('reel')
      return
    }
    if(state==='wait'){
      if(t-early<.16)return
      if(stirred){
        fx.splash(origin,.47)
        audio('water')
        reset()
        notify('물고기가 달아났다')
      }else{
        early=t
        stirred=true
        if(!trick&&next-t>.95)next-=.46
        fx.splash(origin,.23)
        audio('water')
      }
      return
    }
    if(state!=='idle')return
    state='cast'
    perfect=stirred=false
    backlash=0
    start=t
    early=-10
    progress=contest=0
    seen=hooked=recorded=false
    // Follow the tapped ray, keeping the float beyond the rail's sightline.
    camera.updateMatrixWorld()
    const dir=new V(2*x/innerWidth-1,1-2*y/innerHeight,.5).unproject(camera).sub(camera.position).normalize()
    const depth=dir.y<-.01?clamp(-camera.position.y/dir.y,11.6,23):21
    origin.copy(camera.position).addScaledVector(dir,depth)
    origin.y=0
    origin.z=Math.min(-10.9,origin.z)
    right.set(1,0,0).applyQuaternion(camera.quaternion)
    const shoal=origin.distanceTo(movingSpot(t))<2.45
    deep=shoal&&spot.z< -15.4
    landed=draw(caught)
    if(deep&&landed.tier===0){
      const rare=draw(caught)
      if(rare.tier>0)landed=rare
      else{
        const heavy=pools[0].filter(e=>e[3]>=90)
        landed.entry=pick(heavy,caught)
        landed.length=Math.round(landed.entry[3]*(.73+Math.random()*.27))
      }
    }else if(shoal&&landed.tier===0){
      const entry=pools[0].filter(e=>e[3]<48)
      landed.entry=pick(entry,caught)
      landed.length=Math.round(landed.entry[3]*(.48+.52*Math.random()))
    }
    // The chase is for small fish; a cued one picks a small catch.
    if(testChase&&!rigged&&landed.tier!==0){const small=pools[0];landed={entry:small[Math.floor(Math.random()*small.length)],tier:0,length:0};landed.length=Math.round(landed.entry[3]*.6)}
    if(rigged){
      landed={entry:rigged,tier:pools.findIndex(p=>p.includes(rigged!)),length:rigged[3]}
      rigged=undefined
    }
    const u=Math.random()
    const fooled=chip.visible?.1:0
    trick=testSit?1:testChase?3:u<.12+fooled?1:u<.21+fooled?2:u<.35+fooled&&landed.tier===0?3:0
    pecked=0
    testChase=testSit=false
    chaseStep=0
    next=t+(trick===1?leaveAt()+1.02:trick===2?4.82:shoal?2.4+Math.random()*.7:3.1+Math.random()*1.9)
    plan()
    windowTime=deep?.88:landed.tier>=2?1.46:1.03+.29*Math.random()
    dash=landed.length>=100&&landed.tier<2
    jump=landed.tier<2&&Math.random()<.48
    pirate=(landed.tier===0&&Math.random()<.37)||landed.entry[1]==='puff'
    if(testCatch)pirate=false
    testCatch=false
    catchFish.clear()
    catchFish.add(specimen(landed.entry))
    audio('throw')
  }
  function credit(){
    if(recorded)return
    recorded=true
    const {entry,length,tier}=landed,name=entry[0]
    const row=book[name]??={count:0,best:0,kept:0}
    row.count++
    stat('fish')
    stat('fish_tier'+tier)
    caughtOne(name)
    row.best=Math.max(length,row.best)
    log()
    if(tier<2&&length>known.best){
      known.best=length
      remember(ko('내 가장 큰 물고기 · {name} {length}cm',{name,length}),.32,'rare')
    }else if(tier>=2&&row.count===1)remember(ko('{name}까지 낚았다',{name}),.3,'rare')
    label(entry[1])
    ui('name').textContent=t('{name} · {length}cm',{name,length})+(row.count===1?'  ✦':'')
    ui('release').textContent=t(tier<2?'놓아주기':'치우기')
  }
  function land(){
    state='show'
    start=time
    credit()
    pirate=false
    audio('eat')
  }
  ui('use').onclick=()=>{
    if(state!=='show')return
    const [name,type]=landed.entry
    if(opened>=0)return
    if(type==='sock'&&place(landed.entry)===false)return
    if(!spent(landed.entry)){
      // Playing with it straight off the hook puts it in the bag too.
      if(!book[name].kept){
        book[name].kept=1
        log()
      }
    }else if(viewing){
      if(!book[name]?.kept)return
      book[name].kept--
      log()
    }
    if(type==='chest'||type==='present'){
      opened=time
      const missing=everydayFinds.filter(i=>!known.finds[i])
      const i=type==='present'?festiveLoot(true):missing.length?missing[Math.floor(Math.random()*missing.length)]:everydayLoot()
      takeFind(i)
      const loot=prize(i)
      loot.visible=true
      loot.name='loot'
      loot.scale.setScalar(0)
      catchFish.children[0].add(loot)
      ui('keep').hidden=ui('use').hidden=true
      ui('release').textContent=t('닫기')
      ui('name').textContent=t('철컥…')
      loot.userData.label=finds[i].name
      audio('reel')
      return
    }
    if(type!=='sock')place(landed.entry)
    reset()
  }
  ui('keep').onclick=()=>{
    if(state!=='show'||viewing||opened>=0)return
    book[landed.entry[0]].kept++
    log()
    reset()
    notify('낚시 가방에 넣었다')
  }
  ui('release').onclick=()=>{
    if(state!=='show')return
    if(opened>=0&&time-opened<.8)return
    if(opened>=0||viewing||landed.tier>=2){reset();return}
    state='release'
    pirate=false
    start=time
    drop.copy(catchFish.position)
    haul.hidden=true
  }
  function update(on:boolean,t:number){
    const dt=clamp(t-time,0,.05)
    time=t
    fx.update(dt,on)
    active=on
    rod.visible=on&&!viewing
    journal.hidden=false
    if(!on&&state!=='idle')reset()
    let age=t-start
    const elapsed=t-next
    const pending=state==='cast'||state==='wait'
    const sitting=trick===1&&pending&&age>1.8&&age<leaveAt()
    const snatch=trick===2&&pending&&age>1.6&&age<4.1
    const showSpot=on&&state==='idle'
    movingSpot(t)
    if(showSpot&&t-lastSplash>1.72){fx.splash(spot,.29);lastSplash=t}
    predator.visible=on&&trick===3&&state==='wind'&&chaseStep<3
    if(state==='cast'&&age>.99){state='wait';audio('water');fx.splash(origin,.67)}
    if(state==='wait'&&t>=next){
      state='bite'
      fx.splash(origin,1.18)
      lastSplash=t
      audio('strike')
      if(pirate)audio('call')
    }
    if(state==='wait')for(const w of twitches){
      // A deep fake-out stirs the water a little, like the real thing but smaller.
      if(w.done||elapsed<w.at)continue
      w.done=true
      if(w.fake){fx.splash(origin,.3);audio('water')}
    }
    if(state==='bite'&&t-lastSplash>.29){fx.splash(origin,.49);lastSplash=t}
    if(state==='bite'&&elapsed>windowTime){
      fx.splash(origin,.74)
      // A stolen fish was never landed, so it stays out of the bag and the records.
      if(pirate&&carrier){
        steal()
        age=0
      }else{reset();stat('fish_missed');notify('입질이 끊겼다')}
    }
    if(state==='wind'){
      if(dash&&progress>.45&&contest===0&&!seen){
        seen=true
        contest=t+struggle
        fx.splash(hook,1.23)
        audio('strike')
      }
      if(contest&&t>=contest){
        contest=0
        state='release'
        drop.copy(catchFish.position)
        start=t
        age=0
        progress=0
        notify('줄이 풀렸다…')
      }else if(!contest)progress=Math.min(1,progress+dt*(perfect?1.1:.88))
      if(contest&&t-lastSplash>.26){fx.splash(hook,.6);lastSplash=t}
      spin+=dt*(contest?-12:16)
      if(t-lastTick>.13){audio('reel');lastTick=t}
      if(progress>=1){land();age=0}
    }
    if(state==='idle'){seen=false;trick=0}
    const reeling=state==='wind',ready=state==='bite'
    const swing=state==='cast'?Math.sin(Math.PI*clamp(age/.61,0,1))**2:0
    const fight=contest>t
    tension=T.MathUtils.damp(tension,ready||fight?1:0,24,dt)
    const tremor=tension*(Math.sin(t*32)*.069+Math.sin(t*17)*.035)
    const pull=reeling?Math.sin(Math.PI*clamp((t-pullAt)/.46,0,1))**2:0
    const load=T.MathUtils.lerp(reeling?.52*(1-progress):.08,1.08+.24*Math.sin(t*20),tension)
    const lift=reeling?progress:state==='show'?1:0
    const nibble=state==='wait'?twitch(elapsed)*6:0
    rod.rotation.set(-.83+.83*swing-.28*tension+tremor+.26*lift+.48*pull-.06*nibble,
      .12,.26-.68*swing-.46*lift+.018*Math.sin(t*2)+tremor)
    const grip=new V(0,-.41,0).applyQuaternion(rod.quaternion)
    rod.position.set(Math.min(.49,.47*camera.aspect),-.46+.115*pull+.09*swing,-.84+.06*pull).sub(grip)
    tip.copy(flex(load,-tremor*3,scene.userData.darkness??0,time))
    handle.rotation.z=-spin
    handle.scale.setScalar(.68)
    haul.hidden=state!=='show'
    line.visible=opened<0&&!viewing&&state!=='idle'&&state!=='release'&&state!=='stolen'
    bob.visible=line.visible&&state!=='show'
    catchFish.visible=state==='show'||state==='release'||state==='stolen'
    if(state==='idle')return
    finish.set(0,.395,-2.28).applyMatrix4(camera.matrixWorld)
    hook.copy(origin)
    hook.y=.115+.057*Math.sin(t*4)
    if(state==='cast'){
      const q=clamp((age-.32)/.67,0,1)
      hook.copy(tip).lerp(origin,q)
      hook.y+=Math.sin(Math.PI*q)*2.5
    }else if(ready){
      hook.y=-.35+.04*Math.sin(t*15)
      hook.addScaledVector(right,.57*Math.sin(elapsed*5.4))
    }
    else if(state==='wait'){
      hook.y-=twitch(elapsed)
      hook.y+=.51*Math.sin(Math.PI*clamp((t-early)*3,0,1))
      if(sitting){
        hook.y=-.085
        if(!chip.visible)remember('찌 위에 갈매기가 앉았다',.15)
        else if(age>1.8+pecks[2]+.45)remember('갈매기가 찌를 새우깡인 줄 알았다',.15)
        if(chip.visible&&pecked<pecks.length&&age>1.8+pecks[pecked]){pecked++;fx.splash(hook,.3);audio('water')}
      }
      if(snatch){
        hook.x+=1.7*Math.sin(age*3)
        hook.y+=1.48*Math.sin(Math.PI*(age-1.6)/2.5)
        if(age>2.18)remember('갈매기가 찌까지 물고 갔다')
      }
    }
    else if(reeling){
      if(fight)backlash=.16*(1-(contest-t)/struggle)
      else backlash*=Math.exp(-dt*7)
      const travel=clamp(progress-backlash,0,1)
      const q=T.MathUtils.smoothstep(travel,0,1)
      haulPoint.copy(finish)
      haulPoint.y=.24
      hook.copy(reelOrigin).lerp(haulPoint,q)
      hook.addScaledVector(right,Math.sin(Math.PI*travel)*Math.sin(8*age)*(fight?1.32:.54))
      const breach=jump?Math.sin(Math.PI*clamp((travel-.11)/.35,0,1)):0
      const rising=T.MathUtils.smoothstep(travel,.48,1)
      hook.y+=breach*1.12+(finish.y-.24)*rising+.52*Math.sin(Math.PI*rising)
      if(!fight&&travel<.63&&t-lastSplash>.19){fx.splash(hook,.62);lastSplash=t}
      catchFish.visible=fight||progress>.42||breach>.1
      catchFish.position.copy(hook)
      catchFish.position.y-=.38
      catchFish.rotation.set(0,camera.rotation.y,Math.sin(t*15)*.46+.68*(1-rising))
      catchFish.scale.setScalar(.82+.14*rising)
      if(predator.visible)chase(travel)
    }else if(state==='show'){
      hook.copy(finish)
      catchFish.position.copy(hook)
      catchFish.position.y-=.4
      const type=landed.entry[1]
      const twist=viewing?(t-start)*.82:.24*Math.sin(t*2)
      const flop=landed.tier<2?.15*Math.sin(t*6):.045*Math.sin(t*2)
      // A sea slug shows its bright back first, not its belly.
      catchFish.rotation.set(0,camera.rotation.y+twist-(type==='slug'?1.1:0),flop+(type==='sun'?Math.sin(age*1.8)*1.1:0))
      const model=catchFish.children[0]
      if(type==='chest'||type==='present'){
        catchFish.rotation.set(.24,camera.rotation.y+.16*Math.sin(t*1.8),0,'YXZ')
        if(opened>=0){
          const u=t-opened,loot=model.getObjectByName('loot')!
          model.getObjectByName('lid')!.rotation.x=-1.98*T.MathUtils.smoothstep(u,.08,.67)
          const q=T.MathUtils.smoothstep(u,.42,1.06)
          loot.scale.setScalar(q*1.42)
          loot.position.set(0,.07+q*(.59+.035*Math.sin(t*4)),.05)
          loot.rotation.y=.44*Math.sin(t*2)
          if(q>.5&&!loot.userData.revealed){
            loot.userData.revealed=true
            ui('name').textContent=say('{name}(을)를 소품함에 보관했다',{name:loot.userData.label})
            journal.classList.add('fresh')
            remember(ko(type==='present'?'크리스마스 선물 · {x}':'보물상자에서 나온 {x}',{x:loot.userData.label}),.1,'rare')
            audio('treasure')
          }
        }
      }
      if(type==='puff')model.scale.setScalar(1+.31*Math.max(0,Math.sin(t*3)))
      sway(model,t)
      if(type==='portal')model.rotation.z=t*2
      const scale=Math.min(1,camera.aspect*1.88)
      catchFish.scale.setScalar(scale)
      if(type==='octo'&&!viewing&&age<1.9){
        catchFish.position.lerp(tip,.64*Math.sin(Math.PI*age/1.9))
        catchFish.rotation.z+=.48
      }
    }else if(state==='release'){
      const q=Math.min(1,age/.85)
      catchFish.position.copy(drop).lerp(origin,q)
      catchFish.position.y+=Math.sin(Math.PI*q)*1.4
      catchFish.rotation.z=q*4
      if(q>=1){fx.splash(origin,.91);audio('water');reset()}
    }else if(state==='stolen'){
      catchFish.rotation.set(0,0,Math.sin(t*8)*.29)
      if(landed.entry[1]==='puff'){
        catchFish.scale.setScalar(.48+Math.min(.51,age*.42))
        if(age>1.6){
          scene.attach(catchFish)
          drop.copy(catchFish.position)
          state='release'
          start=time
          remember('복어가 부풀자 화들짝!')
        }
      }else if(age>2.9)reset()
    }
    bob.position.copy(hook)
    if(snatch&&percher)hook.copy(percher.localToWorld(bob.position.set(0,-.115,.54)))
    if(chip.visible){
      // Leans on the water, lies flat under a gull with its tip in front of the bill, and stands up
      // as a fish sucks it under.
      const perched=sitting&&percher
      const lean=ready?.1*Math.sin(t*22):perched||snatch?1.5:state==='wait'?1.02+.1*Math.sin(t*1.7)-Math.min(.9,twitch(elapsed)*5):.5
      chipBody.rotation.z=T.MathUtils.damp(chipBody.rotation.z,lean,ready?16:9,dt)
      if(perched){
        percher!.parent!.getWorldDirection(facing)
        // Flat, the cap points along -x: turn it behind the gull, bare end under the bill.
        chip.rotation.y=Math.atan2(-facing.z,facing.x)
        const jab=pecks.reduce((n,at)=>n+Math.max(0,1-Math.abs(age-1.8-at)/.12),0)
        chip.position.set(facing.x*.28,.1-.04*jab,facing.z*.28)
      }else{
        chip.rotation.y=camera.rotation.y+.25+.12*Math.sin(t*.6)
        chip.position.set(0,ready?.1:-.02,0)
      }
    }
    // The line is tied to the ring on the chip's cap, or straight to the plain float.
    const knot=target.copy(hook)
    if(chip.visible&&bob.visible){
      bob.updateMatrixWorld()
      chipBody.localToWorld(knot.set(0,.94,0))
    }
    const attr=line.geometry.attributes.position
    for(let i=0;i<=16;i++){
      const q=i/16
      attr.setXYZ(i,tip.x+(knot.x-tip.x)*q,tip.y+(knot.y-tip.y)*q-Math.sin(Math.PI*q)*(ready||fight?.002:reeling?.024:.12),tip.z+(knot.z-tip.z)*q)
    }
    attr.needsUpdate=true
  }
  function steal(){
    if(!carrier)return
    stat('fish_stolen')
    state='stolen'
    start=time
    carrier.add(catchFish)
    catchFish.position.set(0,-.18,.56)
    catchFish.scale.setScalar(.48)
    known.fishLost++
    remember(ko('{n}번째로 물고기를 뺏겼다',{n:known.fishLost}),.52,'normal','fishLost')
    audio('call')
  }
  const target=new V(),facing=new V()
  function actors(i:number,head:T.Group){
    if(i===1)carrier=head
    if(i===4)percher=head
    if(!active)return null
    const age=time-start,elapsed=time-next
    if(i===1&&state==='stolen')return target.set(-1.35,1.1,-7).applyMatrix4(camera.matrixWorld)
    if(i===1&&pirate&&!hooked&&(state==='wait'||state==='bite')&&elapsed>-.92){
      if(elapsed<.36)return target.copy(origin).add(new V(-1.6,2.35,0))
      return target.copy(origin).add(new V(0,.3,-.32))
    }
    if(i===4&&state==='stolen'&&age<2.8)return target.set(.48,1.25,-8.4).applyMatrix4(camera.matrixWorld)
    if(i===4&&state==='wait'&&age<(trick===1?leaveAt():4.1)&&(trick===1||trick===2)){
      return target.copy(origin).add(new V(trick===2?Math.sin(age*3)*1.7:0,trick===1?.43:1.8,0))
    }
    if(i===4&&state==='idle')return target.copy(spot).add(new V(-.56,1.15,.2))
    if(i===4&&state==='show'&&landed.tier>=2&&!viewing&&age<2)return target.set(-9,6,-18)
    return null
  }
  return {cast,update,actors,dress,
    rig:(e:Entry)=>{rigged=e;testCatch=true},
    hurry:()=>{if(state==='wait'||state==='cast')next=time},
    chase:()=>{testChase=true},
    sit:()=>{testSit=true},
    perched:()=>state==='wait'&&trick===1&&time-start>1.8&&time-start<leaveAt(),
    // How the gull on the chip holds its head: down on each peck, then tilted at the odd taste.
    puzzled(){
      const u=time-start-1.8
      if(!chip.visible||state!=='wait'||trick!==1||u<0||time-start>leaveAt())return null
      const nod=pecks.reduce((n,at)=>Math.max(n,1-Math.abs(u-at)/.17),0)
      return {nod:Math.max(0,nod),tilt:u>1.7?(u<2.45?1:-1):0}
    },
    gear:[rod,line,bob],get fighting(){return contest>time},get active(){return active},inspect:()=>state}
}
