import { useEffect } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { db } from '../db/localDb';

/**
 * Runs once per session. New signups get an employees row auto-created
 * (defaults to 'field' role) so RLS policies that key off employees.user_id
 * have something to match. Promote the first user to 'admin' manually in
 * the Supabase table editor — see README.
 */
export function useEnsureEmployeeRecord(user: User | null) {
  useEffect(() => {
    if (!user) return;

    (async () => {
      const { data: existing, error } = await supabase
        .from('employees')
        .select('id, name, phone, role, hire_date, active')
        .eq('user_id', user.id)
        .maybeSingle();

      if (error) {
        console.warn('[bootstrap] could not check for existing employee row', error);
        return;
      }

      if (existing) {
        await db.employees.put(existing);
        return;
      }

      const newEmployee = {
        user_id: user.id,
        name: user.email?.split('@')[0] ?? 'New employee',
        phone: '',
        role: 'field' as const,
        hire_date: new Date().toISOString().slice(0, 10),
        active: true,
      };

      const { data: created, error: insertError } = await supabase
        .from('employees')
        .insert(newEmployee)
        .select()
        .single();

      if (insertError) {
        console.warn('[bootstrap] could not create employee row', insertError);
        return;
      }

      await db.employees.put(created);
    })();
  }, [user]);
}
