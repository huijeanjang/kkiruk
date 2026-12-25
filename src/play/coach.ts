import {t} from '../base/i18n'
// Guided tours: a card that walks through the controls, lighting up the buttons or areas each step
// talks about. Shown once on first visit and on the first visit to the keepsake box, and on request.
// A target is a page element, a screen area (for things drawn in 3D), or a list lit as one frame.
type Target=Element|DOMRect|null|undefined
type Group=Target|Target[]
// top: keep the card at the top of the screen.
// play: the player does the thing itself. Touches pass through the dimmed screen to the sea, and
// the game moves on with advance().
export type Step={title:string,text:string,target?:()=>Group|Group[],icon?:string,top?:boolean,play?:boolean}
// Screen areas of 3D things, registered by the game.
export const areas:Record<string,()=>DOMRect|null>={}

const svg='http://www.w3.org/2000/svg'
const box=document.createElement('dialog')
box.id='coach'
box.innerHTML=`<svg class="shade" aria-hidden="true"><defs><mask id="coachHoles"><rect width="100%" height="100%" fill="white"/><g class="holes"></g></mask></defs>
  <rect class="dim" width="100%" height="100%" mask="url(#coachHoles)"/><g class="rings"></g></svg>
<div class="card" role="document">
  <div class="art" aria-hidden="true"></div><small></small><h3></h3><p></p>
  <nav><button class="skip">${t('건너뛰기')}</button><span></span><button class="back">${t('이전')}</button><button class="next">${t('다음')}</button></nav>
</div>`
document.body.append(box)
const holes=box.querySelector('.holes')!,rings=box.querySelector('.rings')!
const card=box.querySelector<HTMLElement>('.card')!
const art=card.querySelector<HTMLElement>('.art')!,count=card.querySelector('small')!
const title=card.querySelector('h3')!,text=card.querySelector('p')!
const skip=card.querySelector<HTMLButtonElement>('.skip')!,back=card.querySelector<HTMLButtonElement>('.back')!,next=card.querySelector<HTMLButtonElement>('.next')!

let steps:Step[]=[],at=0,finish=()=>{}
export const coaching=()=>box.open

export function seen(key:string){
  try{return !!localStorage.getItem(key)}catch{return true}
}
export function markSeen(key:string){
  try{localStorage.setItem(key,'1')}catch{}
}

function rect(t:Target):DOMRect|null{
  if(!t)return null
  if(t instanceof DOMRect)return t
  if((t as HTMLElement).hidden||t.closest('[hidden]'))return null
  const r=t.getBoundingClientRect()
  if(!r.width||!r.height)return null
  // Only the part showing inside a scrolled window.
  const w=t.closest('dialog')?.getBoundingClientRect()
  if(!w)return r
  const top=Math.max(r.top,w.top+8),bottom=Math.min(r.bottom,w.bottom-8)
  return bottom-top>12?new DOMRect(r.left,top,r.width,bottom-top):null
}
function area(g:Group):DOMRect|null{
  const rs=(Array.isArray(g)?g:[g]).map(rect).filter((r):r is DOMRect=>!!r)
  if(!rs.length)return null
  const l=Math.min(...rs.map(r=>r.left)),t=Math.min(...rs.map(r=>r.top))
  return new DOMRect(l,t,Math.max(...rs.map(r=>r.right))-l,Math.max(...rs.map(r=>r.bottom))-t)
}
function frame(parent:Element,r:DOMRect,pad:number){
  const rect=document.createElementNS(svg,'rect')
  rect.setAttribute('x',String(r.left-pad))
  rect.setAttribute('y',String(r.top-pad))
  rect.setAttribute('width',String(r.width+pad*2))
  rect.setAttribute('height',String(r.height+pad*2))
  rect.setAttribute('rx',String(Math.min(24,Math.min(r.width,r.height)/2+pad)))
  parent.append(rect)
}
// Redrawn every frame: buttons scroll and the snack in hand moves.
const groups=()=>{
  const found=steps[at]?.target?.()
  // One group, or several: a bare list of targets means one frame each.
  return Array.isArray(found)?found:[found]
}
function place(){
  if(!box.open)return
  requestAnimationFrame(place)
  const targets=groups()
  holes.replaceChildren()
  rings.replaceChildren()
  const shown=targets.map(area).filter((r):r is DOMRect=>!!r)
  for(const r of shown){frame(holes,r,7);frame(rings,r,7)}
  card.style.top=(steps[at]?.top?24:spot(shown,card.offsetHeight))+'px'
}
// Where the card covers the lit areas least: the lowest free gap that fits it, else the
// spot with the least overlap. Lit areas get the ring and a little air around them.
function spot(lit:DOMRect[],h:number){
  const H=document.body.clientHeight||innerHeight
  const edge=24,air=14
  const low=edge,high=Math.max(low,H-edge-h)
  const cover=(y:number)=>lit.reduce((sum,r)=>sum+Math.max(0,Math.min(y+h,r.bottom+air)-Math.max(y,r.top-air)),0)
  let best=high,least=Infinity
  for(let y=high;y>=low;y-=4){
    const c=cover(y)
    if(c<least-.5){least=c;best=y}
    if(c===0)break
  }
  return best
}
function mount(play:boolean){
  if(box.open&&box.classList.contains('through')===play)return
  if(box.open)box.close()
  box.classList.toggle('through',play)
  if(play){
    box.show()
    // Opening focuses the first button, which would draw a ring around "skip".
    if(document.activeElement instanceof HTMLElement)document.activeElement.blur()
  }
  else box.showModal()
}
function show(i:number){
  at=i
  const step=steps[i]
  mount(!!step.play)
  count.textContent=steps.length>1?(i+1)+' / '+steps.length:''
  title.textContent=t(step.title)
  text.textContent=t(step.text)
  art.innerHTML=step.icon||''
  art.hidden=!step.icon
  back.hidden=i===0||!!steps[i-1].play
  next.hidden=!!step.play
  next.textContent=t(i===steps.length-1?(steps.length>1&&!steps[0].play?'시작하기':'닫기'):'다음')
  skip.hidden=i===steps.length-1
  // From the last to the first, so all of them show when they fit and the first one always does.
  const parts=groups().flat().filter((t):t is Element=>t instanceof Element&&!t.closest('[hidden]'))
  for(const part of parts.reverse())part.scrollIntoView({block:'nearest'})
}
function close(){
  if(!box.open)return
  box.close()
  finish()
}
next.onclick=()=>at<steps.length-1?show(at+1):close()
back.onclick=()=>show(Math.max(0,at-1))
skip.onclick=close
box.addEventListener('cancel',e=>{e.preventDefault();close()})
box.addEventListener('keydown',e=>{
  if(e.key==='ArrowRight'&&!next.hidden)next.click()
  if(e.key==='ArrowLeft'&&!back.hidden)back.click()
})
// Game input must not reach the sea while a tour is open.
for(const type of ['pointerdown','pointerup','pointermove','click','wheel','touchstart'])box.addEventListener(type,e=>e.stopPropagation())

export function advance(){
  if(box.open&&steps[at].play&&at<steps.length-1)show(at+1)
}
export function tour(list:Step[],done=()=>{}){
  if(box.open)return
  steps=list
  finish=done
  show(0)
  requestAnimationFrame(place)
  next.focus()
}
