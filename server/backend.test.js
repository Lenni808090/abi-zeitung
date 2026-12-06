import test from 'node:test';
import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { once } from 'node:events';

test('Steckbriefe, Redaktionsschutz und parallele Abgaben', async t => {
  const cwd = mkdtempSync(join(tmpdir(), 'abi-test-'));
  const cleanup = async () => { const done = once(child, 'exit'); child.disconnect(); await done; };
  t.after(async () => { await cleanup(); rmSync(cwd, { force:true, recursive:true }); });
  mkdirSync(join(cwd, 'daten'));
  mkdirSync(join(cwd, 'server'));
  copyFileSync('server/schema.sql', join(cwd,'server/schema.sql'));
  const ids = Array.from({length:100}, () => crypto.randomUUID());
  writeFileSync(join(cwd,'daten/namen.sql'), ids.map((id,i) => `INSERT OR IGNORE INTO students VALUES ('${id}','Test ${i}','test ${i}');`).join('\n'));
  writeFileSync(join(cwd,'daten/redaktion-passwort.txt'),'test-pass');
  const pending = new Map();
  function start() {
    const child = fork(resolve('server/local.js'), [], { cwd, execArgv:[] });
    child.on('message', response => { pending.get(response.id)(response); pending.delete(response.id); });
    return child;
  }
  let child = start();
  function request(path, body, cookie='') {
    const id = crypto.randomUUID();
    return new Promise(ok => {
      pending.set(id,ok);
      child.send({id, url:'https://test.invalid/api/'+path, method:body ? 'POST' : 'GET',
        headers:{origin:'https://test.invalid','content-type':'application/json', cookie}, body:JSON.stringify(body)});
    });
  }
  const matches = JSON.parse((await request('names?q=test')).body);
  assert.equal(matches.length,8);
  assert.deepEqual(Object.keys(matches[0]),['id','name']);
  assert.equal((await request('profiles')).status,401);
  assert.equal((await request('login',{password:'falsch'})).status,401);
  const form = { w_seminar:'Sport - Trainingslehre',leistungsfach:'Sport' };
  const writes = await Promise.all(ids.map(student => request('profiles',{student,...form})));
  assert.ok(writes.every(reply => reply.status === 201));
  assert.equal((await request('profiles',{student:ids[0],...form})).status,409);
  const login = await request('login',{password:'test-pass',remember:true});
  assert.equal(login.status,200);
  assert.match(login.headers['set-cookie'],/HttpOnly.*Secure.*Max-Age/);
  const cookie = login.headers['set-cookie'].split(';')[0];
  const entry = { student:ids[0],revision:0,assignee:'Testredaktion',article:'Unser Testtext',finished:true };
  assert.equal((await request('editorial',entry)).status,401);
  assert.equal((await request('editorial',entry,cookie)).status,200);
  assert.equal((await request('editorial',entry,cookie)).status,409);
  await cleanup(); child = start();
  const profiles = JSON.parse((await request('profiles',undefined,cookie)).body);
  assert.equal(profiles.length,100);
  assert.equal(profiles.find(p => p.student === ids[0]).article,entry.article);
  assert.equal((await request('logout',{},cookie)).status,200);
  assert.equal((await request('profiles',undefined,cookie)).status,401);
});
