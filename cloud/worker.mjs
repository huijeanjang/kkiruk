const valid=strokes=>Array.isArray(strokes)&&strokes.length>0&&strokes.length<=160&&strokes.every(s=>
  Array.isArray(s)&&s.length>=3&&s.length%2===1&&s[0]===0&&s.every(n=>Number.isInteger(n)&&n>=0&&n<=512))

const day=86400000
// Days a drawn letter lives after it is sent; 0 keeps letters indefinitely.
const letterDays=0
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/
// Play statistics: one row per visit, created on first use so deploys need no migration step.
let ready
const ensure=db=>ready??=db.batch([
  db.prepare('CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,visitor TEXT NOT NULL,day TEXT NOT NULL,hour INTEGER,created INTEGER,fresh INTEGER,mobile INTEGER,seconds INTEGER NOT NULL DEFAULT 0,data TEXT NOT NULL DEFAULT \'{}\')'),
  db.prepare('CREATE INDEX IF NOT EXISTS by_day ON sessions(day)'),
  db.prepare('CREATE INDEX IF NOT EXISTS by_visitor ON sessions(visitor,day)')
]).catch(e=>{ready=undefined;throw e})
// Days and hours follow Korean time, where the players are.
const korea=now=>{const d=new Date(now+9*3600000);return {date:d.toISOString().slice(0,10),hour:d.getUTCHours()}}
function tidy(data){
  const pick=(source,max,valid,limit)=>Object.fromEntries(Object.entries(source&&typeof source==='object'?source:{})
    .filter(([k,v])=>valid(k)&&Number.isInteger(v)&&v>0&&v<=limit).slice(0,max))
  return {
    c:pick(data?.c,80,k=>/^[a-z0-9_]{1,40}$/.test(k),1e6),
    f:pick(data?.f,80,k=>k.length<=30&&!/[\u0000-\u001f]/.test(k),1e5),
    e:typeof data?.e==='string'?data.e.slice(0,160):''
  }
}
async function statistics(db,span,now){
  const from=korea(now-(span-1)*day).date,today=korea(now).date
  const q=(sql,...args)=>db.prepare(sql).bind(...args)
  const [daily,total,back,cohort,hours,actions,catches,errors,lengths,live,mail]=await db.batch([
    q('SELECT day,count(*) sessions,count(DISTINCT visitor) visitors,count(DISTINCT CASE WHEN fresh=1 THEN visitor END) fresh,sum(mobile) mobile,round(avg(seconds)) avg,sum(seconds<30) bounce FROM sessions WHERE day>=? GROUP BY day ORDER BY day',from),
    q('SELECT count(*) sessions,count(DISTINCT visitor) visitors,count(DISTINCT CASE WHEN fresh=1 THEN visitor END) fresh,sum(mobile) mobile,round(avg(seconds)) avg,sum(seconds) seconds,sum(seconds<30) bounce FROM sessions WHERE day>=?',from),
    q('SELECT count(*) n FROM (SELECT visitor FROM sessions WHERE day>=? GROUP BY visitor HAVING count(DISTINCT day)>1)',from),
    q("WITH f AS (SELECT visitor,min(day) d FROM sessions WHERE fresh=1 GROUP BY visitor HAVING d>=?) SELECT sum(d<?) cohort1,sum(d<? AND EXISTS(SELECT 1 FROM sessions s WHERE s.visitor=f.visitor AND s.day=date(f.d,'+1 day'))) d1,sum(d<=date(?,'-7 day')) cohort7,sum(d<=date(?,'-7 day') AND EXISTS(SELECT 1 FROM sessions s WHERE s.visitor=f.visitor AND s.day>f.d AND s.day<=date(f.d,'+7 day'))) d7 FROM f",from,today,today,today,today),
    q('SELECT hour,count(*) n FROM sessions WHERE day>=? GROUP BY hour',from),
    q("SELECT j.key k,sum(j.value) n,count(*) sessions FROM sessions,json_each(sessions.data,'$.c') j WHERE day>=? GROUP BY j.key ORDER BY n DESC",from),
    q("SELECT j.key k,sum(j.value) n FROM sessions,json_each(sessions.data,'$.f') j WHERE day>=? GROUP BY j.key ORDER BY n DESC LIMIT 80",from),
    q("SELECT json_extract(data,'$.e') e,count(*) n,max(created) last FROM sessions WHERE day>=? AND json_extract(data,'$.e')<>'' GROUP BY e ORDER BY n DESC LIMIT 20",from),
    q('SELECT CASE WHEN seconds<30 THEN 0 WHEN seconds<120 THEN 1 WHEN seconds<300 THEN 2 WHEN seconds<900 THEN 3 WHEN seconds<1800 THEN 4 ELSE 5 END b,count(*) n FROM sessions WHERE day>=? GROUP BY b',from),
    q('SELECT count(*) n FROM sessions WHERE created>?',now-600000),
    q('SELECT count(*) sent,sum(approved) approved,(SELECT count(*) FROM seen) delivered,(SELECT count(*) FROM feedback) reports FROM letters WHERE created>?',now-7*day)
  ])
  return {from,today,daily:daily.results,total:total.results[0],returning:back.results[0].n,retention:cohort.results[0],hours:hours.results,actions:actions.results,catches:catches.results,errors:errors.results,lengths:lengths.results,live:live.results[0].n,mail:mail.results[0]}
}
const json=(value,status=200,headers={})=>Response.json(value,{status,headers:{'Cache-Control':'no-store',...headers}})
export default {
  async scheduled(event,env){
    const now=Date.now()
    await ensure(env.DB)
    await env.DB.batch([
      // By day, which is indexed: a filter on created would read the whole table every hour.
      env.DB.prepare('DELETE FROM sessions WHERE day<?').bind(korea(now-180*day).date),
      ...letterDays?[env.DB.prepare('DELETE FROM letters WHERE created<?').bind(now-letterDays*day)]:[],
      env.DB.prepare('DELETE FROM feedback WHERE created<?').bind(now-30*day)
    ])
  },
  async fetch(request,env){
    const url=new URL(request.url),db=env.DB,now=Date.now(),limit=letterDays?now-letterDays*day:0
    if(request.method!=='POST')return env.ASSETS.fetch(request)
    if(request.headers.get('origin')!==url.origin)return json({},403)
    if(env.LIMIT&&!(await env.LIMIT.limit({key:request.headers.get('CF-Connecting-IP')||'dev'})).success)return json({},429)
    const [,op,id]=url.pathname.split('/')
    if(op!=='post'){
      if(!env.REVIEW_KEY||request.headers.get('authorization')!=='Bearer '+env.REVIEW_KEY)return json({},403)
      // The test panel asks this to check the key before it opens.
      if(op==='admin')return json({})
      if(op==='stats'){
        await ensure(db)
        return json(await statistics(db,Math.min(180,Math.max(1,Number(id)||14)),now))
      }
      if(op==='approve'&&id)await db.prepare('UPDATE letters SET approved=1 WHERE id=? AND created>?').bind(id,limit).run()
      if(op==='reject'&&id)await db.prepare('DELETE FROM letters WHERE id=? AND approved=0').bind(id).run()
      if(op==='done'&&id)await db.prepare('DELETE FROM feedback WHERE id=?').bind(id).run()
      if(op==='remove'||op==='unapprove'||op==='album'){
        // Album of approved letters: delete one, or send it back to the review queue.
        if(op==='remove'&&id)await db.prepare('DELETE FROM letters WHERE id=? AND approved=1').bind(id).run()
        if(op==='unapprove'&&id)await db.prepare('UPDATE letters SET approved=0 WHERE id=? AND approved=1').bind(id).run()
        // One page at a time, newest first, so the album shows every approved letter however many there are.
        const size=60,page=Math.max(0,Math.floor(Number(url.searchParams.get('page')))||0)
        const [count,list]=await db.batch([
          db.prepare('SELECT count(*) n FROM letters WHERE approved=1 AND created>?').bind(limit),
          db.prepare('SELECT id,created,ink,(SELECT count(*) FROM seen WHERE seen.id=letters.id) readers FROM letters WHERE approved=1 AND created>? ORDER BY created DESC LIMIT ? OFFSET ?').bind(limit,size,page*size)
        ])
        return json({letters:list.results,total:count.results[0].n,page,size})
      }
      const results=await db.batch([
        db.prepare('SELECT count(*) n FROM letters WHERE approved=0 AND created>?').bind(limit),
        db.prepare('SELECT id,created,ink FROM letters WHERE approved=0 AND created>? ORDER BY created LIMIT 1').bind(limit),
        db.prepare('SELECT id,created,message FROM feedback ORDER BY created LIMIT 30')
      ])
      return json({n:results[0].results[0].n,row:results[1].results[0],reports:results[2].results})
    }
    if(request.headers.get('content-type')!=='application/json'||Number(request.headers.get('content-length'))>64000)return json({},400)
    let body=''
    const decoder=new TextDecoder()
    if(!request.body)return json({},400)
    for await(const chunk of request.body){
      body+=decoder.decode(chunk,{stream:true})
      if(body.length>64000)return json({},413)
    }
    let data
    try{data=JSON.parse(body+decoder.decode())}catch{return json({},400)}
    const {action,ink,text}=data||{}
    if(action==='visit'||action==='stats'){
      if(!uuid.test(data.session)||!uuid.test(data.visitor))return json({},400)
      await ensure(db)
      if(action==='visit'){
        const {date,hour}=korea(now)
        await db.prepare('INSERT OR IGNORE INTO sessions(id,visitor,day,hour,created,fresh,mobile) VALUES (?,?,?,?,?,?,?)')
          .bind(data.session,data.visitor,date,hour,now,data.fresh===true?1:0,data.mobile===true?1:0).run()
        return json({},201)
      }
      const seconds=Number.isInteger(data.seconds)?Math.min(86400,Math.max(0,data.seconds)):0
      await db.prepare('UPDATE sessions SET seconds=?,data=? WHERE id=? AND visitor=? AND created>?')
        .bind(seconds,JSON.stringify(tidy(data.data)),data.session,data.visitor,now-day).run()
      return json({})
    }
    const cookie=request.headers.get('cookie')?.match(/(?:^|; *)gull=([a-f0-9-]{36})(?:;|$)/)?.[1]
    const visitor=cookie||crypto.randomUUID()
    // Renewed on every use, so a returning reader is not handed letters they have already read.
    const headers={'Set-Cookie':'gull='+visitor+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=34560000; Secure'}
    if(action==='receive'){
      // Random pick without reading every letter: ids are random UUIDs, so start at a fresh random id and
      // walk the id index to the first letter this visitor may read, wrapping around once. The unary +
      // keeps SQLite on the id index instead of sorting every approved letter.
      const start=crypto.randomUUID()
      const pick=side=>db.prepare('SELECT id,ink FROM letters WHERE id'+side+'? AND +approved=1 AND author<>? AND +created>? AND NOT EXISTS(SELECT 1 FROM seen WHERE reader=? AND seen.id=letters.id) ORDER BY id LIMIT 1').bind(start,visitor,limit,visitor).first()
      const row=await pick('>=')??await pick('<')
      if(row){
        const marked=await db.prepare('INSERT OR IGNORE INTO seen VALUES (?,?)').bind(visitor,row.id).run()
        if(marked.meta.changes)return json({online:true,id:row.id,ink:JSON.parse(row.ink)},200,headers)
      }
      return json({online:true},200,headers)
    }
    const form=action==='feedback'&&typeof text==='string'&&text.trim()&&text.length<=800
    if(!form&&!(action==='send'&&valid(ink)))return json({},400)
    const table=form?'feedback':'letters',field=form?'message':'ink'
    const result=await db.prepare('INSERT INTO '+table+'(id,author,created,'+field+') SELECT ?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM '+table+' WHERE author=? AND created>?)')
      .bind(crypto.randomUUID(),visitor,now,form?text.trim():JSON.stringify(ink),visitor,now-60000).run()
    return result.meta.changes?json({online:true},201,headers):json({},429)
  }
}

