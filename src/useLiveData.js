import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api.js';

// Each mounted view has one request in flight. A completed save invalidates older reads.
export function useLiveData(path, version = 0) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const active = useRef(null);
  const refresh = useCallback(async () => {
    active.current?.abort();
    const request = new AbortController();
    active.current = request;
    try {
      const result = await api(path, undefined, request.signal);
      if (!request.signal.aborted) { setData(result); setError(null); }
    } catch (e) {
      if (!request.signal.aborted) setError(e);
    } finally { if (active.current === request) active.current = null; }
  }, [path]);
  const apply = useCallback(value => {
    active.current?.abort();
    setData(value);
    setError(null);
  }, []);
  useEffect(() => {
    refresh();
    const poll = () => { if (!document.hidden && !active.current) refresh(); };
    const timer = setInterval(poll, 8000);
    window.addEventListener('focus', poll);
    document.addEventListener('visibilitychange', poll);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', poll);
      document.removeEventListener('visibilitychange', poll);
      active.current?.abort();
    };
  }, [refresh, version]);
  return { data, error, refresh, apply };
}
