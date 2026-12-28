import {clamp,W,L,GOAL,spots,curveSpin,canKick,tackleTarget} from './match.js'
import {roster} from './character.js'
import {football} from './ball.js'
import {arena} from './arena.js'
import * as T from 'three'
const scene=new T.Scene()
const camera=new T.PerspectiveCamera(76,1,.055,145)
const spinAxis=new T.Vector3(),spinQuat=new T.Quaternion()
const updateShadows=arena(scene)
let renderer,players,mesh
const startAssets=Promise.resolve().then(()=>{
  players=roster(scene);mesh=football(scene)
})
export function prepare(){
  if(renderer)return
  const el=document.createElement('canvas')
  el.id='world';document.body.prepend(el)
  el.addEventListener('webglcontextlost',e=>{e.preventDefault()})
  renderer=new T.WebGLRenderer({canvas:el,alpha:false,antialias:false,powerPreference:'high-performance'})
  startAssets.then(()=>renderer.compile(scene,camera))
}
const mapScale=79/L
const TAU=2*Math.PI,blue='#1deaff',orange='#ff3e38',white='#f6ffff',night='#04132bdb',teams=[blue,orange]
const sin=Math.sin,cos=Math.cos,abs=Math.abs
let c,w,h,f,eye,cy,sy,cp,sp,me,zoom=1,crouch=0,ui,last=0,fps=60,ratio=.9,count=0,windowStart=0
let bannerSeq=-1,bannerText='',bannerCol=blue,bannerUntil=0
const trail=[]
const mix=(v,t,n)=>v+(t-v)*n
function interp(p,q,n){
  if(!q)return p
  const v={...p,x:mix(q.x,p.x,n),y:mix(q.y,p.y,n),z:mix(q.z,p.z,n)}
  if(p.touch!=null){
    for(const key of ['v','vx','vz','kick','dive','dash','ragdoll','rx','rz','tackle','slide','getup'])v[key]=mix(q[key]||0,p[key]||0,n)
    const angle=p.yaw-q.yaw
    v.yaw=q.yaw+Math.atan2(sin(angle),cos(angle))*n
    v.touch=mix(q.touch,p.touch,n)
    v.pull=mix(q.pull,p.pull,n)
    v.charge=mix(q.charge,p.charge,n)
  }
  return v
}
function polygon(color,...points){
  c.fillStyle=color;c.beginPath()
  for(const p of points)c.lineTo(p[0],p[1])
  c.closePath();c.fill()
}
function rect(x,y,width,height,color){c.fillStyle=color;c.fillRect(x,y,width,height)}
function ellipse(x,y,rx,ry,color){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fill()
}
function line(x,y,X,Y,color,width=1){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()
}
function label(str,x,y,size,color=white,align='center',bold=true){
  c.fillStyle=color;c.textAlign=align;c.font=(bold?'italic 800 ':'600 ')+size+'px "Barlow Condensed"'
  c.fillText(str,x,y)
}
function view(x,y,z){
  const dx=x-me.x,dz=z-me.z,dy=eye-y,d=dx*sy-dz*cy
  return [dx*cy+dz*sy,dy*cp-d*sp,d*cp+dy*sp]
}
function screen([x,y,z]){
  const s=f/z
  return [w*.5+x*s,h*.5+y*s,s,z]
}
function project(x,y,z){return screen(view(x,y,z))}
function hud(m,ps,b,a,config,ping,t){
  c.save();c.scale(ui,ui)
  const W=w/ui,H=h/ui,x=W/2,y=H/2,color=teams[me.team]
  const own=b.owner===me.i||canKick(m,me),tm=Math.ceil(m.time)
  if(me.dash||me.boost||me.pull){
    for(let i=0;i<46;i++){
      const r=i*2.4,u=cos(r)*x*1.3,v=sin(r)*y*1.3,k=.76+.16*cos(t*.02+i*59)
      polygon(color+'49',[x+u,y+v],[x+u+6,y+v+10],[x+u*k,y+v*k])
    }
  }
  if(m.practice){
    polygon(night,[x-178,16],[x+178,16],[x+164,65],[x-192,65])
    label('PRACTICE',x-115,48,23,blue)
    label(spots[m.spot].name.toUpperCase(),x,48,23,white)
    label(m.score[0]+(m.score[0]===1?' GOAL':' GOALS'),x+112,48,21,white)
    rect(25,22,196,156,night)
    rect(25,22,3,156,blue)
    for(const [i,[key,text]] of [['R','Reset ball'],['V','Next position'],['G','Keeper '+(m.withKeeper?'ON':'OFF')],['F','Mark spot']].entries()){
      const Y=50+31*i
      label(key,47,Y,18,blue)
      label(text.toUpperCase(),69,Y,17,white,'left',false)
    }
    label(m.attempts+(m.attempts===1?' SHOT':' SHOTS'),42,167,14,blue,'left',false)
  }else{
  // Team colours stay fixed across the score bar and the overhead map.
  polygon(night,[x-195,16],[x+195,16],[x+179,66],[x-179,66])
  for(const s of [-1,1]){
    const team=+(s>0)
    polygon(teams[team],[x+s*45,16],[x+s*104,16],[x+s*91,66],[x+s*45,66])
    label(m.score[team],x+s*70,55,38,'#05132c')
    label(team?'RED':'BLUE',x+s*141,48,22,teams[team])
    if(team===me.team)rect(x+s*140-34,60,68,2,white)
  }
  label(Math.floor(tm/60)+':'+String(tm%60).padStart(2,'0'),x,52,31,tm<=15?'#ff7342':white,'center',false)
  // Radar rotates with the player's team, arrow points along camera yaw.
  c.save();c.translate(86,111)
  const side=me.team?-1:1
  rect(-60,-88,120,176,night)
  c.strokeStyle='#7897bb';c.lineWidth=1;c.strokeRect(-51,-79,102,158)
  c.beginPath();c.arc(0,0,5*mapScale,0,TAU);c.stroke()
  line(-51,0,51,0,'#7897bb')
  for(const s of [-1,1])rect(-GOAL*mapScale,78*s-2,2*GOAL*mapScale,4,teams[+(s*side<0)])
  for(const p of ps){
    const px=p.x*mapScale*side,py=p.z*mapScale*side
    if(p.i===me.i){
      c.save();c.translate(px,py);c.rotate(a.yaw+Math.PI*me.team)
      polygon(white,[0,-9],[6,6],[0,3],[-6,6]);c.restore()
    }else ellipse(px,py,3.8,3.8,teams[p.team])
  }
  const myMark=m.marks?.[me.team]
  if(myMark){
    const mx=myMark.x*mapScale*side,my=myMark.z*mapScale*side
    c.strokeStyle='#7dffb3';c.lineWidth=1.8;c.beginPath();c.arc(mx,my,5.5,0,TAU);c.stroke()
  }
  ellipse(b.x*mapScale*side,b.z*mapScale*side,3.5,3.5,'#ffff79')
  c.restore()
  }
  if(config.stats)label(fps+' FPS    '+ping+' MS',W-23,33,18,white,'right')
  label('ESC   /   MENU',W-23,config.stats?57:35,16,white,'right',false)
  // Ability cooldowns
  const base=H-86
  rect(25,base,285,64,night)
  const skills=[['Q','STEP',me.cdQ],['E','FLICK',me.cdE],['C',me.calling?'CALLED':'CALL',0],['X',me.boost?'RUSH':Math.floor(me.energy)+'%',me.boost]]
  if(m.practice)skills.splice(2,1)
  skills.forEach(([key,name,cd],i)=>{
    const X=25+(i+.5)*285/skills.length,col=cd||key==='X' &&me.energy<100?'#a5b6ca':color
    label(cd?cd.toFixed(1):key,X,base+28,24,col)
    label(name,X,base+50,15,white,'center',false)
    rect(X-29,base,58*(key==='X'?me.energy/100:1),3,col)
  })
  rect(25,base-40,285,34,night)
  label('STAMINA',36,base-18,15,white,'left')
  rect(99,base-27,139,8,'#50617a');rect(99,base-27,139*me.stamina/100,8,me.stamina<22?orange:color)
  label(me.cdDash?me.cdDash.toFixed(1)+'s':'DASH',298,base-18,15,me.cdDash?'#aebfd6':white,'right')
  const style=['DRIVE','CURVE','KNUCKLE','FREE KICK'][a.style]||'DRIVE',cool=[0,me.cdCurve,me.cdKnuckle,0][a.style]||0
  rect(W-260,base,235,64,night);rect(W-260,base,4,64,color)
  label('‹  '+style+'  ›',W-239,base+31,27,cool?'#abb2c2':white,'left')
  label(cool?'DRIVE  ·  '+cool.toFixed(1)+'s':'SCROLL TO SWITCH',W-239,base+51,14,color,'left',false)
  label(String(a.style+1).padStart(2,'0'),W-41,base+46,40,color,'right')
  const tTarget=tackleTarget(m,{...me,yaw:a.yaw})
  if(tTarget&&!a.shoot){
    // On-screen Slide Tackle button prompt (only sliding tackles allowed!)
    polygon('#04132be8',[x-112,y+44],[x+112,y+44],[x+102,y+86],[x-122,y+86])
    rect(x-112,y+44,224,3,'#1deaff')
    label('LMB  ·  SLIDE TACKLE',x,y+73,21,'#1deaff')
    const [tx,ty,,td]=project(tTarget.x,tTarget.y+1.1,tTarget.z)
    if(td>.4&&tx>=0&&tx<=w&&ty>=0&&ty<=h){
      const X=tx/ui,Y=ty/ui
      c.strokeStyle='#1deaff';c.lineWidth=2.5;c.beginPath();c.arc(X,Y,20,0,TAU);c.stroke()
    }
  }
  if(own&&!tTarget){
    rect(W-260,base-37,235,31,night)
    label(m.practice?'HOLD LMB TO SHOOT':'LMB   SHOOT      /      RMB   PASS',W-142,base-15,16,white)
  }
  if(b.owner!==me.i){
    const [bx,by,,d]=project(b.x,b.y,b.z)
    if(d<.1||bx<0||bx>w||by<0||by>h){
      const angle=Math.atan2(b.x-me.x,me.z-b.z)-a.yaw
      const dx=sin(angle),dy=-cos(angle)
      const X=x+dx*141,Y=y+dy*107
      c.save();c.translate(X,Y);c.rotate(angle)
      polygon('#fff681',[0,-15],[-10,5],[0,1],[10,5]);c.restore()
      rect(X-33,Y+10,66,22,night);label('R   BALL',X,Y+26,15,'#fff681')
    }else if(d>3){
      const X=bx/ui,Y=by/ui,r=Math.max(11,5+f*.25/d/ui)
      c.strokeStyle='#fff879';c.lineWidth=2;c.beginPath();c.arc(X,Y,r,0,TAU);c.stroke()
    }
  }
  for(const s of [-1,1]){
    line(x+s*4,y,x+s*11,y,'#07152e',4);line(x,y+s*4,x,y+s*11,'#07152e',4)
    line(x+s*4,y,x+s*11,y,white,2);line(x,y+s*4,x,y+s*11,white,2)
  }
  if(own){
    const p=project(b.x,b.y,b.z)
    if(p[3]<.12||p[1]>h){
      polygon(color,[x-9,H-32],[x+9,H-32],[x,H-21])
      rect(x-47,H-58,94,23,night)
      label('POSSESSION',x,H-41,15,color)
    }
  }
  if(a.shoot&&!me.ragdoll){
    rect(x-82,y+28,164,14,night);rect(x-79,y+31,158*me.charge,8,me.charge>.9?'#ffdb54':color)
    if(a.style===1&&!cool){
      const delta=a.yaw-a.origin
      const spin=curveSpin(me.charge,Math.atan2(sin(delta),cos(delta)),me.v,a.r)
      rect(x-82,y+46,164,25,night);rect(x,y+48,spin*34,3,color)
      label((spin<0?'◀  ':'')+'SPIN '+Math.round(abs(spin)*100/2.232)+'%'+(spin>0?'  ▶':''),x,y+66,15)
    }
  }
  const airControl=b.owner<0&&b.last===me.i&&b.y>.31&&b.age<2&&Math.hypot(b.vx,b.vz)>4&&!me.ragdoll
  const runUp=me.buffer>0&&!me.ragdoll&&!own
  if(t-a.changed<850||me.air||me.pull||me.ragdoll>0||airControl||runUp){
    const text=me.ragdoll>0?'TACKLED!':me.pull?'DRAG BACK':me.air?(me.attempt===1?'HEADER':'VOLLEY'):runUp?'RUN-UP STRIKE':airControl?'STEER  ·  '+style:style
    const bw=airControl||runUp?176:116
    rect(x-bw/2,y-60,bw,29,night);label(text,x,y-39,19,me.ragdoll>0?orange:runUp?'#ffdb54':color)
  }
  // Crisp broadcast-style event callout banner for saves, posts, blocks, clean slides, and free kicks.
  if(m.event&&m.seq!==bannerSeq){
    bannerSeq=m.seq
    const ev=m.event.name,who=ps[m.event.i]?.name?.toUpperCase()||''
    const map={Post:['OFF THE WOODWORK!','#ffdb54'],Save:['SAVE  ·  '+who,'#1deaff'],Block:['BLOCKED  ·  '+who,'#ff8c42'],Slide:['CLEAN SLIDE  ·  '+who,'#7dffb3'],'Free kick':['FREE KICK  ·  '+who,'#ffdb54']}
    if(map[ev]){bannerText=map[ev][0];bannerCol=map[ev][1];bannerUntil=t+1350}
  }
  if(t<bannerUntil&&m.phase==='play'){
    const bw=Math.max(190,bannerText.length*11+36)
    polygon(night,[x-bw/2,76],[x+bw/2,76],[x+bw/2-10,108],[x-bw/2-10,108])
    rect(x-bw/2,76,bw,2.5,bannerCol)
    label(bannerText,x,99,19,bannerCol)
  }
  if(m.phase==='kickoff'){
    rect(x-99,87,198,40,night)
    label('KICKOFF   /   '+Math.ceil(m.timer),x,116,26,color)
  }
  const showFK=m.phase==='freekick'||m.practice&&m.freeKick&&!b.shot||a.style===3&&!b.shot
  if(showFK){
    rect(x-112,87,224,38,night)
    label(m.phase==='freekick'?'FREE KICK   /   '+Math.ceil(m.timer):'FREE KICK   /   STRIKE POINT',x,114,22,color)
  }
  // Interactive Ball Contact-Point Selector widget (works standing OR running whenever Alt held, custom point set, or Free Kick active!)
  const hasCustomPoint=Math.hypot(a.cx||0,a.cy||0)>.04
  const showWidget=(showFK&&(m.practice||a.style===3||m.fkKicker===me.i))||a.alt||hasCustomPoint
  if(showWidget&&!me.ragdoll){
      const bx=W-142,by=H-225,R=52
      rect(bx-88,by-78,176,162,night);rect(bx-88,by-78,176,3,color)
      label('STRIKE POINT',bx,by-58,15,color)
      // Football diagram
      ellipse(bx,by,R,R,'#edf4fb')
      c.strokeStyle='#15243b';c.lineWidth=2;c.beginPath();c.arc(bx,by,R,0,TAU);c.stroke()
      line(bx-R+6,by,bx+R-6,by,'#9bb0c988',1);line(bx,by-R+6,bx,by+R-6,'#9bb0c988',1)
      // Center pentagon seam motif
      c.strokeStyle='#2a3f5c44';c.lineWidth=1.5;c.beginPath();c.arc(bx,by,R*.42,0,TAU);c.stroke()
      // Contact reticle dot (cx right, cy up)
      const cx=clamp(a.cx||0,-1,1),cy=clamp(a.cy||0,-1,1)
      const px=bx+cx*R*.88,py=by-cy*R*.88
      ellipse(px,py,9,9,'#ff4b3e55')
      ellipse(px,py,5,5,'#ff3b30')
      c.strokeStyle='#ffffff';c.lineWidth=1.8;c.beginPath();c.arc(px,py,6.5,0,TAU);c.stroke()
      // Live physics label
      const hTxt=cx<-.18?'CURL ▶':cx>.18?'◀ CURL':''
      const vTxt=cy>.18?'TOP DIP':cy<-.18?'BACK LOFT':''
      const tag=hTxt&&vTxt?hTxt+' · '+vTxt:hTxt||vTxt||'KNUCKLE / DRIVE'
      label(tag,bx,by+69,14,'#ffdb54')
      label('HOLD ALT + MOUSE',bx,by+81,11,'#9fb5cf','center',false)
  }
  if(m.phase==='goal'){
    const hue=teams[m.scoring],u=2.15-m.timer
    for(let i=0;i<90;i++){
      const r=i*2.4,R=(u*1.8+.03)*(1.2+.6*sin(i*33))
      const X=cos(r)*x*R,Y=sin(r)*y*R
      polygon(i%4?hue+'aa':white,[x+X,y+Y],[x+X+12,y+Y-16],[x+X*.74,y+Y*.74])
    }
    polygon(night,[x-230,y-84],[x+230,y-84],[x+204,y+69],[x-256,y+69])
    label('GOAL!',x,y+12,106,hue)
    label(ps[b.last].name.toUpperCase()+(ps[b.last].team!==m.scoring?'  (OWN GOAL)':''),x,y+49,25)
  }
  if(a.board&&!m.practice){
    rect(x-315,y-159,630,316,'#04132bf5')
    for(let i=0;i<2;i++){
      const X=x-285+300*i
      label(i?'RED':'BLUE',X,y-102,34,teams[i],'left')
      ps.filter(p=>p.team===i).forEach((p,j)=>{
        label(p.name+(p.i===me.i?' (You)':p.keeper?' (GK)':p.bot?' (AI)':''),X,y-56+j*41,22,white,'left',false)
        label(p.goals,X+259,y-56+j*41,22,teams[i],'right')
      })
    }
  }
  c.restore()
}

