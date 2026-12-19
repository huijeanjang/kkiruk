import {readFileSync,writeFileSync} from 'node:fs'
const config=JSON.parse(readFileSync('wrangler.jsonc','utf8'))
const id=process.env.D1_DATABASE_ID?.trim()
if(!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id)||id===config.d1_databases[0].database_id)
  throw new Error('D1_DATABASE_ID must identify the existing database')
config.d1_databases[0].database_id=id
writeFileSync('wrangler.local.json',JSON.stringify(config),{flag:'wx'})

