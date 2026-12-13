import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Search } from 'lucide-react';
import type { AdminAnalyticsData, AnalyticsContentItem, AnalyticsDailyPoint } from '../../services/analyticsService';
import { contentStatusLabels } from '../lib/collection';
import { DotNumber } from './DotNumber';
import { ContentStatusBadge } from './ContentStatusBadge';

const formatMetric = (value: number) => value.toLocaleString('zh-CN');
type EnabledAnalytics = Extract<AdminAnalyticsData, { enabled: true }>;

function ClickMetric({ data, pending, type }: {
  data: EnabledAnalytics | null; pending: boolean; type: 'article' | 'project';
}) {
  const isArticle = type === 'article';
  const field = isArticle ? 'articleClicks' : 'projectClicks';
  const values = data?.daily.map(point => point[field]) ?? [];
  const max = Math.max(1, ...values);
  const total = data && (isArticle ? data.totalArticleClicks : data.totalProjectClicks);
  return <section className={`admin-click-metric is-${type}`}>
    <h2>{isArticle ? '文章点击' : '项目点击'}</h2>
    <strong data-testid={`${type}-clicks`}>{data ? <DotNumber value={formatMetric(data[field])} /> : pending ? '…' : '—'}</strong>
    {total !== null && <span>累计 {formatMetric(total)}</span>}
    <svg viewBox="0 0 300 46" preserveAspectRatio="none" aria-hidden="true">
      {values.map((count, i) => {
        const x = (i + .5) * 300 / values.length;
        return <line key={i} x1={x} x2={x} y1="44" y2={44 - 40 * count / max} opacity={count ? 1 : .32} />;
      })}
    </svg>
  </section>;
}

export function AnalyticsMetrics({ data, pending, days, onDays }: {
  data: EnabledAnalytics | null; pending: boolean; days: number; onDays: (value: number) => void;
}) {
  const metrics = [
    { key: 'period-views', label: '网站浏览', count: data?.periodViews },
    { key: 'today-views', label: '今日浏览', count: data?.todayViews },
    { key: 'total-views', label: '累计浏览', count: data?.totalViews },
  ];
  const daily = data?.daily ?? [];
  const max = Math.max(1, ...daily.map(point => point.pageViews));
  const dateLabel = (point?: AnalyticsDailyPoint) => point?.date.slice(5).replace('-', '/');

  return <>
    <div className="admin-views">
      <dl className="admin-analytics-overview">
        {metrics.map(({ key, label, count }) => <div className="admin-analytics-metric" key={key}>
          <dt>{label}</dt>
          <dd data-testid={key}>{pending ? '…' : count === undefined ? '—' : <DotNumber value={formatMetric(count)} />}</dd>
        </div>)}
      </dl>
      <div className="admin-period">
        <span>{dateLabel(daily[0])}</span>
        <div className="admin-period-dots" aria-hidden="true">
          {daily.map(point => <i key={point.date} style={{ opacity: .16 + .84 * point.pageViews / max }} />)}
        </div>
        <select className="admin-select admin-analytics-range" aria-label="统计时段" value={days} onChange={event => onDays(Number(event.target.value))}>
          {[7, 30, 90].map(range => <option key={range} value={range}>最近 {range} 天</option>)}
        </select>
        <span>{dateLabel(daily.at(-1))}</span>
      </div>
    </div>
    <ClickMetric data={data} pending={pending} type="article" />
    <ClickMetric data={data} pending={pending} type="project" />
  </>;
}

function chartPath(points: AnalyticsDailyPoint[], field: 'pageViews' | 'articleClicks' | 'projectClicks', max: number) {
  return points.map((point, index) => `${index ? 'L' : 'M'}${(44 + index / Math.max(1, points.length - 1) * 612).toFixed(1)},${(214 - point[field] / max * 176).toFixed(1)}`).join(' ');
}

