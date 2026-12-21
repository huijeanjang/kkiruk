import {table} from './lang'
// Korean is the source language: every string in the code is written in Korean and doubles as its
// own lookup key. Other languages read their text from the table in lang.ts, falling back to Korean.
// Saved data (catch names, memo titles) stays in Korean and is translated only when shown.
// zh is Simplified Chinese (mainland); zh-Hant is Traditional Chinese with Taiwan wording.
export type Lang='ko'|'en'|'ja'|'zh'|'zh-Hant'
export const languages:[Lang,string][]=[['ko','한국어'],['en','English'],['ja','日本語'],['zh','简体中文'],['zh-Hant','繁體中文']]
const column={en:0,ja:1,zh:2,'zh-Hant':3} as const

function pick():Lang{
  const known=languages.map(([code])=>code) as string[]
  let saved=''
  try{saved=localStorage.getItem('sea-lang')||''}catch{}
  const asked=new URLSearchParams(location.search).get('lang')
  for(const code of [asked,saved,...(navigator.languages||[navigator.language])]){
    const full=(code||'').toLowerCase()
    if(known.includes(code||''))return code as Lang
    // Taiwan, Hong Kong and Macau, or any script tag saying Traditional.
    if(full.startsWith('zh')&&/hant|tw|hk|mo/.test(full))return 'zh-Hant'
    const short=full.slice(0,2)
    if(known.includes(short))return short as Lang
  }
  return 'en'
}
export const lang=pick()
export const locale={ko:'ko-KR',en:'en-US',ja:'ja-JP',zh:'zh-CN','zh-Hant':'zh-TW'}[lang]
const words:Record<string,string>={}
if(lang!=='ko')for(const key in table){const text=table[key][column[lang]];if(text)words[key]=text}

// Korean particles written as (이)랑, (을)를, (은)는, (이)가, (과)와, (으)로 pick their form from the
// syllable before them.
const particles:Record<string,[string,string]>={'(이)랑':['이랑','랑'],'(을)를':['을','를'],'(은)는':['은','는'],'(이)가':['이','가'],'(과)와':['과','와'],'(으)로':['으로','로']}
const particle=/\((이|을|은|과|으)\)(랑|를|는|가|와|로)/g
function josa(text:string){
  return text.replace(particle,(mark,_a,_b,at:number)=>{
    const [closed,open]=particles[mark]
    const code=text.charCodeAt(at-1)-0xac00
    if(code<0||code>11171)return closed
    const final=code%28
    return final===0||mark==='(으)로'&&final===8?open:closed
  })
}
type Vars=Record<string,string|number>
const fill=(text:string,vars:Vars,show:(v:string|number)=>string)=>text.replace(/\{(\w+)\}/g,(m,k)=>k in vars?show(vars[k]):m)
// A name or label on its own: a catch, a keepsake, a gull's nickname ("파도 주니어" → "Wave Jr.").
export function word(text:string|number):string{
  if(typeof text==='number')return String(text)
  if(lang==='ko'||words[text])return words[text]??text
  return text.includes(' ')?text.split(' ').map(part=>words[part]??part).join(' '):text
}
// Korean text with its blanks filled, for things that are saved (memos) or must stay Korean.
export const ko=(text:string,vars:Vars={})=>josa(fill(text,vars,String))
// Text for the screen, in the player's language.
export function t(text:string,vars:Vars={}){
  if(lang==='ko')return ko(text,vars)
  const own=words[text]
  return own?fill(own,vars,word):josa(fill(text,vars,word))
}
// A saved Korean memo, read back in the player's language. Memos with names in them are matched
// against the table's templates, so memos written before a language switch translate too.
const patterns=lang==='ko'?[]:Object.keys(words).filter(key=>key.includes('{')).sort((a,b)=>b.length-a.length).map(key=>{
  const names:string[]=[]
  const source=key.split(/(\{\w+\}|\((?:이|을|은|과|으)\))/).map(part=>{
    const blank=part.match(/^\{(\w+)\}$/)
    if(blank){names.push(blank[1]);return '(.+?)'}
    if(/^\((이|을|은|과|으)\)$/.test(part))return '(?:'+part.slice(1,-1)+')?'
    return part.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
  }).join('')
  return {key,names,match:new RegExp('^'+source+'$')}
})
export function memo(title:string){
  if(lang==='ko')return title
  if(words[title])return words[title]
  for(const {key,names,match} of patterns){
    const found=title.match(match)
    if(found)return t(key,Object.fromEntries(names.map((name,i)=>[name,found[i+1]])))
  }
  return title
}
export const clock=(at=new Date())=>at.toLocaleTimeString(locale,{hour:'2-digit',minute:'2-digit'})

// The page itself: swap every text node and label the table knows.
function translatePage(){
  document.documentElement.lang=lang
  if(lang==='ko')return
  document.title=t(document.title)
  const walk=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT)
  for(let node=walk.nextNode();node;node=walk.nextNode()){
    const raw=node.nodeValue!,text=raw.trim()
    if(text&&words[text])node.nodeValue=raw.replace(text,words[text])
  }
  for(const attr of ['aria-label','placeholder','alt','title'])
    for(const el of document.querySelectorAll('['+attr+']')){
      const text=el.getAttribute(attr)!
      if(words[text])el.setAttribute(attr,words[text])
    }
}
translatePage()
document.getElementById('bag')?.setAttribute('data-empty',t('빈 봉지'))

// Language picker in the sea settings. Switching reloads so every part starts in the new language.
const picker=document.querySelector<HTMLSelectElement>('#lang')
if(picker){
  for(const [code,name] of languages)picker.append(new Option(name,code,false,code===lang))
  picker.onchange=()=>{
    try{localStorage.setItem('sea-lang',picker.value)}catch{}
    const url=new URL(location.href)
    url.searchParams.delete('lang')
    location.replace(url)
  }
}
