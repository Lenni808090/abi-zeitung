import React, { useEffect, useState } from 'react';
import { api } from './api.js';
import { useLiveData } from './useLiveData.js';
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

function Entry({ item, onExpired, onSaved, refresh }) {
  const [draft,setDraft] = useState(null);
  const base = draft ?? item;
  const conflict = draft && draft.revision !== item.revision;
  const [saved,setSaved] = useState('');
  const [busy,setBusy] = useState(false);
  async function save(event) {
    event.preventDefault();
    if (busy || conflict) return;
    const form = new FormData(event.currentTarget);
    const changes = { article:form.get('article').trim(), assignee:form.get('assignee').trim(), finished:form.has('finished') };
    setBusy(true); setSaved('');
    try {
      const result = await api('editorial', { student:item.student, revision:base.revision, ...changes });
      onSaved(item.student, { ...changes, revision:result.revision });
      setDraft(null); setSaved('Gespeichert.');
    } catch (e) {
      if (e.status === 401) onExpired();
      else { setSaved(e.message); if (e.status === 409) refresh(); }
    } finally { setBusy(false); }
  }
  return <details onToggle={event => { if (event.currentTarget.open) refresh(); }}>
    <summary>{item.name}<span>{item.w_seminar}</span></summary>
    <dl>{[['wohnort','Wohnort'],['geburtstag','Geburtstag'],['leistungsfach','Leistungsfach'],...fields.questions]
      .filter(([key]) => item[key]).map(([key,title]) => <div key={key}><dt>{title}</dt><dd>{key === 'geburtstag' ? item[key].split('-').reverse().join('.') : item[key]}</dd></div>)}</dl>
    <form key={base.revision} className="editor-fields" onSubmit={save} onChange={() => {setDraft(base); setSaved('');}}>
      <label>Zuständig<input name="assignee" disabled={busy} defaultValue={base.assignee} maxLength={120} /></label>
      <label>Abi-Text<textarea rows={6} disabled={busy} name="article" defaultValue={base.article} maxLength={12000} /></label>
      <label className="choice"><input name="finished" type="checkbox" disabled={busy} defaultChecked={!!base.finished} /> Text ist fertig</label>
      {conflict && <p role="alert">Es gibt eine neuere Fassung. Kopiere eigene Änderungen, die du behalten möchtest.{' '}
        <button type="button" className="link" onClick={() => {setDraft(null); setSaved('');}}>Gespeicherte Fassung übernehmen</button></p>}
      <div><button disabled={busy || !!conflict}>Speichern</button> <span role="status">{saved}</span></div>
    </form>
  </details>;
}
export function Inbox({ version, onLogout }) {
  const {data:entries, error:loadError, refresh, apply} = useLiveData('profiles', version);
  const [error,setError] = useState('');
  useEffect(() => {
    if (loadError?.status === 401) onLogout();
  }, [loadError, onLogout]);
  function update(student, changes) {
    apply(list => list.map(row => row.student === student && row.revision < changes.revision ? {...row, ...changes} : row));
  }
  return <>
    <div className="inbox-head"><h2>Eingegangene Steckbriefe</h2>
      <button className="link" onClick={async () => { try { await api('logout', {}); onLogout(); } catch(e) { setError(e.message); } }}>Abmelden</button></div>
    {(error || loadError) && <p role="alert">{error || loadError.message} <button className="link" onClick={() => {setError(''); refresh();}}>Erneut laden</button></p>}
    {!entries ? (!loadError && <p role="status">Steckbriefe werden geladen …</p>)
      : entries.length ? entries.map(item => <Entry key={item.student} item={item} onExpired={onLogout} onSaved={update} refresh={refresh} />)
      : <p>Bisher wurde kein Steckbrief abgegeben.</p>}
  </>;
}
