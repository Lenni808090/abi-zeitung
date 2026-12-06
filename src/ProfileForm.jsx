import React, { useState } from 'react';
import SeminarField from './SeminarField.jsx';
import BirthdayField from './BirthdayField.jsx';

import NameField from './NameField.jsx';
import { api } from './api.js';
import fields from './fields.json';
const { subjects, questions } = fields;

export default function ProfileForm({ onSave }) {
  const [done, setDone] = useState(false);
  const [student,setStudent] = useState(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  async function submit(event) {
    event.preventDefault();
    if (!student || busy) return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true); setError('');
    try {
      await api('profiles', { ...data, student:student.id });
      setDone(true); onSave();
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  if (done) return <section aria-live="polite">
    <h1>Steckbrief abgegeben.</h1><p>Danke, {student.name}! Dein Steckbrief ist bei der Redaktion angekommen.</p>
  </section>;
  return <>
    <h1>Dein Steckbrief</h1>
    <p className="intro">Für die Abizeitung. Felder mit * sind Pflicht.</p>
    <NameField selected={student} onSelect={setStudent} />
    <form onSubmit={submit} hidden={!student}>
      <section className="chapter" aria-labelledby="person">
        <h2 id="person">Zur Person</h2>
        <div className="fields">
          <BirthdayField />
          <label className="town-field">Wohnort<input type="text" name="wohnort" maxLength={120} /></label>
          <SeminarField />
          <label>Leistungsfach *<select name="leistungsfach" required defaultValue="">
            <option value="" disabled>Bitte wählen</option>
            {subjects.map(s => <option key={s}>{s}</option>)}
          </select></label>
        </div>
      </section>
      <section className="chapter" aria-labelledby="fragen">
        <h2 id="fragen">Deine Antworten</h2>
        <div className="fields single">{questions.map(([name, label, limit]) =>
          <label key={name}>{label}{name === 'bestes_schulerlebnis' || name === 'zukunftsplaene'
            ? <textarea name={name} rows={3} maxLength={limit} />
            : <input name={name} maxLength={limit} />}</label>
        )}</div>
      </section>
      <div className="actions">{error && <span role="alert">{error}</span>}
        <button disabled={busy}>{busy ? 'Wird gespeichert ...' : 'Steckbrief abgeben'}</button></div>
    </form>
  </>;
}
