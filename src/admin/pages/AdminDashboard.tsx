import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock, FileEdit, FileText, FolderGit2, Plus, RefreshCw, ChartNoAxesCombined } from 'lucide-react';
import { fetchAdminDashboard, type AdminDashboardData } from '../../services/adminService';
import { fetchAdminAnalytics, type AdminAnalyticsData } from '../../services/analyticsService';
import { useAdminQuery } from '../hooks/useAdminQuery';
import { AdminQueryError } from '../components/AdminQueryError';
import { AdminPageHeader } from '../components/AdminPageHeader';
import { ContentStatusBadge } from '../components/ContentStatusBadge';
import { AnalyticsMetrics, AnalyticsTrend, AnalyticsDistribution, AnalyticsContentTable } from '../components/AdminAnalytics';

const emptyDashboard: AdminDashboardData = { projects: { total: 0, published: 0, draft: 0 }, articles: { total: 0, published: 0, draft: 0 }, recentItems: [] };
const emptyAnalytics: AdminAnalyticsData = { enabled: false, reason: 'migration_required' };

export function AdminDashboard() {
  const [days, setDays] = useState(30);
  const content = useAdminQuery(fetchAdminDashboard, emptyDashboard, '内容概览加载失败，请重试。');
  const loadAnalytics = useCallback(() => fetchAdminAnalytics(days), [days]);
  const analytics = useAdminQuery(loadAnalytics, emptyAnalytics, '访问统计加载失败，请重试。');
  const rangePending = analytics.data.enabled && analytics.data.days !== days;
  const stats = !analytics.loading && !rangePending && !analytics.error && analytics.data.enabled ? analytics.data : null;
  const refresh = () => { void content.reload(); void analytics.reload(); };
  const contentCount = (count: number) => content.loading ? '…' : content.error ? '—' : count;

  return <div className="admin-dashboard">
    <AdminPageHeader title="网站仪表盘" actions={<>
      <select className="admin-select admin-analytics-range" aria-label="统计时段" value={days} onChange={event => setDays(Number(event.target.value))}>
        {[7, 30, 90].map(range => <option key={range} value={range}>最近 {range} 天</option>)}
      </select>
      <button type="button" onClick={refresh} disabled={content.loading || analytics.loading} className="admin-btn admin-btn-secondary" aria-label="刷新仪表盘"><RefreshCw size={16} />刷新</button>
      <Link to="/admin/articles?status=draft" className="admin-btn admin-btn-primary"><FileEdit size={16} />继续草稿</Link>
    </>} />
    <AdminQueryError error={content.error} onRetry={content.reload} />
    <AdminQueryError error={analytics.error} onRetry={analytics.reload} />
    <div className="admin-analytics-grid">
      <AnalyticsMetrics data={stats} pending={analytics.loading || (rangePending && !analytics.error)} />
      <section className="admin-analytics-inventory" aria-label="内容概况">
        {[{ label: '项目', key: 'projects' as const }, { label: '文章', key: 'articles' as const }].map(({ label, key }) =>
          <div key={key} className={`admin-card admin-inventory-tile is-${key}`}>
            <Link to={`/admin/${key}`} className="admin-inventory-link">
              <span>{label}总数</span>
              <strong className="admin-stat-value">{contentCount(content.data[key].total)}</strong>
              {!content.error && !content.loading && <span>{content.data[key].published} 已发布 · {content.data[key].draft} 草稿</span>}
            </Link>
            <Link to={`/admin/${key}/new`} className="admin-inventory-add" aria-label={`新建${label}`} title={`新建${label}`}><Plus size={18} /></Link>
          </div>)}
      </section>
      {stats ? <AnalyticsDistribution articles={stats.articleClicks} projects={stats.projectClicks} /> :
        <section className="admin-card admin-analytics-setup" role="status">
          {(analytics.loading || rangePending) && !analytics.error ? <><div className="admin-spinner" />正在加载访问统计...</> :
            <><ChartNoAxesCombined size={28} /><h2 className="admin-card-title">{analytics.error ? '暂无统计数据' : '访问统计尚未启用'}</h2></>}
        </section>}
    </div>
    <div className={stats ? 'admin-dashboard-content' : ''}>
      {stats && <AnalyticsTrend daily={stats.daily} />}
      <section className="admin-card admin-recent-card">
        <div className="admin-card-header">
          <h2 className="admin-card-title">最近更新</h2>
          <Link to="/admin/projects" className="admin-btn admin-btn-secondary admin-btn-sm">管理内容<ArrowRight size={14} /></Link>
        </div>
        {content.loading ? <div className="admin-loading-content"><div className="admin-spinner" />正在加载内容...</div>
          : content.error ? null
          : content.data.recentItems.length === 0 ? <div className="admin-empty-state">
            <div className="admin-empty-icon"><FileEdit size={26} /></div>
            <h3>暂无内容</h3>
            <Link to="/admin/articles/new" className="admin-btn admin-btn-secondary"><Plus size={15} />开始写文章</Link>
          </div>
          : <div className="admin-recent-list">
            {content.data.recentItems.map(item => <Link className="admin-recent-item" key={`${item.type}-${item.id}`}
              to={`/admin/${item.type === 'project' ? 'projects' : 'articles'}/${item.id}`} title={item.title || '未命名内容'}>
              <span className={`admin-content-icon ${item.type === 'article' ? 'is-article' : ''}`}>
                {item.type === 'project' ? <FolderGit2 size={17} /> : <FileText size={17} />}
              </span>
              <span className="admin-recent-copy">
                <strong>{item.title || '未命名内容'}</strong>
                <span>{item.type === 'project' ? '项目' : '文章'}<span aria-hidden="true"> · </span><Clock size={12} />{new Date(item.updated_at).toLocaleDateString('zh-CN')}</span>
              </span>
              <ContentStatusBadge status={item.status} />
            </Link>)}
          </div>}
      </section>
    </div>
    {stats && <AnalyticsContentTable key={days} articles={stats.articles} projects={stats.projects} days={days} />}
  </div>;
}
