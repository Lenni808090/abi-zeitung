import React, { useEffect, useState } from 'react';
import { api } from './api.js';

export default function NameField({ selected, editor, onSelect, onBack }) {
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState([]);
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (selected || query.trim().length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const names = await api('names?q=' + encodeURIComponent(query.trim()), undefined, controller.signal);
        if (!controller.signal.aborted) {
          setMatches(names);
          setMessage(names.length ? '' : 'Kein Treffer. Versuche es mit dem Vor- oder Nachnamen.');
        }
      } catch {
        if (!controller.signal.aborted) setMessage('Die Namensliste konnte nicht geladen werden.');
      }
    }, 200);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, selected]);
  return <section className="chapter name-search">
    <h2>{editor ? 'Name' : 'Dein Name'}</h2>
    {selected ? <div className="selected-name"><strong>{selected.name}</strong>
      <button type="button" className="link" onClick={editor ? () => onSelect(null) : onBack}>
        <span aria-hidden="true">← </span>{editor ? 'Zur Übersicht' : 'Zur Namenssuche'}
      </button></div>
      : <><label>Vor- oder Nachname<input type="search" autoComplete="off" maxLength={120} value={query} placeholder="Mindestens zwei Buchstaben" onChange={event => {
        setQuery(event.target.value); setMatches([]); setMessage('');
      }} /></label>
      {matches.length > 0 && <ul aria-label="Passende Namen">{matches.map(item =>
        <li key={item.id}><button type="button" onClick={() => onSelect(item)}>{item.name}</button></li>)}</ul>}
      <span role="status">{message}</span></>}
  </section>;
}
