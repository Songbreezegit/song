import { useRef, useState, type CSSProperties, type FormEvent, type MouseEvent, type PointerEvent } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { AlertCircle, ArrowLeft, ArrowRight, Eye, EyeOff, Mail, LockKeyhole } from 'lucide-react';
import { Asset } from '../../components/Asset';
import { useAdminAuth } from '../auth/useAdminAuth';
import { getAdminReturnPath } from '../routes';
import { useAdminAction } from '../hooks/useAdminAction';
import { AdminLoading } from '../components/AdminLoading';
import { AdminFeedback } from '../components/AdminFeedback';
import { AdminClock } from '../components/AdminClock';
import { AdminLoginBackdrop } from '../components/AdminLoginBackdrop';
import { AdminMfaForm } from '../auth/AdminMfaForm';
import { AdminThemeToggle } from '../components/AdminThemeToggle';
import '../login-motion.css';

interface Ripple {
  id: number;
  x: number;
  y: number;
}

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function AdminLogin() {
  const { login, isConfigured, isAdmin, mfaRequired, session, authError, loading: authLoading } = useAdminAuth();
  const location = useLocation();
  const from = getAdminReturnPath((location.state as { from?: unknown } | null)?.from);

  const stageRef = useRef<HTMLDivElement>(null);
  const artRef = useRef<HTMLDivElement>(null);
  const rippleSeq = useRef(0);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [pulseKey, setPulseKey] = useState(0);
  const [artRipple, setArtRipple] = useState<Ripple | null>(null);
  const [stageRipple, setStageRipple] = useState<Ripple | null>(null);
  const { run, pendingKey, feedback, setFeedback } = useAdminAction('登录失败，请检查账号密码');
  const loading = Boolean(pendingKey);

  const handleStagePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse' || prefersReducedMotion()) return;
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    stage.style.setProperty('--stage-x', nx.toFixed(3));
    stage.style.setProperty('--stage-y', ny.toFixed(3));
  };

  const handleStagePointerLeave = () => {
    const stage = stageRef.current;
    if (!stage) return;
    stage.style.setProperty('--stage-x', '0');
    stage.style.setProperty('--stage-y', '0');
  };

  const handleStageClick = (event: MouseEvent<HTMLDivElement>) => {
    if (prefersReducedMotion()) return;
    const target = event.target as HTMLElement;
    if (target.closest('.admin-login-art, .admin-login-card, .admin-login-bar')) return;
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    rippleSeq.current += 1;
    setStageRipple({ id: rippleSeq.current, x: event.clientX - rect.left, y: event.clientY - rect.top });
  };

  const handleArtPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse' || prefersReducedMotion()) return;
    const art = artRef.current;
    if (!art) return;
    const rect = art.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    const rx = (0.5 - py) * 9;
    const ry = (px - 0.5) * 10;
    art.dataset.tracking = 'true';
    art.style.setProperty('--art-x', `${(px * 100).toFixed(1)}%`);
    art.style.setProperty('--art-y', `${(py * 100).toFixed(1)}%`);
    art.style.setProperty('--art-rx', `${rx.toFixed(2)}deg`);
    art.style.setProperty('--art-ry', `${ry.toFixed(2)}deg`);
    art.style.setProperty('--art-px', (px * 2 - 1).toFixed(3));
    art.style.setProperty('--art-py', (py * 2 - 1).toFixed(3));
  };

  const handleArtPointerLeave = () => {
    const art = artRef.current;
    if (!art) return;
    delete art.dataset.tracking;
    art.style.setProperty('--art-rx', '0deg');
    art.style.setProperty('--art-ry', '0deg');
    art.style.setProperty('--art-px', '0');
    art.style.setProperty('--art-py', '0');
  };

  const handleArtClick = (event: MouseEvent<HTMLDivElement>) => {
    if (prefersReducedMotion()) return;
    const art = artRef.current;
    if (!art) return;
    const rect = art.getBoundingClientRect();
    rippleSeq.current += 1;
    const id = rippleSeq.current;
    setPulseKey(id);
    setArtRipple({ id, x: event.clientX - rect.left, y: event.clientY - rect.top });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setFeedback({ type: 'error', message: '请输入邮箱和密码' });
      return;
    }

    setShowPassword(false);
    await run('login', async () => {
      const { error } = await login(email, password);
      if (error) throw error;
    }, { onSuccess: () => setPassword('') });
  };

  if (isAdmin) return <Navigate to={from} replace />;
  if (authLoading && !loading) return <AdminLoading screen message="正在验证管理员凭据..." />;

  const activeFeedback = feedback || (authError ? { type: 'error' as const, message: authError } : null);

  return (
    <div
      ref={stageRef}
      className="admin-body admin-login"
      onPointerMove={handleStagePointerMove}
      onPointerLeave={handleStagePointerLeave}
      onClick={handleStageClick}
    >
      <AdminLoginBackdrop hostRef={stageRef} />
      {stageRipple && (
        <span
          key={stageRipple.id}
          className="admin-stage-ripple"
          aria-hidden="true"
          style={{ left: `${stageRipple.x}px`, top: `${stageRipple.y}px` } as CSSProperties}
          onAnimationEnd={() => setStageRipple(current => (current?.id === stageRipple.id ? null : current))}
        />
      )}
      <header className="admin-login-bar">
        <a href="/" className="admin-login-home"><ArrowLeft size={18} />返回主页</a>
        <AdminThemeToggle />
      </header>
      <main className="admin-login-wrapper">
        <div
          ref={artRef}
          className="admin-login-art"
          onPointerMove={handleArtPointerMove}
          onPointerLeave={handleArtPointerLeave}
          onClick={handleArtClick}
        >
          <div className="admin-art-aurora" aria-hidden="true">
            <span className="admin-art-blob is-violet" />
            <span className="admin-art-blob is-magenta" />
            <span className="admin-art-blob is-sun" />
          </div>
          <div className="admin-art-spotlight" aria-hidden="true" />
          {artRipple && (
            <span
              key={artRipple.id}
              className="admin-art-ripple"
              aria-hidden="true"
              style={{ left: `${artRipple.x}px`, top: `${artRipple.y}px` } as CSSProperties}
              onAnimationEnd={() => setArtRipple(current => (current?.id === artRipple.id ? null : current))}
            />
          )}
          <AdminClock dial pulseKey={pulseKey} />
        </div>
        <div className="admin-login-card">
          <Asset name="home-logo-wordmark" alt="松屿 SONG ISLE" className="admin-shell-logo" eager />
          {!mfaRequired && <h1>后台登录</h1>}
          {!isConfigured && (
            <div className="admin-alert admin-alert-info" role="alert">
              <AlertCircle size={18} />登录服务尚未配置
            </div>
          )}
          <AdminFeedback feedback={activeFeedback} />
          {mfaRequired ? <AdminMfaForm key={session?.user.id} /> : (
            <form onSubmit={handleSubmit}>
              <div className="admin-form-group">
                <label className="admin-label" htmlFor="email">管理员邮箱</label>
                <div className="admin-login-field">
                  <Mail size={18} aria-hidden="true" />
                  <input id="email" type="email" className="admin-input" autoComplete="username"
                    value={email} onChange={event => setEmail(event.target.value)} disabled={loading} required autoFocus />
                </div>
              </div>
              <div className="admin-form-group">
                <label className="admin-label" htmlFor="password">密码</label>
                <div className="admin-login-field admin-password-field">
                  <LockKeyhole size={18} aria-hidden="true" />
                  <input id="password" type={showPassword ? 'text' : 'password'} className="admin-input"
                    autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)}
                    disabled={loading} required />
                  <button type="button" aria-label={showPassword ? '隐藏密码' : '显示密码'}
                    onClick={() => setShowPassword(visible => !visible)} disabled={loading}>
                    <span key={showPassword ? 'hide' : 'show'} className="admin-eye-icon">
                      {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                    </span>
                  </button>
                </div>
              </div>
              <button type="submit" className="admin-btn admin-btn-primary" disabled={loading || !isConfigured}>
                {loading ? <><span className="admin-spinner" />正在登录…</> : <>进入后台<ArrowRight size={18} /></>}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