export function AnalyticsTrend({ daily }: { daily: AnalyticsDailyPoint[] }) {
  const rawMax = Math.max(1, ...daily.map(point => Math.max(point.pageViews, point.articleClicks, point.projectClicks)));
  const max = Math.max(4, Math.ceil(rawMax / 4) * 4);
  const ticks = daily.filter((_, index) => index === 0 || index === Math.floor((daily.length - 1) / 2) || index === daily.length - 1);
  const hasActivity = daily.some(point => point.pageViews + point.articleClicks + point.projectClicks > 0);
  const series = [{ key: 'pageViews', label: '网站浏览', className: 'is-views' }, { key: 'articleClicks', label: '文章点击', className: 'is-articles' }, { key: 'projectClicks', label: '项目点击', className: 'is-projects' }] as const;
  return <section className="admin-card admin-analytics-trend" aria-label="访问趋势">
    <div className="admin-card-header"><h2 className="admin-card-title">访问趋势</h2><div className="admin-chart-legend">{series.map(item => <span key={item.key} className={item.className}><i />{item.label}</span>)}</div></div>
    <svg className="admin-analytics-chart" viewBox="0 0 680 256" role="img" aria-label={hasActivity ? '每日网站浏览、文章点击和项目点击的折线图，详细数值见下方每日数据' : '当前时段还没有访问记录'}>
      {[0, 1, 2, 3, 4].map(index => <g key={index}><line x1="44" x2="656" y1={214 - index * 44} y2={214 - index * 44} className="admin-chart-grid" /><text x="34" y={218 - index * 44} textAnchor="end" className="admin-chart-tick">{formatMetric(max * index / 4)}</text></g>)}
      {series.map(item => <path key={item.key} d={chartPath(daily, item.key, max)} className={`admin-chart-line ${item.className}`} />)}
      {ticks.map(point => <text key={point.date} x={44 + daily.indexOf(point) / Math.max(1, daily.length - 1) * 612} y="244" textAnchor="middle" className="admin-chart-tick">{point.date.slice(5).replace('-', '/')}</text>)}
    </svg>
    {!hasActivity && <p className="admin-analytics-empty-note">暂无访问记录</p>}
    <details className="admin-analytics-daily"><summary>查看每日数据</summary><div className="admin-table-container"><table className="admin-table"><caption className="admin-visually-hidden">按北京时间统计的每日访问量</caption><thead><tr><th scope="col">日期</th><th scope="col">网站浏览</th><th scope="col">文章点击</th><th scope="col">项目点击</th></tr></thead><tbody>{daily.map(point => <tr key={point.date}><td>{point.date}</td><td>{formatMetric(point.pageViews)}</td><td>{formatMetric(point.articleClicks)}</td><td>{formatMetric(point.projectClicks)}</td></tr>)}</tbody></table></div></details>
  </section>;
}

export function AnalyticsDistribution({ articles, projects }: { articles: number; projects: number }) {
  const total = articles + projects;
  const totalLabel = formatMetric(total);
  const articleRatio = total ? articles / total * 100 : 0;
  return <section className="admin-card admin-analytics-distribution"><div className="admin-card-header"><h2 className="admin-card-title">内容点击分布</h2></div>
    <div className="admin-analytics-donut" role="img" aria-label={total ? `共 ${totalLabel} 次，文章 ${formatMetric(articles)} 次，项目 ${formatMetric(projects)} 次` : '当前时段还没有内容点击'}>
      <svg viewBox="0 0 160 160" aria-hidden="true">
        <circle cx="80" cy="80" r="58" className="admin-donut-base" />
        {total > 0 && <g transform="rotate(-90 80 80)">
          <circle cx="80" cy="80" r="58" pathLength="100" className="admin-donut-projects" />
          <circle cx="80" cy="80" r="58" pathLength="100" strokeDasharray={`${articleRatio} 100`} className="admin-donut-articles" />
        </g>}
        <text x="80" y="80" textAnchor="middle" dominantBaseline="central" fontSize={Math.min(24, 130 / totalLabel.length)}>{totalLabel}</text>
      </svg>
    </div>
    <div className="admin-analytics-distribution-values"><div className="is-articles"><span><i />文章</span><strong>{formatMetric(articles)}</strong></div><div className="is-projects"><span><i />项目</span><strong>{formatMetric(projects)}</strong></div></div>
  </section>;
}

