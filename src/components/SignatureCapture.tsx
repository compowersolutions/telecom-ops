import { useEffect, useRef } from 'react';
import SignaturePad from 'signature_pad';

interface Props {
  value: string | null;
  onChange: (dataUrl: string | null) => void;
}

export function SignatureCapture({ value, onChange }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const padRef = useRef<SignaturePad | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    function resize() {
      const ratio = Math.max(window.devicePixelRatio || 1, 1);
      canvas!.width = canvas!.offsetWidth * ratio;
      canvas!.height = canvas!.offsetHeight * ratio;
      canvas!.getContext('2d')?.scale(ratio, ratio);
      padRef.current?.clear();
      if (value) padRef.current?.fromDataURL(value);
    }

    const pad = new SignaturePad(canvas, { backgroundColor: 'rgb(255,255,255)' });
    padRef.current = pad;
    pad.addEventListener('endStroke', () => onChange(pad.toDataURL('image/png')));

    resize();
    window.addEventListener('resize', resize);
    return () => {
      window.removeEventListener('resize', resize);
      pad.off();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function clear() {
    padRef.current?.clear();
    onChange(null);
  }

  return (
    <div>
      <canvas
        ref={canvasRef}
        className="w-full h-40 rounded-md border border-mist-200 bg-white touch-none"
      />
      <button
        type="button"
        onClick={clear}
        className="mt-2 text-sm text-mist-500 hover:text-ink-900"
      >
        Clear signature
      </button>
    </div>
  );
}
