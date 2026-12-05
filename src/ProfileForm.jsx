import React, { useState } from 'react';
import BirthdayField from './BirthdayField.jsx';

const subjects = ['PuG', 'Wirtschaft', 'Englisch', 'Bio', 'Latein', 'Sport'];
const towns = [
  'Aachen', 'Amberg', 'Ansbach', 'Aschaffenburg', 'Augsburg', 'Bamberg', 'Bayreuth',
  'Berlin', 'Bonn', 'Braunschweig', 'Bremen', 'Chemnitz', 'Coburg', 'Dachau',
  'Darmstadt', 'Deggendorf', 'Dortmund', 'Dresden', 'Düsseldorf', 'Ebersberg', 'Eichstätt',
  'Erding', 'Erfurt', 'Erlangen', 'Essen', 'Frankfurt am Main', 'Freiburg im Breisgau',
  'Freising', 'Fürstenfeldbruck', 'Fürth', 'Garmisch-Partenkirchen', 'Hamburg', 'Hannover',
  'Heidelberg', 'Hof', 'Ingolstadt', 'Karlsruhe', 'Kassel', 'Kaufbeuren', 'Kempten',
  'Kiel', 'Koblenz', 'Köln', 'Landshut', 'Leipzig', 'Lindau', 'Lübeck', 'Magdeburg',
  'Mainz', 'Mannheim', 'Memmingen', 'München', 'Münster', 'Neu-Ulm', 'Nürnberg',
  'Passau', 'Potsdam', 'Regensburg', 'Rosenheim', 'Rostock', 'Saarbrücken', 'Schwabach',
  'Schweinfurt', 'Starnberg', 'Straubing', 'Stuttgart', 'Traunstein', 'Trier', 'Ulm',
  'Weiden in der Oberpfalz', 'Wiesbaden', 'Würzburg',
];
export const questions = [
  ['lieblingscharakter', 'Lieblingscharakter', 160],
  ['bestes_schulerlebnis', 'Bestes Schulerlebnis', 1200],
  ['zukunftsplaene', 'Zukunftspläne', 500],
  ['lebensmotto', 'Lebensmotto', 300],
];

export default function ProfileForm({ onSave, previousTowns = [] }) {
  const [done, setDone] = useState(false);
  function submit(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    onSave(data);
    setDone(true);
  }
  if (done) return <section aria-live="polite">
    <h1>Steckbrief vorgemerkt.</h1><p>Du findest ihn jetzt unter „Redaktion“. Beim Neuladen wird diese Vorschau geleert.</p>
    <button onClick={() => setDone(false)}>Weiteren Steckbrief ausprobieren</button>
  </section>;
  return <>
    <h1>Dein Steckbrief</h1>
    <p className="intro">Vorschau für die Abizeitung. Deine Eingaben bleiben in diesem Tab. Felder mit * sind Pflicht.</p>
    <form onSubmit={submit}>
      <section className="chapter" aria-labelledby="person">
        <h2 id="person">Zur Person</h2>
        <div className="fields">
          <label>Name *<input name="name" autoComplete="name" maxLength={120} required /></label>
          <label>Wohnort<input name="wohnort" list="wohnorte" autoComplete="address-level2"
            placeholder="Ort eingeben oder auswählen" maxLength={120} /></label>
          <datalist id="wohnorte">
            {[...new Set([...previousTowns, ...towns])].map(town => <option key={town} value={town} />)}
          </datalist>
          <label>W-Seminar *<input name="w_seminar" maxLength={180} required /></label>
          <label>Leistungsfach *<select name="leistungsfach" required defaultValue="">
            <option value="" disabled>Bitte wählen</option>
            {subjects.map(s => <option key={s}>{s}</option>)}
          </select></label>
          <BirthdayField />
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
