import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/localDb';
import { queueWrite } from '../db/sync';
import { useAuth } from '../hooks/useAuth';
import { useCurrentEmployee } from '../hooks/useCurrentEmployee';
import { SignatureCapture } from '../components/SignatureCapture';
import type { JobCard } from '../types/domain';

const TABS = ['Job info', 'Equipment', 'Fault report', 'Acceptance'] as const;

function emptyJobCard(createdBy: string): JobCard {
  const today = new Date();
  const stamp = today.toISOString().slice(0, 10).replace(/-/g, '');
  const short = crypto.randomUUID().slice(0, 4).toUpperCase();
  return {
    id: crypto.randomUUID(),
    job_card_no: 'JC-' + stamp + '-' + short,
    customer_name: '',
    phone_number: '',
    site_name_location: '',
    equipment_name: '',
    equipment_serial_no: '',
    engine_make: '',
    engine_serial_no: '',
    alternator_make: '',
    alternator_serial_no: '',
    controller_make_model: '',
    battery_make: '',
    battery_install_date: null,
    fault_reported_by: '',
    fault_description: '',
    observation: '',
    works_done: '',
    resolution: '',
    parts_used: '',
    remarks: '',
    fault_resolved: null,
    spares_confirmed: false,
    customer_signee_name: '',
    signature_data_url: null,
    created_by: createdBy,
    created_at: today.toISOString(),
    synced_at: null,
  };
}

function buildSummary(jc: JobCard) {
  return [
    'JOB CARD ' + jc.job_card_no,
    '',
    'Customer: ' + jc.customer_name,
    'Phone: ' + jc.phone_number,
    'Site: ' + jc.site_name_location,
    '',
    'Equipment: ' + jc.equipment_name + ' (S/N ' + jc.equipment_serial_no + ')',
    'Engine: ' + jc.engine_make + ' (S/N ' + jc.engine_serial_no + ')',
    'Alternator: ' + jc.alternator_make + ' (S/N ' + jc.alternator_serial_no + ')',
    'Controller: ' + jc.controller_make_model,
    'Battery: ' + jc.battery_make + (jc.battery_install_date ? ', installed ' + jc.battery_install_date : ''),
    '',
    'Fault reported by: ' + jc.fault_reported_by,
    'Fault description: ' + jc.fault_description,
    'Observation: ' + jc.observation,
    'Works done: ' + jc.works_done,
    'Resolution: ' + jc.resolution,
    'Parts used: ' + jc.parts_used,
    jc.remarks ? 'Remarks: ' + jc.remarks : '',
    '',
    'Fault resolved: ' + (jc.fault_resolved === null ? 'Not confirmed' : jc.fault_resolved ? 'Yes' : 'No'),
    'Spares confirmed: ' + (jc.spares_confirmed ? 'Yes' : 'No'),
    'Accepted by: ' + jc.customer_signee_name,
  ]
    .filter(Boolean)
    .join('\n');
}

