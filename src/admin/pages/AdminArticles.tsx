import { Clock, FileText, Upload } from 'lucide-react';
import { Link } from 'react-router-dom';
import { fetchAllArticles, deleteArticle, updateArticleStatus } from '../../services/articleService';
import type { ArticleRecord } from '../../types/database';
import { useContentCollection } from '../hooks/useContentCollection';
import { ContentCollection } from '../components/ContentCollection';
import { TranslationBadges } from '../components/TranslationBadges';

const config = { label: '文章', load: fetchAllArticles, remove: deleteArticle, updateStatus: updateArticleStatus };

export function AdminArticles() {
  const collection = useContentCollection<ArticleRecord>(config);
  return (
    <ContentCollection
      label="文章"
      description="管理技术记录与思考随笔，支持中英日三语正文与结构化内容包导入。"
      icon={FileText}
      basePath="/admin/articles"
      records={collection.data}
      loading={collection.loading}
      error={collection.error}
      feedback={collection.feedback}
      pendingKey={collection.pendingKey}
      onReload={collection.reload}
      onStatusChange={collection.changeStatus}
      onDelete={collection.remove}
      extraActions={
        <Link to="/admin/import?kind=article" className="admin-btn admin-btn-secondary">
          <Upload size={15} />导入内容包
        </Link>
      }
      getCategory={article => article.category_slug}
      getSearchText={article => [
        article.title,
        article.subtitle,
        article.slug,
        article.category,
        article.excerpt,
        article.translations?.en?.title,
        article.translations?.en?.excerpt,
        article.translations?.ja?.title,
        article.translations?.ja?.excerpt,
        ...(article.tags || []),
      ].filter(Boolean).join(' ')}
      renderLeading={() => <span className="admin-content-thumb admin-content-thumb-placeholder"><FileText size={20} aria-hidden="true" /></span>}
      detailColumn={{
        label: '文章与语言',
        render: article => (
          <div className="admin-content-meta">
            <span>{article.date || '未设置日期'}</span>
            <span className="admin-content-reading"><Clock size={12} aria-hidden="true" />{article.read_time || '未设置时长'}</span>
            <TranslationBadges kind="article" record={article} />
          </div>
        ),
      }}
    />
  );
}
