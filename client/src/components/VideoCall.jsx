import { useEffect, useRef, useState } from 'react';
import { btn } from '../ui';

const ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };

function Tile({ stream, name, muted }) {
  const ref = useRef();
  useEffect(() => { if (ref.current) ref.current.srcObject = stream; }, [stream]);
  return (
    <div className="relative min-h-0 overflow-hidden rounded-xl bg-[#1a252b]">
      <video className="h-full w-full bg-black object-cover" ref={ref} autoPlay playsInline muted={muted} />
      <span className="absolute bottom-2 left-2.5 rounded-md bg-black/60 px-2 py-0.5 text-[13px]">{name}</span>
    </div>
  );
}

const gridCols = (n) => (n <= 1 ? 'grid-cols-1' : n <= 4 ? 'grid-cols-2' : 'grid-cols-3');

export default function VideoCall({ socket, chatId, title, onClose }) {
  const [local, setLocal] = useState(null);
  const [peers, setPeers] = useState({}); // socketId -> {name, stream}
  const [mic, setMic] = useState(true);
  const [cam, setCam] = useState(true);
  const localRef = useRef(null);
  const pcs = useRef({});

  useEffect(() => {
    let cancelled = false;

    function createPC(id, name, initiator) {
      const pc = new RTCPeerConnection(ICE);
      pcs.current[id] = pc;
      pc.onicecandidate = (e) => e.candidate && socket.emit('call:signal', { to: id, data: { candidate: e.candidate } });
      pc.ontrack = (e) => setPeers((p) => ({ ...p, [id]: { name, stream: e.streams[0] } }));
      if (initiator) {
        pc.onnegotiationneeded = async () => {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket.emit('call:signal', { to: id, data: { sdp: pc.localDescription } });
        };
      }
      localRef.current.getTracks().forEach((t) => pc.addTrack(t, localRef.current));
      return pc;
    }

    function closePeer(id) {
      pcs.current[id]?.close();
      delete pcs.current[id];
      setPeers((p) => { const n = { ...p }; delete n[id]; return n; });
    }

    const onPeers = (list) => list.forEach((p) => createPC(p.socketId, p.name, true));
    const onSignal = ({ from, name, data }) => {
      const pc = pcs.current[from] || createPC(from, name, false);
      // signals ko ek ek kar ke process karo taake ordering na bigde
      pc._chain = (pc._chain || Promise.resolve()).then(async () => {
        try {
          if (data.sdp) {
            await pc.setRemoteDescription(data.sdp);
            if (data.sdp.type === 'offer') {
              const answer = await pc.createAnswer();
              await pc.setLocalDescription(answer);
              socket.emit('call:signal', { to: from, data: { sdp: pc.localDescription } });
            }
          } else if (data.candidate) {
            await pc.addIceCandidate(data.candidate);
          }
        } catch (e) { console.warn('signal error', e); }
      });
    };

    (async () => {
      let stream;
      try { stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true }); }
      catch {
        try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); setCam(false); }
        catch { alert('Camera/mic ki permission nahi mili (HTTPS ya localhost zaroori hai)'); onClose(); return; }
      }
      if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }
      localRef.current = stream;
      setLocal(stream);
      socket.on('call:peers', onPeers);
      socket.on('call:signal', onSignal);
      socket.on('call:peer-left', ({ socketId }) => closePeer(socketId));
      socket.emit('call:join', { chatId });
    })();

    return () => {
      cancelled = true;
      socket.emit('call:leave', { chatId });
      socket.off('call:peers');
      socket.off('call:signal');
      socket.off('call:peer-left');
      Object.values(pcs.current).forEach((pc) => pc.close());
      pcs.current = {};
      localRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const toggleTrack = (kind, cur, set) => {
    const tracks = kind === 'audio' ? localRef.current?.getAudioTracks() : localRef.current?.getVideoTracks();
    tracks?.forEach((t) => (t.enabled = !cur));
    set(!cur);
  };

  const ids = Object.keys(peers);
  const round = 'rounded-full px-5 py-3 text-lg ';
  return (
    <div className="fixed inset-0 z-30 flex flex-col gap-2.5 bg-[#05090c] p-3.5">
      <div className="text-center font-semibold">📹 {title} — {ids.length + 1} log</div>
      <div className={'grid min-h-0 flex-1 gap-2.5 ' + gridCols(ids.length + 1)}>
        {local && <Tile stream={local} name="Aap" muted />}
        {ids.map((id) => <Tile key={id} stream={peers[id].stream} name={peers[id].name} />)}
      </div>
      {ids.length === 0 && <p className="text-center text-muted">Dusre members ka intezar hai...</p>}
      <div className="flex justify-center gap-3.5">
        <button className={(mic ? btn : 'cursor-pointer bg-red-900/70 text-[#e9edef] ') + ' ' + round} onClick={() => toggleTrack('audio', mic, setMic)}>{mic ? '🎙️' : '🔇'}</button>
        <button className={(cam ? btn : 'cursor-pointer bg-red-900/70 text-[#e9edef] ') + ' ' + round} onClick={() => toggleTrack('video', cam, setCam)}>{cam ? '📷' : '🚫'}</button>
        <button className={'cursor-pointer bg-[#d93025] font-semibold text-white ' + round} onClick={onClose}>📞 Khatam</button>
      </div>
    </div>
  );
}
