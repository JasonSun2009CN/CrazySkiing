import { build } from 'esbuild'
import { readFile, writeFile } from 'node:fs/promises'
const read = path => readFile(path,'utf8')
const {outputFiles:[script]}=await build({
  entryPoints:['src/game.js'], bundle:true, minify:true, write:false, target:'es2020',
  loader:{'.webp':'dataurl'},legalComments:'inline'
})
let css=await read('src/style.css')
for(const [token,path] of Object.entries({
  TITLE:'barlow-condensed/files/barlow-condensed-latin-800-italic',
  BODY:'barlow/files/barlow-latin-600-normal'
})) css=css.replace(token,(await readFile('node_modules/@fontsource/'+path+'.woff2')).toString('base64'))
const licenses=await Promise.all(['three/LICENSE','@fontsource/barlow/LICENSE','@fontsource/barlow-condensed/LICENSE'].map(s=>read('node_modules/'+s)))
const page=(await read('src/index.html')).replace('/*css*/',()=>css)
  .replace('/*js*/',()=>script.text.replaceAll('</script','<\\/script'))
  .replace('<!--credits-->',()=>('<!--\n'+licenses.join('\n')+'\n-->'))
await writeFile('CrazySkiing.html',page)
