import { useEffect, useState } from 'react';
import { api } from './api';
import Auth from './components/Auth';
import Chat from './components/Chat';

export default function App() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!localStorage.getItem('token')) { setReady(true); return; }
    api('/auth/me')
      .then(setUser)
      .catch(() => localStorage.removeItem('token'))
      .finally(() => setReady(true));
  }, []);

  if (!ready) return null;
  if (!user) return <Auth onAuth={(u, t) => { localStorage.setItem('token', t); setUser(u); }} />;
  return <Chat user={user} onLogout={() => { localStorage.removeItem('token'); setUser(null); }} />;
}
