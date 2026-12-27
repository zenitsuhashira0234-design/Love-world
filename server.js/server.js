import express from "express";
import http from "http";
import { WebSocketServer } from "ws";
import crypto from "node:crypto";

const app = express();
app.use(express.json({limit:"10kb"}));
app.use(express.static("public"));

const server = http.createServer(app);
const wss = new WebSocketServer({server});
const players = new Map();

function broadcast(data, except=null){
  const msg = JSON.stringify(data);
  wss.clients.forEach(c=>{
    if(c !== except && c.readyState === 1) c.send(msg);
  });
}

wss.on("connection", ws=>{
  if(players.size >= 50){
    ws.close();
    return;
  }

  const id = crypto.randomUUID();
  const player = {id, x:0, z:0};
  players.set(id, player);

  ws.send(JSON.stringify({
    type:"welcome",
    id,
    players:[...players.values()]
  }));

  broadcast({type:"join", player}, ws);

  ws.on("message", raw=>{
    let data;
    try{
      data = JSON.parse(raw.toString());
    }catch{
      return;
    }

    if(data.type === "move"){
      player.x = Math.max(-500, Math.min(500, Number(data.x)||0));
      player.z = Math.max(-500, Math.min(500, Number(data.z)||0));
      broadcast({type:"move", player});
    }

    if(data.type === "chat"){
      const message = String(data.message||"").slice(0,300);
      if(message.trim()){
        broadcast({
          type:"chat",
          id,
          name:"Player",
          message
        });
      }
    }
  });

  ws.on("close", ()=>{
    players.delete(id);
    broadcast({type:"leave", id});
  });
});

app.post("/api/ai", async(req,res)=>{
  const key = process.env.GEMINI_API_KEY;

  if(!key){
    return res.json({reply:"AI abhi connect nahi hua hai."});
  }

  try{
    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
      {
        method:"POST",
        headers:{
          "Content-Type":"application/json",
          "x-goog-api-key":key
        },
        body:JSON.stringify({
          contents:[{
            parts:[{
              text:"Tum LOVE WORLD ke friendly AI character ho. Hindi aur Hinglish mein natural jawab do. User: "+String(req.body.message||"").slice(0,1000)
            }]
          }]
        })
      }
    );

    const result = await response.json();

    res.json({
      reply:result.candidates?.[0]?.content?.parts?.[0]?.text || "AI se jawab nahi mila."
    });

  }catch(error){
    res.status(500).json({reply:"AI connection error."});
  }
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, ()=>{
  console.log("LOVE WORLD ONLINE");
});
