import type { FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Save, CheckCircle, Plus, Eye } from 'lucide-react';
import type { Article } from '../../data/portfolioData';
import { CONTENT_LANGUAGE_INFO } from '../../lib/contentI18n';
import { AdminFeedback } from '../components/AdminFeedback';
import { AdminLoading } from '../components/AdminLoading';
import { AdminQueryError } from '../components/AdminQueryError';
import { AdminEditorHeader, AdminEditorNavigation } from '../components/AdminEditorChrome';
import { AdminEditorPublishPanel } from '../components/AdminEditorPublishPanel';
import { MultilingualTabs } from '../components/MultilingualTabs';
import { ContentPreviewModal } from '../components/ContentPreviewModal';
import { getEditorSubmitStatus } from '../lib/editor';
import { articleCategories } from '../features/articles/articleForm';
import { useArticleEditor } from '../features/articles/useArticleEditor';
import { ArticleSectionsEditor } from '../features/articles/ArticleSectionsEditor';

const sections = [
  { id: 'article-basics', label: '共享信息' },
  { id: 'article-i18n', label: '多语言内容' },
  { id: 'article-summary', label: '摘要与导语' },
  { id: 'article-sections', label: '正文小节' },
  { id: 'article-publishing', label: '发布设置' },
];

export function AdminArticleEditor() {
  const { id } = useParams<{ id: string }>();
  return <ArticleEditor key={id || 'new'} id={id} />;
}

