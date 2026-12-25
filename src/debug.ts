// Test panel, opened with ?test in the address. It calls into the running game so any item,
// event or feature can be tried at once. Statistics are off while it is open.
import {prizes} from './fishing/rewards'
import {pools,tiers,type Entry} from './fishing/catch'
import {finds} from './play/travel'
import {replay,type Gesture} from './play/nudge'

type Lane='boat'|'air'|'sea'
export type Api={
  speed:(v:number)=>void
  place:(e:Entry)=>void
  give:(i:number)=>void
  play:(i:number)=>void
  gift:()=>void
  letter:()=>void
  theft:()=>void
  peek:()=>void
  sock:()=>void
  leap:()=>void
  encounter:(type:Lane,k:number)=>void
  meteor:()=>void
  sky:(k:number)=>void
  rig:(e:Entry)=>void
  fill:()=>void
  hurry:()=>void
  chase:()=>void
  sit:()=>void
  pose:(m:number)=>void
  shower:()=>void
  rainbow:()=>void
  fireworks:()=>void
  tern:()=>void
  reward:(k:number)=>void
  baby:()=>void
  petting:()=>void
  befriend:()=>void
  moment:(text:string)=>void
}

const scenes:Record<Lane,string[]>={
  boat:['여객선','돛단배','컨테이너선','어선','오리배','해적선'],
  air:['여객기','UFO','열기구','유성우','현수막 비행기','철새들'],
  sea:['돌고래 가족','고래','수평선의 문어','잠수함','상어','오리 가족','돌고래 떼']
}
const gestures:[Gesture,string][]=[['throw','먹이 던지기'],['look','둘러보기'],['pour','봉지 쏟기'],['hand','손으로 주기'],['bag','봉지 흔들기'],['tools','도구 버튼'],['cast','낚싯대 던지기'],['hook','챔질'],['refill','봉지 다시 받기'],['prop','소품 탭'],['pet','쓰다듬기'],['toy','선물 소품 꺼내기']]
const snapshotKey='test-snapshot'

const css=`
#test{position:fixed;z-index:20;top:max(8px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);font:13px/1.4 sans-serif;color:#163e51}
#test>button{display:block;width:auto;height:auto;margin:0 auto;padding:5px 12px;border:0;border-radius:99px;background:#163e51;color:#fff;font:bold 12px sans-serif;letter-spacing:.04em;opacity:.85}
#test .sheet{margin-top:6px;width:min(94vw,380px);max-height:calc(100dvh - 70px);overflow:auto;background:#fff9ebf2;border-radius:10px;box-shadow:0 6px 24px #0004;padding:6px 10px 10px}
#test details{border-bottom:1px solid #e3d9c6;padding:6px 0}
#test summary{cursor:pointer;font-weight:bold;padding:2px 0}
#test .row{display:flex;flex-wrap:wrap;gap:5px;margin:6px 0;align-items:center}
#test .row>span{flex:1 1 100%;color:#5d7380;font-size:12px}
#test .item{display:flex;gap:5px;align-items:center;margin:3px 0}
#test .item b{flex:1;font-weight:normal}
#test button.b{display:inline-block;width:auto;height:auto;padding:5px 8px;white-space:nowrap;border:0;border-radius:5px;background:#ddd7c9;color:inherit;font:inherit;cursor:pointer}
#test button.b[aria-pressed=true]{background:#1f7a6b;color:#fff}
#test button.b:active{transform:scale(.96)}
#test select,#test input{font:inherit;padding:4px;border:1px solid #c8bdaf;border-radius:5px;background:#fff;color:inherit}
#test input{flex:1}
#test p{margin:4px 0;color:#5d7380;font-size:12px}
`

function el<K extends keyof HTMLElementTagNameMap>(tag:K,props:Record<string,unknown>={},...kids:(Node|string)[]):HTMLElementTagNameMap[K]{
  const node=document.createElement(tag)
  Object.assign(node,props)
  node.append(...kids)
  return node
}
const button=(text:string,act:()=>void)=>el('button',{className:'b',textContent:text,onclick:act})
const row=(...kids:(Node|string)[])=>el('div',{className:'row'},...kids)
const note=(text:string)=>el('span',{textContent:text})
const section=(title:string,...kids:Node[])=>el('details',{},el('summary',{textContent:title}),...kids)

