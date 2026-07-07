import { supabase } from '../lib/supabase';
import { db } from './localDb';
import type { QueuedWrite } from '../types/domain';
import type { Table } from 'dexie';

/**
 * Local-first sync engine.
 *
 * Write path:  UI -> localDb table (instant) + writeQueue entry -> sync() on
 *              reconnect pushes queued rows to Supabase -> marks synced.
 * Read path:   UI always reads localDb. A background pull refreshes localDb
 *              from Supabase when online so other supervisors' changes show up.
 *
 * Conflict policy: last-write-wins by created_at, but nothing is ever deleted —
 * disputed records (e.g. two supervisors clocking the same employee) stay as
 * separate rows with an audit trail rather than silently merging.
 */

let syncing = false;

export async function queueWrite<T>(table: string, op: 'insert' | 'update', payload: T) {
  const entry: QueuedWrite<T> = {
    local_id: crypto.randomUUID(),
    table,
    op,
    payload,
    created_at: new Date().toISOString(),
    attempts: 0,
  };
  await db.writeQueue.add(entry as QueuedWrite);
  // Fire and forget — don't block the UI on network.
  void syncQueue();
}

export async function syncQueue() {
  if (syncing || !navigator.onLine) return;
  syncing = true;
  try {
    const pending = await db.writeQueue.orderBy('created_at').toArray();
    for (const entry of pending) {
      try {
        const { error } =
          entry.op === 'insert'
            ? await supabase.from(entry.table).insert(entry.payload as object)
            : await supabase.from(entry.table).upsert(entry.payload as object);

        if (error) throw error;
        await db.writeQueue.delete(entry.local_id);
      } catch (err) {
        entry.attempts += 1;
        await db.writeQueue.put(entry);
        // Stop on first failure so we retry in order next time, rather than
        // reordering writes for a given record.
        console.warn('[sync] paused after failed write', entry.table, err);
        break;
      }
    }
  } finally {
    syncing = false;
  }
}

export function pendingSyncCount() {
  return db.writeQueue.count();
}

/**
 * Pull path: refreshes localDb from Supabase so changes made on other
 * devices/users show up here. Additive only — bulkPut overwrites rows that
 * exist remotely, but never deletes local rows that aren't in the remote
 * result (e.g. deletions elsewhere won't yet propagate; add a `deleted_at`
 * soft-delete column if that becomes a real need).
 */
async function pullTable<T extends { id: string }>(table: string, dexieTable: Table<T, string>) {
  const { data, error } = await supabase.from(table).select('*');
  if (error) {
    console.warn(`[pull] failed for ${table}`, error.message);
    return;
  }
  if (data && data.length > 0) {
    await dexieTable.bulkPut(data as T[]);
  }
}

let pulling = false;

export async function pullAll() {
  if (pulling || !navigator.onLine) return;
  pulling = true;
  try {
    await Promise.all([
      pullTable('employees', db.employees),
      pullTable('teams', db.teams),
      pullTable('projects', db.projects),
      pullTable('attendance_records', db.attendance),
      pullTable('petty_cash_floats', db.pettyCashFloats),
      pullTable('petty_cash_transactions', db.pettyCashTx),
      pullTable('tool_issues', db.toolIssues),
      pullTable('tools', db.tools),
      pullTable('ppe_issues', db.ppeIssues),
      pullTable('ppe_catalog', db.ppeCatalog),
      pullTable('advance_requests', db.advanceRequests),
      pullTable('job_cards', db.jobCards),
    ]);
  } finally {
    pulling = false;
  }
}

/** Call once at app startup and whenever the browser regains connectivity. */
export function initSyncListeners() {
  window.addEventListener('online', () => {
    void syncQueue();
    void pullAll();
  });
  // Best-effort periodic retry in case 'online' doesn't fire reliably on the device.
  setInterval(() => {
    void syncQueue();
    void pullAll();
  }, 30_000);
  void syncQueue();
  void pullAll();
}
