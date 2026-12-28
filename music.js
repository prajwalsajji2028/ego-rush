// Original 100% copyright-free procedural Melodic EDM / Progressive House soundtrack (128 BPM).
// Synthesized in real time via Web Audio API — punchy 4-on-the-floor kick, sidechain-pumped supersaw chords,
// off-beat hi-hats, claps, driving bassline, and uplifting melodic pluck lead.
const BPM=128,STEP_S=60/BPM/4 // 16th-note grid (~117 ms)
// Euphoric EDM progression: Fm -> Db -> Ab -> Eb
const CHORDS=[
  [174.61, 207.65, 261.63, 349.23], // Fm
  [138.59, 174.61, 207.65, 277.18], // Db
  [207.65, 261.63, 311.13, 415.30], // Ab
  [155.56, 196.00, 233.08, 311.13]  // Eb
]
const BASS=[87.31, 69.30, 103.83, 77.78]
// Melodic EDM pluck riff across 32 sixteenth-steps (2-bar loop)
const LEAD=[
  523.25, 0, 622.25, 523.25, 0, 466.16, 415.30, 0,
  349.23, 0, 415.30, 466.16, 0, 523.25, 0, 0,
  622.25, 0, 698.46, 622.25, 0, 523.25, 466.16, 0,
  415.30, 0, 466.16, 523.25, 0, 466.16, 415.30, 0
]

let ctx,master,pump,noiseBuf,timer,step=0,running=false,muted=false,ducked=false,volScale=.7
const targetGain=()=>running&&!muted?(ducked?.06:.28*volScale):0

