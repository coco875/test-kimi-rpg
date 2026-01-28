/// <reference lib="dom" />

import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { v4 as uuidv4 } from 'uuid';

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

interface Room {
  players: Map<string, { socketId: string; pc?: any }>;
}

const rooms = new Map<string, Room>();

io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  socket.on('join-room', (roomId: string, callback: (clientId: string, peers: string[]) => void) => {
    if (!rooms.has(roomId)) {
      rooms.set(roomId, { players: new Map() });
    }
    
    const room = rooms.get(roomId)!;
    const clientId = uuidv4();
    
    // Notify existing players about new peer
    const existingPeers = Array.from(room.players.keys());
    room.players.forEach((player, id) => {
      io.to(player.socketId).emit('peer-joined', clientId);
    });
    
    room.players.set(clientId, { socketId: socket.id });
    socket.join(roomId);
    
    callback(clientId, existingPeers);
  });

  // WebRTC Signaling
  socket.on('offer', (data: { targetId: string; offer: RTCSessionDescriptionInit }) => {
    const targetSocket = findSocketByClientId(data.targetId);
    if (targetSocket) {
      io.to(targetSocket).emit('offer', { 
        senderId: getClientIdBySocket(socket.id), 
        offer: data.offer 
      });
    }
  });

  socket.on('answer', (data: { targetId: string; answer: RTCSessionDescriptionInit }) => {
    const targetSocket = findSocketByClientId(data.targetId);
    if (targetSocket) {
      io.to(targetSocket).emit('answer', { 
        senderId: getClientIdBySocket(socket.id), 
        answer: data.answer 
      });
    }
  });

  socket.on('ice-candidate', (data: { targetId: string; candidate: RTCIceCandidateInit }) => {
    const targetSocket = findSocketByClientId(data.targetId);
    if (targetSocket) {
      io.to(targetSocket).emit('ice-candidate', { 
        senderId: getClientIdBySocket(socket.id), 
        candidate: data.candidate 
      });
    }
  });

  socket.on('disconnect', () => {
    rooms.forEach((room, roomId) => {
      room.players.forEach((player, clientId) => {
        if (player.socketId === socket.id) {
          room.players.delete(clientId);
          io.to(roomId).emit('peer-left', clientId);
        }
      });
    });
  });
});

function findSocketByClientId(clientId: string): string | null {
  for (const [, room] of rooms) {
    const player = room.players.get(clientId);
    if (player) return player.socketId;
  }
  return null;
}

function getClientIdBySocket(socketId: string): string | null {
  for (const [, room] of rooms) {
    for (const [clientId, player] of room.players) {
      if (player.socketId === socketId) return clientId;
    }
  }
  return null;
}

httpServer.listen(3000, () => {
  console.log('Signaling server running on port 3000');
});