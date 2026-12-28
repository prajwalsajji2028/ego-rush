import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const base=process.env.GAME_URL||'http://localhost:5173'
const browser=await chromium.launch({args:['--no-sandbox','--enable-features=Vulkan','--use-angle=vulkan','--ignore-gpu-blocklist']})
const issues=[]
async function open(){
  const p=await browser.newPage({viewport:{width:1280,height:720}})
  p.on('pageerror',e=>issues.push(e.message))
  p.on('websocket',ws=>{
    if(!ws.url().endsWith('/match'))return
    ws.on('framereceived',({payload})=>{
      const m=JSON.parse(payload)
      if(m.players)p.game=m
      if(m.slot!=null)p.slot=m.slot
      if(m.event)p.events.add(m.event.name)
    })
  })
  p.events=new Set()
  p.setDefaultTimeout(12000)
  await p.goto(base)
  await p.waitForSelector('.live')
  return p
}
try{
  const [host,peer]=await Promise.all([open(),open()])
  await host.click('#controls');await host.click('#ok')
  await peer.click('#profile');await peer.fill('#nick','Player2');await peer.click('#save')
  await host.click('#create')
  const code=await host.textContent('#copy')
  await peer.click('#join');await peer.fill('#code',code);await peer.click('#confirm')
  await host.getByText('Player2',{exact:false}).first().waitFor()
  assert.equal(peer.slot,5)
  assert.equal(host.game.players.filter(p=>!p.bot).length,2)
  await peer.click('#swap')
  await peer.waitForTimeout(280)
  assert.equal(peer.slot,1)
  await host.click('#start')
  await Promise.all([peer,host].map(p=>p.waitForSelector('#game')))
  assert.equal(host.game.code,peer.game.code)
  console.log('room, team switch, dual client start ok')
  await host.mouse.wheel(0,100)
  await host.mouse.down()
  while(host.game.phase==='kickoff')await host.waitForTimeout(15)
  await host.waitForTimeout(140)
  await host.mouse.up()
  await host.waitForTimeout(180)
  console.log('Release',host.game.ball,host.game.players[0].cdCurve,host.game.event)
  await host.keyboard.down('w')
  await host.keyboard.down('Shift')
  await host.waitForTimeout(550)
  console.log('Movement',host.game.players[0].z,'stamina',host.game.players[0].stamina,[...peer.events])
  assert(host.game.players[0].stamina<100)
  assert(host.game.players[0].z<0)
  assert(peer.events.has("Curve"))
  await host.keyboard.up('Shift')
  await host.keyboard.up('w')
  await peer.close()
  await host.waitForTimeout(500)
  assert(host.game.players[1].bot)
  const data=await host.evaluate(async()=>{
    let start=performance.now(),n=0
    while(performance.now()-start<8500){await new Promise(requestAnimationFrame);n++}
    const c=document.querySelector('canvas')
    return {fps:(n*1000/(performance.now()-start)).toFixed(1),heap:Math.round(performance.memory.usedJSHeapSize/1048576),width:c.width,height:c.height}
  })
  console.log('Single client, integrated rendering, 1280x720 viewport',data)
  await host.keyboard.press('Escape')
  if(!await host.isVisible('#exit'))await host.evaluate(()=>document.exitPointerLock())
  await host.click('#exit')
  await host.click('#quick')
  await host.waitForSelector('#game')
  assert(host.game.public)
  console.log('Bot replacement, leave, quick match ok')
  assert.deepEqual(issues,[])
}finally{await browser.close()}
