import { photoTypes } from '../photoSettings.js';

export async function fetchPhoto(profile, kind, signal) {
  const params = new URLSearchParams({ student: profile.id, kind, expected: profile.photos[kind] });
  const response = await fetch('/api/photo?' + params, { cache: 'no-store', signal });
  if (!response.ok || response.headers.get('content-type') !== 'image/jpeg') {
    throw Object.assign(Error(`${profile.name} – ${photoTypes[kind].label} konnte nicht geladen werden. Bitte aktualisieren.`),
      { status: response.status });
  }
  return response.blob();
}
