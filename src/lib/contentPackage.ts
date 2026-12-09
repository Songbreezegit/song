import { validateArticleInput, validateProjectInput } from './contentValidation';
import { safeExternalUrl, safeImageUrl } from './safeUrl';
import {
  evaluateArticleLanguageCompleteness,
  evaluateProjectLanguageCompleteness,
  getArticleLanguageFields,
  getProjectLanguageFields,
  normalizeArticleSection,
  serializeArticleTranslationEntry,
  serializeProjectTranslationEntry,
  type ArticleDraftShape,
  type LanguageCompletenessResult,
  type ProjectDraftShape,
} from './contentI18n';
import type { Article } from '../data/portfolioData';
import type {
  ArticleRecord,
  ContentLanguage,
  ProjectRecord,
  ProjectTranslations,
  ArticleTranslations,
} from '../types/database';

export const CONTENT_PACKAGE_SCHEMA_VERSION = '1.0';
export type ContentPackageKind = 'project' | 'article';

export interface LinkCheckResult {
  field: 'cover_image' | 'github_url' | 'live_url';
  label: string;
  value: string;
  status: 'valid' | 'empty' | 'invalid';
  message: string;
}

export interface ParsedProjectPackage {
  kind: 'project';
  schemaVersion: string;
  draft: ProjectDraftShape;
  completeness: Record<ContentLanguage, LanguageCompletenessResult>;
  linkChecks: LinkCheckResult[];
  warnings: string[];
}

export interface ParsedArticlePackage {
  kind: 'article';
  schemaVersion: string;
  draft: ArticleDraftShape;
  completeness: Record<ContentLanguage, LanguageCompletenessResult>;
  linkChecks: LinkCheckResult[];
  warnings: string[];
}

export type ParsedContentPackage = ParsedProjectPackage | ParsedArticlePackage;

export interface PackageDiffItem {
  key: string;
  scope: string;
  label: string;
  before: string;
  after: string;
  changed: boolean;
}

const projectPackageAllowedKeys = new Set([
  'schemaVersion', 'kind', 'slug', 'status', 'sort_order', 'featured',
  'category', 'year', 'tech_stack', 'github_url', 'live_url', 'cover_image',
  'image_theme', 'zh', 'en', 'ja',
]);

const articlePackageAllowedKeys = new Set([
  'schemaVersion', 'kind', 'slug', 'status', 'sort_order', 'date',
  'year', 'read_time', 'category_slug', 'zh', 'en', 'ja',
]);

