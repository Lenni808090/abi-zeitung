import { maxPhotoBytes, photoTypes } from '../src/photoSettings.js';

export async function readPhoto(request, type, fail) {
  if (request.headers.get('content-type') !== 'image/jpeg') fail(415, 'Bitte verwende ein JPEG-Foto.');
  if (Number(request.headers.get('content-length')) > maxPhotoBytes) fail(413, 'Das Foto ist zu groß.');
  if (!request.body) fail(400, 'Das Foto fehlt.');

  const reader = request.body.getReader();
  const bytes = new Uint8Array(maxPhotoBytes);
  let length = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if (length + value.length > maxPhotoBytes) {
      await reader.cancel();
      fail(413, 'Das Foto ist zu groß.');
    }
    bytes.set(value, length);
    length += value.length;
  }

  const image = bytes.subarray(0, length);
  const { width, height } = photoTypes[type];
  const frame = jpegFrame(image);
  if (!frame || frame.width > 1600 || frame.height > 1600 ||
      frame.width * height !== frame.height * width) {
    fail(400, 'Ungültiges Fotoformat. Bitte wähle den Ausschnitt erneut.');
  }
  return image;
}

// Canvas produces a baseline or progressive JPEG. Read its frame dimensions
// without decoding an uploaded image on the server.
function jpegFrame(bytes) {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 ||
      bytes.at(-2) !== 0xff || bytes.at(-1) !== 0xd9) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let frame;
  for (let offset = 2; offset + 4 <= bytes.length;) {
    if (bytes[offset++] !== 0xff) return null;
    while (bytes[offset] === 0xff) offset++;
    const marker = bytes[offset++];
    if (offset + 2 > bytes.length || marker === 0xd9) return null;
    const length = view.getUint16(offset);
    if (length < 2 || offset + length > bytes.length - 2) return null;
    if (marker === 0xda) return frame ?? null;
    if ((marker === 0xc0 || marker === 0xc2) && length >= 8) {
      const height = view.getUint16(offset + 3);
      const width = view.getUint16(offset + 5);
      if (!width || !height) return null;
      frame = { width, height };
    }
    offset += length;
  }
  return null;
}
