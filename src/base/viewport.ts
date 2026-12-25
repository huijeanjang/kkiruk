// The layout viewport can be larger than the visible area on mobile.
export let innerWidth=0,innerHeight=0,left=0,top=0
export function followViewport(resize:()=>void){
  const v=window.visualViewport
  const root=document.documentElement
  function sync(){
    const width=Math.floor(v?.width||window.innerWidth)
    const height=Math.floor(v?.height||window.innerHeight)
    if(!width||!height)return
    left=v?.offsetLeft??0
    top=v?.offsetTop??0
    root.style.setProperty('--vx',left+'px')
    root.style.setProperty('--vy',top+'px')
    if(width===innerWidth&&height===innerHeight)return
    innerWidth=width
    innerHeight=height
    root.style.setProperty('--vw',width+'px')
    root.style.setProperty('--vh',height+'px')
    resize()
  }
  let pending=false
  function schedule(){
    if(pending)return
    pending=true
    requestAnimationFrame(()=>{pending=false;sync()})
  }
  sync()
  window.addEventListener('resize',schedule)
  window.addEventListener('pageshow',schedule)
  v?.addEventListener('resize',schedule)
  v?.addEventListener('scroll',schedule)
  // Body is pinned to the visible area with overflow hidden, so it is a scroll box of its own:
  // a focus or scrollIntoView on something hanging past its edge would scroll it and bare the
  // sky-blue background under the canvas. It never scrolls on purpose, so undo it.
  document.body.addEventListener('scroll',()=>{
    if(document.body.scrollTop||document.body.scrollLeft)document.body.scrollTo(0,0)
  },{passive:true})
}
