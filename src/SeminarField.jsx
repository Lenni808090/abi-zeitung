import React, { useState } from 'react';

const seminars = [
  'Chemie - Lebensmittelchemie',
  'Englisch - Southern gothic',
  'Geographie - Der Bayerische Wald',
  'Geschichte - Brauchtum im Lk Cham zur Zeit des Nationalsozialismus',
  'Latein - Heimatverbundenheit und Verlust in der Antike',
  'Physik - Experimentalphysik',
  'PuG - Fußball unterm Hakenkreuz',
  'Sport - Trainingslehre',
];

export default function SeminarField() {
  const [value, setValue] = useState('');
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
