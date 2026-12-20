import { useState } from 'react';
import { api } from '../api';
import { btnPrimary, input } from '../ui';

export default function Auth({ onAuth }) {
  const [mode, setMode] = useState('login');
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setErr(''); setBusy(true);
    try {
      const r = await api('/auth/' + mode, { method: 'POST', body: f });
      onAuth(r.user, r.token);
    } catch (x) { setErr(x.message); }
    setBusy(false);
  }
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  return (
    <div className="grid h-full place-items-center p-4">
      <form onSubmit={submit} className="flex w-full max-w-sm flex-col gap-3.5 rounded-2xl bg-panel p-8">
        <h1 className="text-3xl font-bold">💬 ChatApp</h1>
        <p className="text-muted">{mode === 'login' ? 'Apne account mein login karo' : 'Naya account banao'}</p>
        {mode === 'register' && <input className={input} placeholder="Poora naam" value={f.name} onChange={set('name')} required />}
        <input className={input} type="email" placeholder="Email" value={f.email} onChange={set('email')} required />
        <input className={input} type="password" placeholder="Password (6+ harf)" value={f.password} onChange={set('password')} required />
        {err && <div className="text-sm text-red-400">{err}</div>}
        <button className={btnPrimary} disabled={busy}>{mode === 'login' ? 'Login' : 'Register'}</button>
        <a className="cursor-pointer text-sm text-sky-400" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setErr(''); }}>
          {mode === 'login' ? 'Account nahi hai? Register karo' : 'Pehle se account hai? Login karo'}
        </a>
      </form>
    </div>
  );
}