function expectObject(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${label}必须是 JSON 对象。`);
  }
  return value as Record<string, unknown>;
}

function readOptionalString(obj: Record<string, unknown>, key: string, fallback = ''): string {
  if (!(key in obj) || obj[key] === undefined || obj[key] === null) return fallback;
  if (typeof obj[key] !== 'string') throw new Error(`字段 ${key} 必须是字符串。`);
  return obj[key] as string;
}

function readOptionalBoolean(obj: Record<string, unknown>, key: string, fallback = false): boolean {
  if (!(key in obj) || obj[key] === undefined) return fallback;
  if (typeof obj[key] !== 'boolean') throw new Error(`字段 ${key} 必须是布尔值。`);
  return obj[key] as boolean;
}

function readOptionalInteger(obj: Record<string, unknown>, key: string, fallback = 0): number {
  if (!(key in obj) || obj[key] === undefined) return fallback;
  if (!Number.isInteger(obj[key])) throw new Error(`字段 ${key} 必须是整数。`);
  return obj[key] as number;
}

function readOptionalStringArray(obj: Record<string, unknown>, key: string): string[] {
  if (!(key in obj) || obj[key] === undefined) return [];
  if (!Array.isArray(obj[key]) || !(obj[key] as unknown[]).every(item => typeof item === 'string')) {
    throw new Error(`字段 ${key} 必须是字符串数组。`);
  }
  return obj[key] as string[];
}

function readProjectChallenges(obj: Record<string, unknown>): { challenge: string; solution: string }[] {
  if (!('challenges_solutions' in obj) || obj.challenges_solutions === undefined) return [];
  if (!Array.isArray(obj.challenges_solutions)) {
    throw new Error('challenges_solutions 必须是对象数组。');
  }
  return obj.challenges_solutions.map((item, idx) => {
    const entry = expectObject(item, `challenges_solutions[${idx + 1}]`);
    for (const k of Object.keys(entry)) {
      if (k !== 'challenge' && k !== 'solution') {
        throw new Error(`challenges_solutions[${idx + 1}].${k} 不是支持的字段。`);
      }
    }
    return {
      challenge: readOptionalString(entry, 'challenge'),
      solution: readOptionalString(entry, 'solution'),
    };
  });
}

function readProjectLocaleObject(raw: unknown, lang: ContentLanguage) {
  const obj = expectObject(raw, `项目[${lang}]`);
  const allowed = new Set([
    'title', 'subtitle', 'tagline', 'category_label', 'description',
    'overview', 'features', 'development_notes', 'challenges_solutions',
  ]);
  for (const k of Object.keys(obj)) {
    if (!allowed.has(k)) throw new Error(`项目[${lang}].${k} 不是支持的字段。`);
  }
  return {
    title: readOptionalString(obj, 'title'),
    subtitle: readOptionalString(obj, 'subtitle'),
    tagline: readOptionalString(obj, 'tagline'),
    category_label: readOptionalString(obj, 'category_label'),
    description: readOptionalString(obj, 'description'),
    overview: readOptionalString(obj, 'overview'),
    features: readOptionalStringArray(obj, 'features'),
    development_notes: readOptionalString(obj, 'development_notes'),
    challenges_solutions: readProjectChallenges(obj),
  };
}

function readArticleContent(raw: unknown, label: string): Article['content'] {
  if (raw === undefined) return { lead: '', sections: [] };
  const obj = expectObject(raw, label);
  for (const k of Object.keys(obj)) {
    if (k !== 'lead' && k !== 'sections') throw new Error(`${label}.${k} 不是支持的字段。`);
  }
  const lead = readOptionalString(obj, 'lead');
  if (!('sections' in obj) || obj.sections === undefined) return { lead, sections: [] };
  if (!Array.isArray(obj.sections)) throw new Error(`${label}.sections 必须是数组。`);
  const sections = obj.sections.map((rawSec, idx) => {
    const secObj = expectObject(rawSec, `${label}.sections[${idx + 1}]`);
    const allowedSec = new Set(['heading', 'body', 'quote', 'code', 'table', 'callout']);
    for (const k of Object.keys(secObj)) {
      if (!allowedSec.has(k)) throw new Error(`${label}.sections[${idx + 1}].${k} 不是支持的字段。`);
    }
    if (!('body' in secObj) || !Array.isArray(secObj.body)) {
      throw new Error(`${label}.sections[${idx + 1}].body 必须是字符串数组。`);
    }
    const normalized = normalizeArticleSection(secObj);
    if (!normalized) throw new Error(`${label}.sections[${idx + 1}] 格式无效。`);
    return normalized;
  });
  return { lead, sections };
}

function readArticleLocaleObject(raw: unknown, lang: ContentLanguage) {
  const obj = expectObject(raw, `笔记[${lang}]`);
  const allowed = new Set(['title', 'subtitle', 'category', 'tags', 'excerpt', 'content']);
  for (const k of Object.keys(obj)) {
    if (!allowed.has(k)) throw new Error(`笔记[${lang}].${k} 不是支持的字段。`);
  }
  return {
    title: readOptionalString(obj, 'title'),
    subtitle: readOptionalString(obj, 'subtitle'),
    category: readOptionalString(obj, 'category'),
    tags: readOptionalStringArray(obj, 'tags'),
    excerpt: readOptionalString(obj, 'excerpt'),
    content: readArticleContent(obj.content, `笔记[${lang}].content`),
  };
}

export function checkProjectLinks(draft: Pick<ProjectDraftShape, 'cover_image' | 'github_url' | 'live_url'>): LinkCheckResult[] {
  const cover = draft.cover_image.trim();
  const github = draft.github_url.trim();
  const live = draft.live_url.trim();
  return [
    {
      field: 'cover_image',
      label: '封面图片',
      value: cover,
      status: !cover ? 'empty' : safeImageUrl(cover) ? 'valid' : 'invalid',
      message: !cover ? '未设置封面（前台将使用项目视觉主题色卡片）' : safeImageUrl(cover) ? '封面路径/地址格式有效' : '封面必须是 HTTP(S) 图片地址或站内绝对路径',
    },
    {
      field: 'github_url',
      label: 'GitHub 仓库链接',
      value: github,
      status: !github ? 'empty' : safeExternalUrl(github) ? 'valid' : 'invalid',
      message: !github ? '未设置源码链接' : safeExternalUrl(github) ? 'HTTP(S) 链接安全有效' : '必须是有效的 HTTP(S) 地址',
    },
    {
      field: 'live_url',
      label: '项目官网链接',
      value: live,
      status: !live ? 'empty' : safeExternalUrl(live) ? 'valid' : 'invalid',
      message: !live ? '未设置项目官网链接（可选）' : safeExternalUrl(live) ? 'HTTP(S) 链接安全有效' : '必须是有效的 HTTP(S) 地址',
    },
  ];
}

export function parseContentPackageJson(rawText: string): ParsedContentPackage {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('请先粘贴或上传 Gemini 生成的 JSON 内容包。');
  }
  if (new TextEncoder().encode(trimmed).byteLength > 1024 * 1024) {
    throw new Error('内容包体积不能超过 1 MiB。');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (error) {
    const detail = error instanceof Error ? error.message : '语法错误';
    throw new Error(`JSON 解析失败：${detail}`);
  }

  const root = expectObject(parsed, '内容包根节点');
  const schemaVersion = readOptionalString(root, 'schemaVersion', CONTENT_PACKAGE_SCHEMA_VERSION);
  if (schemaVersion !== CONTENT_PACKAGE_SCHEMA_VERSION) {
    throw new Error(`不支持的 schemaVersion "${schemaVersion}"，当前支持 "${CONTENT_PACKAGE_SCHEMA_VERSION}"。`);
  }

  const kind = root.kind;
  if (kind !== 'project' && kind !== 'article') {
    throw new Error('内容包必须指定 kind 为 "project" 或 "article"。');
  }

  if (!('zh' in root) || !root.zh) {
    throw new Error('内容包缺少必填的中文基础内容字段 "zh"。');
  }

  if (kind === 'project') {
    for (const k of Object.keys(root)) {
      if (!projectPackageAllowedKeys.has(k)) {
        throw new Error(`项目内容包包含不支持的字段 "${k}"。`);
      }
    }

    const zh = readProjectLocaleObject(root.zh, 'zh');
    const translations: ProjectTranslations = {};
    if ('en' in root && root.en !== undefined && root.en !== null) {
      const en = serializeProjectTranslationEntry(readProjectLocaleObject(root.en, 'en'));
      if (en) translations.en = en;
    }
    if ('ja' in root && root.ja !== undefined && root.ja !== null) {
      const ja = serializeProjectTranslationEntry(readProjectLocaleObject(root.ja, 'ja'));
      if (ja) translations.ja = ja;
    }

    const rawTheme = root.image_theme ? expectObject(root.image_theme, 'image_theme') : {};
    const image_theme = {
      bgColor: readOptionalString(rawTheme, 'bgColor', '#0F172A'),
      accentColor: readOptionalString(rawTheme, 'accentColor', '#38BDF8'),
      type: (readOptionalString(rawTheme, 'type', 'browser')) as ProjectDraftShape['image_theme']['type'],
    };

    const draft: ProjectDraftShape = {
      slug: readOptionalString(root, 'slug').trim(),
      title: zh.title.trim(),
      subtitle: zh.subtitle.trim(),
      tagline: zh.tagline.trim(),
      category: (readOptionalString(root, 'category', 'web')) as ProjectDraftShape['category'],
      category_label: zh.category_label.trim(),
      year: readOptionalString(root, 'year', String(new Date().getFullYear())).trim(),
      featured: readOptionalBoolean(root, 'featured', false),
      description: zh.description.trim(),
      overview: zh.overview.trim(),
      features: zh.features.map(f => f.trim()).filter(Boolean),
      development_notes: zh.development_notes.trim(),
      challenges_solutions: zh.challenges_solutions
        .map(c => ({ challenge: c.challenge.trim(), solution: c.solution.trim() }))
        .filter(c => c.challenge || c.solution),
      tech_stack: readOptionalStringArray(root, 'tech_stack').map(t => t.trim()).filter(Boolean),
      github_url: readOptionalString(root, 'github_url').trim(),
      live_url: readOptionalString(root, 'live_url').trim(),
      cover_image: readOptionalString(root, 'cover_image').trim(),
      image_theme,
      translations,
      status: (readOptionalString(root, 'status', 'draft')) as ProjectDraftShape['status'],
      sort_order: readOptionalInteger(root, 'sort_order', 0),
    };

    validateProjectInput(draft, true);

    const completeness = {
      zh: evaluateProjectLanguageCompleteness(draft, 'zh'),
      en: evaluateProjectLanguageCompleteness(draft, 'en'),
      ja: evaluateProjectLanguageCompleteness(draft, 'ja'),
    };
    const linkChecks = checkProjectLinks(draft);
    const warnings: string[] = [];
    if (completeness.zh.status !== 'complete') {
      warnings.push(`中文基础内容未完整（缺少：${completeness.zh.missingFields.join('、')}）`);
    }
    if (completeness.en.status !== 'complete') {
      warnings.push(completeness.en.status === 'missing'
        ? '缺少 English 翻译（将回退显示中文内容）'
        : `English 翻译未完成（缺少：${completeness.en.missingFields.join('、')}）`);
    }
    if (completeness.ja.status !== 'complete') {
      warnings.push(completeness.ja.status === 'missing'
        ? '缺少 日本語 翻译（将按 日→英→中 回退显示）'
        : `日本語 翻译未完成（缺少：${completeness.ja.missingFields.join('、')}）`);
    }
    if (!draft.cover_image) {
      warnings.push('未提供封面图片 cover_image，前台将展示主题占位样式');
    }

    return { kind: 'project', schemaVersion, draft, completeness, linkChecks, warnings };
  }

  for (const k of Object.keys(root)) {
    if (!articlePackageAllowedKeys.has(k)) {
      throw new Error(`笔记内容包包含不支持的字段 "${k}"。`);
    }
  }

  const now = new Date();
  const defaultDate = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`;
  const zh = readArticleLocaleObject(root.zh, 'zh');
  const translations: ArticleTranslations = {};
  if ('en' in root && root.en !== undefined && root.en !== null) {
    const en = serializeArticleTranslationEntry(readArticleLocaleObject(root.en, 'en'));
    if (en) translations.en = en;
  }
  if ('ja' in root && root.ja !== undefined && root.ja !== null) {
    const ja = serializeArticleTranslationEntry(readArticleLocaleObject(root.ja, 'ja'));
    if (ja) translations.ja = ja;
  }

  const draft: ArticleDraftShape = {
    slug: readOptionalString(root, 'slug').trim(),
    title: zh.title.trim(),
    subtitle: zh.subtitle.trim(),
    date: readOptionalString(root, 'date', defaultDate).trim(),
    year: readOptionalString(root, 'year', String(now.getFullYear())).trim(),
    category: zh.category.trim() || '思考',
    category_slug: (readOptionalString(root, 'category_slug', 'notes')) as ArticleDraftShape['category_slug'],
    tags: zh.tags.map(t => t.trim()).filter(Boolean),
    read_time: readOptionalString(root, 'read_time', '3 min').trim(),
    excerpt: zh.excerpt.trim(),
    content: serializeArticleTranslationEntry(zh)?.content || { lead: zh.content.lead.trim(), sections: [] },
    translations,
    status: (readOptionalString(root, 'status', 'draft')) as ArticleDraftShape['status'],
    sort_order: readOptionalInteger(root, 'sort_order', 0),
  };

  validateArticleInput(draft, true);

  const completeness = {
    zh: evaluateArticleLanguageCompleteness(draft, 'zh'),
    en: evaluateArticleLanguageCompleteness(draft, 'en'),
    ja: evaluateArticleLanguageCompleteness(draft, 'ja'),
  };
  const warnings: string[] = [];
  if (completeness.zh.status !== 'complete') {
    warnings.push(`中文基础内容未完整（缺少：${completeness.zh.missingFields.join('、')}）`);
  }
  if (completeness.en.status !== 'complete') {
    warnings.push(completeness.en.status === 'missing'
      ? '缺少 English 翻译（英文站将显示中文回退提示）'
      : `English 翻译未完成（缺少：${completeness.en.missingFields.join('、')}）`);
  }
  if (completeness.ja.status !== 'complete') {
    warnings.push(completeness.ja.status === 'missing'
      ? '缺少 日本語 翻译（日文站将按 日→英→中 回退显示）'
      : `日本語 翻译未完成（缺少：${completeness.ja.missingFields.join('、')}）`);
  }

  return { kind: 'article', schemaVersion, draft, completeness, linkChecks: [], warnings };
}

