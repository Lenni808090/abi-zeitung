import React, { useState } from 'react';

const months = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
  'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const daysPerMonth = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export default function BirthdayField() {
  const [day, setDay] = useState('');
  const [month, setMonth] = useState('');
  const limit = daysPerMonth[Number(month) - 1] ?? 31;

  function changeMonth(event) {
    const next = event.target.value;
    setMonth(next);
    if (Number(day) > (daysPerMonth[Number(next) - 1] ?? 31)) setDay('');
  }

  return <fieldset className="birthday">
    <legend>Geburtstag</legend>
    <div>
      <select aria-label="Tag des Geburtstags" autoComplete="bday-day" value={day}
        required={Boolean(month)} onChange={event => setDay(event.target.value)}>
        <option value="">Tag</option>
        {Array.from({ length: limit }, (_, i) => <option key={i + 1}>{i + 1}</option>)}
      </select>
      <select aria-label="Monat des Geburtstags" autoComplete="bday-month" value={month}
        required={Boolean(day)} onChange={changeMonth}>
        <option value="">Monat</option>
        {months.map((name, i) => <option key={name} value={i + 1}>{name}</option>)}
      </select>
    </div>
    <input type="hidden" name="geburtstag" value={day && month ? day + '. ' + months[Number(month) - 1] : ''} />
  </fieldset>;
}
