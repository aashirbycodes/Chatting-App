import 'dotenv/config';
import express from 'express';
import http from 'http';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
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
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: CLIENT_URL, credentials: true } });
app.set('io', io);

app.use(cors({ origin: CLIENT_URL }));
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use('/api', authRoutes);
app.use('/api', uploadRoutes);
app.use('/api/chats', chatRoutes);

// production: built frontend serve karo
const dist = path.join(__dirname, '../client/dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (_q, s) => s.sendFile(path.join(dist, 'index.html')));
}

/* ---------------- Socket.io ---------------- */
io.use(async (socket, next) => {
  try {
    const { id } = jwt.verify(socket.handshake.auth.token, process.env.JWT_SECRET);
    const user = await User.findById(id).select('name');
    if (!user) throw new Error('no user');
    socket.userId = String(user._id);
    socket.userName = user.name;
    next();
  } catch { next(new Error('unauthorized')); }
});

const online = new Map(); // userId -> Set(socketId)
const isMember = (chatId, userId) =>
  mongoose.isValidObjectId(chatId) ? Chat.exists({ _id: chatId, members: userId }) : null;

async function leaveCall(socket, chatId) {
  const room = 'call:' + chatId;
  socket.leave(room);
  socket.to(room).emit('call:peer-left', { socketId: socket.id });
  const left = await io.in(room).fetchSockets();
  if (!left.length) io.to('chat:' + chatId).emit('call:ended', { chatId });
}

io.on('connection', async (socket) => {
  const uid = socket.userId;

  socket.on('message:send', async ({ chatId, type = 'text', text, fileUrl, fileName }) => {
    if (!(await isMember(chatId, uid))) return;
    if (!['text', 'voice', 'image', 'file'].includes(type)) return;
    if (type === 'text' && !(text || '').trim()) return;
    if (type !== 'text' && !(fileUrl || '').startsWith('/uploads/')) return;
    const msg = await Message.create({
      chat: chatId, sender: uid, type,
      text: type === 'text' ? text.trim().slice(0, 5000) : undefined,
      fileUrl: type === 'text' ? undefined : fileUrl,
      fileName
    });
    await msg.populate('sender', 'name');
    await Chat.updateOne({ _id: chatId }, { $set: { updatedAt: new Date() } });
    io.to('chat:' + chatId).emit('message:new', msg.toJSON());
  });

  socket.on('typing', ({ chatId }) => {
    socket.to('chat:' + chatId).emit('typing', { chatId, name: socket.userName });
  });

  // ---- video call signaling (mesh WebRTC) ----
  socket.on('call:join', async ({ chatId }) => {
    if (!(await isMember(chatId, uid))) return;
    const room = 'call:' + chatId;
    const existing = (await io.in(room).fetchSockets())
      .filter((s) => s.id !== socket.id)
      .map((s) => ({ socketId: s.id, name: s.userName }));
    socket.join(room);
    socket.emit('call:peers', existing);
    if (!existing.length) io.to('chat:' + chatId).emit('call:started', { chatId, by: socket.userName });
  });

  socket.on('call:signal', ({ to, data }) => {
    io.to(to).emit('call:signal', { from: socket.id, name: socket.userName, data });
  });

  socket.on('call:leave', ({ chatId }) => leaveCall(socket, chatId));

  socket.on('disconnecting', () => {
    for (const room of socket.rooms) if (room.startsWith('call:')) leaveCall(socket, room.slice(5));
  });

  socket.on('disconnect', () => {
    const set = online.get(uid);
    if (!set) return;
    set.delete(socket.id);
    if (!set.size) { online.delete(uid); io.emit('presence:update', { userId: uid, online: false }); }
  });

  // rooms join + presence
  socket.join('user:' + uid);
  if (!online.has(uid)) online.set(uid, new Set());
  online.get(uid).add(socket.id);
  const chats = await Chat.find({ members: uid }).select('_id');
  chats.forEach((c) => {
    socket.join('chat:' + c._id);
    if (io.sockets.adapter.rooms.has('call:' + c._id)) socket.emit('call:started', { chatId: String(c._id) });
  });
  socket.emit('presence:list', [...online.keys()]);
  io.emit('presence:update', { userId: uid, online: true });
});

/* ---------------- Start ---------------- */
const PORT = process.env.PORT || 5000;
mongoose.connect(process.env.MONGO_URI)
  .then(() => server.listen(PORT, () => console.log('Server chal gaya: http://localhost:' + PORT)))
  .catch((e) => { console.error('MongoDB connect nahi hua:', e.message); process.exit(1); });
