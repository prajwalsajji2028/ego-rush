import {chromium} from 'playwright'
const b=await chromium.launch({args:['--no-sandbox','--enable-features=Vulkan','--use-angle=vulkan','--ignore-gpu-blocklist']})
const p=await b.newPage({viewport:{width:1440,height:900}})
p.on('pageerror',console.error)
await p.goto(process.env.GAME_URL||'http://localhost:5173/')
await p.waitForSelector('.live')
await p.evaluate(async()=>{
  const {render,prepare}=await import('/render.js')
  prepare();const {match,start}=await import('/match.js')
  const m=match();start(m);m.phase='play';m.time=170
  for(const p of m.players)p.v=0
  Object.assign(m.players[5],{x:-1.03,z:-1.05})
  Object.assign(m.players[6],{x:1.04,z:-1.05})
  Object.assign(m.players[1],{x:-5.05,z:-4.05})
  Object.assign(m.players[2],{x:5.05,z:-4.05})
  const canvas=document.getElementById('game')
  canvas.hidden=false;document.querySelector('#home').hidden=true
  await document.fonts.load('600 16px "Barlow Condensed"')
  await new Promise(r=>setTimeout(r,700))
  for(let i=0;i<15;i++){render(canvas,m,null,1,0,{style:1,yaw:0,pitch:.19},{detail:'High'},0,performance.now());await new Promise(requestAnimationFrame)}
})
await p.screenshot({path:'screenshots/players.png'})
await b.close()
