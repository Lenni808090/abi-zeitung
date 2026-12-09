import fields from '../src/fields.json' with { type: 'json' };
import { normalize } from './normalize.js';

class Problem extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const fail = (status, message) => { throw new Problem(status, message); };
const json = (body, status = 200, headers = {}) => Response.json(body, { status, headers: { 'cache-control': 'no-store', ...headers } });
const hash = async value => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))), b => b.toString(16).padStart(2, '0')).join('');
const otherProfileMessage = 'Nö, so wird das nichts. Bleib schön bei deinem.';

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
function answers(body) {
  const data = {};
  for (const [key, label, limit] of [...fields.questions, ['wohnort', 'Wohnort', 120], ['geburtstag', 'Geburtstag', 10]]) {
    if (typeof body[key] === 'string' && body[key].length > limit) fail(400, `${label}: maximal ${limit} Zeichen.`);
    data[key] = string(body[key] ?? '', limit);
  }
  const day = data.geburtstag;
  if (day && (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(Date.parse(day)) || new Date(day).toISOString().slice(0,10) !== day || day > new Date().toISOString().slice(0,10))) fail(400, 'Bitte prüfe deinen Geburtstag.');
  if (!fields.seminars.includes(body.w_seminar) || !fields.subjects.includes(body.leistungsfach)) fail(400, 'Bitte wähle Seminar und Leistungsfach.');
  return { ...data, w_seminar: body.w_seminar, leistungsfach: body.leistungsfach };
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
    const term = normalize(string(url.searchParams.get('q') || '', 120));
    if (term.length < 2) return json([]);
    const words = term.split(' ').map(w => '% ' + w.replace(/[!%_]/g, '!$&') + '%');
    const where = words.map(() => "(' ' || search) LIKE ? ESCAPE '!'").join(' AND ');
    return json((await query('SELECT id, name FROM students WHERE ' + where + ' ORDER BY name LIMIT 8', ...words).all()).results);
  }
  if (request.method === 'GET' && path === '/api/steckbrief') {
    const id = string(url.searchParams.get('student') ?? '', 36);
    const row = await query('SELECT p.answers FROM students s LEFT JOIN profiles p ON p.student=s.id WHERE s.id=?', id).first();
    if (!row) fail(404, 'Dieser Name wurde nicht gefunden.');
    return json(row.answers ? { answers: answers(JSON.parse(row.answers)), version: await hash(row.answers) } : { answers: {}, version: null });
  }
  if (request.method === 'POST' && path === '/api/profiles') {
    const id = string(body.student, 36);
    const key = await browserKey(body.browserId);
    const current = await query(
      'SELECT p.answers, b.student AS bound_student FROM students s LEFT JOIN profiles p ON p.student=s.id LEFT JOIN browser_profiles b ON b.browser_key=? WHERE s.id=?',
      key, id
    ).first();
    if (!current) fail(400, 'Bitte wähle deinen Namen aus der Liste.');
    if (current.bound_student && current.bound_student !== id) fail(403, otherProfileMessage);
    const data = answers(body);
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
  if (!await loggedIn()) fail(401, 'Bitte melde dich bei der Redaktion an.');
  if (path === '/api/profiles' && request.method === 'GET') {
    const { results } = await query('SELECT p.*, s.name FROM profiles p JOIN students s ON s.id=p.student ORDER BY submitted DESC,s.name').all();
    return json(results.map(({ answers, ...row }) => ({ ...row, ...JSON.parse(answers) })));
  }
  if (path === '/api/editorial' && request.method === 'POST') {
    const article = string(body.article, 12000);
    if (body.finished && !article) fail(400, 'Für einen fertigen Beitrag fehlt der Redaktionstext.');
    if (!Number.isSafeInteger(body.revision) || typeof body.finished !== 'boolean') fail(400, 'Ungültiger Entwurf.');
    const result = await query('UPDATE profiles SET article=?, assignee=?, finished=?, revision=revision+1 WHERE student=? AND revision=?', article, string(body.assignee,120), Number(body.finished), string(body.student,36), body.revision).run();
    if (!result.meta.changes) fail(409, 'Der Beitrag wurde zwischenzeitlich geändert. Kopiere deinen Text und öffne den Beitrag erneut.');
    return json({ revision: body.revision + 1 });
  }
  fail(404, 'Unbekannte Anfrage.');
}
export default { async fetch(request, env) {
  try { return await route(request, env); }
  catch (error) {
    if (!(error instanceof Problem)) console.error('Backendfehler', error.name);
    return json({ error: error instanceof Problem ? error.message : 'Speichern oder Laden gerade nicht möglich. Bitte versuche es erneut.' }, error.status || 503);
  }
} };
