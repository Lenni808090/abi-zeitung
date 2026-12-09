import React, { useState } from 'react';

import fields from './fields.json';
const { seminars } = fields;
export default function SeminarField({ initialValue = '' }) {
  const [value, setValue] = useState(initialValue);
  return <div className="seminar-field">
    <label htmlFor="w-seminar">W-Seminar *</label>
    <div className="seminar-control">
      <span aria-hidden="true">{value || 'Seminar wählen'}</span>
      <select id="w-seminar" name="w_seminar" value={value} required onChange={event => setValue(event.target.value)}>
        <option value="" disabled>Seminar wählen</option>
        {seminars.map(seminar => <option key={seminar}>{seminar}</option>)}
      </select>
    </div>
  </div>;
}
