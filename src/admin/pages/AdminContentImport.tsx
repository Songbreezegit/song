import { useMemo, useState, type ChangeEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle,
  CheckCircle2,
  Circle,
  Eye,
  FileJson,
  Info,
  Link2,
  RefreshCw,
  Save,
  Upload,
} from 'lucide-react';
import {
  CONTENT_LANGUAGES,
  CONTENT_LANGUAGE_INFO,
  articleDraftToUiModel,
  evaluateArticleLanguageCompleteness,
  evaluateProjectLanguageCompleteness,
  projectDraftToUiModel,
  type ArticleDraftShape,
  type ProjectDraftShape,
} from '../../lib/contentI18n';
import {
  SAMPLE_ARTICLE_PACKAGE_JSON,
  SAMPLE_PROJECT_PACKAGE_JSON,
  checkProjectLinks,
  diffArticleWithExisting,
  diffProjectWithExisting,
  mergeArticlePackageWithExisting,
  mergeProjectPackageWithExisting,
  parseContentPackageJson,
  type DiffOperation,
  type ParsedArticlePackage,
  type ParsedContentPackage,
  type ParsedProjectPackage,
} from '../../lib/contentPackage';
import { evaluateArticlePublishChecks, evaluateProjectPublishChecks } from '../../lib/contentPublishCheck';
import { safeImageUrl } from '../../lib/safeUrl';
import { translateKey } from '../../i18n/utils';
import { createArticle, getArticleBySlug, updateArticle } from '../../services/articleService';
import { createProject, getProjectBySlug, updateProject } from '../../services/projectService';
import type { ArticleRecord, ContentLanguage, ContentStatus, ProjectRecord } from '../../types/database';
import { serializeArticleDraft } from '../features/articles/articleForm';
import { serializeProjectDraft } from '../features/projects/projectForm';
import { useAdminAction } from '../hooks/useAdminAction';
import { AdminFeedback } from '../components/AdminFeedback';
import { AdminPageHeader } from '../components/AdminPageHeader';
import { ContentPreviewModal } from '../components/ContentPreviewModal';
import { ContentStatusBadge } from '../components/ContentStatusBadge';
import { I18nProvider } from '../../i18n/I18nProvider';
import { getArticleFallbackNoticeKey, resolveArticle, resolveProject, type ResolvedArticle } from '../../data/portfolioData';
import { ProjectCard } from '../../components/ProjectCard';
import { NoteCard } from '../../components/NoteCard';

type ExistingMatch =
  | { kind: 'project'; record: ProjectRecord | null }
  | { kind: 'article'; record: ArticleRecord | null };

interface ImportAnalysis {
  parsed: ParsedContentPackage;
  existing: ExistingMatch;
  snapshotUpdatedAt: string | null;
  snapshotTranslationsUpdatedAt: string | null;
  snapshotTranslations: Record<string, unknown>;
}

function formatVersionStamp(updatedAt: string | null, translationsUpdatedAt: string | null): string {
  return translationsUpdatedAt ? `${updatedAt || '未知'} / 译文 ${translationsUpdatedAt}` : (updatedAt || '未知');
}

const OP_LABELS: Record<DiffOperation, string> = {
  unchanged: '保留原值',
  add: '新增',
  update: '修改',
  clear: '显式清空',
  remove: '移除',
};

