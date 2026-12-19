import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
const font=readFileSync('dist/fonts/GullUI.woff2').toString('base64')
const license=readFileSync('dist/fonts/LICENSE.txt','utf8')
const html=readFileSync('dist/index.html','utf8').replace('/fonts/GullUI.woff2',()=> 'data:font/woff2;base64,'+font).replace('</html>',()=> '<!-- '+license+' -->\n</html>')
const js=readFileSync('dist/assets/'+readdirSync('dist/assets').find(f=>f.endsWith('.js')),'utf8')
writeFileSync('끼끼룩.html',html.replace(/<script[^>]*><\/script>/,()=>'<script type="module">'+js.replaceAll('</script','<\\/script')+'</script>'))
