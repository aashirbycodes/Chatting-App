export const other = (chat, me) => chat.members.find((m) => m._id !== me._id);
export const chatTitle = (chat, me) => (chat.isGroup ? chat.name : other(chat, me)?.name || 'Unknown');
export const timeOf = (d) => new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
export const preview = (m) => {
  if (!m) return 'Naya chat';
  const t = m.type === 'text' ? m.text : m.type === 'voice' ? '🎤 Voice message' : m.type === 'image' ? '🖼️ Photo' : '📎 File';
  return (m.sender?.name ? m.sender.name.split(' ')[0] + ': ' : '') + t;
};
