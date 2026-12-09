import { validateArticleInput, validateProjectInput } from './contentValidation';
import { safeExternalUrl, safeImageUrl } from './safeUrl';
import {
  evaluateArticleTranslationStates,
  evaluateProjectTranslationStates,
  type ArticleDraftShape,
  type LanguageTrustState,
  type ProjectDraftShape,
} from './contentI18n';
import type { ArticleRecord, ContentLanguage, ProjectRecord } from '../types/database';

export interface PublishCheckItem {
  id: string;
  label: string;
  complete: boolean;
  severity: 'required' | 'recommended' | 'info';
  detail: string;
}

export interface ContentPublishCheckReport {
  checks: PublishCheckItem[];
  languages: Record<ContentLanguage, LanguageTrustState>;
  securityValid: boolean;
  securityMessage: string;
  canSaveDraft: boolean;
  canPublish: boolean;
}

export function evaluateProjectPublishChecks(
  draft: ProjectDraftShape,
  savedRecord: ProjectRecord | null,
  serializeForCheck: (draft: ProjectDraftShape) => ProjectDraftShape
): ContentPublishCheckReport {
  const languages = evaluateProjectTranslationStates(draft, savedRecord);

  let securityValid = true;
  let securityMessage = '字段长度、URL 与 JSON 结构校验通过';
  try {
    const payload = serializeForCheck(draft);
    validateProjectInput(payload, true);
  } catch (error) {
    securityValid = false;
    securityMessage = error instanceof Error ? error.message : '内容校验未通过';
  }

  const hasTitleAndSlug = Boolean(draft.title.trim() && draft.slug.trim());
  const hasDescription = Boolean(draft.description.trim());
  const hasStructure = Boolean(draft.overview.trim() && draft.features.some(item => item.trim()));
  const coverValid = !draft.cover_image.trim() || Boolean(safeImageUrl(draft.cover_image));
  const githubValid = !draft.github_url.trim() || Boolean(safeExternalUrl(draft.github_url));
  const liveValid = !draft.live_url.trim() || Boolean(safeExternalUrl(draft.live_url));
  const hasCoverOrLinks = Boolean(draft.cover_image.trim() || draft.github_url.trim() || draft.live_url.trim())
    && coverValid && githubValid && liveValid;

  const missingLangs = (['en', 'ja'] as const)
    .filter(lang => languages[lang].displayStatus !== 'complete')
    .map(lang => `${lang.toUpperCase()}: ${languages[lang].statusLabel}`);

  const checks: PublishCheckItem[] = [
    {
      id: 'title-slug',
      label: '标题与 Slug',
      complete: hasTitleAndSlug,
      severity: 'required',
      detail: hasTitleAndSlug ? '中文名称与唯一 Slug 已填写' : '中文项目名称与 Slug 为必填项',
    },
    {
      id: 'card-intro',
      label: '卡片介绍',
      complete: hasDescription,
      severity: 'recommended',
      detail: hasDescription ? '卡片简介已填写' : '建议补充卡片简介（Description）',
    },
    {
      id: 'content-structure',
      label: '内容结构',
      complete: hasStructure,
      severity: 'recommended',
      detail: hasStructure ? '概览与核心功能列表已就绪' : '建议补充项目概览与至少 1 条核心功能',
    },
    {
      id: 'cover-links',
      label: '封面及链接',
      complete: hasCoverOrLinks,
      severity: 'recommended',
      detail: !coverValid || !githubValid || !liveValid
        ? '封面或外部链接格式无效，仅允许安全的 HTTP(S) 或站内路径'
        : draft.cover_image.trim()
          ? '已配置封面与安全链接'
          : '未设置封面（将展示主题色卡片）',
    },
    {
      id: 'multilingual',
      label: '多语言翻译完整性',
      complete: languages.zh.displayStatus === 'complete' && missingLangs.length === 0,
      severity: 'info',
      detail: missingLangs.length === 0 && languages.zh.displayStatus === 'complete'
        ? '中 / 英 / 日三语均已保存并验证完成'
        : `中文：${languages.zh.statusLabel}${missingLangs.length ? ` · ${missingLangs.join(' · ')}` : ''}`,
    },
    {
      id: 'security-validation',
      label: '安全及内容校验',
      complete: securityValid,
      severity: 'required',
      detail: securityMessage,
    },
  ];

  const canSave = hasTitleAndSlug && securityValid && Number.isInteger(draft.sort_order);

  return {
    checks,
    languages,
    securityValid,
    securityMessage,
    canSaveDraft: canSave,
    canPublish: canSave,
  };
}

