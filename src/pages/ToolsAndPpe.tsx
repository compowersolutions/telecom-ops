import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/localDb';
import { queueWrite } from '../db/sync';
import type { Tool, ToolIssue, PpeCatalogItem, PpeIssue, Role } from '../types/domain';

const ROLES: Role[] = ['field', 'supervisor', 'admin'];
const inputClass = 'w-full rounded-md border border-mist-200 px-3 py-2 text-sm';

export function ToolsAndPpe() {
  const [tab, setTab] = useState<'tools' | 'ppe'>('tools');

  const employees = useLiveQuery(() => db.employees.filter((e) => e.active).toArray()) ?? [];
  const ppeCatalog = useLiveQuery(() => db.ppeCatalog.toArray()) ?? [];
  const ppeIssues = useLiveQuery(() => db.ppeIssues.toArray()) ?? [];

  const today = new Date();

  const compliance = employees.map((e) => {
    const required = ppeCatalog.filter((c) => c.required_for_role.includes(e.role));
    const issuedForEmployee = ppeIssues.filter((p) => p.employee_id === e.id);

    const missing = required.filter(
      (item) => !issuedForEmployee.some((i) => i.ppe_item_id === item.id && i.condition !== 'expired')
    );
    const expired = issuedForEmployee.filter(
      (i) => i.expiry_date && new Date(i.expiry_date) < today
    );

    return { employee: e, missing, expired, compliant: missing.length === 0 && expired.length === 0 };
  });

  const alerts = compliance.filter((c) => !c.compliant);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl text-ink-900">Tools &amp; PPE</h1>
        <p className="text-mist-500 text-sm mt-1">Issue registers and PPE compliance, checked before deployment.</p>
      </div>

      {alerts.length > 0 && (
        <div className="rounded-xl border border-danger-500/30 bg-danger-100 p-4">
          <h2 className="font-display text-sm text-danger-500 mb-2">
            {alerts.length} employee{alerts.length > 1 ? 's' : ''} not fully PPE-compliant
          </h2>
          <ul className="text-sm text-ink-900 space-y-1">
            {alerts.map(({ employee, missing, expired }) => (
              <li key={employee.id}>
                <span className="font-medium">{employee.name}</span>
                {missing.length > 0 && ' — missing: ' + missing.map((m) => m.item_name).join(', ')}
                {missing.length > 0 && expired.length > 0 && '; '}
                {expired.length > 0 && expired.length + ' item(s) expired'}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex gap-1 border-b border-mist-200">
        <button
          onClick={() => setTab('tools')}
          className={'px-4 py-2 text-sm border-b-2 -mb-px ' + (tab === 'tools' ? 'border-signal-500 text-ink-900 font-medium' : 'border-transparent text-mist-500')}
        >
          Tool issue register
        </button>
        <button
          onClick={() => setTab('ppe')}
          className={'px-4 py-2 text-sm border-b-2 -mb-px ' + (tab === 'ppe' ? 'border-signal-500 text-ink-900 font-medium' : 'border-transparent text-mist-500')}
        >
          PPE issue register
        </button>
      </div>

      {tab === 'tools' ? <ToolsPanel employees={employees} /> : <PpePanel employees={employees} catalog={ppeCatalog} />}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tools
// ---------------------------------------------------------------------------

function ToolsPanel({ employees }: { employees: { id: string; name: string }[] }) {
  const tools = useLiveQuery(() => db.tools.orderBy('asset_tag').toArray()) ?? [];
  const toolIssues = useLiveQuery(() => db.toolIssues.toArray()) ?? [];

  const [addToolOpen, setAddToolOpen] = useState(false);
  const [issueFor, setIssueFor] = useState<Tool | null>(null);
  const [returnFor, setReturnFor] = useState<{ tool: Tool; issue: ToolIssue } | null>(null);

  const employeeName = (id: string) => employees.find((e) => e.id === id)?.name ?? '—';

  function openIssueFor(tool: Tool) {
    return toolIssues.find((i) => i.tool_id === tool.id && !i.returned_at);
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          onClick={() => setAddToolOpen(true)}
          className="rounded-md bg-signal-500 px-4 py-2 text-sm font-medium text-white hover:bg-signal-600"
        >
          Add tool
        </button>
      </div>

      <div className="rounded-xl border border-mist-200 bg-white overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-mist-100 text-left text-mist-500">
            <tr>
              <th className="px-4 py-2 font-medium">Asset tag</th>
              <th className="px-4 py-2 font-medium">Name</th>
              <th className="px-4 py-2 font-medium">Condition</th>
              <th className="px-4 py-2 font-medium">Status</th>
              <th className="px-4 py-2 font-medium">Held by</th>
              <th className="px-4 py-2 font-medium">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-mist-100">
            {tools.map((tool) => {
              const openIssue = openIssueFor(tool);
              return (
                <tr key={tool.id}>
                  <td className="px-4 py-2 text-ink-900 font-mono">{tool.asset_tag}</td>
                  <td className="px-4 py-2 text-ink-900">{tool.name}</td>
                  <td className="px-4 py-2 text-mist-500 capitalize">{tool.condition}</td>
                  <td className="px-4 py-2">
                    <span
                      className={
                        'rounded-full px-2 py-0.5 text-xs ' +
                        (tool.status === 'available'
                          ? 'bg-ok-100 text-ok-500'
                          : tool.status === 'issued'
                          ? 'bg-warn-100 text-warn-500'
                          : 'bg-mist-100 text-mist-500')
                      }
                    >
                      {tool.status}
                    </span>
                  </td>
                  <td className="px-4 py-2 text-mist-500">
                    {openIssue ? employeeName(openIssue.employee_id) : '—'}
                  </td>
                  <td className="px-4 py-2">
                    {tool.status === 'available' && (
                      <button onClick={() => setIssueFor(tool)} className="text-signal-600 hover:underline">
                        Issue
                      </button>
                    )}
                    {tool.status === 'issued' && openIssue && (
                      <button onClick={() => setReturnFor({ tool, issue: openIssue })} className="text-signal-600 hover:underline">
                        Return
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
            {tools.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-mist-500">
                  No tools in the register yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {addToolOpen && <AddToolModal onClose={() => setAddToolOpen(false)} />}
      {issueFor && <IssueToolModal tool={issueFor} employees={employees} onClose={() => setIssueFor(null)} />}
      {returnFor && <ReturnToolModal tool={returnFor.tool} issue={returnFor.issue} onClose={() => setReturnFor(null)} />}
    </div>
  );
}

function AddToolModal({ onClose }: { onClose: () => void }) {
  const [assetTag, setAssetTag] = useState('');
  const [name, setName] = useState('');
  const [condition, setCondition] = useState<'good' | 'fair' | 'poor'>('good');

  async function submit() {
    if (!assetTag.trim() || !name.trim()) return;
    const tool: Tool = {
      id: crypto.randomUUID(),
      asset_tag: assetTag.trim(),
      name: name.trim(),
      condition,
      status: 'available',
    };
    await db.tools.add(tool);
    await queueWrite('tools', 'insert', tool);
    onClose();
  }

  return (
    <div className="fixed inset-0 bg-ink-950/40 flex items-center justify-center p-4 z-50">
      <div className="w-full max-w-md rounded-xl bg-white p-6 space-y-4">
        <h2 className="font-display text-lg text-ink-900">Add tool to register</h2>
        <div className="space-y-3">
          <div>
            <label className="text-sm text-mist-500">Asset tag</label>
            <input className={inputClass + ' mt-1'} value={assetTag} onChange={(e) => setAssetTag(e.target.value)} placeholder="e.g. TL-0042" />
          </div>
          <div>
            <label className="text-sm text-mist-500">Name</label>
            <input className={inputClass + ' mt-1'} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Fusion splicer" />
          </div>
          <div>
            <label className="text-sm text-mist-500">Condition</label>
            <select className={inputClass + ' mt-1'} value={condition} onChange={(e) => setCondition(e.target.value as 'good' | 'fair' | 'poor')}>
              <option value="good">Good</option>
              <option value="fair">Fair</option>
              <option value="poor">Poor</option>
            </select>
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button onClick={onClose} className="px-4 py-2 text-sm text-mist-500 hover:text-ink-900">Cancel</button>
          <button onClick={submit} className="rounded-md bg-signal-500 px-4 py-2 text-sm font-medium text-white hover:bg-signal-600">Save</button>
        </div>
      </div>
    </div>
  );
}

function IssueToolModal({ tool, employees, onClose }: { tool: Tool; employees: { id: string; name: string }[]; onClose: () => void }) {
  const [employeeId, setEmployeeId] = useState('');
  const [expectedReturn, setExpectedReturn] = useState('');

  async function submit() {
    if (!employeeId) return;
    const issue: ToolIssue = {
      id: crypto.randomUUID(),
      tool_id: tool.id,
      employee_id: employeeId,
      issued_at: new Date().toISOString(),
      expected_return: expectedReturn || null,
      returned_at: null,
      condition_out: tool.condition,
      condition_in: null,
    };
    const updatedTool: Tool = { ...tool, status: 'issued' };
    await db.toolIssues.add(issue);
    await db.tools.put(updatedTool);
    await queueWrite('tool_issues', 'insert', issue);
    await queueWrite('tools', 'update', updatedTool);
    onClose();
  }

  return (
    <div className="fixed inset-0 bg-ink-950/40 flex items-center justify-center p-4 z-50">
      <div className="w-full max-w-md rounded-xl bg-white p-6 space-y-4">
        <h2 className="font-display text-lg text-ink-900">Issue {tool.name}</h2>
        <div className="space-y-3">
          <div>
            <label className="text-sm text-mist-500">Issue to</label>
            <select className={inputClass + ' mt-1'} value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}>
              <option value="">Select employee…</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>{e.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-sm text-mist-500">Expected return date (optional)</label>
            <input type="date" className={inputClass + ' mt-1'} value={expectedReturn} onChange={(e) => setExpectedReturn(e.target.value)} />
          </div>
          <p className="text-xs text-mist-500">Condition out recorded as: {tool.condition}</p>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button onClick={onClose} className="px-4 py-2 text-sm text-mist-500 hover:text-ink-900">Cancel</button>
          <button onClick={submit} className="rounded-md bg-signal-500 px-4 py-2 text-sm font-medium text-white hover:bg-signal-600">Issue tool</button>
        </div>
      </div>
    </div>
  );
}

function ReturnToolModal({ tool, issue, onClose }: { tool: Tool; issue: ToolIssue; onClose: () => void }) {
  const [conditionIn, setConditionIn] = useState<'good' | 'fair' | 'poor'>(tool.condition);

  async function submit() {
    const updatedIssue: ToolIssue = { ...issue, returned_at: new Date().toISOString(), condition_in: conditionIn };
    const updatedTool: Tool = { ...tool, status: 'available', condition: conditionIn };
    await db.toolIssues.put(updatedIssue);
    await db.tools.put(updatedTool);
    await queueWrite('tool_issues', 'update', updatedIssue);
    await queueWrite('tools', 'update', updatedTool);
    onClose();
  }

  return (
    <div className="fixed inset-0 bg-ink-950/40 flex items-center justify-center p-4 z-50">
      <div className="w-full max-w-md rounded-xl bg-white p-6 space-y-4">
        <h2 className="font-display text-lg text-ink-900">Return {tool.name}</h2>
        <div>
          <label className="text-sm text-mist-500">Condition on return</label>
          <select className={inputClass + ' mt-1'} value={conditionIn} onChange={(e) => setConditionIn(e.target.value as 'good' | 'fair' | 'poor')}>
            <option value="good">Good</option>
            <option value="fair">Fair</option>
            <option value="poor">Poor</option>
          </select>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button onClick={onClose} className="px-4 py-2 text-sm text-mist-500 hover:text-ink-900">Cancel</button>
          <button onClick={submit} className="rounded-md bg-signal-500 px-4 py-2 text-sm font-medium text-white hover:bg-signal-600">Confirm return</button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// PPE
// ---------------------------------------------------------------------------

function PpePanel({ employees, catalog }: { employees: { id: string; name: string }[]; catalog: PpeCatalogItem[] }) {
  const ppeIssues = useLiveQuery(() => db.ppeIssues.orderBy('issued_at').reverse().toArray()) ?? [];

  const [catalogOpen, setCatalogOpen] = useState(false);
  const [issueOpen, setIssueOpen] = useState(false);

  const employeeName = (id: string) => employees.find((e) => e.id === id)?.name ?? '—';
  const itemName = (id: string) => catalog.find((c) => c.id === id)?.item_name ?? '—';

  return (
    <div className="space-y-4">
      <div className="flex justify-end gap-2">
        <button onClick={() => setCatalogOpen(true)} className="rounded-md border border-mist-200 px-4 py-2 text-sm text-ink-900 hover:bg-mist-100">
          Manage catalog
        </button>
        <button onClick={() => setIssueOpen(true)} className="rounded-md bg-signal-500 px-4 py-2 text-sm font-medium text-white hover:bg-signal-600">
          Issue PPE
        </button>
      </div>

      <div className="rounded-xl border border-mist-200 bg-white overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-mist-100 text-left text-mist-500">
            <tr>
              <th className="px-4 py-2 font-medium">Employee</th>
              <th className="px-4 py-2 font-medium">Item</th>
              <th className="px-4 py-2 font-medium">Issued</th>
              <th className="px-4 py-2 font-medium">Expiry</th>
              <th className="px-4 py-2 font-medium">Condition</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-mist-100">
            {ppeIssues.map((issue) => {
              const expired = issue.expiry_date && new Date(issue.expiry_date) < new Date();
              return (
                <tr key={issue.id}>
                  <td className="px-4 py-2 text-ink-900">{employeeName(issue.employee_id)}</td>
                  <td className="px-4 py-2 text-mist-500">{itemName(issue.ppe_item_id)}</td>
                  <td className="px-4 py-2 text-mist-500 font-mono">{new Date(issue.issued_at).toLocaleDateString()}</td>
                  <td className="px-4 py-2 text-mist-500 font-mono">{issue.expiry_date ?? '—'}</td>
                  <td className="px-4 py-2">
                    <span className={'rounded-full px-2 py-0.5 text-xs ' + (expired ? 'bg-danger-100 text-danger-500' : 'bg-ok-100 text-ok-500')}>
                      {expired ? 'expired' : issue.condition}
                    </span>
                  </td>
                </tr>
              );
            })}
            {ppeIssues.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-mist-500">No PPE issued yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {catalogOpen && <PpeCatalogModal catalog={catalog} onClose={() => setCatalogOpen(false)} />}
      {issueOpen && <IssuePpeModal employees={employees} catalog={catalog} onClose={() => setIssueOpen(false)} />}
    </div>
  );
}

function PpeCatalogModal({ catalog, onClose }: { catalog: PpeCatalogItem[]; onClose: () => void }) {
  const [itemName, setItemName] = useState('');
  const [roles, setRoles] = useState<Role[]>(['field']);

  function toggleRole(role: Role) {
    setRoles((prev) => (prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]));
  }

  async function addItem() {
    if (!itemName.trim()) return;
    const item: PpeCatalogItem = { id: crypto.randomUUID(), item_name: itemName.trim(), required_for_role: roles };
    await db.ppeCatalog.add(item);
    await queueWrite('ppe_catalog', 'insert', item);
    setItemName('');
    setRoles(['field']);
  }

  return (
    <div className="fixed inset-0 bg-ink-950/40 flex items-center justify-center p-4 z-50">
      <div className="w-full max-w-lg rounded-xl bg-white p-6 space-y-4">
        <h2 className="font-display text-lg text-ink-900">PPE catalog</h2>

        <div className="rounded-lg border border-mist-200 divide-y divide-mist-100 max-h-48 overflow-y-auto">
          {catalog.map((c) => (
            <div key={c.id} className="px-3 py-2 text-sm flex justify-between">
              <span className="text-ink-900">{c.item_name}</span>
              <span className="text-mist-500">{c.required_for_role.join(', ') || 'not required'}</span>
            </div>
          ))}
          {catalog.length === 0 && <div className="px-3 py-4 text-sm text-mist-500 text-center">No catalog items yet.</div>}
        </div>

        <div className="space-y-2 border-t border-mist-100 pt-4">
          <label className="text-sm text-mist-500">New item name</label>
          <input className={inputClass} value={itemName} onChange={(e) => setItemName(e.target.value)} placeholder="e.g. Safety harness" />
          <div className="flex gap-4 text-sm pt-1">
            {ROLES.map((r) => (
              <label key={r} className="flex items-center gap-1.5">
                <input type="checkbox" checked={roles.includes(r)} onChange={() => toggleRole(r)} /> {r}
              </label>
            ))}
          </div>
          <button onClick={addItem} className="rounded-md bg-signal-500 px-4 py-2 text-sm font-medium text-white hover:bg-signal-600">
            Add to catalog
          </button>
        </div>

        <div className="flex justify-end pt-2">
          <button onClick={onClose} className="px-4 py-2 text-sm text-mist-500 hover:text-ink-900">Close</button>
        </div>
      </div>
    </div>
  );
}

function IssuePpeModal({ employees, catalog, onClose }: { employees: { id: string; name: string }[]; catalog: PpeCatalogItem[]; onClose: () => void }) {
  const [employeeId, setEmployeeId] = useState('');
  const [itemId, setItemId] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [condition, setCondition] = useState<'good' | 'worn' | 'expired'>('good');

  async function submit() {
    if (!employeeId || !itemId) return;
    const issue: PpeIssue = {
      id: crypto.randomUUID(),
      employee_id: employeeId,
      ppe_item_id: itemId,
      issued_at: new Date().toISOString(),
      expiry_date: expiryDate || null,
      condition,
    };
    await db.ppeIssues.add(issue);
    await queueWrite('ppe_issues', 'insert', issue);
    onClose();
  }

  return (
    <div className="fixed inset-0 bg-ink-950/40 flex items-center justify-center p-4 z-50">
      <div className="w-full max-w-md rounded-xl bg-white p-6 space-y-4">
        <h2 className="font-display text-lg text-ink-900">Issue PPE</h2>
        <div className="space-y-3">
          <div>
            <label className="text-sm text-mist-500">Employee</label>
            <select className={inputClass + ' mt-1'} value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}>
              <option value="">Select employee…</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>{e.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-sm text-mist-500">PPE item</label>
            <select className={inputClass + ' mt-1'} value={itemId} onChange={(e) => setItemId(e.target.value)}>
              <option value="">Select item…</option>
              {catalog.map((c) => (
                <option key={c.id} value={c.id}>{c.item_name}</option>
              ))}
            </select>
            {catalog.length === 0 && <p className="text-xs text-warn-500 mt-1">Add items to the catalog first.</p>}
          </div>
          <div>
            <label className="text-sm text-mist-500">Expiry date (optional)</label>
            <input type="date" className={inputClass + ' mt-1'} value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} />
          </div>
          <div>
            <label className="text-sm text-mist-500">Condition</label>
            <select className={inputClass + ' mt-1'} value={condition} onChange={(e) => setCondition(e.target.value as 'good' | 'worn' | 'expired')}>
              <option value="good">Good</option>
              <option value="worn">Worn</option>
              <option value="expired">Expired</option>
            </select>
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button onClick={onClose} className="px-4 py-2 text-sm text-mist-500 hover:text-ink-900">Cancel</button>
          <button onClick={submit} className="rounded-md bg-signal-500 px-4 py-2 text-sm font-medium text-white hover:bg-signal-600">Issue</button>
        </div>
      </div>
    </div>
  );
}
