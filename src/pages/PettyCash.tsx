import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/localDb';
import { queueWrite } from '../db/sync';
import { useAuth } from '../hooks/useAuth';
import { useCurrentEmployee } from '../hooks/useCurrentEmployee';
import type { PettyCashFloat, PettyCashTransaction } from '../types/domain';

const CATEGORIES = ['Fuel', 'Materials', 'Meals', 'Accommodation', 'Other'];

const statusTone: Record<string, string> = {
  pending: 'bg-warn-100 text-warn-500',
  approved: 'bg-ok-100 text-ok-500',
  rejected: 'bg-danger-100 text-danger-500',
};

export function PettyCash() {
  const { user } = useAuth();
  const me = useCurrentEmployee(user);
  const isAdmin = me?.role === 'admin';

  const floats = useLiveQuery(() => db.pettyCashFloats.toArray()) ?? [];
  const teams = useLiveQuery(() => db.teams.toArray()) ?? [];
  const projects = useLiveQuery(() => db.projects.toArray()) ?? [];
  const transactions = useLiveQuery(() => db.pettyCashTx.toArray()) ?? [];
  const employees = useLiveQuery(() => db.employees.toArray()) ?? [];

  const [openFloatModal, setOpenFloatModal] = useState(false);
  const [expandedFloat, setExpandedFloat] = useState<string | null>(null);
  const [txModalFor, setTxModalFor] = useState<string | null>(null);

  const teamName = (id: string) => teams.find((t) => t.id === id)?.name ?? '—';
  const projectName = (id: string) => projects.find((p) => p.id === id)?.name ?? '—';
  const employeeName = (id: string) => employees.find((e) => e.id === id)?.name ?? '—';

  function txForFloat(floatId: string) {
    return transactions.filter((t) => t.float_id === floatId);
  }

  function balance(float: PettyCashFloat) {
    const approvedSpent = txForFloat(float.id)
      .filter((t) => t.status === 'approved')
      .reduce((sum, t) => sum + t.amount, 0);
    return float.opened_amount - approvedSpent;
  }

  async function decideTransaction(tx: PettyCashTransaction, status: 'approved' | 'rejected') {
    if (!me) return;
    const updated: PettyCashTransaction = { ...tx, status, approved_by: me.id, synced_at: null };
    await db.pettyCashTx.put(updated);
    await queueWrite('petty_cash_transactions', 'update', updated);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl text-ink-900">Petty cash</h1>
          <p className="text-mist-500 text-sm mt-1">Team floats and expense approvals, per site.</p>
        </div>
        <button
          onClick={() => setOpenFloatModal(true)}
          className="rounded-md bg-signal-500 px-4 py-2 text-sm font-medium text-white hover:bg-signal-600"
        >
          Open new float
        </button>
      </div>

      <div className="space-y-4">
        {floats.map((float) => {
          const txs = txForFloat(float.id);
          const pending = txs.filter((t) => t.status === 'pending');
          const expanded = expandedFloat === float.id;

          return (
            <div key={float.id} className="rounded-xl border border-mist-200 bg-white overflow-hidden">
              <button
                onClick={() => setExpandedFloat(expanded ? null : float.id)}
                className="w-full flex items-center justify-between p-5 text-left"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-base text-ink-900">{teamName(float.team_id)}</h3>
                    <span
                      className={"rounded-full px-2 py-0.5 text-xs " + (float.status === 'open' ? 'bg-ok-100 text-ok-500' : 'bg-mist-100 text-mist-500')}
                    >
                      {float.status}
                    </span>
                    {pending.length > 0 && (
                      <span className="rounded-full px-2 py-0.5 text-xs bg-warn-100 text-warn-500">
                        {pending.length} pending
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-mist-500 mt-1">{projectName(float.project_id)}</p>
                </div>
                <div className="text-right">
                  <div className="font-display text-lg text-ink-900">
                    P{balance(float).toFixed(2)}
                  </div>
                  <div className="text-xs text-mist-500">of P{float.opened_amount.toFixed(2)} remaining</div>
                </div>
              </button>

              {expanded && (
                <div className="border-t border-mist-100 p-5 space-y-3">
                  <div className="flex justify-end">
                    <button
                      onClick={() => setTxModalFor(float.id)}
                      className="rounded-md border border-mist-200 px-3 py-1.5 text-sm text-ink-900 hover:bg-mist-100"
                    >
                      Add expense
                    </button>
                  </div>

                  <table className="w-full text-sm">
                    <thead className="text-left text-mist-500">
                      <tr>
                        <th className="py-1 font-medium">Category</th>
                        <th className="py-1 font-medium">Amount</th>
                        <th className="py-1 font-medium">Submitted by</th>
                        <th className="py-1 font-medium">Status</th>
                        {isAdmin && <th className="py-1 font-medium">Action</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-mist-100">
                      {txs.map((t) => (
                        <tr key={t.id}>
                          <td className="py-2 text-ink-900">{t.category}</td>
                          <td className="py-2 text-mist-500 font-mono">P{t.amount.toFixed(2)}</td>
                          <td className="py-2 text-mist-500">{employeeName(t.submitted_by)}</td>
                          <td className="py-2">
                            <span className={"rounded-full px-2 py-0.5 text-xs " + statusTone[t.status]}>
                              {t.status}
                            </span>
                          </td>
                          {isAdmin && (
                            <td className="py-2">
                              {t.status === 'pending' && (
                                <div className="flex gap-2">
                                  <button
                                    onClick={() => decideTransaction(t, 'approved')}
                                    className="text-ok-500 hover:underline"
                                  >
                                    Approve
                                  </button>
                                  <button
                                    onClick={() => decideTransaction(t, 'rejected')}
                                    className="text-danger-500 hover:underline"
                                  >
                                    Reject
                                  </button>
                                </div>
                              )}
                            </td>
                          )}
                        </tr>
                      ))}
                      {txs.length === 0 && (
                        <tr>
                          <td colSpan={isAdmin ? 5 : 4} className="py-6 text-center text-mist-500">
                            No expenses logged against this float yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })}

        {floats.length === 0 && (
          <div className="rounded-xl border border-dashed border-mist-200 p-8 text-center text-mist-500">
            No floats yet. Open one to issue cash to a team for a site.
          </div>
        )}
      </div>

      {openFloatModal && (
        <OpenFloatModal teams={teams} projects={projects} onClose={() => setOpenFloatModal(false)} />
      )}

      {txModalFor && me && (
        <AddExpenseModal
          floatId={txModalFor}
          submittedBy={me.id}
          onClose={() => setTxModalFor(null)}
        />
      )}
    </div>
  );
}

function OpenFloatModal({
  teams,
  projects,
  onClose,
}: {
  teams: { id: string; name: string }[];
  projects: { id: string; name: string }[];
  onClose: () => void;
}) {
  const [teamId, setTeamId] = useState('');
  const [projectId, setProjectId] = useState('');
  const [amount, setAmount] = useState('');

  async function submit() {
    if (!teamId || !projectId || !amount) return;
    const float: PettyCashFloat = {
      id: crypto.randomUUID(),
      team_id: teamId,
      project_id: projectId,
      opened_amount: parseFloat(amount),
      status: 'open',
    };
    await db.pettyCashFloats.add(float);
    await queueWrite('petty_cash_floats', 'insert', float);
    onClose();
  }

  return (
    <div className="fixed inset-0 bg-ink-950/40 flex items-center justify-center p-4 z-50">
      <div className="w-full max-w-md rounded-xl bg-white p-6 space-y-4">
        <h2 className="font-display text-lg text-ink-900">Open new float</h2>

        <div className="space-y-3">
          <div>
            <label className="text-sm text-mist-500">Team</label>
            <select
              className="mt-1 w-full rounded-md border border-mist-200 px-3 py-2 text-sm"
              value={teamId}
              onChange={(ev) => setTeamId(ev.target.value)}
            >
              <option value="">Select team…</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-sm text-mist-500">Project / site</label>
            <select
              className="mt-1 w-full rounded-md border border-mist-200 px-3 py-2 text-sm"
              value={projectId}
              onChange={(ev) => setProjectId(ev.target.value)}
            >
              <option value="">Select project…</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-sm text-mist-500">Opening amount (BWP)</label>
            <input
              className="mt-1 w-full rounded-md border border-mist-200 px-3 py-2 text-sm"
              value={amount}
              onChange={(ev) => setAmount(ev.target.value)}
              placeholder="e.g. 2000"
              inputMode="decimal"
            />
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
            Open float
          </button>
        </div>
      </div>
    </div>
  );
}

function AddExpenseModal({
  floatId,
  submittedBy,
  onClose,
}: {
  floatId: string;
  submittedBy: string;
  onClose: () => void;
}) {
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [amount, setAmount] = useState('');

  async function submit() {
    if (!amount) return;
    const tx: PettyCashTransaction = {
      id: crypto.randomUUID(),
      float_id: floatId,
      amount: parseFloat(amount),
      category,
      receipt_url: null,
      submitted_by: submittedBy,
      approved_by: null,
      status: 'pending',
      synced_at: null,
    };
    await db.pettyCashTx.add(tx);
    await queueWrite('petty_cash_transactions', 'insert', tx);
    onClose();
  }

  return (
    <div className="fixed inset-0 bg-ink-950/40 flex items-center justify-center p-4 z-50">
      <div className="w-full max-w-md rounded-xl bg-white p-6 space-y-4">
        <h2 className="font-display text-lg text-ink-900">Add expense</h2>

        <div className="space-y-3">
          <div>
            <label className="text-sm text-mist-500">Category</label>
            <select
              className="mt-1 w-full rounded-md border border-mist-200 px-3 py-2 text-sm"
              value={category}
              onChange={(ev) => setCategory(ev.target.value)}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-sm text-mist-500">Amount (BWP)</label>
            <input
              className="mt-1 w-full rounded-md border border-mist-200 px-3 py-2 text-sm"
              value={amount}
              onChange={(ev) => setAmount(ev.target.value)}
              placeholder="e.g. 150"
              inputMode="decimal"
            />
          </div>
          <p className="text-xs text-mist-500">
            Receipt photo capture isn't wired up yet, this entry will need a receipt attached later
            (receipt_url is already on the schema).
          </p>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button onClick={onClose} className="px-4 py-2 text-sm text-mist-500 hover:text-ink-900">
            Cancel
          </button>
          <button
            onClick={submit}
            className="rounded-md bg-signal-500 px-4 py-2 text-sm font-medium text-white hover:bg-signal-600"
          >
            Submit for approval
          </button>
        </div>
      </div>
    </div>
  );
}