function summarizeValue(val: unknown): string {
  if (val === undefined || val === null) return '（空）';
  if (typeof val === 'string') return val.trim() ? val.trim() : '（空）';
  if (Array.isArray(val)) return val.length ? `${val.length} 项：${val.slice(0, 2).map(item => typeof item === 'string' ? item : JSON.stringify(item)).join(' / ')}${val.length > 2 ? '…' : ''}` : '（空列表）';
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}

export function mergeIncomingProjectTranslations(
  existing: ProjectRecord,
  incoming: ProjectDraftShape,
  preserveMissingLanguages: boolean
): ProjectDraftShape {
  if (!preserveMissingLanguages) return incoming;
  const merged: ProjectTranslations = { ...(existing.translations || {}) };
  if (incoming.translations?.en) merged.en = incoming.translations.en;
  if (incoming.translations?.ja) merged.ja = incoming.translations.ja;
  return { ...incoming, translations: merged };
}

export function mergeIncomingArticleTranslations(
  existing: ArticleRecord,
  incoming: ArticleDraftShape,
  preserveMissingLanguages: boolean
): ArticleDraftShape {
  if (!preserveMissingLanguages) return incoming;
  const merged: ArticleTranslations = { ...(existing.translations || {}) };
  if (incoming.translations?.en) merged.en = incoming.translations.en;
  if (incoming.translations?.ja) merged.ja = incoming.translations.ja;
  return { ...incoming, translations: merged };
}

