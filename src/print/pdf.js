import type from './type.json' with { type: 'json' };
import widths from './widths.json' with { type: 'json' };
import { code, mm } from './typeset.js';
import { P, num, sceneFor } from './layout.js';

const decode = data => Uint8Array.from(atob(data), char => char.charCodeAt(0));
const compress = data => new Response(new Blob([data]).stream().pipeThrough(new CompressionStream('deflate'))).blob();

// Interpolate the Kart editor's 33³ RGB → Coated FOGRA39 table.
function color(lut, r, g, b, out = [], offset = 0) {
  const base = (((r >> 3) * 33 + (g >> 3)) * 33 + (b >> 3)) * 4;
  const x = (r & 7) / (r >= 248 ? 7 : 8);
  const y = (g & 7) / (g >= 248 ? 7 : 8);
  const z = (b & 7) / (b >= 248 ? 7 : 8);
  for (let c = 0; c < 4; c++) {
    const u = base + c, v = u + 4356;
    out[offset + c] = Math.round(
      (1-x) * ((1-y) * ((1-z)*lut[u]+z*lut[u+4]) + y * ((1-z)*lut[u+132]+z*lut[u+136])) +
      x * ((1-y) * ((1-z)*lut[v]+z*lut[v+4]) + y * ((1-z)*lut[v+132]+z*lut[v+136])));
  }
  return out;
}

function palette(lut) {
  const inks = { k: '0 0 0 1', navy: '1 .73 .32 .38', dark: '1 .76 .38 .55',
    line: '.30 .11 .06 0', field: '.075 .028 .015 0' };
  for (const [key, hex] of Object.entries(P)) {
    inks[key] ??= color(lut, ...hex.match(/../g).map(s => parseInt(s, 16))).map(n => num(n / 255)).join(' ');
  }
  return inks;
}

