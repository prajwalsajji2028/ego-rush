import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {W,L,GOAL,BAR,CONTROL_R} from './match.js'
const loader=new T.TextureLoader()
function texture(file){
  const map=loader.load(file)
  map.colorSpace=T.SRGBColorSpace
  return map
}
export function arena(scene){
  scene.background=new T.Color(0x213c65)
  const light=new T.HemisphereLight(0xfff7ea,0xc4d4ff,1.72)
  scene.add(light)
  for(const [x,z] of [[-12,-20],[15,18]]){
    const sun=new T.DirectionalLight(0xfff7ef,1.55)
    sun.position.set(x,19,z);scene.add(sun)
  }
  const add=(g,material,x,y,z)=>{
    const mesh=new T.Mesh(g,material)
    mesh.position.set(x,y,z);scene.add(mesh);return mesh
  }
  const width=2*(W+4),depth=2*(L+4),hx=W-.30,hz=L-.30
  const turf=texture('/turf.webp')
  turf.wrapS=turf.wrapT=T.RepeatWrapping;turf.repeat.set(width/4.5,depth/4.5)
  turf.anisotropy=2
  const grass=add(new T.PlaneGeometry(width,depth),new T.MeshBasicMaterial({map:turf}),0,0,0)
  grass.rotation.x=-Math.PI/2
  // Paint pitch lines and light falloff once. The detail texture tiles separately.
  const field=document.createElement('canvas');field.width=width*24;field.height=depth*24
  const pen=field.getContext('2d')
  pen.scale(24,24);pen.translate(width/2,depth/2)
  pen.fillStyle='rgba(0,88,90,.43)';pen.fillRect(-width/2,-depth/2,width,depth)
  for(let z=-L;z<L;z+=2*L/10){
    pen.fillStyle='rgba(5,53,37,.22)';pen.fillRect(-width/2,z,width,L/10)
  }
  const dark=pen.createRadialGradient(0,0,9,0,0,L+7)
  dark.addColorStop(0,'#fffbb616');dark.addColorStop(1,'#00142488')
  pen.fillStyle=dark;pen.fillRect(-width/2,-depth/2,width,depth)
  pen.lineWidth=.115;pen.strokeStyle='#e7fee4ed';pen.fillStyle='#e7fee4ed'
  pen.strokeRect(-hx,-hz,hx*2,hz*2)
  pen.beginPath();pen.moveTo(-hx,0);pen.lineTo(hx,0);pen.stroke()
  pen.beginPath();pen.arc(0,0,5,0,Math.PI*2);pen.stroke()
  for(const s of [-1,1]){
    pen.strokeRect(-9,s*hz,18,-s*7)
    pen.strokeRect(-5.8,s*hz,11.6,-s*2.35)
    pen.beginPath();pen.arc(0,s*(hz-5.9),3.3,s>0?3.5:.36,s>0?5.92:2.78);pen.stroke()
  }
  for(const z of [0,5.9-hz,hz-5.9]){pen.beginPath();pen.arc(0,z,.16,0,Math.PI*2);pen.fill()}
  const map=new T.CanvasTexture(field);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const markings=add(new T.PlaneGeometry(width,depth),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}),0,.002,0)
  markings.rotation.x=-Math.PI/2;markings.renderOrder=-5
  // Baked board geometry and goal frames share one draw call per material.
  const batches=new Map(),grid=[],nets=[]
  function box(x,y,z,width,height,depth,color,yaw=0){
    if(!batches.has(color))batches.set(color,[])
    batches.get(color).push(new T.BoxGeometry(width,height,depth).rotateY(yaw).translate(x,y,z))
  }
  // Closed training hall. All beams, recessed panels and LED strips are static.
  // Scale only the architecture. The posts and perimeter boards use metre coordinates.
  const sx=(W+2.7)/18.7,sz=(L+2.5)/27.5
  function panel(x,y,z,w,h,d,color){
    box(x*sx,y,z*sz,w*sx,h,d*sz,color)
  }
  panel(0,13,0,38,.3,58,0x0b111d)
  for(let z=-27;z<=27;z+=3){
    panel(0,12.68,z,37,.42,.23,0x1c283a)
    for(const x of [-13,-6,6,13]){
      panel(x,12.38,z,4,.18,.62,0x263f5c)
      panel(x,12.24,z,3.84,.1,.44,0xe2f6ff)
    }
  }
  for(const s of [-1,1]){
    const col=s>0?0x1786ff:0xff342d
    panel(0,6.5,s*27.5,38,13,.35,0x101a2b)
    panel(s*18.7,6.5,0,.35,13,56,0x101a2b)
    for(let i=-4;i<=4;i++){
      panel(i*4,6.35,s*27.21,3.93,12.65,.2,0x202e42)
      panel(i*4,8.32,s*27.05,3.72,.075,.1,0x527099)
      panel(i*4,11.76,s*26.92,3.77,.17,.32,0xddf6ff)
      panel(i*4,10.2,s*27.01,3.8,1.1,.24,0x162237)
      for(let j=0;j<5;j++)panel(i*4,9.81+j*.18,s*26.86,3.54,.044,.1,0x0c1424)
    }
    for(let i=-7;i<=7;i++){
      panel(s*18.42,6.35,i*3.7,.22,12.69,3.64,0x1d2a40)
      panel(s*18.16,11.76,i*3.7,.22,.14,3.45,0xe3faff)
      panel(s*18.17,8.32,i*3.7,.14,.07,3.52,0x617fa5)
      panel(s*18.18,5.82,i*3.7,.16,.24,3.53,i<0?0xff342d:0x1786ff)
      panel(s*18.17,3.25,i*3.7,.15,4.6,3.44,0x121e33)
    }
    for(const r of [-1,1]){
      panel(11.8*r,3.2,s*26.89,12.4,5.1,.25,0x142139)
      panel(11.8*r,5.82,s*26.61,12.4,.22,.18,col)
      panel(5.5*r,3.16,s*26.65,.21,5.47,.21,col)
      panel(5.25*r,3.16,s*26.68,.055,5.47,.11,0xffffff)
    }
    panel(0,5.82,s*26.59,11.2,.22,.18,col)
    const badge=document.createElement('canvas')
    badge.width=1024;badge.height=192
    const b=badge.getContext('2d')
    b.fillStyle='#101b2e';b.fillRect(0,0,1024,192)
    b.font='italic 900 120px sans-serif';b.textAlign='center';b.fillStyle=s>0?'#70c9ff':'#ff7466'
    b.fillText(s>0?'BLUE  /  01':'RED  /  02',512,140)
    const tex=new T.CanvasTexture(badge);tex.colorSpace=T.SRGBColorSpace
    const sign=add(new T.PlaneGeometry(10.7,2),new T.MeshBasicMaterial({map:tex}),0,7.03,s*26.8*sz)
    if(s>0)sign.rotation.y=Math.PI
  }
  function board(x,z,X,Z,color){
    const len=Math.hypot(X-x,Z-z),angle=Math.atan2(z-Z,X-x)
    const line=(y,h,d,col)=>box((x+X)/2,y,(z+Z)/2,len+.02,h,d,col,angle)
    line(.54,1.08,.09,0x0d1727);line(1.07,.085,.11,color);line(.12,.055,.11,color)
    line(6.2,.036,.04,color)
    const cols=Math.round(len/1.45)
    const point=(u,v)=>[x+(X-x)*u/cols,v,z+(Z-z)*u/cols]
    for(let i=0;i<=cols;i++)for(let j=0;j<4;j++){
      const a=i+(j%2)*.5,b=1.08+j*1.28
      if(a>cols)continue
      grid.push(...point(a,b),...point(a,b+.84))
      for(const s of [-1,1])if(a+s*.5>=0&&a+s*.5<=cols)grid.push(...point(a,b+.84),...point(a+s*.5,b+1.28))
    }
    for(let n=0;n<cols;n++){
      const u=point(n+.5,.5)
      box(u[0],.5,u[2],.65,.08,.105,color,angle)
    }
  }
  for(const s of [-1,1]){
    const color=s===1?0x1eaaff:0xff322a,z=L*s,Z=z+s*2
    for(const r of [-1,1]){
      board(r*W,0,r*W,z-s*2.1,color)
      board(r*W,z-s*2.1,r*(W-2.1),z,color)
      board(r*(W-2.1),z,r*GOAL,z,color)
      box(r*GOAL,BAR/2,z,.15,BAR,.15,0xffffff)
      box(r*GOAL,BAR/2,Z,.09,BAR,.09,color)
      box(r*GOAL,BAR,z+s,.09,.09,2,0xffffff)
      box(r*(GOAL+.14),BAR/2,z,.1,BAR,.1,color)
    }
    box(0,BAR,z,GOAL*2+.16,.15,.15,0xffffff)
    box(0,BAR+.13,z,GOAL*2+.4,.09,.09,color)
    box(0,BAR,Z,GOAL*2,.09,.09,color)
    box(0,.58,Z,2*GOAL,1.16,.05,0x162744)
    for(let i=0;i<=35;i++){
      const x=GOAL*(i/17.5-1)
      nets.push(x,0,Z,x,BAR,Z,x,BAR,Z,x,BAR,z)
    }
    for(let i=0;i<=13;i++){
      const y=BAR*i/13
      nets.push(-GOAL,y,Z,GOAL,y,Z,-GOAL,y,Z,-GOAL,y,z,GOAL,y,Z,GOAL,y,z)
    }
  }
  for(const [color,parts] of batches){
    add(mergeGeometries(parts),new T.MeshBasicMaterial({color}),0,0,0)
    for(const part of parts)part.dispose()
  }
  for(const arr of [grid,nets]){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(arr,3))
    scene.add(new T.LineSegments(g,new T.LineBasicMaterial({color:0xe3f8ff,transparent:true,opacity:arr===grid?.095:.5})))
  }
  const shade=document.createElement('canvas');shade.width=shade.height=96
  const ctx=shade.getContext('2d'),fade=ctx.createRadialGradient(48,48,0,48,48,48)
  fade.addColorStop(0,'#010820db');fade.addColorStop(.47,'#01112570');fade.addColorStop(1,'#01112500')
  ctx.fillStyle=fade;ctx.fillRect(0,0,96,96)
  const shadows=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:new T.CanvasTexture(shade),transparent:true,depthWrite:false}),11)
  shadows.frustumCulled=false;scene.add(shadows)
  // Subtle turf ring showing the local player's ball-control circle.
  const ringMat=new T.MeshBasicMaterial({color:0x38e8ff,transparent:true,opacity:.18,depthWrite:false})
  const ring=new T.Mesh(new T.RingGeometry(CONTROL_R-.045,CONTROL_R,48).rotateX(-Math.PI/2),ringMat)
  ring.position.y=.018;ring.renderOrder=-2;scene.add(ring)
  const matrix=new T.Matrix4()
  return (players,b,me)=>{
    shadows.count=players.length+1
    for(const p of players)shadows.setMatrixAt(p.i,matrix.makeScale(1.42,1,.86).setPosition(p.x,.012,p.z))
    const bs=Math.max(.32,1-(b.y-.23)*.1)
    shadows.setMatrixAt(players.length,matrix.makeScale(.68*bs,1,.56*bs).setPosition(b.x,.014,b.z))
    shadows.instanceMatrix.needsUpdate=true
    if(me&&!me.ragdoll){
      ring.visible=true;ring.position.set(me.x,.018,me.z)
      const inZone=b.owner<0&&Math.hypot(me.x-b.x,me.z-b.z)<CONTROL_R&&b.y<me.y+1.25
      ringMat.opacity=inZone?.42:.12
    }else ring.visible=false
  }
}
