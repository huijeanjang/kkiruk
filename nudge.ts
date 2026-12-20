import {count as stat} from './stats'
// Wordless first-visit hints. A ghost fingertip acts out one gesture the player has not found yet,
// once, then never again on this device. Trying a gesture yourself retires its hint for good.
export type Gesture='throw'|'look'|'hand'|'bag'|'tools'|'cast'|'hook'|'refill'|'prop'|'pour'
// [x, y] in viewport pixels, plus an optional travel for drags.
export type Spot={x:number,y:number,dx?:number,dy?:number}
type Plan={gesture:Gesture,after:number,spot:()=>Spot|null,urgent?:boolean}

const key='sea-tried'
let tried:Partial<Record<Gesture,1>>={}
try{tried=JSON.parse(localStorage.getItem(key)||'{}')||{}}catch{}
const store=()=>{try{localStorage.setItem(key,JSON.stringify(tried))}catch{}}

const hint=document.createElement('div')
hint.id='nudge'
hint.hidden=true
hint.setAttribute('aria-hidden','true')
hint.append(document.createElement('b'),document.createElement('i'))
document.body.append(hint)

const showFor=3.6,gap=18
let current:Gesture|null=null,until=0,lastShown=-gap

function hide(){
  current=null
  hint.hidden=true
}
export function done(g:Gesture){
  if(current===g)hide()
  if(tried[g])return
  tried[g]=1
  stat('learn_'+g)
  store()
}
document.getElementById('tools')!.addEventListener('click',()=>done('tools'))
// Any touch while a hint plays means the player has taken over: stop it, it was seen.
document.addEventListener('pointerdown',()=>{if(current)hide()},true)

// Test panel: forget that a gesture (or every gesture) was tried, so its hint can play again.
export function replay(g?:Gesture){
  if(g)delete tried[g]
  else tried={}
  store()
  hide()
  lastShown=-gap
}
export function nudges(plans:Plan[]){
  return (time:number,quiet:boolean)=>{
    if(current){
      const plan=plans.find(p=>p.gesture===current)!
      const spot=time<until?plan.spot():null
      if(!spot||!quiet&&!plan.urgent){hide();return}
      place(spot)
      return
    }
    for(const plan of plans){
      if(tried[plan.gesture]||time<plan.after)continue
      if(!plan.urgent&&(!quiet||time-lastShown<gap))continue
      const spot=plan.spot()
      if(!spot)continue
      current=plan.gesture
      stat('hint_'+plan.gesture)
      until=time+showFor
      lastShown=time
      // Seen once is enough; it will not come back even if the player ignores it.
      tried[plan.gesture]=1
      store()
      hint.classList.toggle('move',!!(spot.dx||spot.dy))
      place(spot)
      hint.hidden=false
      // Restart the animation from its first frame.
      for(const part of hint.children)(part as HTMLElement).getAnimations().forEach(a=>{a.currentTime=0})
      return
    }
  }
}
function place({x,y,dx=0,dy=0}:Spot){
  hint.style.left=x+'px'
  hint.style.top=y+'px'
  hint.style.setProperty('--dx',dx+'px')
  hint.style.setProperty('--dy',dy+'px')
}
