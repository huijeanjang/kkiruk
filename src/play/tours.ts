import {tour,seen,markSeen,areas,type Step} from './coach'

const $=(s:string)=>document.querySelector(s)
const icon=(paths:string)=>'<svg viewBox="0 0 24 24">'+paths+'</svg>'
const icons={
  letter:icon('<path d="M3 6h18v12H3Z"/><path d="m3 6 9 7 9-7"/>')
}

const intro:Step[]=[
  {title:'먹이 주기',target:()=>[$('#bag'),areas.held?.()],text:'바다를 탭하면 먹이를 던질 수 있다.\n꾹 누르면 손으로 먹이를 내밀 수 있다.\n봉지를 위로 밀어 쏟을 수 있다.'},
  {title:'도구',target:()=>$('#tools'),text:'먹이를 바꾸거나 낚시를 할 수 있다.'},
  {title:'그 밖의 기능',target:()=>['#photo','#pause','#shoo','#gear','#help','#journal'].map(s=>$(s)),text:'카메라: 사진 찍기\n일시정지: 바다 멈추기\n바람: 갈매기 쫓기\n설정: 시간과 날씨 바꾸기\n물음표: 안내 다시 보기\n보관함: 선물과 기록 보기\n화면 드래그: 둘러보기'}
]

const keepsakes:Step[]=[
  {title:'소품함 · 그림 편지',target:()=>[[$('#findTitle'),$('#pearls')],$('#mailbox')],text:'소품함: 갈매기가 준 선물을 볼 수 있다. 누르면 꺼내서 놀 수 있다.\n그림 편지: 그림을 그려 다른 여행자에게 보낼 수 있다.'},
  {title:'낚시 가방 · 여행 기록',target:()=>[[$('#prizeBox summary'),$('#log summary:has(#bagCount)')],$('#memories article')],text:'도감 보상: 종류를 다 모으면 선물이 있다.\n낚시 가방: 잡은 물고기를 볼 수 있다. 숫자가 붙은 것은 쓸 때마다 하나씩 줄어든다. 점이 붙은 것은 계속 쓸 수 있다.\n여행 기록: 특별한 순간이 사진과 함께 남는다.'}
]

const petting:Step[]=[
  {title:'쓰다듬기',target:()=>areas.gull?.(),text:'갈매기를 쓰다듬을 수 있다.',play:true},
  {title:'이름 지어주기',target:()=>[[areas.gull?.(),$('#tag')]],text:'갈매기를 자주 쓰다듬거나 간식을 주어 친해지면 이름을 붙여줄 수 있다.'}
]

const letters:Step[]=[
  {title:'그림 편지',icon:icons.letter,text:'그린 그림은 개발진이 검토해 승인하면 다른 여행자에게 전해져요.\n개인정보나 불쾌한 그림은 승인되지 않아요.'}
]

export const showIntro=()=>tour(intro,()=>markSeen('sea-intro'))
export const showKeepsakes=()=>tour(keepsakes,()=>markSeen('sea-intro-box'))
// known: the player already pets gulls, so only the part about names is new.
export const showPetting=(known:boolean,done:()=>void)=>tour(known?petting.slice(1):petting,()=>{markSeen('sea-intro-pet');done()})
export const showLetters=()=>tour(letters)

function intro1st(){
  if(!seen('sea-intro')&&!document.querySelector<HTMLDialogElement>('dialog')!.open)showIntro()
}
// First visit: let the sea appear before the tour starts.
setTimeout(intro1st,1400)
document.getElementById('journal')!.addEventListener('click',()=>{
  if(!seen('sea-intro-box'))setTimeout(showKeepsakes,260)
})
// The question mark replays the first tour.
document.getElementById('help')!.onclick=showIntro
document.getElementById('boxHelp')!.onclick=()=>{
  // An open bag would push the travel log out of sight.
  document.querySelector<HTMLDetailsElement>('#log details:has(#bagCount)')!.open=false
  showKeepsakes()
}
document.getElementById('paperHelp')!.onclick=showLetters
