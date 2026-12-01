import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { checkApiHealth } from '../services/optimizationApi';
import { ApiStatusContext, type ApiConnectionState } from './apiStatusStore';

export function ApiStatusProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<ApiConnectionState>('checking');
  const [engineLabel, setEngineLabel] = useState('Verificando API...');

  const refreshStatus = useCallback(async () => {
    try {
      const health = await checkApiHealth();
      setStatus('online');
      setEngineLabel(`FastAPI conectado · ${health.engine}`);
      return true;
    } catch {
      setStatus('offline');
      setEngineLabel('Referencia local (API offline)');
      return false;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    checkApiHealth()
      .then((health) => {
        if (!cancelled) {
          setStatus('online');
          setEngineLabel(`FastAPI conectado · ${health.engine}`);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setStatus('offline');
          setEngineLabel('Referencia local (API offline)');
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <ApiStatusContext.Provider value={{ status, engineLabel, refreshStatus }}>
      {children}
    </ApiStatusContext.Provider>
  );
}
