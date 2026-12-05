import React, { useState } from 'react';
import { questions } from './ProfileForm.jsx';

export function Login({ onLogin }) {
  const [error, setError] = useState('');
  function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (form.get('password') !== 'redaktion') {
      setError('Das Passwort stimmt nicht.');
      return;
    }
    onLogin(form.has('remember'));
  }
  return <>
    <h1>Redaktion</h1>
    <p className="intro">Für die Vorschau lautet das Passwort <strong>redaktion</strong>.</p>
    <form className="login" onSubmit={submit}>
      <label>Passwort<input name="password" type="password" autoComplete="current-password" required /></label>
      <label className="choice"><input type="checkbox" name="remember" /> Diesen Browser 30 Tage merken</label>
      {error && <p role="alert">{error}</p>}
      <button>Redaktion öffnen</button>
    </form>
  </>;
}

export function Inbox({ entries, onLogout }) {
  return <>
    <div className="heading-row"><h1>Posteingang</h1>
      <button className="link" onClick={onLogout}>Abmelden</button>
    </div>
    <div className="inbox-head"><h2>Steckbriefe in diesem Tab</h2></div>
    {entries.length === 0 ? <p>Der Posteingang ist leer. <a href="#steckbrief">Ersten Steckbrief ausprobieren</a></p>
      : entries.map(item => <details key={item.id}>
        <summary>{item.name}<span>{item.w_seminar}</span></summary>
        <dl>{[['wohnort', 'Wohnort'], ['geburtstag', 'Geburtstag'], ['leistungsfach', 'Leistungsfach'], ...questions]
          .filter(([key]) => item[key]).map(([key, title]) =>
            <div key={key}><dt>{title}</dt><dd>{item[key]}</dd></div>)}</dl>
      </details>)}
  </>;
}