export function diffProjectWithExisting(existing: ProjectRecord, incoming: ProjectDraftShape): PackageDiffItem[] {
  const diffs: PackageDiffItem[] = [];
  const push = (key: string, scope: string, label: string, beforeVal: unknown, afterVal: unknown) => {
    const before = summarizeValue(beforeVal);
    const after = summarizeValue(afterVal);
    diffs.push({ key, scope, label, before, after, changed: JSON.stringify(beforeVal ?? null) !== JSON.stringify(afterVal ?? null) });
  };

  push('category', '共享配置', '主分类', existing.category, incoming.category);
  push('year', '共享配置', '年份', existing.year, incoming.year);
  push('featured', '共享配置', '精选标记', existing.featured, incoming.featured);
  push('tech_stack', '共享配置', '技术栈', existing.tech_stack, incoming.tech_stack);
  push('cover_image', '共享配置', '封面图片', existing.cover_image, incoming.cover_image);
  push('github_url', '共享配置', 'GitHub 链接', existing.github_url, incoming.github_url);
  push('live_url', '共享配置', '项目官网', existing.live_url, incoming.live_url);

  for (const lang of ['zh', 'en', 'ja'] as const) {
    const oldFields = getProjectLanguageFields(existing, lang);
    const newFields = getProjectLanguageFields(incoming, lang);
    const scope = lang === 'zh' ? '中文' : lang === 'en' ? 'English' : '日本語';
    push(`${lang}.title`, scope, '名称', oldFields.title, newFields.title);
    push(`${lang}.subtitle`, scope, '副标题', oldFields.subtitle, newFields.subtitle);
    push(`${lang}.tagline`, scope, '定位', oldFields.tagline, newFields.tagline);
    push(`${lang}.description`, scope, '卡片简介', oldFields.description, newFields.description);
    push(`${lang}.overview`, scope, '概览', oldFields.overview, newFields.overview);
    push(`${lang}.features`, scope, '核心功能', oldFields.features, newFields.features);
    push(`${lang}.development_notes`, scope, '工程思考', oldFields.development_notes, newFields.development_notes);
  }
  return diffs;
}

