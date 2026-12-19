type Moment={title:string,at:number,src:string}
const key='kkikkiruk-travel-1'
const today=new Date()
export const day=Math.floor(Date.UTC(today.getFullYear(),today.getMonth(),today.getDate())/86400000)
export const finds=[
  {name:'빨간 병뚜껑',color:0xe3493d},
  {name:'한쪽짜리 이어버드',color:0xf3f8fa},
  {name:'다 먹은 생선 뼈',color:0xffecc3},
  {name:'감자튀김 한 가닥',color:0xffb524},
  {name:'초록 빨래집게',color:0x48ac71},
  {name:'빨간 선글라스',color:0xe04034},
  {name:'컵라면 뚜껑',color:0xf5cb52},
  {name:'휘어진 티스푼',color:0xcbdcea},
  {name:'뽑기 반지',color:0xec68ae},
  {name:'바람개비',color:0x40b8cb},
  {name:'생일 나팔',color:0xfa703f},
  {name:'산타 모자',color:0xcb3433},
  {name:'루돌프 머리띠',color:0x9a6036},
  {name:'줄무늬 목도리',color:0x289876}
]
const gems=[{name:"달빛 진주",color:0xffe3a1},{name:"산호 진주",color:0xff8473},{name:"파도 진주",color:0x6adeff}]
const data={sorted:Array<number>(finds.length).fill(0),finds:Array<number>(finds.length).fill(0),pearls:[0,0,0],visits:0,fed:Array<number>(36).fill(0),favorites:Array<number>(36).fill(-1),friend:-1,history:[] as Moment[],thefts:0,fishLost:0,last:'',best:0,crown:-1}
try{Object.assign(data,JSON.parse(localStorage.getItem(key)||'{}'))}catch{}
data.finds=finds.map((_,i)=>data.finds[i]||0)
function save(){
  try{localStorage.setItem(key,JSON.stringify(data))}catch{
    document.getElementById('storage')!.hidden=false
  }
}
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
const names=['소금','파도','두리','끼룩','통통','첨벙','조개','선장','홍시','모래','민트','구름']
export const nickname=(i:number)=>names[i%names.length]+(i>=12?['',' 주니어',' 꼬마'][Math.floor(i/12)]:'')
let pending:Moment|undefined
let due=0
export function remember(title:string,delay=.1){
  const now=Date.now()
  if(data.history.some(x=>x.title===title&&now-x.at<45000))return
  const event={title,at:now,src:''}
  data.history.unshift(event)
  data.history.length=Math.min(data.history.length,16)
  if(!pending||delay<.6){
    pending=event
    due=performance.now()+delay*1000
  }
  save()
}
export function autoPhoto(canvas:HTMLCanvasElement){
  if(!pending||performance.now()<due)return
  const shot=document.createElement('canvas')
  const scale=Math.min(1,720/Math.max(canvas.width,canvas.height))
  shot.width=canvas.width*scale
  shot.height=canvas.height*scale
  shot.getContext('2d')!.drawImage(canvas,0,0,shot.width,shot.height)
  pending.src=shot.toDataURL('image/jpeg',.82)
  pending=undefined
  save()
  const button=document.getElementById('journal')!
  button.classList.add('fresh')
}
export function feed(i:number,k:number){
  data.fed[i]++
  data.favorites[i]=k
  if(data.fed[i]>=2&&(data.friend<0||data.fed[i]>data.fed[data.friend]+1)){
    data.friend=i
    remember(nickname(i)+'이랑 단골이 됐다')
  }
  data.last=['새우깡','식빵','멸치'][k]
  save()
}
export function takeFind(i:number){
  data.finds[i]++
  save()
}
export function spendFind(i:number){
  if(!data.finds[i])return false
  data.finds[i]--
  save()
  return true
}
document.getElementById('discard')!.onclick=()=>{
  if(!confirm('소품함의 선물과 진주를 모두 버릴까요? 되돌릴 수 없습니다.'))return
  data.finds.fill(0)
  data.pearls.fill(0)
  save()
  journal()
}
function previewMoment(event:Moment){
  const log=document.getElementById('log')!,view=document.getElementById('memory')!
  const dialog=document.querySelector('dialog')!,scroll=dialog.scrollTop
  const photo=view.querySelector('img')!,save=view.querySelector('a')!
  photo.src=save.href=event.src
  photo.alt=event.title
  save.download='끼끼룩-'+event.at+'.jpg'
  view.querySelector('p')!.textContent=event.title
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
  document.getElementById('findTitle')!.hidden=!data.finds.some(Boolean)&&!data.pearls.some(Boolean)
  finds.forEach(({name,color},i)=>{
    if(!data.finds[i])return
    const item=document.createElement('button')
    item.className='find'
    item.dataset.find=String(i)
    item.style.setProperty('--ink','#'+color.toString(16))
    item.textContent=name+(data.finds[i]>1?' × '+data.finds[i]:'')
    tray.append(item)
  })
  gems.forEach(({name,color},i)=>{
    if(!data.pearls[i])return
    const gem=document.createElement('span')
    gem.style.setProperty('--tint','#'+color.toString(16))
    gem.textContent=name+' × '+data.pearls[i]
    tray.append(gem)
  })
  const list=document.getElementById('memories')!
  list.replaceChildren()
  document.getElementById('journal')!.classList.remove('fresh')
  for(const event of data.history){
    const row=document.createElement('article')
    const date=new Date(event.at)
    const text=document.createElement('div')
    text.textContent=event.title
    const stamp=document.createElement('small')
    stamp.textContent=date.toLocaleString('ko-KR',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})
    text.append(stamp)
    if(event.src){
      const link=document.createElement('button')
      link.onclick=()=>previewMoment(event)
      link.title='사진 보기'
      const image=new Image()
      image.alt=event.title
      image.src=event.src
      link.append(image)
      row.append(link)
    }
    row.append(text)
    list.append(row)
  }
  if(!list.children.length)list.textContent='아직 첫 장이 비어 있어요.'
}
