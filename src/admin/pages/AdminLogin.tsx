import { useState, type FormEvent } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { AlertCircle, ArrowLeft, ArrowRight, Eye, EyeOff, Mail, LockKeyhole } from 'lucide-react';
import { Asset } from '../../components/Asset';
import { useAdminAuth } from '../auth/useAdminAuth';
import { getAdminReturnPath } from '../routes';
import { useAdminAction } from '../hooks/useAdminAction';
import { AdminLoading } from '../components/AdminLoading';
import { AdminFeedback } from '../components/AdminFeedback';
import { AdminClock } from '../components/AdminClock';
import { AdminMfaForm } from '../auth/AdminMfaForm';
import { AdminThemeToggle } from '../components/AdminThemeToggle';

export function AdminLogin() {
  const { login, isConfigured, isAdmin, mfaRequired, session, authError, loading: authLoading } = useAdminAuth();
  const location = useLocation();
  const from = getAdminReturnPath((location.state as { from?: unknown } | null)?.from);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const { run, pendingKey, feedback, setFeedback } = useAdminAction('登录失败，请检查账号密码');
  const loading = Boolean(pendingKey);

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

  return (
    <div className="admin-body admin-login">
      <header className="admin-login-bar">
        <a href="/" className="admin-login-home"><ArrowLeft size={18} />返回主页</a>
        <AdminThemeToggle />
      </header>
      <main className="admin-login-wrapper">
        <div className="admin-login-art"><AdminClock dial /></div>
        <div className="admin-login-card">
          <Asset name="home-logo-wordmark" alt="松屿 SONG ISLE" className="admin-shell-logo" eager />
          {!mfaRequired && <h1>后台登录</h1>}
          {!isConfigured && (
            <div className="admin-alert admin-alert-info" role="alert">
              <AlertCircle size={18} />登录服务尚未配置
            </div>
          )}
          <AdminFeedback feedback={feedback || (authError ? { type: 'error', message: authError } : null)} />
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
                    {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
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
