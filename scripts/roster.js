import { readFileSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { normalize } from '../server/normalize.js';

const names = readFileSync('daten/namen.txt', 'utf8').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
const quote = value => "'" + value.replaceAll("'", "''") + "'";
if (!names.length || new Set(names).size !== names.length) throw Error('Namensliste leer oder doppelte Einträge.');
const sql = names.map(name => {
  const values = [randomUUID(), name, normalize(name)].map(quote).join(', ');
  return 'INSERT INTO students (id, name, search) VALUES (' + values + ') ON CONFLICT(name) DO NOTHING;';
});
writeFileSync('daten/namen.sql', sql.join('\n') + '\n');
console.log(names.length + ' Namen für den Import vorbereitet.');
