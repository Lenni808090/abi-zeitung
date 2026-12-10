import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import worker from './worker.js';

mkdirSync('daten', { recursive: true });
const db = new DatabaseSync('daten/abi.sqlite');
db.exec(readFileSync('server/schema.sql','utf8'));
if (existsSync('daten/namen.sql')) db.exec(readFileSync('daten/namen.sql','utf8'));
const passwordFile = 'daten/redaktion-passwort.txt';
if (!existsSync(passwordFile)) writeFileSync(passwordFile, randomBytes(18).toString('base64url'), { flag: 'wx', mode: 0o600 });
export const localEnv = {
  EDITOR_PASSWORD: readFileSync(passwordFile,'utf8').trim(),
  DB: {
    batch(statements) {
      db.exec('BEGIN IMMEDIATE');
      try {
        const results = statements.map(statement => statement.run());
        db.exec('COMMIT');
        return results;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
    prepare(sql) {
      const statement = db.prepare(sql);
      return { bind(...args) { return {
        first: () => statement.get(...args),
        all: () => ({ results: statement.all(...args) }),
        run: () => ({ meta: statement.run(...args) }),
      }; } };
    }
  }
};
process.on('message', async ({ id, url, method, headers, body }) => {
  try {
    const request = new Request(url, { method, headers, body: method === 'GET' || method === 'HEAD' ? undefined : body });
    const response = await worker.fetch(request, localEnv);
    const payload = response.headers.get('content-type') === 'image/jpeg'
      ? Buffer.from(await response.arrayBuffer()) : await response.text();
    process.send({ id, status: response.status, headers: Object.fromEntries(response.headers), body: payload });
  } catch {
    process.send({ id, status: 500, headers: {}, body: '{}' });
  }
});
process.on('disconnect', () => { db.close(); process.exit(); });
