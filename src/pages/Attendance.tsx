import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/localDb';
import { queueWrite } from '../db/sync';
import type { AttendanceRecord } from '../types/domain';

function distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function Attendance() {
  const employees = useLiveQuery(() => db.employees.filter((e) => e.active).toArray()) ?? [];
  const projects = useLiveQuery(() => db.projects.toArray()) ?? [];
  const records = useLiveQuery(() =>
    db.attendance.orderBy('clock_in').reverse().limit(20).toArray()
  ) ?? [];

  const [employeeId, setEmployeeId] = useState('');
  const [projectId, setProjectId] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [manualReason, setManualReason] = useState('');
  const [needsManual, setNeedsManual] = useState(false);

  const employeeName = (id: string) => employees.find((e) => e.id === id)?.name ?? '—';
  const projectName = (id: string) => projects.find((p) => p.id === id)?.name ?? '—';

  async function clockIn() {
    if (!employeeId || !projectId) {
      setStatus('Select an employee and a project first.');
      return;
    }
    const project = projects.find((p) => p.id === projectId);
    if (!project) return;

    if (!('geolocation' in navigator)) {
      setNeedsManual(true);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        const dist = distanceMeters(latitude, longitude, project.site_lat, project.site_lng);

        if (dist > project.geofence_radius_m && !manualReason) {
          setNeedsManual(true);
          setStatus(
            `You're ${Math.round(dist)}m from the site (allowed ${project.geofence_radius_m}m). Add a reason to clock in anyway.`
          );
          return;
        }

        await recordClockIn(latitude, longitude, 'gps');
      },
      () => {
        setNeedsManual(true);
        setStatus('Could not get GPS location. Add a reason to clock in manually.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  async function clockInManual() {
    if (!manualReason.trim()) {
      setStatus('A reason is required for manual clock-in.');
      return;
    }
    await recordClockIn(null, null, 'manual');
  }

  async function recordClockIn(lat: number | null, lng: number | null, method: 'gps' | 'manual') {
    const record: AttendanceRecord = {
      id: crypto.randomUUID(),
      employee_id: employeeId,
      project_id: projectId,
      clock_in: new Date().toISOString(),
      clock_out: null,
      gps_lat: lat,
      gps_lng: lng,
      method,
      manual_reason: method === 'manual' ? manualReason.trim() : null,
      photo_url: null,
      synced_at: null,
    };
    await db.attendance.add(record);
    await queueWrite('attendance_records', 'insert', record);
    setStatus(`Clocked in — saved ${navigator.onLine ? 'and syncing' : 'locally, will sync when online'}.`);
    setNeedsManual(false);
    setManualReason('');
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl text-ink-900">Attendance</h1>
        <p className="text-mist-500 text-sm mt-1">
          Geofenced clock-in against the project site. Works fully offline — entries sync automatically.
        </p>
      </div>

      <div className="rounded-xl border border-mist-200 bg-white p-5 space-y-4 max-w-lg">
        <div>
          <label className="text-sm text-mist-500">Employee</label>
          <select
            className="mt-1 w-full rounded-md border border-mist-200 px-3 py-2 text-sm"
            value={employeeId}
            onChange={(ev) => setEmployeeId(ev.target.value)}
          >
            <option value="">Select employee…</option>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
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

        {needsManual && (
          <div>
            <label className="text-sm text-mist-500">Reason (GPS unavailable or out of range)</label>
            <input
              className="mt-1 w-full rounded-md border border-mist-200 px-3 py-2 text-sm"
              value={manualReason}
              onChange={(ev) => setManualReason(ev.target.value)}
              placeholder="e.g. underground vault, no GPS signal"
            />
          </div>
        )}

        {status && <p className="text-sm text-warn-500">{status}</p>}

        <div className="flex gap-2">
          <button
            onClick={clockIn}
            className="rounded-md bg-signal-500 px-4 py-2 text-sm font-medium text-white hover:bg-signal-600"
          >
            Clock in (GPS)
          </button>
          {needsManual && (
            <button
              onClick={clockInManual}
              className="rounded-md border border-mist-200 px-4 py-2 text-sm font-medium text-ink-900 hover:bg-mist-100"
            >
              Clock in manually
            </button>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-mist-200 bg-white overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-mist-100 text-left text-mist-500">
            <tr>
              <th className="px-4 py-2 font-medium">Employee</th>
              <th className="px-4 py-2 font-medium">Project</th>
              <th className="px-4 py-2 font-medium">Clock in</th>
              <th className="px-4 py-2 font-medium">Method</th>
              <th className="px-4 py-2 font-medium">Sync</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-mist-100">
            {records.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-2 text-ink-900">{employeeName(r.employee_id)}</td>
                <td className="px-4 py-2 text-mist-500">{projectName(r.project_id)}</td>
                <td className="px-4 py-2 text-mist-500 font-mono">
                  {new Date(r.clock_in).toLocaleString()}
                </td>
                <td className="px-4 py-2 text-mist-500">{r.method}</td>
                <td className="px-4 py-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs ${
                      r.synced_at ? 'bg-ok-100 text-ok-500' : 'bg-warn-100 text-warn-500'
                    }`}
                  >
                    {r.synced_at ? 'Synced' : 'Pending'}
                  </span>
                </td>
              </tr>
            ))}
            {records.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-mist-500">
                  No attendance records yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
