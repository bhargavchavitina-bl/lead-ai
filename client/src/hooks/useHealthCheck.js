import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchHealthStatus } from '../services/healthService.js';

/**
 * Manage live backend health verification state.
 */
export function useHealthCheck() {
  const [status, setStatus] = useState('checking');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [lastCheckedAt, setLastCheckedAt] = useState(null);
  const activeControllerRef = useRef(null);
  const retryTimerRef = useRef(null);
  const mountedRef = useRef(true);

  const clearRetryTimer = useCallback(() => {
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }, []);

  const runHealthAttempt = useCallback(async ({ signal, showChecking }) => {
    if (showChecking) {
      setStatus('checking');
      setError(null);
    }
    const healthData = await fetchHealthStatus({ signal });
    if (!signal.aborted && mountedRef.current) {
      setData(healthData);
      setStatus('connected');
      setError(null);
      setLastCheckedAt(new Date().toISOString());
    }
  }, []);

  const checkHealth = useCallback(
    async ({ allowStartupGrace = false } = {}) => {
      clearRetryTimer();
      if (activeControllerRef.current) {
        activeControllerRef.current.abort();
      }

      const controller = new AbortController();
      activeControllerRef.current = controller;

      const scheduleRecovery = (attempt) => {
        if (!mountedRef.current || controller.signal.aborted || attempt > 10) return;
        const delayMs = Math.min(2000 * attempt, 8000);
        retryTimerRef.current = setTimeout(async () => {
          if (!mountedRef.current || controller.signal.aborted) return;
          try {
            await runHealthAttempt({ signal: controller.signal, showChecking: false });
          } catch (err) {
            if (!controller.signal.aborted && mountedRef.current) {
              setData(null);
              setError(err instanceof Error ? err.message : 'Unable to reach backend.');
              setStatus('error');
              setLastCheckedAt(new Date().toISOString());
              scheduleRecovery(attempt + 1);
            }
          }
        }, delayMs);
      };

      try {
        await runHealthAttempt({ signal: controller.signal, showChecking: true });
      } catch (err) {
        if (controller.signal.aborted || !mountedRef.current) return;

        // During concurrent `npm run dev` startup or backend watch restarts, give Express 1.5s before showing API Offline.
        if (allowStartupGrace) {
          retryTimerRef.current = setTimeout(async () => {
            if (!mountedRef.current || controller.signal.aborted) return;
            try {
              await runHealthAttempt({ signal: controller.signal, showChecking: false });
            } catch (retryErr) {
              if (!controller.signal.aborted && mountedRef.current) {
                setData(null);
                setError(
                  retryErr instanceof Error ? retryErr.message : 'Unable to reach backend.'
                );
                setStatus('error');
                setLastCheckedAt(new Date().toISOString());
                scheduleRecovery(1);
              }
            }
          }, 1500);
          return;
        }

        setData(null);
        setError(err instanceof Error ? err.message : 'Unable to reach backend.');
        setStatus('error');
        setLastCheckedAt(new Date().toISOString());
        scheduleRecovery(1);
      } finally {
        if (activeControllerRef.current === controller) {
          activeControllerRef.current = null;
        }
      }
    },
    [clearRetryTimer, runHealthAttempt]
  );

  useEffect(() => {
    mountedRef.current = true;
    checkHealth({ allowStartupGrace: true });
    return () => {
      mountedRef.current = false;
      clearRetryTimer();
      if (activeControllerRef.current) {
        activeControllerRef.current.abort();
      }
    };
  }, [checkHealth, clearRetryTimer]);

  return {
    status,
    data,
    error,
    lastCheckedAt,
    checkHealth: () => checkHealth({ allowStartupGrace: false }),
  };
}
