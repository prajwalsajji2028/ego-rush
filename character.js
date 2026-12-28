import * as T from 'three'
import {OBJLoader} from 'three/addons/loaders/OBJLoader.js'

const {sin,cos,PI,abs,min,max}=Math
const white=0xffffff

// Exact anatomical skeleton matched to mesh.obj (1.82 m normalized height, T-pose arms at y=1.20 m):
// 0:Pelvis, 1:Spine, 2:L-Hip, 3:L-Knee, 4:R-Hip, 5:R-Knee, 6:L-Shoulder, 7:L-Elbow, 8:R-Shoulder, 9:R-Elbow
const OBJ_JOINTS=[
  [0,0.54,0],
  [0,0.90,0],
  [-0.12,0.54,0],
  [-0.12,0.28,0],
  [0.12,0.54,0],
  [0.12,0.28,0],
  [-0.23,1.20,0],
  [-0.54,1.20,0],
  [0.23,1.20,0],
  [0.54,1.20,0]
]
const OBJ_PARENTS=[-1,0,0,2,0,4,1,6,1,8]

// Keyframed athletic gait pose tables (8 keyframes across phase [0..1)):
// Each frame: [pelvisY, spineLean, torsoTwist, lHip, lKnee, rHip, rKnee, lArm, lElbow, rArm, rElbow]
// Convention: hip > 0 swings thigh forward (+Z), knee > 0 bends shin backward (-Z),
//             arm > 0 swings arm forward (+Z), elbow > 0 bends forearm forward (+Z).
const JOG_KEYS=[
  [-0.025, 0.14,  0.10,  0.48, 0.22, -0.36, 0.45, -0.35, 0.72,  0.45, 0.88], // 0: L heel strike
  [-0.042, 0.15,  0.04,  0.18, 0.42, -0.18, 0.92, -0.14, 0.65,  0.18, 0.78], // 1: L mid-stance
  [-0.010, 0.16, -0.04, -0.18, 0.28,  0.22, 1.12,  0.16, 0.76, -0.15, 0.66], // 2: L push-off
  [ 0.026, 0.14, -0.09, -0.40, 0.48,  0.54, 0.58,  0.42, 0.88, -0.36, 0.64], // 3: Flight -> R reach
  [-0.025, 0.14, -0.10, -0.36, 0.45,  0.48, 0.22,  0.45, 0.88, -0.35, 0.72], // 4: R heel strike
  [-0.042, 0.15, -0.04, -0.18, 0.92,  0.18, 0.42,  0.18, 0.78, -0.14, 0.65], // 5: R mid-stance
  [-0.010, 0.16,  0.04,  0.22, 1.12, -0.18, 0.28, -0.15, 0.66,  0.16, 0.76], // 6: R push-off
  [ 0.026, 0.14,  0.09,  0.54, 0.58, -0.40, 0.48, -0.36, 0.64,  0.42, 0.88]  // 7: Flight -> L reach
]
const SPRINT_KEYS=[
  [-0.032, 0.28,  0.18,  0.86, 0.26, -0.62, 0.68, -0.68, 1.12,  0.88, 1.48], // 0: L strike
  [-0.052, 0.30,  0.07,  0.28, 0.50, -0.25, 1.45, -0.24, 1.05,  0.34, 1.32], // 1: L drive
  [ 0.002, 0.32, -0.08, -0.34, 0.24,  0.48, 1.62,  0.32, 1.28, -0.26, 1.08], // 2: L toe-off
  [ 0.048, 0.29, -0.17, -0.68, 0.78,  0.96, 0.64,  0.84, 1.48, -0.66, 1.05], // 3: High-knee flight
  [-0.032, 0.28, -0.18, -0.62, 0.68,  0.86, 0.26,  0.88, 1.48, -0.68, 1.12], // 4: R strike
  [-0.052, 0.30, -0.07, -0.25, 1.45,  0.28, 0.50,  0.34, 1.32, -0.24, 1.05], // 5: R drive
  [ 0.002, 0.32,  0.08,  0.48, 1.62, -0.34, 0.24, -0.26, 1.08,  0.32, 1.28], // 6: R toe-off
  [ 0.048, 0.29,  0.17,  0.96, 0.64, -0.68, 0.78, -0.66, 1.05,  0.84, 1.48]  // 7: High-knee flight
]
// Kick clip (5 keyframes across u in [0..1]): windup -> plant -> strike -> follow-through -> recover
const KICK_KEYS=[
  [-0.02, 0.08,  0.22,  0.15, 0.25, -0.58, 1.25,  0.55, 0.95, -0.45, 0.85],
  [-0.04, 0.14,  0.26,  0.22, 0.38, -0.72, 1.42,  0.72, 1.05, -0.52, 0.90],
  [-0.02, 0.22, -0.14,  0.08, 0.28,  0.78, 0.32,  0.35, 0.85, -0.25, 0.75],
  [ 0.01, 0.18, -0.28, -0.10, 0.20,  1.15, 0.15, -0.32, 0.85,  0.52, 0.95],
  [ 0.00, 0.08, -0.08,  0.05, 0.18,  0.28, 0.35, -0.08, 0.55,  0.18, 0.55]
]

