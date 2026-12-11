import React, { useEffect, useRef, useState } from 'react';
import { api } from './api.js';
import { getBrowserId } from './browserIdentity.js';
import { maxPhotoBytes, photoTypes } from './photoSettings.js';

const clamp = value => Math.min(1, Math.max(0, value));
const center = { x: .5, y: .5 };
const initialView = { zoom: 1, ...center };

function cropSize(image, ratio, zoom) {
  const width = Math.min(image.naturalWidth, image.naturalHeight * ratio) / zoom;
  return {
    width,
    height: width / ratio,
    extraX: Math.max(0, image.naturalWidth - width),
    extraY: Math.max(0, image.naturalHeight - width / ratio)
  };
}

function moveCrop(view, image, ratio, zoom, from, to) {
  const before = cropSize(image, ratio, view.zoom);
  const after = cropSize(image, ratio, zoom);
  // Keep the source pixel under the pointer or pinch midpoint in place.
  const sourceX = view.x * before.extraX + from.x * before.width;
  const sourceY = view.y * before.extraY + from.y * before.height;
  return {
    zoom,
    x: after.extraX > 0 ? clamp((sourceX - to.x * after.width) / after.extraX) : .5,
    y: after.extraY > 0 ? clamp((sourceY - to.y * after.height) / after.extraY) : .5
  };
}

function gesture(points, frame) {
  const [first, second] = points.values();
  const x = second ? (first.x + second.x) / 2 : first.x;
  const y = second ? (first.y + second.y) / 2 : first.y;
  return {
    center: { x: (x - frame.left) / frame.width, y: (y - frame.top) / frame.height },
    distance: second ? Math.max(5, Math.hypot(first.x - second.x, first.y - second.y)) : 1
  };
}

async function makeJpeg(image, type, crop, view) {
  const canvas = document.createElement('canvas');
  const scale = Math.floor(Math.min(crop.height, 1600) / type.height);
  if (scale < 1) throw new Error('Das Bild ist zu klein. Bitte wähle ein anderes Foto.');
  canvas.width = scale * type.width;
  canvas.height = scale * type.height;
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) throw new Error('Dieser Browser konnte den Ausschnitt nicht erstellen.');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, crop.extraX * view.x, crop.extraY * view.y, crop.width, crop.height,
    0, 0, canvas.width, canvas.height);
  for (const quality of [.94, .9, .85, .78, .7]) {
    const jpeg = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (jpeg?.type === 'image/jpeg' && jpeg.size <= maxPhotoBytes) return jpeg;
  }
  throw new Error('Der Ausschnitt konnte nicht gespeichert werden. Bitte probiere ein anderes Foto.');
}

