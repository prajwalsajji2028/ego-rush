import * as T from 'three'

// Equirectangular map. The closest vertices of an icosahedron
// determine the seams and the boundary of each black pentagon.
function panels(){
  const phi=(1+Math.sqrt(5))/2,axes=[]
  for(const a of [-1,1])for(const b of [-phi,phi]){
    for(const v of [[0,a,b],[a,b,0],[b,0,a]])axes.push(new T.Vector3(...v).normalize())
  }
  const el=document.createElement('canvas')
  el.width=1024;el.height=512
  const c=el.getContext('2d'),im=c.createImageData(1024,512)
  for(let row=0;row<512;row++){
    const lat=(row+.5)*Math.PI/512,y=Math.cos(lat),r=Math.sin(lat)
    for(let col=0;col<1024;col++){
      const angle=(col+.5)*Math.PI/512,x=-r*Math.cos(angle),z=r*Math.sin(angle)
      let first=-2,second=-2,third=-2,fourth=-2
      for(const v of axes){
        const k=x*v.x+y*v.y+z*v.z
        if(k>first){fourth=third;third=second;second=first;first=k}
        else if(k>second){fourth=third;third=second;second=k}
        else if(k>third){fourth=third;third=k}
        else if(k>fourth)fourth=k
      }
      const d=(first+second+third)*.430367-first
      const seam=Math.min(Math.abs(d)*3,d>0?third-fourth:1)
      const color=d<0?25:245
      const shade=seam<.004?.52:seam<.012?.87:1
      const at=(row*1024+col)*4
      im.data[at]=color*shade
      im.data[at+1]=(color+3)*shade;im.data[at+2]=(color+10)*shade;im.data[at+3]=255
    }
  }
  c.putImageData(im,0,0)
  const map=new T.CanvasTexture(el);map.colorSpace=T.SRGBColorSpace
  map.wrapS=T.RepeatWrapping
  return map
}
export function football(scene){
  const ball=new T.Mesh(new T.SphereGeometry(.23,64,40),new T.MeshPhongMaterial({map:panels(),shininess:24,specular:0x252525}))
  ball.rotation.set(.31,.14,.17)
  scene.add(ball)
  return ball
}
