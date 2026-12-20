import { useEffect, useRef, useState } from 'react';
import { api, assetUrl } from '../api';
import { btn, btnPrimary, input } from '../ui';
import Avatar from './Avatar';
import UserSearch from './UserSearch';
import { chatTitle, other, timeOf } from '../utils';

function Bubble({ m, mine, showName }) {
  const url = assetUrl(m.fileUrl);
  return (
    <div
      className={
        'max-w-[85%] break-words rounded-xl px-2.5 pt-1.5 pb-1 md:max-w-[70%] ' +
        (mine ? 'self-end rounded-tr-sm bg-mine' : 'self-start rounded-tl-sm bg-panel')
      }
    >
      {showName && !mine && <div className="mb-0.5 text-xs font-semibold text-sky-400">{m.sender?.name}</div>}
      {m.type === 'text' && <span>{m.text}</span>}
      {m.type === 'voice' && <audio className="h-10 max-w-60" controls preload="metadata" src={url} />}
      {m.type === 'image' && (
        <a href={url} target="_blank" rel="noreferrer">
          <img className="block w-full max-w-[260px] rounded-lg" src={url} alt={m.fileName} />
        </a>
      )}
      {m.type === 'file' && <a className="text-sky-400" href={url} target="_blank" rel="noreferrer">📎 {m.fileName || 'File'}</a>}
      <small className="mt-0.5 block text-right text-xs text-muted">{timeOf(m.createdAt)}</small>
    </div>
  );
}

export default function ChatWindow({ chat, me, messages, online, typingName, liveCall, onSend, onTyping, onCall, onBack }) {
  const [text, setText] = useState('');
  const [rec, setRec] = useState(null);
  const [adding, setAdding] = useState(false);
  const endRef = useRef();
  const fileRef = useRef();
  const lastTyped = useRef(0);
  const isAdmin = chat.isGroup && chat.admin?._id === me._id;
  const o = other(chat, me);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);
  useEffect(() => { setAdding(false); setText(''); }, [chat._id]);

  function submit(e) {
    e.preventDefault();
    if (!text.trim()) return;
    onSend({ type: 'text', text: text.trim() });
    setText('');
  }

  function change(e) {
    setText(e.target.value);
    if (Date.now() - lastTyped.current > 2000) { lastTyped.current = Date.now(); onTyping(); }
  }

  async function upload(file, type) {
    const fd = new FormData();
    fd.append('file', file);
    try {
      const r = await api('/upload', { method: 'POST', body: fd });
      onSend({ type, fileUrl: r.url, fileName: r.name });
    } catch (e) { alert(e.message); }
  }

  function attach(e) {
    const f = e.target.files[0];
    e.target.value = '';
    if (f) upload(f, f.type.startsWith('image/') ? 'image' : 'file');
  }

  async function startRec() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream);
      const chunks = [];
      r.ondataavailable = (e) => chunks.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (r._cancel) return;
        const mime = r.mimeType || 'audio/webm';
        const ext = mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : 'webm';
        upload(new File(chunks, 'voice.' + ext, { type: mime }), 'voice');
      };
      r.start();
      setRec(r);
    } catch { alert('Mic ki permission do (HTTPS ya localhost zaroori hai)'); }
  }
  function stopRec(cancel) { rec._cancel = cancel; rec.stop(); setRec(null); }

  async function addMember(u) {
    try { await api(`/chats/${chat._id}/members`, { method: 'POST', body: { userId: u._id } }); setAdding(false); }
    catch (e) { alert(e.message); }
  }
  async function leave() {
    if (confirm('Kya aap sach mein ye group chhodna chahte hain?'))
      await api(`/chats/${chat._id}/members/${me._id}`, { method: 'DELETE' });
  }

  return (
    <section className="flex min-w-0 flex-1 flex-col bg-[#0b141a]">
      <header className="flex items-center gap-3 bg-panel px-4 py-2.5">
        <button className={btn + ' md:hidden'} onClick={onBack}>←</button>
        <Avatar name={chatTitle(chat, me)} size={40} online={!chat.isGroup && online.has(o?._id)} />
        <div className="min-w-0 flex-1">
          <b className="block truncate">{chatTitle(chat, me)}</b>
          <small className="block truncate text-xs text-muted">
            {typingName ? `${typingName} likh raha hai...`
              : chat.isGroup ? chat.members.map((m) => m.name).join(', ')
              : online.has(o?._id) ? 'online' : 'offline'}
          </small>
        </div>
        <button className={btn} title="Video call" onClick={onCall}>📹</button>
        {isAdmin && <button className={btn} title="Member add karo" onClick={() => setAdding(!adding)}>➕</button>}
        {chat.isGroup && <button className={btn} title="Group chhodo" onClick={leave}>🚪</button>}
      </header>

      {adding && (
        <div className="bg-panel pt-2">
          <UserSearch exclude={chat.members.map((m) => m._id)} onPick={addMember} placeholder="Group mein add karne ke liye search karo" />
        </div>
      )}

      {liveCall && (
        <div className="flex items-center justify-between gap-3 bg-[#1d3a2f] px-4 py-2 text-sm">
          📹 Is chat mein video call chal rahi hai
          <button className={btnPrimary} onClick={onCall}>Join karo</button>
        </div>
      )}

      <div className="flex flex-1 flex-col gap-1.5 overflow-y-auto p-3 md:px-[6%] md:py-4">
        {messages.map((m) => <Bubble key={m._id} m={m} mine={m.sender?._id === me._id} showName={chat.isGroup} />)}
        <div ref={endRef} />
      </div>

      {rec ? (
        <div className="flex items-center gap-2 bg-panel px-3.5 py-2.5 text-red-400">
          <span className="animate-pulse">● Recording...</span>
          <div className="flex-1" />
          <button className={btn} onClick={() => stopRec(true)}>🗑️</button>
          <button className={btnPrimary} onClick={() => stopRec(false)}>Bhejo ➤</button>
        </div>
      ) : (
        <form className="flex items-center gap-2 bg-panel px-3.5 py-2.5" onSubmit={submit}>
          <button type="button" className={btn} title="File / photo" onClick={() => fileRef.current.click()}>📎</button>
          <input ref={fileRef} type="file" hidden onChange={attach} />
          <input className={input + ' min-w-0 flex-1'} placeholder="Message likho..." value={text} onChange={change} />
          {text.trim()
            ? <button className={btnPrimary}>➤</button>
            : <button type="button" className={btn} title="Voice message" onClick={startRec}>🎤</button>}
        </form>
      )}
    </section>
  );
}