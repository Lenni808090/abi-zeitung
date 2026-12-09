export async function api(path, body, signal) {
  const response = await fetch('/api/' + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body), signal, cache: 'no-store'
  });
  const result = await response.json().catch(() => {
    throw new Error('Der Server hat die Anfrage nicht bestätigt. Bitte versuche es erneut.');
  });
  if (!response.ok) throw Object.assign(new Error(result.error || 'Der Server ist gerade nicht erreichbar.'), { status: response.status });
  return result;
}
