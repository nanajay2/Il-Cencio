import { useEffect, useState } from 'react';
import { api } from '../api.js';

// Preferenza "Promemoria giornalieri" di chi usa l'app, per la casa attiva.
export function useDailyReminders(houseId) {
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!houseId) return;
    let cancelled = false;
    setLoading(true);
    api.getReminders(houseId)
      .then(r => { if (!cancelled) { setEnabled(r.dailyReminders); setError(null); } })
      .catch(e => { if (!cancelled) setError(e.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [houseId]);

  async function toggle() {
    const next = !enabled;
    setEnabled(next);
    setLoading(true);
    try {
      await api.setReminders(houseId, next);
      setError(null);
    } catch (e) {
      setEnabled(!next);
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  return { enabled, loading, error, toggle };
}
