import {WebSocketServer} from 'ws'
import {randomInt} from 'node:crypto'
import {match,start,step,clearTaps,taps,clamp,STEP} from './match.js'
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const send=(socket,data)=>{if(socket.readyState===1&&socket.bufferedAmount<64000)socket.send(JSON.stringify(data))}
function frame(room){
  const m=room.game
  // Only transfer display state. Omit input queues and AI state.
  const players=m.players.map(({x,y,z,yaw,vx,vz,bot,name,team,i,keeper,kick,dive,side,low,calling,dash,boost,air,attempt,touch,pull,run,stamina,cdQ,cdE,cdDash,cdCurve,cdKnuckle,charge,energy,goals,ragdoll,rx,rz,wall,wallSlot,tackle,slide,getup,cdSlide,buffer})=>
    ({x,y,z,yaw,vx,vz,v:Math.hypot(vx,vz),bot,name,team,i,keeper,kick,dive,side,low,calling,dash,boost,air,attempt,touch,pull,run,stamina,cdQ,cdE,cdDash,cdCurve,cdKnuckle,charge,energy,goals,ragdoll,rx,rz,wall,wallSlot,tackle,slide,getup,cdSlide,buffer}))
  return JSON.stringify({...m,players,code:room.code,host:room.host.slot,public:room.public},(_,v)=>typeof v==='number'?Math.round(v*1000)/1000:v)
}
function broadcast(room){
  if(!room.clients.size)return
  const data=frame(room)
  for(const c of room.clients)if(c.readyState===1&&c.bufferedAmount<18000)c.send(data)
}
function setSlot(c,player){
  const {game,inputs}=c.room
  if(c.slot!=null){
    const old=game.players[c.slot]
    old.bot=true;old.name=old.alias;old.holding=false;old.charge=0;old.low=false
    delete inputs[c.slot]
  }
  c.slot=player?.i
  if(player){
    player.bot=false;player.alias=player.name;player.name=c.nick
    inputs[c.slot]={yaw:player.yaw}
    send(c,{slot:c.slot})
  }
}
export function attach(server){
  const rooms=new Map(),leaderboard=new Map(),wss=new WebSocketServer({noServer:true,maxPayload:65536})
  const topScorers=()=>[...leaderboard.entries()].sort((a,b)=>b[1]-a[1]).slice(0,15).map(([name,goals])=>({name,goals}))
  server.on('upgrade',(req,socket,head)=>{
    if(req.url!=='/match')return
    const allow=process.env.ALLOW_ORIGIN
    if(allow!=='*'&&req.headers.origin){
      const ok=URL.canParse(req.headers.origin)&&(new URL(req.headers.origin).host===req.headers.host||(allow&&allow.split(',').includes(req.headers.origin)))
      if(!ok){socket.destroy();return}
    }
    wss.handleUpgrade(req,socket,head,c=>wss.emit('connection',c))
  })
  function leave(c){
    const r=c.room
    if(!r)return
    r.clients.delete(c);setSlot(c);c.room=null
    if(!r.clients.size){rooms.delete(r.code);return}
    if(r.host===c)r.host=r.clients.values().next().value
    broadcast(r)
  }
  wss.on('connection',c=>{
    c.alive=true
    c.on('pong',()=>c.alive=true)
    c.on('error',()=>leave(c))
    c.on('close',()=>leave(c))
    c.on('message',buf=>{
      let d
      try{d=JSON.parse(buf)}catch{return}
      if(!d||typeof d!=='object')return
      const r=c.room
      if(d.type==='ping')return send(c,{pong:d.t})
      if(d.type==='leaderboard')return send(c,{type:'leaderboard',board:topScorers()})
      if(d.type==='rooms'){
        const list=[...rooms.values()]
          .filter(rm=>rm.game.phase!=='end')
          .map(rm=>({code:rm.code,size:rm.size,humans:rm.clients.size,max:(rm.size-1)*2,phase:rm.game.phase,public:rm.public}))
        return send(c,{type:'rooms',rooms:list})
      }
      if(d.type==='leave')return leave(c)
      const error=error=>send(c,{error})
      if(!r){
        let room
        if(d.type==='join'){
          room=rooms.get(String(d.code).toUpperCase())
          if(!room)return error('Room not found. Check the code.')
          if(room.game.phase==='end')return error('This match has finished.')
        }else if(d.type==='quick'||d.type==='create'){
          const size=d.size===3?3:5
          const maxHuman=(size-1)*2
          if(d.type==='quick')room=[...rooms.values()].find(r=>r.public&&r.size===size&&r.clients.size<maxHuman&&r.game.phase!=='end'&&r.game.time>30)
          if(!room){
            let code
            do{code=Array.from({length:5},()=>alphabet[randomInt(alphabet.length)]).join('')}while(rooms.has(code))
            room={code,size,public:d.type==='quick'||!!d.public,host:c,game:match(size),inputs:{},clients:new Set()}
            rooms.set(code,room)
            if(d.type==='quick')start(room.game)
          }
        }else return
        const order=room.size===3?[0,3,1,4]:[0,5,1,6,2,7,3,8]
        const slot=order.find(i=>room.game.players[i].bot)
        if(slot==null)return error('Room full. All '+order.length+' outfield spots are taken.')
        c.nick=String(d.name??'').replace(/[^a-zA-Z0-9_ -]/g,'').trim().slice(0,14)||'Striker'
        c.room=room;room.clients.add(c);setSlot(c,room.game.players[slot]);broadcast(room)
        return
      }
      const m=r.game
      if(d.type==='input'){
        const a=r.inputs[c.slot]
        for(const k of ['f','r','yaw','pitch','cx','cy'])if(Number.isFinite(d[k]))a[k]=clamp(d[k],k==='yaw'?-10:-1,k==='yaw'?10:1)
        a.origin=Number.isFinite(d.origin)?clamp(d.origin,-10,10):a.yaw
        a.style=[1,2,3].includes(d.style)?d.style:0
        for(const k of ['low','run','shoot'])a[k]=!!d[k]
        for(const k of taps)if(d[k])a[k]=k==='air'?(d[k]===1?1:2):true
        c.lastInput=performance.now()
      }else if(d.type==='start'&&r.host===c&&['lobby','end'].includes(m.phase)&&!r.public){
        start(m);broadcast(r)
      }else if(d.type==='switch'&&m.phase==='lobby'){
        const p=m.players.find(p=>p.bot&&!p.keeper&&p.team!==m.players[c.slot].team)
        if(!p)return error('That team is full.')
        setSlot(c,p);broadcast(r)
      }else if(d.type==='chat'&&typeof d.text==='string'){
        const text=d.text.trim().slice(0,120)
        if(!text)return
        const p=m.players[c.slot],scope=d.scope==='team'?'team':'all'
        const payload=JSON.stringify({type:'chat',name:p.name,team:p.team,scope,text})
        for(const peer of r.clients){
          if(scope==='team'&&m.players[peer.slot]?.team!==p.team)continue
          if(peer.readyState===1&&peer.bufferedAmount<32000)peer.send(payload)
        }
      }else if(d.type==='voice'&&typeof d.data==='string'&&d.data.length<48000){
        const p=m.players[c.slot],scope=d.scope==='team'?'team':'all'
        const payload=JSON.stringify({type:'voice',name:p.name,team:p.team,scope,mime:String(d.mime||'audio/webm').slice(0,32),data:d.data})
        for(const peer of r.clients){
          if(peer===c)continue
          if(scope==='team'&&m.players[peer.slot]?.team!==p.team)continue
          if(peer.readyState===1&&peer.bufferedAmount<64000)peer.send(payload)
        }
      }
    })
  })
  let last=performance.now(),acc=0,tick=0
  const loop=setInterval(()=>{
    const now=performance.now()
    acc+=Math.min((now-last)*.001,.1);last=now
    while(acc>=STEP){
      acc-=STEP;tick++
      for(const r of rooms.values()){
        const m=r.game
        if(['lobby','end'].includes(m.phase))continue
        for(const c of r.clients){
          if(now-c.lastInput>600)r.inputs[c.slot]={yaw:m.players[c.slot].yaw}
        }
        step(m,r.inputs)
        if(m.event?.name==='Goal'&&m.seq!==r.lastGoalSeq){
          r.lastGoalSeq=m.seq
          const scorer=m.players[m.event.i]
          if(scorer&&!scorer.bot&&scorer.team===m.scoring){
            leaderboard.set(scorer.name,(leaderboard.get(scorer.name)||0)+1)
          }
        }
        for(const a of Object.values(r.inputs))clearTaps(a)
        if(tick%2===0||m.phase==='end')broadcast(r)
      }
    }
  },8)
  const heartbeat=setInterval(()=>{
    for(const c of wss.clients){if(!c.alive)c.terminate();else{c.alive=false;c.ping()}}
  },15000)
  server.on('close',()=>{clearInterval(loop);clearInterval(heartbeat);wss.close()})
}