function ArticleEditor({ id }: { id?: string }) {
  const editor = useArticleEditor(id);
  const {
    draft,
    setField,
    activeLang,
    setActiveLang,
    activeFields,
    setActiveLangField,
    setActiveContent,
    languageStates,
    publishReport,
    previewOpen,
    setPreviewOpen,
    previewLang,
    setPreviewLang,
    openPreview,
    isNew,
    loading,
    saving,
    loadFailed,
    loadError,
    reload,
    feedback,
    handleSubmit,
    handleAutoSlug,
    returnTo,
    newTagInput,
    setNewTagInput,
    handleAddTag,
    handleRemoveTag,
    handleCopyStructureFromZh,
  } = editor;

  if (loading) return <AdminLoading message="正在加载文章数据..." />;
  if (loadError) {
    return (
      <>
        <Link to={returnTo} className="admin-btn admin-btn-secondary">返回列表</Link>
        <AdminQueryError error={loadError} onRetry={reload} />
      </>
    );
  }

  const disabled = saving || loadFailed;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void handleSubmit(getEditorSubmitStatus(event));
  };

  const isZh = activeLang === 'zh';
  const idPrefix = isZh ? 'article' : `article-${activeLang}`;
  const langLabel = CONTENT_LANGUAGE_INFO[activeLang].nativeLabel;

  return (
    <div className="admin-editor-workspace">
      <AdminEditorHeader
        title={isNew ? '新建文章' : draft.title || '编辑文章'}
        description="Slug、日期与分类标识共享维护；中文、English、日本語在各自选项卡独立编写。"
        backTo={returnTo}
        isDirty={editor.isDirty}
        saving={saving}
        lastSavedAt={editor.lastSavedAt}
        actions={
          <>
            {/* Enter in a single-line field must save the selected status, never default to the explicit draft action. */}
            <button type="submit" form="article-editor-form" className="admin-visually-hidden" tabIndex={-1} aria-hidden="true" disabled={disabled}>保存当前发布状态</button>
            <button type="button" className="admin-btn admin-btn-secondary" onClick={() => openPreview(activeLang)}>
              <Eye size={15} />预览效果
            </button>
            <button type="submit" form="article-editor-form" name="save-status" value="draft" className="admin-btn admin-btn-secondary" disabled={disabled}><Save size={15} />存为草稿</button>
            <button type="submit" form="article-editor-form" name="save-status" value="published" className="admin-btn admin-btn-primary" disabled={disabled}><CheckCircle size={15} />保存并发布</button>
          </>
        }
      />
      <AdminFeedback feedback={feedback} />
      <AdminEditorNavigation sections={sections} />

      <form id="article-editor-form" noValidate onSubmit={submit}>
        <fieldset className="admin-editor-fields" disabled={saving}>
          <div className="admin-editor-layout">
            <div className="admin-editor-main">
              <section className="admin-card admin-editor-section" id="article-basics">
                <div className="admin-card-header">
                  <h3 className="admin-card-title">共享基础配置（全语言共用，维护一次）</h3>
                  <span className="admin-label-desc">Slug 与分类分组</span>
                </div>
                <div className="admin-grid-2">
                  <div className="admin-form-group">
                    <label className="admin-label" htmlFor="article-slug">网址标识 (URL Slug) *</label>
                    <div className="admin-editor-inline">
                      <input
                        id="article-slug"
                        type="text"
                        className="admin-input"
                        placeholder="例如：think-before-code"
                        value={draft.slug}
                        onChange={event => setField('slug', event.target.value)}
                        aria-describedby="article-slug-help"
                      />
                      <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" onClick={handleAutoSlug} title="根据中文标题生成">自动生成</button>
                    </div>
                    <p className="admin-label-desc" id="article-slug-help">文章链接中的唯一名称。切换语言不会改变 Slug。</p>
                  </div>
                  <div className="admin-form-group">
                    <label className="admin-label" htmlFor="article-cat-slug">分类分组标识</label>
                    <select id="article-cat-slug" className="admin-select" value={draft.category_slug} onChange={event => setField('category_slug', event.target.value as Article['categorySlug'])}>
                      {articleCategories.map(category => <option key={category.value} value={category.value}>{category.label}</option>)}
                    </select>
                  </div>
                </div>
              </section>

              <section className="admin-card admin-editor-section" id="article-i18n">
                <div className="admin-card-header">
                  <h3 className="admin-card-title">多语言标题与标签</h3>
                  <span className="admin-label-desc">切换语言选项卡仅编辑对应语言</span>
                </div>

                <MultilingualTabs
                  activeLang={activeLang}
                  onSelectLang={setActiveLang}
                  states={languageStates}
                  onOpenPreview={openPreview}
                  panelIdPrefix="article-i18n"
                />

                <div
                  role="tabpanel"
                  id={`article-i18n-panel-${activeLang}`}
                  aria-labelledby={`article-i18n-tab-${activeLang}`}
                >
                  <div className="admin-form-group">
                    <label className="admin-label" htmlFor={`${idPrefix}-title`}>文章标题 ({langLabel}) {isZh ? '*' : ''}</label>
                    <input
                      id={`${idPrefix}-title`}
                      type="text"
                      className="admin-input"
                      placeholder={isZh ? '例如：做产品之前先想清楚问题' : `输入 ${langLabel} 文章标题...`}
                      value={activeFields.title}
                      onChange={event => setActiveLangField('title', event.target.value)}
                    />
                    {!isZh && draft.title && <p className="admin-i18n-ref">中文参考：{draft.title}</p>}
                  </div>
                  <div className="admin-grid-2">
                    <div className="admin-form-group">
                      <label className="admin-label" htmlFor={`${idPrefix}-subtitle`}>副标题 ({langLabel})</label>
                      <input
                        id={`${idPrefix}-subtitle`}
                        type="text"
                        className="admin-input"
                        placeholder={isZh ? '补充标题，让读者知道文章讨论什么' : `输入 ${langLabel} 副标题...`}
                        value={activeFields.subtitle}
                        onChange={event => setActiveLangField('subtitle', event.target.value)}
                      />
                      {!isZh && draft.subtitle && <p className="admin-i18n-ref">中文参考：{draft.subtitle}</p>}
                    </div>
                    <div className="admin-form-group">
                      <label className="admin-label" htmlFor={`${idPrefix}-category`}>分类显示名称 ({langLabel})</label>
                      <input
                        id={`${idPrefix}-category`}
                        type="text"
                        className="admin-input"
                        placeholder={isZh ? '例如：思考 / 前端 / 安全' : `输入 ${langLabel} 分类名称...`}
                        value={activeFields.category}
                        onChange={event => setActiveLangField('category', event.target.value)}
                      />
                      {!isZh && draft.category && <p className="admin-i18n-ref">中文参考：{draft.category}</p>}
                    </div>
                  </div>
                  <div className="admin-form-group">
                    <label className="admin-label" htmlFor={`${idPrefix}-tags`}>标签 ({langLabel})</label>
                    <div className="admin-editor-inline">
                      <input
                        id={`${idPrefix}-tags`}
                        type="text"
                        className="admin-input"
                        placeholder={`输入 ${langLabel} 标签名，按回车添加`}
                        value={newTagInput}
                        onChange={event => setNewTagInput(event.target.value)}
                        onKeyDown={event => {
                          if (event.key === 'Enter') {
                            event.preventDefault();
                            handleAddTag();
                          }
                        }}
                      />
                      <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" onClick={handleAddTag} disabled={!newTagInput.trim()}>
                        <Plus size={14} />添加标签
                      </button>
                    </div>
                    <div className="admin-editor-tag-list">
                      {activeFields.tags.map((tag, index) => (
                        <span key={index} className="admin-tag-pill">
                          #{tag}
                          <button type="button" className="admin-tag-remove" aria-label={`移除标签 ${tag}`} onClick={() => handleRemoveTag(index)}>×</button>
                        </span>
                      ))}
                      {!activeFields.tags.length && <span className="admin-label-desc">尚未添加{langLabel}标签</span>}
                    </div>
                  </div>
                </div>
              </section>

              <section className="admin-card admin-editor-section" id="article-summary">
                <div className="admin-card-header">
                  <h3 className="admin-card-title">摘要与导语 · {langLabel}</h3>
                </div>
                <div className="admin-form-group">
                  <label className="admin-label" htmlFor={`${idPrefix}-excerpt`}>卡片摘要 (Excerpt)</label>
                  <textarea
                    id={`${idPrefix}-excerpt`}
                    className="admin-textarea"
                    placeholder={isZh ? '在文章列表展示的一两句话，帮助读者决定是否继续阅读' : `输入 ${langLabel} 卡片摘要...`}
                    value={activeFields.excerpt}
                    onChange={event => setActiveLangField('excerpt', event.target.value)}
                    rows={3}
                  />
                  <p className="admin-label-desc">{activeFields.excerpt.length} 字 · 显示在文章卡片</p>
                  {!isZh && draft.excerpt && <p className="admin-i18n-ref">中文参考：{draft.excerpt}</p>}
                </div>
                <div className="admin-form-group">
                  <label className="admin-label" htmlFor={`${idPrefix}-lead`}>全文导语 (Lead Paragraph)</label>
                  <textarea
                    id={`${idPrefix}-lead`}
                    className="admin-textarea"
                    placeholder={isZh ? '正文开头的重点引导段落' : `输入 ${langLabel} 全文导语...`}
                    value={activeFields.content.lead}
                    onChange={event => {
                      const lead = event.target.value;
                      setActiveContent(current => ({ ...current, lead }));
                    }}
                    rows={4}
                  />
                  <p className="admin-label-desc">显示在文章正文的开头，与列表摘要分别设置。</p>
                  {!isZh && draft.content.lead && <p className="admin-i18n-ref">中文参考：{draft.content.lead}</p>}
                </div>
              </section>

              <ArticleSectionsEditor
                sections={activeFields.content.sections}
                onChange={next => setActiveContent(current => ({ ...current, sections: next }))}
                idPrefix={isZh ? 'article-section' : `article-${activeLang}-section`}
                langLabel={langLabel}
                onCopyStructureFromZh={!isZh && draft.content.sections.length > 0 ? handleCopyStructureFromZh : undefined}
              />
            </div>

            <aside className="admin-editor-aside" aria-label="文章发布设置">
              <AdminEditorPublishPanel
                prefix="article"
                formId="article-editor-form"
                status={draft.status}
                sortOrder={draft.sort_order}
                onStatusChange={value => setField('status', value)}
                onSortOrderChange={value => setField('sort_order', value)}
                checks={publishReport.checks}
                languageStates={languageStates}
                onOpenPreview={() => openPreview(activeLang)}
                saving={saving}
                disabled={disabled}
              />
              <section className="admin-card">
                <div className="admin-card-header"><h3 className="admin-card-title">阅读与归档（全语言共享）</h3></div>
                <div className="admin-form-group">
                  <label className="admin-label" htmlFor="article-date">发布日期</label>
                  <input id="article-date" type="text" className="admin-input" placeholder="2026.09.02" value={draft.date} onChange={event => setField('date', event.target.value)} />
                </div>
                <div className="admin-grid-2">
                  <div className="admin-form-group">
                    <label className="admin-label" htmlFor="article-read-time">阅读时长</label>
                    <input id="article-read-time" type="text" className="admin-input" placeholder="5 min" value={draft.read_time} onChange={event => setField('read_time', event.target.value)} />
                  </div>
                  <div className="admin-form-group">
                    <label className="admin-label" htmlFor="article-year">归档年份</label>
                    <input id="article-year" type="text" className="admin-input" placeholder="2026" value={draft.year} onChange={event => setField('year', event.target.value)} />
                  </div>
                </div>
              </section>
              <div className="admin-editor-note">存为草稿会隐藏已发布的文章。保存当前状态会保留你选择的发布状态。</div>
            </aside>
          </div>
        </fieldset>
      </form>

      <ContentPreviewModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        language={previewLang}
        onLanguageChange={setPreviewLang}
        payload={{ kind: 'article', draft }}
        languageStates={languageStates}
      />
    </div>
  );
}
