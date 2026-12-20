import fields from '../src/fields.json' with { type: 'json' };
import { searchName } from '../src/normalize.js';
import { checkStudentFields, textIssues } from '../src/print/typeset.js';
import { readPhoto } from './photos.js';

class Problem extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const fail = (status, message) => { throw new Problem(status, message); };
const json = (body, status = 200, headers = {}) => Response.json(body, { status, headers: { 'cache-control': 'no-store', ...headers } });
const hash = async value => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))), b => b.toString(16).padStart(2, '0')).join('');
const otherProfileMessage = 'Netter Versuch. Du kannst nur deinen eigenen Steckbrief ändern.';

async function browserKey(id) {
  if (typeof id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id)) {
    fail(400, 'Deine Browserkennung fehlt oder ist ungültig. Lade die Seite neu und versuche es noch einmal.');
  }
  return hash(id);
}

function string(value, limit) {
  if (typeof value !== 'string' || value.length > limit) fail(400, 'Bitte prüfe deine Eingaben.');
  return value.trim();
}
// A legacy overlong field may stay as it is or shrink, but may not grow.
function limited(value, limit, label, previous = '') {
  const allowed = Math.max(limit, previous.length);
  if (typeof value === 'string' && value.length > allowed) fail(400, `${label}: maximal ${limit} Zeichen.`);
  return string(value, allowed);
}
function answers(body, allowIncomplete = false, previous = {}) {
  const data = {};
  for (const [key, label, limit] of [...fields.questions, ['wohnort', 'Wohnort', fields.townLimit], ['geburtstag', 'Geburtstag', 10]]) {
    data[key] = limited(body[key] ?? '', limit, label, previous[key]);
  }
  const day = data.geburtstag;
  if (day && (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(Date.parse(day)) || new Date(day).toISOString().slice(0,10) !== day || day > new Date().toISOString().slice(0,10))) fail(400, 'Bitte prüfe deinen Geburtstag.');
  for (const [key, choices] of [['w_seminar', fields.seminars], ['leistungsfach', fields.subjects]]) {
    const value = body[key] ?? '';
    if (!choices.includes(value) && !(allowIncomplete && value === '')) fail(400, 'Bitte wähle Seminar und Leistungsfach.');
    data[key] = value;
  }
  return data;
}
function validateText(data, article) {
  const [issue] = Object.values(textIssues(data, article));
  if (issue) fail(400, issue.message);
}
function profileVersion(row, editorial) {
  if (row.answers == null) return null;
  return hash(editorial ? JSON.stringify([row.answers, row.article, row.assignee, row.finished]) : row.answers);
}
async function route(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (!path.startsWith('/api/')) return env.ASSETS.fetch(request);
  const query = (sql, ...args) => env.DB.prepare(sql).bind(...args);
  const now = Math.floor(Date.now() / 1000);
  const token = request.headers.get('cookie')?.match(/(?:^|;\s*)abi_session=([\da-f-]{36})(?:;|$)/)?.[1];
  const sessionKey = token && await hash(token);
  const loggedIn = async () => !!(sessionKey && await query('SELECT 1 FROM sessions WHERE token=? AND expires>?', sessionKey, now).first());
  const cookie = (value, age) => 'abi_session=' + value + '; Path=/; HttpOnly; SameSite=Strict' + (url.protocol === 'https:' ? '; Secure' : '') + (age === undefined ? '' : '; Max-Age=' + age);
  if (path === '/api/photo' && ['GET', 'POST'].includes(request.method)) {
    const id = string(url.searchParams.get('student') ?? '', 36);
    const kind = url.searchParams.get('kind');
    if (kind !== 'childhood' && kind !== 'editorial') fail(400, 'Unbekannter Fototyp.');
    if (kind === 'editorial' && !await loggedIn()) fail(401, 'Bitte melde dich bei der Redaktion an.');
    if (request.method === 'GET') {
      const photo = await query('SELECT image, version FROM photos WHERE student=? AND kind=?', id, kind).first();
      if (!photo) fail(404, 'Für diesen Steckbrief gibt es noch kein Foto.');
      if (url.searchParams.has('expected') && url.searchParams.get('expected') !== photo.version) {
        fail(409, 'Das Foto wurde geändert. Bitte aktualisiere die Druckvorschau.');
      }
      return new Response(Uint8Array.from(photo.image), { headers: {
        'content-type': 'image/jpeg', 'cache-control': 'no-store',
        'x-content-type-options': 'nosniff', 'cross-origin-resource-policy': 'same-origin'
      } });
    }

    if (request.headers.get('origin') !== url.origin) fail(403, 'Anfrage von anderer Website abgelehnt.');
    const student = await query('SELECT id FROM students WHERE id=?', id).first();
    if (!student) fail(404, 'Dieser Name wurde nicht gefunden.');
    let key;
    if (kind === 'childhood') {
      if (await loggedIn()) fail(403, 'Das Kindheitsfoto wird über den öffentlichen Steckbrief hochgeladen.');
      key = await browserKey(request.headers.get('x-browser-id'));
      const owner = await query('SELECT student FROM browser_profiles WHERE browser_key=?', key).first();
      if (owner && owner.student !== id) fail(403, otherProfileMessage);
      if (!owner && request.headers.get('x-confirmed-student') !== id) {
        fail(428, 'Bitte bestätige zuerst, dass dies dein eigener Steckbrief ist.');
      }
    }
    const expected = request.headers.get('x-photo-version');
    const previous = expected === 'new' ? null : expected;
    const unchanged = '(SELECT version FROM photos WHERE student=? AND kind=?) IS ?';
    const stale = 'Dieses Foto wurde inzwischen geändert. Öffne den Steckbrief neu, um das aktuelle Foto anzusehen.';
    const image = await readPhoto(request, kind, fail);
    const version = crypto.randomUUID();
    const upsert = 'INSERT INTO photos(student, kind, image, version) SELECT ?, ?, ?, ? WHERE ' + unchanged;
    const update = ' ON CONFLICT(student, kind) DO UPDATE SET image=excluded.image, version=excluded.version';
    if (kind === 'editorial') {
      const result = await query(upsert + update, id, kind, image, version, id, kind, previous).run();
      if (!result.meta.changes) fail(409, stale);
    } else {
      const claim = query('INSERT INTO browser_profiles SELECT ?, ? WHERE ' + unchanged +
        ' ON CONFLICT(browser_key) DO NOTHING', key, id, id, kind, previous);
      const write = query(upsert +
        ' AND EXISTS (SELECT 1 FROM browser_profiles WHERE browser_key=? AND student=?)' + update,
      id, kind, image, version, id, kind, previous, key, id);
      const [, result] = await env.DB.batch([claim, write]);
      if (!result.meta.changes) {
        const owner = await query('SELECT student FROM browser_profiles WHERE browser_key=?', key).first();
        if (owner && owner.student !== id) fail(403, otherProfileMessage);
        fail(409, stale);
      }
    }
    return json({ version });
  }
  let body;
  if (request.method !== 'GET') {
    if (request.headers.get('origin') !== url.origin) fail(403, 'Anfrage von anderer Website abgelehnt.');
    if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') fail(415, 'JSON erforderlich.');
    const raw = await request.text();
    if (raw.length > 40000) fail(413, 'Eingabe zu lang.');
    try { body = JSON.parse(raw); } catch { fail(400, 'Ungültige Eingabe.'); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) fail(400, 'Ungültige Eingabe.');
  }
  if (request.method === 'GET' && path === '/api/names') {
    const term = searchName(string(url.searchParams.get('q') || '', 120));
    if (term.length < 2) return json([]);
    const words = term.split(' ').map(w => '% ' + w.replace(/[!%_]/g, '!$&') + '%');
    const search = "(' ' || replace(replace(replace(search, '-', ' '), '‐', ' '), '‑', ' '))";
    const where = words.map(() => search + " LIKE ? ESCAPE '!'").join(' AND ');
    return json((await query('SELECT id, name FROM students WHERE ' + where + ' ORDER BY search, name LIMIT 8', ...words).all()).results);
  }
  if (request.method === 'GET' && (path === '/api/editorial' || path === '/api/print')) {
    if (!await loggedIn()) fail(401, 'Bitte melde dich bei der Redaktion an.');
    const print = path === '/api/print';
    const { results } = await query(`
      SELECT s.id, s.name, p.answers, p.assignee, p.finished,
        ${print ? 'p.article' : 'length(trim(p.article)) > 0 AS has_article'},
        childhood.version AS childhood, editorial.version AS editorial
      FROM students s
      LEFT JOIN profiles p ON p.student=s.id
      LEFT JOIN photos childhood ON childhood.student=s.id AND childhood.kind='childhood'
      LEFT JOIN photos editorial ON editorial.student=s.id AND editorial.kind='editorial'
      ORDER BY s.search, s.name
    `).all();
    // One consistent text snapshot. Photos are streamed separately, by version.
      if (print) return json(results.map(row => {
        const stored = JSON.parse(row.answers ?? '{}');
        return {
          id: row.id, name: row.name, answers: row.answers ? answers(stored, true, stored) : {},
          article: row.article ?? '', finished: !!row.finished,
          photos: { childhood: row.childhood, editorial: row.editorial }
        };
      }));
    return json(results.map(row => {
      const data = JSON.parse(row.answers ?? '{}');
      return {
        id: row.id, name: row.name, assignee: row.assignee ?? '',
        articleStatus: row.has_article ? (row.finished ? 'finished' : 'draft') : 'missing',
        ...checkStudentFields(row.name, data),
        childhoodPhoto: !!row.childhood, editorialPhoto: !!row.editorial
      };
    }));
  }
  if (request.method === 'GET' && path === '/api/steckbrief') {
    const id = string(url.searchParams.get('student') ?? '', 36);
    const editorial = url.searchParams.get('redaktion') === '1';
    if (editorial && !await loggedIn()) fail(401, 'Bitte melde dich bei der Redaktion an.');
    const columns = editorial ? 'p.answers, p.article, p.assignee, p.finished' : 'p.answers';
    const row = await query('SELECT ' + columns + ' FROM students s LEFT JOIN profiles p ON p.student=s.id WHERE s.id=?', id).first();
    if (!row) fail(404, 'Dieser Name wurde nicht gefunden.');
    const stored = JSON.parse(row.answers ?? '{}');
    const profile = { answers: row.answers ? answers(stored, true, stored) : {},
      version: await profileVersion(row, editorial) };
    if (editorial) {
      profile.article = row.article ?? '';
      profile.assignee = row.assignee ?? '';
      profile.finished = !!row.finished;
    }
    const photos = await query('SELECT kind, version FROM photos WHERE student=?' +
      (editorial ? '' : " AND kind='childhood'"), id).all();
    if (photos.results.length) profile.photos = Object.fromEntries(photos.results.map(({kind, version}) => [kind, version]));
    return json(profile);
  }
  if (request.method === 'POST' && path === '/api/profiles') {
    const id = string(body.student, 36);
    if (url.searchParams.get('redaktion') === '1') {
      if (!await loggedIn()) fail(401, 'Bitte melde dich bei der Redaktion an.');
      const current = await query('SELECT p.answers, p.article, p.assignee, p.finished FROM students s LEFT JOIN profiles p ON p.student=s.id WHERE s.id=?', id).first();
      if (!current) fail(404, 'Dieser Name wurde nicht gefunden.');
      const stale = 'Der Steckbrief oder sein Redaktionsstand wurde inzwischen geändert.';
      if (body.version !== await profileVersion(current, true)) fail(409, stale);
      const data = answers(body, true, JSON.parse(current.answers ?? '{}'));
      const encoded = JSON.stringify(data);
      const article = limited(body.article, fields.articleLimit, 'Abi-Text', current.article ?? '');
      validateText(data, article);
      const assignee = body.assignee === undefined ? current.assignee ?? '' : string(body.assignee, 80);
      if (body.finished !== undefined && typeof body.finished !== 'boolean') fail(400, 'Bitte prüfe den Status des Abi-Texts.');
      const finished = Number(body.finished ?? !!current.finished);
      if (finished && !article) fail(400, 'Schreib zuerst einen Abi-Text, bevor du ihn als fertig markierst.');
      const write = current.answers === null
        ? query('INSERT INTO profiles(student, answers, article, assignee, finished) VALUES (?, ?, ?, ?, ?) ON CONFLICT(student) DO NOTHING',
          id, encoded, article, assignee, finished)
        : query(`UPDATE profiles SET answers=?, article=?, assignee=?, finished=?, revision=revision+1
          WHERE student=? AND answers=? AND article=? AND assignee=? AND finished=?`,
          encoded, article, assignee, finished, id, current.answers, current.article, current.assignee, current.finished);
      if (!(await write.run()).meta.changes) fail(409, stale);
      const version = await profileVersion({ answers:encoded, article, assignee, finished }, true);
      return json({ answers:data, article, assignee, finished:!!finished, version }, current.answers === null ? 201 : 200);
    }
    if (await loggedIn()) fail(403, 'Bitte öffne den Steckbrief als Redaktion erneut.');
    const key = await browserKey(body.browserId);
    const current = await query(
      'SELECT p.answers, b.student AS bound_student FROM students s LEFT JOIN profiles p ON p.student=s.id LEFT JOIN browser_profiles b ON b.browser_key=? WHERE s.id=?',
      key, id
    ).first();
    if (!current) fail(400, 'Bitte wähle deinen Namen aus der Liste.');
    if (current.bound_student && current.bound_student !== id) fail(403, otherProfileMessage);
    const data = answers(body, false, JSON.parse(current.answers ?? '{}'));
    validateText(data);
    const encoded = JSON.stringify(data);
    const exists = current.answers !== null;
    const version = exists ? await hash(current.answers) : null;
    if ((body.version ?? null) !== version) fail(409, 'Jemand hat diesen Steckbrief inzwischen geändert.');
    if (current.answers === encoded) return json({ saved:true, answers:data, version });
    if (!current.bound_student && body.confirmedStudent !== id) {
      fail(428, 'Bitte bestätige zuerst, dass dies dein eigener Steckbrief ist.');
    }

    // Both statements commit together. A stale form cannot claim a profile,
    // and concurrent first saves in two tabs can only claim one student.
    const claim = query(`INSERT INTO browser_profiles (browser_key, student)
      SELECT ?, ? WHERE (SELECT answers FROM profiles WHERE student=?) IS ?
      ON CONFLICT(browser_key) DO NOTHING`, key, id, id, current.answers);
    const ownsProfile = 'EXISTS (SELECT 1 FROM browser_profiles WHERE browser_key=? AND student=?)';
    const write = exists
      ? query('UPDATE profiles SET answers=? WHERE student=? AND answers=? AND ' + ownsProfile, encoded, id, current.answers, key, id)
      : query('INSERT INTO profiles(student, answers) SELECT ?, ? WHERE ' + ownsProfile + ' ON CONFLICT(student) DO NOTHING', id, encoded, key, id);
    const [, result] = await env.DB.batch([claim, write]);
    if (!result.meta.changes) {
      const owner = await query('SELECT student FROM browser_profiles WHERE browser_key=?', key).first();
      if (owner && owner.student !== id) fail(403, otherProfileMessage);
      fail(409, 'Jemand hat diesen Steckbrief inzwischen geändert.');
    }
    return json({ saved:true, answers:data, version:await hash(encoded) }, exists ? 200 : 201);
  }
  if (path === '/api/login' && request.method === 'POST') {
    if (!env.EDITOR_PASSWORD) fail(503, 'Der Redaktionszugang ist noch nicht eingerichtet.');
    const password = string(body.password, 512);
    const client = await hash(request.headers.get('cf-connecting-ip') || 'local');
    await query('DELETE FROM attempts WHERE until <= ?', now).run();
    const attempt = await query('INSERT INTO attempts(client,count,until) VALUES (?,1,?) ON CONFLICT(client) DO UPDATE SET count=count+1 RETURNING count', client, now+600).first();
    if (attempt.count > 10) fail(429, 'Zu viele Versuche. Bitte warte zehn Minuten.');
    if (await hash(password) !== await hash(env.EDITOR_PASSWORD)) fail(401, 'Das Passwort stimmt nicht.');
    await query('DELETE FROM attempts WHERE client=?', client).run();
    await query('DELETE FROM sessions WHERE expires<=?', now).run();
    const value = crypto.randomUUID();
    const duration = body.remember === true ? 30*86400 : 12*3600;
    await query('INSERT INTO sessions VALUES (?,?)', await hash(value), now+duration).run();
    return json({ ok: true }, 200, { 'set-cookie': cookie(value, body.remember === true ? duration : undefined) });
  }
  if (path === '/api/logout' && request.method === 'POST') {
    if (sessionKey) await query('DELETE FROM sessions WHERE token=?', sessionKey).run();
    return json({ ok: true }, 200, { 'set-cookie': cookie('', 0) });
  }
  if (path === '/api/session' && request.method === 'GET') return json({ editor: await loggedIn() });
  fail(404, 'Unbekannte Anfrage.');
}
export default { async fetch(request, env) {
  try { return await route(request, env); }
  catch (error) {
    if (!(error instanceof Problem)) console.error('Backendfehler', error.name);
    return json({ error: error instanceof Problem ? error.message : 'Speichern oder Laden gerade nicht möglich. Bitte versuche es erneut.' }, error.status || 503);
  }
} };
