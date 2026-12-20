import { Router } from 'express';
import mongoose from 'mongoose';
import Chat from '../models/Chat.js';
import Message from '../models/Message.js';
import auth from '../middleware/auth.js';

const router = Router();
router.use(auth);

const pop = (q) => q.populate('members', 'name email').populate('admin', 'name');
const ok = mongoose.isValidObjectId;

// sab members ke sockets ko chat room mein daalo aur chat update bhejo
async function broadcast(req, chat) {
  const io = req.app.get('io');
  for (const m of chat.members) io.in('user:' + m._id).socketsJoin('chat:' + chat._id);
  io.to('chat:' + chat._id).emit('chat:updated', chat);
}

router.get('/', async (req, res) => {
  const chats = await pop(Chat.find({ members: req.userId })).lean();
  for (const c of chats) {
    c.lastMessage = await Message.findOne({ chat: c._id }).sort({ createdAt: -1 }).populate('sender', 'name').lean();
  }
  const t = (c) => new Date(c.lastMessage?.createdAt || c.updatedAt).getTime();
  chats.sort((a, b) => t(b) - t(a));
  res.json(chats);
});

router.post('/direct', async (req, res) => {
  const { userId } = req.body;
  if (!ok(userId) || userId === req.userId) return res.status(400).json({ error: 'Ghalat user' });
  let chat = await Chat.findOne({ isGroup: false, members: { $all: [req.userId, userId], $size: 2 } });
  if (!chat) chat = await Chat.create({ isGroup: false, members: [req.userId, userId] });
  chat = await pop(Chat.findById(chat._id));
  await broadcast(req, chat);
  res.json(chat);
});

router.post('/group', async (req, res) => {
  const { name, members = [] } = req.body;
  if (!name || !name.trim()) return res.status(400).json({ error: 'Group ka naam do' });
  const ids = [...new Set([req.userId, ...members.filter(ok)])];
  if (ids.length < 2) return res.status(400).json({ error: 'Kam az kam ek aur member chuno' });
  let chat = await Chat.create({ name: name.trim(), isGroup: true, members: ids, admin: req.userId });
  chat = await pop(Chat.findById(chat._id));
  await broadcast(req, chat);
  res.json(chat);
});

router.post('/:id/members', async (req, res) => {
  const { userId } = req.body;
  const chat = await Chat.findById(req.params.id);
  if (!chat || !chat.isGroup) return res.status(404).json({ error: 'Group nahi mila' });
  if (String(chat.admin) !== req.userId) return res.status(403).json({ error: 'Sirf admin member add kar sakta hai' });
  if (!ok(userId)) return res.status(400).json({ error: 'Ghalat user' });
  if (!chat.members.some((m) => String(m) === userId)) { chat.members.push(userId); await chat.save(); }
  const full = await pop(Chat.findById(chat._id));
  await broadcast(req, full);
  res.json(full);
});

router.delete('/:id/members/:userId', async (req, res) => {
  const chat = await Chat.findById(req.params.id);
  if (!chat || !chat.isGroup) return res.status(404).json({ error: 'Group nahi mila' });
  const target = req.params.userId;
  const isAdmin = String(chat.admin) === req.userId;
  if (target !== req.userId && !isAdmin) return res.status(403).json({ error: 'Ijazat nahi' });
  const io = req.app.get('io');
  chat.members = chat.members.filter((m) => String(m) !== target);
  if (!chat.members.length) {
    await Message.deleteMany({ chat: chat._id });
    await chat.deleteOne();
  } else {
    if (String(chat.admin) === target) chat.admin = chat.members[0];
    await chat.save();
  }
  io.in('user:' + target).socketsLeave('chat:' + chat._id);
  io.to('user:' + target).emit('chat:removed', { chatId: String(chat._id) });
  if (chat.members.length) await broadcast(req, await pop(Chat.findById(chat._id)));
  res.json({ ok: true });
});

router.get('/:id/messages', async (req, res) => {
  if (!ok(req.params.id) || !(await Chat.exists({ _id: req.params.id, members: req.userId })))
    return res.status(403).json({ error: 'Ijazat nahi' });
  const msgs = await Message.find({ chat: req.params.id }).sort({ createdAt: 1 }).limit(300).populate('sender', 'name');
  res.json(msgs);
});

export default router;
