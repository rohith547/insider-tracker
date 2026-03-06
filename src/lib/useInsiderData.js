import { useState, useEffect, useCallback } from 'react';

const BASE = '/api/edgar';

async function apiFetch(params) {
  const qs = new URLSearchParams(params).toString();
  const res = await fetch(`${BASE}?${qs}`);
  if (!res.ok) {
    const e = await res.json().catch(() => ({}));
    throw new Error(e.error || `HTTP ${res.status}`);
  }
  return res.json();
}

/** Recent insider purchases feed */
export function useRecentFilings(days = 7) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await apiFetch({ type: 'recent', days });
      setData(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => { load(); }, [load]);
  return { data, loading, error, refresh: load };
}

/** Company/ticker search */
export function useCompanyFilings(query) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const search = useCallback(async (q) => {
    if (!q) return;
    setLoading(true);
    setError(null);
    try {
      const result = await apiFetch({ type: 'company', q });
      setData(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (query) search(query);
  }, [query, search]);

  return { data, loading, error, search };
}
