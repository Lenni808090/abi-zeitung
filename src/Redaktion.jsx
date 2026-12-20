import React, { useEffect, useState } from 'react';
import { api } from './api.js';
import { useLiveData } from './useLiveData.js';
import { normalize } from './normalize.js';

const articleLabels = { missing: 'Text fehlt', draft: 'Entwurf', finished: 'Fertig' };

export function EditorialOverview({ onSelect, onSessionExpired }) {
  const { data, error, refresh } = useLiveData('editorial');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  useEffect(() => {
    if (error?.status === 401) onSessionExpired();
  }, [error, onSessionExpired]);

  const term = normalize(query);
  const visible = data?.filter(row =>
    (!status || row.articleStatus === status) &&
    normalize(row.name).includes(term));
  const finished = data?.filter(row => row.articleStatus === 'finished').length;

  return <>
    <div className="heading-row editorial-heading">
      <h1>Redaktion</h1>
      <a className="print-link" href="#druck">PDF-Export <span aria-hidden="true">→</span></a>
    </div>
    {error && <p role="alert">Die Übersicht konnte nicht geladen werden.{' '}
      <button type="button" className="link" onClick={refresh}>Erneut laden</button>
    </p>}
    {!data && !error && <p role="status">Steckbriefe werden geladen …</p>}
    {data && <>
      <p className="intro">{finished} von {data.length} Abi-Texten sind fertig.</p>
      <div className="fields editorial-filters">
        <label>Steckbriefe filtern<input type="search" value={query} onChange={event => setQuery(event.target.value)}
          placeholder="Vor- oder Nachname" /></label>
        <label>Textstatus<select value={status} onChange={event => setStatus(event.target.value)}>
          <option value="">Alle</option>
          {Object.entries(articleLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
      </div>
      {!visible.length && <p role="status">Keine passenden Steckbriefe.</p>}
      <ul className="editorial-list" aria-label="Steckbriefe der Redaktion">
        {visible.map(row => <li className="editorial-row" key={row.id}>
          <button type="button" className="link editorial-name" onClick={() => onSelect({ id: row.id, name: row.name })}>{row.name}</button>
          <div><span className="editorial-label">Abi-Text</span>{articleLabels[row.articleStatus]}</div>
          <div>
            <span className="editorial-label">Steckbrief und Fotos</span>
            {row.missingFields.length ? <details>
              <summary>{row.missingFields.length} {row.missingFields.length === 1 ? 'Angabe offen' : 'Angaben offen'}</summary>
              <span>{row.missingFields.join(', ')}</span>
            </details> : <span>Angaben vollständig</span>}
            {row.childhoodPhoto && row.editorialPhoto && <span className="editorial-photo-status">Beide Fotos vorhanden</span>}
            {!row.childhoodPhoto && <span className="editorial-photo-status">Kindheitsfoto fehlt</span>}
            {!row.editorialPhoto && <span className="editorial-photo-status">Redaktionsfoto fehlt</span>}
          </div>
        </li>)}
      </ul>
    </>}
  </>;
}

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
