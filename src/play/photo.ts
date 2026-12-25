import {t,locale} from '../base/i18n'
import {count as stat} from '../base/stats'
import {autoPhoto} from './travel'
import {vault} from '../base/vault'
import * as T from 'three'
export function photos(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.PerspectiveCamera,gear:T.Object3D[]){
  const recent=document.querySelector<HTMLButtonElement>('#recent')!
  const preview=recent.querySelector('img')!
  const frame=document.querySelector<HTMLImageElement>('#frame')!
  const strip=document.querySelector('#strip')!
  const save=document.querySelector<HTMLAnchorElement>('#save')!
  const share=document.querySelector<HTMLButtonElement>('#share')!
  const shots:{url:string,file:File,button:HTMLButtonElement,at:number}[]=[]
  // The 12 newest shots stay on this device between visits.
  function add(blob:Blob,at:number){
    const url=URL.createObjectURL(blob)
    const file=new File([blob],'끼룩-'+at+'.jpg',{type:'image/jpeg'})
    const button=document.createElement('button'),img=new Image()
    img.src=preview.src=url
    img.alt=t('촬영 사진')+' '+new Date(at).toLocaleString(locale)
    button.append(img)
    strip.prepend(button)
    const shot={url,file,button,at}
    button.onclick=()=>select(shot)
    shots.unshift(shot)
    if(shots.length>12){
      const old=shots.pop()!
      URL.revokeObjectURL(old.url)
      old.button.remove()
      vault.remove('album',old.at).catch(()=>{})
    }
    select(shot)
    recent.hidden=false
  }
  vault.keys('album').then(async keys=>{
    for(const at of keys.sort((a,b)=>a-b)){
      const blob=await vault.get<Blob>('album',at)
      if(blob&&!shots.some(s=>s.at===at))add(blob,at)
    }
  }).catch(()=>{})
  function select(shot:typeof shots[number]){
    frame.src=save.href=shot.url
    save.download=shot.file.name
    const data={files:[shot.file]}
    share.hidden=!navigator.canShare?.(data)
    share.onclick=()=>navigator.share(data).catch(err=>{if(err.name!=='AbortError')save.click()})
    shots.forEach(s=>s.button.setAttribute('aria-pressed',String(s===shot)))
  }
  const view=document.querySelector<HTMLElement>('#view')!
  const shutter=document.querySelector<HTMLButtonElement>('#snap')!
  const zoom=document.querySelector<HTMLInputElement>('#zoom')!
  const filter=document.getElementById('filter')!,roll=document.getElementById('roll')!
  const filters=['원본','흑백','필름','파랑']
  const styles=['none','grayscale(1)','sepia(.65)','hue-rotate(28deg)']
  const angles=[0,-12,-6,6,12]
  let f=0,r=0
  function adjust(){
    camera.zoom=view.hidden?1:Number(zoom.value)
    camera.rotation.z=view.hidden?0:angles[r]*Math.PI/180
    camera.updateProjectionMatrix()
    view.querySelector('output')!.textContent='●  '+camera.zoom.toFixed(1)+'×'
    filter.textContent=t(filters[f])
    roll.textContent=angles[r]+'°'
    renderer.domElement.style.filter=view.hidden?'none':styles[f]
  }
  document.getElementById('photo')!.onclick=()=>{
    document.body.classList.add('finder')
    view.hidden=false
    adjust()
    renderer.domElement.animate([{transform:'scale(.84)',opacity:.25},{transform:'scale(1)',opacity:1}],{duration:260})
  }
  document.getElementById('leave')!.onclick=()=>{
    document.body.classList.remove('finder')
    view.hidden=true
    adjust()
  }
  renderer.domElement.addEventListener('wheel',e=>{
    if(view.hidden||document.querySelector('dialog[open]'))return
    e.preventDefault()
    zoom.value=String(Number(zoom.value)-Math.sign(e.deltaY)*.2)
    adjust()
  },{passive:false})
  zoom.oninput=adjust
  filter.onclick=()=>{f=(f+1)%filters.length;adjust()}
  roll.onclick=()=>{r=(r+1)%angles.length;adjust()}
  const lens=document.createElement('div')
  lens.style.cssText='position:absolute;pointer-events:none;inset:10% 6% 20%;border:1px solid #fffa;box-shadow:0 0 0 200vmax #07151d99'
  view.prepend(lens)
  view.style.overflow='hidden'
  view.style.zIndex='1'
  shutter.onclick=()=>{
    shutter.disabled=true
    const states=gear.map(g=>g.visible)
    gear.forEach(g=>g.visible=false)
    renderer.render(scene,camera)
    const src=renderer.domElement
    const crop=document.createElement('canvas')
    crop.width=Math.round(src.width*.88)
    crop.height=Math.round(src.height*.70)
    const ctx=crop.getContext('2d')!
    ctx.drawImage(src,-Math.round(src.width*.06),-Math.round(src.height*.1))
    if(f){
      const pixels=ctx.getImageData(0,0,crop.width,crop.height)
      const d=pixels.data
      const matrix=[
        [],[.2126,.7152,.0722,.2126,.7152,.0722,.2126,.7152,.0722],
        [.60545,.49985,.12285,.22685,.7959,.1092,.1768,.3471,.43515],
        [.808,-.252,.444,.092,1.033,-.125,-.345,.419,.926]
      ][f]
      for(let i=0;i<d.length;i+=4){
        const a=d[i],b=d[i+1],c=d[i+2]
        for(let j=0;j<3;j++)d[i+j]=matrix[j*3]*a+matrix[j*3+1]*b+matrix[j*3+2]*c
      }
      ctx.putImageData(pixels,0,0)
    }
    crop.toBlob(blob=>{
      shutter.disabled=false
      if(!blob)return
      const at=Date.now()
      add(blob,at)
      stat('photo')
      vault.put('album',at,blob).catch(()=>{})
      recent.animate([{transform:'scale(1.4)'},{transform:'rotate(-6deg)'}],{duration:320})
    },'image/jpeg',.96)
    gear.forEach((g,i)=>g.visible=states[i])
    renderer.domElement.animate([{filter:'brightness(2)'},{filter:'brightness(1)'}],{duration:170})
  }
  return {
    get active(){return !view.hidden},
    render(){
      const states=gear.map(g=>g.visible)
      if(!view.hidden)gear.forEach(g=>g.visible=false)
      renderer.render(scene,camera)
      autoPhoto(renderer.domElement,renderer.getContext().isContextLost())
      if(!view.hidden)gear.forEach((g,i)=>g.visible=states[i])
    }
  }
}
