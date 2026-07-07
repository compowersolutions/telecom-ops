export function Payroll() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl text-ink-900">Overtime &amp; advances</h1>
        <p className="text-mist-500 text-sm mt-1">
          Overtime calculated from attendance, advance requests signed on-device, monthly payroll export.
        </p>
      </div>
      <div className="rounded-xl border border-dashed border-mist-200 p-8 text-center text-mist-500 space-y-2">
        <p>Phase 5.</p>
        <p className="text-xs">
          Signature capture is already installed (<code>signature_pad</code>) — the advance request
          form drops a <code>&lt;canvas&gt;</code> in, wires up SignaturePad, and stores the exported
          PNG data URL on <code>advance_requests.signature_data_url</code>, queued through the same
          offline sync path as everything else.
        </p>
      </div>
    </div>
  );
}
