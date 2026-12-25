// Play statistics for the admin page. One anonymous row per visit: a random browser id,
// whether this browser is new, the device kind, play time and how often each thing happened.
// Nothing is sent offline, in the test panel, or from a local dev server.
export const testing=new URLSearchParams(location.search).has('test')
const enabled=document.documentElement.hasAttribute('data-post')&&!testing

const counts:Record<string,number>={}
const caught:Record<string,number>={}
let error=''

export function count(key:string,n=1){
  counts[key]=(counts[key]||0)+n
}
export function caughtOne(name:string){
  caught[name]=(caught[name]||0)+1
}

// The game is served over https, where randomUUID always exists.
const uuid=()=>crypto.randomUUID()
function remembered(key:string,make:()=>string){
  try{
    const old=localStorage.getItem(key)
    if(old)return {value:old,fresh:false}
    const value=make()
    localStorage.setItem(key,value)
    return {value,fresh:true}
  }catch{return {value:make(),fresh:true}}
}

if(enabled){
  const visitor=remembered('sea-id',uuid)
  const session=uuid()
  // Play time counts only while the page is on screen.
  let shown=0,since=document.visibilityState==='visible'?performance.now():-1
  const played=()=>shown+(since<0?0:performance.now()-since)
  const mobile=matchMedia('(pointer:coarse)').matches
  let sent='',sentAt=0
  const post=(body:object)=>fetch('/post',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}).catch(()=>{})
  void post({action:'visit',session,visitor:visitor.value,fresh:visitor.fresh,mobile})
  // Errors from outside the game: an in-app browser's bridge to its host app ("Java object is gone"),
  // and scripts from other origins that the browser hides as "Script error.". Neither is ours to fix.
  const foreign=(message:string)=>/Java object is gone|^Script error\.?$/.test(message)
  const failed=(message:string)=>{if(foreign(message))return;count('error');error||=message.slice(0,160)}
  addEventListener('error',e=>failed(String(e.message||'')))
  addEventListener('unhandledrejection',e=>failed(String(e.reason?.message||e.reason||'')))
  // Settings in use when the visit ends, counted as one each so the page can compare choices.
  const choices=()=>{
    const out:Record<string,number>={}
    for(const id of ['hour','weather','theme']){
      const el=document.getElementById(id) as HTMLSelectElement|null
      if(el)out['set_'+id+'_'+el.value.replace(/[^a-z0-9]/gi,'').toLowerCase()]=1
    }
    try{if(localStorage.getItem('sea-sound')==='off')out.set_sound_off=1}catch{}
    return out
  }
  // Sent whenever the page is hidden: the last report of a visit replaces the earlier ones.
  const report=()=>{
    const seconds=Math.round(played()/1000)
    const data={c:{...counts,...choices()},f:caught,e:error}
    const body=JSON.stringify(data)
    if(body===sent&&seconds-sentAt<30)return
    sent=body
    sentAt=seconds
    void post({action:'stats',session,visitor:visitor.value,seconds,data})
  }
  document.addEventListener('visibilitychange',()=>{
    if(document.visibilityState==='hidden'){
      if(since>=0)shown+=performance.now()-since
      since=-1
      report()
    }else since=performance.now()
  })
  addEventListener('pagehide',report)
  // A tab left open on a desktop may never be hidden, so report now and then too.
  setInterval(()=>{if(since>=0)report()},300000)
}
