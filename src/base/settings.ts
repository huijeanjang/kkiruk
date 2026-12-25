import {t} from './i18n'
const dialog=document.querySelector('dialog')!
for(const [button,panel] of [['recent','album'],['gear','settings'],['tools','picker']]){
  document.getElementById(button)!.onclick=()=>{
    dialog.querySelectorAll('section').forEach(s=>s.hidden=s.id!==panel)
    dialog.showModal()
  }
}
document.getElementById('close')!.onclick=()=>dialog.close()
dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
const select=(id:string)=>document.getElementById(id) as HTMLSelectElement
const hour=select('hour'),weather=select('weather')
const theme=select('theme')
export function festive(){
  return theme.value==='christmas'
}
const status=document.getElementById('status')!
const choices=['clear','cloud','rain','fog','snow']
let actual='clear',version=0,randomHour=6*Math.floor(Math.random()*4),randomWeather=choices[Math.floor(Math.random()*choices.length)]
function roll(){
  randomHour=(randomHour+6*(1+Math.floor(Math.random()*3)))%24
  randomWeather=choices.filter(x=>x!==randomWeather)[Math.floor(Math.random()*4)]
}

let lastRoll=0,previousHour=randomHour,previousWeather=randomWeather
async function refresh(){
  const id=++version
  const live=weather.value==='live'
  document.getElementById('live')!.hidden=!live
  if(!live)return
  status.textContent=t('날씨를 확인하고 있어요…')
  actual='clear'
  try{
    const {coords:p}=await new Promise<GeolocationPosition>((ok,no)=>navigator.geolocation.getCurrentPosition(ok,no,{timeout:10000,maximumAge:900000}))
    if(id!==version)return
    const lat=p.latitude.toFixed(1),lon=p.longitude.toFixed(1)
    const res=await fetch('https://api.open-meteo.com/v1/forecast?latitude='+lat+'&longitude='+lon+'&current=weather_code',{signal:AbortSignal.timeout(12000)})
    const code=(await res.json()).current.weather_code
    if(!Number.isFinite(code))throw Error()
    if(id!==version)return
    actual=code<=1?'clear':code<=3?'cloud':code<=48?'fog':(code>=71&&code<=77||code===85||code===86)?'snow':'rain'
    status.textContent=t('현재 {weather} · 15분마다 갱신',{weather:weather.querySelector('option[value="'+actual+'"]')!.textContent!})
  }catch{
    if(id===version)status.textContent=t('위치 또는 네트워크를 확인해 주세요. 지금은 맑음으로 보여요.')
  }
}
// December is Christmas at sea unless the player picked a theme themselves (that choice is saved).
if(new Date().getMonth()===11)theme.value='christmas'
for(const el of [hour,weather,theme]){
  try{
    const saved=localStorage.getItem('sea-'+el.id)
    if(saved&&Array.from(el.options).some(option=>option.value===saved))el.value=saved
    else if(saved)localStorage.removeItem('sea-'+el.id)
    if(el===weather&&el.value==='live'&&localStorage.getItem('sea-city'))el.value='clear'}catch{}
  el.onchange=()=>{
    try{if(el===weather)localStorage.removeItem('sea-city');localStorage.setItem('sea-'+el.id,el.value)}catch{}
    if(el===weather)void refresh()
  }
}
void refresh()
setInterval(()=>{if(weather.value==='live')void refresh()},900000)
// A staged clear night for a big moment: 0 leaves the sky alone, 1 is fully night.
let curtain=0
export function nightfall(k:number){curtain=k}
export function conditions(t:number){
  const now=sky(t)
  return curtain>0?{h:20.5,w:'clear',oldH:now.h,oldW:now.w,mix:curtain}:now
}
function sky(t:number){
  if(t-lastRoll>=60){
    lastRoll=t
    previousHour=randomHour
    previousWeather=randomWeather
    roll()
  }
  const now=new Date()
  const h=hour.value==='cycle'?12+6*(.5-.5*Math.cos(t*.049))**2:hour.value==='now'?now.getHours()+now.getMinutes()/60:hour.value==='random'?randomHour:Number(hour.value)
  const w=weather.value==='live'?actual:weather.value==='random'?randomWeather:weather.value
  const p=Math.min(1,(t-lastRoll)/9)
  return {h,w,oldH:hour.value==='random'?previousHour:h,oldW:weather.value==='random'?previousWeather:w,mix:p*p*(3-2*p)}
}
export function equipment(change:(k:number)=>void){
  const buttons=document.querySelectorAll<HTMLButtonElement>('#items button')
  const tray=document.querySelector('#tools')!
  const icons=[
    '<path fill="#ef6841" d="M6 24Q7 5 30 6C58 7 60 48 33 49L24 59 21 46 12 42 27 38C47 38 41 12 23 21L10 30Z"/><path stroke="#fff4d4" stroke-width="3" d="M29 8L27 18M44 12L37 21M51 26L41 28"/><circle cx="16" cy="17" r="3" fill="#283e4a"/><path fill="none" stroke="#cf5029" d="M12 16Q-2 17 6 34"/>',
    '<path fill="#ffe7aa" stroke="#c67838" stroke-width="5" d="M13 28C-5 1 67 1 51 28V53H13Z"/><path stroke="#d18a46" stroke-width="3" d="M22 27h1M38 36h1M28 44h1"/>',
    '<path fill="#94bfc6" d="M3 32Q21 11 45 28L60 19V45L45 36Q21 53 3 32"/><path fill="#347788" d="M3 32Q21 11 45 28L60 19 50 32H26Z"/><circle cx="16" cy="31" r="3" fill="#17364a"/>',
    '<path stroke="#264758" stroke-width="4" d="M9 56L43 6"/><path stroke="#aa6036" stroke-width="8" d="M9 56L18 43"/><circle cx="27" cy="44" r="7" fill="#498f9d"/><path stroke="#7595a3" d="M43 6L54 41"/><ellipse fill="#ee6439" cx="54" cy="42" rx="5" ry="8"/>'
  ]
  buttons.forEach((b,i)=>{
    const icon=document.createElementNS('http://www.w3.org/2000/svg','svg')
    icon.setAttribute('viewBox','0 0 64 64')
    icon.innerHTML=icons[i]
    icon.classList.add('pack')
    icon.setAttribute('aria-hidden','true')
    b.prepend(icon)
    if(!i)tray.prepend(icon.cloneNode(true))
    b.setAttribute('aria-pressed',String(!i))
    b.onclick=()=>{
      buttons.forEach(x=>x.setAttribute('aria-pressed',String(b===x)))
      document.querySelector('#tools span')!.textContent=b.textContent
      tray.querySelector('.pack')!.replaceWith(icon.cloneNode(true))
      change(i)
      dialog.close()
    }
  })
}
const feedback=document.getElementById('feedback')!
const message=feedback.querySelector('textarea')!
const info=feedback.querySelector('p')!
const send=feedback.querySelector('button')!
const online=document.documentElement.hasAttribute('data-post')
document.getElementById('feedbackOpen')!.onclick=()=>{
  document.getElementById('settings')!.hidden=true
  feedback.hidden=false
  dialog.scrollTop=0
  info.textContent=online?'':t('오프라인에서는 내용을 복사해 직접 전달할 수 있습니다.')
  send.textContent=t(online?'보내기':'내용 복사')
}
send.onclick=async()=>{
  const text=message.value.trim()
  if(!text){message.focus();return}
  if(!online){
    try{await navigator.clipboard.writeText(text);info.textContent=t('복사했습니다.')}
    catch{message.focus();message.select();info.textContent=t('선택한 내용을 복사해 주세요.')}
    return
  }
  send.disabled=message.disabled=true
  try{
    const response=await fetch('/post',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'feedback',text}),signal:AbortSignal.timeout(8000)})
    // Only our own limit answers in JSON; anything else means the service is down for now.
    if(!response.ok){info.textContent=t(response.status===429&&response.headers.get('content-type')?.includes('json')?'1분 후 다시 시도해 주세요.':'지금은 보낼 수 없어요 · 잠시 후 다시 시도해 주세요.');return}
    if(!(await response.json()).online)throw Error()
    info.textContent=t('제보를 보냈습니다.')
    message.value=''
  }catch{info.textContent=t('지금은 보낼 수 없어요 · 잠시 후 다시 시도해 주세요.')}
  finally{send.disabled=message.disabled=false}
}
