import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {networkInterfaces} from 'node:os'
import {randomUUID} from 'node:crypto'
import {execFile} from 'node:child_process'
import QRCode from 'qrcode'

const local=process.argv.includes('--test')
const ip=local?'127.0.0.1':Object.entries(networkInterfaces())
  .filter(([name])=>/^en\d+$/.test(name))
  .flatMap(([,addresses])=>addresses)
  .find(addr=>addr.family==='IPv4'&&!addr.internal)?.address
if(!ip)throw Error('Connect the Mac and iPhone or iPad to the same Wi-Fi, then open the launcher again.')
const game=await readFile(new URL('./CrazySkiing.html',import.meta.url))
const route='/'+randomUUID()
const server=createServer((req,res)=>{
  if(req.url!==route||req.method!=='GET'){
    res.writeHead(404)
    res.end()
    return
  }
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Referrer-Policy':'no-referrer','Cache-Control':'no-store'})
  res.end(game)
})
server.listen(0,ip,async()=>{
  const url='http://'+ip+':'+server.address().port+route
  const svg=await QRCode.toString(url,{type:"svg",width:340})
  if(local){
    try{
      const result=await fetch(url)
      if(!game.equals(Buffer.from(await result.arrayBuffer())))throw Error('Wrong game')
      if((await fetch(url+'/README.md')).status!==404)throw Error('Unexpected file access')
      console.log('Launcher test passed')
    }finally{server.close()}
    return
  }
  console.log('\nScan this code with your iPhone or iPad camera on the same Wi-Fi.\n')
  console.log(await QRCode.toString(url,{type:'terminal',small:true}))
  console.log(url+'\n\nKeep this window open while playing. Press Control-C to stop sharing.\n')
  const help=createServer((req,res)=>{
    res.setHeader('Content-Type','text/html;charset=utf-8')
    res.end(`<!doctype html><meta name="referrer" content="no-referrer"><title>Crazy Skiing</title>
    <body style="background:#102036;color:white;text-align:center;font:18px system-ui;padding:4vh 20px">
    <h1>Play Crazy Skiing</h1><p>Connect to the same Wi-Fi as this Mac, then scan with your iPhone or iPad.</p>
    ${svg}<p>Open the link in Safari and turn your device sideways.</p>
    <p>Press Control-C in Terminal to stop sharing.</p>`)
  })
  help.listen(0,'127.0.0.1',()=>execFile('open',['http://127.0.0.1:'+help.address().port]))
})
