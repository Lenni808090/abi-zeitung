import test from 'node:test';
import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { once } from 'node:events';
import { DatabaseSync } from 'node:sqlite';
import { maxPhotoBytes } from '../src/photoSettings.js';
import fields from '../src/fields.json' with { type: 'json' };
import { nameFilter, normalize } from '../src/normalize.js';

const childhoodPhoto = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAAFAAQBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAAAP/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AP//Z', 'base64');
const editorialPhoto = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAAEAAMBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAAAP/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AP//Z', 'base64');

test('Steckbriefe, Redaktionsschutz und parallele Abgaben', async t => {
  const cwd = mkdtempSync(join(tmpdir(), 'abi-test-'));
  const cleanup = async () => { const done = once(child, 'exit'); child.disconnect(); await done; };
  t.after(async () => { await cleanup(); rmSync(cwd, { force:true, recursive:true }); });
  mkdirSync(join(cwd, 'daten'));
  mkdirSync(join(cwd, 'server'));
  copyFileSync('server/schema.sql', join(cwd,'server/schema.sql'));
  const ids = Array.from({length:100}, () => crypto.randomUUID());
  const hyphenatedName = {id:crypto.randomUUID(), name:'Testname Schulz-Meier'};
  const photoStudent = crypto.randomUUID();
  const roster = ids.map((id,i) => {
    const name = ['Änne Test', 'Zora Test'][i] ?? 'Test ' + i;
    return `INSERT OR IGNORE INTO students VALUES ('${id}','${name}','${normalize(name)}');`;
  });
  roster.push(`INSERT OR IGNORE INTO students VALUES ('${hyphenatedName.id}','${hyphenatedName.name}','testname schulz-meier');`);
  roster.push(`INSERT OR IGNORE INTO students VALUES ('${photoStudent}','Fototest','fototest');`);
  writeFileSync(join(cwd,'daten/namen.sql'), roster.join('\n'));
  writeFileSync(join(cwd,'daten/redaktion-passwort.txt'),'test-pass');
  const pending = new Map();
  function start() {
    const child = fork(resolve('server/local.js'), [], { cwd, execArgv:[], serialization:'advanced' });
    child.on('message', response => { pending.get(response.id)(response); pending.delete(response.id); });
    return child;
  }
  let child = start();
  function request(path, body, cookie='', headers={}) {
    const id = crypto.randomUUID();
    const binary = Buffer.isBuffer(body);
    return new Promise(ok => {
      pending.set(id,ok);
      child.send({id, url:'https://test.invalid/api/'+path, method:body ? 'POST' : 'GET',
        headers:{origin:'https://test.invalid','content-type':binary ? 'image/jpeg' : 'application/json', cookie, ...headers},
        body:binary ? body : JSON.stringify(body)});
    });
  }
  const matches = JSON.parse((await request('names?q=test')).body);
  assert.equal(matches.length,8);
  assert.equal(matches[0].name, 'Änne Test');
  assert.deepEqual(Object.keys(matches[0]),['id','name']);
  for (const q of ['Meier', 'Schulz-Meier', 'Schulz Meier', 'Schulz‑Meier', 'MEI  sch', 'Testname Meier']) {
    assert.deepEqual(JSON.parse((await request('names?q=' + encodeURIComponent(q))).body), [hyphenatedName]);
    assert.ok(nameFilter(q)(hyphenatedName.name));
  }
  assert.ok(nameFilter('anne')(matches[0].name));
  assert.ok(nameFilter('eier')(hyphenatedName.name));
  assert.ok(nameFilter('')(hyphenatedName.name));
  assert.ok(!nameFilter('Schulz Müller')(hyphenatedName.name));
  assert.equal((await request('profiles')).status,404);
  assert.equal((await request('login',{password:'falsch'})).status,401);
  const form = { w_seminar:'Sport - Trainingslehre',leistungsfach:'Sport' };
  const publicPath = 'steckbrief?student=' + ids[0];
  const editorialPath = publicPath + '&redaktion=1';
  assert.deepEqual(JSON.parse((await request(publicPath)).body), { answers:{}, version:null });
  assert.equal((await request(editorialPath)).status,401);
  assert.equal((await request('editorial')).status,401);
  assert.equal((await request('print')).status,401);
  const browsers = ids.map(() => crypto.randomUUID());
  assert.equal((await request('profiles',{student:ids[0],...form})).status,400);
  const first = { student:ids[0], ...form, browserId:browsers[0] };
  assert.equal((await request('profiles',first)).status,428);
  assert.equal((await request('profiles',{...first,confirmedStudent:ids[1]})).status,428);
  assert.deepEqual(JSON.parse((await request(publicPath)).body), { answers:{}, version:null });
  const writes = await Promise.all(ids.map((student,i) => request('profiles',{student,...form,browserId:browsers[i],confirmedStudent:student})));
  assert.ok(writes.every(reply => reply.status === 201));
  assert.equal((await request('profiles',{student:ids[0],...form,browserId:browsers[0]})).status,409);
  const login = await request('login',{password:'test-pass',remember:true});
  assert.equal(login.status,200);
  assert.match(login.headers['set-cookie'],/HttpOnly.*Secure.*Max-Age/);
  const cookie = login.headers['set-cookie'].split(';')[0];
  const editorSave = 'profiles?redaktion=1';
  const newPath = 'steckbrief?student=' + hyphenatedName.id;
  const submission = {student:hyphenatedName.id, version:null, article:'Erster Abi-Text'};
  const invalidArticle = await request(editorSave, {...submission, article:'Abi 🎓'}, cookie);
  assert.equal(invalidArticle.status,400);
  assert.match(JSON.parse(invalidArticle.body).error, /Netter Versuch.*🎓.*Abi-Text/);
  assert.equal((await request(editorSave, {...submission, article:'a'.repeat(fields.articleLimit + 1)}, cookie)).status,400);
  assert.equal((await request(editorSave, submission)).status,401);
  const created = await request(editorSave, submission, cookie);
  assert.equal(created.status,201);
  const draft = JSON.parse(created.body);
  assert.equal(draft.assignee, '');
  assert.ok(!('finished' in draft));
  assert.deepEqual(JSON.parse((await request(newPath + '&redaktion=1', undefined, cookie)).body), draft);
  const publicDraft = JSON.parse((await request(newPath)).body);
  for (const field of ['article', 'assignee', 'finished']) assert.ok(!(field in publicDraft));
  assert.equal((await request('profiles',{...submission, browserId:browsers[0], version:publicDraft.version})).status,403);
  const update = {...submission, version:draft.version, ...form, wohnort:'Cham', article:'Überarbeitet'};
  assert.equal((await request(editorSave, update, cookie)).status,200);
  const current = JSON.parse((await request(newPath + '&redaktion=1',undefined,cookie)).body);
  assert.equal(current.answers.wohnort,'Cham');
  assert.equal(current.article,'Überarbeitet');
  const edits = await Promise.all(['Redaktionsmitglied A', 'Redaktionsmitglied B'].map(assignee =>
    request(editorSave, {...update,version:current.version,article:'Gemeinsamer Text',assignee},cookie)));
  assert.deepEqual(edits.map(reply => reply.status).sort(), [200,409]);
  const finalDraft = JSON.parse(edits.find(reply => reply.status === 200).body);
  assert.ok(!('finished' in finalDraft));
  assert.match(finalDraft.assignee,/^Redaktionsmitglied [AB]$/);
  assert.equal((await request(editorSave,{...update,version:current.version,wohnort:'Veraltet'},cookie)).status,409);
  assert.equal(JSON.parse((await request(newPath,undefined)).body).answers.wohnort,'Cham');
  const article = 'Unser Testtext';
  const db = new DatabaseSync(join(cwd, 'daten/abi.sqlite'));
  try {
    db.prepare('UPDATE profiles SET article=? WHERE student=?').run(article, ids[0]);
  } finally { db.close(); }
  assert.equal((await request('profiles', undefined, cookie)).status,404);
  assert.equal((await request('editorial',{student:ids[0],revision:0,assignee:'',article:'Neuer Text',finished:true},cookie)).status,404);
  assert.equal(JSON.parse((await request(editorialPath, undefined, cookie)).body).article,article);
  const before = JSON.parse((await request(publicPath)).body);
  assert.deepEqual(Object.keys(before).sort(), ['answers','version']);
  const edit = { student:ids[0], browserId:browsers[0], ...form, version:before.version, lebensmotto:'Neue Fassung' };
  for (const [key, , limit] of [...fields.questions, ['wohnort', 'Wohnort', fields.townLimit]]) {
    assert.equal((await request('profiles',{...edit,[key]:'a'.repeat(limit+1)})).status,400, key);
    const invalid = await request('profiles',{...edit,[key]:'Hallo 👩‍🎓'});
    assert.equal(invalid.status,400, key);
    assert.match(JSON.parse(invalid.body).error, /Netter Versuch.*👩‍🎓/);
  }
  assert.equal((await request('profiles',edit,cookie)).status,403);
  assert.deepEqual(JSON.parse((await request(publicPath)).body), before);
  for (const invalid of [{lebensmotto:'a'.repeat(301)}, {geburtstag:'2026-02-31'}, {leistungsfach:'Unbekannt'}]) {
    assert.equal((await request('profiles',{...edit,...invalid})).status,400);
    assert.deepEqual(JSON.parse((await request(publicPath)).body), before);
  }
  const parallel = await Promise.all(['Neue Fassung A','Neue Fassung B'].map(lebensmotto =>
    request('profiles',{...edit,lebensmotto,article:'Darf nicht gespeichert werden'})));
  assert.deepEqual(parallel.map(result => result.status).sort(),[200,409]);
  const saved = JSON.parse(parallel.find(result => result.status === 200).body);
  assert.notEqual(saved.version,before.version);
  const secondPath = 'steckbrief?student=' + ids[1];
  const second = JSON.parse((await request(secondPath)).body);
  const secondEditorial = JSON.parse((await request(secondPath + '&redaktion=1', undefined, cookie)).body);
  assert.deepEqual(secondEditorial.answers,second.answers);
  assert.equal(secondEditorial.article,'');
  assert.equal((await request(editorSave,{...second.answers,student:ids[1],article:'Zweiter Text',version:secondEditorial.version},cookie)).status,200);
  // Older editorial forms allowed assignments of up to 120 characters.
  const legacyAssignee = 'A'.repeat(120);
  const legacyDb = new DatabaseSync(join(cwd, 'daten/abi.sqlite'));
  try {
    legacyDb.prepare('UPDATE profiles SET assignee=?, finished=1 WHERE student=?').run(legacyAssignee, ids[1]);
    const oldAnswers = { ...form, bestes_schulerlebnis: 'A'.repeat(450), lieblingscharakter: 'Altbestand' };
    legacyDb.prepare('UPDATE profiles SET answers=?, article=? WHERE student=?')
      .run(JSON.stringify(oldAnswers), 'B'.repeat(3300), ids[2]);
  } finally { legacyDb.close(); }
  const old = JSON.parse((await request('steckbrief?student='+ids[2]+'&redaktion=1',undefined,cookie)).body);
  assert.equal(old.answers.bestes_schulerlebnis.length,450);
  assert.ok(!('lieblingscharakter' in old.answers));
  assert.ok(!('lieblingscharakter' in JSON.parse((await request('print', undefined, cookie)).body).find(row => row.id === ids[2]).answers));
  const shorten = { ...old.answers, version: old.version, student:ids[2], article:old.article.slice(0,2900) };
  assert.equal((await request(editorSave, {...shorten, bestes_schulerlebnis:'A'.repeat(451)},cookie)).status,400);
  assert.equal((await request(editorSave, shorten,cookie)).status,200);
  const legacy = JSON.parse((await request(secondPath + '&redaktion=1', undefined, cookie)).body);
  assert.equal(legacy.article, 'Zweiter Text');
  assert.ok(!('finished' in legacy));
  const legacySave = await request(editorSave, {
    ...legacy.answers, student:ids[1], version:legacy.version, article:'Geänderter Text'
  }, cookie);
  assert.equal(legacySave.status,200);
  assert.equal(JSON.parse(legacySave.body).assignee,legacyAssignee);
  assert.deepEqual(JSON.parse((await request(secondPath + '&redaktion=1',undefined,cookie)).body),JSON.parse(legacySave.body));
  // Old tabs may still send a status. It must neither block clearing the text nor override its presence.
  const cleared = await request(editorSave, {
    ...legacy.answers, student:ids[1], version:JSON.parse(legacySave.body).version, article:'', finished:true
  }, cookie);
  assert.equal(cleared.status,200);
  assert.equal(JSON.parse((await request('editorial',undefined,cookie)).body).find(row => row.id === ids[1]).hasArticle,false);
  const restored = await request(editorSave, {
    ...legacy.answers, student:ids[1], version:JSON.parse(cleared.body).version, article:legacy.article, finished:false
  }, cookie);
  assert.equal(restored.status,200);
  const otherEdit = { ...edit, student:ids[1], version:second.version };
  const blocked = await request('profiles', otherEdit);
  assert.equal(blocked.status,403);
  assert.equal(JSON.parse(blocked.body).error,'Netter Versuch. Du kannst nur deinen eigenen Steckbrief ändern.');
  assert.deepEqual(JSON.parse((await request(secondPath)).body),second);

  const unbound = crypto.randomUUID();
  assert.equal((await request('profiles',{...edit,browserId:unbound})).status,409);
  assert.equal((await request('profiles',{...edit,browserId:unbound,version:saved.version,wohnort:'x'.repeat(121)})).status,400);
  assert.equal((await request('profiles',{...saved.answers,student:ids[0],browserId:unbound,version:saved.version})).status,200);
  assert.equal((await request('profiles',{...edit,browserId:unbound,version:saved.version})).status,428);
  assert.equal((await request('profiles',{...otherEdit,browserId:unbound})).status,428);
  assert.equal((await request('profiles',{...otherEdit,browserId:unbound,confirmedStudent:ids[1]})).status,200);
  assert.equal((await request('profiles',{...otherEdit,confirmedStudent:ids[1]})).status,403);

  const sharedBrowser = crypto.randomUUID();
  const firstSaves = await Promise.all(ids.slice(2,4).map(async student => {
    const snapshot = JSON.parse((await request('steckbrief?student='+student)).body);
    return request('profiles',{...form,student,browserId:sharedBrowser,confirmedStudent:student,version:snapshot.version,lebensmotto:'Erster Entwurf'});
  }));
  assert.deepEqual(firstSaves.map(r=>r.status).sort(),[200,403]);
  await cleanup(); child = start();
  assert.equal(JSON.parse((await request(editorialPath,undefined,cookie)).body).article,article);
  const reopened = JSON.parse((await request(publicPath)).body);
  assert.equal(reopened.answers.lebensmotto,saved.answers.lebensmotto);
  assert.equal(reopened.version,saved.version);
  assert.equal((await request('profiles',otherEdit)).status,403);
  assert.equal((await request('profiles',{...edit,version:reopened.version,lebensmotto:'Weiterbearbeitet'})).status,200);
  for (const key of ['article','assignee','finished','revision']) assert.ok(!(key in reopened.answers));

  const childPhotoPath = 'photo?kind=childhood&student=' + photoStudent;
  const editorPhotoPath = 'photo?kind=editorial&student=' + photoStudent;
  const photoProfilePath = 'steckbrief?student=' + photoStudent;
  const owner = { 'x-browser-id':crypto.randomUUID() };
  const confirmed = { ...owner, 'x-confirmed-student':photoStudent };
  assert.equal((await request(childPhotoPath)).status,404);
  assert.equal((await request(childPhotoPath, childhoodPhoto, '', owner)).status,428);
  assert.equal((await request(childPhotoPath, editorialPhoto, '', confirmed)).status,400);
  assert.equal((await request(childPhotoPath, Buffer.alloc(maxPhotoBytes + 1), '', confirmed)).status,413);
  assert.equal((await request(childPhotoPath, childhoodPhoto, '', { ...confirmed, origin:'https://other.invalid' })).status,403);
  assert.equal((await request(childPhotoPath, childhoodPhoto, '', confirmed)).status,200);
  assert.equal((await request('photo?kind=childhood&student=' + ids[0], childhoodPhoto, '', owner)).status,403);
  assert.equal((await request('profiles',{student:photoStudent,...form,browserId:owner['x-browser-id']})).status,201);
  const childImage = await request(childPhotoPath);
  assert.equal(childImage.headers['content-type'],'image/jpeg');
  assert.deepEqual(childImage.body, childhoodPhoto);
  assert.equal((await request(editorPhotoPath, editorialPhoto)).status,401);
  assert.equal((await request(editorPhotoPath, editorialPhoto, cookie)).status,200);
  assert.equal((await request(editorPhotoPath)).status,401);
  const editorImage = await request(editorPhotoPath,undefined,cookie);
  assert.equal(editorImage.headers['cache-control'],'no-store');
  assert.deepEqual(editorImage.body, editorialPhoto);
  assert.deepEqual(Object.keys(JSON.parse((await request(photoProfilePath)).body).photos), ['childhood']);
  assert.deepEqual(Object.keys(JSON.parse((await request(photoProfilePath + '&redaktion=1',undefined,cookie)).body).photos).sort(),
    ['childhood','editorial']);
  const oldVersion = JSON.parse((await request(photoProfilePath)).body).photos.childhood;
  assert.equal((await request(childPhotoPath+'&expected='+oldVersion)).status,200);
  assert.equal((await request(childPhotoPath+'&expected=outdated')).status,409);
  assert.equal((await request(childPhotoPath, childhoodPhoto, '', owner)).status,409);
  const replacements = await Promise.all([childhoodPhoto, childhoodPhoto].map(image =>
    request(childPhotoPath, image, '', { ...owner, 'x-photo-version':oldVersion })));
  assert.deepEqual(replacements.map(reply => reply.status).sort(),[200,409]);
  const newVersion = JSON.parse((await request(photoProfilePath)).body).photos.childhood;
  assert.notEqual(newVersion, oldVersion);
  const editorialVersion = JSON.parse((await request(photoProfilePath + '&redaktion=1',undefined,cookie)).body).photos.editorial;
  const editorialReplacements = await Promise.all([editorialPhoto, editorialPhoto].map(image =>
    request(editorPhotoPath, image, cookie, { 'x-photo-version':editorialVersion })));
  assert.deepEqual(editorialReplacements.map(reply => reply.status).sort(),[200,409]);

  const bulkPhotos = await Promise.all(ids.map((student,i) =>
    request('photo?kind=childhood&student='+student, childhoodPhoto, '',
      { 'x-browser-id':browsers[i], 'x-photo-version':'new' })));
  assert.ok(bulkPhotos.every(reply => reply.status === 200));
  const rows = JSON.parse((await request('editorial', undefined, cookie)).body);
  const print = await request('print', undefined, cookie);
  assert.equal(print.headers['cache-control'],'no-store');
  const book = JSON.parse(print.body);
  assert.equal(book.length, rows.length);
  assert.equal(rows[0].name, 'Änne Test');
  assert.equal(rows.at(-1).name, 'Zora Test');
  assert.deepEqual(book.map(row => row.id),rows.map(row => row.id));
  assert.equal(book.find(row => row.id === ids[0]).article,article);
  assert.equal(book.find(row => row.id === ids[1]).article,'Zweiter Text');
  assert.ok(book.every(row => !('finished' in row)));
  assert.ok(rows.every(row => !('articleStatus' in row) && !('article' in row)));
  assert.equal(rows.find(row => row.id === ids[1]).hasArticle,true);
  assert.ok(book.find(row => row.id === photoStudent).photos.editorial);
  assert.equal(rows.length,102);
  assert.equal(rows.filter(row => row.childhoodPhoto).length,101);
  const unsubmitted = rows.find(row => row.id === hyphenatedName.id);
  assert.equal(unsubmitted.assignee, finalDraft.assignee);
  assert.equal(unsubmitted.hasArticle,true);
  assert.ok(unsubmitted.missingFields.includes('Geburtstag'));
  assert.ok(!unsubmitted.missingFields.includes('Wohnort'));
  assert.ok(!('article' in unsubmitted));
  assert.ok(!('answers' in unsubmitted));
  assert.deepEqual(rows.find(row => row.id === photoStudent), {
    id: photoStudent, name:'Fototest', assignee:'', hasArticle:false,
    missingFields:['Wohnort','Geburtstag','Bestes Schulerlebnis','Zukunftspläne','Lebensmotto'],
    profileErrors:[],
    childhoodPhoto:true, editorialPhoto:true
  });
  await cleanup(); child = start();
  assert.deepEqual((await request(childPhotoPath)).body, childhoodPhoto);
  assert.deepEqual((await request(editorPhotoPath,undefined,cookie)).body, editorialPhoto);
  assert.equal((await request('logout',{},cookie)).status,200);
  assert.equal((await request(editorialPath,undefined,cookie)).status,401);
  assert.equal((await request(editorPhotoPath,undefined,cookie)).status,401);
  assert.equal((await request('editorial',undefined,cookie)).status,401);
  assert.equal((await request('print',undefined,cookie)).status,401);
});
