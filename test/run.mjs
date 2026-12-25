// npm test: plays the game in a hidden Chrome and reports anything that breaks.
//   npm test            everything
//   npm test fish save  only these scenes
// Failing scenes leave a picture in verification/test/.
import {mkdirSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {createServer} from 'vite'
import {source,catches} from './source.mjs'

const only=process.argv.slice(2),shots='verification/test'
let failed=0
const check=(name,problems)=>{
  if(problems.length)failed++
  console.log((problems.length?'  ✗ ':'  ✓ ')+name)
  for(const p of problems.slice(0,12))console.log('      '+String(p).split('\n')[0].slice(0,220))
}
if(!only.length||only.includes('source'))await source(check)
const names=catches()

// Its own cache, so a dev server that is already open is left alone.
const server=await createServer({cacheDir:'node_modules/.vite-test',logLevel:'error',server:{port:5290,hmr:false,watch:null},optimizeDeps:{include:['three']}})
await server.listen()
const home=server.resolvedUrls.local[0]
// The first load prepares three.js; do it once before the browsers ask.
const script=await (await fetch(home+'src/main.ts')).text()
await Promise.all([...script.matchAll(/from "\/([^"]+)"/g)].map(m=>fetch(home+m[1]).then(r=>r.text())))

// The game's insides, handed to the page only while testing.
const inside=';window.__game={rod,birds,food,known,shelf,scene,camera,set speed(v){speed=v},get time(){return time}};'
const seen=Object.fromEntries(['sea-intro','sea-intro-pet','sea-intro-box','sea-intro-journal','sea-intro-log'].map(k=>[k,'1']))
const calm={...seen,'sea-lang':'ko','sea-hour':'12','sea-weather':'clear','sea-theme':'normal','sea-sound':'off'}
const wait=ms=>new Promise(r=>setTimeout(r,ms))
function assert(ok,message){if(!ok)throw new Error(message)}

// One browser per scene: several WebGL pages in one browser run out of graphics memory.
async function visit(path,saved,play){
  const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--enable-unsafe-swiftshader']})
  const problems=[]
  let page
  try{
    page=await browser.newPage({viewport:{width:390,height:760}})
    page.setDefaultTimeout(25000)
    page.on('pageerror',e=>problems.push('오류: '+e.message))
    page.on('crash',()=>problems.push('화면이 멈춤'))
    page.on('console',m=>{if(m.type()==='error'&&!/favicon|\/post|Failed to load resource/.test(m.text()+m.location().url))problems.push('콘솔: '+m.text())})
    await page.addInitScript(o=>{if(sessionStorage.x)return;sessionStorage.x=1;for(const k in o)localStorage.setItem(k,o[k])},saved)
    await page.route(/\/main\.ts/,async r=>{const res=await r.fetch();await r.fulfill({response:res,body:(await res.text()).replace(/\/\/# sourceMappingURL[^\n]*/,'')+'\n'+inside})})
    await page.goto(home+path)
    await page.waitForFunction(()=>window.__game?.time>.6)
    await play(page)
    // Still drawing at the end?
    const t=await page.evaluate(()=>__game.time)
    await page.waitForFunction(t=>__game.time>t+.3,t)
    // A gull inside a portal is small for a moment, so give it time to come out.
    const odd=()=>page.evaluate(()=>__game.birds.filter(b=>!Number.isFinite(b.root.position.lengthSq())||b.root.scale.x<.5||b.root.scale.x>1.2).map(b=>b.i+'번 크기 '+b.root.scale.x.toFixed(2)))
    let left=await odd()
    for(let n=0;left.length&&n<20;n++){await wait(400);left=await odd()}
    assert(!left.length,'갈매기의 위치나 크기가 이상하다: '+left.join(', '))
  }catch(e){problems.push(e.message)}
  if(problems.length&&page){mkdirSync(shots,{recursive:true});await page.screenshot({path:shots+'/'+play.scene+'.png',timeout:5000}).catch(()=>{})}
  await browser.close()
  return problems
}
const later=(p,s)=>p.evaluate(()=>__game.time).then(t=>p.waitForFunction(t=>__game.time>t,t+s,{timeout:60000}))
const swipe=async(p,from,to)=>{await p.mouse.move(...from);await p.mouse.down();await p.mouse.move(...to,{steps:5});await p.mouse.up()}
// Presses a button of the ?test panel by its section and words.
const panel=(p,title,words,item='')=>p.evaluate(([title,words,item])=>{
  const all=[...document.querySelectorAll('#test .sheet button')]
  const b=all.find(b=>b.textContent===words&&(!item||b.closest('.item')?.querySelector('b')?.textContent===item))
  if(!b)throw new Error('테스트 패널에 없음: '+title+' '+item+' '+words)
  b.click()
},[title,words,item])
const full=JSON.stringify(Object.fromEntries(names.map(n=>[n,{count:3,best:20,kept:3}])))
const shut=p=>p.evaluate(()=>{for(const d of document.querySelectorAll('dialog'))if(d.open)d.close();if(!document.querySelector('#haul').hidden)document.querySelector('#release').click()})

const language=code=>['첫 방문 화면 ('+code+')','',{'sea-lang':code},async p=>{
  await later(p,1.5)
  await p.evaluate(()=>document.querySelector('#journal').click())
  await wait(300)
  if(code==='ko')return
  const left=await p.evaluate(()=>{
    const out=[],w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT)
    for(let n=w.nextNode();n;n=w.nextNode())if(/[가-힣]/.test(n.nodeValue)&&!n.parentElement.closest('script,style,#lang,template'))out.push(n.nodeValue.trim())
    return out
  })
  assert(!left.length,'번역되지 않은 글: '+left.join(' / '))
}]
// Only fish and what is opened or hung up are used up.
const spends=n=>names.indexOf(n)<19||['메시지가 든 병','보물상자','크리스마스 선물','한쪽짜리 크리스마스 양말'].includes(n)
const items=(part,parts)=>['소품 '+names.length+'종 모두 써 보기 ('+(part+1)+'/'+parts+')','',{...calm,'gull-log':full},async p=>{
  for(const n of names.filter((_,i)=>i%parts===part)){
    await shut(p)
    const [had,left,badge]=await p.evaluate(async n=>{
      const kept=()=>JSON.parse(localStorage['gull-log'])[n].kept,had=kept()
      const entry=document.querySelector('#entries [data-name="'+n+'"]')
      if(!entry)throw new Error('도감에 없음: '+n)
      const mark=entry.querySelector('b'),badge=mark.className==='dot'?'점':mark.textContent
      entry.click()
      for(let k=0;k<40&&document.querySelector('#haul').hidden;k++)await new Promise(r=>setTimeout(r,25));
      if(document.querySelector('#haul').hidden)throw new Error('꺼내지지 않음: '+n)
      document.querySelector('#use').click()
      // Back to the snacks: with the rod in hand the tap below would cast it.
      document.querySelector('#items button').click()
      return [had,kept(),badge]
    },n)
    assert(left===had-(spends(n)?1:0),n+': 개수가 '+had+' → '+left)
    assert(badge===(spends(n)?String(had):'점'),n+': 도감 표시가 '+badge)
    await later(p,.7)
    await p.mouse.click(195,430)
  }
}]
const hook=async(p,act)=>{
  await panel(p,'낚시','다음에 낚기','고무 오리').catch(async()=>{await p.evaluate(()=>{const s=[...document.querySelectorAll('#test select')].find(s=>/표류물|별난/.test(s.textContent));s.value='2';s.onchange()});await panel(p,'낚시','다음에 낚기','고무 오리')})
  await later(p,1)
  await p.mouse.click(195,300)
  await p.waitForFunction(()=>__game.rod.inspect()==='wait',null,{timeout:30000})
  await panel(p,'낚시','입질 바로')
  const until=Date.now()+40000
  while(Date.now()<until&&await p.evaluate(()=>document.querySelector('#haul').hidden)){
    if(await p.evaluate(()=>['bite','fight'].includes(__game.rod.inspect())))await p.mouse.click(195,400)
    await wait(60)
  }
  assert(!await p.evaluate(()=>document.querySelector('#haul').hidden),'낚은 것이 나오지 않았다 ('+await p.evaluate(()=>__game.rod.inspect())+')')
  await wait(400)
  await p.evaluate(s=>document.querySelector(s).click(),act)
  assert(await p.evaluate(()=>JSON.parse(localStorage['gull-log']||'{}')['고무 오리']?.kept)===1,'보관되지 않았다')
}
const scenes={
  ko:language('ko'),en:language('en'),ja:language('ja'),zh:language('zh'),'zh-Hant':language('zh-Hant'),
  feed:['간식 세 가지를 던지고 갈매기가 먹기','?test',calm,async p=>{
    for(const k of [0,1,2]){
      await p.evaluate(k=>document.querySelectorAll('#items button')[k].click(),k)
      await later(p,.6)
      const before=await p.evaluate(()=>__game.birds.filter(b=>b.fed>0).map(b=>b.fed).sort().pop()||0)
      for(let n=0;n<4;n++){await swipe(p,[270,640],[190+20*n,250]);await later(p,.5)}
      await p.waitForFunction(t=>__game.birds.some(b=>b.fed>t),before,{timeout:30000})
    }
  }],
  fish:['낚시: 던지고 낚아 보관하기','?test',calm,p=>hook(p,'#keep')],
  play:['낚시: 낚자마자 써도 보관된다','?test',calm,p=>hook(p,'#use')],
  items0:items(0,4),items1:items(1,4),items2:items(2,4),items3:items(3,4),
  gifts:['갈매기 선물품 모두 꺼내 보기','?test',calm,async p=>{
    const finds=await p.evaluate(()=>[...document.querySelectorAll('#test .item')].filter(i=>[...i.querySelectorAll('button')].some(b=>b.textContent==='놀기')).map(i=>i.querySelector('b').textContent))
    assert(finds.length>20,'선물품 목록이 비었다')
    for(const f of finds){await panel(p,'선물품','놀기',f);await later(p,.6);await shut(p)}
  }],
  globe:['스노우볼을 놓아두고 흔들고 치우기','',{...calm,'kkikkiruk-travel-1':JSON.stringify({finds:[...Array(26).fill(0),1]})},async p=>{
    const pick=()=>p.evaluate(()=>{document.querySelector('#journal').click();document.querySelector('[data-find="26"]').click()})
    const out=()=>p.evaluate(()=>{const d=JSON.parse(localStorage['kkikkiruk-travel-1']);return d.globeOut&&d.finds[26]===1&&__game.shelf.on})
    await pick()
    await later(p,24)
    assert(await out(),'스노우볼이 사라졌다')
    const at=await p.evaluate(()=>{const c=__game.shelf.at().project(__game.camera);return [(1+c.x)/2*innerWidth,(1-c.y)/2*innerHeight]})
    await p.mouse.click(...at)
    await later(p,1)
    assert(await p.evaluate(()=>__game.scene.userData.flurry>0),'눌러도 눈이 오지 않는다')
    await p.reload()
    await p.waitForFunction(()=>window.__game?.time>.6)
    assert(await out(),'새로고침 뒤 스노우볼이 없다')
    await pick()
    await later(p,.5)
    assert(await p.evaluate(()=>!__game.shelf.on&&JSON.parse(localStorage['kkikkiruk-travel-1']).finds[26]===1),'치워지지 않거나 소품함에서 없어졌다')
  }],
  events:['이벤트와 지나가는 것 모두 불러 보기','?test',calm,async p=>{
    const all=await p.evaluate(()=>[...document.querySelectorAll('#test .sheet details')].filter(s=>/^(이벤트|지나가는 것|갈매기 동작)/.test(s.textContent)).flatMap(s=>[...s.querySelectorAll('button')].map(b=>b.textContent)))
    assert(all.length>30,'이벤트 버튼을 찾지 못했다 ('+all.length+')')
    for(const words of all){await panel(p,'이벤트',words);await later(p,.9);await shut(p)}
    await p.evaluate(()=>{__game.speed=4})
    await later(p,30)
  }],
  rewards:['도감 보상과 도감 채우기','?test',calm,async p=>{
    await panel(p,'도감','도감 전체 채우기')
    const got=await p.evaluate(()=>Object.keys(JSON.parse(localStorage['gull-log'])).length)
    assert(got>=names.length-2,'도감이 '+got+'종만 찼다')
    await p.evaluate(()=>{__game.speed=4})
    await p.waitForFunction(()=>JSON.parse(localStorage['sea-rewards']||'{"got":[]}').got.length===5,null,{timeout:55000})
  }],
  skies:['시간·날씨·테마 바꾸기','',calm,async p=>{
    for(const [id,values] of Object.entries({hour:['6','12','18','0'],weather:['cloud','rain','fog','snow','clear'],theme:['christmas','normal']}))for(const v of values){
      await p.evaluate(([id,v])=>{const s=document.getElementById(id);s.value=v;s.dispatchEvent(new Event('change',{bubbles:true}))},[id,v])
      await later(p,1.2)
    }
  }],
  save:['새로고침해도 기록이 남는다','',{...calm,'gull-log':full,'sea-rewards':'{"got":["float","bowl"],"off":[]}'},async p=>{
    const keep=()=>p.evaluate(()=>[localStorage['gull-log'],localStorage['sea-rewards'],document.querySelectorAll('#entries [data-name]').length].join('|'))
    const before=await keep()
    await p.reload()
    await p.waitForFunction(()=>window.__game?.time>.6)
    assert(await keep()===before,'새로고침 뒤 기록이 달라졌다')
  }]
}
const wrong=only.filter(k=>k!=='source'&&!scenes[k])
if(wrong.length){console.log('모르는 장면: '+wrong.join(', ')+'\n쓸 수 있는 이름: source '+Object.keys(scenes).join(' '));process.exitCode=1}
const queue=Object.entries(scenes).filter(([k])=>!only.length||only.includes(k))
// Three at a time keeps an ordinary PC responsive.
await Promise.all([0,1,2].map(async()=>{
  for(let next=queue.shift();next;next=queue.shift()){
    const [key,[name,path,saved,play]]=next,at=Date.now()
    play.scene=key
    const problems=await visit(path,saved,play)
    check(name+' · '+Math.round((Date.now()-at)/1000)+'초'+(problems.length?' ['+key+']':''),problems)
  }
}))
await server.close()
console.log(failed?'\n문제 '+failed+'개. 화면은 '+shots+' 폴더에 있습니다.':'\n모두 통과했습니다.')
process.exit(failed||process.exitCode?1:0)
