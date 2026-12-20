import React, { useEffect, useRef, useState } from 'react';
import SeminarField from './SeminarField.jsx';
import BirthdayField from './BirthdayField.jsx';

import NameField from './NameField.jsx';
import PhotoSection from './PhotoSection.jsx';
import { api } from './api.js';
import { useLiveData } from './useLiveData.js';
import { getBrowserId } from './browserIdentity.js';
import fields from './fields.json';
import { logoUrl, mm, prepareProfile, printQuestions, textIssues } from './print/typeset.js';
const { subjects } = fields;

function TextField({ name, label, value = '', original = '', limit, rows, className, issue }) {
  const Control = rows ? 'textarea' : 'input';
  const warningId = issue ? name + '-warning' : undefined;
  return <label className={className}>{label}
    <Control name={name} type={rows ? undefined : 'text'} rows={rows}
      maxLength={Math.max(limit, original.length)} defaultValue={value}
      aria-invalid={warningId ? true : undefined} aria-describedby={warningId} />
    {issue && <small role="alert" id={warningId} className="print-issue">{issue.hint}</small>}
    <small className={value.length > limit ? 'over-limit' : undefined}>
      {value.length} / {limit} Zeichen{value.length > limit && ' · Alter Eintrag über dem neuen Limit'}
    </small>
  </label>;
}

function PrintHint({ profile, editor, blocked }) {
  const { errors, fit } = profile;
  const tight = fit.sz < 9 * mm || fit.z < 9.5 * mm;
  return <div className="print-hint" role="status">
    {errors.length ? <><strong>Zu wenig Platz oder ungeeignete Zeichen</strong>
      {errors.map(error => <div key={error}>{error}</div>)}
      <div>{blocked ? 'Entferne die markierten Zeichen, bevor du speicherst.'
        : 'Speichern ist möglich. Vor dem PDF-Export bitte korrigieren.'}</div></>
      : tight ? 'Der Platz wird knapp. Die Schrift ist für den Druck schon verkleinert.'
      : editor ? 'Steckbrief und Abi-Text passen ins Drucklayout.' : 'Deine Antworten passen ins Drucklayout.'}
  </div>;
}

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

export default function ProfileForm({ student, editor, drafts, onSelect, onBack, prompt, onPrompt, onSessionExpired, onPrint }) {
  return <>
    <h1>Steckbriefe</h1>
    {!editor && <p className="intro">Du kannst alle Steckbriefe lesen. Wähle zum Speichern deinen eigenen Namen.</p>}
    <NameField selected={student} editor={editor} onSelect={onSelect} onBack={onBack} />
    {student && <Profile key={student.id + ':' + editor} student={student} editor={editor} drafts={drafts}
      prompt={prompt} onPrompt={onPrompt} onBack={onBack} onSessionExpired={onSessionExpired} onPrint={onPrint} />}
  </>;
}

