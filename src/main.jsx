import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import ProfileForm from './ProfileForm.jsx';
import { Inbox, Login } from './Redaktion.jsx';
import './style.css';

// Only remembers the demo view. No password or profile data goes into storage.
const rememberKey = 'abizeitung.vorschau.bis';
const sessionKey = 'abizeitung.vorschau.tab';
const month = 30 * 24 * 60 * 60 * 1000;

function isUnlocked() {
  try {
    return Number(localStorage.getItem(rememberKey)) > Date.now() ||
      sessionStorage.getItem(sessionKey) === '1';
  } catch { return false; }
}

function App() {
  const [hash, setHash] = useState(window.location.hash);
  const [editor, setEditor] = useState(isUnlocked);
  const [entries, setEntries] = useState([]);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    const navigate = () => setHash(window.location.hash);
    const sync = () => setEditor(isUnlocked());
    window.addEventListener('hashchange', navigate);
    window.addEventListener('storage', sync);
    window.addEventListener('pageshow', sync);
    return () => {
      window.removeEventListener('hashchange', navigate);
      window.removeEventListener('storage', sync);
      window.removeEventListener('pageshow', sync);
    };
  }, []);
  function login(remember) {
    setNotice('');
    try {
      if (remember) {
        localStorage.setItem(rememberKey, String(Date.now() + month));
        sessionStorage.removeItem(sessionKey);
      } else {
        sessionStorage.setItem(sessionKey, '1');
        localStorage.removeItem(rememberKey);
      }
    } catch { setNotice('Der Browser konnte die Auswahl nicht speichern. Sie gilt bis zum Neuladen.'); }
    setEditor(true);
  }
  function logout() {
    try { localStorage.removeItem(rememberKey); sessionStorage.removeItem(sessionKey); }
    catch { /* Storage is unavailable in some private browsing modes. */ }
    setNotice('');
    setEditor(false);
    window.location.hash = 'steckbrief';
  }
  const newsroom = hash === '#redaktion' || (!hash && editor);
  return <>
    <header className="masthead"><div className="mast-inner">
      <div>
        <span className="mast-credit">brought to you by <strong>Leonard Inc.</strong></span>
        <a className="wordmark" href="#steckbrief"><i aria-hidden="true" />Abizeitung</a>
      </div>
      <nav aria-label="Ansicht"><a href="#steckbrief" aria-current={!newsroom ? 'page' : undefined}>Steckbrief</a>
        <a href="#redaktion" aria-current={newsroom ? 'page' : undefined}>Redaktion</a></nav>
    </div></header>
    <main>
      {notice && <p role="status">{notice}</p>}
      <div hidden={newsroom}><ProfileForm previousTowns={entries.map(entry => entry.wohnort.trim()).filter(Boolean)}
        onSave={data => setEntries(list => [{ ...data, id: list.length + 1 }, ...list])} /></div>
      {newsroom && (editor ? <Inbox entries={entries} onLogout={logout} /> : <Login onLogin={login} />)}
    </main>
  </>;
}

createRoot(document.getElementById('root')).render(<App />);
