import React, { useEffect, useState } from 'react';
import { api } from './api.js';
import fields from './fields.json';

export function Login({ onLogin }) {
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true); setError('');
    try { await api('login', { password: form.get('password'), remember: form.has('remember') }); onLogin(); }
    catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  return <form className="login" onSubmit={submit}>
    <label>Redaktionspasswort<input name="password" autoFocus type="password" autoComplete="current-password" required /></label>
    <label className="choice"><input type="checkbox" name="remember" /> Diesen Browser 30 Tage merken</label>
    {error && <p role="alert">{error}</p>}
    <button disabled={busy}>Anmelden</button>
  </form>;
}

function Entry({ item, onExpired }) {
  const [revision,setRevision] = useState(item.revision);
  const [saved,setSaved] = useState('');
  const [busy,setBusy] = useState(false);
  async function save(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true); setSaved('');
    try {
      const result = await api('editorial', { student:item.student, revision,
        article:form.get('article'), assignee:form.get('assignee'), finished:form.has('finished') });
      setRevision(result.revision); setSaved('Gespeichert.');
    } catch (e) { if (e.status === 401) onExpired(); else setSaved(e.message); } finally { setBusy(false); }
  }
  return <details>
    <summary>{item.name}<span>{item.w_seminar}</span></summary>
    <dl>{[['wohnort','Wohnort'],['geburtstag','Geburtstag'],['leistungsfach','Leistungsfach'],...fields.questions]
      .filter(([key]) => item[key]).map(([key,title]) => <div key={key}><dt>{title}</dt><dd>{key === 'geburtstag' ? item[key].split('-').reverse().join('.') : item[key]}</dd></div>)}</dl>
    <form className="editor-fields" onSubmit={save} onChange={() => setSaved('')}>
      <label>Zuständig<input name="assignee" defaultValue={item.assignee} maxLength={120} /></label>
      <label>Abi-Text<textarea rows={6} name="article" defaultValue={item.article} maxLength={12000} /></label>
      <label className="choice"><input name="finished" type="checkbox" defaultChecked={!!item.finished} /> Text ist fertig</label>
      <div><button disabled={busy}>Speichern</button> <span role="status">{saved}</span></div>
    </form>
  </details>;
}
export function Inbox({ version, onLogout }) {
  const [entries,setEntries] = useState(null);
  const [error,setError] = useState('');
  const [retry,setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    api('profiles', undefined, controller.signal).then(setEntries).catch(e => {
      if (e.status === 401) onLogout(); else if (!controller.signal.aborted) setError(e.message);
    });
    return () => controller.abort();
  }, [version, retry]);
  return <>
    <div className="inbox-head"><h2>Eingegangene Steckbriefe</h2>
      <button className="link" onClick={async () => { try { await api('logout', {}); onLogout(); } catch(e) { setError(e.message); } }}>Abmelden</button></div>
    {error ? <p role="alert">{error} <button className="link" onClick={() => {setError(''); setRetry(v => v + 1);}}>Erneut laden</button></p>
      : !entries ? <p role="status">Steckbriefe werden geladen …</p>
      : entries.length ? entries.map(item => <Entry key={item.student} item={item} onExpired={onLogout} />)
      : <p>Bisher wurde kein Steckbrief abgegeben.</p>}
  </>;
}
