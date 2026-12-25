// Checks that need no browser: translations and the letters in the bundled font.
import {readFileSync,readdirSync} from 'node:fs'
import {brotliDecompressSync} from 'node:zlib'
import {transform} from 'esbuild'

// Every character the woff2 font can draw, read from its cmap table.
export function letters(file){
  const b=readFileSync(file),count=b.readUInt16BE(12)
  let at=48,offset=0,cmap=0
  const base128=()=>{let v=0;for(let i=0;i<5;i++){const c=b[at++];v=v*128+(c&127);if(!(c&128))break}return v}
  for(let i=0;i<count;i++){
    const flags=b[at++],tag=flags&63,version=flags>>6
    if(tag===63)at+=4
    let size=base128()
    // glyf (10) and loca (11) are stored transformed unless their version is 3.
    if(tag===10||tag===11?version!==3:version!==0)size=base128()
    if(tag===0)cmap=offset
    offset+=size
  }
  const f=brotliDecompressSync(b.subarray(at,at+b.readUInt32BE(20))),found=new Set()
  for(let i=0;i<f.readUInt16BE(cmap+2);i++){
    const s=cmap+f.readUInt32BE(cmap+8+i*8),format=f.readUInt16BE(s)
    if(format===12)for(let g=0;g<f.readUInt32BE(s+12);g++){
      const to=f.readUInt32BE(s+20+g*12)
      for(let c=f.readUInt32BE(s+16+g*12);c<=to;c++)found.add(c)
    }
    if(format===4){
      const n=f.readUInt16BE(s+6)/2
      for(let g=0;g<n;g++){
        const to=f.readUInt16BE(s+14+g*2)
        for(let c=f.readUInt16BE(s+16+n*2+g*2);c<=to&&c<65535;c++)found.add(c)
      }
    }
  }
  return found
}

export const catches=()=>[...readFileSync('src/fishing/catch.ts','utf8').matchAll(/\['([^']+)','[a-z]+',0x/g)].map(m=>m[1])

export async function source(check){
  const files=readdirSync('src',{recursive:true}).filter(f=>f.endsWith('.ts')).map(f=>'src/'+f.replaceAll('\\','/'))
  const {code}=await transform(readFileSync('src/base/lang.ts','utf8'),{loader:'ts',format:'esm'})
  const {table}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
  const rows=Object.entries(table),blanks=s=>[...s.matchAll(/\{\w+\}/g)].map(String).sort().join()
  check('번역: 네 언어가 모두 채워져 있다',rows.filter(([,v])=>v.length!==4||v.some(x=>!x)).map(r=>r[0]))
  check('번역: {빈칸}이 원문과 같다',rows.filter(([k,v])=>v.some(x=>blanks(x)!==blanks(k))).map(r=>r[0]))
  // Text handed straight to the translating functions, and every catch.
  const missing=new Set()
  for(const f of files.filter(f=>!/\/(lang|debug|i18n)\.ts$/.test(f))){
    const s=readFileSync(f,'utf8')
    for(const m of s.matchAll(/\b(?:t|ko|word|remember|explain)\(\s*'((?:[^'\\]|\\.)*[가-힣](?:[^'\\]|\\.)*)'\s*[,)]/g)){
      const key=m[1].replaceAll('\\n','\n').replaceAll("\\'","'")
      if(!table[key])missing.add(f+': '+key)
    }
  }
  for(const n of catches())if(!table[n])missing.add('catch.ts: '+n)
  check('번역: 화면에 나오는 문장이 모두 번역표에 있다',[...missing])
  const has=letters('public/fonts/GullUI.woff2')
  const text=[...files,'index.html','cloud/review.html'].map(f=>readFileSync(f,'utf8')).join('')
  check('글꼴: 게임에 쓰인 한글이 모두 들어 있다',[...new Set(text)].filter(c=>/[가-힣]/.test(c)&&!has.has(c.codePointAt(0))))
}