// The game's own settings selects: changing them here goes through the same code and storage.
function setting(id:string,value:string){
  const select=document.getElementById(id) as HTMLSelectElement
  select.value=value
  select.dispatchEvent(new Event('change'))
}
function mirror(id:string,label:string){
  const source=document.getElementById(id) as HTMLSelectElement
  const copy=el('select',{title:label})
  for(const o of source.options)copy.append(el('option',{value:o.value,textContent:label+' · '+o.textContent}))
  copy.value=source.value
  copy.onchange=()=>setting(id,copy.value)
  source.addEventListener('change',()=>{copy.value=source.value})
  return copy
}
const night=()=>{setting('hour','0');setting('weather','clear')}
const christmas=()=>setting('theme','christmas')
const tool=(k:number)=>document.querySelectorAll<HTMLButtonElement>('#items button')[k].click()

function snapshot(){
  const keep:Record<string,string>={}
  for(let i=0;i<localStorage.length;i++){
    const k=localStorage.key(i)!
    if(k!==snapshotKey)keep[k]=localStorage.getItem(k)!
  }
  localStorage.setItem(snapshotKey,JSON.stringify({at:Date.now(),keep}))
}

export function panel(api:Api){
  document.head.append(el('style',{textContent:css}))
  try{if(!localStorage.getItem(snapshotKey))snapshot()}catch{}

  const speeds=[.1,.25,.5,1,2,4,8].map(v=>{
    const b=button('×'+v,()=>{api.speed(v);speeds.forEach(x=>x.setAttribute('aria-pressed',String(x===b)))})
    b.setAttribute('aria-pressed',String(v===1))
    return b
  })
  const items=[...document.querySelectorAll<HTMLButtonElement>('#items button')]

  const tierSelect=el('select',{},...tiers.map((t,i)=>el('option',{value:String(i),textContent:t})))
  tierSelect.value='2'
  const entries=el('div')
  const listEntries=()=>{
    entries.replaceChildren(...pools[Number(tierSelect.value)].map(e=>el('div',{className:'item'},
      el('b',{textContent:e[0]}),
      button('난간에 놓기',()=>api.place(e)),
      button('다음에 낚기',()=>{api.rig(e);tool(3)})
    )))
  }
  tierSelect.onchange=listEntries
  listEntries()

  const memo=el('input',{placeholder:'여행 기록에 남길 말',value:'테스트로 남긴 순간'})
  const saved=el('p')
  const showSaved=()=>{
    try{
      const s=JSON.parse(localStorage.getItem(snapshotKey)||'null')
      saved.textContent=s?'테스트를 시작한 '+new Date(s.at).toLocaleString('ko-KR')+'의 상태를 보관 중이에요. 사진과 여행 기록 그림(IndexedDB)은 되돌리지 않아요.':'보관한 상태가 없어요.'
    }catch{saved.textContent=''}
  }
  showSaved()

  const sheet=el('div',{className:'sheet',hidden:true},
    section('진행',
      row(note('시간 배속'),...speeds),
      row(button('갈매기 쫓기',()=>document.getElementById('shoo')!.click()))
    ),
    section('날씨 · 시간 · 테마',
      row(mirror('hour','시간'),mirror('weather','날씨'),mirror('theme','테마')),
      row(button('밤 + 맑음',night),button('낮 + 맑음',()=>{setting('hour','12');setting('weather','clear')}),button('크리스마스',christmas))
    ),
    section('도구 · 봉지',
      row(note('누르면 그 도구로 바뀌고 봉지도 다시 채워져요'),...items.map((b,k)=>button(b.textContent||'',()=>tool(k))))
    ),
    section('이벤트',
      row(note('조건이 맞는 다음 순간에 시작해요 (갈매기가 비어 있을 때, 창이 닫혀 있을 때 등)'),
        button('갈매기 선물',api.gift),
        button('그림 편지 배달',api.letter),
        button('봉지 도둑',()=>{tool(0);api.theft()}),
        button('렌즈 빼꼼',api.peek),
        button('물고기 떼 점프',api.leap),
        button('별똥별',api.meteor),
        button('새우깡 비 (다음에 봉지 쏟을 때)',api.shower),
        button('무지개',api.rainbow),
        button('불꽃놀이',()=>{night();api.fireworks()}),
        button('성게 든 극제비갈매기',api.tern)
      ),
      row(note('크리스마스 (테마를 바꾸고, 하늘은 밤이 될 때까지 기다려요)'),
        button('양말 선물',()=>{christmas();api.sock()}),
        button('산타 썰매',()=>{christmas();night();api.sky(0)}),
        button('오로라',()=>{christmas();night();api.sky(1)})
      )
    ),
    section('도감 보상',
      row(note('받는 장면을 다시 봐요. 받은 것으로 저장돼요'),...prizes.map((p,k)=>button(p.name,()=>api.reward(k))))
    ),
    section('갈매기 동작',
      row(note('난간에 앉은 갈매기가 바로 해요'),
        button('한쪽 날개 펴기',()=>api.pose(6)),
        button('끼룩 울기',()=>api.pose(7)),
        button('깃털 털기',()=>api.pose(8)),
        button('날아오르기',()=>api.pose(-1)),
        button('아기 갈매기 부르기',api.baby),
        button('바로 친해지기 (이름 짓기)',api.befriend))
    ),
    section('지나가는 것',
      ...(Object.keys(scenes) as Lane[]).map(lane=>row(
        note({boat:'배',air:'하늘',sea:'바다'}[lane]),
        ...scenes[lane].map((name,k)=>button(name,()=>api.encounter(lane,k)))
      ))
    ),
    section('갈매기 선물품',
      el('p',{textContent:'받기 = 소품함에 넣기 · 놀기 = 바로 꺼내 갈매기와 놀기'}),
      ...finds.map((f,i)=>el('div',{className:'item'},el('b',{textContent:f.name}),button('받기',()=>api.give(i)),button('놀기',()=>api.play(i))))
    ),
    section('낚시 · 소품',
      row(button('도감 전체 채우기',api.fill)),
      el('p',{textContent:'아직 못 잡은 것을 하나씩 잡아 보관해요 (크리스마스 것 포함). 받지 않은 도감 보상은 차례로 나와요'}),
      row(tierSelect,button('입질 바로',api.hurry),button('큰 물고기 추격',()=>{api.chase();tool(3)}),button('찌에 앉기',()=>{api.sit();tool(3)})),
      el('p',{textContent:'큰 물고기 추격 = 다음 캐스트에서 큰 물고기가 쫓아와요'}),
      el('p',{textContent:'다음에 낚기 = 낚싯대로 바꾸고, 다음에 던지면 그것이 걸려요 (갈매기가 채 가지 않아요)'}),
      entries
    ),
    section('튜토리얼 (손끝 안내)',
      el('p',{textContent:'다시 = 해 본 적 없는 것으로 되돌려, 조건이 맞으면 손끝 점이 다시 나와요'}),
      ...gestures.map(([g,name])=>el('div',{className:'item'},el('b',{textContent:name}),button('다시',()=>replay(g)))),
      row(button('쓰다듬기 · 이름 튜토리얼',api.petting),button('전부 다시',()=>replay()))
    ),
    section('여행 기록',
      row(memo,button('남기기',()=>api.moment(memo.value.trim()||'테스트로 남긴 순간')))
    ),
    section('저장 데이터',
      saved,
      row(
        button('테스트 전으로 되돌리기',()=>{
          const s=JSON.parse(localStorage.getItem(snapshotKey)||'null')
          if(!s||!confirm('이 브라우저의 게임 기록을 테스트 시작 전으로 되돌리고 새로고침할까요?'))return
          localStorage.clear()
          for(const [k,v] of Object.entries(s.keep as Record<string,string>))localStorage.setItem(k,v)
          location.reload()
        }),
        button('지금 상태를 기준으로',()=>{snapshot();showSaved()})
      )
    )
  )
  const toggle=el('button',{textContent:'TEST',onclick:()=>{sheet.hidden=!sheet.hidden}})
  // Taps on the panel must not reach the sea underneath.
  const root=el('div',{id:'test'},toggle,sheet)
  for(const type of ['pointerdown','pointerup','pointermove','click','wheel'])root.addEventListener(type,e=>e.stopPropagation())
  document.body.append(root)
}
