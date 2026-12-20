import Avatar from './Avatar';
import UserSearch from './UserSearch';
import { btn } from '../ui';
import { chatTitle, other, preview } from '../utils';

export default function Sidebar({ me, chats, activeId, online, unread, typing, liveCalls, onSelect, onStartDirect, onNewGroup, onLogout }) {
  return (
    <aside
      className={
        'flex w-[360px] max-w-[40%] flex-col border-r border-black/40 bg-panel max-md:w-full max-md:max-w-full ' +
        (activeId ? 'max-md:hidden' : '')
      }
    >
      <div className="flex items-center gap-2.5 p-3">
        <Avatar name={me.name} size={38} />
        <b className="min-w-0 flex-1 truncate">{me.name}</b>
        <button className={btn} title="Naya group" onClick={onNewGroup}>👥＋</button>
        <button className={btn} title="Logout" onClick={onLogout}>⏻</button>
      </div>
      <UserSearch onPick={onStartDirect} placeholder="Naya chat shuru karo (naam/email)" />
      <div className="flex-1 overflow-y-auto">
        {chats.length === 0 && <p className="p-5 text-sm text-muted">Abhi koi chat nahi. Upar search kar ke shuru karo.</p>}
        {chats.map((c) => {
          const o = other(c, me);
          return (
            <div
              key={c._id}
              onClick={() => onSelect(c._id)}
              className={'flex cursor-pointer items-center gap-3 px-3.5 py-2.5 hover:bg-panel2 ' + (c._id === activeId ? 'bg-panel2' : '')}
            >
              <Avatar name={chatTitle(c, me)} online={!c.isGroup && online.has(o?._id)} />
              <div className="min-w-0 flex-1">
                <b className="block truncate">{c.isGroup && '👥 '}{chatTitle(c, me)}</b>
                <small className="block truncate text-xs text-muted">
                  {liveCalls[c._id] ? '📹 Call chal rahi hai' : typing[c._id] ? `${typing[c._id]} likh raha hai...` : preview(c.lastMessage)}
                </small>
              </div>
              {unread[c._id] > 0 && <span className="rounded-full bg-wa px-2 py-0.5 text-xs text-white">{unread[c._id]}</span>}
            </div>
          );
        })}
      </div>
    </aside>
  );
}
