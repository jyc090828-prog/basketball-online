const express=require('express');
const http=require('http');
const {Server}=require('socket.io');
const crypto=require('crypto');
const app=express();const server=http.createServer(app);const io=new Server(server,{cors:{origin:true}});
const rooms=new Map();
app.use(express.static(__dirname));
app.get('/health',(req,res)=>res.json({ok:true,rooms:rooms.size}));
function code(){let s;do{s=crypto.randomBytes(3).toString('hex').toUpperCase();}while(rooms.has(s));return s;}
function leave(socket){const c=socket.data.room;if(!c)return;const r=rooms.get(c);if(r){r.players=r.players.filter(x=>x!==socket.id);r.ready.delete(socket.id);socket.to(c).emit('opponent-left');if(!r.players.length)rooms.delete(c);}socket.leave(c);socket.data.room=null;}
io.on('connection',socket=>{
 socket.on('create-room',()=>{leave(socket);const c=code();rooms.set(c,{players:[socket.id],ready:new Set(),started:false,host:socket.id});socket.join(c);socket.data.room=c;socket.emit('room-created',{code:c});});
 socket.on('join-room',({code:c}={})=>{c=String(c||'').toUpperCase();const r=rooms.get(c);if(!r||r.players.length>=2||r.started){socket.emit('room-error',{message:'방이 없거나 이미 가득 찼습니다.'});return;}leave(socket);r.players.push(socket.id);socket.join(c);socket.data.room=c;socket.emit('room-joined',{code:c});socket.to(c).emit('opponent-joined');});
 socket.on('ready',()=>{const c=socket.data.room,r=rooms.get(c);if(!r)return;r.ready.add(socket.id);io.to(c).emit('ready-state',{count:r.ready.size});if(r.players.length===2&&r.ready.size===2&&!r.started){r.started=true;const hostTeam=Math.random()<.5?0:1;io.to(r.players[0]).emit('match-start',{team:hostTeam});io.to(r.players[1]).emit('match-start',{team:1-hostTeam});}});
 socket.on('game-input',d=>{const c=socket.data.room,r=rooms.get(c);if(!r||!r.started||!d||socket.id===r.host)return;io.to(r.host).emit('game-input',d);});
 socket.on('game-state',s=>{const c=socket.data.room,r=rooms.get(c);if(!r||!r.started||socket.id!==r.host)return;socket.to(c).emit('game-state',s);});
 socket.on('leave-room',()=>leave(socket));socket.on('disconnect',()=>leave(socket));
});
const port=process.env.PORT||3000;server.listen(port,()=>console.log(`Basketball online server listening on ${port}`));
