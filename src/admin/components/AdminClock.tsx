import { useEffect, useState } from 'react';
import { DotNumber } from './DotNumber';

const dateFormat = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'short' });
const timeFormat = new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

export function AdminClock({ dial = false }: { dial?: boolean }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setTimeout(() => setNow(new Date()), 60000 - Date.now() % 60000);
    return () => window.clearTimeout(timer);
  }, [now]);

  return <time className={dial ? 'admin-clock is-dial' : 'admin-clock'} dateTime={now.toISOString()}>
    {dial && <svg className="admin-dial" viewBox="0 0 320 320" aria-hidden="true">
      {Array.from({ length: 60 }, (_, i) => <line key={i} x1="160" x2="160" y1="8" y2={i % 5 ? 14 : 23}
        strokeOpacity={i % 5 ? .55 : 1} transform={`rotate(${i * 6} 160 160)`} />)}
      <circle cx="160" cy="160" r="124" fill="none" strokeOpacity=".38" />
      <circle cx="160" cy="36" r="7" fill="var(--admin-highlight)" transform={`rotate(${now.getMinutes() * 6} 160 160)`} />
    </svg>}
    <DotNumber value={timeFormat.format(now)} />
    <span>{dateFormat.format(now)}</span>
  </time>;
}
