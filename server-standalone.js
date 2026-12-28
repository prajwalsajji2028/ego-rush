import {createServer} from 'node:http'
import {attach} from './server.js'

// Standalone WebSocket match server for deploying online multiplayer (Render, Railway, Fly.io).
// Point the Vercel frontend to it with VITE_WS_URL=wss://<your-host>/match
const port=Number(process.env.PORT)||3001
const server=createServer((req,res)=>{
  if(req.url==='/health'){
    res.writeHead(200,{'content-type':'application/json'})
    res.end(JSON.stringify({ok:true,service:'ego-rush-match-server'}))
    return
  }
  res.writeHead(200,{'content-type':'text/plain'})
  res.end('Ego Rush WebSocket Match Server — connect via /match')
})
attach(server)
server.listen(port,'0.0.0.0',()=>{
  console.log('Ego Rush match server listening on port '+port)
})
