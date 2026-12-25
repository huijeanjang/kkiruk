import {readFileSync,writeFileSync,copyFileSync} from 'node:fs'
const file='dist/index.html'
writeFileSync(file,readFileSync(file,'utf8').replace('<html lang="ko">','<html lang="ko" data-post>'))
copyFileSync('cloud/review.html','dist/review.html')
copyFileSync('cloud/stats.html','dist/stats.html')
writeFileSync('dist/_headers','/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  X-Frame-Options: DENY\n  Cache-Control: no-cache\n')

