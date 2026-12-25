import {count as stat} from '../base/stats'
import {vault} from '../base/vault'
import {t,ko,memo,word,locale} from '../base/i18n'
// src: '' (no photo), 'vault' (kept in IndexedDB under `at`), or a data URL where IndexedDB is unavailable.
type Moment={title:string,at:number,src:string,tier?:'rare'|'normal'|'routine'}
const key='kkikkiruk-travel-1'
const today=new Date()
export const day=Math.floor(Date.UTC(today.getFullYear(),today.getMonth(),today.getDate())/86400000)
export const finds=[
  {name:'빨간 병뚜껑',color:0xe3493d},
  {name:'한쪽짜리 이어폰',color:0xf3f8fa},
  {name:'다 먹은 생선 뼈',color:0xffecc3},
  {name:'감자튀김',color:0xffb524},
  {name:'초록 빨래집게',color:0x48ac71},
  {name:'빨간 선글라스',color:0xe04034},
  {name:'컵라면 뚜껑',color:0xf5cb52},
  {name:'휘어진 티스푼',color:0xcbdcea},
  {name:'그냥 반지',color:0xec68ae},
  {name:'바람개비',color:0x40b8cb},
  {name:'생일 나팔',color:0xfa703f},
  {name:'산타 모자',color:0xcb3433},
  {name:'루돌프 머리띠',color:0x9a6036},
  {name:'줄무늬 목도리',color:0x289876},
  {name:'트리 장식볼',color:0x2f86d6},
  {name:'지팡이 사탕',color:0xf04a4a},
  {name:'징글벨',color:0xffc22e},
  {name:'트리 꼭대기 별',color:0xffd84a},
  {name:'빨간 풍선',color:0xff5a6e},
  {name:'작은 리본',color:0xff7fae},
  {name:'조개껍데기',color:0xffd4c2},
  {name:'종이배',color:0xf7f7f2},
  {name:'복주머니',color:0xd8283a},
  {name:'벚꽃 가지',color:0xffc0d6},
  {name:'밀짚모자',color:0xe8c46a},
  {name:'단풍잎',color:0xe8542a},
  {name:'스노우볼',color:0xa9dcf2}
]
// Christmas keepsakes: what a present or a full sock holds.
export const festiveFinds=[11,12,13,14,15,16,17]
// Only the present fished from the sea can hold it. There is one, and it is never used up:
// it stands on its shelf until the player puts it away.
export const globe=26
// Everyday keepsakes, and the one each season adds now and then while it lasts.
export const everydayFinds=[0,1,2,3,4,5,6,7,8,9,10,18,19,20,21]
function seasonFind(){
  const m=today.getMonth()+1,d=today.getDate(),md=m*100+d
  if(md>=115&&md<=225)return 22
  if(md>=315&&md<=515)return 23
  if(md>=615&&md<=831)return 24
  if(md>=915&&md<=1120)return 25
  return -1
}
export function everydayLoot(){
  const season=seasonFind()
  if(season>=0&&Math.random()<.35)return season
  return everydayFinds[Math.floor(Math.random()*everydayFinds.length)]
}
const gems=[{name:"달빛 진주",color:0xffe3a1},{name:"산호 진주",color:0xff8473},{name:"파도 진주",color:0x6adeff}]
const data={sorted:Array<number>(finds.length).fill(0),finds:Array<number>(finds.length).fill(0),pearls:[0,0,0],visits:0,fed:Array<number>(36).fill(0),favorites:Array<number>(36).fill(-1),friend:-1,history:[] as Moment[],thefts:0,fishLost:0,last:'',best:0,crown:-1,globeOut:false,seen:{} as Record<string,number>,lastPhoto:0,pets:Array<number>(36).fill(0),names:{} as Record<number,string>}
try{Object.assign(data,JSON.parse(localStorage.getItem(key)||'{}'))}catch{}
data.finds=finds.map((_,i)=>data.finds[i]||0)
// Forget repeat-guards older than two days so the map stays small.
for(const tag in data.seen)if(Date.now()-data.seen[tag]>172800000)delete data.seen[tag]
function save(){
  try{localStorage.setItem(key,JSON.stringify(data))}catch{
    document.getElementById('storage')!.hidden=false
  }
}
// Photos: data URLs are read once per session and kept here by moment time.
const pictures=new Map<number,string>()
function keep(event:Moment,url:string){
  pictures.set(event.at,url)
  vault.put('moments',event.at,url).then(()=>{
    if(!event.src)return void vault.remove('moments',event.at).catch(()=>{})
    event.src='vault'
    save()
  }).catch(()=>{})
}
function forget(event:Moment){
  pictures.delete(event.at)
  if(event.src==='vault')vault.remove('moments',event.at).catch(()=>{})
  event.src=''
}
async function picture(event:Moment){
  if(event.src!=='vault')return event.src
  const url=pictures.get(event.at)??await vault.get<string>('moments',event.at).catch(()=>undefined)
  if(url)pictures.set(event.at,url)
  return url||''
}
// Move photos saved by older versions out of localStorage, and drop pictures whose memory is gone.
for(const event of data.history)if(event.src.startsWith('data:'))keep(event,event.src)
vault.keys('moments').then(keys=>{
  for(const at of keys)if(!data.history.some(x=>x.at===at&&x.src))vault.remove('moments',at).catch(()=>{})
}).catch(()=>{})
// Return previously handed-in souvenirs once. Keep historic totals, show one playable object per type.
data.sorted.forEach((amount,i)=>{
  if(amount>0){data.finds[i]=(data.finds[i]||0)+amount;data.sorted[i]=0}
})
data.visits++
save()
export const returning=data.friend
export const favorite=data.favorites[returning]
export const visits=data.visits
export const known=data
// Eight of the first twelve keep their original names. The others are snacks: Koreans name pets after
// food so that they live long. Those in winter hats and scarves (10, 19, 23, 30) are street food.
const names=['소금','파도','누룽지','끼룩','땅콩','첨벙','조개','선장','홍시','모래','붕어빵','꿀떡',
  '고구마','단무지','약과','식혜','깍두기','떡볶이','순대','어묵','인절미','대추','옥수수','호떡',
  '백설기','뻥튀기','달고나','계란빵','꽈배기','수제비','군밤','버터','참깨','치즈','푸딩','강정']