export function AdminContentImport() {
  const [searchParams] = useSearchParams();
  const initialKind = searchParams.get('kind') === 'article' ? 'article' : 'project';

  const [rawJson, setRawJson] = useState('');
  const [analysis, setAnalysis] = useState<ImportAnalysis | null>(null);
  const [confirmUpdateExisting, setConfirmUpdateExisting] = useState(false);
  const [confirmOfflineUnpublish, setConfirmOfflineUnpublish] = useState(false);
  const [targetStatusOverride, setTargetStatusOverride] = useState<'draft' | 'published' | null>(null);
  const [preserveMissingLanguages, setPreserveMissingLanguages] = useState(true);
  const [onlyChangedDiffs, setOnlyChangedDiffs] = useState(true);
  const [previewLang, setPreviewLang] = useState<ContentLanguage>('zh');
  const [modalPreviewOpen, setModalPreviewOpen] = useState(false);
  const [concurrencyConflict, setConcurrencyConflict] = useState<{ expected: string; actual: string | null } | null>(null);
  const [savedDestination, setSavedDestination] = useState<{ kind: 'project' | 'article'; id: string; title: string; status: ContentStatus } | null>(null);

  const { run, pendingKey, feedback, setFeedback } = useAdminAction('内容包处理失败，请检查输入并重试。');
  const busy = Boolean(pendingKey);

  const mergeResult = useMemo(() => {
    if (!analysis) return null;
    if (analysis.parsed.kind === 'project') {
      const existing = analysis.existing.kind === 'project' ? analysis.existing.record : null;
      if (!existing) {
        return {
          draft: analysis.parsed.draft,
          clearFields: analysis.parsed.patch.clearFields,
          ignoredBlankFields: [] as string[],
          preservedLanguages: [] as ContentLanguage[],
        };
      }
      return mergeProjectPackageWithExisting(existing, analysis.parsed as ParsedProjectPackage, preserveMissingLanguages);
    }

    const existing = analysis.existing.kind === 'article' ? analysis.existing.record : null;
    if (!existing) {
      return {
        draft: analysis.parsed.draft,
        clearFields: analysis.parsed.patch.clearFields,
        ignoredBlankFields: [] as string[],
        preservedLanguages: [] as ContentLanguage[],
      };
    }
    return mergeArticlePackageWithExisting(existing, analysis.parsed as ParsedArticlePackage, preserveMissingLanguages);
  }, [analysis, preserveMissingLanguages]);

  const effectiveDraft = mergeResult?.draft || null;

  const modeError = useMemo(() => {
    if (!analysis) return null;
    const existing = analysis.existing.record;
    if (analysis.parsed.mode === 'create' && existing) {
      return `内容包声明为新建 (create)，但数据库中已存在 Slug「${analysis.parsed.draft.slug}」，无法直接新建。如需增量更新，请删除 "mode" 或设为 "update"。`;
    }
    if (analysis.parsed.mode === 'update' && !existing) {
      return `内容包声明为增量更新 (update)，但数据库中不存在 Slug「${analysis.parsed.draft.slug}」的记录。`;
    }
    if (!existing && analysis.parsed.requiresExistingRecord) {
      return `数据库中尚未存在 Slug「${analysis.parsed.draft.slug}」，且本次内容包未提供完整的中文基础标题 "zh.title"，无法创建新记录。`;
    }
    return null;
  }, [analysis]);

  const effectiveCompleteness = useMemo(() => {
    if (!analysis || !effectiveDraft) return null;
    if (analysis.parsed.kind === 'project') {
      const draft = effectiveDraft as ProjectDraftShape;
      return {
        zh: evaluateProjectLanguageCompleteness(draft, 'zh'),
        en: evaluateProjectLanguageCompleteness(draft, 'en'),
        ja: evaluateProjectLanguageCompleteness(draft, 'ja'),
      };
    }
    const draft = effectiveDraft as ArticleDraftShape;
    return {
      zh: evaluateArticleLanguageCompleteness(draft, 'zh'),
      en: evaluateArticleLanguageCompleteness(draft, 'en'),
      ja: evaluateArticleLanguageCompleteness(draft, 'ja'),
    };
  }, [analysis, effectiveDraft]);

  const effectiveLinkChecks = useMemo(() => {
    if (!analysis || !effectiveDraft || analysis.parsed.kind !== 'project') return [];
    return checkProjectLinks(effectiveDraft as ProjectDraftShape);
  }, [analysis, effectiveDraft]);

  const plannedSaveStatus: 'draft' | 'published' = useMemo(() => {
    if (targetStatusOverride) return targetStatusOverride;
    if (!analysis) return 'draft';
    const declared = analysis.parsed.patch.shared.status;
    if (declared === 'published' || declared === 'draft') return declared;
    if (analysis.existing.record?.status === 'published') return 'published';
    return 'draft';
  }, [analysis, targetStatusOverride]);

  const diffs = useMemo(() => {
    if (!analysis || !effectiveDraft) return [];
    if (analysis.parsed.kind === 'project' && analysis.existing.kind === 'project' && analysis.existing.record) {
      return diffProjectWithExisting(analysis.existing.record, effectiveDraft as ProjectDraftShape, plannedSaveStatus);
    }
    if (analysis.parsed.kind === 'article' && analysis.existing.kind === 'article' && analysis.existing.record) {
      return diffArticleWithExisting(analysis.existing.record, effectiveDraft as ArticleDraftShape, plannedSaveStatus);
    }
    return [];
  }, [analysis, effectiveDraft, plannedSaveStatus]);

  const diffSummary = useMemo(() => {
    const changed = diffs.filter(item => item.changed);
    return {
      total: diffs.length,
      changedCount: changed.length,
      preservedCount: diffs.length - changed.length,
      addedCount: changed.filter(item => item.op === 'add').length,
      updatedCount: changed.filter(item => item.op === 'update').length,
      clearedCount: changed.filter(item => item.op === 'clear' || item.op === 'remove').length,
    };
  }, [diffs]);

  const publishReport = useMemo(() => {
    if (!analysis || !effectiveDraft) return null;
    if (analysis.parsed.kind === 'project') {
      const existing = analysis.existing.kind === 'project' ? analysis.existing.record : null;
      return evaluateProjectPublishChecks(
        effectiveDraft as ProjectDraftShape,
        existing,
        current => serializeProjectDraft(current)
      );
    }
    const existing = analysis.existing.kind === 'article' ? analysis.existing.record : null;
    return evaluateArticlePublishChecks(
      effectiveDraft as ArticleDraftShape,
      existing,
      current => serializeArticleDraft(current)
    );
  }, [analysis, effectiveDraft]);

  const analyzeInput = async (jsonText: string) => {
    setSavedDestination(null);
    setConcurrencyConflict(null);
    await run('parse', async () => {
      const parsed = parseContentPackageJson(jsonText);
      const existing: ExistingMatch = parsed.kind === 'project'
        ? { kind: 'project', record: await getProjectBySlug(parsed.draft.slug) }
        : { kind: 'article', record: await getArticleBySlug(parsed.draft.slug) };
      return {
        parsed,
        existing,
        snapshotUpdatedAt: existing.record?.updated_at ?? null,
        snapshotTranslationsUpdatedAt: existing.record?.translations_updated_at ?? null,
        snapshotTranslations: (existing.record?.translations ?? {}) as Record<string, unknown>,
      };
    }, {
      onSuccess: result => {
        setAnalysis(result);
        setConfirmUpdateExisting(false);
        setConfirmOfflineUnpublish(false);
        setTargetStatusOverride(null);
        setPreviewLang('zh');
      },
    });
  };

  const handleFileUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > 1024 * 1024) {
      setFeedback({ type: 'error', message: '导入文件大小不能超过 1 MiB。' });
      return;
    }
    try {
      const content = await file.text();
      setRawJson(content);
      await analyzeInput(content);
    } catch {
      setFeedback({ type: 'error', message: '读取 JSON 文件失败，请确认文件编码为 UTF-8。' });
    }
  };

  const handleLoadSample = (kind: 'project' | 'article') => {
    setFeedback(null);
    setAnalysis(null);
    setConcurrencyConflict(null);
    setSavedDestination(null);
    setConfirmUpdateExisting(false);
    setConfirmOfflineUnpublish(false);
    setTargetStatusOverride(null);
    setRawJson(kind === 'project' ? SAMPLE_PROJECT_PACKAGE_JSON : SAMPLE_ARTICLE_PACKAGE_JSON);
  };

  const handleSave = async (targetStatus: ContentStatus) => {
    if (!analysis || !effectiveDraft || modeError) return;
    const existingRecord = analysis.existing.record;
    if (existingRecord && !confirmUpdateExisting) {
      setFeedback({
        type: 'error',
        message: `检测到 Slug「${effectiveDraft.slug}」已存在记录。请先核对更新差异，并勾选“确认更新已有记录”后再保存。`,
      });
      return;
    }

    if (existingRecord?.status === 'published' && targetStatus === 'draft' && !confirmOfflineUnpublish) {
      setTargetStatusOverride('draft');
      setFeedback({
        type: 'error',
        message: '当前记录处于「已发布」状态，若点击「更新并存为草稿」，内容会从公开网站下线。已将差异表切换为草稿目标状态，请勾选下线确认后再保存。',
      });
      return;
    }

    setConcurrencyConflict(null);

    const assertSnapshotMatchesLatest = (latestExisting: ProjectRecord | ArticleRecord | null, slug: string) => {
      if (!existingRecord) return;
      if (!latestExisting) {
        throw new Error(`目标记录「${slug}」在你预览后已被删除或重命名，请重新解析内容包。`);
      }
      const translationsChanged =
        (latestExisting.translations_updated_at ?? null) !== analysis.snapshotTranslationsUpdatedAt
        || JSON.stringify(latestExisting.translations ?? {}) !== JSON.stringify(analysis.snapshotTranslations);
      if (
        latestExisting.id !== existingRecord.id
        || latestExisting.updated_at !== analysis.snapshotUpdatedAt
        || translationsChanged
      ) {
        setConcurrencyConflict({
          expected: formatVersionStamp(analysis.snapshotUpdatedAt, analysis.snapshotTranslationsUpdatedAt),
          actual: formatVersionStamp(latestExisting.updated_at, latestExisting.translations_updated_at ?? null),
        });
        throw new Error('检测到数据库记录或其翻译数据在你预览期间已被其他操作更新，为防止静默覆盖已取消保存。请点击「重新拉取最新记录并对比差异」后再确认更新。');
      }
    };

    await run('save', async () => {
      if (analysis.parsed.kind === 'project') {
        const draftToSave = serializeProjectDraft(effectiveDraft as ProjectDraftShape, targetStatus);
        const latestExisting = await getProjectBySlug(draftToSave.slug);

        if (!existingRecord && latestExisting) {
          setAnalysis(prev => prev ? {
            ...prev,
            existing: { kind: 'project', record: latestExisting },
            snapshotUpdatedAt: latestExisting.updated_at,
            snapshotTranslationsUpdatedAt: latestExisting.translations_updated_at ?? null,
            snapshotTranslations: (latestExisting.translations ?? {}) as Record<string, unknown>,
          } : prev);
          setConfirmUpdateExisting(false);
          throw new Error(`Slug「${draftToSave.slug}」在你预览期间已被其他操作创建，已取消直接新建，请核对最新差异并确认后再更新。`);
        }

        if (existingRecord) {
          assertSnapshotMatchesLatest(latestExisting, draftToSave.slug);

          const updated = await updateProject(existingRecord.id, {
            ...draftToSave,
            published_at: targetStatus === 'published' ? (existingRecord.published_at || new Date().toISOString()) : null,
          }, {
            expectedUpdatedAt: analysis.snapshotUpdatedAt ?? undefined,
            expectedTranslationsUpdatedAt: analysis.snapshotTranslationsUpdatedAt,
          });
          return { kind: 'project' as const, record: updated };
        }

        const created = await createProject(draftToSave);
        return { kind: 'project' as const, record: created };
      }

      const draftToSave = serializeArticleDraft(effectiveDraft as ArticleDraftShape, targetStatus);
      const latestExisting = await getArticleBySlug(draftToSave.slug);

      if (!existingRecord && latestExisting) {
        setAnalysis(prev => prev ? {
          ...prev,
          existing: { kind: 'article', record: latestExisting },
          snapshotUpdatedAt: latestExisting.updated_at,
          snapshotTranslationsUpdatedAt: latestExisting.translations_updated_at ?? null,
          snapshotTranslations: (latestExisting.translations ?? {}) as Record<string, unknown>,
        } : prev);
        setConfirmUpdateExisting(false);
        throw new Error(`Slug「${draftToSave.slug}」在你预览期间已被其他操作创建，已取消直接新建，请核对最新差异并确认后再更新。`);
      }

      if (existingRecord) {
        assertSnapshotMatchesLatest(latestExisting, draftToSave.slug);

        const updated = await updateArticle(existingRecord.id, {
          ...draftToSave,
          published_at: targetStatus === 'published' ? (existingRecord.published_at || new Date().toISOString()) : null,
        }, {
          expectedUpdatedAt: analysis.snapshotUpdatedAt ?? undefined,
          expectedTranslationsUpdatedAt: analysis.snapshotTranslationsUpdatedAt,
        });
        return { kind: 'article' as const, record: updated };
      }

      const created = await createArticle(draftToSave);
      return { kind: 'article' as const, record: created };
    }, {
      successMessage: targetStatus === 'published'
        ? '内容包已校验并发布！'
        : '内容包已校验并保存为草稿！',
      onSuccess: saved => {
        setConfirmUpdateExisting(false);
        setConfirmOfflineUnpublish(false);
        setTargetStatusOverride(null);
        setConcurrencyConflict(null);
        setAnalysis(prev => prev ? {
          ...prev,
          existing: saved.kind === 'project'
            ? { kind: 'project', record: saved.record }
            : { kind: 'article', record: saved.record },
          snapshotUpdatedAt: saved.record.updated_at,
          snapshotTranslationsUpdatedAt: saved.record.translations_updated_at ?? null,
          snapshotTranslations: (saved.record.translations ?? {}) as Record<string, unknown>,
        } : prev);
        setSavedDestination({
          kind: saved.kind,
          id: saved.record.id,
          title: saved.record.title,
          status: saved.record.status,
        });
      },
    });
  };

  const existingRecord = analysis?.existing.record || null;
  const visibleDiffs = onlyChangedDiffs ? diffs.filter(d => d.changed) : diffs;
  const saveBlockedByConfirm = Boolean(existingRecord && !confirmUpdateExisting);
  const saveDisabled = busy || saveBlockedByConfirm || Boolean(modeError);

  const previewUiItem = useMemo(() => {
    if (!analysis || !effectiveDraft) return null;
    if (analysis.parsed.kind === 'project') {
      return {
        kind: 'project' as const,
        item: resolveProject(projectDraftToUiModel(effectiveDraft as ProjectDraftShape), previewLang),
      };
    }
    const item: ResolvedArticle = resolveArticle(articleDraftToUiModel(effectiveDraft as ArticleDraftShape), previewLang);
    return {
      kind: 'article' as const,
      item,
      noticeKey: getArticleFallbackNoticeKey(item),
    };
  }, [analysis, effectiveDraft, previewLang]);

  return (
    <div className="admin-import-page">
      <AdminPageHeader
        eyebrow="结构化内容工作流"
        title="导入内容包"
        description="上传或粘贴 Gemini 生成的项目 / 笔记 JSON 内容包，支持新建完整包与增量更新补丁，先校验差异与页面效果再决定存草稿或发布。"
        actions={
          <>
            <Link to={initialKind === 'article' ? '/admin/articles' : '/admin/projects'} className="admin-btn admin-btn-secondary">
              返回列表
            </Link>
            <button type="button" className="admin-btn admin-btn-secondary" onClick={() => handleLoadSample('project')} disabled={busy}>
              加载项目示例
            </button>
            <button type="button" className="admin-btn admin-btn-secondary" onClick={() => handleLoadSample('article')} disabled={busy}>
              加载笔记示例
            </button>
          </>
        }
      />

      <AdminFeedback feedback={feedback} />

      {concurrencyConflict && (
        <div className="admin-card admin-import-conflict" role="region" aria-label="并发更新冲突处理">
          <div className="admin-import-conflict-head">
            <AlertTriangle size={18} aria-hidden="true" />
            <div>
              <strong>数据库记录已在其他窗口发生变化，未执行写入</strong>
              <p>
                你预览时的快照版本与数据库最新记录不一致（{concurrencyConflict.expected} → {concurrencyConflict.actual || '已更新'}）。输入框中的 JSON 已完整保留。
              </p>
            </div>
          </div>
          <div className="admin-import-actions">
            <button
              type="button"
              className="admin-btn admin-btn-primary admin-btn-sm"
              onClick={() => void analyzeInput(rawJson)}
              disabled={busy}
            >
              <RefreshCw size={14} />
              <span>重新拉取最新记录并对比差异</span>
            </button>
          </div>
        </div>
      )}

      {savedDestination && (
        <div className="admin-card admin-import-success-card">
          <div>
            <strong>已保存到{savedDestination.kind === 'project' ? '项目' : '文章'}库：</strong>
            <span>{savedDestination.title}</span>
            <ContentStatusBadge status={savedDestination.status} />
          </div>
          <div className="admin-row-actions">
            <Link
              to={`/admin/${savedDestination.kind === 'project' ? 'projects' : 'articles'}/${savedDestination.id}`}
              className="admin-btn admin-btn-primary admin-btn-sm"
            >
              前往编辑器查看 <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      )}

      <section className="admin-card" aria-label="步骤一：输入结构化 JSON 内容包">
        <div className="admin-card-header">
          <div>
            <h2 className="admin-card-title">1. 上传或粘贴 JSON 内容包</h2>
            <p className="admin-card-description">未提供的字段在增量更新时保留数据库原值；如需主动清空可选字段，请使用 "clear_fields" 或传 null。</p>
          </div>
          <label className="admin-btn admin-btn-secondary admin-btn-sm" style={{ cursor: 'pointer' }}>
            <Upload size={14} />
            <span>上传 .json 文件</span>
            <input
              type="file"
              aria-label="上传内容包 JSON 文件"
              accept=".json,application/json"
              onChange={handleFileUpload}
              disabled={busy}
              style={{ display: 'none' }}
            />
          </label>
        </div>

        <div className="admin-form-group">
          <label className="admin-label" htmlFor="content-package-json">结构化 JSON 内容</label>
          <textarea
            id="content-package-json"
            className="admin-textarea admin-import-json-input"
            rows={12}
            placeholder='粘贴包含 schemaVersion、kind ("project" | "article")、slug、可选 mode ("create" | "update") 及 zh/en/ja 的 JSON 内容...'
            value={rawJson}
            onChange={event => {
              setRawJson(event.target.value);
              if (analysis) setAnalysis(null);
              if (concurrencyConflict) setConcurrencyConflict(null);
            }}
            disabled={busy}
          />
        </div>

        <div className="admin-import-actions">
          <button
            type="button"
            className="admin-btn admin-btn-primary"
            onClick={() => void analyzeInput(rawJson)}
            disabled={busy || !rawJson.trim()}
          >
            <FileJson size={15} />
            <span>{pendingKey === 'parse' ? '正在解析检查…' : '解析并预览内容包'}</span>
          </button>
          {rawJson && (
            <button
              type="button"
              className="admin-btn admin-btn-secondary"
              onClick={() => {
                setRawJson('');
                setAnalysis(null);
                setConcurrencyConflict(null);
                setFeedback(null);
                setSavedDestination(null);
              }}
              disabled={busy}
            >
              清空输入
            </button>
          )}
        </div>
      </section>

      {analysis && effectiveDraft && publishReport && effectiveCompleteness && mergeResult && (
        <>
          <section className="admin-card" aria-label="步骤二至四：Schema、三语完整性与 Slug 检查">
            <div className="admin-card-header">
              <div>
                <h2 className="admin-card-title">2. Schema 校验、三语完整性与 Slug 检查</h2>
                <p className="admin-card-description">
                  类型：{analysis.parsed.kind === 'project' ? '作品项目 (project)' : '思考笔记 (article)'} ·
                  模式：{existingRecord ? '增量更新已有记录 (保留未提供字段)' : '新建完整记录'} ·
                  Schema v{analysis.parsed.schemaVersion} · Slug：<code>{effectiveDraft.slug}</code>
                </p>
              </div>
              <span className={`admin-i18n-status-pill is-${modeError ? 'unsaved' : 'complete'}`}>
                {modeError ? '模式校验未通过' : 'Schema 校验通过'}
              </span>
            </div>

            {modeError && (
              <div className="admin-alert admin-alert-error" role="alert">
                <AlertTriangle size={17} />
                <span>{modeError}</span>
              </div>
            )}

            {existingRecord ? (
              <div className="admin-import-conflict" role="region" aria-label="Slug 冲突与更新确认">
                <div className="admin-import-conflict-head">
                  <AlertTriangle size={18} aria-hidden="true" />
                  <div>
                    <strong>检测到已有同 Slug 记录，默认仅预览，不自动覆盖，也不会创建重复记录</strong>
                    <p>
                      现有记录 ID：<code>{existingRecord.id}</code> · 当前标题：{existingRecord.title} · 状态：<ContentStatusBadge status={existingRecord.status} />
                    </p>
                  </div>
                </div>
                <div className="admin-import-conflict-options">
                  <label className="admin-editor-checkbox">
                    <input
                      type="checkbox"
                      checked={preserveMissingLanguages}
                      onChange={event => setPreserveMissingLanguages(event.target.checked)}
                    />
                    <span>保留数据库中已有的、但本次内容包未提供的其他语言翻译</span>
                  </label>
                  <label className="admin-editor-checkbox">
                    <input
                      type="checkbox"
                      checked={confirmUpdateExisting}
                      onChange={event => setConfirmUpdateExisting(event.target.checked)}
                    />
                    <span>确认更新已存在的「{effectiveDraft.slug}」记录（必须勾选才允许写入）</span>
                  </label>
                </div>
              </div>
            ) : !modeError ? (
              <div className="admin-alert admin-alert-info">
                <CheckCircle2 size={17} />
                <span>Slug「{effectiveDraft.slug}」尚未被占用，本次导入将创建一条新记录。</span>
              </div>
            ) : null}

            {mergeResult.clearFields.length > 0 && (
              <div className="admin-alert admin-alert-info" style={{ marginTop: '12px' }}>
                <Info size={16} />
                <span>本次导入声明显式清空以下字段：{mergeResult.clearFields.join('、')}。</span>
              </div>
            )}

            {mergeResult.ignoredBlankFields.length > 0 && (
              <div className="admin-alert admin-alert-info" style={{ marginTop: '12px' }}>
                <Info size={16} />
                <span>
                  已保护数据库现有内容（包内空值未覆盖原非空字段）：{mergeResult.ignoredBlankFields.join('、')}。如需主动清空请传 null 或写入 clear_fields。
                </span>
              </div>
            )}

            <div className="admin-grid-3" style={{ marginTop: '16px' }}>
              {CONTENT_LANGUAGES.map(lang => {
                const comp = effectiveCompleteness[lang];
                const info = CONTENT_LANGUAGE_INFO[lang];
                return (
                  <div key={lang} className="admin-import-lang-card" data-status={comp.status}>
                    <div className="admin-import-lang-head">
                      <strong>{info.nativeLabel}</strong>
                      <span className={`admin-i18n-status-pill is-${comp.status === 'complete' ? 'complete' : comp.status === 'incomplete' ? 'incomplete' : 'missing'}`}>
                        {comp.status === 'complete' ? '内容完整' : comp.status === 'incomplete' ? `未完成 (${comp.filledCount}/${comp.totalCount})` : '缺失'}
                      </span>
                    </div>
                    <p className="admin-label-desc" style={{ marginBottom: 0 }}>
                      {comp.missingFields.length === 0
                        ? '全部核心文本字段已就绪（保存后标记为已完成）'
                        : `缺少字段：${comp.missingFields.join('、')}`}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {existingRecord && (
            <section className="admin-card" aria-label="步骤五：更新差异对比">
              <div className="admin-card-header">
                <div>
                  <h2 className="admin-card-title">3. 现有记录更新差异 (Diff)</h2>
                  <p className="admin-card-description">
                    当前差异按目标状态「{plannedSaveStatus === 'published' ? '已发布' : '草稿'}」计算：共 {diffSummary.changedCount} 项字段变动（新增 {diffSummary.addedCount} / 修改 {diffSummary.updatedCount} / 清空与移除 {diffSummary.clearedCount}），其余 {diffSummary.preservedCount} 项保留原值。
                  </p>
                </div>
                <div className="admin-preview-controls">
                  <div className="admin-preview-lang-group" role="group" aria-label="按目标保存状态预览差异">
                    <button
                      type="button"
                      className={`admin-btn admin-btn-sm ${plannedSaveStatus === 'draft' ? 'admin-btn-primary' : 'admin-btn-secondary'}`}
                      aria-pressed={plannedSaveStatus === 'draft'}
                      onClick={() => setTargetStatusOverride('draft')}
                    >
                      按存为草稿对比
                    </button>
                    <button
                      type="button"
                      className={`admin-btn admin-btn-sm ${plannedSaveStatus === 'published' ? 'admin-btn-primary' : 'admin-btn-secondary'}`}
                      aria-pressed={plannedSaveStatus === 'published'}
                      onClick={() => setTargetStatusOverride('published')}
                    >
                      按立即发布对比
                    </button>
                  </div>
                  <label className="admin-editor-checkbox">
                    <input
                      type="checkbox"
                      checked={onlyChangedDiffs}
                      onChange={event => setOnlyChangedDiffs(event.target.checked)}
                    />
                    <span>仅显示变更项</span>
                  </label>
                </div>
              </div>
              {visibleDiffs.length === 0 ? (
                <p className="admin-label-desc">内容包与当前数据库记录相比没有字段差异（保持幂等，重复保存不会产生多余变动）。</p>
              ) : (
                <div className="admin-table-container">
                  <table className="admin-table admin-import-diff-table">
                    <thead>
                      <tr>
                        <th>语言 / 范围</th>
                        <th>字段</th>
                        <th>操作</th>
                        <th>当前数据库值</th>
                        <th>写入后目标值</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleDiffs.map(item => (
                        <tr key={item.key} data-changed={item.changed} data-op={item.op}>
                          <td><span className="admin-tag-pill">{item.scope}</span></td>
                          <td><strong>{item.label}</strong></td>
                          <td>
                            <span className={`admin-diff-op is-${item.op}`}>
                              {OP_LABELS[item.op]}
                            </span>
                          </td>
                          <td className="admin-diff-cell">{item.before}</td>
                          <td className="admin-diff-cell">{item.after}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {analysis.parsed.kind === 'project' && (
            <section className="admin-card" aria-label="步骤六：封面与外部链接检查">
              <div className="admin-card-header">
                <h2 className="admin-card-title">{existingRecord ? '4.' : '3.'} 封面与外部链接检查</h2>
              </div>
              <div className="admin-import-link-grid">
                {effectiveLinkChecks.map(item => (
                  <div key={item.field} className="admin-import-link-item">
                    <div className="admin-import-lang-head">
                      <strong><Link2 size={14} aria-hidden="true" /> {item.label}</strong>
                      <span className={`admin-i18n-status-pill is-${item.status === 'valid' ? 'complete' : item.status === 'invalid' ? 'unsaved' : 'missing'}`}>
                        {item.status === 'valid' ? '有效' : item.status === 'invalid' ? '无效' : '未设置'}
                      </span>
                    </div>
                    <p className="admin-label-desc">{item.value || '（空）'}</p>
                    <small>{item.message}</small>
                  </div>
                ))}
              </div>
              {safeImageUrl((effectiveDraft as ProjectDraftShape).cover_image) && (
                <div style={{ marginTop: '14px' }}>
                  <img
                    src={safeImageUrl((effectiveDraft as ProjectDraftShape).cover_image)}
                    alt="导入封面预览"
                    className="admin-import-cover-thumb"
                  />
                </div>
              )}
            </section>
          )}

          {previewUiItem && (
            <section className="admin-card" aria-label="步骤七：最终页面效果预览">
              <div className="admin-card-header">
                <div>
                  <h2 className="admin-card-title">{existingRecord ? (analysis.parsed.kind === 'project' ? '5.' : '4.') : (analysis.parsed.kind === 'project' ? '4.' : '3.')} 最终页面效果预览</h2>
                  <p className="admin-card-description">直接预览各语言在前台卡片与详情弹窗中的真实呈现（含回退逻辑与正文语言提示）。</p>
                </div>
                <div className="admin-preview-controls">
                  <div className="admin-preview-lang-group" role="group" aria-label="预览语言切换">
                    {CONTENT_LANGUAGES.map(lang => (
                      <button
                        key={lang}
                        type="button"
                        className={`admin-btn admin-btn-sm ${previewLang === lang ? 'admin-btn-primary' : 'admin-btn-secondary'}`}
                        aria-pressed={previewLang === lang}
                        onClick={() => setPreviewLang(lang)}
                      >
                        {CONTENT_LANGUAGE_INFO[lang].nativeLabel}
                      </button>
                    ))}
                  </div>
                  <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" onClick={() => setModalPreviewOpen(true)}>
                    <Eye size={14} /><span>放大完整预览</span>
                  </button>
                </div>
              </div>

              <I18nProvider language={previewLang}>
                <div className="admin-import-preview-grid">
                  <div>
                    <h3 className="admin-preview-pane-title">前台卡片</h3>
                    <div className="admin-preview-card-frame">
                      {previewUiItem.kind === 'project'
                        ? <ProjectCard project={previewUiItem.item} onSelect={() => {}} />
                        : <NoteCard article={previewUiItem.item} onSelect={() => {}} featured />}
                    </div>
                  </div>
                  <div className="admin-preview-detail-card">
                    <h3 className="admin-preview-pane-title">详情摘要</h3>
                    {previewUiItem.kind === 'project' ? (
                      <>
                        <h4>{previewUiItem.item.title}</h4>
                        <p className="admin-preview-subtitle">{previewUiItem.item.subtitle} · {previewUiItem.item.categoryLabel}</p>
                        <p>{previewUiItem.item.overview || previewUiItem.item.description}</p>
                        {previewUiItem.item.features.length > 0 && (
                          <ul>
                            {previewUiItem.item.features.map((feat, idx) => <li key={idx}>{feat}</li>)}
                          </ul>
                        )}
                      </>
                    ) : (
                      <>
                        <h4>{previewUiItem.item.title}</h4>
                        <p className="admin-preview-subtitle">{previewUiItem.item.category} · {previewUiItem.item.date} · {previewUiItem.item.readTime}</p>
                        {previewUiItem.noticeKey && (
                          <div className="admin-alert admin-alert-info">
                            <Info size={15} />
                            <span>{translateKey(previewUiItem.noticeKey, previewLang)}</span>
                          </div>
                        )}
                        <p>{previewUiItem.item.content.lead || previewUiItem.item.excerpt}</p>
                        <p className="admin-label-desc">共 {previewUiItem.item.content.sections.length} 个正文小节</p>
                      </>
                    )}
                  </div>
                </div>
              </I18nProvider>
            </section>
          )}

          <section className="admin-card" aria-label="步骤八：发布前检查与保存">
            <div className="admin-card-header">
              <div>
                <h2 className="admin-card-title">发布前检查与保存操作</h2>
                <p className="admin-card-description">确认检查结果后，选择存为草稿或直接发布（点击下方按钮后即按所选状态保存）。</p>
              </div>
            </div>

            <ul className="admin-editor-checklist" aria-label="导入发布前检查">
              {publishReport.checks.map(check => (
                <li key={check.label} data-complete={check.complete}>
                  {check.complete ? <CheckCircle2 size={15} /> : <Circle size={15} />}
                  <div>
                    <span>{check.label}</span>
                    <small className="admin-check-detail">{check.detail}</small>
                  </div>
                </li>
              ))}
            </ul>

            <div className="admin-import-status-confirm" role="region" aria-label="保存后发布状态说明">
              {existingRecord ? (
                <>
                  <div className="admin-import-status-summary">
                    <strong>保存前最终发布状态确认（当前数据库状态：<ContentStatusBadge status={existingRecord.status} />）</strong>
                    <ul>
                      <li>
                        点击「<strong>更新并存为草稿</strong>」→ 操作后发布状态为 <strong>草稿 (draft)</strong>，仅后台可见
                        {existingRecord.status === 'published' && '（内容会从公开网站下线）'}
                      </li>
                      <li>
                        点击「<strong>更新并立即发布</strong>」→ 操作后发布状态为 <strong>已发布 (published)</strong>，公开网站立即可见
                      </li>
                    </ul>
                  </div>
                  {existingRecord.status === 'published' && (
                    <div className="admin-import-offline-warning" role="note" aria-label="下线风险提示">
                      <AlertTriangle size={16} aria-hidden="true" />
                      <div>
                        <strong>下线风险提示（已发布 → 草稿）</strong>
                        <p>当前记录已公开发布。若选择「更新并存为草稿」，保存后发布状态会转为草稿并清空发布时间，内容将从公开网站下线。</p>
                        <label className="admin-editor-checkbox" style={{ marginTop: '8px' }}>
                          <input
                            type="checkbox"
                            checked={confirmOfflineUnpublish}
                            onChange={event => {
                              const checked = event.target.checked;
                              setConfirmOfflineUnpublish(checked);
                              if (checked) setTargetStatusOverride('draft');
                            }}
                          />
                          <span>确认将已发布内容「{existingRecord.title}」转为草稿并从公开网站下线</span>
                        </label>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="admin-import-status-summary">
                  <strong>新建记录保存状态说明</strong>
                  <ul>
                    <li>点击「<strong>保存为草稿</strong>」→ 创建为 <strong>草稿 (draft)</strong>，仅后台可见，不影响公开网站</li>
                    <li>点击「<strong>保存并立即发布</strong>」→ 创建为 <strong>已发布 (published)</strong>，立即在公开网站上线</li>
                  </ul>
                </div>
              )}
            </div>

            <div className="admin-import-actions" style={{ marginTop: '18px' }}>
              <button
                type="button"
                className="admin-btn admin-btn-secondary"
                disabled={saveDisabled}
                onClick={() => void handleSave('draft')}
              >
                <Save size={15} />
                <span>{existingRecord ? '更新并存为草稿' : '保存为草稿'}</span>
              </button>
              <button
                type="button"
                className="admin-btn admin-btn-primary"
                disabled={saveDisabled}
                onClick={() => void handleSave('published')}
              >
                <CheckCircle size={15} />
                <span>{existingRecord ? '更新并立即发布' : '保存并立即发布'}</span>
              </button>
            </div>
          </section>

          <ContentPreviewModal
            open={modalPreviewOpen}
            onClose={() => setModalPreviewOpen(false)}
            language={previewLang}
            onLanguageChange={setPreviewLang}
            payload={analysis.parsed.kind === 'project'
              ? { kind: 'project', draft: effectiveDraft as ProjectDraftShape }
              : { kind: 'article', draft: effectiveDraft as ArticleDraftShape }}
            languageStates={publishReport.languages}
          />
        </>
      )}
    </div>
  );
}
