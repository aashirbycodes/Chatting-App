import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { api, BASE } from '../api';
import { chatTitle } from '../utils';
import Sidebar from './Sidebar';
import ChatWindow from './ChatWindow';
import VideoCall from './VideoCall';
import GroupModal from './GroupModal';

export default function Chat({ user, onLogout }) {
  const [socket, setSocket] = useState(null);
  const [chats, setChats] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [online, setOnline] = useState(new Set());
  const [typing, setTyping] = useState({});
  const [unread, setUnread] = useState({});
  const [liveCalls, setLiveCalls] = useState({});
  const [callChat, setCallChat] = useState(null);
  const [groupModal, setGroupModal] = useState(false);
  const activeRef = useRef(null);
  const timers = useRef({});
  activeRef.current = activeId;

  const upsertChat = (c) => setChats((prev) => {
    const i = prev.findIndex((x) => x._id === c._id);
    if (i === -1) return [c, ...prev];
    const n = [...prev];
    n[i] = { ...prev[i], ...c, lastMessage: c.lastMessage ?? prev[i].lastMessage };
    return n;
  });

  useEffect(() => {
    api('/chats').then(setChats);
    const s = io(BASE || undefined, {
  transports: ['websocket'],
  auth: {
    token: localStorage.getItem('token')
  },
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 1000
});
    setSocket(s);

    s.on('presence:list', (ids) => setOnline(new Set(ids)));
    s.on('presence:update', ({ userId, online: on }) =>
      setOnline((p) => { const n = new Set(p); on ? n.add(userId) : n.delete(userId); return n; }));
    s.on('chat:updated', upsertChat);
    s.on('chat:removed', ({ chatId }) => {
      setChats((p) => p.filter((c) => c._id !== chatId));
      setActiveId((a) => (a === chatId ? null : a));
    });
    s.on('message:new', (m) => {
      if (m.chat === activeRef.current) setMessages((p) => (p.some((x) => x._id === m._id) ? p : [...p, m]));
      else if (m.sender._id !== user._id) setUnread((u) => ({ ...u, [m.chat]: (u[m.chat] || 0) + 1 }));
      setChats((p) => {
        const i = p.findIndex((c) => c._id === m.chat);
        if (i === -1) return p;
        return [{ ...p[i], lastMessage: m }, ...p.filter((_, j) => j !== i)];
      });
    });
    s.on('typing', ({ chatId, name }) => {
      setTyping((p) => ({ ...p, [chatId]: name }));
      clearTimeout(timers.current[chatId]);
      timers.current[chatId] = setTimeout(() => setTyping((p) => { const n = { ...p }; delete n[chatId]; return n; }), 2500);
    });
    s.on('call:started', ({ chatId }) => setLiveCalls((p) => ({ ...p, [chatId]: true })));
    s.on('call:ended', ({ chatId }) => setLiveCalls((p) => { const n = { ...p }; delete n[chatId]; return n; }));
    return () => s.disconnect();
  }, []);

  useEffect(() => {
    if (!activeId) { setMessages([]); return; }
    setUnread((u) => ({ ...u, [activeId]: 0 }));
    api(`/chats/${activeId}/messages`).then(setMessages).catch(() => {});
  }, [activeId]);

  const active = chats.find((c) => c._id === activeId);
  const callTarget = chats.find((c) => c._id === callChat);

  async function startDirect(u) {
    const c = await api('/chats/direct', { method: 'POST', body: { userId: u._id } });
    upsertChat(c);
    setActiveId(c._id);
  }

  return (
    <div className="flex h-full">
      <Sidebar
        me={user} chats={chats} activeId={activeId} online={online} unread={unread}
        typing={typing} liveCalls={liveCalls}
        onSelect={setActiveId} onStartDirect={startDirect}
        onNewGroup={() => setGroupModal(true)} onLogout={onLogout}
      />
      {active ? (
        <ChatWindow
          chat={active} me={user} messages={messages} online={online}
          typingName={typing[active._id]} liveCall={liveCalls[active._id] && callChat !== active._id}
          onSend={(p) => socket.emit('message:send', { chatId: active._id, ...p })}
          onTyping={() => socket.emit('typing', { chatId: active._id })}
          onCall={() => setCallChat(active._id)}
          onBack={() => setActiveId(null)}
        />
      ) : (
        <div className="hidden flex-1 place-content-center gap-2 text-center text-muted md:grid">
          <h2 className="text-2xl font-semibold text-[#e9edef]">💬 ChatApp</h2>
          <p>Left side se chat chuno ya naya shuru karo.</p>
        </div>
      )}
      {callTarget && socket && (
        <VideoCall socket={socket} chatId={callTarget._id} title={chatTitle(callTarget, user)} onClose={() => setCallChat(null)} />
      )}
      {groupModal && (
        <GroupModal
          onClose={() => setGroupModal(false)}
          onCreated={(c) => { upsertChat(c); setActiveId(c._id); setGroupModal(false); }}
        />
      )}
    </div>
  );
}