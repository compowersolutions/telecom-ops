import { useSyncStatus } from '../hooks/useSyncStatus';

const LABEL: Record<string, string> = {
  online: 'Synced',
  syncing: 'Syncing…',
  offline: 'Offline — saving locally',
};

export function SyncIndicator() {
  const { status, pending } = useSyncStatus();

  return (
    <div className="flex items-center gap-2 text-sm text-mist-500">
      <span className={`signal-bars is-${status}`} aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
      </span>
      <span>
        {LABEL[status]}
        {status !== 'online' && pending > 0 ? ` (${pending})` : ''}
      </span>
    </div>
  );
}
