import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import fields from '../src/fields.json' with { type: 'json' };
import type from '../src/print/type.json' with { type: 'json' };
import { sceneFor, previewSvg } from '../src/print/layout.js';
import { checkStudentFields, prepareProfile, unsupportedCharacters, logoUrl, code, labels, photoHeight, profileTop, profileBottom, stackedHeadingHeight, mm } from '../src/print/typeset.js';
import { makeBook } from '../src/print/pdf.js';

const assets = JSON.parse(readFileSync(new URL('../src/print/cmyk.json', import.meta.url), 'utf8'));
const record = {
  id: 'a', name: 'Änne Huber', article: 'Eine Geschichte für die Abizeitung.',
  answers: {
    wohnort: 'Furth im Wald', geburtstag: '2008-07-12', w_seminar: fields.seminars[3], leistungsfach: 'PuG',
    bestes_schulerlebnis: 'Unsere Abschlussfahrt', zukunftsplaene: 'Studium', lebensmotto: 'Auf geht’s!',
    lieblingscharakter: 'Toad'
  }
};

test('Print readiness depends on content and layout regardless of legacy article flags', () => {
  const complete = { ...record, photos: { childhood: 'v1', editorial: 'v2' } };
  for (const finished of [false, true, undefined]) {
    const profile = prepareProfile({ ...complete, finished });
    assert.equal(profile.ready, true);
    assert.equal(profile.hasArticle, true);
    const blank = prepareProfile({ ...complete, finished, article: '  \n\u200b ' });
    assert.equal(blank.ready, false);
    assert.equal(blank.hasArticle, false);
    assert.deepEqual(blank.missing, ['Abi-Text']);
  }
  assert.equal(prepareProfile(record).ready, false);
  assert.equal(prepareProfile({ ...complete, article: 'Zeile\n'.repeat(60) }).ready, false);
});

test('Kart layout uses equal panels, both photo slots and the correct subject logo', () => {
  const profile = prepareProfile({ ...record, photos: { childhood: 'v1', editorial: 'v2' } });
  assert.equal(profile.ready, true);
  assert.equal(profile.logo, 'PuG-Triforce');
  const scene = sceneFor({ ...profile, shots: [true, true] }, type);
  const frames = scene.filter(a => a.c === 'white' && a.s === 'navy' && a.w === .55);
  assert.equal(frames.length, 2);
  assert.equal(frames[0].p.filter(([m]) => m === 'C').length, 4);
  assert.deepEqual(frames[0].p.map(([m, ...coords]) => [m, ...coords.map((v, i) => +(v + (i % 2 ? 0 : 150.5)).toFixed(4))]),
    frames[1].p.map(([m, ...coords]) => [m, ...coords.map(v => +v.toFixed(4))]));
  assert.deepEqual(scene.filter(a => a.id).map(a => a.id), ['P0','P1','logo']);
  const [child, editorial] = scene.filter(a => a.id?.startsWith('P'));
  assert.ok(child.h > 76 && child.h === photoHeight);
  assert.equal(child.w / child.h, 4 / 5);
  assert.equal(editorial.w / editorial.h, 3 / 4);
  assert.ok(child.x + child.w < editorial.x);
  assert.ok(!scene.some(a => a.t === 'Lieblingscharakter' || a.t === 'Toad'));
  assert.ok(scene.some(a => a.t === '12.07.2008'));
  for (const leistungsfach of fields.subjects) {
    const { logo } = prepareProfile({ ...record, answers: { ...record.answers, leistungsfach } });
    const artwork = readFileSync(new URL(logoUrl(logo)));
    assert.ok(artwork.length);
    assert.match(artwork.toString(), /^<svg\b/);
    assert.doesNotMatch(artwork.toString(), /<image\b/);
    assert.equal(inflateSync(Buffer.from(assets.packed[logo], 'base64')).length, 560 * 560 * 4);
    assert.ok(assets.clip[logo]);
  }
});

test('Sport and Wirtschaft use the Lightning and Banana Cup logos in preview and PDF', async () => {
  const cups = { Sport: 'MK8_LightningCuptv.svg', Wirtschaft: 'MK8_BananaCuptv.svg' };
  const rows = Object.entries(cups).map(([subject, source]) => {
    const row = prepareProfile({ ...record, id: subject, answers: { ...record.answers, leistungsfach: subject } });
    const artwork = readFileSync(new URL(logoUrl(row.logo)), 'utf8');
    assert.ok(artwork.includes(source));
    assert.ok(artwork.includes(`<title>${subject}</title>`));
    const url = logoUrl(row.logo);
    assert.ok(previewSvg({ ...row, shots: [], logoUrl: url }, type).includes(url));
    return row;
  });
  const book = await makeBook(rows, 'spread', assets);
  const raw = Buffer.from(await book.arrayBuffer());
  for (const row of rows) {
    assert.ok(raw.includes(Buffer.from(assets.packed[row.logo], 'base64')));
  }
});