function Profile({ student, editor, drafts, prompt, onPrompt, onBack, onSessionExpired, onPrint }) {
  const live = useLiveData('steckbrief?student=' + encodeURIComponent(student.id) + (editor ? '&redaktion=1' : ''));
  const { draft, update: setDraft } = drafts;
  const [reset, setReset] = useState(0);
  const [notice,setNotice] = useState('');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [pending,setPending] = useState(null);
  const form = useRef(null);
  const skippedPrompt = useRef(null);
  // Verify access again before showing a restored draft. Keep its original
  // version so changes made while the form was closed still cause a conflict.
  const base = live.data && (draft?.base ?? live.data);
  const answers = draft?.values ?? base?.answers;
  const article = draft?.values.article ?? base?.article;
  const finished = draft?.values.finished ?? (base?.finished ? '1' : '0');
  const print = base && prepareProfile({ name: student.name, answers, article: editor ? article : '' });
  const issues = base ? textIssues(answers, editor ? article : undefined) : {};
  const [firstIssue] = Object.values(issues);
  const blockedMessage = prompt?.kind === 'characters' ? firstIssue?.message
    : !editor && prompt?.kind === 'blocked' ? prompt.message : null;
  const conflict = draft && live.data && draft.base.version !== live.data.version;
  useEffect(() => {
    if (editor && live.error?.status === 401) onSessionExpired();
  }, [editor, live.error, onSessionExpired]);
  useEffect(() => {
    if (prompt?.kind !== 'characters' || !base) return;
    if (!firstIssue) { onBack(); return; }
    const field = form.current.elements.namedItem(firstIssue.name);
    // Let the browser finish closing the modal and restoring history first.
    return () => requestAnimationFrame(() => field?.focus());
  }, [prompt, base, firstIssue?.name, onBack]);
  useEffect(() => {
    if (editor || prompt?.kind !== 'confirm' || pending) {
      skippedPrompt.current = null;
    } else if (skippedPrompt.current !== prompt) {
      // History survives reloads, but the unsaved form does not.
      skippedPrompt.current = prompt;
      onBack();
    }
  }, [editor, prompt, pending, onBack]);
  function change(event) {
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const original = { ...base.answers, article: base.article, finished: base.finished ? '1' : '0' };
    const changed = Object.entries(values).some(([name, value]) => value !== (original[name] ?? ''));
    setDraft(changed ? { base, values } : null);
    setPending(null);
    setError('');
    setNotice('');
  }
  function discard() {
    setDraft(null);
    setPending(null);
    setError('');
    setReset(n => n + 1);
  }
  function submit(event) {
    event.preventDefault();
    if (!form.current || !base || busy || conflict) return;
    if (firstIssue) {
      // Only the dialog kind belongs in browser history, never private content.
      onPrompt({ kind: 'characters' });
      return;
    }
    const payload = { ...Object.fromEntries(new FormData(form.current)), student:student.id, version:base.version };
    if (editor) payload.finished = payload.finished === '1';
    save(payload);
  }
  async function save(payload) {
    setBusy(true); setError(''); setNotice('');
    try {
      if (!editor) payload.browserId ??= await getBrowserId();
      const saved = await api(editor ? 'profiles?redaktion=1' : 'profiles', payload, undefined,
        { credentials: editor ? 'same-origin' : 'omit' });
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
    {blockedMessage && <ProfileDialog className="blocked-dialog" title="Speichern gesperrt" description={blockedMessage} onCancel={onBack}>
      <button type="button" autoFocus onClick={onBack}>Verstanden</button>
    </ProfileDialog>}
    {live.error && <p role="alert">Steckbrief konnte nicht aktualisiert werden. <button className="link" onClick={live.refresh}>Erneut laden</button></p>}
    {!base && !live.error && <p role="status">Steckbrief wird geladen …</p>}
    {base && <PhotoSection student={student} editor={editor} photos={live.data?.photos} refresh={live.refresh}
      prompt={prompt} onPrompt={onPrompt} onBack={onBack}
      onBlocked={message => onPrompt({ kind: 'blocked', message })} onSessionExpired={onSessionExpired} />}
    {base && <form ref={form} key={`${base.version}:${reset}`} noValidate={!!firstIssue} onSubmit={submit} onChange={change}>
      <fieldset disabled={busy} className="profile-fields">
      <section className="chapter" aria-labelledby="person">
        <h2 id="person">Zur Person</h2>
        <div className="fields">
          <TextField name="wohnort" label="Wohnort" value={answers.wohnort} original={base.answers.wohnort}
            limit={fields.townLimit} issue={issues.wohnort} />
          <BirthdayField value={answers.geburtstag} />
          <SeminarField initialValue={answers.w_seminar} required={!editor} />
          <div className="subject-field"><label>{editor ? 'Leistungsfach' : 'Leistungsfach *'}<select name="leistungsfach" required={!editor} defaultValue={answers.leistungsfach ?? ''}>
            <option value="" disabled={!editor}>Bitte wählen</option>
            {subjects.map(s => <option key={s}>{s}</option>)}
          </select><small>Bestimmt das Wappen im Steckbrief.</small></label>
            {print.logo && <img src={logoUrl(print.logo)} alt={`Wappen für ${answers.leistungsfach}`} width="92" height="92" />}
          </div>
        </div>
      </section>
      <section className="chapter" aria-labelledby="fragen">
        <h2 id="fragen">{editor ? 'Antworten' : 'Deine Antworten'}</h2>
        <div className="fields single">{printQuestions.map(([name, label, limit]) =>
          <TextField key={name} name={name} label={label} value={answers[name]} original={base.answers[name]}
            limit={limit} rows={name === 'bestes_schulerlebnis' ? 3 : 2} issue={issues[name]} />
        )}</div>
      </section>
      {editor && <section className="chapter" aria-labelledby="editorial-profile-title">
        <h2 id="editorial-profile-title">Redaktion</h2>
        <div className="fields">
          <label>Status<select name="finished" defaultValue={finished}>
            <option value="0">Entwurf</option>
            <option value="1">Fertig</option>
          </select></label>
          <TextField className="editorial-article" name="article" label="Abi-Text" value={article}
            original={base.article} limit={fields.articleLimit} rows={10} issue={issues.article} />
        </div>
      </section>}
      <PrintHint profile={print} editor={editor} blocked={!!firstIssue} />
      {conflict && <p role="alert">Es gibt eine neuere Fassung. Kopiere eigene Änderungen, die du behalten möchtest.{' '}
        <button type="button" className="link" onClick={discard}>Gespeicherte Fassung übernehmen</button></p>}
      <div className="actions">{error && <span role="alert">{error}</span>}
        <span role="status">{notice}</span>
        {draft && !conflict && <button type="button" className="link" onClick={() => {
          if (window.confirm('Ungespeicherte Änderungen an diesem Steckbrief verwerfen?')) discard();
        }}>Änderungen verwerfen</button>}
        {editor && !draft && <button type="button" className="link" onClick={onPrint}>PDF-Vorschau</button>}
        <button disabled={busy || !!conflict}>{busy ? 'Wird gespeichert …' : editor ? 'Speichern' : 'Steckbrief senden'}</button></div>
      </fieldset>
    </form>}
  </>;
}
