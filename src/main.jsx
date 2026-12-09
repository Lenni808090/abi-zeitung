import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import ProfileForm from './ProfileForm.jsx';
import { Inbox, Login } from './Redaktion.jsx';
import { api } from './api.js';
import './style.css';

function currentView() {
  const opened = window.location.hash === '#redaktion';
  const student = opened || window.location.hash === '#steckbrief'
    ? window.history.state?.student ?? null : null;
  const prompt = student && !opened ? window.history.state?.prompt : null;
  return { student, opened, prompt };
}

function App() {
  const dialog = useRef(null);
  const [editor, setEditor] = useState(false);
  const [{ student, opened, prompt }, setView] = useState(currentView);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const restore = () => setView(currentView());
    window.addEventListener('popstate', restore);
    window.addEventListener('pageshow', restore);
    return () => {
      window.removeEventListener('popstate', restore);
      window.removeEventListener('pageshow', restore);
    };
  }, []);
  useEffect(() => {
    const element = dialog.current;
    if (opened && !element.open) element.showModal();
    if (!opened && element.open) element.close();
  }, [opened]);
  useEffect(() => {
    let active = true;
    api('session').then(data => { if (active) setEditor(data.editor); }).catch(() => {});
    return () => { active = false; };
  }, []);
  function navigate(student, opened = false, prompt = null, replace = false) {
    const url = new URL(window.location.href);
    url.hash = opened ? 'redaktion' : student ? 'steckbrief' : '';
    const view = { student, opened, prompt };
    if (replace) window.history.replaceState(view, '', url);
    else window.history.pushState(view, '', url);
    setView(view);
  }
  function showProfilePrompt(nextPrompt) {
    const current = currentView();
    if (current.opened || current.student?.id !== student.id) return;
    navigate(student, false, nextPrompt, !!current.prompt);
  }
  function goBack() {
    const current = currentView();
    if (current.student?.id === student?.id && !current.opened && current.prompt?.kind === prompt?.kind) {
      window.history.back();
    }
  }
  function closeNewsroom() {
    if (window.history.state?.opened) {
      window.history.back();
    } else {
      // A directly opened #redaktion link has no underlying entry in this app.
      const url = new URL(window.location.href);
      url.hash = '';
      window.history.replaceState(null, '', url);
      setView(currentView());
    }
  }
  return <>
    <header className="masthead"><div className="mast-inner">
      <a className="mast-brand" href="/" aria-label="Abizeitung – zur Startseite">
        <span className="mast-credit">brought to you by <strong>Leonard Inc.</strong></span>
        <span className="wordmark"><i aria-hidden="true" />Abizeitung</span>
      </a>
      <button type="button" aria-haspopup="dialog" onClick={() => navigate(student, true)}>{editor ? 'Posteingang öffnen' : 'Redaktion'}</button>
    </div></header>
    <main id="steckbrief"><ProfileForm student={student} onSelect={navigate} prompt={prompt}
      onPrompt={showProfilePrompt} onBack={goBack} onSave={() => setVersion(v => v + 1)} /></main>
    <dialog ref={dialog} onCancel={event => { event.preventDefault(); closeNewsroom(); }} aria-labelledby="dialog-title" className={editor ? 'editor-window' : ''}>
      {opened && <><div className="heading-row"><h2 id="dialog-title">{editor ? 'Redaktion' : 'Redaktionszugang'}</h2>
        <button type="button" className="link" onClick={closeNewsroom}>Schließen</button></div>
        {editor ? <Inbox version={version} onLogout={() => setEditor(false)} /> : <Login onLogin={() => setEditor(true)} />}</>}
    </dialog>
  </>;
}
createRoot(document.getElementById('root')).render(<App />);