export function evaluateArticlePublishChecks(
  draft: ArticleDraftShape,
  savedRecord: ArticleRecord | null,
  serializeForCheck: (draft: ArticleDraftShape) => ArticleDraftShape
): ContentPublishCheckReport {
  const languages = evaluateArticleTranslationStates(draft, savedRecord);

  let securityValid = true;
  let securityMessage = '字段长度、正文 Schema 与 JSON 结构校验通过';
  try {
    const payload = serializeForCheck(draft);
    validateArticleInput(payload, true);
  } catch (error) {
    securityValid = false;
    securityMessage = error instanceof Error ? error.message : '内容校验未通过';
  }

  const hasTitleAndSlug = Boolean(draft.title.trim() && draft.slug.trim());
  const hasExcerpt = Boolean(draft.excerpt.trim());
  const hasSections = Boolean(
    draft.content.lead.trim()
    && draft.content.sections.some(section =>
      Boolean(
        section.body?.some(text => text.trim())
        || section.code?.snippet?.trim()
        || section.quote?.trim()
        || section.table
        || section.callout?.text?.trim()
      )
    )
  );
  const hasMetadata = Boolean(draft.date.trim() && draft.read_time.trim() && draft.category.trim());

  const missingLangs = (['en', 'ja'] as const)
    .filter(lang => languages[lang].displayStatus !== 'complete')
    .map(lang => `${lang.toUpperCase()}: ${languages[lang].statusLabel}`);

  const checks: PublishCheckItem[] = [
    {
      id: 'title-slug',
      label: '标题与 Slug',
      complete: hasTitleAndSlug,
      severity: 'required',
      detail: hasTitleAndSlug ? '中文标题与唯一 Slug 已填写' : '中文标题与 Slug 为必填项',
    },
    {
      id: 'card-intro',
      label: '卡片介绍',
      complete: hasExcerpt,
      severity: 'recommended',
      detail: hasExcerpt ? '卡片摘要已填写' : '建议补充卡片摘要（Excerpt）',
    },
    {
      id: 'content-structure',
      label: '内容结构',
      complete: hasSections,
      severity: 'recommended',
      detail: hasSections ? `导语与 ${draft.content.sections.length} 个正文小节已就绪` : '建议补充全文导语与正文小节',
    },
    {
      id: 'cover-links',
      label: '归档与元信息',
      complete: hasMetadata,
      severity: 'recommended',
      detail: hasMetadata ? `${draft.date} · ${draft.read_time} · ${draft.category}` : '建议确认发布日期、阅读时长与分类名称',
    },
    {
      id: 'multilingual',
      label: '多语言翻译完整性',
      complete: languages.zh.displayStatus === 'complete' && missingLangs.length === 0,
      severity: 'info',
      detail: missingLangs.length === 0 && languages.zh.displayStatus === 'complete'
        ? '中 / 英 / 日三语均已保存并验证完成'
        : `中文：${languages.zh.statusLabel}${missingLangs.length ? ` · ${missingLangs.join(' · ')}` : ''}`,
    },
    {
      id: 'security-validation',
      label: '安全及内容校验',
      complete: securityValid,
      severity: 'required',
      detail: securityMessage,
    },
  ];

  const canSave = hasTitleAndSlug && securityValid && Number.isInteger(draft.sort_order);

  return {
    checks,
    languages,
    securityValid,
    securityMessage,
    canSaveDraft: canSave,
    canPublish: canSave,
  };
}