// Keep compressed streams as Blobs. A book never needs all the decoded photos in memory.
function writer() {
  const objects = [null, null, null]; // reserve catalog and page tree
  const add = body => objects.push(body) - 1;
  const stream = (attrs, data) => {
    const length = data.size ?? data.byteLength;
    return add(new Blob([`<< ${attrs} /Length ${length} >>\nstream\n`, data, '\nendstream']));
  };
  function finish(pages, intent) {
    objects[1] = `<< /Type /Catalog /Pages 2 0 R /Lang (de-DE) /OutputIntents [${intent} 0 R] >>`;
    objects[2] = `<< /Type /Pages /Kids [${pages.map(id => id + ' 0 R').join(' ')}] /Count ${pages.length} >>`;
    const info = add('<< /Title (Abizeitung 2027) /Creator (Abizeitung 2027) /Trapped /False >>');
    const header = new Blob(['%PDF-1.6\n%', new Uint8Array([226,227,207,211]), '\n']);
    const parts = [header];
    let position = header.size;
    let xref = `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
    for (let id = 1; id < objects.length; id++) {
      const obj = new Blob([id + ' 0 obj\n', objects[id], '\nendobj\n']);
      xref += String(position).padStart(10, '0') + ' 00000 n \n';
      parts.push(obj);
      position += obj.size;
    }
    parts.push(xref, `trailer\n<< /Size ${objects.length} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${position}\n%%EOF\n`);
    return new Blob(parts, { type: 'application/pdf' });
  }
  return { add, stream, finish };
}

async function embedFonts(doc) {
  let refs = '';
  for (const [key, font] of Object.entries(type.fonts)) {
    const bytes = decode(font.data);
    const [x,y,r,b,ascent,descent,cap] = font.metrics;
    const name = 'ABIJHR+' + font.name;
    const file = doc.stream(`/Length1 ${bytes.length} /Filter /FlateDecode`, await compress(bytes));
    const descriptor = doc.add(`<< /Type /FontDescriptor /FontName /${name} /Flags ${key === 'C' ? 34 : 32}
      /FontBBox [${[x,y,r,b].join(' ')}] /Ascent ${ascent} /Descent ${descent} /CapHeight ${cap}
      /ItalicAngle 0 /StemV ${key === 'A' ? 140 : 81} /FontFile2 ${file} 0 R >>`);
    const id = doc.add(`<< /Type /Font /Subtype /TrueType /BaseFont /${name} /FirstChar 32 /LastChar 255
      /Encoding /WinAnsiEncoding /Widths [${widths[key].slice(32).join(' ')}] /FontDescriptor ${descriptor} 0 R >>`);
    refs += `/${key} ${id} 0 R `;
  }
  return refs;
}

async function embedPhoto(doc, blob, proof, lut) {
  const bitmap = await createImageBitmap(blob);
  try {
    const { width, height } = bitmap;
    const attrs = `/Type /XObject /Subtype /Image /Width ${width} /Height ${height} /BitsPerComponent 8 /Interpolate true`;
    if (proof) return doc.stream(attrs + ' /ColorSpace /DeviceRGB /Filter /DCTDecode', blob);
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d', { alpha: false });
    ctx.drawImage(bitmap, 0, 0);
    const pixels = ctx.getImageData(0, 0, width, height).data;
    canvas.width = 0;
    for (let i = 0; i < pixels.length; i += 4) color(lut, pixels[i], pixels[i+1], pixels[i+2], pixels, i);
    return doc.stream(attrs + ' /ColorSpace /DeviceCMYK /Filter /FlateDecode', await compress(pixels));
  } finally { bitmap.close(); }
}

function commands(scene, side, inks, clip) {
  let out = '1 j\n';
  for (const a of scene) {
    // Split pages include the 3 mm overlap at the spine.
    if (side !== null) {
      if (a.p) {
        const xs = a.p.flatMap(p => p.slice(1).filter((_, j) => j % 2 === 0));
        if (side === 0 ? Math.min(...xs) > 151.5 : Math.max(...xs) < 145.5) continue;
      } else if ((a.x < 148.5 ? 0 : 1) !== side) continue;
    }
    if (a.p) {
      if (a.c) out += inks[a.c] + ' k ';
      if (a.s) out += inks[a.s] + ' K ' + num(a.w) + ' w ';
      out += a.p.map(([m, ...points]) => points.length ? points.map(num).join(' ') + ' ' + m.toLowerCase() : 'h').join(' ');
      out += a.c ? a.s ? ' B\n' : ' f\n' : ' S\n';
    } else if (a.t) {
      const hex = code(a.t).map(c => c.toString(16).padStart(2, '0')).join('');
      out += `${inks[a.c]} k BT /${a.f} ${num(a.z)} Tf 1 0 ${a.sk} -1 ${num(a.x)} ${num(a.y)} Tm <${hex}> Tj ET\n`;
    } else if (a.id) {
      out += 'q ' + [a.w,0,0,-a.h,a.x,a.y+a.h].map(num).join(' ') + ' cm ';
      if (a.id === 'logo') out += `0.0017857143 0 0 0.0017857143 0 0 cm ${clip} W n 560 0 0 560 0 0 cm `;
      out += '/' + a.id + ' Do Q\n';
    }
  }
  return out;
}

export async function makeBook(profiles, mode, assets, photo, progress = () => {}) {
  if (!profiles.length || !['proof','spread','pages'].includes(mode)) throw Error('Auswahl oder Format fehlt.');
  const invalid = profiles.find(row => row.errors.length);
  if (invalid) throw Error(invalid.name + ' – ' + invalid.errors.join(' '));
  const doc = writer();
  const lut = decode(assets.lut), inks = palette(lut);
  const icc = doc.stream('/N 4 /Alternate /DeviceCMYK /Filter /FlateDecode', decode(assets.icc));
  const intent = doc.add(`<< /Type /OutputIntent /S /GTS_PDFX /OutputConditionIdentifier (FOGRA39)
    /OutputCondition (Coated FOGRA39) /RegistryName (http://www.color.org) /DestOutputProfile ${icc} 0 R >>`);
  const fonts = await embedFonts(doc);
  const logos = new Map(), pages = [];
  const width = mode === 'pages' ? 148.5 : 297, bleed = mode === 'proof' ? 0 : 3;
  const box = (...args) => args.map(n => num(n / mm)).join(' ');
  const paper = box(0, 0, width + 2 * bleed, 210 + 2 * bleed);
  const trim = box(bleed, bleed, width + bleed, 210 + bleed);

  for (const [index, row] of profiles.entries()) {
    progress(index, row.name);
    let pictures = '';
    if (row.logo) {
      if (!logos.has(row.logo)) logos.set(row.logo, doc.stream('/Type /XObject /Subtype /Image /ColorSpace /DeviceCMYK ' +
        '/Width 560 /Height 560 /BitsPerComponent 8 /Interpolate true /Filter /FlateDecode', decode(assets.packed[row.logo])));
      pictures += `/logo ${logos.get(row.logo)} 0 R `;
    }
    const shots = [row.photos.childhood, row.photos.editorial];
    for (const [i, version] of shots.entries()) {
      if (!version) continue;
      const blob = await photo(row, i === 0 ? 'childhood' : 'editorial');
      const id = await embedPhoto(doc, blob, mode === 'proof', lut);
      pictures += `/P${i} ${id} 0 R `;
    }
    const scene = sceneFor({ ...row, shots }, type);
    for (const side of mode === 'pages' ? [0, 1] : [null]) {
      const matrix = [1,0,0,-1,bleed-(side ?? 0)*width,210+bleed].map(n => +(n/mm).toFixed(7)).join(' ');
      const content = commands(scene, side, inks, assets.clip[row.logo]);
      const stream = doc.stream('/Filter /FlateDecode', await compress(`q ${matrix} cm\n${content}Q\n`));
      pages.push(doc.add(`<< /Type /Page /Parent 2 0 R /MediaBox [${paper}] /BleedBox [${paper}] /TrimBox [${trim}]
        /Resources << /Font << ${fonts}>> /XObject << ${side === 1 ? '' : pictures}>> >> /Contents ${stream} 0 R >>`));
    }
  }
  return doc.finish(pages, intent);
}
