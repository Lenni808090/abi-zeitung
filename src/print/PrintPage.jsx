import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api.js';
import { nameFilter } from '../normalize.js';
import { prepareProfile } from './typeset.js';
import Preview from './Preview.jsx';
import './print.css';

function download(book, rows, mode, scope) {
  const who = rows.length === 1 ? rows[0].name.replace(/[^\p{L}\p{N}]+/gu, '-')
    : scope === 'all' ? 'Jahrgang' : 'Auswahl';
  const suffix = { proof: 'Ansicht', spread: 'Doppelseiten', pages: 'Einzelseiten' }[mode];
  const a = document.createElement('a');
  a.href = URL.createObjectURL(book);
  a.download = `Abi-2027-${who}-${suffix}.pdf`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

function status(row) {
  if (row.errors.length) return 'Korrektur nötig';
  if (row.ready) return 'Druckbereit';
  if (!row.hasArticle) return 'Abi-Text fehlt';
  return 'Angaben fehlen';
}

export default function PrintPage({ onSelect, onHome, onSessionExpired }) {
  const [snapshot, setSnapshot] = useState(null);
  const [initial] = useState(() => history.state ?? {});
  const [currentId, setCurrentId] = useState(initial.preview);
  const [selected, setSelected] = useState(() => new Set(initial.selected));
  const [query, setQuery] = useState(initial.query ?? '');
  const [filter, setFilter] = useState(initial.filter === 'finished' ? 'article' : initial.filter ?? '');
  const [scope, setScope] = useState(initial.scope ?? 'one');
  const [mode, setMode] = useState(initial.mode ?? 'proof');
  const [revision, setRevision] = useState(0);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const job = useRef(null);
  const currentRow = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    setMessage('');
    setSnapshot(null);
    api('print', undefined, controller.signal).then(result => {
      if (!controller.signal.aborted) setSnapshot(result);
    }).catch(e => {
      if (controller.signal.aborted) return;
      if (e.status === 401) onSessionExpired();
      else setError(e.message);
    });
    return () => {
      controller.abort();
      job.current?.abort();
      job.current = null;
    };
  }, [revision, onSessionExpired]);

  const rows = useMemo(() => (snapshot ?? []).map(prepareProfile), [snapshot]);
  const matches = nameFilter(query);
  const visible = rows.filter(row => matches(row.name) && (
    !filter || (filter === 'ready' && row.ready) || (filter === 'open' && !row.ready) ||
    (filter === 'errors' && row.errors.length) || (filter === 'article' && row.hasArticle)
  ));
  const index = Math.max(0, visible.findIndex(row => row.id === currentId));
  const current = visible[index];
  const picked = rows.filter(row => selected.has(row.id));
  const targets = scope === 'all' ? rows : scope === 'picked' ? picked : current ? [current] : [];
  const invalid = targets.filter(row => row.errors.length);
  const incomplete = targets.filter(row => !row.ready && !row.errors.length);
  const count = targets.length * (mode === 'pages' ? 2 : 1);
  const busy = progress !== null;

  useLayoutEffect(() => {
    const row = currentRow.current;
    if (!row) return;
    // Keep the preview in place, even when the roster is above it on mobile.
    const list = row.parentElement;
    const top = list.getBoundingClientRect().top + list.clientTop;
    const bounds = row.getBoundingClientRect();
    if (bounds.top < top) list.scrollTop -= top - bounds.top;
    else if (bounds.bottom > top + list.clientHeight) list.scrollTop += bounds.bottom - top - list.clientHeight;
  }, [current, index]);

  function select(ids, checked) {
    const next = new Set(selected);
    for (const id of ids) {
      if (checked) next.add(id);
      else next.delete(id);
    }
    setSelected(next);
    setScope('picked');
    setMessage('');
  }
  function show(id) {
    setCurrentId(id);
    setMessage('');
  }
  function edit(row) {
    // Restore only the controls on return. Fetch the edited profiles again.
    history.replaceState({ preview: row.id, selected: [...selected], query, filter, scope, mode }, '');
    onSelect({ id: row.id, name: row.name });
    window.scrollTo(0, 0);
  }
  function stop() {
    job.current?.abort();
    job.current = null;
    setProgress(null);
  }
  async function generate() {
    if (job.current || !targets.length || invalid.length) return;
    const controller = new AbortController();
    job.current = controller;
    setProgress({ index: 0, name: 'Gespeicherte Daten werden geprüft …' });
    setError('');
    setMessage('');
    function fail(e) {
      if (controller.signal.aborted) return;
      stop();
      if (e.status === 401) onSessionExpired();
      else setError(e.message || 'PDF konnte nicht erstellt werden. Bitte erneut versuchen.');
    }
    try {
      const fresh = await api('print', undefined, controller.signal);
      if (controller.signal.aborted) return;
      const ids = new Set(targets.map(row => row.id));
      const relevant = list => list.filter(row => scope === 'all' || ids.has(row.id));
      if (JSON.stringify(relevant(fresh)) !== JSON.stringify(relevant(snapshot))) {
        setSnapshot(fresh);
        throw Error('Beiträge wurden inzwischen geändert. Die Vorschau ist aktualisiert. Bitte erneut prüfen.');
      }
      const worker = new Worker(new URL('./export.worker.js', import.meta.url), { type: 'module' });
      controller.signal.addEventListener('abort', () => worker.terminate(), { once: true });
      worker.onerror = () => fail(Error('Der PDF-Export konnte nicht gestartet werden. Bitte lade die Seite neu.'));
      worker.onmessage = ({ data }) => {
        if (controller.signal.aborted) return;
        if (data.error || data.status) return fail({ message: data.error, status: data.status });
        if (!data.book) return setProgress(data);
        download(data.book, targets, mode, scope);
        setMessage(`Download gestartet · ${count} ${count === 1 ? 'Seite' : 'Seiten'} · ${(data.book.size / 1e6).toFixed(1).replace('.', ',')} MB`);
        stop();
      };
      worker.postMessage({ profiles: targets, mode });
    } catch (e) { fail(e); }
  }

  return <>
    <div className="print-heading">
      <a href="/" className="link" onClick={onHome}>← Zur Redaktion</a>
      <button className="link" disabled={busy} onClick={() => setRevision(n => n + 1)}>Daten aktualisieren</button>
    </div>
    <div className="print-heading">
      <h1>PDF-Export</h1>
      {rows.length > 0 && <span>{rows.filter(row => row.ready).length} von {rows.length} druckbereit</span>}
    </div>
    {error && <p role="alert">{error}</p>}
    {!snapshot && !error && <p role="status">Steckbriefe werden geladen …</p>}
    {snapshot && !rows.length && <p>Es sind noch keine Personen im Jahrgang hinterlegt.</p>}
    {!!rows.length && <>
      {busy && <div className="job-progress" role="status">
        <span>{progress.index + 1} von {targets.length} · {progress.name}</span>
        <progress value={progress.index} max={targets.length} />
        <button onClick={stop}>Abbrechen</button>
      </div>}
      {message && <p role="status">{message}</p>}
      <fieldset className="print-controls" disabled={busy} aria-label="PDF zusammenstellen">
        <div className="export-bar">
          <label>Umfang<select value={scope} onChange={event => { setScope(event.target.value); setMessage(''); }}>
            <option value="one">Aktuelle Person</option>
            <option value="picked">Auswahl ({picked.length})</option>
            <option value="all">Ganzer Jahrgang ({rows.length})</option>
          </select></label>
          <label>Seitenformat<select value={mode} onChange={event => { setMode(event.target.value); setMessage(''); }}>
            <option value="proof">Ansicht · A4 quer</option>
            <optgroup label="Druck">
              <option value="pages">Einzelseiten + 3 mm Beschnitt</option>
              <option value="spread">Doppelseiten + 3 mm Beschnitt</option>
            </optgroup>
          </select></label>
          <button className="export-go" disabled={!targets.length || !!invalid.length} onClick={generate}>
            PDF erstellen · {count} {count === 1 ? 'Seite' : 'Seiten'}
          </button>
        </div>
        {!!invalid.length ? <div role="alert" className="print-warning">
          Vor dem Export korrigieren
          {invalid.map(row => <button key={row.id} className="link" onClick={() => {
            setFilter(''); setQuery(''); show(row.id);
          }}>{row.name}</button>)}
        </div> : !targets.length ? <p className="print-note">Wähle mindestens eine Person aus.</p>
          : incomplete.length > 0 && <p className="print-note">
            {incomplete.length} {incomplete.length === 1 ? 'Beitrag ist' : 'Beiträge sind'} noch unvollständig. Fehlende Inhalte bleiben im PDF leer.
          </p>}
        <div className="print-workspace">
          <section aria-label="Personen auswählen" className="print-picker">
            <label>Name suchen<input type="search" value={query} onChange={event => setQuery(event.target.value)}
              placeholder="Name eingeben" /></label>
            <select aria-label="Nach Status filtern" value={filter} onChange={event => setFilter(event.target.value)}>
              <option value="">Alle Beiträge</option>
              <option value="ready">Druckbereit</option>
              <option value="article">Abi-Text vorhanden</option>
              <option value="open">Noch offen</option>
              <option value="errors">Korrektur nötig</option>
            </select>
            <div className="print-heading choose-all">
              <button className="link" disabled={!visible.length} onClick={() => select(visible.map(row => row.id), true)}>
                {visible.length} Treffer auswählen
              </button>
              {!!picked.length && <button className="link" onClick={() => select(selected, false)}>Auswahl leeren</button>}
            </div>
            <ul className="print-roster">
              {visible.map(row => <li key={row.id} ref={row === current ? currentRow : null}
                className={row === current ? 'current' : undefined}>
                <label className="print-check">
                  <input type="checkbox" checked={selected.has(row.id)} aria-label={row.name + ' auswählen'}
                    onChange={e => select([row.id], e.target.checked)} />
                </label>
                <button aria-pressed={row === current} onClick={() => show(row.id)}>
                  <strong>{row.name}</strong>
                  <span className={row.errors.length ? 'needs-fix' : row.ready ? 'ready' : ''}>{status(row)}</span>
                </button>
              </li>)}
            </ul>
          </section>
          {!current ? <p role="status">Keine passenden Steckbriefe.</p> :
            <section aria-label="Druckvorschau" className="print-preview">
              <div className="print-heading">
                <h2>{current.name}</h2>
                <div className="print-pager">
                  <button disabled={!index} aria-label="Vorherige Person" onClick={() => show(visible[index-1].id)}>←</button>
                  <span>{index + 1} / {visible.length}</span>
                  <button disabled={index === visible.length - 1} aria-label="Nächste Person" onClick={() => show(visible[index+1].id)}>→</button>
                </div>
              </div>
              <Preview row={current} onSessionExpired={onSessionExpired} />
              <div className="print-heading">
                <span>{current.hasArticle ? 'Abi-Text vorhanden' : 'Abi-Text fehlt'}</span>
                <button className="link" onClick={() => edit(current)}>Steckbrief bearbeiten</button>
              </div>
              {!!current.missing.length && <p className="print-note">Noch offen · {current.missing.join(', ')}</p>}
              {current.errors.map(message => <p role="alert" key={message}>{message}</p>)}
            </section>}
        </div>
      </fieldset>
    </>}
  </>;
}
