import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/localDb';
import { queueWrite } from '../db/sync';
import type { Team } from '../types/domain';

export function Teams() {
  const teams = useLiveQuery(() => db.teams.orderBy('name').toArray()) ?? [];
  const employees = useLiveQuery(() => db.employees.toArray()) ?? [];
  const [open, setOpen] = useState(false);

  const employeeName = (id: string) => employees.find((e) => e.id === id)?.name ?? '—';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl text-ink-900">Teams</h1>
          <p className="text-mist-500 text-sm mt-1">Groups of employees deployed together to a site</p>
        </div>
        <button
          onClick={() => setOpen(true)}
          className="rounded-md bg-signal-500 px-4 py-2 text-sm font-medium text-white hover:bg-signal-600"
        >
          Add team
        </button>
      </div>

      <div className="rounded-xl border border-mist-200 bg-white overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-mist-100 text-left text-mist-500">
            <tr>
              <th className="px-4 py-2 font-medium">Team</th>
              <th className="px-4 py-2 font-medium">Lead</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-mist-100">
            {teams.map((t) => (
              <tr key={t.id}>
                <td className="px-4 py-2 text-ink-900">{t.name}</td>
                <td className="px-4 py-2 text-mist-500">{employeeName(t.lead_employee_id)}</td>
              </tr>
            ))}
            {teams.length === 0 && (
              <tr>
                <td colSpan={2} className="px-4 py-8 text-center text-mist-500">
                  No teams yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {open && <AddTeamModal onClose={() => setOpen(false)} employees={employees} />}
    </div>
  );
}

function AddTeamModal({
  onClose,
  employees,
}: {
  onClose: () => void;
  employees: { id: string; name: string }[];
}) {
  const [name, setName] = useState('');
  const [leadId, setLeadId] = useState('');

  async function submit() {
    if (!name.trim() || !leadId) return;
    const team: Team = { id: crypto.randomUUID(), name: name.trim(), lead_employee_id: leadId };
    await db.teams.add(team);
    await queueWrite('teams', 'insert', team);
    onClose();
  }

  return (
    <div className="fixed inset-0 bg-ink-950/40 flex items-center justify-center p-4 z-50">
      <div className="w-full max-w-md rounded-xl bg-white p-6 space-y-4">
        <h2 className="font-display text-lg text-ink-900">Add team</h2>

        <div className="space-y-3">
          <div>
            <label className="text-sm text-mist-500">Team name</label>
            <input
              className="mt-1 w-full rounded-md border border-mist-200 px-3 py-2 text-sm"
              value={name}
              onChange={(ev) => setName(ev.target.value)}
              placeholder="e.g. Fibre Crew A"
            />
          </div>
          <div>
            <label className="text-sm text-mist-500">Team lead</label>
            <select
              className="mt-1 w-full rounded-md border border-mist-200 px-3 py-2 text-sm"
              value={leadId}
              onChange={(ev) => setLeadId(ev.target.value)}
            >
              <option value="">Select an employee…</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </select>
            {employees.length === 0 && (
              <p className="text-xs text-warn-500 mt-1">Add an employee first before assigning a lead.</p>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button onClick={onClose} className="px-4 py-2 text-sm text-mist-500 hover:text-ink-900">
            Cancel
          </button>
          <button
            onClick={submit}
            className="rounded-md bg-signal-500 px-4 py-2 text-sm font-medium text-white hover:bg-signal-600"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
