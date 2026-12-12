// Génère une copie jouable hors ligne avec Node, sans dépendance tierce.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {dirname} from 'node:path'
const output=process.argv[2]||'dist/NUL-2027.html'
const read=file=>readFileSync(file,'utf8')
const types={png:'image/png',webp:'image/webp',woff2:'font/woff2'}
const encode=file=>'data:'+types[file.split('.').pop()]+';base64,'+readFileSync(file).toString('base64')
let css=read('style.css').replaceAll('url(assets/duel.webp)','var(--art)').replace(/url\((assets\/[^)]+)\)/g,(_,src)=>'url('+encode(src)+')')
css=':root{--art:url('+encode('assets/duel.webp')+')}\n'+css
let js=''
for(const mod of ['teams','rules','score','game','render','ui','lineup','fullscreen','main']){
  const src=read('src/'+mod+'.js')
  const pub=Array.from(src.matchAll(/^export (?:function|class|const) (\w+)/gm),m=>m[1])
  const body=src.replace(/^import (.+?) from '\.\/(\w+)\.js(?:\?v=\d+)?'/gm,'const $1 = modules.$2').replace(/^export /gm,'')
  js+='modules.'+mod+'=(()=>{\n'+body+'\nreturn {'+pub.join(',')+'}\n})();\n'
}
let html=read('index.html').replace(/ +<link rel="(?:manifest|apple-touch-icon|icon)".*?>/g,'')
 .replace(/<link rel="stylesheet" href="style\.css(?:\?v=\d+)?">/,()=>'<style>'+css+'</style>')
 .replace('assets/embleme.png',encode('assets/embleme.png'))
 .replace(/<script type="module" src="src\/main\.js(?:\?v=\d+)?"><\/script>/,()=>'<script>(()=>{"use strict";const modules={};\n'+js+'\n})()</script>')
mkdirSync(dirname(output),{recursive:true})
writeFileSync(output,html)
console.log('Jeu autonome créé dans '+output)