test('Typical maximum-length responses fit beneath larger photos and every row is rendered', () => {
  const answers = { ...record.answers, wohnort: 'Neukirchen beim Heiligen Blut' };
  for (const [key, , limit] of fields.questions) {
    answers[key] = ('Unsere gemeinsame Zeit mit Freunden und vielen schönen Erinnerungen. '.repeat(8)).slice(0, limit);
  }
  const profile = prepareProfile({ ...record, answers, photos: { childhood: 'v1', editorial: 'v2' } });
  assert.deepEqual(profile.errors, []);
  assert.equal(profile.ready, true);
  assert.ok(profile.fit.sz >= 9 * mm);
  assert.equal(profile.fit.rows.length, 7);
  assert.ok(Math.abs(profile.fit.heights.reduce((a,b) => a+b,0) - (profileBottom-profileTop)) < .001);
  const scene = sceneFor({ ...profile, shots: [true,true] }, type);
  for (const label of labels) assert.ok(scene.some(a => a.t === label));
  assert.ok(scene.filter(a => a.t && a.x < 140).every(a => a.y > profileTop && a.y < profileBottom));
  assert.ok(profile.fit.heights[4] > profile.fit.heights[5]);
});

test('Editorial checks use the same student fields, glyphs and space limits as the PDF', () => {
  assert.deepEqual(unsupportedCharacters('Grüße, A\u0308nne!\n„Schön“ – 10 €'), []);
  assert.deepEqual(unsupportedCharacters('Klasse 🎓🎓'), ['🎓']);
  const check = changes => checkStudentFields(record.name, { ...record.answers, ...changes });
  assert.deepEqual(check({}), { missingFields: [], profileErrors: [] });
  assert.deepEqual(check({ wohnort: '  ', lebensmotto: '\u200b' }).missingFields, ['Wohnort', 'Lebensmotto']);
  const invalid = { lebensmotto: 'Keine 🌻', bestes_schulerlebnis: 'Tag\n'.repeat(30) };
  const result = check(invalid);
  assert.equal(result.profileErrors.length, 2);
  assert.deepEqual(result.profileErrors, prepareProfile({ ...record, answers: { ...record.answers, ...invalid } }).errors);
  const long = { bestes_schulerlebnis: 'Klassenfahrt '.repeat(16) };
  assert.deepEqual(check(long).profileErrors, prepareProfile({ ...record, answers: { ...record.answers, ...long } }).errors);
});

test('Stacked question labels have clear vertical separation from answers', () => {
  const profile = prepareProfile(record);
  const scene = sceneFor({ ...profile, shots: [] }, type);
  for (const [key, label] of fields.questions) {
    const heading = scene.find(a => a.t === label);
    const answer = scene.find(a => a.t === record.answers[key]);
    assert.ok(heading && answer);
    assert.ok(Math.abs(answer.y - heading.y - stackedHeadingHeight) < .001);
    assert.ok(answer.y - heading.y >= 4.5);
  }
});

test('Preview escapes user input and flags overset or unprintable text before export', async () => {
  const blank = prepareProfile({ name: 'A <B> & C' });
  assert.equal(blank.logo, null);
  const svg = previewSvg({ ...blank, shots: [] }, type);
  assert.match(svg, /A &lt;B&gt; &amp; C/);
  assert.doesNotMatch(svg, /<image /);
  const invalid = prepareProfile({ ...record, article: 'Zeile\n'.repeat(40) + '🌻',
    answers: { ...record.answers, lebensmotto: 'W'.repeat(1200) } });
  assert.ok(invalid.errors.some(e => e.includes('Steckbrief um')));
  assert.ok(invalid.errors.some(e => e.includes('Abi-Text um')));
  assert.ok(invalid.errors.some(e => e.includes('🌻')));
  await assert.rejects(makeBook([blank, invalid], 'proof', assets), /Änne Huber/);
});

test('One PDF per selection with ordered pages, reused logos, valid xref and bleed boxes', async () => {
  const rows = [prepareProfile(record), prepareProfile({ ...record, name: 'Zora Test', id: 'b' })];
  for (const mode of ['proof', 'pages', 'spread']) {
    const book = await makeBook(rows, mode, assets);
    const raw = Buffer.from(await book.arrayBuffer()).toString('latin1');
    const pageCount = mode === 'pages' ? 4 : 2;
    const xref = Number(raw.match(/startxref\n(\d+)/)[1]);
    assert.equal(raw.slice(xref, xref + 4), 'xref');
    for (const [i, offset] of [...raw.matchAll(/^(\d{10}) 00000 n /gm)].entries()) {
      assert.ok(raw.startsWith((i+1) + ' 0 obj\n', Number(offset[1])));
    }
    assert.equal(raw.match(/\/Subtype \/Image /g).length, 1);
    assert.equal(raw.match(/\/Type \/Page /g).length, pageCount);
    assert.equal(raw.match(/\/TrimBox \[8\.5039 /g)?.length ?? 0, mode === 'proof' ? 0 : pageCount);
    const commands = [...raw.matchAll(/\/Contents (\d+) 0 R/g)].map(([,id]) => {
      const start = raw.indexOf('\nstream\n', raw.indexOf('\n' + id + ' 0 obj\n')) + 8;
      return inflateSync(Buffer.from(raw.slice(start, raw.indexOf('\nendstream', start)), 'latin1')).toString();
    });
    for (const [i, row] of rows.entries()) {
      const name = Buffer.from(code(row.name)).toString('hex');
      assert.ok(commands[i * pageCount / 2].includes('<' + name + '> Tj'));
      if (mode === 'pages') assert.ok(!commands[2*i+1].includes('/logo Do'));
    }
  }
});