export function diffArticleWithExisting(existing: ArticleRecord, incoming: ArticleDraftShape): PackageDiffItem[] {
  const diffs: PackageDiffItem[] = [];
  const push = (key: string, scope: string, label: string, beforeVal: unknown, afterVal: unknown) => {
    const before = summarizeValue(beforeVal);
    const after = summarizeValue(afterVal);
    diffs.push({ key, scope, label, before, after, changed: JSON.stringify(beforeVal ?? null) !== JSON.stringify(afterVal ?? null) });
  };

  push('category_slug', '共享配置', '分类分组', existing.category_slug, incoming.category_slug);
  push('date', '共享配置', '发布日期', existing.date, incoming.date);
  push('year', '共享配置', '年份', existing.year, incoming.year);
  push('read_time', '共享配置', '阅读时长', existing.read_time, incoming.read_time);

  for (const lang of ['zh', 'en', 'ja'] as const) {
    const oldFields = getArticleLanguageFields(existing, lang);
    const newFields = getArticleLanguageFields(incoming, lang);
    const scope = lang === 'zh' ? '中文' : lang === 'en' ? 'English' : '日本語';
    push(`${lang}.title`, scope, '标题', oldFields.title, newFields.title);
    push(`${lang}.subtitle`, scope, '副标题', oldFields.subtitle, newFields.subtitle);
    push(`${lang}.category`, scope, '分类名称', oldFields.category, newFields.category);
    push(`${lang}.tags`, scope, '标签', oldFields.tags, newFields.tags);
    push(`${lang}.excerpt`, scope, '摘要', oldFields.excerpt, newFields.excerpt);
    push(`${lang}.lead`, scope, '导语', oldFields.content.lead, newFields.content.lead);
    push(`${lang}.sections`, scope, '正文小节数', oldFields.content.sections.length, newFields.content.sections.length);
  }
  return diffs;
}

