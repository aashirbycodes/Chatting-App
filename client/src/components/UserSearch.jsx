import { useEffect, useState } from 'react';
import { api } from '../api';
import { input } from '../ui';
import Avatar from './Avatar';

export default function UserSearch({ onPick, exclude = [], placeholder = 'User dhoondo (naam ya email)', className = 'px-3 pb-2' }) {
  const [q, setQ] = useState('');
  const [res, setRes] = useState([]);

  useEffect(() => {
    if (q.trim().length < 2) { setRes([]); return; }
    const t = setTimeout(() => api('/users?q=' + encodeURIComponent(q)).then(setRes).catch(() => {}), 250);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <div className={className}>
      <input className={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} />
      {res.filter((u) => !exclude.includes(u._id)).map((u) => (
        <div
          key={u._id}
          className="flex cursor-pointer items-center gap-3 rounded-lg px-1.5 py-2 hover:bg-panel2"
          onClick={() => { onPick(u); setQ(''); setRes([]); }}
        >
          <Avatar name={u.name} size={34} />
          <div className="min-w-0">
            <b className="block truncate">{u.name}</b>
            <small className="block truncate text-xs text-muted">{u.email}</small>
          </div>
        </div>
      ))}
    </div>
  );
}
