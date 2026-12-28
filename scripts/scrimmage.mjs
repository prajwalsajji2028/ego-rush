import {match,start,step} from '../match.js'
const m=match();start(m)
let prev=0, passes=0,received=0,shots=0,goals=0,kept=0,tackles=0,last
for(let i=0;i<14000&&m.phase!=='end';i++){
  step(m,[])
  if(last!=null&&m.ball.target==null){
    if(m.ball.last===last)received++
    last=null
  }
  if(m.seq!==prev){
    prev=m.seq
    if(m.event.name==='Pass'){passes++;last=m.ball.target}
    if(m.event.name==='Shot')shots++
    if(m.event.name==='Goal')goals++
    if(m.event.name==='Save')kept++
    if(m.event.name==='Tackle')tackles++
  }
}
console.log({passes,received,shots,goals,kept,tackles,score:m.score})