function ensure(){
  if(!window.AudioContext)return null
  if(!ctx){
    ctx=new AudioContext()
    master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination)
    // Sidechain ducking bus for authentic EDM pumping feel on every kick!
    pump=ctx.createGain();pump.gain.value=1;pump.connect(master)
    // Pre-generate 0.25s white noise buffer for crisp hi-hats & claps
    const len=Math.floor(ctx.sampleRate*.25)
    noiseBuf=ctx.createBuffer(1,len,ctx.sampleRate)
    const ch=noiseBuf.getChannelData(0)
    for(let i=0;i<len;i++)ch[i]=Math.random()*2-1
  }
  if(ctx.state==='suspended')ctx.resume().catch(()=>{})
  return ctx
}
function kick(t){
  const o=ctx.createOscillator(),g=ctx.createGain()
  o.type='sine'
  o.frequency.setValueAtTime(155,t)
  o.frequency.exponentialRampToValueAtTime(44,t+.09)
  g.gain.setValueAtTime(.85,t)
  g.gain.exponentialRampToValueAtTime(.001,t+.20)
  o.connect(g).connect(master);o.start(t);o.stop(t+.21)
  // Trigger EDM sidechain pump on chords/bass/lead
  pump.gain.cancelScheduledValues(t)
  pump.gain.setValueAtTime(.22,t)
  pump.gain.exponentialRampToValueAtTime(1.0,t+STEP_S*2.8)
}
function hat(t,open){
  const src=ctx.createBufferSource();src.buffer=noiseBuf
  const hp=ctx.createBiquadFilter();hp.type='highpass';hp.frequency.value=open?7200:8800
  const g=ctx.createGain(),dur=open?.11:.035
  g.gain.setValueAtTime(open?.20:.09,t)
  g.gain.exponentialRampToValueAtTime(.001,t+dur)
  src.connect(hp).connect(g).connect(master);src.start(t);src.stop(t+dur+.01)
}
function clap(t){
  const src=ctx.createBufferSource();src.buffer=noiseBuf
  const bp=ctx.createBiquadFilter();bp.type='bandpass';bp.frequency.value=1450;bp.Q.value=1.1
  const g=ctx.createGain()
  g.gain.setValueAtTime(.34,t)
  g.gain.exponentialRampToValueAtTime(.001,t+.13)
  src.connect(bp).connect(g).connect(master);src.start(t);src.stop(t+.14)
}
function supersaw(t,freqs,dur,vol){
  const f=ctx.createBiquadFilter(),g=ctx.createGain()
  f.type='lowpass'
  f.frequency.setValueAtTime(2200,t)
  f.frequency.exponentialRampToValueAtTime(950,t+dur)
  g.gain.setValueAtTime(.001,t)
  g.gain.linearRampToValueAtTime(vol,t+.025)
  g.gain.exponentialRampToValueAtTime(.001,t+dur)
  f.connect(g).connect(pump)
  for(const hz of freqs){
    for(const det of [-7,7]){
      const o=ctx.createOscillator()
      o.type='sawtooth';o.frequency.setValueAtTime(hz,t);o.detune.setValueAtTime(det,t)
      o.connect(f);o.start(t);o.stop(t+dur+.02)
    }
  }
}
function bass(t,hz,dur){
  const o=ctx.createOscillator(),f=ctx.createBiquadFilter(),g=ctx.createGain()
  o.type='sawtooth';o.frequency.setValueAtTime(hz,t)
  f.type='lowpass';f.frequency.setValueAtTime(480,t);f.frequency.exponentialRampToValueAtTime(160,t+dur)
  g.gain.setValueAtTime(.32,t);g.gain.exponentialRampToValueAtTime(.001,t+dur)
  o.connect(f).connect(g).connect(pump);o.start(t);o.stop(t+dur+.01)
}
function pluck(t,hz){
  const o=ctx.createOscillator(),f=ctx.createBiquadFilter(),g=ctx.createGain()
  o.type='triangle';o.frequency.setValueAtTime(hz,t)
  f.type='lowpass';f.frequency.setValueAtTime(3600,t);f.frequency.exponentialRampToValueAtTime(850,t+.22)
  g.gain.setValueAtTime(.22,t);g.gain.exponentialRampToValueAtTime(.001,t+.24)
  o.connect(f).connect(g).connect(pump);o.start(t);o.stop(t+.25)
}
function tick(){
  if(!running||!ctx||ctx.state!=='running')return
  const t=ctx.currentTime+.025,s=step%16,bar=Math.floor(step/16)%4
  // 4-on-the-floor house kick
  if(s%4===0)kick(t)
  // Clap on beats 2 & 4
  if(s===4||s===12)clap(t)
  // Crisp off-beat open hi-hat + subtle 16th closed hat
  if(s%4===2)hat(t,true)
  else if(s%2===1)hat(t,false)
  // Sidechain-pumped progressive house supersaw chords
  if(s===0||s===6||s===12)supersaw(t,CHORDS[bar],STEP_S*5.5,.11)
  // Driving off-beat EDM bassline
  if(s%2===0)bass(t,BASS[bar]*(s===14?1.5:1),STEP_S*1.65)
  // Uplifting melodic pluck lead
  const note=LEAD[step%LEAD.length]
  if(note)pluck(t,note)
  step++
}
export const music={
  unlock(){
    if(!ensure())return
    if(ctx.state==='suspended')ctx.resume().catch(()=>{})
    if(running&&master)master.gain.setTargetAtTime(targetGain(),ctx.currentTime,.08)
  },
  start(enabled=true){
    muted=!enabled
    if(!ensure())return
    running=true
    if(ctx.state==='suspended')ctx.resume().catch(()=>{})
    if(master)master.gain.setTargetAtTime(targetGain(),ctx.currentTime,.08)
    if(!timer){tick();timer=setInterval(tick,STEP_S*1000)}
  },
  stop(){
    running=false
    clearInterval(timer);timer=null
    if(master&&ctx)master.gain.setTargetAtTime(0,ctx.currentTime,.08)
  },
  setEnabled(enabled){
    muted=!enabled
    if(master&&ctx)master.gain.setTargetAtTime(targetGain(),ctx.currentTime,.08)
  },
  setVolume(pct){
    volScale=Math.max(0,Math.min(1,pct/100))
    if(master&&ctx)master.gain.setTargetAtTime(targetGain(),ctx.currentTime,.06)
  },
  duck(on){
    ducked=!!on
    if(master&&ctx)master.gain.setTargetAtTime(targetGain(),ctx.currentTime,.06)
  }
}
