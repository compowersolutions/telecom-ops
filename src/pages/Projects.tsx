import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/localDb';
import { queueWrite } from '../db/sync';
import type { Project } from '../types/domain';

const statusTone: Record<Project['status'], string> = {
  planned: 'bg-mist-100 text-mist-500',
  active: 'bg-ok-100 text-ok-500',
  complete: 'bg-mist-100 text-mist-500',
};

export function Projects() {
  const projects = useLiveQuery(() => db.projects.orderBy('name').toArray()) ?? [];
  const [open, setOpen] = useState(false);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl text-ink-900">Projects</h1>
          <p className="text-mist-500 text-sm mt-1">Sites and their geofence for on-site clocking</p>
        </div>
        <button
          onClick={() => setOpen(true)}
          className="rounded-md bg-signal-500 px-4 py-2 text-sm font-medium text-white hover:bg-signal-600"
        >
          Add project
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {projects.map((p) => (
          <div key={p.id} className="rounded-xl border border-mist-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base text-ink-900">{p.name}</h3>
              <span className={`rounded-full px-2 py-0.5 text-xs ${statusTone[p.status]}`}>{p.status}</span>
            </div>
            <p className="text-sm text-mist-500 mt-1">{p.client}</p>
            <p className="text-xs text-mist-500 font-mono mt-3">
              {p.site_lat.toFixed(5)}, {p.site_lng.toFixed(5)} · {p.geofence_radius_m}m radius
            </p>
          </div>
        ))}
        {projects.length === 0 && (
          <div className="col-span-full rounded-xl border border-dashed border-mist-200 p-8 text-center text-mist-500">
            No projects yet. Add a site to start deploying teams to it.
          </div>
        )}
      </div>

      {open && <AddProjectModal onClose={() => setOpen(false)} />}
    </div>
  );
}

function AddProjectModal({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState('');
  const [client, setClient] = useState('');
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [radius, setRadius] = useState('150');

  async function submit() {
    if (!name.trim() || !lat || !lng) return;
    const project: Project = {
      id: crypto.randomUUID(),
      name: name.trim(),
      client: client.trim(),
      site_lat: parseFloat(lat),
      site_lng: parseFloat(lng),
      geofence_radius_m: parseInt(radius, 10) || 150,
      status: 'planned',
    };
    await db.projects.add(project);
    await queueWrite('projects', 'insert', project);
    onClose();
  }

  return (
    <div className="fixed inset-0 bg-ink-950/40 flex items-center justify-center p-4 z-50">
      <div className="w-full max-w-md rounded-xl bg-white p-6 space-y-4">
        <h2 className="font-display text-lg text-ink-900">Add project</h2>

        <div className="space-y-3">
          <div>
            <label className="text-sm text-mist-500">Project / site name</label>
            <input
              className="mt-1 w-full rounded-md border border-mist-200 px-3 py-2 text-sm"
              value={name}
              onChange={(ev) => setName(ev.target.value)}
              placeholder="e.g. Tlokweng Tower Upgrade"
            />
          </div>
          <div>
            <label className="text-sm text-mist-500">Client</label>
            <input
              className="mt-1 w-full rounded-md border border-mist-200 px-3 py-2 text-sm"
              value={client}
              onChange={(ev) => setClient(ev.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm text-mist-500">Latitude</label>
              <input
                className="mt-1 w-full rounded-md border border-mist-200 px-3 py-2 text-sm font-mono"
                value={lat}
                onChange={(ev) => setLat(ev.target.value)}
                placeholder="-24.6282"
              />
            </div>
            <div>
              <label className="text-sm text-mist-500">Longitude</label>
              <input
                className="mt-1 w-full rounded-md border border-mist-200 px-3 py-2 text-sm font-mono"
                value={lng}
                onChange={(ev) => setLng(ev.target.value)}
                placeholder="25.9231"
              />
            </div>
          </div>
          <div>
            <label className="text-sm text-mist-500">Geofence radius (m)</label>
            <input
              className="mt-1 w-full rounded-md border border-mist-200 px-3 py-2 text-sm"
              value={radius}
              onChange={(ev) => setRadius(ev.target.value)}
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
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
