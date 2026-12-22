import { useEffect, useId, useState, type CSSProperties } from 'react';
import { DotNumber } from './DotNumber';

const dateFormat = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'short' });
const timeFormat = new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

const DIAL_TICKS = Array.from({ length: 60 }, (_, index) => index);
const CARDINAL_ANGLES = [0, 90, 180, 270];

function getSecondPhase(date: Date) {
  return {
    epoch: date.getTime(),
    delay: -((date.getSeconds() + date.getMilliseconds() / 1000).toFixed(3)),
  };
}

export function AdminClock({ dial = false, pulseKey = 0 }: { dial?: boolean; pulseKey?: number }) {
  const [now, setNow] = useState(() => new Date());
  const [phase, setPhase] = useState(() => getSecondPhase(now));
  const gradientId = useId();
  const orbGradientId = useId();
  const rimGradientId = useId();

  useEffect(() => {
    const interval = dial ? 1000 : 60000;
    const timer = window.setTimeout(() => setNow(new Date()), interval - (Date.now() % interval));
    return () => window.clearTimeout(timer);
  }, [now, dial]);

  useEffect(() => {
    if (!dial) return;
    const handleVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      const fresh = new Date();
      setNow(fresh);
      setPhase(getSecondPhase(fresh));
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [dial]);

  const timeText = timeFormat.format(now);
  const seconds = now.getSeconds();
  const minuteAngle = now.getMinutes() * 6 + seconds * 0.1;
  const hourTick = ((now.getHours() % 12) * 5 + Math.floor(now.getMinutes() / 12)) % 60;
  const sweepStyle = {
    '--admin-sec-delay': `${phase.delay}s`,
    '--admin-sec-angle': `${seconds * 6}deg`,
  } as CSSProperties;

  return <time className={dial ? 'admin-clock is-dial' : 'admin-clock'} dateTime={now.toISOString()}>
    {dial && (
      <svg className="admin-dial" viewBox="0 0 320 320" aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} gradientUnits="userSpaceOnUse" x1="42.07" y1="121.68" x2="160" y2="36">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="62%" stopColor="#ffffff" stopOpacity=".4" />
            <stop offset="100%" stopColor="#fff04b" stopOpacity=".96" />
          </linearGradient>
          <linearGradient id={rimGradientId} gradientUnits="userSpaceOnUse" x1="88" y1="58" x2="232" y2="262">
            <stop offset="0%" stopColor="#ffffff" stopOpacity=".82" />
            <stop offset="28%" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="72%" stopColor="#fff0a6" stopOpacity="0" />
            <stop offset="100%" stopColor="#ffe8b8" stopOpacity=".52" />
          </linearGradient>
          <radialGradient id={orbGradientId} cx="36%" cy="32%" r="68%">
            <stop offset="0%" stopColor="#ffffd2" />
            <stop offset="52%" stopColor="#fff04b" />
            <stop offset="100%" stopColor="#e5b400" />
          </radialGradient>
        </defs>

        <g className="admin-dial-ticks">
          {DIAL_TICKS.map(i => {
            const isMajor = i % 5 === 0;
            const age = (seconds - i + 60) % 60;
            const isActive = age === 0;
            const isTrail = age > 0 && age <= 5;
            const isHour = i === hourTick;
            const className = [
              'admin-dial-tick',
              isMajor ? 'is-major' : '',
              isHour ? 'is-hour' : '',
              isActive ? 'is-active' : '',
              isTrail ? 'is-trail' : '',
            ].filter(Boolean).join(' ');
            return (
              <line
                key={i}
                className={className}
                data-trail={isTrail ? age : undefined}
                x1="160"
                x2="160"
                y1={isActive ? 6 : 8}
                y2={isMajor ? 23 : isActive ? 18 : 14}
                strokeOpacity={isActive ? 1 : isMajor ? 0.92 : 0.42}
                transform={`rotate(${i * 6} 160 160)`}
              />
            );
          })}
        </g>

        <g className="admin-dial-inner-ring">
          <circle cx="160" cy="160" r="108" fill="none" strokeOpacity=".22" strokeDasharray="2 7.5" />
          {CARDINAL_ANGLES.map(angle => (
            <line key={angle} x1="160" x2="160" y1="49" y2="55" strokeOpacity=".42" transform={`rotate(${angle} 160 160)`} />
          ))}
        </g>

        <circle className="admin-dial-track-inner" cx="160" cy="160" r="122.4" fill="none" strokeOpacity=".16" />
        <circle className="admin-dial-track" cx="160" cy="160" r="124" fill="none" strokeOpacity=".36" />
        <g className="admin-dial-rim-sheen">
          <circle cx="160" cy="160" r="124" fill="none" stroke={`url(#${rimGradientId})`} strokeWidth="2.1" />
        </g>

        {pulseKey > 0 && (
          <g key={pulseKey} className="admin-dial-pulse">
            <circle cx="160" cy="160" r="124" fill="none" stroke="#fff7c2" strokeWidth="2.5" />
            <circle cx="160" cy="160" r="96" fill="none" stroke="#ffffff" strokeWidth="1.5" />
          </g>
        )}

        <g className="admin-dial-minute" style={{ transform: `rotate(${minuteAngle}deg)` }}>
          <line x1="160" x2="160" y1="26" y2="33" stroke="#ffffff" strokeWidth="2.4" strokeOpacity=".92" />
          <circle cx="160" cy="49" r="3" fill="#ffffff" fillOpacity=".92" stroke="none" />
        </g>

        <g key={phase.epoch} className="admin-dial-sweep" style={sweepStyle}>
          <path className="admin-dial-comet-glow" d="M 42.07 121.68 A 124 124 0 0 1 160 36" fill="none" stroke={`url(#${gradientId})`} />
          <path className="admin-dial-comet" d="M 42.07 121.68 A 124 124 0 0 1 160 36" fill="none" stroke={`url(#${gradientId})`} />
          <g className="admin-dial-orb-group">
            <circle className="admin-dial-orb-halo" cx="160" cy="36" r="11.5" stroke="none" />
            <circle className="admin-dial-orb" cx="160" cy="36" r="7" fill={`url(#${orbGradientId})`} stroke="#fffbe0" strokeWidth=".8" strokeOpacity=".65" />
            <circle className="admin-dial-orb-glint" cx="157.8" cy="33.6" r="1.8" fill="#ffffff" fillOpacity=".88" stroke="none" />
          </g>
        </g>
      </svg>
    )}
    <span key={dial ? timeText : undefined} className="admin-clock-time">
      <DotNumber value={timeText} />
    </span>
    <span className="admin-clock-meta">
      <span>{dateFormat.format(now)}</span>
      {dial && (
        <span className="admin-clock-seconds" aria-hidden="true">
          <i />
          <span>{String(seconds).padStart(2, '0')}</span>
        </span>
      )}
    </span>
  </time>;
}
