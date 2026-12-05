import React, { useState } from 'react';
import SeminarField from './SeminarField.jsx';
import BirthdayField from './BirthdayField.jsx';

const subjects = ['PuG', 'Wirtschaft', 'Englisch', 'Bio', 'Latein', 'Sport'];
export const questions = [
  ['lieblingscharakter', 'Lieblingscharakter', 160],
  ['bestes_schulerlebnis', 'Bestes Schulerlebnis', 1200],
  ['zukunftsplaene', 'Zukunftspläne', 500],
  ['lebensmotto', 'Lebensmotto', 300],
];

export default function ProfileForm({ onSave }) {
  const [done, setDone] = useState(false);
  function submit(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    if (data.geburtstag) {
      const [year, month, day] = data.geburtstag.split('-');
      data.geburtstag = [day, month, year].join('.');
    }
    onSave(data);
    setDone(true);
  }
  if (done) return <section aria-live="polite">
    <h1>Steckbrief vorgemerkt.</h1><p>Du findest ihn jetzt unter „Redaktion“. Beim Neuladen wird diese Vorschau geleert.</p>
    <button onClick={() => setDone(false)}>Weiteren Steckbrief ausprobieren</button>
  </section>;
  return <>
    <h1>Dein Steckbrief</h1>
    <p className="intro">Für die Abizeitung. Felder mit * sind Pflicht.</p>
    <form onSubmit={submit}>
      <section className="chapter" aria-labelledby="person">
        <h2 id="person">Zur Person</h2>
        <div className="fields">
          <label>Name *<input name="name" autoComplete="name" maxLength={120} required /></label>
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
      <div className="actions"><button>Steckbrief vormerken</button></div>
    </form>
  </>;
}
