import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import auth from '../middleware/auth.js';

const router = Router();
const sign = (u) => jwt.sign({ id: u._id }, process.env.JWT_SECRET, { expiresIn: '30d' });
const pub = (u) => ({ _id: u._id, name: u.name, email: u.email });
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

router.post('/auth/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password || password.length < 6)
      return res.status(400).json({ error: 'Naam, email aur kam az kam 6 harf ka password do' });
    if (await User.findOne({ email: email.toLowerCase() }))
      return res.status(400).json({ error: 'Ye email pehle se registered hai' });
    const user = await User.create({ name, email, password: await bcrypt.hash(password, 10) });
    res.json({ token: sign(user), user: pub(user) });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: (email || '').toLowerCase() });
    if (!user || !(await bcrypt.compare(password || '', user.password)))
      return res.status(400).json({ error: 'Email ya password ghalat hai' });
    res.json({ token: sign(user), user: pub(user) });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/auth/me', auth, async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) return res.status(401).json({ error: 'User nahi mila' });
  res.json(pub(user));
});

router.get('/users', auth, async (req, res) => {
  const q = (req.query.q || '').trim();
  if (q.length < 2) return res.json([]);
  const rx = new RegExp(esc(q), 'i');
  const users = await User.find({ _id: { $ne: req.userId }, $or: [{ name: rx }, { email: rx }] })
    .select('name email').limit(10);
  res.json(users);
});

export default router;
