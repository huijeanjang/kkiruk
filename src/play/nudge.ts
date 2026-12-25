import {count as stat} from '../base/stats'
// Wordless hints. A ghost fingertip acts out one gesture the player has not found yet. Trying the
// gesture retires its hint for good; an ignored hint comes back a few minutes later, a set number
// of times in all on this device.
export type Gesture='throw'|'look'|'hand'|'bag'|'tools'|'cast'|'hook'|'refill'|'prop'|'pour'|'pet'|'toy'
// [x, y] in viewport pixels, plus an optional travel for drags. rub: back and forth along dx.
export type Spot={x:number,y:number,dx?:number,dy?:number,rub?:boolean}
// urgent: shows even while the player is busy. eager: skips the pause between hints.
// times: how often it may show if ignored (default 2).
type Plan={gesture:Gesture,after:number,spot:()=>Spot|null,urgent?:boolean,eager?:boolean,times?:number}

const key='sea-tried'
let tried:Partial<Record<Gesture,1>>={}
try{tried=JSON.parse(localStorage.getItem(key)||'{}')||{}}catch{}
let shown:Partial<Record<Gesture,{n:number,at:number}>>={}
try{shown=JSON.parse(localStorage.getItem('sea-hinted')||'{}')||{}}catch{}
const store=()=>{try{localStorage.setItem(key,JSON.stringify(tried));localStorage.setItem('sea-hinted',JSON.stringify(shown))}catch{}}
const again=4*60000

const hint=document.createElement('div')
hint.id='nudge'
hint.hidden=true
hint.setAttribute('aria-hidden','true')
hint.append(document.createElement('b'),document.createElement('i'))
document.body.append(hint)

const showFor=3.6,gap=3
let current:Gesture|null=null,until=0,lastShown=-gap

export function hide(){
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
  if(g){delete tried[g];delete shown[g]}
  else{tried={};shown={}}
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
      const past=shown[plan.gesture]
      if(past&&(past.n>=(plan.times??2)||Date.now()-past.at<again))continue
      if(!plan.urgent&&(!quiet||!plan.eager&&time-lastShown<gap))continue
      const spot=plan.spot()
      if(!spot)continue
      current=plan.gesture
      stat('hint_'+plan.gesture)
      until=time+showFor
      lastShown=time
      shown[plan.gesture]={n:(past?.n??0)+1,at:Date.now()}
      store()
      hint.classList.toggle('rub',!!spot.rub)
      hint.classList.toggle('move',!spot.rub&&!!(spot.dx||spot.dy))
      place(spot)
      hint.hidden=false
      // Restart the animation from its first frame.
      for(const part of hint.children)(part as HTMLElement).getAnimations().forEach(a=>{a.currentTime=0})
      return
    }
  }
}
// A finger the game holds up itself, for a tutorial step: it loops until told to stop.
let guiding=false
export function guide(spot:Spot|null){
  if(!spot){
    if(guiding)hide()
    guiding=false
    return
  }
  if(!guiding){
    hide()
    hint.classList.toggle('rub',!!spot.rub)
    hint.classList.toggle('move',!spot.rub&&!!(spot.dx||spot.dy))
  }
  guiding=true
  hint.hidden=false
  place(spot)
}
export const knows=(g:Gesture)=>!!tried[g]
function place({x,y,dx=0,dy=0}:Spot){
  hint.style.left=x+'px'
  hint.style.top=y+'px'
  hint.style.setProperty('--dx',dx+'px')
  hint.style.setProperty('--dy',dy+'px')
}
