import { execFileSync, fork } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { maxPhotoBytes } from '../src/photoSettings.js';

function sqliteNode() {
  const commands = [process.execPath];
  if (process.platform === 'win32') {
    if (process.env.NVM_HOME) {
      const versions = readdirSync(process.env.NVM_HOME).filter(s => /^v\d+\./.test(s));
      commands.push(...versions.map(v => resolve(process.env.NVM_HOME, v, 'node.exe')));
    }
    commands.push(...execFileSync('where.exe', ['node.exe'], { encoding: 'utf8' }).trim().split(/\r?\n/));
  }
  for (const command of new Set(commands)) {
    try {
      execFileSync(command, ['-e', "require('node:sqlite')"], { stdio: 'ignore' });
      return command;
    } catch { /* Try the next installed Node runtime. */ }
  }
  throw Error('Für die lokale Datenbank wird Node.js 22.13 oder neuer benötigt.');
}
function attach(server) {
  let child;
  let sequence = 0;
  const pending = new Map();
  function start() {
    const processHandle = fork(resolve('server/local.js'), [], {
      execPath: sqliteNode(), stdio: ['ignore','inherit','inherit','ipc'], serialization: 'advanced'
    });
    processHandle.on('message', ({ id, status, headers, body }) => {
      pending.get(id)?.writeHead(status, headers).end(body);
      pending.delete(id);
    });
    function stop() {
      if (child !== processHandle) return;
      child = undefined;
      for (const res of pending.values()) res.writeHead(503).end();
      pending.clear();
    }
    processHandle.once('error', stop);
    processHandle.once('exit', stop);
    return processHandle;
  }
  server.httpServer?.once('close', () => child?.kill());
  server.middlewares.use(async (req, res, next) => {
    if (!req.url.startsWith('/api/')) return next();
    let id;
    try {
      const photo = req.method === 'POST' && req.url.split('?')[0] === '/api/photo';
      const limit = photo ? maxPhotoBytes : 65536;
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > limit) {
          res.writeHead(413, { 'content-type': 'application/json' }).end(JSON.stringify({ error: 'Die Datei oder Eingabe ist zu groß.' }));
          return;
        }
        chunks.push(chunk);
      }
      child ??= start();
      id = ++sequence;
      pending.set(id, res);
      const body = Buffer.concat(chunks);
      child.send({ id, url:'http://' + req.headers.host + req.url, method:req.method, headers:req.headers, body:photo ? body : body.toString('utf8') });
    } catch (error) {
      console.error(error.message);
      pending.delete(id);
      res.writeHead(503, { 'content-type': 'application/json' }).end(JSON.stringify({ error:'Das lokale Backend ist nicht erreichbar.' }));
    }
  });
}
export default { name: 'local-yearbook-api', configureServer: attach, configurePreviewServer: attach };
