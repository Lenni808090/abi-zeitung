import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import ProfileForm from './ProfileForm.jsx';
import { Inbox, Login } from './Redaktion.jsx';
import { api } from './api.js';
import './style.css';

function App() {
  const dialog = useRef(null);
  const [editor, setEditor] = useState(false);
  const [opened, setOpened] = useState(false);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let active = true;
    api('session').then(data => { if (active) setEditor(data.editor); }).catch(() => {});
    return () => { active = false; };
  }, []);
  function open() {
    setOpened(true);
    dialog.current.showModal();
  }
  return <>
    <header className="masthead"><div className="mast-inner">
      <div><span className="mast-credit">brought to you by <strong>Leonard Inc.</strong></span>
        <a className="wordmark" href="#steckbrief"><i aria-hidden="true" />Abizeitung</a></div>
      <button type="button" aria-haspopup="dialog" onClick={open}>{editor ? 'Posteingang öffnen' : 'Redaktion'}</button>
    </div></header>
    <main id="steckbrief"><ProfileForm onSave={() => setVersion(v => v + 1)} /></main>
    <dialog ref={dialog} onClose={() => setOpened(false)} aria-labelledby="dialog-title" className={editor ? 'editor-window' : ''}>
      {opened && <><div className="heading-row"><h2 id="dialog-title">{editor ? 'Redaktion' : 'Redaktionszugang'}</h2>
        <button type="button" className="link" onClick={() => dialog.current.close()}>Schließen</button></div>
        {editor ? <Inbox version={version} onLogout={() => setEditor(false)} /> : <Login onLogin={() => setEditor(true)} />}</>}
    </dialog>
  </>;
}
createRoot(document.getElementById('root')).render(<App />);
