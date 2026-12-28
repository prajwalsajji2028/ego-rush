// World units are metres. Team 0 attacks down the negative Z axis.
export const W=30, L=46, GOAL=4.35, BAR=3.1, STEP=1/60
export const G=9.81, BALL_R=.23, AERO_R=.11, BALL_MASS=.43, AIR_RHO=1.225, CONTROL_R=1.48
const AERO_K=(AIR_RHO*Math.PI*AERO_R*AERO_R)/(2*BALL_MASS)
const POST_R=.085, SPIN_TO_RAD=26
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const distance=(p,b)=>Math.hypot(p.x-b.x,p.z-b.z)
const face=(x,z)=>Math.atan2(x,-z)
const sign=p=>p.team?-1:1
export function curveSpin(power,sweep,speed,strafe){
  const flick=clamp(sweep*1.9+strafe*.34,-1,1)
  return flick*(.48+power*.96+Math.min(speed,14)*.056)
}
const bots=['Ren','Yuki','Jin','Sora','Atlas','Rei','Rin','Akio','Kai','Titan']
const bots3=['Ren','Yuki','Atlas','Rei','Rin','Titan']
export function match(size=5){
  const S=size===3?3:5
  const names=S===3?bots3:bots
  const players=names.map((name,i)=>({i,name,team:+(i>=S),keeper:i%S===S-1,bot:true,goals:0,energy:35}))
  const m={players,teamSize:S,score:[0,0],time:180,phase:'lobby',timer:0,clock:0,event:null,seq:0,round:0,marks:[null,null]}
  reset(m,0)
  return m
}
function reset(m,team){
  m.round++
  m.marks=[null,null]
  const S=m.teamSize||5
  for(const p of m.players){
    const slot=p.i%S,s=sign(p)
    const z=slot===0&&team===p.team?1.5:(S===3?[10,15,L-1.45]:[10,9,9,24,L-1.45])[slot]
    const x=(S===3?[0,-11,0]:[0,-15,15,0,0])[slot]*s
    Object.assign(p,{x,z:z*s,v:0,y:0,vy:0,vx:0,vz:0,yaw:s===1?0:Math.PI,prevPitch:.16,
      stamina:100,tired:false,run:false,buffer:0,precharge:0,pull:0,cdPull:0,touch:0,air:0,dash:0,calling:0,boost:0,kick:0,dive:0,cdQ:0,cdE:0,cdDash:0,cdCurve:0,cdKnuckle:0,low:false,charge:0,holding:false,sweep:0,held:0,from:-1,ragdoll:0,rx:0,rz:0,rvx:0,rvz:0,cdTackle:0,tackle:0,slide:0,getup:0,cdSlide:0,tackleHit:false,wonBall:false})
  }
  // Ball is always a free physical body on kickoff (never magnetically attached to outfielders).
  m.ball={x:0,z:0,y:BALL_R,vx:0,vz:0,vy:0,wx:0,wy:0,wz:0,owner:-1,last:team*S,lock:0,spin:0,knuckle:false,knucklePhase:0,age:0,inGoal:false,shot:false}
}
export function start(m){
  for(const p of m.players){p.goals=0;p.energy=35}
  m.score=[0,0];m.time=180;m.phase='kickoff';m.timer=2.2;m.event=null
  reset(m,0)
}
export const spots=[
  {name:'Centre',x:0,range:17},
  {name:'Left wing',x:-11,range:14},
  {name:'Right wing',x:11,range:14},
  {name:'Long range',x:0,range:27},
  {name:'Midfield',x:0,range:L}
]
export function practice(name){
  const m=match()
  m.practice=true;m.spot=0;m.attempts=0;m.withKeeper=false;m.freeKick=false
  m.players[0].name=name;m.players[0].bot=false
  m.players.length=1
  resetPractice(m)
  return m
}
function placeWall(m,bx,bz,attackTeam,wallPlayers){
  const goalZ=attackTeam?L:-L
  const dx=-bx,dz=goalZ-bz,d=Math.max(1,Math.hypot(dx,dz))
  const gx=dx/d,gz=dz/d,rx=-gz,rz=gx
  const wallDist=Math.min(8.5,Math.max(4.5,d*.46))
  const n=wallPlayers.length
  wallPlayers.forEach((wp,idx)=>{
    const offset=(idx-(n-1)/2)*.68
    const wx=clamp(bx+gx*wallDist+rx*offset,-W+1,W-1)
    const wz=clamp(bz+gz*wallDist+rz*offset,-L+2,L-2)
    Object.assign(wp,{x:wx,z:wz,y:0,vx:0,vz:0,vy:0,yaw:face(bx-wx,bz-wz),wall:true,wallSlot:idx,wallJumped:false,ragdoll:0,rx:0,rz:0})
  })
}
export function resetPractice(m,action){
  if(action==='next')m.spot=(m.spot+1)%spots.length
  if(action==='keeper')m.withKeeper=!m.withKeeper
  if(action==='freekick'){m.freeKick=!m.freeKick;if(m.freeKick)m.withKeeper=true}
  if(action==='freekick_on'){m.freeKick=true;m.withKeeper=true}
  if(action==='freekick_off'){m.freeKick=false}
  m.players.length=1
  if(m.withKeeper)m.players.push({i:1,keeper:true,bot:true,team:1,name:'Titan',energy:0,goals:0})
  if(m.freeKick){
    for(let k=0;k<3;k++)m.players.push({i:m.players.length,keeper:false,bot:true,team:1,name:'Wall '+(k+1),energy:0,goals:0,wall:true,wallSlot:k})
  }
  reset(m,0)
  const p=m.players[0],spot=spots[m.spot]
  p.x=spot.x;p.z=spot.range-L;p.yaw=face(-p.x,-spot.range);p.energy=100
  m.ball.x=p.x+Math.sin(p.yaw)*1.08;m.ball.z=p.z-Math.cos(p.yaw)*1.08
  if(m.withKeeper)Object.assign(m.players[1],{x:m.freeKick?Math.sign(spot.x||1)*1.1:0,z:-L+1.45})
  if(m.freeKick){
    placeWall(m,m.ball.x,m.ball.z,0,m.players.filter(q=>q.wall))
  }
  m.phase='play';m.timer=0;m.event=null
}
function emit(m,name,p){m.event={id:++m.seq,name,i:p.i}}
function gain(p,n){p.energy=Math.min(100,p.energy+n)}
export function canKick(m,p){
  const b=m.ball
  if(p.ragdoll>0||p.getup>0||p.slide>0||b.owner>=0)return false
  if(b.y>=p.y+1.45)return false
  const d=distance(p,b)
  // If an opposing dribbler is actively shielding the ball, you must get right on the ball (< 0.95 m) or slide tackle first.
  const shielder=m.players[b.last]
  if(shielder&&shielder.team!==p.team&&!shielder.keeper&&shielder.ragdoll===0&&distance(shielder,b)<1.25){
    return d<.95&&d<distance(shielder,b)
  }
  return d<1.85
}
export function tackleTarget(m,p){
  if(!p||p.keeper||p.ragdoll>0||p.tackle>0||p.getup>0||p.cdSlide>0||m.phase!=='play')return null
  const b=m.ball
  const fx=Math.sin(p.yaw),fz=-Math.cos(p.yaw)
  const ownFree=canKick(m,p)&&!m.players.some(q=>q.team!==p.team&&!q.keeper&&q.ragdoll===0&&distance(q,b)<2.3)
  if(ownFree)return null
  let best=null,bestD=3.7
  for(const opp of m.players){
    if(opp.team===p.team||opp.keeper||opp.ragdoll>0)continue
    const d=distance(p,opp)
    if(d>=bestD||d<.1)continue
    const dot=((opp.x-p.x)*fx+(opp.z-p.z)*fz)/d
    if(dot>.22){bestD=d;best=opp}
  }
  return best
}
function startTackle(m,p,target){
  const b=m.ball
  // Only slide tackles are allowed: aims for the ball cleanly first, then enters stand-up recovery.
  const aimBall=b.owner<0&&distance(p,b)<4.2
  const tx=aimBall?b.x:(target?target.x:p.x+Math.sin(p.yaw))
  const tz=aimBall?b.z:(target?target.z:p.z-Math.cos(p.yaw))
  const dx=tx-p.x,dz=tz-p.z
  const d=Math.max(.001,Math.hypot(dx,dz))
  p.tackle=.38
  p.slide=.38
  p.getup=0
  p.cdSlide=p.bot?3.2:1.65
  p.tackleHit=false;p.wonBall=false
  p.dx=dx/d;p.dz=dz/d
  p.yaw=face(p.dx,p.dz)
  p.dash=0;p.charge=0;p.holding=false;p.buffer=0
}
function take(m,p){
  const b=m.ball
  p.from=b.target!=null&&m.players[b.last].team===p.team?b.last:-1
  b.target=null;p.calling=0
  b.knuckle=false;b.shot=false;b.owner=b.last=p.i
  b.vx=b.vy=b.vz=b.wx=b.wy=b.wz=b.spin=0
  emit(m,'Save',p);p.dive=.34
  p.held=0;gain(p,6)
}
function kick(m,p,type,power=0,pitch=0,r=0,receiver,cx=0,cy=0){
  const b=m.ball,pass=type==='Pass',curve=type==='Curve',header=type==='Header',volley=type==='Volley'
  const isFK=m.phase==='freekick'||type==='Free kick'||(m.practice&&m.freeKick&&!b.shot)
  const incoming=Math.hypot(b.vx,b.vy,b.vz)
  let angle=p.yaw
  b.target=null;b.toX=p.x;b.toZ=p.z
  if(pass){
    let best=-Infinity,target=receiver
    for(const mate of m.players){
      if(receiver)break
      if(mate.team!==p.team||mate===p||mate.keeper)continue
      const d=distance(p,mate)
      const dot=Math.cos(face(mate.x-p.x,mate.z-p.z)-p.yaw)
      const score=dot-.006*d+(mate.calling ? .16 : 0)
      if(score>best && (dot>.38||p.bot)){best=score;target=mate}
    }
    if(target){
      b.target=target.i
      const lead=Math.min(.95,distance(p,target)/18)
      b.toX=clamp(target.x+target.vx*lead,-W+1,W-1)
      b.toZ=clamp(target.z+target.vz*lead,-L+1,L-1)
      angle=face(b.toX-p.x,b.toZ-p.z)
      p.yaw=angle
    }
  }
  const dx=Math.sin(angle),dz=-Math.cos(angle)
  const rx=-dz,rz=dx // unit right vector in XZ plane
  const momentum=clamp(p.vx*dx+p.vz*dz,-8,14)
  b.pass=pass
  b.knuckle=type==='Knuckle';b.age=0;b.inGoal=false
  b.x=p.x+dx*1.04;b.z=p.z+dz*1.04;b.y=Math.max(BALL_R,BALL_R+.02+p.y*.65)
  if(pass){
    const dist=Math.hypot(b.toX-p.x,b.toZ-p.z)
    const speed=clamp(13+dist*.56,14,27)
    b.vx=dx*speed;b.vz=dz*speed
    b.vy=clamp(.22+dist*.024,.22,1.15)
    // Slight backspin transitioning to clean turf roll
    b.wx=b.vz/BALL_R*.65;b.wz=-b.vx/BALL_R*.65;b.wy=0;b.spin=0
  }else if(header){
    const speed=clamp(19+incoming*.35+momentum*.32,18,28)*(p.boost?1.12:1)
    const elev=clamp(-.04-pitch*.55,-.28,.32)
    const horiz=speed*Math.cos(elev)
    b.vx=dx*horiz;b.vz=dz*horiz;b.vy=speed*Math.sin(elev)
    b.wx=-rx*10;b.wz=-rz*10;b.wy=0;b.spin=0
  }else if(volley){
    const speed=clamp(27+incoming*.38+momentum*.35,26,38)*(p.boost?1.12:1)
    const elev=clamp(.12-pitch*.62,.02,.48)
    const horiz=speed*Math.cos(elev)
    b.vx=dx*horiz;b.vz=dz*horiz;b.vy=speed*Math.sin(elev)
    b.wx=-rx*22;b.wz=-rz*22;b.wy=0;b.spin=0
  }else{
    // Drive, Curve, Knuckle, Flick: punchy kick impulse (21-40 m/s) and true 3D launch elevation.
    const speed=(21+power*19+momentum*.42)*(p.boost?1.15:1)
    const hasContact=Math.abs(cx)>.01||Math.abs(cy)>.01
    const elev=clamp(.16+power*.06-pitch*.72-(hasContact?cy*.22:0),.03,.72)
    const horiz=speed*Math.cos(elev)
    b.vx=dx*horiz;b.vz=dz*horiz;b.vy=speed*Math.sin(elev)
    if(hasContact){
      // Free-kick contact-point physics:
      // Left contact (cx < 0) -> clockwise spin (wy < 0) -> bends RIGHT (+X).
      // Top contact (cy > 0) -> topspin dip; bottom contact (cy < 0) -> backspin loft.
      const scale=.48+.52*power
      const cmag=Math.hypot(cx,cy)
      if(cmag<.14&&power>.4){
        b.knuckle=true;b.knucklePhase=Math.random()*Math.PI*2
        b.wx=b.wy=b.wz=b.spin=0
      }else{
        b.wy=cx*62*scale
        const top=cy*46*scale
        b.wx=-rx*top;b.wz=-rz*top
        b.spin=-b.wy/SPIN_TO_RAD
      }
    }else if(curve){
      const sVal=curveSpin(power,p.sweep,Math.hypot(p.vx,p.vz),r)
      b.spin=sVal
      b.wy=-sVal*SPIN_TO_RAD
      const top=12+power*14
      b.wx=-rx*top;b.wz=-rz*top
    }else if(b.knuckle){
      b.spin=0;b.wx=0;b.wy=0;b.wz=0
      b.knucklePhase=Math.random()*Math.PI*2
    }else{
      // Driven shots carry dipping topspin; lofted shots carry gentle backspin.
      const top=elev<.26?(10+power*16):-(8+power*6)
      b.wx=-rx*top;b.wz=-rz*top;b.wy=0;b.spin=0
    }
  }
  b.owner=-1;b.last=p.i;b.lock=.14;p.kick=.3;p.charge=0;p.holding=false;p.sweep=0;p.held=0
  b.shot=!pass&&type!=='Flick'
  if(m.phase==='freekick'){m.phase='play';m.timer=0}
  // Defensive wall jumps to block free kicks when the kicker strikes!
  if(b.shot){
    for(const q of m.players){
      if(q.wall&&!q.wallJumped&&q.y===0){q.vy=4.25;q.wallJumped=true}
    }
  }
  gain(p,pass?8:12);emit(m,type,p)
  if(m.practice&&b.shot)m.attempts++
}
function airSteer(m,p,dyaw,dpitch,style){
  const b=m.ball
  if(b.owner>=0||b.last!==p.i||b.y<=BALL_R+.08||b.age>2.0||b.inGoal)return
  const hv=Math.hypot(b.vx,b.vz)
  if(hv<4)return
  if(Math.abs(dyaw)<1e-4&&Math.abs(dpitch)<1e-4)return
  // Right unit vector perpendicular to ball's horizontal flight direction
  const fx=b.vx/hv,fz=b.vz/hv,rx=-fz,rz=fx
  const styleId=style===1||style===2?style:0
  if(styleId===0){
    // DRIVE: pitch steers topspin dip / backspin lift; yaw gives crisp line correction.
    const top=clamp(dpitch*145,-20,20)
    b.wx=clamp((b.wx||0)-rx*top,-65,65)
    b.wz=clamp((b.wz||0)-rz*top,-65,65)
    b.vy+=clamp(-dpitch*26,-4.5,4.5)
    const lat=clamp(dyaw*14,-2.5,2.5)
    b.vx+=rx*lat;b.vz+=rz*lat
  }else if(styleId===1){
    // CURVE: mouse yaw whips strong 3D sidespin & Magnus bend; pitch adds dipping topspin.
    b.wy=clamp((b.wy||0)-dyaw*170,-78,78)
    const bend=clamp(dyaw*32,-7.5,7.5)
    b.vx+=rx*bend;b.vz+=rz*bend
    const top=clamp(dpitch*100,-15,15)
    b.wx=clamp((b.wx||0)-rx*top,-65,65)
    b.wz=clamp((b.wz||0)-rz*top,-65,65)
    b.vy+=clamp(-dpitch*14,-3,3)
    b.spin=-b.wy/SPIN_TO_RAD
  }else{
    // KNUCKLE: sharp low-spin aerodynamic jink left/right and sudden dip/rise.
    const jinkLat=clamp(dyaw*44,-9.5,9.5)
    const jinkVert=clamp(-dpitch*36,-7.5,7.5)
    b.vx+=rx*jinkLat;b.vz+=rz*jinkLat;b.vy+=jinkVert
    b.knuckle=true
    b.knucklePhase=(b.knucklePhase||0)+dyaw*6
    b.wx*=.4;b.wy*=.4;b.wz*=.4
    b.spin=clamp(dyaw*24,-2.6,2.6)
  }
}
function human(m,p,a,dt){
  const prevYaw=p.yaw
  const prevPitch=p.prevPitch??.16
  p.yaw=a.yaw??p.yaw
  const pitch=a.pitch??prevPitch
  p.prevPitch=pitch
  const dyaw=Math.atan2(Math.sin(p.yaw-prevYaw),Math.cos(p.yaw-prevYaw))
  const dpitch=pitch-prevPitch
  airSteer(m,p,dyaw,dpitch,a.style)
  p.low=!!a.low && p.y===0
  const sin=Math.sin(p.yaw),cos=Math.cos(p.yaw)
  const f=a.f||0,r=a.r||0,n=Math.max(1,Math.hypot(f,r))
  const x=(f*sin+r*cos)/n,z=(-f*cos+r*sin)/n
  if(a.mark){
    // Place a team-only tactical waypoint where the player is aiming on the pitch.
    const dist=pitch>.04?clamp(1.51/Math.tan(pitch),2.5,42):22
    const mx=clamp(p.x+sin*dist,-W+1.5,W-1.5)
    const mz=clamp(p.z-cos*dist,-L+2,L-2)
    m.marks??=[null,null]
    m.marks[p.team]={x:mx,z:mz,timer:7.5,by:p.i}
    emit(m,'Mark',p)
  }
  const near=canKick(m,p)
  if((a.slide||a.tackle)&&p.y===0&&!p.cdSlide&&!p.tackle&&!p.getup){
    const target=tackleTarget(m,p)
    if(a.slide||target){startTackle(m,p,target);return [p.dx*11.5,p.dz*11.5]}
  }
  if(p.getup>0){
    // Standing up after a slide tackle: brief recovery, cannot sprint/kick yet.
    p.charge=0;p.holding=false;p.buffer=0
    return [x*1.1,z*1.1]
  }
  if(a.back&&near&&!p.cdPull&&p.y===0){
    p.pull=.4;p.cdPull=1.3;p.dash=0;p.vx=p.vz=0
    // Physically pull the loose ball back with sole backspin.
    const b=m.ball
    b.vx=-sin*4.8;b.vz=cos*4.8;b.vy=.3
    b.wx=b.vz/BALL_R;b.wz=-b.vx/BALL_R;b.wy=0;b.knuckle=false;b.last=p.i;b.lock=.12
    emit(m,'Drag back',p)
  }
  if(a.air){p.air=.42;p.attempt=a.air;p.buffer=0}
  p.run=!!(a.run&&f>0&&!p.low&&p.stamina>0&&!p.tired)
  if(p.tired&&p.stamina>=22)p.tired=false
  if(p.run)p.stamina=Math.max(0,p.stamina-13*dt)
  else if(!p.dash)p.stamina=Math.min(100,p.stamina+21*dt)
  if(p.stamina===0)p.tired=true
  const speed=(p.low?3.1:(near?5.8:6.1)*(p.run?1.56:1))*(p.boost?1.18:1)
  if(a.jump&&p.y===0)p.vy=4.5
  if(a.dash&&p.run&&p.stamina>=16&&!p.cdDash&&!p.dash&&!p.low){
    p.stamina-=16;p.dash=.22;p.cdDash=2.4;p.dx=f||r?x:sin;p.dz=f||r?z:-cos
    emit(m,'Dash',p)
  }
  if(a.q&&!p.cdQ&&!p.dash){
    p.dash=.18;p.cdQ=3.5;p.dx=cos*(r||1);p.dz=sin*(r||1)
    emit(m,'Step',p)
  }
  if(a.e&&near&&!p.cdE){
    p.cdE=4;kick(m,p,'Flick')
    const b=m.ball
    b.vy=6.3;b.vx=sin*6.5;b.vz=-cos*6.5;b.y=.9
    b.wx=cos*18;b.wz=sin*18;b.wy=0;b.spin=0
  }
  if(a.x&&p.energy>=100){p.boost=8;p.energy=0;emit(m,'Overdrive',p)}
  // Run-up strike & first-touch buffer:
  // Charge LMB while running up to a stationary/loose ball, and release up to 0.65 s before arrival
  // (when within 6.5 m) to unleash a clean run-up strike the instant your stride reaches the ball!
  if(!near&&!p.air){
    if(a.shoot){
      if(!p.holding)p.origin=a.origin??p.yaw
      p.sweep=Math.atan2(Math.sin(p.yaw-p.origin),Math.cos(p.yaw-p.origin))
      p.precharge=Math.min(1,p.precharge+dt*1.8)
      p.charge=p.precharge;p.holding=true
    }
    if(a.release||a.pass){
      const approach=distance(p,m.ball)<6.8&&m.ball.owner<0
      p.buffer=approach?.65:.18
      p.pending=a.pass?'pass':'shot';p.pendingStyle=a.style
      p.pendingPitch=a.pitch??p.prevPitch??.16
      p.pendingSweep=p.sweep
      p.pendingCx=a.cx||0;p.pendingCy=a.cy||0
      p.holding=false
    }else if(!a.shoot&&p.buffer<=0){p.precharge=0;p.charge=0;p.holding=false}
  }
  if(near&&p.buffer>0&&!p.air){
    const pass=p.pending==='pass'
    a={...a,pass,release:!pass,style:p.pendingStyle,pitch:p.pendingPitch??a.pitch,cx:p.pendingCx??a.cx,cy:p.pendingCy??a.cy}
    p.charge=p.precharge;p.sweep=p.pendingSweep??p.sweep
    p.buffer=0;p.precharge=0
  }
  if(p.air){p.charge=0;p.holding=false}
  else if(near&&a.pass)kick(m,p,'Pass')
  else if(near){
    if(a.shoot||a.release){
      if(!p.holding)p.origin=a.origin??p.yaw
      p.sweep=Math.atan2(Math.sin(p.yaw-p.origin),Math.cos(p.yaw-p.origin))
      p.charge=Math.min(1,p.charge+dt*1.8);p.holding=true}
    if(a.release||p.holding&&!a.shoot){
      let type='Shot'
      if(a.style===1&&!p.cdCurve){type='Curve';p.cdCurve=3}
      if(a.style===2&&!p.cdKnuckle){type='Knuckle';p.cdKnuckle=4}
      if(a.style===3){type='Free kick'}
      kick(m,p,type,p.charge,a.pitch,r,null,clamp(a.cx||0,-1,1),clamp(a.cy||0,-1,1))
    }
  }
  if(p.pull){const retreat=p.pull>.31?0:5.5;return [-sin*retreat,cos*retreat]}
  return [x*speed,z*speed]
}
// Estimate the space around the receiver and along the passing lane.
function passOption(m,p){
  let best=null,score=-Infinity
  for(const q of m.players){
    if(q===p||q.team!==p.team||q.keeper)continue
    const d=distance(p,q)
    if(d<2.5||d>44)continue
    const dx=q.x-p.x,dz=q.z-p.z
    let lane=6,space=8
    for(const opp of m.players){
      if(opp.team===p.team)continue
      const u=((opp.x-p.x)*dx+(opp.z-p.z)*dz)/(d*d)
      if(u>.025&&u<1)lane=Math.min(lane,Math.hypot(opp.x-p.x-u*dx,opp.z-p.z-u*dz))
      space=Math.min(space,distance(opp,q))
    }
    if(!p.keeper&&(lane<1.05||space<1.1)&&!q.calling)continue
    const progress=-dz*sign(p)
    const value=clamp(progress,-12,14)*.45+space*.6+lane*.55-Math.abs(d-12)*.19+
      (q.calling?40:q.bot?0:4)-(q.i===p.from?5:0)
    if(value>score){score=value;best=q}
  }
  return best
}
function ai(m,p,dt,chasers,carrier,markedRunner){
  const b=m.ball,s=sign(p),slot=p.i%(m.teamSize||5),owner=m.players[b.owner]
  // Free-kick defensive wall holds its line and jumps on the strike.
  if(p.wall){
    if(m.practice||m.phase==='freekick'){
      p.yaw=face(b.x-p.x,b.z-p.z)
      return [0,0]
    }
    p.wall=false
  }
  if(m.phase==='freekick'){
    if(p.i===m.fkKicker){
      const goalZ=-s*L
      p.yaw=face(clamp(-p.x*.2,-2.8,2.8)-p.x,goalZ-p.z)
      if(m.timer<3.8){
        const gd=Math.hypot(p.x,goalZ-p.z)
        const mate=gd>26?passOption(m,p):null
        if(mate){kick(m,p,'Pass',0,0,0,mate)}
        else{
          const keeper=m.players.find(q=>q.keeper&&q.team!==p.team)
          const aim=(keeper?.x>0?-1:1)*2.9
          p.yaw=face(aim-p.x,goalZ-p.z)
          kick(m,p,'Curve',.78,.08)
        }
      }
      return [0,0]
    }
    p.yaw=face(b.x-p.x,b.z-p.z)
    return [0,0]
  }
  const goalDist=L+p.z*s
  let x=b.x,z=b.z,speed=4.75
  if(p.keeper){
    const inbound=b.vz*s>4&&b.owner===-1
    const t=inbound?(p.z-b.z)/b.vz:1
    z=s*(L-1.45)
    x=clamp(b.x*.4,-3.3,3.3);speed=4.8
    if(t>0&&t<.43){
      x=clamp(b.x+b.vx*t,-4,4)
      speed=7.9
      if(t<.21&&Math.abs(p.x-x)>.55){p.dive=.35;p.side=Math.sign(x-p.x)}
      if(t<.25&&b.y>1.95&&p.y===0)p.vy=3.9
    }
    if(owner===p){
      p.yaw=face(-p.x,-s*12)
      if(p.held>.68&&!m.practice)kick(m,p,'Pass',0,0,0,passOption(m,p))
      return [0,0]
    }
  }else if(carrier===p){
    // Carry the ball inside the control circle toward goal, or close in if just outside.
    p.held+=dt
    if(distance(p,b)<CONTROL_R){
      x=clamp(p.x*.25,-4,4);z=-s*L;speed=5.15
    }else{
      x=b.x;z=b.z;speed=5.45
    }
    const pressure=m.players.some(q=>q.team!==p.team&&q.ragdoll===0&&distance(q,p)<4.5)
    if(canKick(m,p)&&p.held>.16){
      const target=passOption(m,p)
      const forward=target&&(p.z-target.z)*s>2
      const finish=goalDist<16&&Math.abs(p.x)<11
      if(target&&(target.calling||!finish&&p.held>(pressure ? .45 : forward ? .95 : 1.75))){
        kick(m,p,'Pass',0,0,0,target)
        return [p.vx*.5,p.vz*.5]
      }
      if(finish&&p.held>.32){
        const keeper=m.players.find(q=>q.keeper&&q.team!==p.team)
        const aim=(keeper?.x>0?-1:1)*(2.4+Math.random()*1.85)
        p.yaw=face(aim-p.x,-s*L-p.z)
        kick(m,p,'Shot',.70,.12)
        return [p.vx*.35,p.vz*.35]
      }
    }
  }else if(!owner&&b.target===p.i){
    // Meet the pass instead of running away to the next support position.
    const t=clamp(distance(p,b)/Math.max(1,Math.hypot(b.vx,b.vz)),0,1.3)
    x=b.x+b.vx*t*.92;z=b.z+b.vz*t*.92;speed=5.6
  }else if(markedRunner[p.team]===p.i&&m.marks?.[p.team]&&distance(p,b)>3.5){
    // Sprint into the pinged region; once arrived, resume normal play immediately!
    const mk=m.marks[p.team]
    x=mk.x;z=mk.z;speed=6.6
  }else if(!owner&&chasers[p.team]===p.i&&m.players[b.target]?.team!==p.team){
    // Jockey/contain opposing dribblers and commit to fair, timed slide tackles instead of spam-stealing.
    const lead=clamp(distance(p,b)/18,.06,.45)
    x=b.x+b.vx*lead;z=b.z+b.vz*lead;speed=5.55
    if(carrier&&carrier.team!==p.team&&!carrier.keeper&&carrier.held>.38&&distance(p,carrier)<2.9&&!p.cdSlide&&!p.getup&&p.y===0&&Math.random()<.02){
      startTackle(m,p,carrier)
      return [p.dx*11.5,p.dz*11.5]
    }
  }else{
    const attack=(carrier??m.players[b.target])?.team===p.team
    const depth=b.z*s
    if(attack){
      // Centre forward, two wide outlets and a trailing safety option.
      const wide=slot===1||slot===2
      const push=wide?Math.cos(m.clock*.83+slot*3)*3.5:0
      x=[-b.x*.44,-15*s+b.x*.18,15*s+b.x*.18,b.x*.45][slot]
      z=clamp(depth+[-15,-9,-9,10][slot]+push,-L+6,L-7)*s
      if(depth<-16&&wide)x*=.65
      if(distance({x,z},b)<6)x+=x>0?-7:7
      speed=5.45
    }else{
      x=[0,-9,9,0][slot]*s+b.x*.34
      z=clamp(depth*.75+[-3,6,6,14][slot],-L+6,L-4)*s
    }
  }
  const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz)
  const look=p.keeper||d<.65?face(b.x-p.x,b.z-p.z):face(dx,dz)
  const delta=Math.atan2(Math.sin(look-p.yaw),Math.cos(look-p.yaw))
  p.yaw+=clamp(delta,-dt*7,dt*7)
  const scale=Math.min(p.keeper?6:2.6,speed/Math.max(.01,d))
  return [dx*scale,dz*scale]
}
// Realistic 3D aerodynamics: quadratic drag (with drag crisis), 3D Magnus force, and knuckleball vortex flutter.
function aeroStep(b,dt){
  const v=Math.hypot(b.vx,b.vy,b.vz)
  if(v>.01){
    // Smooth drag-crisis transition (laminar Cd ~0.44 below 10 m/s -> turbulent Cd ~0.23 above 15 m/s)
    const crisis=clamp((v-10)/5,0,1)
    const cd=.44-.21*crisis
    const dragFactor=Math.min(.9,AERO_K*cd*v*dt)
    b.vx-=b.vx*dragFactor;b.vy-=b.vy*dragFactor;b.vz-=b.vz*dragFactor
    // 3D Magnus force: F_M proportional to (omega x v)
    const wx=b.wx||0,wy=b.wy||0,wz=b.wz||0
    const cx=wy*b.vz-wz*b.vy,cy=wz*b.vx-wx*b.vz,cz=wx*b.vy-wy*b.vx
    const cmag=Math.hypot(cx,cy,cz),omega=Math.hypot(wx,wy,wz)
    if(cmag>1e-5&&omega>.1){
      const S=Math.min(1.5,(AERO_R*omega)/v)
      const cl=(.58*S)/(S+.32)
      const mag=AERO_K*cl*v*v/cmag*dt
      b.vx+=cx*mag;b.vy+=cy*mag;b.vz+=cz*mag
    }
    // Knuckleball: low-spin asymmetric vortex shedding in the drag-crisis speed band
    if(b.knuckle&&v>10&&omega<6&&b.y>BALL_R+.04){
      const hv=Math.hypot(b.vx,b.vz)
      if(hv>1){
        const px=-b.vz/hv,pz=b.vx/hv
        const env=clamp((v-10)/8,0,1)*clamp((36-v)/10,.35,1)
        const ph=b.knucklePhase||0
        const lat=Math.sin(14.5*b.age+ph)+.55*Math.cos(23*b.age+ph*1.7)
        const vert=Math.cos(12.5*b.age+ph*.7)-(b.age>.28?.85:0)
        const kAccel=AERO_K*.24*v*v*env*dt
        b.vx+=px*lat*kAccel;b.vz+=pz*lat*kAccel;b.vy+=vert*kAccel*.85
        b.spin=lat*1.4
      }
    }
  }
  const spinDecay=Math.exp(-.22*dt)
  b.wx=(b.wx||0)*spinDecay;b.wy=(b.wy||0)*spinDecay;b.wz=(b.wz||0)*spinDecay
}
// Gravity, turf impact with spin-friction impulse, sliding-to-rolling transition, and grass rolling resistance.
function groundStep(b,dt){
  b.vy-=G*dt
  b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt
  if(b.y<=BALL_R){
    b.y=BALL_R
    if(b.vy<-.45){
      const vn=-b.vy,cor=.60
      const vcx=b.vx+BALL_R*b.wz,vcz=b.vz-BALL_R*b.wx
      const vc=Math.hypot(vcx,vcz)
      if(vc>1e-4){
        const j=Math.min(.4*vc,.42*(1+cor)*vn)
        const ux=vcx/vc,uz=vcz/vc
        b.vx-=j*ux;b.vz-=j*uz
        b.wz-=(1.5*j/BALL_R)*ux;b.wx+=(1.5*j/BALL_R)*uz
      }
      b.vy=vn*cor;b.wy*=.85;b.knuckle=false
    }else{
      b.vy=0
      const vcx=b.vx+BALL_R*b.wz,vcz=b.vz-BALL_R*b.wx
      const vc=Math.hypot(vcx,vcz)
      if(vc>.02){
        const slideJ=Math.min(.4*vc,.45*G*dt)
        const ux=vcx/vc,uz=vcz/vc
        b.vx-=slideJ*ux;b.vz-=slideJ*uz
        b.wz-=(1.5*slideJ/BALL_R)*ux;b.wx+=(1.5*slideJ/BALL_R)*uz
      }
      const hv=Math.hypot(b.vx,b.vz)
      if(hv>.001){
        const decel=(.14*G+.04*hv)*dt
        if(decel>=hv){b.vx=b.vz=b.wx=b.wz=0}
        else{
          const scale=(hv-decel)/hv
          b.vx*=scale;b.vz*=scale
          if(vc<=.06){b.wx=b.vz/BALL_R;b.wz=-b.vx/BALL_R}
        }
      }
      b.wy*=Math.exp(-3.5*dt)
      b.knuckle=false
    }
  }
  if(!b.knuckle)b.spin=-(b.wy||0)/SPIN_TO_RAD
}
// Sphere-cylinder collision helper for goalposts and crossbar.
function postCollide(m,b,cx,cy,cz){
  const dx=b.x-cx,dy=b.y-cy,dz=b.z-cz
  const d=Math.hypot(dx,dy,dz),minD=BALL_R+POST_R
  if(d>=minD||d<1e-5)return false
  const nx=dx/d,ny=dy/d,nz=dz/d
  b.x=cx+nx*minD;b.y=cy+ny*minD;b.z=cz+nz*minD
  const vn=b.vx*nx+b.vy*ny+b.vz*nz
  if(vn<0){
    const e=.78
    b.vx-=(1+e)*vn*nx;b.vy-=(1+e)*vn*ny;b.vz-=(1+e)*vn*nz
    b.wx*=.6;b.wy*=.6;b.wz*=.6;b.knuckle=false
    if(Math.abs(vn)>3&&m.phase==='play')emit(m,'Post',m.players[b.last]||m.players[0])
  }
  return true
}
function arenaCollide(m,b){
  // Goalposts and crossbar at both ends
  for(const s of [-1,1]){
    const gz=s*L
    if(Math.abs(b.z-gz)<BALL_R+POST_R+.2&&Math.abs(b.x)<GOAL+BALL_R+POST_R+.2&&b.y<BAR+BALL_R+POST_R+.2){
      for(const r of [-1,1])postCollide(m,b,r*GOAL,clamp(b.y,0,BAR),gz)
      postCollide(m,b,clamp(b.x,-GOAL,GOAL),BAR,gz)
    }
  }
  // Goal mouth detection & soft goal-net physics
  const inMouth=Math.abs(b.x)<GOAL-.05&&b.y<BAR-.05
  if(Math.abs(b.z)>=L&&(inMouth||b.inGoal)){
    if(m.phase==='play'&&!b.inGoal&&Math.abs(b.z)>=L+.04&&inMouth){
      const team=+(b.z>0),p=m.players[b.last]
      m.score[team]++;m.phase='goal';m.timer=2.15;m.scoring=team;b.inGoal=true
      if(p.team===team){p.goals++;gain(p,30)}
      emit(m,'Goal',p)
    }
    if(b.inGoal){
      const s=Math.sign(b.z||1),back=L+2-BALL_R
      if(Math.abs(b.z)>back){b.z=s*back;b.vz*=-.14;b.vx*=.45;b.vy*=.45;b.wx*=.3;b.wy*=.3;b.wz*=.3}
      if(Math.abs(b.x)>GOAL-BALL_R){b.x=Math.sign(b.x)*(GOAL-BALL_R);b.vx*=-.14;b.vz*=.45}
      if(b.y>BAR-BALL_R){b.y=BAR-BALL_R;b.vy*=-.14;b.vx*=.5;b.vz*=.5}
      return
    }
  }
  // Four diagonal corner boards
  const edge=Math.abs(b.x)+Math.abs(b.z)-(W+L-2.3)
  if(edge>0){
    const sx=Math.sign(b.x),sz=Math.sign(b.z)
    b.x-=sx*edge/2;b.z-=sz*edge/2
    const dot=b.vx*sx+b.vz*sz
    if(dot>0){b.vx-=.84*dot*sx;b.vz-=.84*dot*sz;b.wy*=.75;b.knuckle=false}
  }
  // Side boards
  if(Math.abs(b.x)>W-BALL_R){
    b.x=Math.sign(b.x)*(W-BALL_R);b.vx*=-.68;b.wy*=.75;b.knuckle=false
  }
  // End boards outside goal mouth
  if(Math.abs(b.z)>L-BALL_R&&!inMouth){
    b.z=Math.sign(b.z)*(L-BALL_R);b.vz*=-.68;b.wy*=.75;b.knuckle=false
  }
}
function startFreeKick(m,victim){
  const s=sign(victim)
  const bx=clamp(victim.x,-W+3,W-3),bz=clamp(victim.z,-L+9,L-9)
  const goalZ=-s*L
  const dx=-bx,dz=goalZ-bz,d=Math.max(1,Math.hypot(dx,dz))
  const gx=dx/d,gz=dz/d
  m.phase='freekick';m.timer=5.0;m.fkKicker=victim.i;m.fkTeam=victim.team
  for(const p of m.players){
    p.wall=false;p.wallJumped=false;p.ragdoll=0;p.rx=0;p.rz=0;p.vx=p.vz=p.vy=0;p.y=0;p.dash=0
  }
  Object.assign(m.ball,{x:bx,z:bz,y:BALL_R,vx:0,vy:0,vz:0,wx:0,wy:0,wz:0,owner:-1,last:victim.i,lock:0,spin:0,knuckle:false,shot:false,inGoal:false})
  Object.assign(victim,{x:clamp(bx-gx*1.12,-W+1,W-1),z:clamp(bz-gz*1.12,-L+1,L-1),yaw:face(gx,gz)})
  const defs=m.players.filter(q=>q.team!==victim.team&&!q.keeper).slice(0,3)
  placeWall(m,bx,bz,victim.team,defs)
  const gk=m.players.find(q=>q.keeper&&q.team!==victim.team)
  if(gk)Object.assign(gk,{x:Math.sign(bx||1)*1.1,z:goalZ+s*1.45,yaw:face(bx-gk.x,bz-gk.z)})
  // Keep other outfielders clear of the free-kick spot
  for(const q of m.players){
    if(q===victim||q.wall||q.keeper)continue
    const dd=distance(q,m.ball)
    if(dd<9){
      const ang=Math.atan2(q.x-bx,q.z-bz)
      q.x=clamp(bx+Math.sin(ang)*9.5,-W+1,W-1);q.z=clamp(bz+Math.cos(ang)*9.5,-L+2,L-2)
    }
  }
  emit(m,'Free kick',victim)
}
function knockdown(m,victim,hitter,dirX,dirZ,impact){
  victim.ragdoll=clamp(.85+impact*.04,.9,1.35)
  victim.cdTackle=victim.ragdoll+.65
  const launch=clamp(impact*.85,5.5,11.5)
  victim.vx=dirX*launch;victim.vz=dirZ*launch
  victim.vy=clamp(2.4+impact*.22,2.5,4.8)
  victim.rvx=dirZ*7.5+(Math.random()-.5)*3
  victim.rvz=-dirX*7.5+(Math.random()-.5)*3
  victim.dash=victim.pull=victim.air=victim.charge=victim.buffer=0
  victim.holding=false
  // Clean slide tackle that won the ball first is NEVER a foul!
  const cleanBallFirst=hitter.wonBall&&hitter.slide>0
  // Off-the-ball reckless tackle in the attacking half awards a Free Kick!
  if(!cleanBallFirst&&!m.practice&&m.phase==='play'&&distance(victim,m.ball)>2.35&&victim.z*sign(victim)<6){
    startFreeKick(m,victim)
    return
  }
  emit(m,'Tackle',hitter)
}
function ballStep(m,dt){
  const b=m.ball,owner=m.players[b.owner]
  if(!owner&&m.phase==='play'){
    for(const p of m.players){
      if(p.ragdoll>0||!p.air||distance(p,b)>1.65)continue
      const header=p.attempt===1
      const height=b.y-p.y
      if(header?(height<1.25||height>2.32):(height<.22||height>1.45))continue
      if((b.x-p.x)*Math.sin(p.yaw)-(b.z-p.z)*Math.cos(p.yaw)<-.35)continue
      const y=b.y
      kick(m,p,header?'Header':'Volley',header ? .58 : 1)
      b.y=y;p.air=0;return
    }
  }
  // Only a goalkeeper catching the ball holds it briefly in their hands.
  if(owner&&owner.keeper&&m.phase==='play'){
    owner.held+=dt
    const sin=Math.sin(owner.yaw),cos=Math.cos(owner.yaw)
    b.x=clamp(owner.x+sin*.53,-W+BALL_R,W-BALL_R)
    b.z=clamp(owner.z-cos*.53,-L+BALL_R,L-BALL_R)
    b.y=1.23+owner.y*.35
    b.vx=owner.vx;b.vz=owner.vz;b.vy=0;b.wx=b.wy=b.wz=b.spin=0
    return
  }
  b.lock=Math.max(0,b.lock-dt)
  b.slideLock=Math.max(0,(b.slideLock||0)-dt)
  b.age=(b.age||0)+dt
  // Substep fast free-flight motion so high-speed shots never tunnel past posts, crossbar or turf.
  const sub=Math.hypot(b.vx,b.vy,b.vz)>10?3:1,sdt=dt/sub
  for(let k=0;k<sub;k++){
    aeroStep(b,sdt)
    groundStep(b,sdt)
    arenaCollide(m,b)
  }
  if(m.phase!=='play')return
  const speed=Math.hypot(b.vx,b.vy,b.vz)
  // 1) Check goalkeepers and high-speed defender blocks first.
  for(const p of m.players){
    if(p.ragdoll>0||p.air||b.lock&&p.i===b.last||p.y>b.y+.25)continue
    if(p.keeper){
      const radius=p.dive?1.44:1.04
      if(distance(p,b)<radius&&b.y<p.y+2.15){
        const lateral=Math.abs(p.x-b.x)
        // Hard wide/diving/high shots are parried outward instead of cleanly caught.
        if(speed>21&&(p.dive>0||lateral>.65||b.y>1.75)){
          const outDir=-Math.sign(b.vz||-sign(p))
          b.vz=outDir*(3.5+speed*.30)
          b.vx=Math.sign(b.x-p.x||1)*(3.5+speed*.22)
          b.vy=2.2+Math.min(2.8,speed*.08)
          b.wx=(Math.random()-.5)*14;b.wy=(Math.random()-.5)*18;b.wz=(Math.random()-.5)*14
          b.knuckle=false;b.shot=false;b.lock=.22;b.last=p.i;b.target=null
          p.dive=Math.max(p.dive,.34);gain(p,6);emit(m,'Save',p)
          return
        }
        take(m,p);return
      }
      continue
    }
    const d=distance(p,b)
    if(d<.82&&b.y<p.y+1.68&&speed>24&&b.target!==p.i&&m.players[b.last]?.team!==p.team){
      const dx=b.x-p.x,dz=b.z-p.z,dist=Math.max(.001,d),nx=dx/dist,nz=dz/dist
      b.x=clamp(p.x+nx*.72,-W+BALL_R,W-BALL_R);b.z=clamp(p.z+nz*.72,-L+BALL_R,L-BALL_R)
      b.vx=nx*(speed*.38)+p.vx*.5
      b.vz=nz*(speed*.38)+p.vz*.5
      b.vy=Math.max(1.2,b.vy*.35+1.4)
      b.wx=(Math.random()-.5)*12;b.wy=(Math.random()-.5)*14;b.wz=(Math.random()-.5)*12
      b.knuckle=false;b.shot=false;b.lock=.16;b.last=p.i;b.target=null
      emit(m,'Block',p);return
    }
  }
  // 2) Control circle around the closest upright outfielder:
  //    Active dribbler gets a shielding advantage so opponents cannot passively vacuum the ball away
  //    without executing a tackle or getting directly onto the ball (< 0.72 m).
  const activeDribbler=m.players[b.last]
  const shielding=activeDribbler&&!activeDribbler.keeper&&activeDribbler.ragdoll===0&&distance(activeDribbler,b)<CONTROL_R&&b.y<activeDribbler.y+1.25&&!b.shot
  let controller=null,bestScore=Infinity
  for(const p of m.players){
    if(p.keeper||p.ragdoll>0||p.air||b.lock&&p.i===b.last||p.y>b.y+.25)continue
    if(b.slideLock>0&&m.players[b.last]?.team!==p.team)continue
    if(b.y>=p.y+1.25)continue
    const d=distance(p,b)
    // Opponents cannot steal passively from the outer edge of an active dribbler's control circle.
    if(shielding&&p.team!==activeDribbler.team&&d>.72)continue
    const reach=b.target===p.i?CONTROL_R+.25:CONTROL_R
    const score=d-(p===activeDribbler?.25:0)-Math.hypot(p.vx,p.vz)*.04
    if(d<reach&&score<bestScore){bestScore=score;controller=p}
  }
  if(controller){
    const p=controller
    // Don't accidentally dribble-push a stationary/slow ball while winding up or executing a run-up strike!
    const windingUp=(p.holding||p.buffer>0)&&Math.hypot(b.vx,b.vz)<3.5
    const relSpd=Math.hypot(b.vx-p.vx,b.vz-p.vz)
    // Only trap/control balls at controllable pace (or targeted passes); rockets bounce off body.
    if(!windingUp&&(relSpd<15||b.target===p.i)){
      if(b.target===p.i&&m.players[b.last]?.team===p.team)p.from=b.last
      const sin=Math.sin(p.yaw),cos=Math.cos(p.yaw)
      const pSpeed=Math.hypot(p.vx,p.vz)
      // Dribble pocket inside the control circle, kept slightly away from walls so corners are always retrievable.
      const pocket=clamp(.88+pSpeed*.05,.88,1.18)
      let tx=p.x+sin*pocket,tz=p.z-cos*pocket
      tx=clamp(tx,-W+BALL_R+.18,W-BALL_R-.18)
      tz=clamp(tz,-L+BALL_R+.18,L-BALL_R-.18)
      const corner=Math.abs(tx)+Math.abs(tz)-(W+L-2.65)
      if(corner>0){tx-=Math.sign(tx)*corner/2;tz-=Math.sign(tz)*corner/2}
      // Velocity-matched free-body dribble: ball rolls physically at your stride pace
      // without outrunning you during fast Shift-sprint or Dash bursts!
      const sprintCap=(p.run||p.dash)?Math.max(pSpeed,9.6)*(p.boost?1.18:1):pSpeed+1.8
      const ex=tx-b.x,ez=tz-b.z
      const corrX=clamp(ex*8.5,-3.2,3.2),corrZ=clamp(ez*8.5,-3.2,3.2)
      let dvx=p.vx+corrX,dvz=p.vz+corrZ
      const dSpd=Math.hypot(dvx,dvz)
      // Cap target ball speed during Dash/Sprint so the ball stays right at the front of your stride instead of escaping!
      const maxSpd=p.dash?Math.min(dSpd,10.2*(p.boost?1.15:1)):Math.min(dSpd,sprintCap+1.1)
      if(dSpd>maxSpd&&dSpd>.001){dvx=dvx/dSpd*maxSpd;dvz=dvz/dSpd*maxSpd}
      let ax=(dvx-b.vx)*18,az=(dvz-b.vz)*18
      const amag=Math.hypot(ax,az),maxA=74
      if(amag>maxA){ax=ax/amag*maxA;az=az/amag*maxA}
      b.vx+=ax*dt;b.vz+=az*dt
      // Keep ball outside player's torso center so it stays at foot level, never inside the player.
      const d=distance(p,b)
      if(d<.52&&d>.001){
        const nx=(b.x-p.x)/d,nz=(b.z-p.z)/d
        b.x=clamp(p.x+nx*.52,-W+BALL_R,W-BALL_R);b.z=clamp(p.z+nz*.52,-L+BALL_R,L-BALL_R)
      }
      if(b.y>BALL_R+.12)b.vy=Math.min(1.2,b.vy*.75)
      if(b.y<=BALL_R+.03){b.wx=b.vz/BALL_R;b.wz=-b.vx/BALL_R;b.wy*=.85}
      b.spin=-b.wy/SPIN_TO_RAD
      b.knuckle=false;b.shot=false;b.target=null;b.last=p.i
      p.calling=0;p.touch+=dt*(4+pSpeed);gain(p,dt*6)
    }
  }
}
export function step(m,inputs,dt=STEP){
  if(m.phase==='lobby'||m.phase==='end')return
  m.clock+=dt
  if(m.practice){
    const b=m.ball
    if(m.phase==='goal'&&m.timer<=1.15||b.owner===1&&m.players[1].held>.65){
      resetPractice(m);return
    }
  }
  if(m.phase!=='play'&&m.phase!=='freekick'){
    // Let the ball finish travelling into the back of the net and settling during goal celebration.
    if(m.phase==='goal')ballStep(m,dt)
    m.timer-=dt
    if(m.timer>0)return
    if(m.phase==='goal')reset(m,1-m.scoring)
    m.phase='play'
  }
  if(m.phase==='freekick'){
    m.timer=Math.max(0,m.timer-dt)
    if(m.timer<=0){m.phase='play'}
  }
  if(!m.practice)m.time=Math.max(0,m.time-dt)
  if(!m.time){m.phase='end';return}
  if(m.marks){
    for(const t of [0,1]){
      if(m.marks[t]){
        m.marks[t].timer-=dt
        if(m.marks[t].timer<=0)m.marks[t]=null
      }
    }
  }
  const chasers=[0,1].map(t=>m.players.filter(p=>p.team===t&&p.bot&&!p.keeper&&p.ragdoll===0)
    .sort((a,b)=>distance(a,m.ball)-distance(b,m.ball))[0]?.i)
  // Identify closest upright outfielder near the free ball (for AI tactical shape, NOT attachment).
  let carrier=m.players[m.ball.owner]||null
  if(!carrier){
    let bestD=2.35
    for(const p of m.players){
      if(p.keeper||p.ragdoll>0)continue
      const d=distance(p,m.ball)
      if(d<bestD){bestD=d;carrier=p}
    }
  }
  // Pick the closest available AI teammate on each team to sprint to that team's F marker.
  // Clear the marker as soon as a teammate reaches the region so they continue playing normally!
  const markedRunner=[0,1].map(t=>{
    const mk=m.marks?.[t]
    if(!mk)return undefined
    const runner=m.players.filter(p=>p.team===t&&p.bot&&!p.keeper&&p!==carrier&&p.ragdoll===0)
      .sort((a,b)=>distance(a,mk)-distance(b,mk))[0]
    if(!runner||distance(runner,mk)<2.4){
      m.marks[t]=null
      return undefined
    }
    return runner.i
  })
  for(const p of m.players){
    if(p!==carrier&&!p.keeper)p.held=0
    if(!p.bot&&inputs[p.i]?.c&&!canKick(m,p)&&!m.practice)p.calling=2
  }
  for(const p of m.players){
    const wasSliding=p.slide>0
    for(const key of ['buffer','air','pull','cdPull','dash','calling','boost','kick','dive','cdQ','cdE','cdDash','cdCurve','cdKnuckle','ragdoll','cdTackle','tackle','slide','getup','cdSlide'])p[key]=Math.max(0,p[key]-dt)
    // When a slide tackle finishes, enter a 0.65 s stand-up recovery phase before full movement resumes.
    if(wasSliding&&p.slide===0&&p.ragdoll===0)p.getup=.65
    gain(p,dt*1.65)
    if(p.ragdoll>0){
      // Ragdoll physics: airborne arc, turf bounce, sliding friction, and tumble rotation!
      p.x+=p.vx*dt;p.z+=p.vz*dt
      p.vy-=G*dt;p.y+=p.vy*dt
      if(p.y<=0){
        p.y=0
        if(p.vy<-1.2){
          p.vy=-p.vy*.38
          p.vx*=.76;p.vz*=.76
          p.rvx+=p.vz*.45;p.rvz-=p.vx*.45
        }else{
          p.vy=0
          const hv=Math.hypot(p.vx,p.vz)
          const decel=Math.min(hv,7.2*dt)
          if(hv>.001){p.vx*=(hv-decel)/hv;p.vz*=(hv-decel)/hv}
        }
      }
      p.rx+=p.rvx*dt;p.rz+=p.rvz*dt
      const damp=Math.exp(-3.4*dt)
      p.rvx*=damp;p.rvz*=damp
      if(p.ragdoll<.28){const rec=Math.exp(-10*dt);p.rx*=rec;p.rz*=rec}
      continue
    }
    p.rx=0;p.rz=0;p.rvx=0;p.rvz=0
    const v=p.bot?ai(m,p,dt,chasers,carrier,markedRunner):human(m,p,inputs[p.i]||{},dt)
    // During a match free kick, keep non-kickers from encroaching on the ball.
    const fkFreeze=m.phase==='freekick'&&p.i!==m.fkKicker
    const rush=fkFreeze||p.getup>0?0:p.slide?12.2*(p.slide/.38*.65+.35):p.dash?14.5:0
    const vxT=fkFreeze?0:p.getup>0?v[0]*.2:rush?p.dx*rush:v[0]
    const vzT=fkFreeze?0:p.getup>0?v[1]*.2:rush?p.dz*rush:v[1]
    const dx=vxT-p.vx,dz=vzT-p.vz
    const accel=rush?105:p.getup>0?18:p.bot?(p.keeper?52:20):p.pull?58:44
    const amount=Math.min(1,accel*dt/Math.max(.001,Math.hypot(dx,dz)))
    p.vx+=dx*amount;p.vz+=dz*amount
    p.x+=p.vx*dt;p.z+=p.vz*dt
    p.vy-=G*dt;p.y=Math.max(0,p.y+p.vy*dt);if(!p.y)p.vy=0
  }
  // Slide Tackle hit detection (only slide tackles allowed):
  // Sweeps the ball cleanly first (preventing fouls!), then ragdolls opponents on contact.
  for(const p of m.players){
    if(p.slide<=0||p.ragdoll>0)continue
    if(!p.wonBall&&m.phase==='play'&&m.ball.owner<0&&distance(p,m.ball)<1.65&&m.ball.y<p.y+1.15){
      p.wonBall=true
      // Slide sweeps ball cleanly past the dribbler's legs.
      const rx=-p.dz,rz=p.dx,side=Math.sign((m.ball.x-p.x)*rx+(m.ball.z-p.z)*rz)||1
      const sx=p.dx*.78+rx*side*.62,sz=p.dz*.78+rz*side*.62
      m.ball.vx=sx*8.6;m.ball.vz=sz*8.6;m.ball.vy=.7
      m.ball.wx=m.ball.vz/BALL_R;m.ball.wz=-m.ball.vx/BALL_R
      m.ball.last=p.i;m.ball.target=null;m.ball.knuckle=false;m.ball.shot=false;m.ball.lock=.12;m.ball.slideLock=.30
      emit(m,'Slide',p)
    }
    if(p.tackleHit)continue
    for(const q of m.players){
      if(q.team===p.team||q.keeper||q.ragdoll>0||q.cdTackle>0)continue
      if(distance(p,q)<1.35){
        p.tackleHit=true
        const dx=q.x-p.x,dz=q.z-p.z,d=Math.max(.001,Math.hypot(dx,dz))
        knockdown(m,q,p,dx/d,dz/d,7.8)
        break
      }
    }
  }
  // Physical player-player collisions: gentle shoulder-to-shoulder body separation (no accidental ragdoll on bumps/jumps).
  for(const p of m.players){
    for(const q of m.players){
      if(p.i>=q.i)continue
      const d=distance(p,q)
      if(d>0&&d<.92){
        const nx=(p.x-q.x)/d,nz=(p.z-q.z)/d
        const push=(.92-d)*.5
        p.x+=nx*push;p.z+=nz*push;q.x-=nx*push;q.z-=nz*push
        const relVn=(p.vx-q.vx)*nx+(p.vz-q.vz)*nz
        if(relVn<0){
          const imp=.65*(-relVn)
          p.vx+=nx*imp;p.vz+=nz*imp
          q.vx-=nx*imp;q.vz-=nz*imp
        }
      }
    }
    p.x=clamp(p.x,-W+.45,W-.45);p.z=clamp(p.z,-L+.45,L-.45)
    const edge=Math.max(0,Math.abs(p.x)+Math.abs(p.z)-(W+L-2.65))
    p.x-=Math.sign(p.x)*edge/2;p.z-=Math.sign(p.z)*edge/2
  }
  if(m.phase!=='freekick')ballStep(m,dt)
}
export const taps=['jump','back','air','dash','e','c','q','x','pass','release','tackle','slide','mark']
export function clearTaps(a){for(const k of taps)a[k]=false}