function CropDialog({ file, kind, version, student, onClose, onSave, onBlocked, onConflict, onSessionExpired }) {
  const type = photoTypes[kind];
  const ratio = type.width / type.height;
  const dialog = useRef(null);
  const frame = useRef(null);
  const pointers = useRef(new Map());
  const request = useRef(null);
  const [url, setUrl] = useState('');
  const [image, setImage] = useState(null);
  const [view, setView] = useState(initialView);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState(false);
  const crop = image && cropSize(image, ratio, view.zoom);
  const full = image && cropSize(image, ratio, 1);

  useEffect(() => {
    const element = dialog.current;
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    element.showModal();
    return () => {
      request.current?.abort();
      element.close();
      URL.revokeObjectURL(objectUrl);
    };
  }, [file]);

  function startGesture(event) {
    if (busy || event.button !== 0 || pointers.current.size >= 2) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveGesture(event) {
    if (busy || !pointers.current.has(event.pointerId)) return;
    const bounds = frame.current.getBoundingClientRect();
    const before = gesture(pointers.current, bounds);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const after = gesture(pointers.current, bounds);
    setView(current => moveCrop(current, image, ratio,
      Math.max(1, Math.min(3, current.zoom * after.distance / before.distance)), before.center, after.center));
  }

  function nudge(event) {
    const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const direction = directions[event.key];
    if (busy || !direction) return;
    event.preventDefault();
    const step = event.shiftKey ? .12 : .03;
    const [x, y] = direction;
    setView(current => moveCrop(current, image, ratio, current.zoom, center,
      { x: center.x + x * step, y: center.y + y * step }));
  }

  async function submit() {
    if (!crop || busy || conflict) return;
    setBusy(true);
    setError('');
    const controller = new AbortController();
    request.current = controller;
    try {
      const jpeg = await makeJpeg(image, type, crop, view);
      const headers = { 'X-Photo-Version': version ?? 'new' };
      if (kind === 'childhood') {
        headers['X-Browser-Id'] = await getBrowserId();
        if (confirm) headers['X-Confirmed-Student'] = student.id;
      }
      if (controller.signal.aborted) return;
      await api(photoPath(student.id, kind), jpeg, controller.signal,
        { headers, credentials: kind === 'childhood' ? 'omit' : 'same-origin' });
      if (!controller.signal.aborted) onSave();
    } catch (e) {
      if (controller.signal.aborted) return;
      if (e.status === 428) setConfirm(true);
      else if (e.status === 403 && kind === 'childhood') onBlocked(e.message);
      else if (e.status === 401 && kind === 'editorial') onSessionExpired();
      else {
        setError(e.message);
        if (e.status === 409) {
          setConflict(true);
          onConflict();
        }
      }
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return <dialog className="photo-dialog" ref={dialog} aria-labelledby="crop-title"
    onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}>
    <div className="heading-row"><h2 id="crop-title">{type.label} zuschneiden</h2></div>
    <div className="crop-content">
      {url && <div className="crop-stage" role="group" aria-label="Bildausschnitt"
        aria-describedby={crop ? 'crop-help' : undefined} tabIndex={crop ? 0 : undefined}
        onKeyDown={crop ? nudge : undefined}
        onPointerDown={crop ? startGesture : undefined} onPointerMove={moveGesture}
        onLostPointerCapture={event => pointers.current.delete(event.pointerId)}>
        <div ref={frame} className="crop-frame" style={full ? {
          '--crop-ratio': ratio,
          '--fit-width': full.width / image.naturalWidth,
          '--fit-height': full.width / image.naturalHeight
        } : undefined}>
          <img src={url} alt="Foto mit markiertem Druckausschnitt" draggable={false}
            onLoad={event => setImage(event.currentTarget)}
            onError={() => setError('Dieses Foto lässt sich auf diesem Gerät nicht öffnen. Wähle es als JPEG oder PNG aus.')}
            style={crop ? {
              width: (image.naturalWidth / crop.width * 100) + '%',
              height: (image.naturalHeight / crop.height * 100) + '%',
              left: (-crop.extraX * view.x / crop.width * 100) + '%',
              top: (-crop.extraY * view.y / crop.height * 100) + '%'
            } : { visibility: 'hidden' }} />
          {crop && <div className="crop-guide" aria-hidden="true" />}
        </div>
      </div>}
      {crop && <>
        <p id="crop-help" className="crop-help">Der helle Ausschnitt kommt ins Buch. Verschiebe das Foto per Ziehen oder mit den Pfeiltasten.</p>
        <label className="crop-zoom">Zoom<input type="range" min="1" max="3" step=".01" value={view.zoom} disabled={busy}
          onChange={event => {
            const zoom = Number(event.target.value);
            setView(current => moveCrop(current, image, ratio, zoom, center, center));
          }} /></label>
        {crop.height < 1200 && <p className="crop-help">Dieser Ausschnitt hat wenig Auflösung für den Druck.</p>}
      </>}
      {confirm && !conflict && <p className="crop-message" role="status">Ist das dein Steckbrief? Du speicherst für <strong>{student.name}</strong>. Danach kannst du nur diesen Steckbrief ändern.</p>}
      {error && <p className="crop-message" role="alert">{error}</p>}
    </div>
    <div className="actions">
      <button type="button" className="link" disabled={busy} onClick={onClose}>{conflict ? 'Zurück zum Steckbrief' : 'Abbrechen'}</button>
      <button type="button" disabled={busy || !crop || conflict} onClick={submit}>
        {busy ? 'Wird hochgeladen …' : confirm ? 'Ja, das bin ich. Foto abschicken' : 'Foto abschicken'}
      </button>
    </div>
  </dialog>;
}

function photoPath(student, kind) {
  return 'photo?' + new URLSearchParams({ student, kind });
}

function photoUrl(student, kind, version) {
  return '/api/' + photoPath(student, kind) + '&v=' + encodeURIComponent(version);
}

function PhotoViewer({ student, kind, version, onClose }) {
  const dialog = useRef(null);
  const type = photoTypes[kind];
  const source = photoUrl(student.id, kind, version);
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  return <dialog className="photo-dialog photo-viewer" ref={dialog} aria-labelledby="photo-viewer-title"
    onCancel={event => { event.preventDefault(); onClose(); }}>
    <div className="heading-row"><h2 id="photo-viewer-title">{type.label}</h2></div>
    <img className="photo-view" src={source} alt={type.label + ' in Großansicht'} />
    <div className="actions">
      <button type="button" className="link" onClick={onClose}>Schließen</button>
    </div>
  </dialog>;
}

function PhotoSlot({ student, kind, version, editable, onPick, onOpen }) {
  const fileInput = useRef(null);
  const chosenVersion = useRef(null);
  const type = photoTypes[kind];
  return <div className="photo-slot">
    <h3>{type.label}</h3>
    {version
      ? <button type="button" className="photo-thumbnail" aria-label={type.label + ' öffnen'} aria-haspopup="dialog"
        onClick={() => onOpen(kind)}>
        <img loading="lazy" src={photoUrl(student.id, kind, version)} alt="" width={type.width * 60} height={type.height * 60} />
      </button>
      : <p>Kein Foto hochgeladen.</p>}
    {editable && <>
      <input ref={fileInput} hidden type="file" accept="image/*,.heic,.heif"
        aria-label={type.label + ' auswählen'} onChange={event => {
          const file = event.currentTarget.files[0];
          event.currentTarget.value = '';
          if (file) onPick(file, chosenVersion.current);
        }} />
      <button type="button" aria-label={type.label + ': Datei auswählen'}
        onClick={() => {
          chosenVersion.current = version;
          fileInput.current.click();
        }}>{version ? 'Andere Datei auswählen' : 'Datei auswählen'}</button>
    </>}
  </div>;
}

export default function PhotoSection({ student, editor, photos, refresh, prompt, onPrompt, onBack, onBlocked, onSessionExpired }) {
  const [selection, setSelection] = useState(null);
  const [notice, setNotice] = useState('');
  const skippedPrompt = useRef(null);
  const choosing = prompt?.kind === 'photo-upload';
  const viewing = prompt?.kind === 'photo-view' && (editor || prompt.photo === 'childhood') ? prompt.photo : null;
  const viewedVersion = viewing && photos?.[viewing];

  useEffect(() => {
    if (!choosing) {
      if (selection) setSelection(null);
      skippedPrompt.current = null;
    } else if (!selection && skippedPrompt.current !== prompt) {
      // An upload selected before a reload or browser Back cannot be restored.
      skippedPrompt.current = prompt;
      onBack();
    }
  }, [choosing, selection, prompt, onBack]);

  function pick(kind, file, version) {
    setNotice('');
    setSelection({ kind, file, version });
    onPrompt({ kind: 'photo-upload' });
  }

  function open(photo) {
    onPrompt({ kind: 'photo-view', photo });
  }

  return <section className="chapter" aria-labelledby="photos-title">
    <h2 id="photos-title">Fotos</h2>
    <div className="fields">
      <PhotoSlot student={student} kind="childhood" version={photos?.childhood} editable={!editor} onOpen={open}
        onPick={(file, version) => pick('childhood', file, version)} />
      {editor && <PhotoSlot student={student} kind="editorial" version={photos?.editorial} editable onOpen={open}
        onPick={(file, version) => pick('editorial', file, version)} />}
    </div>
    {notice && <p role="status">{notice}</p>}
    {viewedVersion && <PhotoViewer kind={viewing} version={viewedVersion} student={student} onClose={onBack} />}
    {choosing && selection && <CropDialog {...selection} student={student} onClose={onBack}
      onSave={() => {
        setNotice(photoTypes[selection.kind].label + ' gespeichert.');
        refresh();
        onBack();
      }}
      onConflict={refresh} onBlocked={onBlocked} onSessionExpired={onSessionExpired} />}
  </section>;
}
