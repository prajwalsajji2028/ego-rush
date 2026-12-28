import './style.css'
import {createElement,Volume2,VolumeX,Target,Settings,Maximize,Minimize,Zap,Users,LogIn,Keyboard,Trophy,Pencil,Signal,ChevronRight,ChevronsRight,X,Copy} from 'lucide'
import {clearTaps,clamp,match,start,practice,resetPractice,step,STEP,tackleTarget} from './match.js'
import {render,prepare} from './render.js'
import {music} from './music.js'
import {inject} from '@vercel/analytics'

// Initialize Vercel Web Analytics
inject()
const $=s=>document.getElementById(s)
const icons={Volume2,Target,Settings,Maximize,Zap,Users,LogIn,Keyboard,Trophy,Pencil,Signal,ChevronRight,ChevronsRight}
document.querySelectorAll('[data-icon]').forEach(n=>n.replaceWith(createElement(icons[n.dataset.icon])))
const panel=$('panel'),overlay=$('overlay'),game=$('game')
let config={name:'Striker',sound:true,music:true,musicVol:70,sensitivity:35,detail:'Auto',stats:false}
try{Object.assign(config,JSON.parse(localStorage.egoRush))}catch{}
music.setVolume(config.musicVol??70)
function save(){
  try{localStorage.egoRush=JSON.stringify(config)}catch{}
  $('name').textContent=config.name
  $('sound').replaceChildren(createElement(config.sound||config.music?Volume2:VolumeX))
}
save()
let context
function effect(freq=560,len=.075,vol=.06){
  if(!config.sound||!window.AudioContext)return
  context??=new AudioContext()
  if(context.state==='suspended')context.resume().catch(()=>{})
  const osc=context.createOscillator(),g=context.createGain(),t=context.currentTime
  osc.frequency.setValueAtTime(freq,t);osc.frequency.exponentialRampToValueAtTime(freq*.26,t+len)
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+len)
  osc.connect(g).connect(context.destination);osc.start();osc.stop(t+len)
}
let toastTimer
function toast(text){
  clearTimeout(toastTimer);$('toast').textContent=text;$('toast').hidden=false
  toastTimer=setTimeout(()=>$('toast').hidden=true,2700)
}
document.addEventListener('click',e=>{music.unlock();if(e.target.closest('button'))effect()})
document.addEventListener('pointerdown',()=>music.unlock(),{passive:true})
document.addEventListener('keydown',()=>music.unlock(),{passive:true})
$('sound').onclick=()=>{
  const next=!(config.sound||config.music)
  config.sound=next;config.music=next
  save();music.setEnabled(config.music)
}
$('full').onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()}catch{toast('Fullscreen unavailable in this browser.')}
}
document.onfullscreenchange=()=>$('full').replaceChildren(createElement(document.fullscreenElement?Minimize:Maximize))
let escapeAction
function close(){overlay.hidden=true;panel.innerHTML='';escapeAction=undefined}
function dialog(title,html,leave=close,wide=false){
  panel.className=wide?'wide':''
  panel.innerHTML='<h2>'+title+'</h2>'+html
  escapeAction=leave
  if(leave){
    const button=document.createElement('button')
    button.className='close';button.ariaLabel='Close';button.append(createElement(X))
    button.onclick=leave;panel.append(button)
  }
  overlay.hidden=false
  panel.scrollTop=0
}
overlay.onclick=e=>{if(e.target===overlay)escapeAction?.()}
const btn=(id,title,main=false)=>'<button class="btn '+(main?'go':'')+'" id="'+id+'">'+title+'</button>'
$('profile').onclick=()=>{
  dialog('Player name','<form id="edit"><input aria-label="Player name" required maxlength="14" pattern="[a-zA-Z0-9_ ]+" type="text" id="nick">'+btn('save','Save',true)+'</form>')
  $('nick').value=config.name;$('nick').select()
  $('edit').onsubmit=e=>{e.preventDefault();config.name=$('nick').value.trim()||'Striker';save();close()}
}
function settings(back=close){
  dialog('Settings','<label>Mouse sensitivity <output id="sense"></output><input type="range" min="1" max="100" id="sensitivity"></label><label>Resolution <select id="detail"><option>Auto</option><option>Low</option><option>High</option></select></label><label>Sound effects <input type="checkbox" id="audio"></label><label>EDM music <input type="checkbox" id="bgm"></label><label>Music volume <output id="mvolOut"></output><input type="range" min="0" max="100" id="mvol"></label><label>Show FPS and ping <input type="checkbox" id="stats"></label><p class="muted">Auto adjusts resolution to keep play smooth. All modes use the same visual effects.</p>'+btn('done','Done',true),back)
  $('detail').value=config.detail;$('sensitivity').value=config.sensitivity;$('sense').value=config.sensitivity
  $('audio').checked=config.sound;$('bgm').checked=config.music!==false
  $('mvol').value=config.musicVol??70;$('mvolOut').value=(config.musicVol??70)+'%'
  $('stats').checked=config.stats
  $('sensitivity').oninput=e=>{$('sense').value=config.sensitivity=+e.target.value;save()}
  $('detail').onchange=e=>{config.detail=e.target.value;save()}
  $('audio').onchange=e=>{config.sound=e.target.checked;save()}
  $('bgm').onchange=e=>{config.music=e.target.checked;save();music.setEnabled(config.music)}
  $('mvol').oninput=e=>{config.musicVol=+e.target.value;$('mvolOut').value=config.musicVol+'%';music.setVolume(config.musicVol);save()}
  $('stats').onchange=e=>{config.stats=e.target.checked;save()}
  $('done').onclick=back
}
$('settings').onclick=()=>settings()
function controls(back=close){
  const rows=[['Move','W A S D'],['Dash, then sprint','Shift + W'],['Jump','Space'],['Crouch / Slide','Ctrl / Ctrl+LMB'],['Drag back','S on ball'],['Sidestep','Q + A/D'],['Rainbow flick','E'],['Call for a pass','C'],['Ping spot (team)','F'],['Chat / Voice (PTT)','Enter / Hold B'],['Quick callouts','H / J / K'],['Overdrive','X'],['Charge / Slide Tackle','LMB'],['Pass','RMB'],['Strike point','Hold Alt + Mouse'],['Header / Volley','Space + LMB / RMB'],['Change shot','Wheel / 1-4'],['Scoreboard / Menu','Tab / Esc']]
  const keys=list=>'<div>'+list.map(([action,key])=>'<div class="key">'+action+'<kbd>'+key+'</kbd></div>').join('')+'</div>'
  dialog('Controls','<div class="grid">'+keys(rows.slice(0,9))+keys(rows.slice(9))+'</div><h3>On the pitch</h3><p class="muted">The ball is a free rigid body—keep it inside your foot-control circle to dribble and shield it. Hold LMB while running or standing to preview your 3D trajectory and release to strike (works as a Run-Up Strike on stationary balls!). Hold Alt + move mouse to pick the exact strike point on the ball for curl, loft, or topspin dip, and steer airborne balls with your mouse.<br>When defending, left-click on the prompt for a Slide Tackle (winning the ball first prevents fouls). Press F to ping a run for your team, Enter to chat, and hold B for voice.</p><h3>Solo practice</h3><p class="muted">R resets the ball. V changes your starting spot. G toggles the keeper. Scroll to 04 Free Kick for dead-ball strike-point practice.</p>'+btn('ok','Got it',true),back,true)
  $('ok').onclick=back
}
let localBoard={}
try{localBoard=JSON.parse(localStorage.egoRushBoard)||{} }catch{}
function recordGoal(name){
  if(!name)return
  localBoard[name]=(localBoard[name]||0)+1
  try{localStorage.egoRushBoard=JSON.stringify(localBoard)}catch{}
}
function renderBoard(entries){
  const merged=new Map()
  for(const [n,g] of Object.entries(localBoard))merged.set(n,g)
  for(const e of (entries||[]))merged.set(e.name,Math.max(merged.get(e.name)||0,e.goals))
  const sorted=[...merged.entries()].sort((a,b)=>b[1]-a[1]).slice(0,15)
  if(!sorted.length)return '<p class="muted">No goals scored yet — jump into a match and score the first goal!</p>'
  const medal=['#ffd84d','#d7e3f0','#e39a5c']
  return sorted.map(([n,g],i)=>'<div class="key"><span><b style="color:'+(medal[i]||'#7897bb')+';margin-right:10px">#'+(i+1)+'</b>'+n+(n===config.name?' (You)':'')+'</span><span style="color:var(--aqua);font-weight:700">'+g+(g===1?' GOAL':' GOALS')+'</span></div>').join('')
}
$('leaderboard').onclick=()=>{
  dialog('Top Scorers','<div id="lbRows">'+renderBoard([])+'</div>'+btn('lbClose','Close',true))
  $('lbClose').onclick=close
  if(connected())send({type:'leaderboard'})
}
$('controls').onclick=()=>controls()
let ws,state,previous,received,slot,paused=false,locked=false,playing=false,lastSeq=-1,ping=0,typing=false,chatScope='all'
let a={style:0,yaw:0,pitch:.16,cx:0,cy:0},keys=new Set(),lastSend=0
let solo,frameId,frameTime,accumulator=0
const frames=[]
let playback=0
let micStream=null,recorder=null,voiceTimer=null
function pushChat(name,team,text,scope='all'){
  const log=$('chatLog')
  const el=document.createElement('div')
  el.className='chatMsg '+(team===1?'t1':'t0')
  const tag=scope==='team'?'<span class="tag">[TEAM]</span>':''
  const b=document.createElement('b');b.textContent=name+':'
  const s=document.createElement('span');s.textContent=text
  el.innerHTML=tag;el.append(b,s);log.append(el)
  while(log.children.length>5)log.firstChild.remove()
  setTimeout(()=>{el.style.opacity='.45'},7000)
  setTimeout(()=>{el.remove()},14000)
}
function showVoice(label){
  const vb=$('voiceBadge');clearTimeout(voiceTimer)
  if(!label){vb.hidden=true;music.duck(false);return}
  vb.textContent=label;vb.hidden=false;music.duck(true)
  voiceTimer=setTimeout(()=>{vb.hidden=true;music.duck(false)},1800)
}
function playVoice(data,mime,name){
  if(!config.sound)return
  showVoice('VOICE  ·  '+name.toUpperCase())
  try{
    const bin=atob(data),arr=new Uint8Array(bin.length)
    for(let i=0;i<bin.length;i++)arr[i]=bin.charCodeAt(i)
    const url=URL.createObjectURL(new Blob([arr],{type:mime||'audio/webm'}))
    const audio=new Audio(url)
    audio.onended=()=>URL.revokeObjectURL(url)
    audio.play().catch(()=>URL.revokeObjectURL(url))
  }catch{}
}
async function startTalk(){
  if(recorder||!playing||paused)return
  if(!navigator.mediaDevices?.getUserMedia){toast('Microphone unavailable in this browser.');return}
  try{
    micStream??=await navigator.mediaDevices.getUserMedia({audio:true})
    const mime=MediaRecorder.isTypeSupported?.('audio/webm;codecs=opus')?'audio/webm;codecs=opus':''
    recorder=new MediaRecorder(micStream,mime?{mimeType:mime}:undefined)
    recorder.ondataavailable=async e=>{
      if(!e.data?.size)return
      const buf=await e.data.arrayBuffer(),bytes=new Uint8Array(buf)
      let str='';for(let i=0;i<bytes.length;i++)str+=String.fromCharCode(bytes[i])
      if(!solo&&connected())send({type:'voice',data:btoa(str),mime:e.data.type||'audio/webm',scope:chatScope})
    }
    recorder.start(300)
    showVoice('MIC LIVE  ·  '+chatScope.toUpperCase())
  }catch{toast('Allow microphone access to use voice chat.')}
}
function stopTalk(){
  if(!recorder)return
  try{if(recorder.state!=='inactive')recorder.stop()}catch{}
  recorder=null;showVoice(null)
}
function sendChat(text,scope=chatScope){
  const clean=text.trim().slice(0,120)
  if(!clean)return
  if(solo){pushChat(config.name,0,clean,scope);effect(660,.08,.09)}
  else if(connected())send({type:'chat',text:clean,scope})
}
function openChat(){
  if(typing||!playing||paused)return
  typing=true;keys.clear();motion();flush()
  document.exitPointerLock?.()
  $('chatScope').textContent=chatScope.toUpperCase()
  $('chatForm').hidden=false;$('chatInput').value='';$('chatInput').focus()
}
function closeChat(){
  if(!typing)return
  typing=false;$('chatForm').hidden=true;$('chatInput').blur()
  if(playing&&!paused)lock()
}
$('chatForm').onsubmit=e=>{
  e.preventDefault()
  sendChat($('chatInput').value)
  closeChat()
}
$('chatInput').onkeydown=e=>{
  if(e.code==='Tab'){e.preventDefault();chatScope=chatScope==='all'?'team':'all';$('chatScope').textContent=chatScope.toUpperCase()}
  if(e.code==='Escape'){e.preventDefault();closeChat()}
  e.stopPropagation()
}
const connected=()=>ws?.readyState===1
function send(data){
  if(connected())ws.send(JSON.stringify(data))
  else toast('Connecting to the match server…')
}
function startLocalMatch(size=5){
  prepare()
  const m=match(size)
  m.public=true
  m.players[0].name=config.name;m.players[0].bot=false
  start(m)
  solo=state=m
  slot=0;playing=true;paused=false;keys.clear()
  a={yaw:0,pitch:.16,style:a.style||0,cx:0,cy:0}
  previous=null
  $('home').hidden=true;game.hidden=false;$('comms').hidden=false
  accumulator=0;frameTime=performance.now()
  music.start(config.music!==false)
  lock();frameId=requestAnimationFrame(draw)
}
function request(type,code,size=5,isPublic=false){
  prepare();music.unlock()
  if(connected()){
    if(type==='quick'){toast('Auto-matching '+size+'v'+size+'…');lock()}
    send({type,code,size,public:isPublic,name:config.name})
  }else if(type==='quick'){
    // Static hosting (e.g. Vercel): instant auto-matchmaking into a local 5v5/3v3 match with AI squads!
    toast('Match found — starting '+size+'v'+size+'!')
    startLocalMatch(size)
  }else{
    toast('Online rooms require a live WebSocket server (set VITE_WS_URL). Quick 5v5 & 3v3 work locally!')
  }
}
function placeBall(action){
  if(action)resetPractice(solo,action)
  a={yaw:solo.players[0].yaw,pitch:.16,style:a.style,cx:a.cx||0,cy:a.cy||0}
  motion()
  previous=null
}
$('practice').onclick=()=>{
  prepare()
  solo=state=practice(config.name)
  slot=0;playing=true;paused=false;keys.clear();a.style=0;placeBall()
  $('home').hidden=true;game.hidden=false;$('comms').hidden=false
  accumulator=0;frameTime=performance.now()
  music.start(config.music!==false)
  lock();frameId=requestAnimationFrame(draw)
}
$('quick').onclick=()=>request('quick',undefined,5)
$('quick3').onclick=()=>request('quick',undefined,3)
$('create').onclick=()=>{
  dialog('Create online room','<p class="muted">Choose match format. Empty slots stay open for online players to join (bots only fill leftover spots on Start):</p>'+btn('c5','Public 5v5 Room',true)+btn('c3','Public 3v3 Room')+btn('p5','Private 5v5 Room')+btn('p3','Private 3v3 Room'))
  $('c5').onclick=()=>{close();request('create',undefined,5,true)}
  $('c3').onclick=()=>{close();request('create',undefined,3,true)}
  $('p5').onclick=()=>{close();request('create',undefined,5,false)}
  $('p3').onclick=()=>{close();request('create',undefined,3,false)}
}
$('join').onclick=()=>{
  dialog('Join online room','<div id="roomList" class="muted" style="margin-bottom:14px">Loading live rooms…</div><form id="enter"><input id="code" type="text" placeholder="ROOM CODE" aria-label="Room code" pattern="[A-Za-z0-9]{5}" maxlength="5" required autocomplete="off">'+btn('confirm','Join by code',true)+'</form>')
  $('code').focus()
  $('enter').onsubmit=e=>{e.preventDefault();request('join',$('code').value.trim())}
  if(connected())send({type:'rooms'})
  else $('roomList').textContent='Connect a WebSocket server (VITE_WS_URL) to browse live online rooms.'
}
function teams(m){
  const inLobby=m.phase==='lobby'
  return '<div class="grid teams">'+['Blue','Red'].map((team,i)=>'<div><h3>'+team+' &nbsp; '+(inLobby?'':m.score[i])+'</h3>'+
    m.players.filter(p=>p.team===i).map(p=>{
      if(inLobby&&p.bot&&!p.keeper){
        return '<div class="key" style="opacity:.52"><em>Open slot — waiting…</em><span>OPEN</span></div>'
      }
      return '<div class="key">'+p.name+(slot===p.i?' (You)':'')+'<span>'+(p.keeper?'AI keeper':p.bot?'Bot':m.host===p.i?'Host':'Player')+(m.phase==='end'?' · '+p.goals:'')+'</span></div>'
    }).join('')+'</div>').join('')+'</div>'
}
function lobby(m){
  const host=m.host===slot,fmt=(m.teamSize||5)+'v'+(m.teamSize||5)
  const humanCount=m.players.filter(p=>!p.bot).length,maxHumans=m.players.filter(p=>!p.keeper).length
  const title=(m.public?'Public ':'Private ')+fmt+' room ('+humanCount+'/'+maxHumans+')'
  dialog(title,'<div>Room code<button id="copy">'+m.code+'</button><button id="copyLink" style="margin-left:14px;color:var(--aqua);font:700 14px var(--font);letter-spacing:.08em;display:inline-flex">COPY INVITE LINK</button></div>'+teams(m)+'<p class="muted" style="margin-top:18px">Share the room code or invite link so online players can join open slots. Any remaining open slots fill with AI when the match starts.</p>'+btn('swap','Switch team')+(host?btn('start','Start match',true):'<p class="muted">Waiting for the host to start…</p>'),leave,true)
  $('copy').append(createElement(Copy))
  $('copy').onclick=async()=>{try{await navigator.clipboard.writeText(m.code);toast('Room code copied')}catch{toast('Room code   '+m.code)}}
  $('copyLink').onclick=async()=>{
    const url=location.origin+location.pathname+'?room='+m.code
    try{await navigator.clipboard.writeText(url);toast('Invite link copied!')}catch{toast(url)}
  }
  $('swap').onclick=()=>send({type:'switch'})
  if(host)$('start').onclick=()=>{lock();send({type:'start'})}
}
function lock(){
  try{game.requestPointerLock?.()?.catch(()=>{})}catch{}
}
function leave(){
  music.stop();stopTalk();closeChat()
  if(!solo&&connected())send({type:'leave'})
  cancelAnimationFrame(frameId);solo=null;frames.length=0
  state=previous=slot=undefined;playing=paused=false;lastSeq=-1;document.exitPointerLock?.()
  keys.clear();$('home').hidden=false;game.hidden=true;$('comms').hidden=true;$('chatLog').innerHTML='';close()
}
function end(m){
  music.stop()
  playing=false;cancelAnimationFrame(frameId);document.exitPointerLock?.()
  const team=m.players[slot].team
  dialog(m.score[0]===m.score[1]?'Draw':m.score[team]>m.score[1-team]?'Victory':'Defeat',
    teams(m)+(m.public||slot===m.host?btn('again',m.public?'Quick match':'Rematch',true):'<p class="muted">Waiting for host…</p>')+btn('exit','Main menu'),leave,true)
  $('exit').onclick=leave
  if($('again'))$('again').onclick=()=>{if(m.public){const sz=m.teamSize||5;leave();request('quick',undefined,sz)}else{lock();send({type:'start'})}}
}
let wsRetries=0
function connect(){
  const wsUrl=import.meta.env.VITE_WS_URL||((location.protocol==='https:'?'wss://':'ws://')+location.host+'/match')
  try{ws=new WebSocket(wsUrl)}catch{
    $('status').textContent='Local AI Ready';$('status').className='live';return
  }
  ws.onopen=()=>{
    wsRetries=0;$('status').textContent='Online';$('status').className='live';send({type:'ping',t:Date.now()})
    const invite=new URLSearchParams(location.search).get('room')
    if(invite&&!playing&&!solo){
      history.replaceState(null,'',location.pathname)
      request('join',invite.trim().toUpperCase())
    }
  }
  ws.onclose=()=>{
    if(!solo&&(state||slot!=null)){leave();toast('Connection lost. Reconnecting…')}
    wsRetries++
    if(wsRetries>=2&&!import.meta.env.VITE_WS_URL){
      // Static host (e.g. Vercel) detected: switch cleanly to Local AI mode instead of spamming reconnects.
      $('status').textContent='Local AI Ready';$('status').className='live';$('ping').textContent=''
      return
    }
    $('status').className='';$('status').textContent='Connecting';$('ping').textContent=''
    setTimeout(connect,1500)
  }
  ws.onmessage=e=>{
    const m=JSON.parse(e.data)
    if(m.error)return toast(m.error)
    if(m.type==='leaderboard'){
      const box=$('lbRows')
      if(box)box.innerHTML=renderBoard(m.board)
      return
    }
    if(m.type==='rooms'){
      const box=$('roomList')
      if(box){
        const open=(m.rooms||[]).filter(r=>r.public&&r.humans<r.max)
        if(!open.length){box.innerHTML='<p class="muted">No open public rooms right now — create one or enter a code below.</p>'}
        else{
          box.innerHTML='<h3>Live Online Rooms</h3>'+open.map(r=>'<div class="key"><span>'+r.code+' · '+r.size+'v'+r.size+' ('+r.humans+'/'+r.max+') · '+(r.phase==='lobby'?'LOBBY':'LIVE')+'</span><button class="btn go" style="width:auto;margin:0;padding:5px 14px;font-size:15px" data-join="'+r.code+'">Join</button></div>').join('')
          box.querySelectorAll('[data-join]').forEach(b=>b.onclick=()=>{close();request('join',b.dataset.join)})
        }
      }
      return
    }
    if(m.type==='chat'){pushChat(m.name,m.team,m.text,m.scope);effect(640,.08,.08);return}
    if(m.type==='voice'){playVoice(m.data,m.mime,m.name);return}
    if(m.pong){ping=Date.now()-m.pong;$('ping').textContent=ping+' ms';return}
    if(solo)return
    if(m.slot!=null){slot=m.slot;return}
    if(slot==null)return
    previous=state;state=m;received=performance.now()
    if(m.phase==='lobby')return lobby(m)
    if(m.phase==='end')return end(m)
    if(!playing||m.round!==previous?.round){
      a={yaw:m.players[slot].team?Math.PI:0,pitch:.16,style:playing?a.style:0}
      previous=null;frames.length=0;playback=m.clock;frameTime=performance.now()
      if(!playing){close();$('home').hidden=true;game.hidden=false;$('comms').hidden=false;paused=false;playing=true;keys.clear();music.start(config.music!==false);frameId=requestAnimationFrame(draw)}
      flush()
    }
    frames.push(m)
    if(frames.length>8)frames.shift()
    soundEvent(m)
  }
}
function soundEvent(m){
    if(m.event&&m.seq!==lastSeq){
      lastSeq=m.seq
      if(m.event.name==='Goal'){
        effect(200,.68,.28)
        const scorer=m.players[m.event.i]
        if(scorer&&!scorer.bot&&(m.practice||scorer.team===m.scoring))recordGoal(scorer.name)
      }
      else if(m.event.name==='Free kick')effect(1350,.32,.22)
      else if(m.event.name==='Mark'&&m.players[m.event.i]?.team===state?.players[slot]?.team)effect(740,.11,.14)
      else if(m.event.name==='Post')effect(880,.19,.24)
      else if(m.event.name==='Tackle')effect(95,.22,.28)
      else if(m.event.name==='Slide')effect(240,.18,.22)
      else if(m.event.name==='Block')effect(125,.12,.18)
      else if(['Shot','Pass','Curve','Knuckle','Header','Volley','Save'].includes(m.event.name))effect(155,.15,.2)
      else if(m.event.i===slot)effect(390,.21)
    }
}
connect()
setInterval(()=>{if(connected())send({type:'ping',t:Date.now()})},4000)
function flush(){
  if(solo||!playing||!connected())return
  send({...a,type:'input'})
  lastSend=performance.now();clearTaps(a)
}
function resume(){
  close();paused=false;music.start(config.music!==false);lock()
}
function pause(){
  if(!playing)return
  paused=true;music.stop();keys.clear();a={style:a.style,yaw:a.yaw,pitch:a.pitch};flush()
  document.exitPointerLock?.()
  const info=solo?.practice?'Practice paused.':solo?'Match paused.':('The match continues live.'+(state.public?'':' Room code '+state.code))
  dialog(solo?.practice?'Solo practice':'Match menu','<p class="muted">'+info+'</p>'+btn('resume','Resume',true)+btn('keys','Controls')+btn('options','Settings')+btn('exit',solo?.practice?'End practice':'Leave match'),resume)
  $('resume').onclick=resume;$('exit').onclick=leave;$('keys').onclick=()=>controls(pause);$('options').onclick=()=>settings(pause)
}
document.onpointerlockchange=()=>{
  const was=locked;locked=document.pointerLockElement===game
  if(was&&!locked&&playing&&!paused&&!typing)pause()
}
window.onblur=()=>{if(playing&&!paused)pause()}
function motion(){
  const run=a.run&&a.f>0
  a.f=+keys.has('KeyW')-keys.has('KeyS')
  a.r=+keys.has('KeyD')-keys.has('KeyA')
  a.run=keys.has('ShiftLeft')||keys.has('ShiftRight')
  if(!run&&a.run&&a.f>0)a.dash=true
  a.low=keys.has('ControlLeft')||keys.has('ControlRight')
  a.alt=keys.has('AltLeft')||keys.has('AltRight')
  a.board=keys.has('Tab')
}
function choose(n){
  a.style=(n+4)%4;a.changed=performance.now();effect(620+90*a.style)
  flush()
}
document.onkeydown=e=>{
  if(e.code==='Escape'&&!e.repeat){
    if(!overlay.hidden)escapeAction?.()
    else if(playing)pause()
    return
  }
  if(!playing||paused||typing)return
  e.preventDefault()
  if(e.repeat)return
  if(e.code==='Enter'){openChat();return}
  if(e.code==='KeyB'){startTalk();return}
  if(e.code==='KeyH'){sendChat('Pass to me!','team');return}
  if(e.code==='KeyJ'){sendChat('I got it!','team');return}
  if(e.code==='KeyK'){sendChat('Nice shot!','all');return}
  keys.add(e.code);motion()
  if(solo?.practice&&['KeyR','KeyT','KeyV','KeyG'].includes(e.code)){
    placeBall(e.code==='KeyV'?'next':e.code==='KeyG'?'keeper':'reset')
    return
  }
  if(e.code==='KeyF')a.mark=true
  if(e.code==='Backspace'){a.cx=0;a.cy=0}
  if(e.code==='Space')a.jump=true
  if(e.code==='KeyS')a.back=true
  if(e.code==='KeyR'){
    const p=state.players[slot],b=state.ball
    if(b.owner!==slot)a.yaw=Math.atan2(b.x-p.x,p.z-b.z)
    a.pitch=.19
  }
  if(/^Digit[1234]$/.test(e.code))choose(+e.code[5]-1)
  if(/^Key[QECX]$/.test(e.code))a[e.code[3].toLowerCase()]=true
  flush()
}
document.onkeyup=e=>{if(e.code==='KeyB')stopTalk();if(!playing||paused||typing)return;keys.delete(e.code);motion();flush()}
game.oncontextmenu=e=>e.preventDefault()
game.onwheel=e=>{e.preventDefault();if(playing&&!paused&&e.deltaY)choose(a.style+Math.sign(e.deltaY))}
game.onmousedown=e=>{
  if(!playing||paused)return
  if(!locked)lock()
  if(keys.has('Space')||state.players[slot].y>.1)a.air=e.button===2?2:1
  else if(e.button===0){
    const me=state.players[slot]
    if(tackleTarget(state,{...me,yaw:a.yaw})||a.low&&Math.hypot(me.vx,me.vz)>2.2){a.slide=true}
    else{a.shoot=true;a.origin=a.yaw}
  }
  else if(e.button===2)a.pass=true
  flush()
}
document.onmouseup=e=>{
  if(playing&&!paused&&e.button===0&&a.shoot){a.shoot=false;a.release=true;flush()}
}
document.onmousemove=e=>{
  if(!playing||paused||(!locked&&e.target!==game))return
  const factor=.000065*config.sensitivity
  if(e.altKey||keys.has('AltLeft')||keys.has('AltRight')){
    // Holding Alt + moving mouse selects the ball strike contact point (works running or standing!).
    const nx=(a.cx||0)+e.movementX*.0045,ny=(a.cy||0)-e.movementY*.0045
    const mag=Math.hypot(nx,ny),lim=.92
    a.cx=mag>lim?nx/mag*lim:nx;a.cy=mag>lim?ny/mag*lim:ny
    a.alt=true
    return
  }
  a.alt=false
  a.yaw+=e.movementX*factor;a.yaw=Math.atan2(Math.sin(a.yaw),Math.cos(a.yaw))
  a.pitch=clamp(a.pitch+e.movementY*factor,-.44,.86)
}
function draw(t){
  if(!playing)return
  if(!paused&&!solo?.practice&&keys.has('KeyR')&&state.ball.owner!==slot){
    const p=state.players[slot],b=state.ball
    a.yaw=Math.atan2(b.x-p.x,p.z-b.z)
    a.pitch=clamp(Math.atan2(1.54+p.y-b.y,Math.hypot(b.x-p.x,b.z-p.z))*.72,-.4,.72)
  }
  const dt=clamp((t-frameTime)*.001,0,.1)
  frameTime=t
  if(solo){
    if(!paused){
      accumulator+=dt
      while(accumulator>=STEP){
        previous={...solo,players:solo.players.map(p=>({...p})),ball:{...solo.ball}}
        step(solo,[a]);clearTaps(a)
        for(const p of solo.players)p.v=Math.hypot(p.vx,p.vz)
        if(solo.phase==='end'){end(solo);return}
        if(solo.round!==previous.round){
          if(solo.practice)placeBall()
          else{a={yaw:0,pitch:.16,style:a.style,cx:0,cy:0};previous=null}
        }
        accumulator-=STEP
        soundEvent(solo)
      }
    }
    render(game,solo,previous,accumulator/STEP,slot,a,config,0,t)
  }else{
    if(t-lastSend>=20)flush()
    // Advance continuously in server time. Absorb network jitter rather than
    // starting a new interpolation on every WebSocket message.
    const target=state.clock+(performance.now()-received)*.001-.05
    const drift=target-playback
    playback=clamp(drift>.15?target:playback+dt*clamp(1+drift*3,.9,1.1),frames[0].clock,state.clock)
    while(frames.length>2&&frames[1].clock<=playback)frames.shift()
    const first=frames[0],next=frames[1]||first
    const alpha=clamp((playback-first.clock)/Math.max(.001,next.clock-first.clock),0,1)
    render(game,next,first,alpha,slot,a,config,ping,t)
  }
  frameId=requestAnimationFrame(draw)
}