export function AnalyticsContentTable({ articles, projects, days }: { articles: AnalyticsContentItem[]; projects: AnalyticsContentItem[]; days: number }) {
  const [query, setQuery] = useState('');
  const [type, setType] = useState('all');
  const [page, setPage] = useState(1);
  const rows = [ ...articles.map(item => ({ ...item, type: 'article' as const })), ...projects.map(item => ({ ...item, type: 'project' as const })) ]
    .filter(item => (type === 'all' || item.type === type) && `${item.title} ${item.slug}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
    .sort((a, b) => b.clicks - a.clicks || b.totalClicks - a.totalClicks || a.title.localeCompare(b.title, 'zh-CN'));
  const totalPages = Math.max(1, Math.ceil(rows.length / 10));
  const currentPage = Math.min(page, totalPages);
  const visibleRows = rows.slice((currentPage - 1) * 10, currentPage * 10);
  return <section className="admin-card admin-analytics-content" aria-label="每篇内容点击量">
    <div className="admin-card-header"><h2 className="admin-card-title">内容点击排行</h2><div className="admin-analytics-content-controls"><label className="admin-search-field"><Search size={16} /><input className="admin-input" aria-label="搜索统计内容" placeholder="搜索标题或链接名" value={query} onChange={event => { setQuery(event.target.value); setPage(1); }} /></label><select className="admin-select" aria-label="统计内容类型" value={type} onChange={event => { setType(event.target.value); setPage(1); }}><option value="all">全部内容</option><option value="article">文章</option><option value="project">项目</option></select></div></div>
    <div className="admin-table-container"><table className="admin-table"><caption className="admin-visually-hidden">每篇文章和项目的时段点击量与累计点击量</caption><thead><tr><th scope="col">内容</th><th scope="col">类型</th><th scope="col">状态</th><th scope="col" aria-sort="descending">{days} 天</th><th scope="col">累计</th><th scope="col"><span className="admin-visually-hidden">操作</span></th></tr></thead><tbody>{visibleRows.map(item => <tr key={`${item.type}-${item.id}`}><td><Link className="admin-analytics-content-title" to={`/admin/${item.type === 'article' ? 'articles' : 'projects'}/${item.id}`}>{item.title || '未命名内容'}</Link><span className="admin-analytics-mobile-meta">{item.type === 'article' ? '文章' : '项目'} · {contentStatusLabels[item.status]}</span><span className="admin-analytics-content-slug">{item.slug}</span></td><td>{item.type === 'article' ? '文章' : '项目'}</td><td><ContentStatusBadge status={item.status} /></td><td className="admin-analytics-count">{formatMetric(item.clicks)}</td><td>{formatMetric(item.totalClicks)}</td><td><Link className="admin-btn admin-btn-secondary admin-btn-sm" aria-label={`编辑${item.title}`} to={`/admin/${item.type === 'article' ? 'articles' : 'projects'}/${item.id}`}><ArrowUpRight size={15} /></Link></td></tr>)}</tbody></table>{rows.length === 0 && <div className="admin-empty-state"><p>{query || type !== 'all' ? '没有匹配的内容' : '暂无内容'}</p></div>}</div>
    {rows.length > 0 && <div className="admin-analytics-pagination"><span>共 {rows.length} 篇 · 第 {currentPage} / {totalPages} 页</span><div><button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>上一页</button><button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" disabled={currentPage === totalPages} onClick={() => setPage(currentPage + 1)}>下一页</button></div></div>}
  </section>;
}
