import {tour,seen,markSeen,areas,type Step} from './coach'

const $=(s:string)=>document.querySelector(s)
const icon=(paths:string)=>'<svg viewBox="0 0 24 24">'+paths+'</svg>'
const icons={
  letter:icon('<path d="M3 6h18v12H3Z"/><path d="m3 6 9 7 9-7"/>')
}

const intro:Step[]=[
  {title:'먹이 주기',target:()=>[$('#bag'),areas.held?.()],text:'바다를 탭하면 먹이를 던질 수 있다.\n꾹 누르면 손으로 먹이를 내밀 수 있다.\n봉지를 위로 밀어 쏟을 수 있다.'},
  {title:'도구',target:()=>$('#tools'),text:'먹이를 바꾸거나 낚시를 할 수 있다.'},
  {title:'그 밖의 기능',target:()=>['#photo','#shoo','#gear','#help','#journal'].map(s=>$(s)),text:'카메라: 사진 찍기\n바람: 갈매기 쫓기\n설정: 시간과 날씨 바꾸기\n물음표: 안내 다시 보기\n보관함: 선물과 기록 보기\n화면 드래그: 둘러보기'}
]

const keepsakes:Step[]=[
  {title:'소품함 · 그림 편지',target:()=>[[$('#findTitle'),$('#pearls')],$('#mailbox')],text:'갈매기 소품함: 갈매기가 준 선물을 볼 수 있다. 누르면 꺼내서 놀 수 있다.\n그림 편지: 그림을 그려 다른 여행자에게 보낼 수 있다.'},
  {title:'낚시 가방 · 여행 기록',target:()=>[$('#log summary'),$('#memories article')],text:'낚시 가방: 잡은 물고기를 볼 수 있다.\n여행 기록: 특별한 순간이 사진과 함께 남는다.'}
]

const letters:Step[]=[
  {title:'그림 편지',icon:icons.letter,text:'그린 그림은 개발진이 검토해 승인하면 다른 여행자에게 전해져요.\n개인정보나 불쾌한 그림은 승인되지 않아요.'}
]

export const showIntro=()=>tour(intro,()=>markSeen('sea-intro'))
export const showKeepsakes=()=>tour(keepsakes,()=>markSeen('sea-intro-box'))
export const showLetters=()=>tour(letters)

// X's in-app browser lays its post sheet over the lower part of the page, hiding the bag and
// the snack in hand. The page cannot tell how much is covered, so suggest another browser.
const inX=/Twitter/i.test(navigator.userAgent)
const elsewhere:Step[]=[{
  title:'다른 브라우저 권장',top:true,
  text:'X 앱 안에서는 화면 아래가 가려진다.\n다른 브라우저에서 여는 것을 권장한다.'
}]
function intro1st(){
  if(!seen('sea-intro')&&!document.querySelector<HTMLDialogElement>('dialog')!.open)showIntro()
}
// First visit: let the sea appear before the tour starts.
setTimeout(()=>{
  let told=false
  try{told=!!sessionStorage.getItem('sea-x')}catch{}
  if(!inX||told)return intro1st()
  try{sessionStorage.setItem('sea-x','1')}catch{}
  tour(elsewhere,intro1st)
},1400)
document.getElementById('journal')!.addEventListener('click',()=>{
  if(!seen('sea-intro-box'))setTimeout(showKeepsakes,260)
})
// The question mark replays the first tour.
document.getElementById('help')!.onclick=showIntro
document.getElementById('boxHelp')!.onclick=showKeepsakes
document.getElementById('paperHelp')!.onclick=showLetters
