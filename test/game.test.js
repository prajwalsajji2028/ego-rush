import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import WebSocket from 'ws'
import {match,start,step,curveSpin,practice,resetPractice,canKick,tackleTarget,L,W,GOAL,BAR,BALL_R} from '../match.js'
import {attach} from '../server.js'
function fixture(){
  const m=match()
  start(m);m.phase='play'
  for(const p of m.players)if(!p.keeper)p.bot=false
  return m
}
test('5v5 rosters have one autonomous keeper each',()=>{
  const m=match()
  for(const i of [0,1]){
    const team=m.players.filter(p=>p.team===i)
    assert.equal(team.length,5)
    assert.equal(team.filter(p=>p.keeper&&p.bot).length,1)
  }
})
test('dash, sprint, regeneration and drag back',()=>{
  const m=fixture(),p=m.players[0]
  for(let i=0;i<12;i++)step(m,[{f:1}])
  const v=p.vz
  assert.equal(v,-5.8)
  step(m,[{f:1,run:true,dash:true}])
  assert(p.stamina<85&&p.vz<v)
  for(let i=0;i<8;i++)step(m,[{f:1,run:true}])
  assert(p.vz<v*2)
  for(let i=0;i<22;i++)step(m,[{f:1,run:true}])
  assert(p.vz<v&&p.vz>v*2)
  const z=p.z,stam=p.stamina
  m.ball.z=p.z-1;m.ball.x=p.x
  step(m,[{back:true,f:-1}])
  assert.equal(p.z,z)
  for(let i=0;i<14;i++)step(m,[{f:-1}])
  assert(p.z>z&&p.stamina>stam)
})
test('power, speed, strafe and aim drive curve direction and intensity',()=>{
  const base=curveSpin(.3,.22,0,0)
  assert(base<curveSpin(1,.22,0,0))
  assert(base<curveSpin(.3,.22,10,0))
  assert(base<curveSpin(.3,.22,0,1))
  for(const dir of [1,-1]){
    const m=fixture()
    for(let i=0;i<25;i++)step(m,[{style:1,shoot:true,yaw:-dir*.22}])
    step(m,[{style:1,release:true,yaw:0}])
    assert(m.ball.spin*dir>0)
    assert.equal(m.event.name,'Curve')
  }
})
test('knuckle shot has variable lateral acceleration',()=>{
  const m=fixture()
  step(m,[{style:2,release:true}])
  const spin=m.ball.spin
  for(let i=0;i<10;i++)step(m,[])
  assert.notEqual(m.ball.spin,spin)
  assert(m.ball.knuckle)
})
for(const [type,action,y,minSpeed] of [[1,'Header',1.8,14],[2,'Volley',.9,20]]){
  test(action+' intercepts a loose ball at the right height',()=>{
    const m=fixture();Object.assign(m.ball,{owner:-1,y})
    step(m,[{jump:true,air:type}])
    assert.equal(m.event.name,action);assert(m.ball.vz<-minSpeed)
  })
}
test('sidestep on cooldown, flick lifts ball, overdrive consumes meter',()=>{
  for(const [k,event] of [['q','Step'],['e','Flick'],['x','Overdrive']]){
    const m=fixture(),p=m.players[0];p.energy=100
    step(m,[{[k]:true}])
    assert.equal(m.event.name,event)
    if(k==='e')assert(m.ball.vy>5.5)
    if(k==='x')assert(p.boost&&p.energy===0)
    step(m,[{[k]:true}]);assert.equal(m.seq,1)
  }
})
test('AI keeper saves low on-target shot',()=>{
  const m=fixture()
  Object.assign(m.ball,{owner:-1,x:0,z:-L+3,vz:-25})
  for(let i=0;i<5;i++)step(m,[])
  assert.equal(m.ball.owner,9)
  assert.equal(m.event.name,'Save')
})
test('goal advances score, resets kickoff and finishes at zero',()=>{
  const m=fixture()
  Object.assign(m.ball,{owner:-1,z:-L+.2,vz:-25,x:3.7})
  step(m,[])
  assert.deepEqual(m.score,[1,0]);assert.equal(m.phase,'goal')
  for(let i=0;i<132;i++)step(m,[])
  assert.equal(m.ball.owner,-1)
  assert.equal(m.ball.last,5)
  m.time=.01;step(m,[]);assert.equal(m.phase,'end')
})
test('first-touch pass can be queued just before entering kick reach',()=>{
  const m=fixture()
  Object.assign(m.ball,{owner:-1,z:-.6,vz:12,last:5})
  step(m,[{pass:true}])
  assert(m.players[0].buffer>=.15)
  for(let i=0;i<12;i++)step(m,[])
  assert.equal(m.event.name,'Pass')
  assert.equal(m.ball.owner,-1)
})

