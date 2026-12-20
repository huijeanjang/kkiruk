const valid=strokes=>Array.isArray(strokes)&&strokes.length>0&&strokes.length<=160&&strokes.every(s=>
  Array.isArray(s)&&s.length>=3&&s.length%2===1&&s[0]===0&&s.every(n=>Number.isInteger(n)&&n>=0&&n<=512))

const day=86400000
const json=(value,status=200,headers={})=>Response.json(value,{status,headers:{'Cache-Control':'no-store',...headers}})
export default {
  async scheduled(event,env){
    const now=Date.now()
    await env.DB.batch([
      env.DB.prepare('DELETE FROM letters WHERE created<?').bind(now-7*day),
      env.DB.prepare('DELETE FROM feedback WHERE created<?').bind(now-30*day)
    ])
  },
  async fetch(request,env){
    const url=new URL(request.url),db=env.DB,now=Date.now(),limit=now-7*day
    if(request.method!=='POST')return env.ASSETS.fetch(request)
    if(request.headers.get('origin')!==url.origin)return json({},403)
    if(env.LIMIT&&!(await env.LIMIT.limit({key:request.headers.get('CF-Connecting-IP')||'dev'})).success)return json({},429)
    const [,op,id]=url.pathname.split('/')
    if(op!=='post'){
      if(!env.REVIEW_KEY||request.headers.get('authorization')!=='Bearer '+env.REVIEW_KEY)return json({},403)
      if(op==='approve'&&id)await db.prepare('UPDATE letters SET approved=1 WHERE id=? AND created>?').bind(id,limit).run()
      if(op==='reject'&&id)await db.prepare('DELETE FROM letters WHERE id=? AND approved=0').bind(id).run()
      if(op==='done'&&id)await db.prepare('DELETE FROM feedback WHERE id=?').bind(id).run()
      if(op==='remove'||op==='unapprove'||op==='album'){
        // Album of approved letters: delete one, or send it back to the review queue.
        if(op==='remove'&&id)await db.prepare('DELETE FROM letters WHERE id=? AND approved=1').bind(id).run()
        if(op==='unapprove'&&id)await db.prepare('UPDATE letters SET approved=0 WHERE id=? AND approved=1').bind(id).run()
        const {results}=await db.prepare('SELECT id,created,ink,(SELECT count(*) FROM seen WHERE seen.id=letters.id) readers FROM letters WHERE approved=1 AND created>? ORDER BY created DESC LIMIT 120').bind(limit).all()
        return json({letters:results})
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
    const cookie=request.headers.get('cookie')?.match(/(?:^|; *)gull=([a-f0-9-]{36})(?:;|$)/)?.[1]
    const visitor=cookie||crypto.randomUUID()
    const headers=cookie?{}:{'Set-Cookie':'gull='+visitor+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=604800; Secure'}
    if(action==='receive'){
      const row=await db.prepare('SELECT id,ink FROM letters WHERE approved=1 AND author<>? AND created>? AND NOT EXISTS(SELECT 1 FROM seen WHERE reader=? AND seen.id=letters.id) ORDER BY random() LIMIT 1').bind(visitor,limit,visitor).first()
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

