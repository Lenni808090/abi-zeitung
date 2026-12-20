import React, { useEffect, useRef, useState } from 'react';
import { previewSvg } from './layout.js';
import { fetchPhoto } from './photos.js';
import { logoUrl, photoHeight } from './typeset.js';
import type from './type.json' with { type: 'json' };

function dataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function renderPreview(row, signal) {
  const logo = row.logo && await fetch(logoUrl(row.logo), { signal });
  if (logo && !logo.ok) throw Error('Das Wappen konnte nicht geladen werden.');
  const shots = await Promise.all(['childhood', 'editorial'].map(async kind => {
    if (!row.photos[kind]) return null;
    const blob = await fetchPhoto(row, kind, signal);
    const bitmap = await createImageBitmap(blob);
    const ppi = Math.round(bitmap.height * 25.4 / photoHeight);
    bitmap.close();
    return { url: await dataUrl(blob), ppi };
  }));
  const svg = previewSvg({ ...row, shots, logoUrl: logo && await dataUrl(await logo.blob()) }, type);
  const low = shots.flatMap((shot, i) => shot && shot.ppi < 300
    ? [`${i ? 'Redaktionsfoto' : 'Kindheitsfoto'} mit ${shot.ppi} ppi`] : []);
  return { blob: new Blob([svg], { type: 'image/svg+xml' }), low };
}

export default function Preview({ row, onSessionExpired }) {
  const [image, setImage] = useState(null);
  const [error, setError] = useState('');
  const dialog = useRef(null);
  useEffect(() => {
    const controller = new AbortController();
    let url;
    setImage(null);
    setError('');
    renderPreview(row, controller.signal).then(({ blob, low }) => {
      if (controller.signal.aborted) return;
      url = URL.createObjectURL(blob);
      setImage({ url, low, id: row.id });
    }).catch(e => {
      if (controller.signal.aborted) return;
      if (e.status === 401) onSessionExpired();
      else setError(e.message);
    });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [row, onSessionExpired]);

  const alt = 'Doppelseite von ' + row.name;
  return <>
    {error ? <p role="alert">{error}</p> : image?.id !== row.id
      ? <div className="spread-loading" role="status">Vorschau wird geladen …</div>
      : <>
        <button type="button" className="spread-image" aria-label="Vorschau vergrößern" onClick={() => dialog.current.showModal()}>
          <img src={image.url} alt={alt} />
          <span aria-hidden="true">⤢</span>
        </button>
        {!!image.low.length && <p className="print-note">{image.low.join(' · ')}. Für den Druck sind 300 ppi empfohlen.</p>}
        <dialog ref={dialog} className="spread-zoom" aria-label={alt}>
          <div className="heading-row"><strong>{row.name}</strong>
            <button type="button" onClick={() => dialog.current.close()}>Schließen</button>
          </div>
          <div><img src={image.url} alt={alt} /></div>
        </dialog>
      </>}
  </>;
}
