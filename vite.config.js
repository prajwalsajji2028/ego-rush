import {attach} from './server.js'
const setup=({httpServer})=>{if(httpServer)attach(httpServer)}
export default {
  plugins:[{name:'match-server',configureServer:setup,configurePreviewServer:setup}],
  preview:{port:5173},
  build:{
    chunkSizeWarningLimit:600,
    rolldownOptions:{
      output:{
        codeSplitting:{
          groups:[
            {name:'three',test:/node_modules\/three/}
          ]
        }
      }
    }
  }
}
