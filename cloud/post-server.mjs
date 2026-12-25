import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {homedir} from 'node:os'
import {randomUUID} from 'node:crypto'
import {readFileSync,mkdirSync} from 'node:fs'
import {resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'

const root=dirname(fileURLToPath(import.meta.url))
const path=resolve(process.env.MAIL_DB||resolve(homedir(),'.kkikkiruk/post.sqlite'))
mkdirSync(dirname(path),{recursive:true})
const db=new DatabaseSync(path)
db.exec(`CREATE TABLE IF NOT EXISTS letters(id TEXT PRIMARY KEY,author TEXT,created INTEGER,ink TEXT);
CREATE TABLE IF NOT EXISTS feedback(id TEXT PRIMARY KEY,author TEXT,created INTEGER,message TEXT);
CREATE INDEX IF NOT EXISTS age ON letters(created);
CREATE TABLE IF NOT EXISTS seen(reader TEXT,id TEXT REFERENCES letters(id) ON DELETE CASCADE,PRIMARY KEY(reader,id));
PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000;`)
if(!db.prepare("PRAGMA table_info(letters)").all().some(f=>f.name==="approved"))db.exec("ALTER TABLE letters ADD COLUMN approved INTEGER NOT NULL DEFAULT 0")
// Days a drawn letter lives after it is sent; 0 keeps letters indefinitely.
const letterDays=0
const oldest=()=>letterDays?Date.now()-letterDays*86400000:0
function expire(){
  db.prepare('DELETE FROM feedback WHERE created<?').run(Date.now()-30*86400000)
  if(letterDays)db.prepare('DELETE FROM letters WHERE created<?').run(oldest())
}
expire()
setInterval(expire,3600000).unref()
const game=readFileSync(resolve(root,'../끼룩.html'),'utf8').replace('<html lang="ko">','<html lang="ko" data-post>')
const rates=new Map()
setInterval(()=>rates.clear(),60000).unref()
const valid=strokes=>Array.isArray(strokes)&&strokes.length>0&&strokes.length<=160&&strokes.every(s=>
  Array.isArray(s)&&s.length>=3&&s.length%2===1&&s[0]===0&&s.every(n=>Number.isInteger(n)&&n>=0&&n<=512))
const server=createServer(async(req,res)=>{
  const send=(code,v={})=>{res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify(v))}
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('X-Frame-Options','DENY')
  if(req.method==='GET'&&req.url==='/'){
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'})
    return res.end(game)
  }
  if(req.method!=='POST'||req.url!=='/post')return send(404)
  if(req.headers['content-type']!=='application/json'||req.headers['sec-fetch-site']==='cross-site')return send(403)
  const addr=req.socket.remoteAddress
  const count=(rates.get(addr)||0)+1
  rates.set(addr,count)
  if(count>120)return send(429)
  let visitor=req.headers.cookie?.match(/(?:^|; *)gull=([a-f0-9-]{36})(?:;|$)/)?.[1]
  if(!visitor)visitor=randomUUID()
  // Renewed on every use, so a returning reader is not handed letters they have already read.
  res.setHeader('Set-Cookie','gull='+visitor+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=34560000')
  if(req.headers.origin){
    try{if(new URL(req.headers.origin).host!==req.headers.host)return send(403)}catch{return send(403)}
  }
  try{
    let body=''
    for await(const part of req){
      body+=part
      if(body.length>64000)return send(413)
    }
    const {action,ink,text}=JSON.parse(body)
    const now=Date.now()
    if(action==='feedback'&&typeof text==='string'&&text.trim()&&text.length<=800){
      if(db.prepare('SELECT 1 FROM feedback WHERE author=? AND created>?').get(visitor,now-60000))return send(429)
      db.prepare('INSERT INTO feedback VALUES (?,?,?,?)').run(randomUUID(),visitor,now,text.trim())
      return send(201,{online:true})
    }
    if(action==='receive'){
      // Same random pick as the Cloudflare worker: walk the id index from a random id, wrapping once.
      const start=randomUUID()
      const pick=side=>db.prepare('SELECT id,ink FROM letters WHERE id'+side+'? AND +approved=1 AND author<>? AND +created>? AND NOT EXISTS(SELECT 1 FROM seen WHERE reader=? AND seen.id=letters.id) ORDER BY id LIMIT 1').get(start,visitor,oldest(),visitor)
      const letter=pick('>=')??pick('<')
      if(!letter)return send(200,{online:true})
      db.prepare('INSERT INTO seen VALUES (?,?)').run(visitor,letter.id)
      return send(200,{online:true,id:letter.id,ink:JSON.parse(letter.ink)})
    }
    if(action==='send'&&valid(ink)){
      if(db.prepare('SELECT 1 FROM letters WHERE author=? AND created>?').get(visitor,now-60000))return send(429)
      db.prepare('INSERT INTO letters(id,author,created,ink) VALUES (?,?,?,?)').run(randomUUID(),visitor,now,JSON.stringify(ink))
      return send(201,{online:true})
    }
    return send(400)
  }catch{send(400)}
})
if(process.argv.includes('--review')){
  const secret=randomUUID()
  const page=readFileSync(resolve(root,'review.html'))
  const admin=createServer((req,res)=>{
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Frame-Options','DENY')
    res.setHeader('Referrer-Policy','no-referrer')
    if(req.headers.host!=='127.0.0.1:'+admin.address().port){res.writeHead(403);return res.end()}
    if(req.method==='GET'&&req.url==='/'){
      res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'})
      return res.end(page)
    }
    if(req.method!=='POST'||req.headers.authorization!=='Bearer '+secret||req.headers.origin!=='http://'+req.headers.host){
      res.writeHead(403);return res.end()
    }
    const url=new URL(req.url,'http://'+req.headers.host)
    const [action,id]=url.pathname.slice(1).split('/')
    const limit=oldest()
    if(action==='approve'&&id)db.prepare('UPDATE letters SET approved=1 WHERE id=? AND created>?').run(id,limit)
    if(action==='reject'&&id)db.prepare('DELETE FROM letters WHERE id=? AND approved=0').run(id)
    if(action==='done'&&id)db.prepare('DELETE FROM feedback WHERE id=?').run(id)
    if(action==='remove'||action==='unapprove'||action==='album'){
      if(action==='remove'&&id)db.prepare('DELETE FROM letters WHERE id=? AND approved=1').run(id)
      if(action==='unapprove'&&id)db.prepare('UPDATE letters SET approved=0 WHERE id=? AND approved=1').run(id)
      const size=60,page=Math.max(0,Math.floor(Number(url.searchParams.get('page')))||0)
      const {n:total}=db.prepare('SELECT count(*) n FROM letters WHERE approved=1 AND created>?').get(limit)
      const letters=db.prepare('SELECT id,created,ink,(SELECT count(*) FROM seen WHERE seen.id=letters.id) readers FROM letters WHERE approved=1 AND created>? ORDER BY created DESC LIMIT ? OFFSET ?').all(limit,size,page*size)
      res.writeHead(200,{'Content-Type':'application/json'})
      return res.end(JSON.stringify({letters,total,page,size}))
    }
    const reports=db.prepare('SELECT id,created,message FROM feedback ORDER BY created LIMIT 30').all()
    const row=db.prepare('SELECT id,created,ink FROM letters WHERE approved=0 AND created>? ORDER BY created LIMIT 1').get(limit)
    const {n}=db.prepare('SELECT count(*) n FROM letters WHERE approved=0 AND created>?').get(limit)
    res.writeHead(200,{'Content-Type':'application/json'})
    res.end(JSON.stringify({n,row,reports}))
  })
  admin.listen(0,'127.0.0.1',()=>console.log('Review http://127.0.0.1:'+admin.address().port+'/#'+secret))
}else server.listen(Number(process.env.PORT||8787),process.env.HOST||'127.0.0.1',()=>{
  const base='http://'+(process.env.HOST||'127.0.0.1')+':'+server.address().port+'/'
  console.log('Local game '+base)
  if(process.env.HOST&&process.env.HOST!=='127.0.0.1')console.log('휴대폰 편지 테스트 '+base+'#postcard\n종료는 Ctrl+C')
})

