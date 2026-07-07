import { useLiveQuery } from 'dexie-react-hooks';
import type { User } from '@supabase/supabase-js';
import { db } from '../db/localDb';

/** The employees row for the currently signed-in user, or undefined until it loads. */
export function useCurrentEmployee(user: User | null) {
  return useLiveQuery(
    () => (user ? db.employees.filter((e) => e.user_id === user.id).first() : undefined),
    [user?.id]
  );
}
