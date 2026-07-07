import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/localDb';

function StatCard({ label, value, tone = 'default' }: { label: string; value: string | number; tone?: 'default' | 'warn' | 'danger' }) {
  const toneClass =
    tone === 'danger' ? 'text-danger-500' : tone === 'warn' ? 'text-warn-500' : 'text-ink-900';
  return (
    <div className="rounded-xl border border-mist-200 bg-white p-5">
      <div className="text-sm text-mist-500">{label}</div>
      <div className={`font-display text-3xl mt-1 ${toneClass}`}>{value}</div>
    </div>
  );
}

export function Dashboard() {
  const employeeCount = useLiveQuery(() => db.employees.count()) ?? 0;
  const activeProjects = useLiveQuery(() => db.projects.where('status').equals('active').count()) ?? 0;
  const openFloats = useLiveQuery(() => db.pettyCashTx.where('status').equals('pending').count()) ?? 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl text-ink-900">Dashboard</h1>
        <p className="text-mist-500 text-sm mt-1">Overview across all active sites.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Employees" value={employeeCount} />
        <StatCard label="Active projects" value={activeProjects} />
        <StatCard label="Pending petty cash approvals" value={openFloats} tone={openFloats > 0 ? 'warn' : 'default'} />
        <StatCard label="PPE compliance alerts" value={0} tone="default" />
      </div>

      <div className="rounded-xl border border-mist-200 bg-white p-5">
        <h2 className="font-display text-base text-ink-900 mb-2">Next steps</h2>
        <ul className="text-sm text-mist-500 space-y-1 list-disc list-inside">
          <li>Add your Supabase project URL and anon key to <code>.env.local</code></li>
          <li>Run the schema migration in <code>supabase/schema.sql</code></li>
          <li>Add your first employees, teams, and projects</li>
        </ul>
      </div>
    </div>
  );
}