function sampleLoop(keys,u,out){
  const n=keys.length,f=((u%1)+1)%1*n
  const i0=Math.floor(f)%n,i1=(i0+1)%n
  const t=f-Math.floor(f),s=t*t*(3-2*t) // smoothstep cubic ease
  const a=keys[i0],b=keys[i1]
  for(let k=0;k<a.length;k++)out[k]=a[k]+(b[k]-a[k])*s
}
function sampleOnce(keys,u,out){
  const n=keys.length-1,f=max(0,min(1,u))*n
  const i0=min(n-1,Math.floor(f)),i1=i0+1
  const t=f-i0,s=t*t*(3-2*t)
  const a=keys[i0],b=keys[i1]
  for(let k=0;k<a.length;k++)out[k]=a[k]+(b[k]-a[k])*s
}

// Smoothly rig mesh.obj onto the 10-bone anatomical skeleton with team kit colors.
function rigObj(baseGeo,shirt,keeper,headless=false){
  const src=baseGeo.index?baseGeo.toNonIndexed():baseGeo.clone()
  src.computeBoundingBox()
  const bb=src.boundingBox,h=bb.max.y-bb.min.y||1,scale=1.82/h
  const cx=(bb.min.x+bb.max.x)*.5,cz=(bb.min.z+bb.max.z)*.5
  const pos=src.getAttribute('position')
  const xyz=[],colors=[],ids=[],weights=[]
  const cShirt=new T.Color(shirt),cShorts=new T.Color(0x162033),cSocks=new T.Color(0xeaf1f8)
  const cBoots=new T.Color(0x1a2230),cSkin=new T.Color(0xdcc2ac),cGlove=new T.Color(white)
  const smooth=(x,a,b)=>T.MathUtils.smoothstep(x,a,b)
  for(let i=0;i<pos.count;i+=3){
    const tri=[]
    let maxY=-Infinity
    for(let k=0;k<3;k++){
      const x=(pos.getX(i+k)-cx)*scale
      const y=(pos.getY(i+k)-bb.min.y)*scale
      const z=(pos.getZ(i+k)-cz)*scale
      if(y>maxY)maxY=y
      tri.push([x,y,z])
    }
    if(headless&&maxY>1.27)continue
    for(const [x,y,z] of tri){
      xyz.push(x,y,z)
      let b0=0,b1=0,w1=0
      if(abs(x)>.21&&y>.98){
        // Arms (T-pose along +-X): smooth blend spine -> shoulder -> elbow
        const sh=x<0?6:8,el=sh+1,ax=abs(x)
        if(ax<.30){
          b0=1;b1=sh;w1=smooth(ax,.21,.30)
        }else{
          b0=sh;b1=el;w1=smooth(ax,.46,.62)
        }
      }else if(y<.56){
        // Legs: smooth blend pelvis -> hip -> knee
        const hip=x<0?2:4,kn=hip+1
        if(y>.46){
          b0=0;b1=hip;w1=smooth(.56-y,0,.10)
        }else{
          b0=hip;b1=kn;w1=smooth(.34-y,0,.12)
        }
      }else{
        // Torso: smooth blend pelvis (0) -> spine (1)
        b0=0;b1=1;w1=smooth(y,.58,.88)
      }
      ids.push(b0,w1>0?b1:0,0,0)
      weights.push(1-w1,w1,0,0)
      let col=cSkin
      if(y<.13)col=cBoots
      else if(y<.33)col=cSocks
      else if(y>=.42&&y<.64)col=cShorts
      else if(y>=.64&&y<1.30&&abs(x)<.44)col=cShirt
      else if(keeper&&abs(x)>.68&&y>1.0)col=cGlove
      colors.push(col.r,col.g,col.b)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4))
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
  g.computeVertexNormals()
  return g
}