// The name the player gave, or the one it came with.
export const nickname=(i:number)=>data.names[i]||names[i]
// Travel log tiers:
//  rare    – special scenes (aurora, sleigh, gifts, records, the buoy shot the player asks for).
//            Always photographed, never evicted while anything less precious is in the log.
//  normal  – ordinary stories. Once per 10 minutes per key; text only during the photo cooldown.
//  routine – ambient things that happen all the time (peeks, passing boats, waking a neighbour).
//            Once per local day per key, and skipped entirely during the photo cooldown.
export type Tier='rare'|'normal'|'routine'
const rank={routine:0,normal:1,rare:2}
const photoCooldown=180000
const normalRepeat=600000
const historyLimit=16
const localDay=(t:number)=>new Date(t).toDateString()
let pending:Moment|undefined
let due=0
export function remember(title:string,delay=.1,tier:Tier='normal',tag=title){
  const now=Date.now()
  if(data.history.some(x=>x.title===title&&now-x.at<45000))return
  const last=data.seen[tag]
  if(last!==undefined){
    if(tier==='routine'&&localDay(last)===localDay(now))return
    if(tier==='normal'&&now-last<normalRepeat)return
  }
  const cooling=now-data.lastPhoto<photoCooldown
  if(tier==='routine'&&cooling)return
  if(tier!=='rare')data.seen[tag]=now
  const event:Moment={title,at:now,src:'',tier}
  stat('moment_'+tier)
  data.history.unshift(event)
  while(data.history.length>historyLimit){
    // Evict the oldest entry of the least precious tier present.
    let victim=data.history.length-1
    for(let i=data.history.length-1;i>=0;i--){
      if(rank[data.history[i].tier||'normal']<rank[data.history[victim].tier||'normal'])victim=i
    }
    const [gone]=data.history.splice(victim,1)
    if(gone===pending)pending=undefined
    forget(gone)
  }
  const wantsPhoto=tier==='rare'||!cooling
  if(wantsPhoto&&data.history.includes(event)){
    const held=pending?rank[pending.tier||'normal']:-1
    if(rank[tier]>held||(rank[tier]===held&&delay<.6)){
      pending=event
      due=performance.now()+delay*1000
      retries=0
    }
  }
  save()
}
// The scene always has a sky colour (navy even at night), so a frame that reads back as
// pure black means the WebGL drawing buffer was empty when copied (buffer already swapped,
// context lost, page backgrounded). Such a frame must never be stored.
function blank(ctx:CanvasRenderingContext2D,width:number,height:number){
  if(!width||!height)return true
  const d=ctx.getImageData(0,0,width,height).data
  const step=4*Math.max(1,Math.floor(d.length/4/2048))
  for(let i=0;i<d.length;i+=step)if(d[i+3]>8&&d[i]+d[i+1]+d[i+2]>24)return false
  return true
}
let retries=0
export function autoPhoto(canvas:HTMLCanvasElement,lost=false){
  if(!pending||performance.now()<due||document.hidden||lost)return
  const shot=document.createElement('canvas')
  const scale=Math.min(1,720/Math.max(canvas.width,canvas.height))
  shot.width=Math.round(canvas.width*scale)
  shot.height=Math.round(canvas.height*scale)
  const ctx=shot.getContext('2d',{willReadFrequently:true})!
  ctx.drawImage(canvas,0,0,shot.width,shot.height)
  if(blank(ctx,shot.width,shot.height)){
    // Retry on the following frames; after ~1s give up and keep the entry without a photo.
    if(++retries<60)return
    retries=0
    pending=undefined
    return
  }
  retries=0
  // Shown at once from memory; written to IndexedDB, or kept inline if that is unavailable.
  const url=shot.toDataURL('image/jpeg',.82)
  pending.src=url
  keep(pending,url)
  pending=undefined
  data.lastPhoto=Date.now()
  save()
  const button=document.getElementById('journal')!
  button.classList.add('fresh')
}
// How well a gull knows the player, 0 to 1: twenty points, one for a snack and two for a
// visit's worth of petting (counted at most every 25 seconds).
export const closeness=(i:number)=>Math.min(1,(data.fed[i]+data.pets[i]*2)/20)
export function petted(i:number){
  data.pets[i]++
  save()
}
export function rename(i:number,name:string){
  if(name)data.names[i]=name
  else delete data.names[i]
  save()
}
export function feed(i:number,k:number){
  data.fed[i]++
  data.favorites[i]=k
  if(data.fed[i]>=2&&(data.friend<0||data.fed[i]>data.fed[data.friend]+1)){
    data.friend=i
    remember(ko('{name}(이)랑 단골이 됐다',{name:nickname(i)}))
  }
  data.last=['새우깡','식빵','멸치'][k]
  save()
}
// A present mostly brings a Christmas keepsake not yet found; otherwise any Christmas one,
// and now and then an everyday keepsake, so the box keeps surprising.
export function festiveLoot(fished=false){
  if(fished&&!data.finds[globe]&&Math.random()<1/3)return globe
  const missing=festiveFinds.filter(i=>!data.finds[i])
  const pick=(list:number[])=>list[Math.floor(Math.random()*list.length)]
  const u=Math.random()
  if(missing.length&&u<.75)return pick(missing)
  if(u<.85)return pick(festiveFinds)
  return everydayLoot()
}
export function takeFind(i:number){
  data.finds[i]++
  save()
}
export function displayGlobe(on:boolean){
  data.globeOut=on
  save()
}
export function spendFind(i:number){
  if(!data.finds[i])return false
  data.finds[i]--
  save()
  return true
}
document.getElementById('discard')!.onclick=()=>{
  if(!confirm(t('소품함의 선물과 진주를 모두 버릴까요? 되돌릴 수 없습니다.')))return
  data.finds.fill(0)
  data.pearls.fill(0)
  data.globeOut=false
  save()
  journal()
}
function previewMoment(event:Moment){
  const log=document.getElementById('log')!,view=document.getElementById('memory')!
  const dialog=document.querySelector('dialog')!,scroll=dialog.scrollTop
  const photo=view.querySelector('img')!,save=view.querySelector('a')!
  photo.removeAttribute('src')
  save.removeAttribute('href')
  void picture(event).then(url=>{if(url)photo.src=save.href=url})
  photo.alt=memo(event.title)
  save.download='끼룩-'+event.at+'.jpg'
  view.querySelector('p')!.textContent=memo(event.title)
  log.hidden=true
  view.hidden=false
  dialog.scrollTop=0
  view.querySelector('button')!.onclick=()=>{
    view.hidden=true
    log.hidden=false
    dialog.scrollTop=scroll
  }
}
export function journal(){
  const tray=document.getElementById('pearls')!
  tray.replaceChildren()
  const empty=!data.finds.some(Boolean)&&!data.pearls.some(Boolean)
  document.getElementById('discard')!.hidden=empty
  if(empty)tray.append(Object.assign(document.createElement('p'),{textContent:t('아직 비어 있어요.')}))
  finds.forEach(({name,color},i)=>{
    if(!data.finds[i])return
    const item=document.createElement('button')
    item.className='find'
    item.dataset.find=String(i)
    item.style.setProperty('--ink','#'+color.toString(16))
    item.textContent=word(name)+(data.finds[i]>1?' × '+data.finds[i]:'')
    if(i===globe)item.setAttribute('aria-pressed',String(data.globeOut))
    tray.append(item)
  })
  gems.forEach(({name,color},i)=>{
    if(!data.pearls[i])return
    const gem=document.createElement('span')
    gem.style.setProperty('--tint','#'+color.toString(16))
    gem.textContent=word(name)+' × '+data.pearls[i]
    tray.append(gem)
  })
  const list=document.getElementById('memories')!
  list.replaceChildren()
  document.getElementById('journal')!.classList.remove('fresh')
  for(const event of data.history){
    const row=document.createElement('article')
    const date=new Date(event.at)
    const text=document.createElement('div')
    text.textContent=memo(event.title)
    const stamp=document.createElement('small')
    stamp.textContent=date.toLocaleString(locale,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})
    text.append(stamp)
    if(event.src){
      const link=document.createElement('button')
      link.onclick=()=>previewMoment(event)
      link.title=t('사진 보기')
      const image=new Image()
      image.alt=memo(event.title)
      image.onload=()=>{
        // Clean up black photos saved by older versions: drop the image, keep the memory.
        const probe=document.createElement('canvas')
        probe.width=probe.height=16
        const ctx=probe.getContext('2d',{willReadFrequently:true})!
        ctx.drawImage(image,0,0,16,16)
        if(!blank(ctx,16,16))return
        forget(event)
        link.remove()
        save()
      }
      void picture(event).then(url=>{
        if(url)image.src=url
        else{forget(event);link.remove();save()}
      })
      link.append(image)
      row.append(link)
    }
    row.append(text)
    list.append(row)
  }
  if(!list.children.length)list.textContent=t('아직 첫 장이 비어 있어요.')
}
