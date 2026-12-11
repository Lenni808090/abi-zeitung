import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import ProfileForm from './ProfileForm.jsx';
import { EditorialOverview, Login } from './Redaktion.jsx';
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
  const [editorSession, setEditor] = useState(null);
  const editor = editorSession === true;
  const [{ student, opened, prompt }, setView] = useState(currentView);
  const [sessionError, setSessionError] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);
  const sessionExpired = () => setEditor(false);
  const loginOpen = opened && !editor;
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
    if (loginOpen && !element.open) element.showModal();
    if (!loginOpen && element.open) element.close();
    if (opened && editor) closeRedaktion();
  }, [loginOpen, opened, editor]);
  useEffect(() => {
    let active = true;
    api('session').then(data => { if (active) setEditor(current => current ?? data.editor); }).catch(() => {});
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
    if (!student || current.opened || current.student?.id !== student.id) return;
    navigate(student, false, nextPrompt, !!current.prompt);
  }
  function goBack() {
    const current = currentView();
    if (current.student?.id === student?.id && !current.opened && current.prompt?.kind === prompt?.kind) {
      window.history.back();
    }
  }
  function closeRedaktion() {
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
  async function logout() {
    setLoggingOut(true);
    setSessionError('');
    try {
      await api('logout', {});
      setEditor(false);
    } catch (error) {
      setSessionError(error.message);
    } finally {
      setLoggingOut(false);
    }
  }
  return <>
    <header className="masthead"><div className="mast-inner">
      <a className="mast-brand" href="/" aria-label="Abizeitung – zur Startseite">
        <span className="mast-credit">brought to you by <strong>Leonard Inc.</strong></span>
        <span className="wordmark"><i aria-hidden="true" />Abizeitung</span>
      </a>
      {editor
        ? <button type="button" onClick={logout} disabled={loggingOut}>Abmelden</button>
        : <button type="button" aria-haspopup="dialog" onClick={() => navigate(student, true)}>Redaktion</button>}
    </div></header>
    <main id="steckbrief">
      {editor && sessionError && <p role="alert">{sessionError}</p>}
      {editor && !student
        ? <EditorialOverview onSelect={selected => navigate(selected)} onSessionExpired={sessionExpired} />
        : <ProfileForm student={student} editor={editor} onSelect={navigate} prompt={prompt}
          onPrompt={showProfilePrompt} onBack={goBack} onSessionExpired={sessionExpired} />}
    </main>
    <dialog ref={dialog} onCancel={event => { event.preventDefault(); closeRedaktion(); }} aria-labelledby="dialog-title">
      {loginOpen && <><div className="heading-row"><h2 id="dialog-title">Redaktionszugang</h2>
        <button type="button" className="link" onClick={closeRedaktion}>Schließen</button></div>
        <Login onLogin={() => setEditor(true)} /></>}
    </dialog>
  </>;
}
createRoot(document.getElementById('root')).render(<App />);
