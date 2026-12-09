import React from 'react';

export default function BirthdayField({ value = '' }) {
  const now = new Date();
  const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
  return <label>Geburtstag
    <input type="date" name="geburtstag" defaultValue={value} autoComplete="bday" min="0001-01-01" max={today} />
  </label>;
}
