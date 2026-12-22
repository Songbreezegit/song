import { Suspense, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { LogOut, ExternalLink, Menu, X, ArrowUpRight, CalendarDays } from 'lucide-react';
import { Asset } from '../../components/Asset';
import { useAdminAuth } from '../auth/useAdminAuth';
import { adminRoutes, ADMIN_LOGIN } from '../routes';
import { useAdminAction } from '../hooks/useAdminAction';
import { AdminFeedback } from './AdminFeedback';
import { AdminErrorBoundary } from './AdminErrorBoundary';
import { AdminLoading } from './AdminLoading';
import { AdminClock } from './AdminClock';
import { AdminDotWaveCanvas } from './AdminDotWaveCanvas';
import { AdminThemeToggle } from './AdminThemeToggle';

export function AdminLayout() {
  const { user, logout, idleRemaining } = useAdminAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const backgroundHost = useRef<HTMLDivElement>(null);
  const sidebar = useRef<HTMLElement>(null);
  const wasMobileNavOpen = useRef(false);
  const { run, pendingKey, feedback } = useAdminAction('退出登录失败，请重试。');
  const handleLogout = () => run('logout', logout, { onSuccess: () => navigate(ADMIN_LOGIN, { replace: true }) });
  const closeMenu = () => setMobileNavOpen(false);
  const navigation = <nav className="admin-nav" aria-label="后台导航">
    {adminRoutes.map(({ path, navigation }) => {
      if (!navigation) return null;
      const { icon: Icon, label } = navigation;
      return <NavLink key={path} to={`/admin/${path}`} onClick={closeMenu} className="admin-nav-item">
        <Icon size={17} aria-hidden="true" />{label}
      </NavLink>;
    })}
  </nav>;
  const actions = <div className="admin-account-actions">
    <a href="/" target="_blank" rel="noreferrer" title="查看前台网站" aria-label="查看前台网站">
      <ExternalLink size={18} /><span>查看前台网站</span>
    </a>
    <button type="button" onClick={handleLogout} disabled={Boolean(pendingKey)} title="退出登录" aria-label="退出登录">
      <LogOut size={18} /><span>退出登录</span>
    </button>
  </div>;

  useEffect(() => {
    if (!mobileNavOpen) {
      if (wasMobileNavOpen.current && window.matchMedia('(max-width: 900px)').matches) menuButton.current?.focus();
      wasMobileNavOpen.current = false;
      return;
    }
    wasMobileNavOpen.current = true;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    sidebar.current?.querySelector<HTMLElement>('a')?.focus();
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileNavOpen(false);
      if (event.key !== 'Tab') return;
      const elements = [...(sidebar.current?.querySelectorAll<HTMLElement>('a, button:not(:disabled)') || [])]
        .filter(element => element.getClientRects().length > 0);
      const first = elements[0];
      const last = elements.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', handleKey);
    const desktop = window.matchMedia('(min-width: 901px)');
    const onDesktop = () => { if (desktop.matches) setMobileNavOpen(false); };
    desktop.addEventListener('change', onDesktop);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKey);
      desktop.removeEventListener('change', onDesktop);
    };
  }, [mobileNavOpen]);

  return <div className="admin-body admin-console" ref={backgroundHost}>
    <AdminDotWaveCanvas hostRef={backgroundHost} workspace />
    <a className="admin-skip-link" href="#admin-content">跳到主要内容</a>
    <div className="admin-layout">
      <header className="admin-topbar" inert={mobileNavOpen ? true : undefined}>
        <div className="admin-topbar-left">
          <button ref={menuButton} type="button" className="admin-btn admin-btn-secondary admin-btn-sm mobile-menu-toggle"
            onClick={() => setMobileNavOpen(true)} aria-label="切换菜单" aria-expanded={mobileNavOpen} aria-controls="admin-sidebar"><Menu size={18} /></button>
          <Link to="/admin/dashboard" className="admin-shell-brand" aria-label="SONG ISLE 后台主页">
            <Asset name="home-logo-wordmark" className="admin-shell-logo" eager />
          </Link>
        </div>
        <div className="admin-topbar-right">
          <AdminThemeToggle />
          {actions}
          <span className="admin-user-avatar" aria-label={user?.email || '管理员'} title={user?.email || '管理员'}>{(user?.email || 'S').slice(0, 1).toUpperCase()}</span>
        </div>
      </header>
      <div className="admin-workspace">
        {mobileNavOpen && <button type="button" className="admin-sidebar-backdrop" onClick={closeMenu} aria-label="关闭导航遮罩" />}
        <aside ref={sidebar} id="admin-sidebar" className={`admin-sidebar ${mobileNavOpen ? 'open' : ''}`}>
          <div className="admin-sidebar-brand">
            <NavLink to="/admin/dashboard" aria-label="SONG ISLE 后台主页" onClick={closeMenu}><Asset name="home-logo-wordmark" className="admin-shell-logo" eager /></NavLink>
            <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm mobile-menu-toggle" onClick={closeMenu} aria-label="关闭菜单"><X size={16} /></button>
          </div>
          {navigation}
          <Link to="/admin/distribution/calendar" className="admin-calendar-link" aria-label="打开发布日历" onClick={closeMenu}>
            <span><CalendarDays size={17} />发布日历<ArrowUpRight size={17} /></span>
            <AdminClock />
          </Link>
          {actions}
        </aside>
        <div className="admin-main" inert={mobileNavOpen ? true : undefined}>
          <main id="admin-content" className="admin-content" tabIndex={-1}>
            {idleRemaining !== null && <div className="admin-alert admin-alert-info" role="alert">将在 {Math.ceil(idleRemaining / 1000)} 秒后因闲置退出。请及时保存未提交的内容；继续操作可延长会话。</div>}
            <AdminFeedback feedback={feedback} />
            <AdminErrorBoundary key={location.pathname}><Suspense fallback={<AdminLoading />}><Outlet /></Suspense></AdminErrorBoundary>
          </main>
        </div>
      </div>
    </div>
  </div>;
}
