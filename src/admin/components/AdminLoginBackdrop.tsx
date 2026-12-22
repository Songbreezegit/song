import type { RefObject } from 'react';
import { AdminDotWaveCanvas } from './AdminDotWaveCanvas';

const MOTES = [
  'is-1', 'is-2', 'is-3', 'is-4', 'is-5', 'is-6',
  'is-7', 'is-8', 'is-9', 'is-10', 'is-11', 'is-12',
];

export function AdminLoginBackdrop({ hostRef }: { hostRef: RefObject<HTMLElement | null> }) {
  return (
    <div className="admin-login-backdrop" aria-hidden="true">
      <div className="admin-backdrop-aurora">
        <span className="admin-aurora-blob is-indigo" />
        <span className="admin-aurora-blob is-rose" />
        <span className="admin-aurora-blob is-amber" />
        <span className="admin-aurora-blob is-sky" />
      </div>

      <AdminDotWaveCanvas hostRef={hostRef} />

      <svg
        className="admin-backdrop-orbits"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <g className="admin-backdrop-orbit is-outer">
          <circle cx="720" cy="450" r="640" strokeWidth="1" strokeDasharray="3 14" strokeOpacity=".22" />
          <path d="M 192 92 A 640 640 0 0 1 420 -116" strokeWidth="1.4" strokeLinecap="round" strokeOpacity=".28" />
          <circle cx="720" cy="-190" r="4" className="admin-orbit-node is-indigo" />
          <circle cx="1360" cy="450" r="4.5" className="admin-orbit-node is-rose" />
          <circle cx="220" cy="848" r="3.5" className="admin-orbit-node is-amber" />
        </g>

        <g className="admin-backdrop-orbit is-middle">
          <circle cx="720" cy="450" r="520" strokeWidth="1" strokeOpacity=".15" />
          <path d="M 1188 678 A 520 520 0 0 1 948 918" strokeWidth="1.8" strokeLinecap="round" strokeOpacity=".34" />
          <path d="M 252 222 A 520 520 0 0 1 492 -18" strokeWidth="1.5" strokeLinecap="round" strokeOpacity=".28" />
          <circle cx="200" cy="450" r="5" className="admin-orbit-node is-amber" />
          <circle cx="1240" cy="450" r="3.5" className="admin-orbit-node is-indigo" />
        </g>

        <g className="admin-backdrop-orbit is-inner">
          <circle cx="720" cy="450" r="410" strokeWidth="1" strokeDasharray="2 9" strokeOpacity=".18" />
          <circle cx="720" cy="40" r="3.8" className="admin-orbit-node is-highlight" />
        </g>

        <g className="admin-backdrop-marks" strokeWidth="1.1" strokeOpacity=".16">
          <path d="M 96 450 H 134 M 1306 450 H 1344" />
          <path d="M 115 440 V 460 M 1325 440 V 460" />
          <path d="M 720 48 V 72 M 720 828 V 852" />
        </g>
      </svg>

      <div className="admin-backdrop-motes">
        {MOTES.map(id => (
          <span key={id} className={`admin-mote ${id}`} />
        ))}
      </div>
    </div>
  );
}
