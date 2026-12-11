import React, { useEffect, useRef, useState } from 'react';
import SeminarField from './SeminarField.jsx';
import BirthdayField from './BirthdayField.jsx';

import NameField from './NameField.jsx';
import PhotoSection from './PhotoSection.jsx';
import { api } from './api.js';
import { useLiveData } from './useLiveData.js';
import { getBrowserId } from './browserIdentity.js';
import fields from './fields.json';
const { subjects, questions } = fields;

function ProfileDialog({ title, description, children, onCancel, className }) {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  return <dialog ref={dialog} className={className} onCancel={event => { event.preventDefault(); onCancel(); }} aria-labelledby="profile-dialog-title" aria-describedby="profile-dialog-description">
    <div className="heading-row"><h2 id="profile-dialog-title">{title}</h2></div>
    <p id="profile-dialog-description">{description}</p>
    <div className="actions">{children}</div>
  </dialog>;
}

export default function ProfileForm({ student, editor, onSelect, onBack, prompt, onPrompt, onSessionExpired }) {
  return <>
    <h1>Steckbriefe</h1>
    {!editor && <p className="intro">Du kannst alle Steckbriefe lesen. Wähle zum Speichern deinen eigenen Namen.</p>}
    <NameField selected={student} editor={editor} onSelect={onSelect} onBack={onBack} />
    {student && <Profile key={student.id + ':' + editor} student={student} editor={editor}
      prompt={prompt} onPrompt={onPrompt} onBack={onBack} onSessionExpired={onSessionExpired} />}
  </>;
}