test('players accelerate and turn gradually, stay within the expanded pitch',()=>{
  const m=fixture(),p=m.players[0]
  assert.equal(2*L,92);assert.equal(2*W,60)
  step(m,[{r:1}]);assert(p.vx>0&&p.vx<1)
  for(let i=0;i<20;i++)step(m,[{r:1}])
  step(m,[{r:-1}]);assert(p.vx>0)
  for(let i=0;i<460;i++)step(m,[{r:-1}])
  assert.equal(p.x,-W+.45)
})
test('opponents can tackle a dribbler and win the free ball',()=>{
  const m=fixture()
  // Player 0 is near the ball at z=0, opponent 5 runs straight in from z=-1.4 to tackle & win it
  Object.assign(m.players[5],{x:0,z:-1.4,yaw:Math.PI})
  for(let i=0;i<12;i++)step(m,[{},{},{},{},{},{f:1,run:true}])
  assert.equal(m.ball.owner,-1,'ball stays free, never magnetically glued')
  assert.equal(m.ball.last,5,'opponent can physically touch and win the ball')
})
test('left-click tackle lunges into opponent, triggers ragdoll and recovers',()=>{
  const m=fixture()
  // Opponent 5 stands within tackle range facing player 0 (ball right at player 0's feet)
  Object.assign(m.players[5],{x:0,z:-.5,yaw:Math.PI})
  assert.equal(tackleTarget(m,m.players[5])?.i,0,'tackle prompt should target nearby opponent')
  step(m,[{},{},{},{},{},{tackle:true,yaw:Math.PI}])
  for(let i=0;i<15;i++)step(m,[])
  assert.equal(m.event.name,'Tackle')
  assert(m.players[0].ragdoll>0,'tackled player should enter ragdoll state')
  assert(m.players[0].y>0||Math.hypot(m.players[0].vx,m.players[0].vz)>2,'ragdoll should launch player physically')
  // Wait for ragdoll to finish and recover upright
  for(let i=0;i<100;i++)step(m,[])
  assert.equal(m.players[0].ragdoll,0,'player should recover from ragdoll')
  assert.equal(m.players[0].rx,0)
})
test('calling for a pass directs the AI to the human teammate',()=>{
  const m=match();start(m);m.phase='play';m.players[1].bot=false
  step(m,[{},{c:true}])
  for(let i=0;i<25;i++)step(m,[])
  assert.equal(m.event.name,'Pass')
  assert.equal(m.ball.target,1)
  for(let i=0;i<80;i++)step(m,[])
  assert.equal(m.ball.last,1)
  assert.equal(m.players[1].calling,0)
})
test('AI exchanges passes and advances past midfield without input',()=>{
  const m=match();start(m);m.phase='play'
  const receivers=new Set()
  let advanced=false
  for(let i=0;i<900;i++){
    step(m,[])
    if(m.ball.last>=0&&m.players[m.ball.last].from>=0)receivers.add(m.ball.last)
    if(Math.abs(m.ball.z)>14)advanced=true
  }
  assert(receivers.size>=2);assert(advanced)
})
test('solo practice is untimed, can score and resets between shots',()=>{
  const m=practice('Player')
  assert.equal(m.players.length,1)
  for(let i=0;i<35;i++)step(m,[{shoot:true,pitch:.16}])
  step(m,[{release:true,pitch:.16}])
  for(let i=0;i<160;i++)step(m,[])
  assert.deepEqual(m.score,[1,0]);assert.equal(m.attempts,1)
  assert(canKick(m,m.players[0]));assert.equal(m.time,180)
  assert.equal(m.phase,'play')
})
test('practice spots, manual reset and optional keeper',()=>{
  const m=practice('Player')
  resetPractice(m,'next');assert(m.players[0].x<0)
  resetPractice(m,'reset');assert.equal(m.spot,1)
  resetPractice(m,'keeper');assert(m.players[1].keeper)
  Object.assign(m.ball,{owner:-1,x:0,z:-L+3,vz:-25})
  for(let i=0;i<6;i++)step(m,[])
  assert.equal(m.ball.owner,1)
  for(let i=0;i<60;i++)step(m,[])
  assert(canKick(m,m.players[0]))
  resetPractice(m,'keeper');assert.equal(m.players.length,1)
})
test('3D Magnus force: topspin dips, backspin floats, sidespin bends',()=>{
  const run=(wx,wy)=>{
    const m=fixture()
    Object.assign(m.ball,{owner:-1,x:0,y:2.5,z:10,vx:0,vy:4,vz:-24,wx,wy,wz:0,lock:1})
    for(let i=0;i<30;i++)step(m,[])
    return m.ball
  }
  const flat=run(0,0),top=run(-35,0),back=run(35,0),rightCurve=run(0,-35)
  assert(top.y<flat.y,'topspin should dip lower than flat shot')
  assert(back.y>flat.y,'backspin should stay higher than flat shot')
  assert(rightCurve.x>0.4,'clockwise sidespin should curve right (+x)')
})
test('spin-turf bounce coupling and grass rolling resistance',()=>{
  const bounce=(wx)=>{
    const m=fixture()
    Object.assign(m.ball,{owner:-1,x:0,y:.3,z:5,vx:0,vy:-6,vz:-14,wx,wy:0,wz:0,lock:1})
    for(let i=0;i<4;i++)step(m,[])
    return m.ball.vz
  }
  const topVz=bounce(-40),backVz=bounce(40)
  // Moving along -Z: more negative vz = faster forward; backspin checks (less negative)
  assert(backVz>topVz,'backspin should check forward speed more than topspin on bounce')
  // Rolling ball comes cleanly to a complete stop on turf
  const m=fixture()
  Object.assign(m.ball,{owner:-1,x:0,y:BALL_R,z:10,vx:0,vy:0,vz:-4,wx:-4/BALL_R,wy:0,wz:0,lock:5})
  for(let i=0;i<300;i++)step(m,[])
  assert.equal(m.ball.vz,0)
})
test('goalpost ricochets shot and goals continue into the net',()=>{
  const m=fixture()
  Object.assign(m.ball,{owner:-1,x:GOAL,y:1.5,z:-L+1.2,vx:0,vy:0,vz:-25,wx:0,wy:0,wz:0,last:0})
  for(let i=0;i<6;i++)step(m,[])
  assert.equal(m.event.name,'Post')
  assert.equal(m.phase,'play')
  assert(m.ball.vz>0,'ball should rebound off the goalpost')
  // Goal continues moving into the back of the net during celebration
  const g=fixture()
  Object.assign(g.ball,{owner:-1,x:0,y:1.2,z:-L+.2,vx:0,vy:0,vz:-22,wx:0,wy:0,wz:0,last:0})
  step(g,[])
  assert.equal(g.phase,'goal')
  const zAtGoal=g.ball.z
  for(let i=0;i<25;i++)step(g,[])
  assert(g.ball.z<zAtGoal,'ball should travel into the net after crossing the goal line')
  assert(g.ball.z>=-L-2,'ball should stay contained inside the goal net')
})
test('free-ball dribbling stays detached on yaw turn and rolls when run into',()=>{
  const m=fixture()
  // Turning yaw in place does NOT drag the independent ball around you!
  step(m,[{yaw:Math.PI/2}])
  assert.equal(m.ball.x,0,'turning yaw alone should not pull a separate ball')
  // Running into the ball pushes it physically forward with rolling spin
  for(let i=0;i<32;i++)step(m,[{f:1,yaw:0}])
  assert(m.ball.z<-.5,'running into the free ball should dribble it forward')
  assert(Math.hypot(m.ball.wx,m.ball.wz)>0,'dribbling should impart rolling spin')
})
test('keeper parries blistering high corner shots instead of catching',()=>{
  const m=fixture()
  Object.assign(m.ball,{owner:-1,x:1.05,y:1.9,z:-L+2.6,vx:0,vy:0,vz:-28,wx:0,wy:0,wz:0,last:0})
  for(let i=0;i<6;i++)step(m,[])
  assert.equal(m.event.name,'Save')
  assert.equal(m.ball.owner,-1,'hard high corner shot should be parried loose')
  assert(m.ball.vz>0,'parried ball should rebound away from goal')
})
test('airborne ball can be steered with mouse according to scroll-wheel shot style',()=>{
  // Style 0 (Drive): pitching down dips the airborne ball and adds topspin
  const d=fixture()
  Object.assign(d.ball,{owner:-1,x:0,y:2.2,z:0,vx:0,vy:4,vz:-22,wx:0,wy:0,wz:0,last:0,age:.1})
  step(d,[{style:0,yaw:0,pitch:.16}])
  const vyBefore=d.ball.vy
  step(d,[{style:0,yaw:0,pitch:.36}])
  assert(d.ball.vy<vyBefore-1.5,'Drive pitch-down should dip airborne ball')
  assert(d.ball.wx<-5,'Drive pitch-down should add topspin')
  // Style 1 (Curve): sweeping mouse right bends airborne ball right with sidespin
  const c=fixture()
  Object.assign(c.ball,{owner:-1,x:0,y:2.2,z:0,vx:0,vy:4,vz:-22,wx:0,wy:0,wz:0,last:0,age:.1})
  step(c,[{style:1,yaw:0,pitch:.16}])
  step(c,[{style:1,yaw:.25,pitch:.16}])
  assert(c.ball.vx>3,'Curve yaw-right should bend ball right')
  assert(c.ball.wy<-15,'Curve yaw-right should crank clockwise sidespin')
  // Style 2 (Knuckle): moving mouse left snaps a sharp low-spin lateral jink
  const k=fixture()
  Object.assign(k.ball,{owner:-1,x:0,y:2.2,z:0,vx:0,vy:4,vz:-22,wx:0,wy:0,wz:0,last:0,age:.1})
  step(k,[{style:2,yaw:0,pitch:.16}])
  step(k,[{style:2,yaw:-.2,pitch:.16}])
  assert(k.ball.vx<-4,'Knuckle yaw-left should sharply jink ball left')
  assert(k.ball.knuckle,'Knuckle air steer should keep knuckle aerodynamics active')
})
test('control circle scoops ball out of corners and releases cleanly outside radius',()=>{
  const m=fixture(),p=m.players[0]
  // Wedge ball tight against the side wall / corner and stand nearby facing back toward center
  Object.assign(p,{x:W-.5,z:-10,yaw:-Math.PI/2})
  Object.assign(m.ball,{owner:-1,x:W-BALL_R,z:-10,y:BALL_R,vx:0,vy:0,vz:0})
  for(let i=0;i<20;i++)step(m,[{f:1,yaw:-Math.PI/2}])
  assert(m.ball.x<W-1.2,'player should scoop ball cleanly out from the wall/corner')
  // Once ball is outside control circle, turning yaw does not pull it
  Object.assign(p,{x:0,z:0,vx:0,vz:0,yaw:0})
  Object.assign(m.ball,{owner:-1,x:0,z:-3.5,y:BALL_R,vx:0,vy:0,vz:0,wx:0,wy:0,wz:0})
  for(let i=0;i<15;i++)step(m,[{yaw:Math.PI/2}])
  assert.equal(m.ball.x,0,'ball outside control circle should remain purely free')
})
test('free-kick mode spawns a 3-man jumping wall and keeper in practice',()=>{
  const m=practice('Player')
  resetPractice(m,'freekick')
  assert.equal(m.freeKick,true)
  assert.equal(m.withKeeper,true)
  const wall=m.players.filter(p=>p.wall)
  assert.equal(wall.length,3,'free kick should place a 3-man defensive wall')
  // Shooting causes the defensive wall to jump
  for(let i=0;i<15;i++)step(m,[{shoot:true,pitch:.12}])
  step(m,[{release:true,pitch:.12}])
  assert(wall.every(w=>w.vy>3),'defensive wall should jump when free kick is struck')
})
test('slide tackle wins ball first, prevents foul, and requires stand-up recovery',()=>{
  const m=fixture()
  // Player 0 is in attacking half with ball just ahead; opponent 5 executes a clean slide tackle
  Object.assign(m.players[0],{x:0,z:-10,yaw:0})
  Object.assign(m.ball,{owner:-1,x:0,z:-11,y:BALL_R,vx:0,vy:0,vz:0})
  Object.assign(m.players[5],{x:0,z:-12.4,yaw:Math.PI})
  step(m,[{},{},{},{},{},{slide:true,yaw:Math.PI}])
  for(let i=0;i<18;i++)step(m,[])
  assert.equal(m.players[5].wonBall,true,'slide tackle should sweep the ball first')
  assert.equal(m.phase,'play','clean ball-first slide tackle should NOT give away a free kick')
  assert.equal(m.ball.last,5)
  // After slide ends (~0.38s = 23 ticks), tackler enters stand-up recovery (getup > 0)
  for(let i=0;i<10;i++)step(m,[])
  assert(m.players[5].getup>0,'tackler should take time to stand back up after sliding')
  for(let i=0;i<45;i++)step(m,[])
  assert.equal(m.players[5].getup,0,'tackler should finish standing up after recovery')
})
test('shift-sprint and dash dribbling keeps free ball within stride without outrunning player',()=>{
  const m=fixture(),p=m.players[0]
  // Start with ball inside control circle, then trigger Shift+W dash followed by sustained sprint
  Object.assign(m.ball,{owner:-1,x:0,z:p.z-1.0,y:BALL_R,vx:0,vy:0,vz:0})
  step(m,[{f:1,run:true,dash:true,yaw:0}])
  for(let i=0;i<45;i++)step(m,[{f:1,run:true,yaw:0}])
  const dist=Math.hypot(p.x-m.ball.x,p.z-m.ball.z)
  assert.equal(m.ball.owner,-1,'ball stays a free rigid body')
  assert(dist<1.55,'ball should stay within stride control during Shift-sprint instead of outrunning player, got '+dist.toFixed(2))
})
test('run-up strike lets player run onto a stationary ball and smash it cleanly',()=>{
  const m=fixture(),p=m.players[0]
  // Stationary ball 4.5 m ahead of player
  Object.assign(p,{x:0,z:4.5,vx:0,vz:0,yaw:0})
  Object.assign(m.ball,{owner:-1,x:0,z:0,y:BALL_R,vx:0,vy:0,vz:0,wx:0,wy:0,wz:0})
  // Sprint toward the ball while charging LMB, then release on approach!
  for(let i=0;i<14;i++)step(m,[{f:1,run:true,shoot:true,yaw:0,pitch:.14}])
  step(m,[{f:1,run:true,release:true,yaw:0,pitch:.14}])
  assert(p.buffer>.5,'run-up strike should queue cleanly while approaching stationary ball')
  for(let i=0;i<30&&m.event?.name!=='Shot';i++)step(m,[{f:1,run:true,yaw:0,pitch:.14}])
  assert.equal(m.event.name,'Shot','player should automatically strike the stationary ball on arrival')
  assert(m.ball.vz<-22,'run-up strike should launch stationary ball with strong pace')
})
test('free-kick strike point controls sidespin curl and topspin/backspin loft',()=>{
  const shootAt=(cx,cy)=>{
    const m=practice('Player')
    resetPractice(m,'freekick')
    for(let i=0;i<15;i++)step(m,[{shoot:true,pitch:.14,cx,cy}])
    step(m,[{release:true,pitch:.14,cx,cy}])
    return m.ball
  }
  const leftHit=shootAt(-.8,0)   // hitting left side bends right (wy < 0)
  const rightHit=shootAt(.8,0)   // hitting right side bends left (wy > 0)
  const lowHit=shootAt(0,-.8)    // hitting bottom gives loft + backspin
  const topHit=shootAt(0,.8)     // hitting top gives lower launch + topspin dip
  assert(leftHit.wy<-25,'left contact should produce clockwise spin (right curve)')
  assert(rightHit.wy>25,'right contact should produce counter-clockwise spin (left curve)')
  assert(lowHit.vy>topHit.vy,'bottom contact should launch higher than top contact')
  assert(lowHit.wx>10&&topHit.wx<-10,'bottom contact gives backspin, top contact gives topspin')
})
test('F key places a team-only tactical mark and directs an AI teammate there',()=>{
  const m=match();start(m);m.phase='play'
  m.players[0].bot=false
  // Human player 0 looks slightly right/forward and presses F
  step(m,[{mark:true,yaw:.3,pitch:.14}])
  assert(m.marks[0],'team 0 should have an active tactical marker')
  assert.equal(m.marks[1],null,'opposing team 1 should NOT have team 0 marker')
  const mk=m.marks[0]
  // Closest AI teammate on team 0 moves closer to the marker
  const mates=m.players.filter(p=>p.team===0&&p.bot&&!p.keeper)
  const startDist=Math.min(...mates.map(p=>Math.hypot(p.x-mk.x,p.z-mk.z)))
  for(let i=0;i<35;i++)step(m,[{yaw:.3,pitch:.14}])
  const endDist=Math.min(...mates.map(p=>Math.hypot(p.x-mk.x,p.z-mk.z)))
  assert(endDist<startDist-1,'an AI teammate should sprint toward the team tactical marker')
  // Once a teammate reaches the pinged region, the marker clears so they continue playing normally
  const closest=mates.sort((a,b)=>Math.hypot(a.x-mk.x,a.z-mk.z)-Math.hypot(b.x-mk.x,b.z-mk.z))[0]
  closest.x=mk.x;closest.z=mk.z
  step(m,[{yaw:.3,pitch:.14}])
  assert.equal(m.marks[0],null,'ping should clear upon arrival so teammate resumes normal play')
})
test('3v3 mode creates 3 players per team (2 outfielders + 1 keeper) and simulates cleanly',()=>{
  const m=match(3)
  assert.equal(m.teamSize,3)
  assert.equal(m.players.length,6)
  for(const t of [0,1]){
    const team=m.players.filter(p=>p.team===t)
    assert.equal(team.length,3)
    assert.equal(team.filter(p=>p.keeper&&p.bot).length,1)
  }
  start(m);m.phase='play'
  for(let i=0;i<180;i++)step(m,[])
  assert(m.clock>2.5&&m.ball.y>=BALL_R)
})
test('WebSocket server auto-matches 3v3 players and relays team/all chat',async()=>{
  const srv=createServer()
  attach(srv)
  await new Promise(r=>srv.listen(0,'127.0.0.1',r))
  const port=srv.address().port
  const connectClient=()=>new Promise((resolve,reject)=>{
    const ws=new WebSocket('ws://127.0.0.1:'+port+'/match')
    const msgs=[]
    ws.on('message',d=>msgs.push(JSON.parse(d)))
    ws.on('open',()=>resolve({ws,msgs}))
    ws.on('error',reject)
  })
  const c1=await connectClient(),c2=await connectClient()
  c1.ws.send(JSON.stringify({type:'quick',size:3,name:'Alice'}))
  await new Promise(r=>setTimeout(r,60))
  c2.ws.send(JSON.stringify({type:'quick',size:3,name:'Bob'}))
  await new Promise(r=>setTimeout(r,80))
  const s1=c1.msgs.find(m=>m.slot!=null),s2=c2.msgs.find(m=>m.slot!=null)
  assert.equal(s1.slot,0);assert.equal(s2.slot,3)
  const snap=c2.msgs.find(m=>m.teamSize===3)
  assert.equal(snap.players.length,6)
  c1.ws.send(JSON.stringify({type:'chat',text:'GL HF',scope:'all'}))
  c1.ws.send(JSON.stringify({type:'rooms'}))
  c1.ws.send(JSON.stringify({type:'leaderboard'}))
  await new Promise(r=>setTimeout(r,60))
  const chat=c2.msgs.find(m=>m.type==='chat'&&m.text==='GL HF')
  assert.equal(chat.name,'Alice')
  const roomsMsg=c1.msgs.find(m=>m.type==='rooms')
  assert(roomsMsg&&roomsMsg.rooms.length>=1,'server should list live online rooms')
  const lbMsg=c1.msgs.find(m=>m.type==='leaderboard')
  assert(lbMsg&&Array.isArray(lbMsg.board),'server should return top scorers leaderboard')
  c1.ws.close();c2.ws.close()
  await new Promise(r=>srv.close(r))
})
