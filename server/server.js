import dotenv from 'dotenv';
import express from 'express';
import http from 'http';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';

import authRoutes from './routes/auth.js';
import chatRoutes from './routes/chats.js';
import uploadRoutes from './routes/upload.js';
import User from './models/User.js';
import Chat from './models/Chat.js';
import Message from './models/Message.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '.env') });
const CLIENT_URLS = [...new Set([
  ...(process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  'https://chatting-app-gwie.vercel.app'
])];
const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: CLIENT_URLS,
    credentials: true
  },
  transports: ['websocket']
});

app.set('io', io);
app.use(cors({
  origin: CLIENT_URLS,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true
}));
app.use(express.json());

let mongoPromise = null;

async function connectDB() {
  if (mongoose.connection.readyState === 1) return;
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI environment variable missing');
  }
  if (!mongoPromise) {
    mongoPromise = mongoose.connect(process.env.MONGO_URI).catch((error) => {
      mongoPromise = null;
      throw error;
    });
  }
  await mongoPromise;
}

app.use(async (_req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (error) {
    console.error('MongoDB connection error:', error.message);
    res.status(503).json({
      success: false,
      error: 'Database temporarily unavailable'
    });
  }
});

app.get('/', (_req, res) => {
  res.redirect('/api/health');
});

app.get('/api/health', (_req, res) => {
  res.json({
    success: true,
    message: 'Chat backend is running',
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected'
  });
});

app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use('/api', authRoutes);
app.use('/api', uploadRoutes);
app.use('/api/chats', chatRoutes);

io.use(async (socket, next) => {
  try {
    await connectDB();
    const token = socket.handshake.auth?.token;
    if (!token) throw new Error('Token missing');

    const { id } = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(id).select('name');
    if (!user) throw new Error('User not found');

    socket.userId = String(user._id);
    socket.userName = user.name;
    next();
  } catch (error) {
    console.error('Socket authentication error:', error.message);
    next(new Error('unauthorized'));
  }
});

const online = new Map();
const isMember = (chatId, userId) => mongoose.isValidObjectId(chatId)
  ? Chat.exists({ _id: chatId, members: userId })
  : null;

async function leaveCall(socket, chatId) {
  const room = 'call:' + chatId;
  socket.leave(room);
  socket.to(room).emit('call:peer-left', { socketId: socket.id });
  const remaining = await io.in(room).fetchSockets();
  if (!remaining.length) io.to('chat:' + chatId).emit('call:ended', { chatId });
}

io.on('connection', async (socket) => {
  try {
    const uid = socket.userId;

    socket.on('message:send', async ({ chatId, type = 'text', text, fileUrl, fileName }) => {
      try {
        if (!(await isMember(chatId, uid))) return;
        if (!['text', 'voice', 'image', 'file'].includes(type)) return;
        if (type === 'text' && !(text || '').trim()) return;
        if (type !== 'text' && !(fileUrl || '').startsWith('/uploads/')) return;

        const message = await Message.create({
          chat: chatId,
          sender: uid,
          type,
          text: type === 'text' ? text.trim().slice(0, 5000) : undefined,
          fileUrl: type === 'text' ? undefined : fileUrl,
          fileName
        });
        await message.populate('sender', 'name');
        await Chat.updateOne({ _id: chatId }, { $set: { updatedAt: new Date() } });
        io.to('chat:' + chatId).emit('message:new', message.toJSON());
      } catch (error) {
        console.error('Message send error:', error.message);
        socket.emit('message:error', { error: 'Message could not be sent' });
      }
    });

    socket.on('typing', ({ chatId }) => {
      socket.to('chat:' + chatId).emit('typing', { chatId, name: socket.userName });
    });

    socket.on('call:join', async ({ chatId }) => {
      try {
        if (!(await isMember(chatId, uid))) return;
        const room = 'call:' + chatId;
        const peers = (await io.in(room).fetchSockets())
          .filter((peer) => peer.id !== socket.id)
          .map((peer) => ({ socketId: peer.id, name: peer.userName }));
        socket.join(room);
        socket.emit('call:peers', peers);
        if (!peers.length) {
          io.to('chat:' + chatId).emit('call:started', { chatId, by: socket.userName });
        }
      } catch (error) {
        console.error('Call join error:', error.message);
      }
    });

    socket.on('call:signal', ({ to, data }) => {
      io.to(to).emit('call:signal', { from: socket.id, name: socket.userName, data });
    });

    socket.on('call:leave', ({ chatId }) => {
      leaveCall(socket, chatId).catch((error) => {
        console.error('Call leave error:', error.message);
      });
    });

    socket.on('disconnecting', () => {
      for (const room of socket.rooms) {
        if (room.startsWith('call:')) {
          leaveCall(socket, room.slice(5)).catch((error) => {
            console.error('Disconnect call error:', error.message);
          });
        }
      }
    });

    socket.on('disconnect', () => {
      const sockets = online.get(uid);
      if (!sockets) return;
      sockets.delete(socket.id);
      if (!sockets.size) {
        online.delete(uid);
        io.emit('presence:update', { userId: uid, online: false });
      }
    });

    socket.join('user:' + uid);
    if (!online.has(uid)) online.set(uid, new Set());
    online.get(uid).add(socket.id);

    const chats = await Chat.find({ members: uid }).select('_id');
    chats.forEach((chat) => {
      socket.join('chat:' + chat._id);
      if (io.sockets.adapter.rooms.has('call:' + chat._id)) {
        socket.emit('call:started', { chatId: String(chat._id) });
      }
    });

    socket.emit('presence:list', [...online.keys()]);
    io.emit('presence:update', { userId: uid, online: true });
  } catch (error) {
    console.error('Socket connection error:', error.message);
    socket.disconnect(true);
  }
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
});

export default server;
