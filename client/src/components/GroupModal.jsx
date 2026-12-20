import { useState } from 'react';
import { api } from '../api';
import { btn, btnPrimary, input } from '../ui';
import UserSearch from './UserSearch';

export default function GroupModal({ onClose, onCreated }) {
  const [name, setName] = useState('');
  const [picked, setPicked] = useState([]);
  const [err, setErr] = useState('');

  async function create() {
    try {
      const chat = await api('/chats/group', { method: 'POST', body: { name, members: picked.map((u) => u._id) } });
      onCreated(chat);
    } catch (e) { setErr(e.message); }
  }

  return (
    <div className="fixed inset-0 z-20 grid place-items-center bg-black/60 p-4" onClick={onClose}>
      <div className="flex w-full max-w-md flex-col gap-3 rounded-2xl bg-panel p-5" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-lg font-semibold">Naya Group</h3>
        <input className={input} placeholder="Group ka naam" value={name} onChange={(e) => setName(e.target.value)} />
        <div className="flex flex-wrap gap-1.5">
          {picked.map((u) => (
            <span
              key={u._id}
              className="cursor-pointer rounded-full bg-wa px-2.5 py-1 text-[13px]"
              onClick={() => setPicked(picked.filter((p) => p._id !== u._id))}
            >
              {u.name} ✕
            </span>
          ))}
        </div>
        <UserSearch
          className="p-0"
          exclude={picked.map((u) => u._id)}
          onPick={(u) => setPicked([...picked, u])}
          placeholder="Members add karo"
        />
        {err && <div className="text-sm text-red-400">{err}</div>}
        <div className="flex justify-end gap-2">
          <button className={btn} onClick={onClose}>Cancel</button>
          <button className={btnPrimary} onClick={create}>Group banao</button>
        </div>
      </div>
    </div>
  );
}