export function JobCards() {
  const { user } = useAuth();
  const me = useCurrentEmployee(user);
  const jobCards = useLiveQuery(() => db.jobCards.orderBy('created_at').reverse().toArray()) ?? [];

  const [editing, setEditing] = useState<JobCard | null>(null);
  const [tab, setTab] = useState<number>(0);

  function startNew() {
    if (!me) return;
    setEditing(emptyJobCard(me.id));
    setTab(0);
  }

  function openExisting(jc: JobCard) {
    setEditing(jc);
    setTab(0);
  }

  async function save() {
    if (!editing) return;
    const record = { ...editing, synced_at: null };
    await db.jobCards.put(record);
    await queueWrite('job_cards', 'update', record);
    setEditing(record);
  }

  function print() {
    window.print();
  }

  function shareEmail() {
    if (!editing) return;
    const subject = encodeURIComponent('Job Card ' + editing.job_card_no + ' - ' + editing.customer_name);
    const body = encodeURIComponent(buildSummary(editing));
    window.location.href = 'mailto:?subject=' + subject + '&body=' + body;
  }

  function shareWhatsapp() {
    if (!editing) return;
    const text = encodeURIComponent(buildSummary(editing));
    window.open('https://wa.me/?text=' + text, '_blank');
  }

  if (editing) {
    return <JobCardEditor
      jobCard={editing}
      setJobCard={setEditing}
      tab={tab}
      setTab={setTab}
      onBack={() => setEditing(null)}
      onSave={save}
      onPrint={print}
      onShareEmail={shareEmail}
      onShareWhatsapp={shareWhatsapp}
    />;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl text-ink-900">Job cards</h1>
          <p className="text-mist-500 text-sm mt-1">Field service reports, per customer visit.</p>
        </div>
        <button
          onClick={startNew}
          disabled={!me}
          className="rounded-md bg-signal-500 px-4 py-2 text-sm font-medium text-white hover:bg-signal-600 disabled:opacity-50"
        >
          New job card
        </button>
      </div>

      <div className="rounded-xl border border-mist-200 bg-white overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-mist-100 text-left text-mist-500">
            <tr>
              <th className="px-4 py-2 font-medium">Job card #</th>
              <th className="px-4 py-2 font-medium">Customer</th>
              <th className="px-4 py-2 font-medium">Site</th>
              <th className="px-4 py-2 font-medium">Date</th>
              <th className="px-4 py-2 font-medium">Resolved</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-mist-100">
            {jobCards.map((jc) => (
              <tr key={jc.id} onClick={() => openExisting(jc)} className="cursor-pointer hover:bg-mist-50">
                <td className="px-4 py-2 text-ink-900 font-mono">{jc.job_card_no}</td>
                <td className="px-4 py-2 text-mist-500">{jc.customer_name || '—'}</td>
                <td className="px-4 py-2 text-mist-500">{jc.site_name_location || '—'}</td>
                <td className="px-4 py-2 text-mist-500 font-mono">
                  {new Date(jc.created_at).toLocaleDateString()}
                </td>
                <td className="px-4 py-2">
                  <span
                    className={
                      'rounded-full px-2 py-0.5 text-xs ' +
                      (jc.fault_resolved === true
                        ? 'bg-ok-100 text-ok-500'
                        : jc.fault_resolved === false
                        ? 'bg-danger-100 text-danger-500'
                        : 'bg-mist-100 text-mist-500')
                    }
                  >
                    {jc.fault_resolved === true ? 'Yes' : jc.fault_resolved === false ? 'No' : 'Pending'}
                  </span>
                </td>
              </tr>
            ))}
            {jobCards.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-mist-500">
                  No job cards yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function field(label: string) {
  return <label className="text-sm text-mist-500 block mb-1">{label}</label>;
}

const inputClass = 'w-full rounded-md border border-mist-200 px-3 py-2 text-sm';

function JobCardEditor({
  jobCard,
  setJobCard,
  tab,
  setTab,
  onBack,
  onSave,
  onPrint,
  onShareEmail,
  onShareWhatsapp,
}: {
  jobCard: JobCard;
  setJobCard: (jc: JobCard) => void;
  tab: number;
  setTab: (n: number) => void;
  onBack: () => void;
  onSave: () => void;
  onPrint: () => void;
  onShareEmail: () => void;
  onShareWhatsapp: () => void;
}) {
  const [shareOpen, setShareOpen] = useState(false);

  function set<K extends keyof JobCard>(key: K, value: JobCard[K]) {
    setJobCard({ ...jobCard, [key]: value });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between print:hidden">
        <div>
          <button onClick={onBack} className="text-sm text-mist-500 hover:text-ink-900 mb-1">
            ← Back to job cards
          </button>
          <h1 className="font-display text-2xl text-ink-900">{jobCard.job_card_no}</h1>
        </div>
        <div className="flex items-center gap-2 relative">
          <button
            onClick={onSave}
            className="rounded-md bg-signal-500 px-4 py-2 text-sm font-medium text-white hover:bg-signal-600"
          >
            Save
          </button>
          <button
            onClick={onPrint}
            className="rounded-md border border-mist-200 px-4 py-2 text-sm text-ink-900 hover:bg-mist-100"
          >
            Print
          </button>
          <button
            onClick={() => setShareOpen(!shareOpen)}
            className="rounded-md border border-mist-200 px-4 py-2 text-sm text-ink-900 hover:bg-mist-100"
          >
            Share
          </button>
          {shareOpen && (
            <div className="absolute right-0 top-full mt-1 w-40 rounded-md border border-mist-200 bg-white shadow-lg z-10">
              <button
                onClick={() => {
                  setShareOpen(false);
                  onShareEmail();
                }}
                className="block w-full text-left px-3 py-2 text-sm text-ink-900 hover:bg-mist-100"
              >
                Email
              </button>
              <button
                onClick={() => {
                  setShareOpen(false);
                  onShareWhatsapp();
                }}
                className="block w-full text-left px-3 py-2 text-sm text-ink-900 hover:bg-mist-100"
              >
                WhatsApp
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="flex gap-1 border-b border-mist-200 print:hidden">
        {TABS.map((t, i) => (
          <button
            key={t}
            onClick={() => setTab(i)}
            className={
              'px-4 py-2 text-sm border-b-2 -mb-px ' +
              (tab === i ? 'border-signal-500 text-ink-900 font-medium' : 'border-transparent text-mist-500')
            }
          >
            {t}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-mist-200 bg-white p-6 print:hidden">
        {tab === 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
            <div>
              {field('Customer name')}
              <input className={inputClass} value={jobCard.customer_name} onChange={(e) => set('customer_name', e.target.value)} />
            </div>
            <div>
              {field('Phone number')}
              <input className={inputClass} value={jobCard.phone_number} onChange={(e) => set('phone_number', e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              {field('Site name / location')}
              <input className={inputClass} value={jobCard.site_name_location} onChange={(e) => set('site_name_location', e.target.value)} />
            </div>
          </div>
        )}

        {tab === 1 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-3xl">
            <div>{field('Equipment name')}<input className={inputClass} value={jobCard.equipment_name} onChange={(e) => set('equipment_name', e.target.value)} /></div>
            <div>{field('Equipment serial no.')}<input className={inputClass} value={jobCard.equipment_serial_no} onChange={(e) => set('equipment_serial_no', e.target.value)} /></div>
            <div>{field('Engine make')}<input className={inputClass} value={jobCard.engine_make} onChange={(e) => set('engine_make', e.target.value)} /></div>
            <div>{field('Engine serial no.')}<input className={inputClass} value={jobCard.engine_serial_no} onChange={(e) => set('engine_serial_no', e.target.value)} /></div>
            <div>{field('Alternator make')}<input className={inputClass} value={jobCard.alternator_make} onChange={(e) => set('alternator_make', e.target.value)} /></div>
            <div>{field('Alternator serial number')}<input className={inputClass} value={jobCard.alternator_serial_no} onChange={(e) => set('alternator_serial_no', e.target.value)} /></div>
            <div>{field('Controller make and model')}<input className={inputClass} value={jobCard.controller_make_model} onChange={(e) => set('controller_make_model', e.target.value)} /></div>
            <div>{field('Battery make')}<input className={inputClass} value={jobCard.battery_make} onChange={(e) => set('battery_make', e.target.value)} /></div>
            <div>
              {field('Date of battery installation')}
              <input type="date" className={inputClass} value={jobCard.battery_install_date ?? ''} onChange={(e) => set('battery_install_date', e.target.value || null)} />
            </div>
          </div>
        )}

        {tab === 2 && (
          <div className="space-y-4 max-w-2xl">
            <div>{field('Fault reported by')}<input className={inputClass} value={jobCard.fault_reported_by} onChange={(e) => set('fault_reported_by', e.target.value)} /></div>
            <div>{field('Fault description')}<textarea className={inputClass} rows={2} value={jobCard.fault_description} onChange={(e) => set('fault_description', e.target.value)} /></div>
            <div>{field('Observation')}<textarea className={inputClass} rows={2} value={jobCard.observation} onChange={(e) => set('observation', e.target.value)} /></div>
            <div>{field('Works done')}<textarea className={inputClass} rows={2} value={jobCard.works_done} onChange={(e) => set('works_done', e.target.value)} /></div>
            <div>{field('Resolution')}<textarea className={inputClass} rows={2} value={jobCard.resolution} onChange={(e) => set('resolution', e.target.value)} /></div>
            <div>{field('Parts used')}<textarea className={inputClass} rows={2} value={jobCard.parts_used} onChange={(e) => set('parts_used', e.target.value)} /></div>
            <div>{field('Any other remark')}<textarea className={inputClass} rows={2} value={jobCard.remarks} onChange={(e) => set('remarks', e.target.value)} /></div>
          </div>
        )}

        {tab === 3 && (
          <div className="space-y-5 max-w-xl">
            <div>
              {field('Fault resolved?')}
              <div className="flex gap-4 text-sm">
                <label className="flex items-center gap-2">
                  <input type="radio" checked={jobCard.fault_resolved === true} onChange={() => set('fault_resolved', true)} /> Yes
                </label>
                <label className="flex items-center gap-2">
                  <input type="radio" checked={jobCard.fault_resolved === false} onChange={() => set('fault_resolved', false)} /> No
                </label>
              </div>
            </div>
            <div>
              <label className="flex items-center gap-2 text-sm text-ink-900">
                <input type="checkbox" checked={jobCard.spares_confirmed} onChange={(e) => set('spares_confirmed', e.target.checked)} />
                Customer confirms spares used
              </label>
            </div>
            <div>
              {field('Customer name')}
              <input className={inputClass} value={jobCard.customer_signee_name} onChange={(e) => set('customer_signee_name', e.target.value)} />
            </div>
            <div>
              {field('Customer signature')}
              <SignatureCapture value={jobCard.signature_data_url} onChange={(url) => set('signature_data_url', url)} />
            </div>
          </div>
        )}
      </div>

      {/* Printable summary — hidden on screen, shown only in print media */}
      <div className="hidden print:block text-sm text-black">
        <h1 className="text-lg font-bold mb-2">Job Card {jobCard.job_card_no}</h1>
        <p><strong>Customer:</strong> {jobCard.customer_name} — {jobCard.phone_number}</p>
        <p><strong>Site:</strong> {jobCard.site_name_location}</p>
        <hr className="my-2" />
        <p><strong>Equipment:</strong> {jobCard.equipment_name} (S/N {jobCard.equipment_serial_no})</p>
        <p><strong>Engine:</strong> {jobCard.engine_make} (S/N {jobCard.engine_serial_no})</p>
        <p><strong>Alternator:</strong> {jobCard.alternator_make} (S/N {jobCard.alternator_serial_no})</p>
        <p><strong>Controller:</strong> {jobCard.controller_make_model}</p>
        <p><strong>Battery:</strong> {jobCard.battery_make} {jobCard.battery_install_date ? '(installed ' + jobCard.battery_install_date + ')' : ''}</p>
        <hr className="my-2" />
        <p><strong>Fault reported by:</strong> {jobCard.fault_reported_by}</p>
        <p><strong>Fault description:</strong> {jobCard.fault_description}</p>
        <p><strong>Observation:</strong> {jobCard.observation}</p>
        <p><strong>Works done:</strong> {jobCard.works_done}</p>
        <p><strong>Resolution:</strong> {jobCard.resolution}</p>
        <p><strong>Parts used:</strong> {jobCard.parts_used}</p>
        {jobCard.remarks && <p><strong>Remarks:</strong> {jobCard.remarks}</p>}
        <hr className="my-2" />
        <p><strong>Fault resolved:</strong> {jobCard.fault_resolved === null ? 'Not confirmed' : jobCard.fault_resolved ? 'Yes' : 'No'}</p>
        <p><strong>Spares confirmed:</strong> {jobCard.spares_confirmed ? 'Yes' : 'No'}</p>
        <p><strong>Accepted by:</strong> {jobCard.customer_signee_name}</p>
        {jobCard.signature_data_url && (
          <img src={jobCard.signature_data_url} alt="Customer signature" className="mt-2 h-20" />
        )}
      </div>
    </div>
  );
}
