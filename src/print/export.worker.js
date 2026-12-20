import { api } from '../api.js';
import { makeBook } from './pdf.js';
import { fetchPhoto } from './photos.js';
import cmykUrl from './cmyk.json?url';

self.onmessage = async ({ data: { profiles, mode } }) => {
  try {
    const response = await fetch(cmykUrl);
    if (!response.ok) throw Error('Das Druckprofil fehlt. Bitte lade die Seite neu.');
    const book = await makeBook(profiles, mode, await response.json(), fetchPhoto,
      (index, name) => self.postMessage({ index, name }));
    const { editor } = await api('session');
    if (!editor) return self.postMessage({ status: 401 });
    self.postMessage({ book });
  } catch (error) {
    self.postMessage({ status: error.status, error: error.message });
  }
};
