import {count as stat} from '../base/stats'
import {festive} from '../base/settings'
import {remember} from './travel'
import {t} from '../base/i18n'
import {seen,markSeen} from './coach'
import {showLetters} from './tours'

const el=(id:string)=>document.getElementById(id)!
const dialog=document.querySelector('dialog')!
const paper=document.createElement('canvas')
paper.width=paper.height=512
paper.setAttribute('aria-label',t('그림 엽서'))
const ctx=paper.getContext('2d')!
const note=el('postNote'),actions=el('actions')
const stamp=document.createElement('canvas')
stamp.width=stamp.height=88
const penStamp=stamp.getContext('2d')!
penStamp.fillStyle='#b93430';penStamp.fillRect(0,0,88,88)
penStamp.fillStyle='#91d1d5';penStamp.fillRect(5,5,78,78)
function shape(fill:string,...points:number[]){
  penStamp.beginPath()
  for(let i=0;i<points.length;i+=2)penStamp.lineTo(points[i],points[i+1])
  penStamp.closePath();penStamp.fillStyle=fill;penStamp.fill()
}
shape('#fffef3',8,80,25,40,53,35,66,55,47,63,56,80)
shape('#ffc136',59,49,80,60,58,59)
shape('#193842',49,47,54,46,55,52,50,52)
shape('#dd372a',18,39,30,12,64,20,47,26,54,39)
penStamp.fillStyle='#fff';penStamp.fillRect(16,34,41,8);penStamp.fillRect(59,16,11,11)
el('paper').style.setProperty('--stamp','url('+stamp.toDataURL()+')')
const key='gull-draft'
let pointCount=0
// down: the game is online but the server did not answer, so letters wait on this device.
let strokes:number[][]=[],incoming:number[][]=[],letter='',online=false,down=false
let drawing=false,pen=-1,busy=false,discovered=false
let fly:(drawing:HTMLCanvasElement)=>void=()=>{}
try{
  strokes=JSON.parse(localStorage.getItem(key)||'[]')
  discovered=!!localStorage.getItem('gull-paper')
}catch{}
el('mailbox').hidden=!discovered
el('mailbox').onclick=()=>openPost(false,fly)
function save(){
  try{localStorage.setItem(key,JSON.stringify(strokes));return true}catch{return false}
}
function paint(lines:number[][]){
  ctx.clearRect(0,0,512,512)
  ctx.lineWidth=7
  ctx.lineCap=ctx.lineJoin='round'
  for(const [,x,y,...points] of lines){
    ctx.strokeStyle='#000'
    ctx.beginPath()
    ctx.moveTo(x,y)
    ctx.lineTo(x+.01,y)
    for(let i=0;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1])
    ctx.stroke()
  }
}
function point(e:PointerEvent){
  const r=paper.getBoundingClientRect()
  const coord=(n:number)=>Math.max(0,Math.min(512,Math.round(n)))
  return [coord((e.clientX-r.left)*512/r.width),coord((e.clientY-r.top)*512/r.height)]
}
paper.onpointerdown=e=>{
  if(!drawing||busy||pen>=0)return
  if(strokes.length>=160||strokes.reduce((n,s)=>n+s.length,0)>=14500){note.textContent=t('편지가 가득 찼어요.');return}
  pointCount=strokes.reduce((n,s)=>n+s.length,0)
  pen=e.pointerId
  paper.setPointerCapture(pen)
  strokes.push([0,...point(e)])
  paint(strokes)
}
paper.onpointermove=e=>{
  if(e.pointerId!==pen)return
  const [x,y]=point(e),line=strokes.at(-1)!
  if(Math.hypot(x-line.at(-2)!,y-line.at(-1)!)<3||pointCount>=14500)return
  ctx.strokeStyle='#000'
  ctx.beginPath()
  ctx.moveTo(line.at(-2)!,line.at(-1)!)
  ctx.lineTo(x,y)
  ctx.stroke()
  line.push(x,y)
  pointCount+=2
}
paper.onlostpointercapture=()=>{pen=-1;save()}
function action(label:string,fn:()=>void,primary=false){
  label=t(label)
  const b=document.createElement('button')
  b.textContent=label
  if(primary)b.className='primary'
  b.onclick=()=>{if(!busy)fn()}
  actions.append(b)
}
async function request(data:object){
  const r=await fetch('/post',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(7000)})
  // Only our own limit answers in JSON; Cloudflare's own errors (an exhausted daily quota,
  // an outage) come back as HTML and mean the service is down for now.
  if(r.status===429&&r.headers.get('content-type')?.includes('json'))throw Error('잠시 후 다시 보내세요. 1분에 한 장만 보낼 수 있어요.')
  if(!r.ok)throw Error()
  const response=await r.json()
  if(!response.online)throw Error()
  return response
}
function compose(){
  drawing=true
  paper.hidden=false
  paint(strokes)
  note.textContent=t(online?'이 편지는 어딘가에 사는 누군가에게 전해집니다.':down?'지금은 편지를 주고받을 수 없어요 · 그림은 이 기기에 저장돼요.':'오프라인 · 이 기기에만 저장됩니다.')
  actions.replaceChildren()
  action('한 획 취소',()=>{strokes.pop();paint(strokes);save()})
  action('새 종이',()=>{strokes=[];paint(strokes);save()})
  action(online?'보내기':'저장',async()=>{
    if(!strokes.length){note.textContent=t('그림을 그린 뒤 눌러 주세요.');return}
    if(!online){
      note.textContent=t(save()?'그림을 저장했습니다.':'저장 공간을 확인해 주세요.')
      return
    }
    busy=true
    note.textContent=t('보내는 중…')
    try{
      await request({action:'send',ink:strokes.map(([, ...points])=>[0,...points])})
      stat('letter_sent')
      if(festive())ctx.drawImage(stamp,420,10,82,82)
      strokes=[];save();dialog.close();fly(paper)
      remember('그림 편지 · 검토 대기')
    }catch(e){note.textContent=t(e instanceof Error&&e.message.startsWith('잠시')?e.message:'지금은 편지를 보낼 수 없어요 · 그림은 남아 있으니 나중에 다시 보내 주세요.')}
    finally{busy=false}
  },true)
}
function envelope(){
  drawing=false
  paper.hidden=true
  actions.replaceChildren()
  if(!letter){compose();return}
  note.textContent=t('다른 여행자가 그린 편지 한 장이 도착했습니다.')
  action('그림 열기',()=>{
    paper.hidden=false
    paint(incoming)
    note.textContent=t('어느 여행자로부터')
    actions.replaceChildren()
    action('다음 사람에게 쓰기',()=>{letter='';compose()},true)
  })
  action('그림 쓰기',compose,true)
}
export async function openPost(arrival:boolean,send:(drawing:HTMLCanvasElement)=>void){
  if(busy)return
  el('paper').classList.toggle('stamped',festive())
  fly=send
  el('paper').append(paper)
  el('mailbox').hidden=false
  try{localStorage.setItem('gull-paper','1')}catch{}
  dialog.querySelectorAll('section').forEach(s=>s.hidden=s.id!=='post')
  if(!dialog.open)dialog.showModal()
  dialog.scrollTop=0
  // The very first time, explain where the drawings go before anything is drawn.
  if(!discovered&&!seen('sea-intro-letter')){markSeen('sea-intro-letter');showLetters()}
  if(arrival){letter='';incoming=[]}
  if(!document.documentElement.hasAttribute('data-post')){compose();return}
  if(!letter&&(arrival||!discovered||!online)){
    busy=true
    note.textContent=t('편지 확인 중…')
    paper.hidden=true
    actions.replaceChildren()
    try{
      const r=await request({action:'receive'})
      online=true
      down=false
      letter=r.id||''
      incoming=r.ink||[]
      if(r.ink)stat('letter_got')
    }catch{online=false;down=true}
    finally{busy=false;discovered=true}
  }
  envelope()
}