function markers(m,ps,b,a,t){
  const positions=[]
  if(Math.hypot(b.vx,b.vz)>15&&b.owner<0){
    trail.push({...b,t})
    while(trail.length&&t-trail[0].t>120)trail.shift()
    for(let i=1;i<trail.length;i++){
      const u=trail[i-1],v=trail[i]
      const A=project(u.x,u.y,u.z),B=project(v.x,v.y,v.z)
      if(A[3]>.6&&B[3]>.6)line(A[0],A[1],B[0],B[1],teams[ps[b.last].team]+'7d',Math.max(2,B[2]*.24*i/trail.length))
    }
  }else trail.length=0
  // Live 3D dotted trajectory preview arc whenever holding LMB (running or standing!) or lining up a Free Kick.
  const nearForArc=b.owner<0&&Math.hypot(me.x-b.x,me.z-b.z)<7.5
  const showArc=!me.ragdoll&&((a.shoot&&nearForArc)||m.phase==='freekick'&&m.fkKicker===me.i||m.practice&&m.freeKick&&!b.shot||a.style===3&&!b.shot&&canKick(m,me))
  if(showArc){
    const pwr=a.shoot?me.charge:.65
    const cx=clamp(a.cx||0,-1,1),cy=clamp(a.cy||0,-1,1)
    const hasContact=Math.abs(cx)>.01||Math.abs(cy)>.01
    const elev=clamp(.16+pwr*.06-a.pitch*.72-(hasContact?cy*.22:0),.03,.72)
    const dx=sin(a.yaw),dz=-cos(a.yaw)
    const momentum=clamp((me.vx||0)*dx+(me.vz||0)*dz,-8,14)
    const spd=(21+pwr*19+momentum*.42)*(me.boost?1.15:1)
    const delta=a.yaw-a.origin
    const bend=hasContact?-cx*9.5*(.48+.52*pwr):a.style===1?curveSpin(pwr,Math.atan2(sin(delta),cos(delta)),me.v||0,a.r)*4.8:0
    const dip=hasContact?-cy*7.2*(.48+.52*pwr):a.style===0&&elev<.26?-2.4*(.4+.6*pwr):0
    let px=b.x,py=b.y,pz=b.z,vx=dx*spd*cos(elev),vy=spd*sin(elev),vz=dz*spd*cos(elev)
    const rx=-dz,rz=dx
    for(let i=0;i<18;i++){
      const dt=.036
      vx+=rx*bend*dt;vz+=rz*bend*dt;vy+=(dip-9.81)*dt
      px+=vx*dt;py+=vy*dt;pz+=vz*dt
      if(py<.23)break
      const pt=project(px,py,pz)
      if(pt[3]>.4)ellipse(pt[0],pt[1],Math.max(2.5,5.4-i*.18),Math.max(2.5,5.4-i*.18),a.shoot?(i%2?'#fff879ee':'#1deaffee'):'#ffffff66')
    }
  }
  // Team-only tactical PING placed with F (visible ONLY to your team!).
  const myMark=m.marks?.[me.team]
  if(myMark){
    const basePt=project(myMark.x,.08,myMark.z)
    const topPt=project(myMark.x,1.85,myMark.z)
    if(basePt[3]>.4){
      const ripple=(t*.0018)%1,rad=clamp(basePt[2]*(.35+ripple*.85),8,56)
      c.strokeStyle='rgba(125,255,179,'+(1-ripple).toFixed(2)+')';c.lineWidth=3
      c.beginPath();c.ellipse(basePt[0],basePt[1],rad,rad*.38,0,0,TAU);c.stroke()
      const coreR=clamp(basePt[2]*.36,6,22)
      c.strokeStyle='#7dffb3';c.lineWidth=2.5
      c.beginPath();c.ellipse(basePt[0],basePt[1],coreR,coreR*.38,0,0,TAU);c.stroke()
      if(topPt[3]>.4){
        line(basePt[0],basePt[1],topPt[0],topPt[1],'#7dffb399',2)
        const distM=Math.round(Math.hypot(myMark.x-me.x,myMark.z-me.z))
        const tx=topPt[0],ty=topPt[1]
        // Crisp tactical diamond ping icon
        polygon('#7dffb3',[tx,ty-18],[tx+9,ty-9],[tx,ty],[tx-9,ty-9])
        polygon('#04132b',[tx,ty-13],[tx+4,ty-9],[tx,ty-5],[tx-4,ty-9])
        rect(tx-48,ty-44,96,21,night)
        label('PING  ·  '+distM+'M',tx,ty-28,14,'#7dffb3')
      }
    }
  }
  for(const p of ps){
    if(p===me)continue
    const [x,y,k,d]=project(p.x,p.y+1.97,p.z)
    if(d>2&&x>=0&&x<=w)positions.push({x,y,k,d,p})
  }
  const taken=[]
  for(const {p,x,y,k} of positions.sort((a,b)=>a.d-b.d)){
    if(taken.some(o=>abs(o.x-x)<74*ui&&abs(o.y-y)<36*ui))continue
    const color=teams[p.team],sz=clamp(k*.25,14*ui,19*ui)
    polygon(color,[x-6*ui,y-8*ui],[x+6*ui,y-8*ui],[x,y-2*ui])
    const name=p.calling&&p.team===me.team?'PASS  /  '+p.name.toUpperCase():p.name.toUpperCase()
    c.font='600 '+sz+'px "Barlow Condensed"'
    const width=c.measureText(name).width+14*ui
    rect(x-width/2,y-10*ui-sz*1.22,width,sz*1.22,night)
    label(name,x,y-10*ui-sz*.2,sz,color,'center',false)
    taken.push({x,y})
  }
}
let nextAdjust=0
export function render(canvas,m,prev,n,slot,a,config,ping,t){
  if(!renderer)prepare()
  const dt=Math.min(.055,(t-last)*.001)
  if(t-last>500){windowStart=t;count=0}
  last=t;count++
  if(t-windowStart>1000){
    fps=Math.round(count*1000/(t-windowStart))
    if(t>nextAdjust){
      if(fps<53)ratio=Math.max(.55,ratio-.15)
      if(fps>58&&ratio<1){ratio=Math.min(1,ratio+.08);nextAdjust=t+3000}
    }
    windowStart=t;count=0
  }
  w=innerWidth;h=innerHeight
  const scale=Math.min(1,1920/w,1080/h)*(config.detail==='Auto'?ratio:config.detail==='Low'?.6:1)
  const gw=Math.round(w*scale),gh=Math.round(h*scale)
  if(renderer.domElement.width!==gw||renderer.domElement.height!==gh)renderer.setSize(gw,gh,false)
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  c=canvas.getContext('2d')
  ui=Math.max(.58,Math.min(w/1280,h/750))
  const ps=m.players.map((p,i)=>interp(p,prev?.players[i],n))
  me=ps[slot]
  const b=interp(m.ball,prev?.ball,n)
  sy=sin(a.yaw);cy=cos(a.yaw);cp=cos(a.pitch);sp=sin(a.pitch)
  const ease=1-Math.exp(-14*dt)
  const sprintZoom=me.dash?.945:me.boost?.96:me.run&&me.v>6.5?.972:1
  zoom+=(sprintZoom-zoom)*ease
  crouch+=((me.low?.4:0)-crouch)*ease
  f=Math.max(.55*h,Math.min(.595*h,.36*w))*zoom
  const ragCam=me.ragdoll>0?Math.min(1,me.ragdoll/.25):0
  const slideCam=Math.max(me.slide>0?Math.min(1,me.slide/.16):0,me.getup>0?(me.getup/.65)*.85:0)
  const strideBob=me.y===0&&!me.slide&&!me.getup?sin(t*(.011+Math.min(1,me.v/9)*.006))*Math.min(1,me.v/6)*(.018+Math.max(0,me.v-5)*.004):0
  eye=1.51*(1-ragCam*.62-slideCam*.52)+me.y-crouch*(1-ragCam)*(1-slideCam)+strideBob*(1-ragCam)
  camera.fov=360/Math.PI*Math.atan(h*.5/f)
  camera.aspect=w/h;camera.updateProjectionMatrix()
  camera.position.set(me.x,eye,me.z)
  const strideSway=me.y===0&&!me.slide?cos(t*(.0055+Math.min(1,me.v/9)*.003))*Math.min(1,me.v/8)*.012:0
  camera.rotation.set(-a.pitch+(me.rx||0)*.38*ragCam,-a.yaw,(me.rz||0)*.52*ragCam-.14*slideCam+strideSway*(1-ragCam),'YXZ')
  if(players){
    for(let i=0;i<players.length;i++)players[i](null,dt,0,false)
    const S=m.teamSize||5
    for(const p of ps){
      const isMe=p===me
      const [x,,d]=view(p.x,p.y+.96,p.z)
      const visible=isMe||(d>-.5&&abs(x)<(Math.max(0,d)+1)*w*.5/f+1)
      const meshIdx=m.practice
        ?(p.keeper?9:p.wall?5+(p.wallSlot||0):p.i)
        :(p.keeper?(p.team?9:4):(p.team?5+(p.i%S):(p.i%S)))
      players[meshIdx](isMe?{...p,yaw:a.yaw}:p,dt,d,visible,isMe)
    }
    if(mesh.position.distanceToSquared(b)<6){
      const wx=b.wx||0,wy=b.wy||0,wz=b.wz||0
      const omega=Math.hypot(wx,wy,wz)
      if(omega>.02){
        spinAxis.set(wx/omega,wy/omega,wz/omega)
        spinQuat.setFromAxisAngle(spinAxis,omega*dt)
        mesh.quaternion.premultiply(spinQuat)
      }
    }
    mesh.position.set(b.x,b.y,b.z)
  }
  updateShadows(ps,b,me)
  renderer.render(scene,camera)
  c.clearRect(0,0,w,h)
  markers(m,ps,b,a,t)
  hud(m,ps,b,a,config,ping,t)
}
