import {t,word} from '../base/i18n'
import {pools,portrait,seasonal,tiers} from './catch'
import {prizes,got,shown,toggle,bowlFish,setBowlFish,unseen,looked} from './rewards'
import {visits} from '../play/travel'
// The rewards of the fishing bag, kept in the storage box: a switch for each one received, the
// fish for the bowl, and the letter that comes with the lighthouse.
const box=document.querySelector<HTMLDetailsElement>('#prizeBox')!,list=document.getElementById('prizeList')!
const dialog=document.querySelector('dialog')!
let choosing=false
// A new reward opens the box by itself until the player has closed it once.
box.ontoggle=()=>{if(!box.open)looked()}
function make<K extends keyof HTMLElementTagNameMap>(tag:K,props:object={},...kids:(Node|string)[]){
  const node=Object.assign(document.createElement(tag),props)
  node.append(...kids)
  return node
}
export function shelf(caught:(name:string)=>boolean,casts:()=>number){
  const parts=pools.map(pool=>pool.filter(e=>!seasonal(e)))
  const count=(k:number)=>k<4?parts[k].filter(e=>caught(e[0])).length:parts.flat().filter(e=>caught(e[0])).length
  const size=(k:number)=>k<4?parts[k].length:parts.flat().length
  box.hidden=!count(4)
  if(unseen())box.open=true
  document.getElementById('prizeCount')!.textContent=prizes.filter((_,k)=>got(k)).length+' / '+prizes.length
  list.replaceChildren(...prizes.map((p,k)=>{
    if(!got(k))return make('div',{className:'locked'},make('span',{textContent:'?'}),make('small',{textContent:(k<4?t(tiers[k]):t('도감 전체'))+' '+count(k)+' / '+size(k)}))
    const line=make('div',{},make('span',{textContent:t(p.name)}))
    if(p.id==='bowl'){
      const entry=pools.flat().find(e=>e[0]===bowlFish())!
      const pick=make('button',{className:'fish',ariaLabel:t('어항 물고기 바꾸기'),onclick:()=>{choosing=!choosing;shelf(caught,casts)}},make('img',{src:portrait(entry),alt:''}))
      pick.setAttribute('aria-expanded',String(choosing))
      line.append(pick)
    }
    if(p.id==='tower')line.append(make('button',{className:'more',textContent:t('편지 보기'),onclick:()=>letter(casts())}))
    const flip=make('button',{className:'switch',ariaLabel:t(p.name),onclick:()=>{flip.setAttribute('aria-checked',String(toggle(k)))}})
    flip.setAttribute('role','switch')
    flip.setAttribute('aria-checked',String(shown(k)))
    line.append(flip)
    if(p.id!=='bowl'||!choosing)return line
    // Anything alive that has been caught can live in the bowl.
    const tank=make('div',{className:'tank'},...pools.slice(0,2).flat().filter(e=>caught(e[0])).map(e=>{
      const b=make('button',{title:word(e[0]),ariaLabel:word(e[0]),onclick:()=>{setBowlFish(e[0]);shelf(caught,casts)}},make('img',{src:portrait(e),alt:''}))
      b.setAttribute('aria-pressed',String(e[0]===bowlFish()))
      return b
    }))
    return make('div',{className:'open'},line,tank)
  }))
}
// A thank-you for filling the whole bag, with everything the player caught pasted around it.
export function letter(casts:number){
  const page=document.getElementById('thanks')!
  document.getElementById('thanksText')!.textContent=t('도감을 다 채워 주셔서 고맙습니다.\n{visits}번 찾아와 {casts}번 낚아 올린 바다에\n등대가 섰어요.\n\n불은 늘 켜 둘게요.\n언제든 또 놀러 오세요.',{visits,casts})
  document.getElementById('thanksCatch')!.replaceChildren(...pools.flat().filter(e=>!seasonal(e)).map(e=>make('img',{src:portrait(e),alt:''})))
  dialog.querySelectorAll('section').forEach(s=>s.hidden=s!==page)
  if(!dialog.open)dialog.showModal()
  dialog.scrollTop=0
}
