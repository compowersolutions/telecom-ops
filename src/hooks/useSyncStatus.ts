import { useEffect, useState } from 'react';
import { pendingSyncCount } from '../db/sync';

export type SyncStatus = 'online' | 'syncing' | 'offline';

export function useSyncStatus(): { status: SyncStatus; pending: number } {
  const [online, setOnline] = useState(navigator.onLine);
  const [pending, setPending] = useState(0);

  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);

    const interval = setInterval(() => {
      pendingSyncCount().then(setPending);
    }, 2000);

    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
      clearInterval(interval);
    };
  }, []);

  const status: SyncStatus = !online ? 'offline' : pending > 0 ? 'syncing' : 'online';
  return { status, pending };
}