// Simple fallback box geometry while mesh.obj finishes its ~15 ms fetch.
function fallbackGeo(shirt){
  const g=new T.BoxGeometry(.42,1.6,.26)
  g.translate(0,.8,0)
  const n=g.attributes.position.count,col=new T.Color(shirt),c=new Float32Array(n*3),id=new Uint16Array(n*4),w=new Float32Array(n*4)
  for(let i=0;i<n;i++){c[i*3]=col.r;c[i*3+1]=col.g;c[i*3+2]=col.b;w[i*4]=1}
  g.setAttribute('color',new T.BufferAttribute(c,3))
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(id,4))
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(w,4))
  return g
}

const objReady=new Promise(resolve=>{
  if(typeof window==='undefined')return resolve(null)
  new OBJLoader().load('/mesh.obj',group=>{
    let found=null
    group.traverse(child=>{if(!found&&child.isMesh&&child.geometry)found=child.geometry})
    resolve(found)
  },undefined,()=>resolve(null))
})

const qSwing=new T.Quaternion(),qDrop=new T.Quaternion(),eTmp=new T.Euler()

export function roster(scene){
  const material=new T.MeshPhongMaterial({vertexColors:true,specular:0x484848,shininess:22,side:T.DoubleSide})
  const objSets=new Map()
  return Array.from({length:10},(_,i)=>{
    const shirt=i===4?0x29dc9d:i===9?0xffce23:i>=5?0xf42726:0x175aff
    const keeper=i%5===4
    const fb=fallbackGeo(shirt)
    let objList=null
    objReady.then(base=>{
      if(!base)return
      if(!objSets.has(shirt))objSets.set(shirt,[rigObj(base,shirt,keeper,false),rigObj(base,shirt,keeper,true)])
      objList=objSets.get(shirt)
    })
    const body=new T.SkinnedMesh(fb,material)
    const bones=OBJ_JOINTS.map(()=>new T.Bone())
    for(let j=0;j<bones.length;j++){
      const p=OBJ_PARENTS[j]
      bones[j].position.fromArray(OBJ_JOINTS[j])
      if(p!==-1)bones[j].position.sub(new T.Vector3(...OBJ_JOINTS[p]))
      ;(bones[p]||body).add(bones[j])
    }
    body.bind(new T.Skeleton(bones))
    body.frustumCulled=false
    body.scale.setScalar(1+(i%3-1)*.014)
    scene.add(body)

    const jogP=new Float32Array(11),sprP=new Float32Array(11),kickP=new Float32Array(11),curP=new Float32Array(11)
    let phase=i*.17,yaw,speed=0,crouch=0,sideStep=0,forward=1,ragBlend=0,ragPhase=i*1.7,turnBank=0,idleClock=i*1.3
    let kickBlend=0,slideBlend=0,riseBlend=0,diveBlend=0,airBlend=0

    return (p,dt,distance,visible,firstPerson=false)=>{
      body.visible=visible
      if(!visible)return
      body.geometry=objList?(firstPerson?objList[1]:objList[0]):fb
      yaw??=p.yaw
      const rawTurn=Math.atan2(sin(p.yaw-yaw),cos(p.yaw-yaw))
      if(firstPerson){yaw=p.yaw}
      else yaw+=rawTurn*(1-Math.exp(-16*dt))

      const kFast=1-Math.exp(-16*dt),kMed=1-Math.exp(-12*dt)
      speed+=(min(11,p.v)-speed)*kFast
      crouch+=((p.low?1:0)-crouch)*kMed
      turnBank+=(max(-.26,min(.26,-rawTurn*min(1,speed/5)*3.0))-turnBank)*kMed
      idleClock+=dt
      const ragTarget=p.ragdoll>0?min(1,p.ragdoll/.24):0
      ragBlend+=(ragTarget-ragBlend)*(1-Math.exp(-18*dt))
      if(ragBlend>.01)ragPhase+=dt*(7+speed*1.6)
      kickBlend+=(((p.kick||0)>0?1:0)-kickBlend)*(1-Math.exp(-22*dt))
      slideBlend+=(((p.slide||0)>0?1:0)-slideBlend)*(1-Math.exp(-20*dt))
      riseBlend+=(((p.getup||0)>0?1:0)-riseBlend)*(1-Math.exp(-14*dt))
      diveBlend+=((p.keeper&&(p.dive||0)>0?1:0)-diveBlend)*(1-Math.exp(-18*dt))
      airBlend+=(min(1,p.y*2.8)-airBlend)*(1-Math.exp(-16*dt))

      if(p.v>.2&&Number.isFinite(p.vx)){
        forward+=((p.vx*sin(yaw)-p.vz*cos(yaw))/p.v-forward)*kMed
        sideStep+=((p.vx*cos(yaw)+p.vz*sin(yaw))/p.v-sideStep)*kMed
      }

      // Advance gait cycle phase smoothly with speed
      const moving=min(1,speed/1.5)
      const sprint=max(0,min(1,(speed-4.6)/4.4))
      const cadence=speed>.15?(1.50+speed*.24):0
      phase=(phase+dt*cadence*(forward>=0?1:-1)+1)%1

      sampleLoop(JOG_KEYS,phase,jogP)
      sampleLoop(SPRINT_KEYS,phase,sprP)

      // Idle pose: natural athletic stance with gentle breathing
      const br=sin(idleClock*2.2)
      const idleY=br*.006,idleLean=.06+br*.015,idleKnee=keeper?.28:.14
      const target=curP
      for(let k=0;k<11;k++){
        const runVal=jogP[k]*(1-sprint)+sprP[k]*sprint
        const idleVal=k===0?idleY:k===1?idleLean:k===4||k===6?idleKnee:k===8||k===10?.35:0
        const goal=idleVal*(1-moving)+runVal*moving
        target[k]+=(goal-target[k])*kFast
      }

      // Layer keyframed KICK clip cleanly on top of locomotion
      if(kickBlend>.01){
        const u=1-max(0,min(1,(p.kick||0)/.30))
        sampleOnce(KICK_KEYS,u,kickP)
        for(let k=0;k<11;k++)target[k]=target[k]*(1-kickBlend)+kickP[k]*kickBlend
      }

      // Extract pose values
      let pelY=target[0],lean=target[1],twist=target[2]
      let lHip=target[3],lKnee=target[4],rHip=target[5],rKnee=target[6]
      let lArm=target[7],lElb=target[8],rArm=target[9],rElb=target[10]
      let lAbd=0.08,rAbd=0.08

      // Layer CROUCH
      if(crouch>.01){
        pelY-=.14*crouch;lean+=.22*crouch
        lHip+=.55*crouch;lKnee+=.85*crouch;rHip+=.55*crouch;rKnee+=.85*crouch
      }
      // Layer JUMP (athletic aerial pose)
      if(airBlend>.01){
        lHip=lHip*(1-airBlend)+.52*airBlend;lKnee=lKnee*(1-airBlend)+.88*airBlend
        rHip=rHip*(1-airBlend)+.30*airBlend;rKnee=rKnee*(1-airBlend)+.65*airBlend
        lAbd+=.42*airBlend;rAbd+=.42*airBlend
      }
      // Layer SLIDE TACKLE (horizontal turf slide: front leg extended, trailing leg tucked!)
      if(slideBlend>.01){
        const sb=slideBlend
        pelY=pelY*(1-sb)-.36*sb
        lean=lean*(1-sb)-.92*sb
        rHip=rHip*(1-sb)+1.25*sb;rKnee=rKnee*(1-sb)+.12*sb
        lHip=lHip*(1-sb)-.25*sb;lKnee=lKnee*(1-sb)+1.45*sb
        lArm=lArm*(1-sb)-.35*sb;lAbd+=.55*sb
        rArm=rArm*(1-sb)+.45*sb;rAbd+=.35*sb
      }
      // Layer STAND-UP RECOVERY (pushing off turf back to upright)
      if(riseBlend>.01){
        const rb=riseBlend*min(1,(p.getup||0)/.65)
        pelY-=.26*rb;lean+=.52*rb
        lHip+=.85*rb;lKnee+=1.35*rb;rHip+=.65*rb;rKnee+=1.15*rb
        lArm+=.55*rb;rArm+=.55*rb;lElb+=.45*rb;rElb+=.45*rb
      }
      // Layer KEEPER DIVE (full-stretch overhead reach)
      if(diveBlend>.01){
        const db=diveBlend
        lAbd+=1.25*db;rAbd+=1.25*db
        lArm=lArm*(1-db)+.45*db;rArm=rArm*(1-db)+.45*db
        lElb*=(1-db);rElb*=(1-db)
      }
      // Layer RAGDOLL TUMBLE (dynamic floppy limbs)
      if(ragBlend>.01){
        const rb=ragBlend,f1=sin(ragPhase),f2=cos(ragPhase*.85)
        lHip=lHip*(1-rb)+(.55*f1)*rb;lKnee=lKnee*(1-rb)+(.75+.55*abs(f2))*rb
        rHip=rHip*(1-rb)+(-.55*f1)*rb;rKnee=rKnee*(1-rb)+(.75+.55*abs(f1))*rb
        lArm=lArm*(1-rb)+(.85*f2)*rb;lAbd+=.95*rb;lElb=lElb*(1-rb)+(.65+.5*abs(f1))*rb
        rArm=rArm*(1-rb)+(-.85*f2)*rb;rAbd+=.95*rb;rElb=rElb*(1-rb)+(.65+.5*abs(f2))*rb
      }

      // First-person arm framing so hands & arms pump naturally in view
      if(firstPerson){
        lArm+=.35*(1-ragBlend);rArm+=.35*(1-ragBlend)
        lElb+=.42*(1-ragBlend);rElb+=.42*(1-ragBlend)
      }

      // Apply root transform (body position & overall orientation)
      const tilt=(diveBlend*(p.side||1)*(p.team?1:-1))*1.18+.36*slideBlend+turnBank*(1-slideBlend)
      const rx=(p.rx||0)*ragBlend,rz=(p.rz||0)*ragBlend
      const fpBack=firstPerson?.14*(1-ragBlend):0
      body.position.set(
        p.x-sin(yaw)*fpBack,
        p.y+(pelY+diveBlend*.55)*(1-ragBlend)+.28*ragBlend,
        p.z+cos(yaw)*fpBack
      )
      body.rotation.set(rx,PI-yaw,tilt*(1-ragBlend)+rz,'YXZ')

      // Bone 0: Pelvis (subtle hip tilt & forward lean)
      bones[0].rotation.set(lean*.45*(1-ragBlend),twist*-.35*(1-ragBlend),-sideStep*moving*.08*(1-ragBlend))
      // Bone 1: Spine (main torso lean & counter-rotation twist)
      bones[1].rotation.set(lean*.55*(1-ragBlend)+.25*ragBlend*sin(ragPhase),twist*(1-ragBlend),0)

      // Bones 2,3 (Left Leg) & 4,5 (Right Leg):
      // Negative X swings leg forward (+Z); positive X bends knee backward (-Z).
      bones[2].rotation.set(-lHip,0,-0.04-crouch*.15-sideStep*moving*.12)
      bones[3].rotation.set(max(0,lKnee),0,0)
      bones[4].rotation.set(-rHip,0,0.04+crouch*.15-sideStep*moving*.12)
      bones[5].rotation.set(max(0,rKnee),0,0)

      // Bones 6,7 (Left Arm) & 8,9 (Right Arm):
      // Quaternion composition: first drop T-pose arm down around Z, then swing forward/back around X!
      // Zero gimbal lock, zero corkscrew twisting!
      const applyArm=(shIdx,elIdx,side,swingAng,abduct,elbowBend)=>{
        const dropZ=-side*(1.32-abduct)
        qDrop.setFromEuler(eTmp.set(0,0,dropZ))
        qSwing.setFromEuler(eTmp.set(-swingAng,0,0))
        bones[shIdx].quaternion.copy(qSwing).multiply(qDrop)
        // Bend elbow forward (+Z) cleanly in T-pose local frame
        bones[elIdx].rotation.set(0,-side*max(0,min(2.1,elbowBend)),0)
      }
      applyArm(6,7,-1,lArm,lAbd,lElb)
      applyArm(8,9, 1,rArm,rAbd,rElb)
    }
  })
}
