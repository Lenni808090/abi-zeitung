import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import ProfileForm from './ProfileForm.jsx';
import { EditorialOverview, Login } from './Redaktion.jsx';
import { api } from './api.js';
import './style.css';

const PrintPage = React.lazy(() => import('./print/PrintPage.jsx'));

function currentView() {
  const opened = window.location.hash === '#redaktion';
  const printing = window.location.hash === '#druck';
  const student = opened || window.location.hash === '#steckbrief'
    ? window.history.state?.student ?? null : null;
  const prompt = student && !opened ? window.history.state?.prompt : null;
  return { student, opened, prompt, printing };
}

// Keep unsaved forms in this tab only, separate from persisted browser history.
function useDrafts(id) {
  const [items, setItems] = useState({});
  const draft = items[id];
  function update(next) {
    setItems(current => {
      if (next) return { ...current, [id]: next };
      // A save can finish after the user has left and started another edit.
      if (!draft || current[id] !== draft) return current;
      const copy = { ...current };
      delete copy[id];
      return copy;
    });
  }
  return { draft, update, any: Object.keys(items).length > 0, clear: () => setItems({}) };
}

function App() {
  const dialog = useRef(null);
  const sessionRequest = useRef(null);
  const sessionChannel = useRef(null);
  const [editorSession, setEditor] = useState(null);
  const [editorialFilters, setEditorialFilters] = useState({});
  const editor = editorSession === true;
  const [{ student, opened, prompt, printing }, setView] = useState(currentView);
  const publicDrafts = useDrafts(student?.id);
  const editorDrafts = useDrafts(student?.id);
  const unsaved = publicDrafts.any || editorDrafts.any;
  const inPublicProfile = !!student && !opened;
  const [sessionError, setSessionError] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);
  const changeSession = useCallback(value => {
    sessionRequest.current?.abort();
    setEditor(value);
    sessionChannel.current?.postMessage('changed');
  }, []);
  const sessionExpired = useCallback(() => changeSession(false), [changeSession]);
  const loginOpen = (opened && !editor) || (printing && editorSession === false);
  useEffect(() => {
    if (editorSession === false) setEditorialFilters({});
  }, [editorSession]);
  useEffect(() => {
    if (!unsaved) return;
    function warn(event) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved]);
  useEffect(() => {
    const restore = () => setView(currentView());
    window.addEventListener('popstate', restore);
    window.addEventListener('hashchange', restore);
    window.addEventListener('pageshow', restore);
    return () => {
      window.removeEventListener('popstate', restore);
      window.removeEventListener('hashchange', restore);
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
    const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('abi-session') : null;
    sessionChannel.current = channel;
    function refresh() {
      sessionRequest.current?.abort();
      const request = new AbortController();
      sessionRequest.current = request;
      api('session', undefined, request.signal).then(({ editor }) => {
        if (request.signal.aborted) return;
        // Keep an open public form usable if another tab logs in mid-edit.
        setEditor(current => current === false && editor && inPublicProfile ? false : editor);
      }).catch(() => {
        if (!request.signal.aborted) setEditor(current => current ?? false);
      });
    }
    const visible = () => { if (!document.hidden) refresh(); };
    if (channel) channel.onmessage = refresh;
    window.addEventListener('focus', visible);
    window.addEventListener('pageshow', refresh);
    document.addEventListener('visibilitychange', visible);
    refresh();
    return () => {
      sessionRequest.current?.abort();
      channel?.close();
      window.removeEventListener('focus', visible);
      window.removeEventListener('pageshow', refresh);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [inPublicProfile, opened]);
  function navigate(student, opened = false, prompt = null, replace = false) {
    const url = new URL(window.location.href);
    url.hash = opened ? 'redaktion' : student ? 'steckbrief' : '';
    const view = { student, opened, prompt, fromPrint: !!(printing && student) };
    if (replace) window.history.replaceState(view, '', url);
    else window.history.pushState(view, '', url);
    setView(view);
  }
  function goHome(event) {
    // A full reload via either home link would discard this tab's drafts.
    if (!unsaved || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(null);
    window.scrollTo(0, 0);
  }
  function showProfilePrompt(nextPrompt) {
    const current = currentView();
    if (!student || current.opened || current.student?.id !== student.id) return;
    navigate(student, false, nextPrompt, !!current.prompt);
  }
  function previewStudent() {
    if (window.history.state?.fromPrint) return window.history.back();
    window.history.pushState({ preview: student.id }, '', '#druck');
    setView(currentView());
    window.scrollTo(0, 0);
  }
  function goBack() {
    const current = currentView();
    if (current.student?.id === student?.id && !current.opened && current.prompt?.kind === prompt?.kind) {
      // After logout the previous entry can be the protected PDF export.
      if (!current.prompt && !editor && window.history.state?.fromPrint) {
        return navigate(null, false, null, true);
      }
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
    if (editorDrafts.any && !window.confirm('Abmelden und alle ungespeicherten Änderungen der Redaktion in diesem Tab verwerfen?')) return;
    setLoggingOut(true);
    setSessionError('');
    try {
      await api('logout', {});
      editorDrafts.clear();
      if (printing) navigate(null, false, null, true);
      changeSession(false);
    } catch (error) {
      setSessionError(error.message);
    } finally {
      setLoggingOut(false);
    }
  }
  return <>
    <header className="masthead"><div className="mast-inner">
      <a className="mast-brand" href="/" onClick={goHome} aria-label="Abizeitung – zur Startseite">
        <span className="mast-credit">brought to you by <strong>Leonard Inc.</strong></span>
        <span className="wordmark"><i aria-hidden="true" />Abizeitung</span>
      </a>
      {editor
        ? <button type="button" onClick={logout} disabled={loggingOut}>Abmelden</button>
        : <button type="button" aria-haspopup="dialog" onClick={() => navigate(student, true)}>Redaktion</button>}
    </div></header>
    <main id="steckbrief" className={printing && editor ? 'print-main' : undefined}>
      {editor && sessionError && <p role="alert">{sessionError}</p>}
      {editorSession === false && editorDrafts.draft && <p role="alert">
        Die Redaktionssitzung ist beendet. Melde dich über „Redaktion“ erneut an, um deinen Entwurf in diesem Tab fortzusetzen.
      </p>}
      {editor && publicDrafts.draft && <p role="status">
        Deine ungespeicherten Eingaben im öffentlichen Steckbrief sind nach dem Abmelden in diesem Tab wieder da.
      </p>}
      {printing && editor
        ? <React.Suspense fallback={<p role="status">Druckvorlage wird geladen …</p>}>
          <PrintPage onSelect={selected => navigate(selected)} onHome={goHome} onSessionExpired={sessionExpired} />
        </React.Suspense>
        : printing && editorSession === null ? <p role="status">Zugang wird geprüft …</p>
        : editor && !student
        ? <EditorialOverview filters={editorialFilters} onFiltersChange={setEditorialFilters}
          onSelect={selected => navigate(selected)} onSessionExpired={sessionExpired} />
        : <ProfileForm student={student} editor={editor} drafts={editor ? editorDrafts : publicDrafts}
          onSelect={navigate} prompt={prompt} onPrint={previewStudent}
          onPrompt={showProfilePrompt} onBack={goBack} onSessionExpired={sessionExpired} />}
    </main>
    <dialog ref={dialog} onCancel={event => { event.preventDefault(); closeRedaktion(); }} aria-labelledby="dialog-title">
      {loginOpen && <><div className="heading-row"><h2 id="dialog-title">Redaktionszugang</h2>
        <button type="button" className="link" onClick={closeRedaktion}>Schließen</button></div>
        <Login onLogin={() => changeSession(true)} /></>}
    </dialog>
  </>;
}
createRoot(document.getElementById('root')).render(<App />);
