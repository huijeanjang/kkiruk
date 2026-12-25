import {t} from './i18n'
let ctx:AudioContext|undefined,master:GainNode,muted=false
let nextCall=0
function start(){
  if(ctx)return
  const c=ctx=new AudioContext()
  master=c.createGain()
  master.connect(c.destination)
  for(const [duration,hz,pan] of [[11,540,-.55],[17,1030,.55],[7,250,0]]){
    const buffer=c.createBuffer(1,c.sampleRate*duration,c.sampleRate)
    const data=buffer.getChannelData(0)
    for(let i=0;i<data.length;i++){
      const a=i/data.length*Math.PI*2
      data[i]=(Math.random()-.5)*(.045+.17*(.5+.5*Math.cos(a*2+Math.sin(a)))**2)
    }
    const noise=c.createBufferSource(),filter=c.createBiquadFilter(),p=c.createStereoPanner()
    noise.buffer=buffer
    noise.loop=true
    filter.frequency.value=hz
    p.pan.value=pan
    noise.connect(filter).connect(p).connect(master)
    noise.start()
  }
}
export function audio(kind:'horn'|'bells'|'treasure'|'squeak'|'key'|'surf'|'strike'|'melody'|'reel'|'rustle'|'throw'|'eat'|'call'|'water'|'start'|'boom',key=0){
  if(muted||!window.AudioContext||(!ctx&&kind==='call'))return
  start()
  const c=ctx!
  if(c.state==='suspended')void c.resume()
  function note(delay:number,a:number,b:number,len:number,volume:number,pan=0){
    const o=c.createOscillator(),g=c.createGain(),p=c.createStereoPanner(),t=c.currentTime+delay
    p.pan.value=pan
    o.frequency.setValueAtTime(a,t)
    o.frequency.linearRampToValueAtTime(a*1.15,t+len*.29)
    o.frequency.exponentialRampToValueAtTime(b,t+len)
    g.gain.setValueAtTime(0,t)
    g.gain.linearRampToValueAtTime(volume,t+len*.19)
    g.gain.exponentialRampToValueAtTime(.0001,t+len)
    o.connect(g).connect(p).connect(master)
    o.start(t)
    o.stop(t+len)
  }
  const r=Math.random()
  // A ship's horn, far off.
  if(kind==='horn')for(const [at,len] of [[0,.7],[.95,1.5]]){note(at,104,101,len,.05);note(at,156,152,len,.03)}
  if(kind==='boom'){
    // A far-off firework: a soft low thump, then a crackle.
    const src=c.createBufferSource(),filter=c.createBiquadFilter()
    const buffer=c.createBuffer(1,Math.floor(c.sampleRate*1.1),c.sampleRate)
    const samples=buffer.getChannelData(0)
    for(let i=0;i<samples.length;i++){
      const u=i/samples.length
      const thump=Math.exp(-u*14)*.5,crackle=u>.12&&Math.random()<.012*(1-u)?.6:0
      samples[i]=(Math.random()-.5)*(thump+crackle)*.22
    }
    src.buffer=buffer
    filter.type='lowpass'
    filter.frequency.value=900
    src.connect(filter).connect(master)
    src.start()
  }
  if(kind==='rustle'){
    const src=c.createBufferSource(),filter=c.createBiquadFilter()
    const buffer=c.createBuffer(1,Math.floor(c.sampleRate*.43),c.sampleRate)
    const samples=buffer.getChannelData(0)
    for(let i=0;i<samples.length;i++){
      const u=i/samples.length
      samples[i]=(Math.random()-.5)*.15*Math.sin(u*Math.PI*4)**4*(1-u*.6)
    }
    src.buffer=buffer
    filter.type='bandpass'
    filter.frequency.value=2300
    src.connect(filter).connect(master)
    src.start()
  }
  if(kind==='bells'){
    for(const i of [0,1,3,4,6])for(const f of [1,2.71,3.72]){
      const hz=(i%3===0?1175:1568)*f
      note(i*.17,hz,hz*.999,.48,.012/f,-.7+i*.21)
    }
  }
  if(kind==='treasure')[523,659,784,1047].forEach((f,i)=>note(.09*i,f,f,.39,.048))
  if(kind==='key'){const hz=[262,294,330,392,440,523,587,659][key];note(0,hz,hz,.47,.054)}
  if(kind==='squeak'){note(0,710,312,.21,.051);note(.13,425,731,.15,.03)}
  if(kind==='surf'){
    const buf=c.createBuffer(1,c.sampleRate*4,c.sampleRate)
    const samples=buf.getChannelData(0)
    for(let i=0;i<samples.length;i++)samples[i]=(Math.random()-.5)*.28*Math.sin(Math.PI*i/samples.length)**2
    const wave=c.createBufferSource(),res=c.createBiquadFilter()
    wave.buffer=buf
    res.type='bandpass'
    res.frequency.value=550
    res.frequency.linearRampToValueAtTime(180,c.currentTime+4)
    wave.connect(res).connect(master)
    wave.start()
  }
  if(kind==='strike'){
    note(0,340,94,.16,.066)
    note(.052,212,89,.24,.052)
    for(let i=0;i<6;i++)note(.09+i*.036,580+Math.random()*760,306,.105,.02)
  }
  if(kind==='melody'){
    const tune=[392,493.88,587.33,493.88,440,392,329.63,293.66,329.63,392,440,493.88,440,392]
    tune.forEach((hz,i)=>note(i*.32,hz,hz*.995,.31,.024))
  }
  if(kind==='reel')note(0,750+r*80,142,.046,.035)
  if(kind==='throw')note(0,245+r*55,505,.19,.029)
  if(kind==='water')for(let i=0;i<4;i++)note(i*.038,150+Math.random()*170,610,.1,.023)
  if(kind==='eat'){
    for(let i=0;i<6;i++)note(i*.014,370+Math.random()*880,120,.035,.036)
    note(.06,380+r*100,670,.136,.028)
  }
  if(kind==='call'&&c.currentTime>nextCall){
    nextCall=c.currentTime+3+r*3
    const pan=Math.random()-.5
    const phrase=[[1,.86],[.89,1.06,.93],[1.1],[1,.96,1.08,.8]][Math.floor(Math.random()*4)]
    phrase.forEach((k,i)=>{
      const pitch=(540+r*170)*k,len=i===phrase.length-1?.33:.18
      note(i*.19,pitch,pitch*.79,len,.026,pan)
      note(i*.19,pitch*2,pitch*1.58,len,.004,pan)
    })
  }
}
const button=document.querySelector('#sound')!,waves=document.querySelector('#waves')!
const path=waves.getAttribute('d')!
function show(){
  button.setAttribute('aria-label',t(muted?'소리 켜기':'소리 끄기'))
  waves.setAttribute('d',muted?'M16 9l6 6m0-6-6 6':path)
}
// Stored on this device only, next to the sea settings.
try{muted=localStorage.getItem('sea-sound')==='off'}catch{}
show()
button.addEventListener('click',()=>{
  muted=!muted
  try{muted?localStorage.setItem('sea-sound','off'):localStorage.removeItem('sea-sound')}catch{}
  if(!muted&&window.AudioContext)start()
  if(master)master.gain.value=muted?0:1
  show()
})
