const colors = ['#00a884', '#53bdeb', '#e26ab6', '#f5a623', '#8e7cc3', '#e55353'];
export default function Avatar({ name = '?', online, size = 40 }) {
  const c = colors[(name.charCodeAt(0) || 0) % colors.length];
  return (
    <div
      className="relative grid shrink-0 place-items-center rounded-full font-bold text-white"
      style={{ width: size, height: size, background: c, fontSize: size * 0.42 }}
    >
      {name[0]?.toUpperCase()}
      {online && <i className="absolute right-0 bottom-0 size-[11px] rounded-full border-2 border-panel bg-[#25d366]" />}
    </div>
  );
}
