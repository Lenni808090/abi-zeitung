import React, { useEffect, useState } from 'react';
import { api } from './api.js';
import { useLiveData } from './useLiveData.js';
import { nameFilter } from './normalize.js';

const articleLabels = { missing: 'Text fehlt', draft: 'Entwurf', finished: 'Fertig' };

export function EditorialOverview({ filters, onFiltersChange, onSelect, onSessionExpired }) {
  const { data, error, refresh } = useLiveData('editorial');
  const { query = '', status = '', studentStatus = '' } = filters;
  useEffect(() => {
    if (error?.status === 401) onSessionExpired();
  }, [error, onSessionExpired]);

  const matches = nameFilter(query);
  const visible = data?.filter(row => {
    const open = !row.childhoodPhoto || row.missingFields.length > 0 || row.profileErrors.length > 0;
    return (!studentStatus || studentStatus === (open ? 'open' : 'complete')) &&
      (!status || row.articleStatus === status) && matches(row.name);
  });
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
        <label>Steckbriefe filtern<input type="search" value={query} onChange={event => onFiltersChange({ ...filters, query: event.target.value })}
          placeholder="Vor- oder Nachname" /></label>
        <label>Schülerangaben<select value={studentStatus} onChange={event => onFiltersChange({ ...filters, studentStatus: event.target.value })}>
          <option value="">Alle</option>
          <option value="open">Noch offen</option>
          <option value="complete">Vollständig</option>
        </select></label>
        <label>Textstatus<select value={status} onChange={event => onFiltersChange({ ...filters, status: event.target.value })}>
          <option value="">Alle</option>
          {Object.entries(articleLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
      </div>
      {(studentStatus || status || query || !visible.length) && <p role="status">
        {visible.length ? `${visible.length} von ${data.length} Steckbriefen angezeigt.` : 'Keine passenden Steckbriefe.'}
      </p>}
      <ul className="editorial-list" aria-label="Steckbriefe der Redaktion">
        {visible.map(row => <li className="editorial-row" key={row.id}>
          <button type="button" className="link editorial-name" onClick={() => onSelect({ id: row.id, name: row.name })}>{row.name}</button>
          <div><span className="editorial-label">Abi-Text</span>{articleLabels[row.articleStatus]}</div>
          <div>
            <span className="editorial-label">Steckbrief und Fotos</span>
            {row.missingFields.length > 0 && <details open={studentStatus === 'open'}>
              <summary>{row.missingFields.length} {row.missingFields.length === 1 ? 'Angabe offen' : 'Angaben offen'}</summary>
              <span>{row.missingFields.join(', ')}</span>
            </details>}
            {row.profileErrors.map(issue => <div key={issue} className="editorial-issue">{issue}</div>)}
            {!row.missingFields.length && !row.profileErrors.length && row.childhoodPhoto && <span>Angaben vollständig</span>}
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
