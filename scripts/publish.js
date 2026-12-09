import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { delimiter, dirname, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const project = 'abi-zeitung';
const origin = 'https://abi-zeitung.pages.dev';
const passwordFile = 'daten/redaktion-online.txt';
const npmCli = process.env.npm_execpath;

function nodeRuntime() {
  if (Number(process.versions.node.split('.')[0]) >= 22) return process.execPath;
  if (process.platform === 'win32' && process.env.NVM_HOME) {
    const versions = readdirSync(process.env.NVM_HOME).filter(v => /^v(\d+)\./.test(v) && Number(v.slice(1).split('.')[0]) >= 22);
    versions.sort((a,b) => b.localeCompare(a, 'en', { numeric:true }));
    if (versions.length) return join(process.env.NVM_HOME, versions[0], 'node.exe');
  }
  throw Error('Für die Veröffentlichung bitte Node.js 22 oder neuer verwenden.');
}

const node = nodeRuntime();
const env = { ...process.env, PATH:dirname(node) + delimiter + process.env.PATH,
  CLOUDFLARE_ACCOUNT_ID:'df6dbd69f87cdcf5f9a77f204f4427ea' };
function wrangler(args, input) {
  const result = spawnSync(node, [npmCli,'exec','--yes','--package=wrangler@4','--','wrangler',...args], {
    env, stdio:input === undefined ? 'inherit' : ['pipe','inherit','inherit'], input
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error('Cloudflare hat den Schritt „' + args.slice(0,2).join(' ') + '“ nicht abgeschlossen.');
}
function deploy() {
  wrangler(['pages','deploy','dist','--project-name',project,'--branch','main','--commit-dirty=true']);
}
async function checkOnline(password, expectedName) {
  const headers = { origin, 'content-type':'application/json' };
  const call = (path, options) => fetch(origin + path, { ...options, signal:AbortSignal.timeout(10000) });
  const landing = await call('/');
  if (!landing.ok || !(await landing.text()).includes('Abizeitung')) throw Error('Startseite noch nicht verfügbar.');
  const login = await call('/api/login', { method:'POST', headers, body:JSON.stringify({password}) });
  if (!login.ok) throw Error('Online-Anmeldung konnte nicht bestätigt werden.');
  const cookie = login.headers.get('set-cookie')?.split(';')[0];
  if (!cookie) throw Error('Sitzung fehlt.');
  try {
    const session = await call('/api/session', { headers:{cookie} });
    if (!(await session.json()).editor) throw Error('Sitzung ist nicht gültig.');
    const search = await call('/api/names?q=' + encodeURIComponent(expectedName));
    const student = search.ok && (await search.json()).find(row => row.name === expectedName);
    if (!student) throw Error('Namenssuche noch nicht verfügbar.');
    const profilePath = '/api/steckbrief?student=' + encodeURIComponent(student.id) + '&redaktion=1';
    if ((await call(profilePath)).status !== 401) throw Error('Der Zugriffsschutz für Abi-Texte konnte nicht bestätigt werden.');
    const profile = await call(profilePath, { headers:{cookie} });
    if (!profile.ok || typeof (await profile.json()).article !== 'string') throw Error('Abi-Text für die Redaktion nicht verfügbar.');
  } finally {
    await call('/api/logout', {method:'POST',headers:{...headers,cookie},body:'{}'});
  }
}

async function publish() {
  await import('./build-pages.js');
  await import('./roster.js');
  const firstName = readFileSync('daten/namen.txt','utf8').trim().split(/\r?\n/)[0].trim();
  if (!existsSync(passwordFile)) writeFileSync(passwordFile,randomBytes(24).toString('base64url'),{flag:'wx',mode:0o600});
  const password = readFileSync(passwordFile,'utf8').trim();
  if (!password) throw Error('Das lokale Online-Passwort ist leer.');
  if (!env.CLOUDFLARE_API_TOKEN) wrangler(['login']);
  wrangler(['d1','execute','DB','--remote','--yes','--file=server/schema.sql']);
  wrangler(['d1','execute','DB','--remote','--yes','--file=daten/namen.sql']);
  // Initialize the production environment of a newly created Pages project.
  deploy();
  wrangler(['pages','secret','put','EDITOR_PASSWORD','--project-name',project],password);
  deploy();
  for (let attempt=0; ; attempt++) {
    try { await checkOnline(password,firstName); break; }
    catch (error) {
      if (attempt === 5) throw error;
      await delay(5000);
    }
  }
  console.log('Online geprüft: ' + origin + '\nRedaktionspasswort: ' + passwordFile);
}
publish().catch(error => { console.error(error.message); process.exitCode = 1; });