export const SAMPLE_PROJECT_PACKAGE_JSON = JSON.stringify({
  schemaVersion: '1.0',
  kind: 'project',
  slug: 'stilldue',
  status: 'draft',
  sort_order: 1,
  featured: true,
  category: 'android',
  year: '2026',
  tech_stack: ['Android', 'Kotlin', 'Jetpack Compose', 'Room', 'Material 3'],
  github_url: '',
  live_url: 'https://stilldue.songisle.xyz/',
  cover_image: '',
  image_theme: { bgColor: '#1E293B', accentColor: '#38BDF8', type: 'mobile' },
  zh: {
    title: 'StillDue',
    subtitle: '未完成的事，会再提醒你',
    tagline: '随手记下，到时提醒，让重要的事不再被遗忘',
    category_label: 'Android / Compose',
    description: '专注于持续提醒与子清单管理的 Android 原生应用，支持快速记录、稍后提醒与重复周期。',
    overview: 'StillDue 是一款以“持续提醒直到完成”为核心的 Android 提醒应用。通过 Today、Later、Done 清晰分区，结合系统分享快速记录与多层级子清单，让重要事项既不被错过，也不过度打扰。',
    features: [
      '持续提醒：按预设有限间隔再次提醒，直到完成或手动推迟',
      '快速记录：支持通过 Android 系统分享直接保存纯文字与网页链接',
      '子清单与重复提醒：支持每天、每周循环及多步骤任务拆解',
    ],
    development_notes: '使用 Kotlin、Jetpack Compose 与 Material 3 构建，强调低功耗离线可用与克制的通知节奏。',
    challenges_solutions: [
      {
        challenge: '确保重要提醒在系统省电策略下仍尽量准时触达，同时避免无限闹钟打扰。',
        solution: '结合有限间隔的持续提醒调度与权限引导检查，允许用户按需求选择稍后提醒或一键完成。',
      },
    ],
  },
  en: {
    title: 'StillDue',
    subtitle: 'Reminders that come back',
    tagline: 'Capture what matters, stay reminded, and get things done',
    category_label: 'Android / Kotlin',
    description: 'A focused Android reminder app featuring persistent alerts, quick capture from share sheets, repeating schedules, and checklists.',
    overview: 'StillDue keeps unfinished tasks from slipping through the cracks. Organized around Today, Later, and Done views, it pairs finite persistent reminders with quick system share capture and checklists.',
    features: [
      'Persistent reminders: resurfaces at defined intervals until marked done or snoozed',
      'Quick capture: save shared plain text and web links directly from Android Share',
      'Checklists & recurrence: break tasks down into steps and daily or weekly schedules',
    ],
    development_notes: 'Built natively with Kotlin, Jetpack Compose, and Material 3 for offline-first reliability and calm notification pacing.',
    challenges_solutions: [
      {
        challenge: 'Keeping reminders dependable across OEM battery policies without feeling like an endless alarm.',
        solution: 'Designed finite persistent reminder intervals paired with in-app permission diagnostics and one-tap Snooze/Done actions.',
      },
    ],
  },
  ja: {
    title: 'StillDue',
    subtitle: '未完了の予定を、もう一度リマインド',
    tagline: '思いついた瞬間に記録し、やり終えるまでそっと知らせるリマインダー',
    category_label: 'Android / Kotlin',
    description: '継続リマインド、システム共有からのクイック記録、チェックリスト、繰り返し予定を備えた Android リマインダーアプリ。',
    overview: 'StillDue は「完了するまで忘れない」ことにフォーカスした Android アプリです。Today・Later・Done の 3 つの視点でタスクを整理し、節度ある間隔の再通知とチェックリストで日々の抜け漏れを防ぎます。',
    features: [
      '継続リマインド：完了またはスヌーズするまで設定した間隔で再通知',
      'クイック記録：Android の共有メニューからテキストやリンクを素早く保存',
      'チェックリスト＆繰り返し：手順の分解と日次・週次の繰り返し予定に対応',
    ],
    development_notes: 'Kotlin、Jetpack Compose、Material 3 で構築し、オフライン中心の安定した動作と落ち着いた通知体験を重視しています。',
    challenges_solutions: [
      {
        challenge: '端末の省電力制限下でも通知の確実性を保ちつつ、鳴り続けるアラームのような煩わしさを避けること。',
        solution: '回数・間隔を制御した継続リマインド設計とアプリ内の権限チェックを組み合わせ、ワンタップでスヌーズ・完了できるようにしました。',
      },
    ],
  },
}, null, 2);