function Profile({ student, editor, prompt, onPrompt, onBack, onSessionExpired }) {
  const live = useLiveData('steckbrief?student=' + encodeURIComponent(student.id) + (editor ? '&redaktion=1' : ''));
  const [draft,setDraft] = useState(null);
  const [notice,setNotice] = useState('');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [pending,setPending] = useState(null);
  const form = useRef(null);
  const skippedPrompt = useRef(null);
  const base = draft ?? live.data;
  const conflict = draft && live.data && draft.version !== live.data.version;
  useEffect(() => {
    if (editor && live.error?.status === 401) onSessionExpired();
  }, [editor, live.error, onSessionExpired]);
  useEffect(() => {
    if (editor || prompt?.kind !== 'confirm' || pending) {
      skippedPrompt.current = null;
    } else if (skippedPrompt.current !== prompt) {
      // History survives reloads, but the unsaved form does not.
      skippedPrompt.current = prompt;
      onBack();
    }
  }, [editor, prompt, pending, onBack]);
  function submit(event) {
    event.preventDefault();
    if (!form.current || !base || busy || conflict) return;
    const payload = { ...Object.fromEntries(new FormData(form.current)), student:student.id, version:base.version };
    if (editor) payload.finished = payload.finished === '1';
    save(payload);
  }
  async function save(payload) {
    setBusy(true); setError(''); setNotice('');
    try {
      if (!editor) payload.browserId ??= await getBrowserId();
      const saved = await api(editor ? 'profiles?redaktion=1' : 'profiles', payload);
      live.apply({ ...saved, photos: live.data?.photos }); setDraft(null); setNotice('Steckbrief gespeichert.');
      live.refresh();
      setPending(null);
    } catch (e) {
      if (!editor && e.status === 428) {
        setPending(payload);
        onPrompt({ kind: 'confirm' });
        return;
      }
      if (!editor && e.status === 403) {
        setPending(null);
        onPrompt({ kind: 'blocked', message: e.message });
        return;
      }
      setError(e.message);
      if (editor && e.status === 401) onSessionExpired();
      if (e.status === 409) live.refresh();
    } finally { setBusy(false); }
  }
  return <>
    {!editor && prompt?.kind === 'confirm' && pending && <ProfileDialog title="Ist das dein Steckbrief?" onCancel={() => { if (!busy) setPending(null); }}
      description={<>Du speicherst für <strong>{student.name}</strong>. Danach kannst du nur diesen Steckbrief ändern.</>}>
      {(error || conflict) && <span role="alert">{error || 'Es gibt eine neuere Fassung.'}</span>}
      <button type="button" className="link" autoFocus disabled={busy} onClick={() => setPending(null)}>Abbrechen</button>
      <button type="button" disabled={busy || !!conflict} onClick={() => save({ ...pending, confirmedStudent:student.id })}>
        {busy ? 'Wird gespeichert …' : 'Ja, das bin ich. Speichern'}
      </button>
    </ProfileDialog>}
    {!editor && prompt?.kind === 'blocked' && <ProfileDialog className="blocked-dialog" title="Speichern gesperrt" description={prompt.message} onCancel={onBack}>
      <button type="button" autoFocus onClick={onBack}>Verstanden</button>
    </ProfileDialog>}
    {live.error && <p role="alert">Steckbrief konnte nicht aktualisiert werden. <button className="link" onClick={live.refresh}>Erneut laden</button></p>}
    {!base && !live.error && <p role="status">Steckbrief wird geladen …</p>}
    {base && <PhotoSection student={student} editor={editor} photos={live.data?.photos} refresh={live.refresh}
      prompt={prompt} onPrompt={onPrompt} onBack={onBack}
      onBlocked={message => onPrompt({ kind: 'blocked', message })} onSessionExpired={onSessionExpired} />}
    {base && <form ref={form} key={base.version ?? 'neu'}
      onSubmit={submit} onChange={() => { setDraft(base); setPending(null); setError(''); setNotice(''); }}>
      <fieldset disabled={busy} className="profile-fields">
      <section className="chapter" aria-labelledby="person">
        <h2 id="person">Zur Person</h2>
        <div className="fields">
          <BirthdayField value={base.answers.geburtstag} />
          <label className="town-field">Wohnort<input type="text" name="wohnort" maxLength={120} defaultValue={base.answers.wohnort} /></label>
          <SeminarField initialValue={base.answers.w_seminar} required={!editor} />
          <label>{editor ? 'Leistungsfach' : 'Leistungsfach *'}<select name="leistungsfach" required={!editor} defaultValue={base.answers.leistungsfach ?? ''}>
            <option value="" disabled={!editor}>Bitte wählen</option>
            {subjects.map(s => <option key={s}>{s}</option>)}
          </select></label>
        </div>
      </section>
      <section className="chapter" aria-labelledby="fragen">
        <h2 id="fragen">{editor ? 'Antworten' : 'Deine Antworten'}</h2>
        <div className="fields single">{questions.map(([name, label, limit]) =>
          <label key={name}>{label}{name === 'bestes_schulerlebnis' || name === 'zukunftsplaene'
            ? <textarea name={name} rows={3} maxLength={limit} defaultValue={base.answers[name]} />
            : <input name={name} maxLength={limit} defaultValue={base.answers[name]} />}<small>Max. {limit} Zeichen</small></label>
        )}</div>
      </section>
      {editor && <section className="chapter" aria-labelledby="editorial-profile-title">
        <h2 id="editorial-profile-title">Redaktion</h2>
        <div className="fields">
          <label>Zuständig<input name="assignee" type="text" maxLength={80} defaultValue={base.assignee} /></label>
          <label>Status<select name="finished" defaultValue={base.finished ? '1' : '0'}>
            <option value="0">Entwurf</option>
            <option value="1">Fertig</option>
          </select></label>
          <label className="editorial-article">Abi-Text<textarea name="article" rows={6} maxLength={12000} defaultValue={base.article} /></label>
        </div>
      </section>}
      {conflict && <p role="alert">Es gibt eine neuere Fassung. Kopiere eigene Änderungen, die du behalten möchtest.{' '}
        <button type="button" className="link" onClick={() => { setDraft(null); setError(''); }}>Gespeicherte Fassung übernehmen</button></p>}
      <div className="actions">{error && <span role="alert">{error}</span>}
        <span role="status">{notice}</span>
        <button disabled={busy || !!conflict}>{busy ? 'Wird gespeichert …' : editor ? 'Speichern' : 'Steckbrief senden'}</button></div>
      </fieldset>
    </form>}
  </>;
}
