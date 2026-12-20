import fields from '../fields.json' with { type: 'json' };
import widths from './widths.json' with { type: 'json' };

export const mm = 25.4 / 72;
export const printQuestions = fields.questions;
export const labels = ['Name', 'Wohnort', 'Geburtstag', 'W-Seminar', ...printQuestions.map(([, label]) => label)];
export const photoHeight = 80;
export const profileTop = 112.8;
export const profileBottom = 177.8;
// Baseline distance between the question and its first answer line.
// Leave space for descenders in the heading (e.g. "pläne") and capitals below.
export const stackedHeadingHeight = 4.8;
const weights = [0.35, 0.35, 0.2, 0.6, 3.2, 1.8, 1.2];
const weightSum = weights.reduce((sum, weight) => sum + weight, 0);

// The embedded fonts use WinAnsi. Reject unsupported glyphs before writing PDF text.
const encoding = Array.from({ length: 256 }, (_, i) => i >= 128 && i < 160
  ? '€\0‚ƒ„…†‡ˆ‰Š‹Œ\0Ž\0\0‘’“”•–—˜™š›œ\0žŸ'[i - 128]
  : String.fromCharCode(i)).join('');
export const code = text => Array.from(text, c => encoding.indexOf(c));
const clean = value => (value ?? '').normalize('NFC').replace(/\r\n?/g, '\n')
  .replace(/[\t\u00a0\u202f]/g, ' ').replace(/[\u200B\u00ad]/g, '').trim();

export function logoUrl(logo) {
  return new URL(`./logos/${logo}.svg`, import.meta.url).href;
}

// Measure in font units so that the form, preview and PDF break at the same words.
function wrap(text, font, size, width) {
  const limit = width * 1000 / size;
  const advance = char => widths[font][encoding.indexOf(char)] ?? 500;
  const lines = [];
  for (const paragraph of text.split('\n')) {
    let line = '', used = 0;
    for (const word of paragraph.trim().split(/\s+/)) {
      let wordWidth = 0;
      for (const char of word) wordWidth += advance(char);
      if (line && used + advance(' ') + wordWidth > limit) {
        lines.push(line);
        line = '';
        used = 0;
      }
      if (line) { line += ' '; used += advance(' '); }
      for (const char of word) {
        if (used + advance(char) > limit) {
          lines.push(line);
          line = '';
          used = 0;
        }
        line += char;
        used += advance(char);
      }
    }
    lines.push(line);
  }
  return lines;
}

const unsupported = c => c !== '\n' && encoding.indexOf(c) < 32;
let graphemes;
export function unsupportedCharacters(value) {
  const text = clean(value);
  const invalid = Array.from(text).filter(unsupported);
  if (!invalid.length || typeof Intl.Segmenter !== 'function') return [...new Set(invalid)];
  // Keep flags, skin tones and joined emoji intact in the error message.
  graphemes ??= new Intl.Segmenter('de', { granularity: 'grapheme' });
  const symbols = new Set();
  for (const { segment } of graphemes.segment(text)) {
    if (Array.from(segment).some(unsupported)) symbols.add(segment);
  }
  return [...symbols];
}

// Only validate editable text on save. Existing entries must still load for correction.
const textFields = [['wohnort', 'Wohnort'], ...printQuestions, ['article', 'Abi-Text']];
export function textIssues(answers, article) {
  const issues = {};
  for (const [name, label] of textFields) {
    const invalid = unsupportedCharacters(name === 'article' ? article : answers[name]);
    if (!invalid.length) continue;
    const symbols = invalid.slice(0, 6).join(' ');
    const emoji = /[\p{Extended_Pictographic}\p{Regional_Indicator}\u20e3\ufe0f]/u.test(symbols);
    const intro = invalid.length === 1 ? 'Dein Emoji ist durchs Abi gefallen.' : 'Deine Emojis sind durchs Abi gefallen.';
    issues[name] = {
      name,
      hint: emoji ? `Emojis können nicht gedruckt werden. Bitte entferne oder ersetze „${symbols}“.`
        : `Die Druckschrift unterstützt „${symbols}“ nicht. Bitte ersetze diese Zeichen.`,
      message: (emoji ? 'Netter Versuch. ' + intro : 'Die Druckschrift kennt diese Zeichen nicht.') +
        ` Entferne „${symbols}“ aus dem Feld „${label}“, dann kannst du speichern.`
    };
  }
  return issues;
}

function checkCharacters(value, label, errors) {
  const invalid = unsupportedCharacters(value);
  if (invalid.length) errors.push(`${label} enthält nicht druckbare Zeichen (${invalid.slice(0, 6).join(' ')}).`);
}

const lastProfileStep = 12;
function fitStudentFields(name, a, firstStep) {
  const answers = [name, a.wohnort, a.geburtstag?.split('-').reverse().join('.'), a.w_seminar,
    ...printQuestions.map(([key]) => a[key])].map(clean);
  const logo = fields.subjects.includes(a.leistungsfach)
    ? a.leistungsfach === 'PuG' ? 'PuG-Triforce' : a.leistungsfach : null;
  const missing = labels.filter((_, i) => !answers[i]);
  if (!logo) missing.push('Leistungsfach');
  const errors = [];
  answers.forEach((value, i) => checkCharacters(value, labels[i], errors));

  let rows, sz, dy, extra, heights;
  for (let step = firstStep; step <= lastProfileStep; step++) {
    sz = (10.2 - .15 * step) * mm;
    dy = sz * 1.14;
    rows = answers.map((value, i) => wrap(value, i === 0 ? 'A' : 'B', sz, i < 4 ? 82.5 : 122));
    heights = rows.map((lines, i) => lines.length * dy + 1 + (i >= 4 ? stackedHeadingHeight : 0));
    extra = profileBottom - profileTop - heights.reduce((sum, height) => sum + height, 0);
    if (extra >= 0) break;
  }
  if (extra < 0) {
    const count = Math.ceil(-extra / dy);
    errors.push(`Steckbrief um ${count} ${count === 1 ? 'Zeile' : 'Zeilen'} kürzen.`);
  }
  heights = heights.map((height, i) => height + Math.max(0, extra) * weights[i] / weightSum);
  return { logo, missing, errors, fit: { rows, sz, dy, extra, heights } };
}

// For the overview it is enough to check whether the smallest permitted size fits.
export function checkStudentFields(name, answers) {
  const { missing, errors } = fitStudentFields(name, answers, lastProfileStep);
  return { missingFields: missing, profileErrors: errors };
}

export function prepareProfile(row) {
  const { id, name, answers = {}, article, finished, photos = {} } = row;
  const { logo, missing, errors, fit } = fitStudentFields(name, answers, 0);
  if (!photos.childhood) missing.push('Kindheitsfoto');
  if (!photos.editorial) missing.push('Redaktionsfoto');
  const text = clean(article);
  const status = !text ? 'Text fehlt' : finished ? 'Fertig' : 'Entwurf';
  checkCharacters(text, 'Abi-Text', errors);
  let story, max, z, lh;
  for (let step = 0; step <= 15; step++) {
    z = (11.5 - step * .2) * mm;
    lh = z * 1.32;
    story = wrap(text, 'C', z, 117);
    max = Math.floor(153.5 / lh);
    if (story.length <= max) break;
  }
  const over = story.length - max;
  if (over > 0) errors.push(`Abi-Text um ${over} ${over === 1 ? 'Zeile' : 'Zeilen'} kürzen.`);
  return { id, name, logo, photos, missing, status, errors, ready: status === 'Fertig' && !missing.length && !errors.length,
    fit: { ...fit, story, max, z, lh } };
}