export const SAMPLE_ARTICLE_PACKAGE_JSON = JSON.stringify({
  schemaVersion: '1.0',
  kind: 'article',
  slug: 'multilingual-cms-workflow',
  status: 'draft',
  sort_order: 0,
  date: '2026.12.10',
  year: '2026',
  read_time: '4 min',
  category_slug: 'development',
  zh: {
    title: '把多语言内容管理放进同一个工作台',
    subtitle: '用结构化内容包与清晰的状态边界减少重复劳动',
    category: '工程实践',
    tags: ['CMS', '多语言', '工作流'],
    excerpt: '在保留中文主库与既有 URL 结构的前提下，通过 JSONB 扩展与结构化导入让中英日三语发布更可控。',
    content: {
      lead: '内容管理最容易出错的地方，往往不是写不出字，而是多种语言和多次修改之间渐渐失去了同步。',
      sections: [
        {
          heading: '一、共享骨架，独立表达',
          body: [
            '封面、Slug、技术栈和发布状态只维护一次；中文、英文、日文的文案在各自独立的区域编写与校验。',
          ],
          callout: { type: 'tip', text: '英文与日文允许作为未完成草稿暂存，但状态标识绝不误报为已完成。' },
        },
      ],
    },
  },
  en: {
    title: 'Bringing Multilingual Publishing into One Calm Workspace',
    subtitle: 'Structured JSON packages and honest translation states without duplicating metadata',
    category: 'Engineering',
    tags: ['CMS', 'i18n', 'Workflow'],
    excerpt: 'Extending a Chinese-first CMS with JSONB translations, per-language checks, and preview-first structured imports.',
    content: {
      lead: 'The hardest part of multilingual publishing is rarely writing copy—it is keeping metadata, links, and translation readiness honest over time.',
      sections: [
        {
          heading: '1. Shared Skeleton, Independent Copy',
          body: [
            'Slugs, covers, tech stacks, and publication states live in one shared place, while Chinese, English, and Japanese prose stay isolated per language tab.',
          ],
          callout: { type: 'tip', text: 'Partial English or Japanese drafts can be saved safely while remaining clearly flagged as incomplete.' },
        },
      ],
    },
  },
  ja: {
    title: '多言語コンテンツ管理をひとつのワークスペースに',
    subtitle: '構造化パッケージと正直な翻訳ステータスで重複作業をなくす',
    category: 'エンジニアリング',
    tags: ['CMS', '多言語', 'ワークフロー'],
    excerpt: '既存の日本語・英語・中国語構成と URL を保ったまま、JSONB 拡張とプレビュー付きインポートで公開フローを整えました。',
    content: {
      lead: '多言語サイトの運用で崩れやすいのは文章そのものよりも、メタ情報と翻訳の進捗管理です。',
      sections: [
        {
          heading: '1. 共通メタ情報と独立した本文編集',
          body: [
            'Slug やカバー画像、公開状態は一度だけ管理し、中国語・英語・日本語のテキストはそれぞれのタブで独立して編集・検証します。',
          ],
          callout: { type: 'tip', text: '英語や日本語が未完成でも下書き保存できますが、完了済みとして誤表示されることはありません。' },
        },
      ],
    },
  },
}, null, 2);
