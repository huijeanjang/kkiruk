import * as T from 'three'
import {box} from '../models/model'
import {t,word,lang} from '../base/i18n'
import {audio} from '../base/sound'
import {count as stat} from '../base/stats'
import {closeness,known,nickname,rename} from './travel'
// Making friends: petting a gull shows a heart that fills up as it gets closer. Once full, its
// name appears beside the heart and can be changed. A named gull wears a ribbon on its ankle.
const colors=[0xe64553,0x2f8fd8,0xf0a81c,0x8d5fd3,0x2fa36b,0xef6fa5]
const heart='M12 20.5 4.2 12.8a5 5 0 0 1 7.1-7l.7.7.7-.7a5 5 0 0 1 7.1 7Z'
const tag=document.createElement('button')
tag.id='tag'
tag.hidden=true
tag.innerHTML=`<i><svg viewBox="0 0 24 24"><path d="${heart}"/></svg><svg class="full" viewBox="0 0 24 24"><path d="${heart}"/></svg></i><span></span><svg class="pen" viewBox="0 0 24 24"><path d="m4 20 1-4.5L16.5 4 20 7.5 8.5 19ZM14 6.5l3.5 3.5"/></svg>`
document.body.append(tag)
const label=tag.querySelector('span')!,pen=tag.querySelector<SVGElement>('.pen')!

const dialog=document.querySelector('dialog')!
const panel=document.getElementById('naming')!,field=document.querySelector<HTMLInputElement>('#nameField')!
field.maxLength=lang==='en'?14:8
const called=(i:number)=>known.names[i]||word(nickname(i))

export function friends(legs:T.Group[],named:(i:number)=>void){
  const bows=legs.map((leg,i)=>{
    const bow=new T.Group(),c=colors[i%colors.length]
    box(bow,c,.066,.074,.05,0,0,0)
    for(const s of [-1,1])box(bow,c,.06,.03,.055,s*.055,-.045,0).rotation.y=s*.45
    bow.position.z=-.15
    leg.add(bow)
    return bow
  })
  const dress=()=>bows.forEach((b,i)=>{b.visible=!!known.names[i]})
  dress()
  let who=-1,until=0,close=false
  function write(){
    close=closeness(who)>=1
    // The first bit already shows in the narrow tip of the heart.
    const near=closeness(who)
    tag.style.setProperty('--near',String(near?.25+.75*near:0))
    tag.setAttribute('aria-label',t('이름 지어주기'))
    tag.disabled=!close
    label.hidden=!close
    pen.style.display=close?'':'none'
    label.textContent=close?called(who):''
  }
  tag.onclick=()=>{
    if(who<0||!close)return
    field.value=known.names[who]||''
    field.placeholder=called(who)
    dialog.querySelectorAll('section').forEach(s=>s.hidden=s!==panel)
    dialog.showModal()
    field.focus()
  }
  document.querySelector<HTMLFormElement>('#nameForm')!.onsubmit=e=>{
    e.preventDefault()
    const name=field.value.trim().replace(/\s+/g,' ')
    if(who>=0&&name!==(known.names[who]||'')){
      rename(who,name)
      dress()
      write()
      if(name){stat('named');audio('bells');named(who)}
    }
    dialog.close()
  }
  return {
    // The gull whose tag is up, or -1.
    get who(){return who},
    get naming(){return dialog.open&&!panel.hidden},
    show(i:number,time:number){
      if(who!==i){who=i;write()}
      until=time+(close?8:4)
    },
    // Closeness changed; a full heart is worth a little cheer.
    warm(time:number){
      const before=close
      if(who<0)return
      write()
      if(close)until=time+8
      if(close&&!before)audio('bells')
      tag.animate([{scale:'1'},{scale:close&&!before?'1.35':'1.14'},{scale:'1'}],{duration:close&&!before?520:300,easing:'ease-out'})
    },
    // at: just above its head on screen, or null while it cannot be shown.
    update(time:number,at:{x:number,y:number}|null,width:number){
      if(who>=0&&time>until)who=-1
      tag.hidden=who<0||!at
      if(tag.hidden)return
      const half=tag.offsetWidth/2+10
      tag.style.left=Math.round(Math.max(half,Math.min(width-half,at!.x)))+'px'
      tag.style.top=Math.round(Math.max(118,at!.y))+'px'
    }
  }
}
