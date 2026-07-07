import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/localDb';
import { queueWrite } from '../db/sync';
import type { Employee, Role } from '../types/domain';

const roleLabel: Record<Role, string> = {
  admin: 'Office admin',
  supervisor: 'Supervisor',
  field: 'Field employee',
};

export function Employees() {
  const employees = useLiveQuery(() => db.employees.orderBy('name').toArray()) ?? [];
  const [open, setOpen] = useState(false);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl text-ink-900">Employees</h1>
          <p className="text-mist-500 text-sm mt-1">{employees.length} on record</p>
        </div>
        <button
          onClick={() => setOpen(true)}
          className="rounded-md bg-signal-500 px-4 py-2 text-sm font-medium text-white hover:bg-signal-600"
        >
          Add employee
        </button>
      </div>

      <div className="rounded-xl border border-mist-200 bg-white overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-mist-100 text-left text-mist-500">
            <tr>
              <th className="px-4 py-2 font-medium">Name</th>
              <th className="px-4 py-2 font-medium">Role</th>
              <th className="px-4 py-2 font-medium">Phone</th>
              <th className="px-4 py-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-mist-100">
            {employees.map((e) => (
              <tr key={e.id}>
                <td className="px-4 py-2 text-ink-900">{e.name}</td>
                <td className="px-4 py-2 text-mist-500">{roleLabel[e.role]}</td>
                <td className="px-4 py-2 text-mist-500 font-mono">{e.phone}</td>
                <td className="px-4 py-2">
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-xs ${
                      e.active ? 'bg-ok-100 text-ok-500' : 'bg-mist-100 text-mist-500'
                    }`}
                  >
                    {e.active ? 'Active' : 'Inactive'}
                  </span>
                </td>
              </tr>
            ))}
            {employees.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-mist-500">
                  No employees yet. Add the first one to get started.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {open && <AddEmployeeModal onClose={() => setOpen(false)} />}
    </div>
  );
}

function AddEmployeeModal({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<Role>('field');

  async function submit() {
    if (!name.trim()) return;
    const employee: Employee = {
      id: crypto.randomUUID(),
      name: name.trim(),
      phone: phone.trim(),
      role,
      hire_date: new Date().toISOString().slice(0, 10),
      active: true,
    };
    await db.employees.add(employee);
    await queueWrite('employees', 'insert', employee);
    onClose();
  }

  return (
    <div className="fixed inset-0 bg-ink-950/40 flex items-center justify-center p-4 z-50">
      <div className="w-full max-w-md rounded-xl bg-white p-6 space-y-4">
        <h2 className="font-display text-lg text-ink-900">Add employee</h2>

        <div className="space-y-3">
          <div>
            <label className="text-sm text-mist-500">Full name</label>
            <input
              className="mt-1 w-full rounded-md border border-mist-200 px-3 py-2 text-sm"
              value={name}
              onChange={(ev) => setName(ev.target.value)}
              placeholder="e.g. Kabo Molefe"
            />
          </div>
          <div>
            <label className="text-sm text-mist-500">Phone</label>
            <input
              className="mt-1 w-full rounded-md border border-mist-200 px-3 py-2 text-sm"
              value={phone}
              onChange={(ev) => setPhone(ev.target.value)}
              placeholder="+267 7X XXX XXX"
            />
          </div>
          <div>
            <label className="text-sm text-mist-500">Role</label>
            <select
              className="mt-1 w-full rounded-md border border-mist-200 px-3 py-2 text-sm"
              value={role}
              onChange={(ev) => setRole(ev.target.value as Role)}
            >
              <option value="field">Field employee</option>
              <option value="supervisor">Supervisor</option>
              <option value="admin">Office admin</option>
            </select>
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
