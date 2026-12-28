import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const browser=await chromium.launch({args:['--no-sandbox','--enable-features=Vulkan','--use-angle=vulkan','--ignore-gpu-blocklist']})
const page=await browser.newPage({viewport:{width:1366,height:768}})
const errors=[],actions=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('websocket',ws=>{
  if(ws.url().endsWith('/match'))ws.on('framesent',({payload})=>actions.push(JSON.parse(payload).type))
})
await page.addInitScript(()=>{
  const draw=CanvasRenderingContext2D.prototype.fillText
  window.labels=[]
  CanvasRenderingContext2D.prototype.fillText=function(value,...args){
    if(this.canvas.id==='game')window.labels.push(String(value))
    draw.call(this,value,...args)
  }
})
async function seen(label){
  await page.waitForFunction(label=>window.labels.includes(label),label,{timeout:8000})
}
try{
  await page.goto(process.env.GAME_URL||'http://localhost:5173')
  await page.waitForSelector('#practice')
  await page.waitForTimeout(700)
  await page.screenshot({path:'screenshots/menu.png'})
  await page.click('#practice')
  await seen('PRACTICE')
  await seen('KEEPER OFF')
  await page.mouse.down()
  await page.waitForTimeout(530)
  await page.mouse.up()
  await seen('GOAL!')
  await page.waitForTimeout(1200)
  await page.keyboard.press('g')
  await seen('KEEPER ON')
  await page.keyboard.press('v')
  await seen('LEFT WING')
  await page.keyboard.press('t')
  await page.waitForTimeout(600)
  await page.screenshot({path:'screenshots/practice.png'})
  await page.keyboard.press('Escape')
  if(!await page.isVisible('#exit'))await page.evaluate(()=>document.exitPointerLock())
  await page.waitForSelector('#resume')
  await page.click('#resume')
  await page.waitForTimeout(300)
  await page.keyboard.press('Escape')
  if(!await page.isVisible('#exit'))await page.evaluate(()=>document.exitPointerLock())
  await page.click('#exit')
  await page.waitForSelector('#practice')
  assert.deepEqual(actions.filter(v=>v!=='ping'),[])
  await page.click('#quick')
  await seen('BLUE')
  await page.waitForTimeout(620)
  await page.screenshot({path:'screenshots/pitch.png'})
  assert.deepEqual(errors,[])
  console.log('Solo session, goal, keeper, spots, reset, pause, resume and transition to 5v5 passed')
}finally{
  console.log(errors)
  await browser.close()
}
