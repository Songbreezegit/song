import { validateArticleInput, validateProjectInput } from './contentValidation';
import { safeExternalUrl, safeImageUrl } from './safeUrl';
import {
  evaluateArticleLanguageCompleteness,
  evaluateProjectLanguageCompleteness,
  getArticleLanguageFields,
  getProjectLanguageFields,
  normalizeArticleSection,
  serializeArticleSection,
  serializeArticleTranslationEntry,
  serializeProjectTranslationEntry,
  type ArticleDraftShape,
  type ArticleEditableFields,
  type LanguageCompletenessResult,
  type ProjectDraftShape,
  type ProjectEditableFields,
} from './contentI18n';
import type { Article } from '../data/portfolioData';
import type {
  ArticleRecord,
  ArticleTranslations,
  ContentLanguage,
  ContentStatus,
  ProjectRecord,
  ProjectTranslationFields,
  ProjectTranslations,
} from '../types/database';

export const CONTENT_PACKAGE_SCHEMA_VERSION = '1.0';
export type ContentPackageKind = 'project' | 'article';
export type ContentPackageMode = 'auto' | 'create' | 'update';
export type DiffOperation = 'unchanged' | 'add' | 'update' | 'clear' | 'remove';

export interface LinkCheckResult {
  field: 'cover_image' | 'github_url' | 'live_url';
  label: string;
  value: string;
  status: 'valid' | 'empty' | 'invalid';
  message: string;
}

export interface PackageDiffItem {
  key: string;
  scope: string;
  label: string;
  before: string;
  after: string;
  changed: boolean;
  op: DiffOperation;
}

export interface ProjectPackagePatch {
  mode: ContentPackageMode;
  clearFields: string[];
  shared: {
    status?: ProjectDraftShape['status'];
    sort_order?: number;
    featured?: boolean;
    category?: ProjectDraftShape['category'];
    year?: string;
    tech_stack?: string[];
    github_url?: string;
    live_url?: string;
    cover_image?: string;
    image_theme?: Partial<ProjectDraftShape['image_theme']>;
  };
  zh: Partial<ProjectTranslationFields>;
  en?: Partial<ProjectTranslationFields>;
  ja?: Partial<ProjectTranslationFields>;
  hasZh: boolean;
  hasEn: boolean;
  hasJa: boolean;
}

export interface ArticleLocalePatch {
  title?: string;
  subtitle?: string;
  category?: string;
  tags?: string[];
  excerpt?: string;
  content?: {
    lead?: string;
    sections?: Article['content']['sections'];
  };
}

export interface ArticlePackagePatch {
  mode: ContentPackageMode;
  clearFields: string[];
  shared: {
    status?: ArticleDraftShape['status'];
    sort_order?: number;
    category_slug?: ArticleDraftShape['category_slug'];
    date?: string;
    year?: string;
    read_time?: string;
  };
  zh: ArticleLocalePatch;
  en?: ArticleLocalePatch;
  ja?: ArticleLocalePatch;
  hasZh: boolean;
  hasEn: boolean;
  hasJa: boolean;
}

export interface ParsedProjectPackage {
  kind: 'project';
  schemaVersion: string;
  mode: ContentPackageMode;
  requiresExistingRecord: boolean;
  draft: ProjectDraftShape;
  patch: ProjectPackagePatch;
  completeness: Record<ContentLanguage, LanguageCompletenessResult>;
  linkChecks: LinkCheckResult[];
  warnings: string[];
}

export interface ParsedArticlePackage {
  kind: 'article';
  schemaVersion: string;
  mode: ContentPackageMode;
  requiresExistingRecord: boolean;
  draft: ArticleDraftShape;
  patch: ArticlePackagePatch;
  completeness: Record<ContentLanguage, LanguageCompletenessResult>;
  linkChecks: LinkCheckResult[];
  warnings: string[];
}

export type ParsedContentPackage = ParsedProjectPackage | ParsedArticlePackage;

export interface PackageMergeResult<T> {
  draft: T;
  clearFields: string[];
  ignoredBlankFields: string[];
  preservedLanguages: ContentLanguage[];
}

const projectPackageAllowedKeys = new Set([
  'schemaVersion', 'kind', 'mode', 'clear_fields', 'slug', 'status', 'sort_order', 'featured',
  'category', 'year', 'tech_stack', 'github_url', 'live_url', 'cover_image',
  'image_theme', 'zh', 'en', 'ja',
]);

const articlePackageAllowedKeys = new Set([
  'schemaVersion', 'kind', 'mode', 'clear_fields', 'slug', 'status', 'sort_order', 'date',
  'year', 'read_time', 'category_slug', 'zh', 'en', 'ja',
]);

const projectClearablePaths = new Set([
  'year', 'tech_stack', 'github_url', 'live_url', 'cover_image', 'en', 'ja',
  ...[
    'zh.subtitle', 'zh.tagline', 'zh.category_label', 'zh.description', 'zh.overview',
    'zh.features', 'zh.development_notes', 'zh.challenges_solutions',
  ],
  ...(['en', 'ja'] as const).flatMap(lang => [
    `${lang}.title`, `${lang}.subtitle`, `${lang}.tagline`, `${lang}.category_label`,
    `${lang}.description`, `${lang}.overview`, `${lang}.features`,
    `${lang}.development_notes`, `${lang}.challenges_solutions`,
  ]),
]);

const articleClearablePaths = new Set([
  'date', 'year', 'read_time', 'en', 'ja',
  ...[
    'zh.subtitle', 'zh.category', 'zh.tags', 'zh.excerpt',
    'zh.content', 'zh.content.lead', 'zh.content.sections',
  ],
  ...(['en', 'ja'] as const).flatMap(lang => [
    `${lang}.title`, `${lang}.subtitle`, `${lang}.category`, `${lang}.tags`,
    `${lang}.excerpt`, `${lang}.content`, `${lang}.content.lead`, `${lang}.content.sections`,
  ]),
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

function readClearFields(obj: Record<string, unknown>, allowedPaths: Set<string>): Set<string> {
  const result = new Set<string>();
  if (!('clear_fields' in obj) || obj.clear_fields === undefined) return result;
  if (obj.clear_fields === null) throw new Error('字段 clear_fields 不能为 null。');
  if (!Array.isArray(obj.clear_fields) || !obj.clear_fields.every(item => typeof item === 'string')) {
    throw new Error('字段 clear_fields 必须是字符串数组。');
  }
  for (const rawPath of obj.clear_fields) {
    const path = rawPath.trim();
    if (!allowedPaths.has(path)) {
      throw new Error(`字段 clear_fields 包含不允许或不支持清空的路径 "${rawPath}"。`);
    }
    result.add(path);
  }
  return result;
}

function readNullableStringField(
  obj: Record<string, unknown>,
  key: string,
  clearPath: string,
  clearFields: Set<string>,
  label = key
): string | undefined {
  if (!(key in obj) || obj[key] === undefined) return undefined;
  if (obj[key] === null) {
    clearFields.add(clearPath);
    return '';
  }
  if (typeof obj[key] !== 'string') throw new Error(`字段 ${label} 必须是字符串。`);
  return (obj[key] as string).trim();
}

function readNullableStringArrayField(
  obj: Record<string, unknown>,
  key: string,
  clearPath: string,
  clearFields: Set<string>,
  label = key
): string[] | undefined {
  if (!(key in obj) || obj[key] === undefined) return undefined;
  if (obj[key] === null) {
    clearFields.add(clearPath);
    return [];
  }
  if (!Array.isArray(obj[key]) || !(obj[key] as unknown[]).every(item => typeof item === 'string')) {
    throw new Error(`字段 ${label} 必须是字符串数组。`);
  }
  return (obj[key] as string[]).map(item => item.trim()).filter(Boolean);
}

function readRequiredPresentString<T extends string>(obj: Record<string, unknown>, key: string): T | undefined {
  if (!(key in obj) || obj[key] === undefined) return undefined;
  if (obj[key] === null) throw new Error(`字段 ${key} 不允许为 null。`);
  if (typeof obj[key] !== 'string') throw new Error(`字段 ${key} 必须是字符串。`);
  return obj[key] as T;
}

function readRequiredPresentBoolean(obj: Record<string, unknown>, key: string): boolean | undefined {
  if (!(key in obj) || obj[key] === undefined) return undefined;
  if (obj[key] === null) throw new Error(`字段 ${key} 不允许为 null。`);
  if (typeof obj[key] !== 'boolean') throw new Error(`字段 ${key} 必须是布尔值。`);
  return obj[key] as boolean;
}

function readRequiredPresentInteger(obj: Record<string, unknown>, key: string): number | undefined {
  if (!(key in obj) || obj[key] === undefined) return undefined;
  if (obj[key] === null) throw new Error(`字段 ${key} 不允许为 null。`);
  if (!Number.isInteger(obj[key])) throw new Error(`字段 ${key} 必须是整数。`);
  return obj[key] as number;
}

function readProjectChallenges(
  obj: Record<string, unknown>,
  lang: ContentLanguage,
  clearFields: Set<string>
): { challenge: string; solution: string }[] | undefined {
  if (!('challenges_solutions' in obj) || obj.challenges_solutions === undefined) return undefined;
  if (obj.challenges_solutions === null) {
    clearFields.add(`${lang}.challenges_solutions`);
    return [];
  }
  if (!Array.isArray(obj.challenges_solutions)) {
    throw new Error(`项目[${lang}].challenges_solutions 必须是对象数组。`);
  }
  return obj.challenges_solutions
    .map((item, idx) => {
      const entry = expectObject(item, `项目[${lang}].challenges_solutions[${idx + 1}]`);
      for (const k of Object.keys(entry)) {
        if (k !== 'challenge' && k !== 'solution') {
          throw new Error(`challenges_solutions[${idx + 1}].${k} 不是支持的字段。`);
        }
      }
      return {
        challenge: readOptionalString(entry, 'challenge').trim(),
        solution: readOptionalString(entry, 'solution').trim(),
      };
    })
    .filter(item => item.challenge || item.solution);
}

function readProjectLocalePatch(
  raw: unknown,
  lang: ContentLanguage,
  clearFields: Set<string>
): Partial<ProjectTranslationFields> {
  const obj = expectObject(raw, `项目[${lang}]`);
  const allowed = new Set([
    'title', 'subtitle', 'tagline', 'category_label', 'description',
    'overview', 'features', 'development_notes', 'challenges_solutions',
  ]);
  for (const k of Object.keys(obj)) {
    if (!allowed.has(k)) throw new Error(`项目[${lang}].${k} 不是支持的字段。`);
  }

  const patch: Partial<ProjectTranslationFields> = {};
  if ('title' in obj && obj.title !== undefined) {
    if (obj.title === null) {
      if (lang === 'zh') throw new Error('项目[zh].title 为核心必填字段，不允许为 null。');
      clearFields.add(`${lang}.title`);
      patch.title = '';
    } else if (typeof obj.title !== 'string') {
      throw new Error(`项目[${lang}].title 必须是字符串。`);
    } else {
      patch.title = obj.title.trim();
    }
  }

  for (const key of ['subtitle', 'tagline', 'category_label', 'description', 'overview', 'development_notes'] as const) {
    const value = readNullableStringField(obj, key, `${lang}.${key}`, clearFields, `项目[${lang}].${key}`);
    if (value !== undefined) patch[key] = value;
  }

  const features = readNullableStringArrayField(obj, 'features', `${lang}.features`, clearFields, `项目[${lang}].features`);
  if (features !== undefined) patch.features = features;

  const challenges = readProjectChallenges(obj, lang, clearFields);
  if (challenges !== undefined) patch.challenges_solutions = challenges;

  return patch;
}

function readArticleContentPatch(
  obj: Record<string, unknown>,
  lang: ContentLanguage,
  clearFields: Set<string>
): ArticleLocalePatch['content'] | undefined {
  if (!('content' in obj) || obj.content === undefined) return undefined;
  if (obj.content === null) {
    clearFields.add(`${lang}.content`);
    return { lead: '', sections: [] };
  }

  const label = `笔记[${lang}].content`;
  const contentObj = expectObject(obj.content, label);
  for (const k of Object.keys(contentObj)) {
    if (k !== 'lead' && k !== 'sections') throw new Error(`${label}.${k} 不是支持的字段。`);
  }

  const contentPatch: NonNullable<ArticleLocalePatch['content']> = {};
  if ('lead' in contentObj && contentObj.lead !== undefined) {
    if (contentObj.lead === null) {
      clearFields.add(`${lang}.content.lead`);
      contentPatch.lead = '';
    } else if (typeof contentObj.lead !== 'string') {
      throw new Error(`${label}.lead 必须是字符串。`);
    } else {
      contentPatch.lead = contentObj.lead.trim();
    }
  }

  if ('sections' in contentObj && contentObj.sections !== undefined) {
    if (contentObj.sections === null) {
      clearFields.add(`${lang}.content.sections`);
      contentPatch.sections = [];
    } else {
      if (!Array.isArray(contentObj.sections)) throw new Error(`${label}.sections 必须是数组。`);
      contentPatch.sections = contentObj.sections
        .map((rawSec, idx) => {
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
          return serializeArticleSection(normalized);
        })
        .filter(sec => Boolean(
          sec.heading?.trim()
          || sec.quote?.trim()
          || sec.code?.snippet?.trim()
          || sec.callout?.text?.trim()
          || sec.body.length > 0
          || (sec.table && (sec.table.rows.length > 0 || sec.table.headers.some(h => h.trim())))
        ));
    }
  }

  return contentPatch;
}

function readArticleLocalePatch(
  raw: unknown,
  lang: ContentLanguage,
  clearFields: Set<string>
): ArticleLocalePatch {
  const obj = expectObject(raw, `笔记[${lang}]`);
  const allowed = new Set(['title', 'subtitle', 'category', 'tags', 'excerpt', 'content']);
  for (const k of Object.keys(obj)) {
    if (!allowed.has(k)) throw new Error(`笔记[${lang}].${k} 不是支持的字段。`);
  }

  const patch: ArticleLocalePatch = {};
  if ('title' in obj && obj.title !== undefined) {
    if (obj.title === null) {
      if (lang === 'zh') throw new Error('笔记[zh].title 为核心必填字段，不允许为 null。');
      clearFields.add(`${lang}.title`);
      patch.title = '';
    } else if (typeof obj.title !== 'string') {
      throw new Error(`笔记[${lang}].title 必须是字符串。`);
    } else {
      patch.title = obj.title.trim();
    }
  }

  for (const key of ['subtitle', 'category', 'excerpt'] as const) {
    const value = readNullableStringField(obj, key, `${lang}.${key}`, clearFields, `笔记[${lang}].${key}`);
    if (value !== undefined) patch[key] = value;
  }

  const tags = readNullableStringArrayField(obj, 'tags', `${lang}.tags`, clearFields, `笔记[${lang}].tags`);
  if (tags !== undefined) patch.tags = tags;

  const content = readArticleContentPatch(obj, lang, clearFields);
  if (content !== undefined) patch.content = content;

  return patch;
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

function projectLocaleToEditable(patch: Partial<ProjectTranslationFields>): ProjectEditableFields {
  return {
    title: patch.title || '',
    subtitle: patch.subtitle || '',
    tagline: patch.tagline || '',
    category_label: patch.category_label || '',
    description: patch.description || '',
    overview: patch.overview || '',
    features: patch.features || [],
    development_notes: patch.development_notes || '',
    challenges_solutions: patch.challenges_solutions || [],
  };
}

function articleLocaleToEditable(patch: ArticleLocalePatch): ArticleEditableFields {
  return {
    title: patch.title || '',
    subtitle: patch.subtitle || '',
    category: patch.category || '',
    tags: patch.tags || [],
    excerpt: patch.excerpt || '',
    content: {
      lead: patch.content?.lead || '',
      sections: patch.content?.sections || [],
    },
  };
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

  const rawMode = 'mode' in root && root.mode !== undefined ? readRequiredPresentString<string>(root, 'mode') : 'auto';
  if (rawMode !== 'auto' && rawMode !== 'create' && rawMode !== 'update') {
    throw new Error(`不支持的 mode "${rawMode}"，仅支持 "auto"、"create" 或 "update"。`);
  }
  const mode: ContentPackageMode = rawMode;

  const kind = root.kind;
  if (kind !== 'project' && kind !== 'article') {
    throw new Error('内容包必须指定 kind 为 "project" 或 "article"。');
  }

  if ('slug' in root && root.slug === null) {
    throw new Error('slug 不能为空，不允许为 null。');
  }
  const slug = readOptionalString(root, 'slug').trim();
  if (!slug) {
    throw new Error('内容包必须提供非空的 "slug" 字段。');
  }

  if (kind === 'project') {
    for (const k of Object.keys(root)) {
      if (!projectPackageAllowedKeys.has(k)) {
        throw new Error(`项目内容包包含不支持的字段 "${k}"。`);
      }
    }

    const clearFields = readClearFields(root, projectClearablePaths);

    if ('zh' in root && root.zh === null) {
      throw new Error('不允许将 "zh" 整体置空。');
    }
    const hasZh = Boolean('zh' in root && root.zh !== undefined);
    const zhPatch = hasZh ? readProjectLocalePatch(root.zh, 'zh', clearFields) : {};

    let hasEn = false;
    let enPatch: Partial<ProjectTranslationFields> | undefined;
    if ('en' in root && root.en !== undefined) {
      if (root.en === null) {
        clearFields.add('en');
      } else {
        hasEn = true;
        enPatch = readProjectLocalePatch(root.en, 'en', clearFields);
      }
    }

    let hasJa = false;
    let jaPatch: Partial<ProjectTranslationFields> | undefined;
    if ('ja' in root && root.ja !== undefined) {
      if (root.ja === null) {
        clearFields.add('ja');
      } else {
        hasJa = true;
        jaPatch = readProjectLocalePatch(root.ja, 'ja', clearFields);
      }
    }

    let themePatch: ProjectPackagePatch['shared']['image_theme'] | undefined;
    if ('image_theme' in root && root.image_theme !== undefined) {
      if (root.image_theme === null) {
        throw new Error('字段 image_theme 不允许为 null。');
      }
      const rawTheme = expectObject(root.image_theme, 'image_theme');
      for (const tk of Object.keys(rawTheme)) {
        if (tk !== 'bgColor' && tk !== 'accentColor' && tk !== 'type') {
          throw new Error(`image_theme.${tk} 不是支持的字段。`);
        }
      }
      themePatch = {};
      const bgColor = readRequiredPresentString<string>(rawTheme, 'bgColor');
      if (bgColor !== undefined) themePatch.bgColor = bgColor;
      const accentColor = readRequiredPresentString<string>(rawTheme, 'accentColor');
      if (accentColor !== undefined) themePatch.accentColor = accentColor;
      const type = readRequiredPresentString<ProjectDraftShape['image_theme']['type']>(rawTheme, 'type');
      if (type !== undefined) themePatch.type = type;
    }

    const patch: ProjectPackagePatch = {
      mode,
      clearFields: [...clearFields],
      shared: {
        status: readRequiredPresentString<ProjectDraftShape['status']>(root, 'status'),
        sort_order: readRequiredPresentInteger(root, 'sort_order'),
        featured: readRequiredPresentBoolean(root, 'featured'),
        category: readRequiredPresentString<ProjectDraftShape['category']>(root, 'category'),
        year: readNullableStringField(root, 'year', 'year', clearFields),
        tech_stack: readNullableStringArrayField(root, 'tech_stack', 'tech_stack', clearFields),
        github_url: readNullableStringField(root, 'github_url', 'github_url', clearFields),
        live_url: readNullableStringField(root, 'live_url', 'live_url', clearFields),
        cover_image: readNullableStringField(root, 'cover_image', 'cover_image', clearFields),
        image_theme: themePatch,
      },
      zh: zhPatch,
      en: enPatch,
      ja: jaPatch,
      hasZh,
      hasEn,
      hasJa,
    };
    patch.clearFields = [...clearFields];

    const translations: ProjectTranslations = {};
    if (enPatch) {
      const en = serializeProjectTranslationEntry(projectLocaleToEditable(enPatch));
      if (en) translations.en = en;
    }
    if (jaPatch) {
      const ja = serializeProjectTranslationEntry(projectLocaleToEditable(jaPatch));
      if (ja) translations.ja = ja;
    }

    const hasZhTitle = Boolean(zhPatch.title?.trim());
    const requiresExistingRecord = !hasZhTitle || mode === 'update';

    const draft: ProjectDraftShape = {
      slug,
      title: zhPatch.title?.trim() || '',
      subtitle: zhPatch.subtitle?.trim() || '',
      tagline: zhPatch.tagline?.trim() || '',
      category: patch.shared.category ?? 'web',
      category_label: zhPatch.category_label?.trim() || '',
      year: patch.shared.year ?? String(new Date().getFullYear()),
      featured: patch.shared.featured ?? false,
      description: zhPatch.description?.trim() || '',
      overview: zhPatch.overview?.trim() || '',
      features: zhPatch.features || [],
      development_notes: zhPatch.development_notes?.trim() || '',
      challenges_solutions: zhPatch.challenges_solutions || [],
      tech_stack: patch.shared.tech_stack || [],
      github_url: patch.shared.github_url || '',
      live_url: patch.shared.live_url || '',
      cover_image: patch.shared.cover_image || '',
      image_theme: {
        bgColor: themePatch?.bgColor || '#0F172A',
        accentColor: themePatch?.accentColor || '#38BDF8',
        type: themePatch?.type ?? 'browser',
      },
      translations,
      status: patch.shared.status ?? 'draft',
      sort_order: patch.shared.sort_order ?? 0,
    };

    if (mode === 'create' && !hasZhTitle) {
      throw new Error('新建模式 (create) 内容包必须提供非空的中文项目名称 "zh.title"。');
    }

    // Validate all provided fields immediately (using a placeholder title only when validating incremental patches).
    validateProjectInput(
      hasZhTitle ? draft : { ...draft, title: '__incremental_patch__' },
      true
    );

    const completeness = {
      zh: evaluateProjectLanguageCompleteness(draft, 'zh'),
      en: evaluateProjectLanguageCompleteness(draft, 'en'),
      ja: evaluateProjectLanguageCompleteness(draft, 'ja'),
    };
    const linkChecks = checkProjectLinks(draft);
    const warnings: string[] = [];
    if (requiresExistingRecord && mode !== 'update') {
      warnings.push('内容包未包含中文标题 zh.title，仅可用于对已有记录执行增量更新。');
    }
    if (completeness.zh.status !== 'complete' && hasZh) {
      warnings.push(`中文基础内容未完整（缺少：${completeness.zh.missingFields.join('、')}）`);
    }
    if (completeness.en.status !== 'complete') {
      warnings.push(completeness.en.status === 'missing'
        ? '本次包未提供 English 翻译（若更新现有记录将保留已有译文）'
        : `包内 English 字段部分更新（未覆盖字段若已存在将保持原值；缺失：${completeness.en.missingFields.join('、')}）`);
    }
    if (completeness.ja.status !== 'complete') {
      warnings.push(completeness.ja.status === 'missing'
        ? '本次包未提供 日本語 翻译（若更新现有记录将保留已有译文）'
        : `包内 日本語 字段部分更新（未覆盖字段若已存在将保持原值；缺失：${completeness.ja.missingFields.join('、')}）`);
    }
    if (!draft.cover_image && patch.shared.cover_image === undefined) {
      warnings.push('未提供封面图片 cover_image，新建时展示主题占位样式，更新时保留现有封面');
    }

    return {
      kind: 'project',
      schemaVersion,
      mode,
      requiresExistingRecord,
      draft,
      patch,
      completeness,
      linkChecks,
      warnings,
    };
  }

  for (const k of Object.keys(root)) {
    if (!articlePackageAllowedKeys.has(k)) {
      throw new Error(`笔记内容包包含不支持的字段 "${k}"。`);
    }
  }

  const clearFields = readClearFields(root, articleClearablePaths);

  if ('zh' in root && root.zh === null) {
    throw new Error('不允许将 "zh" 整体置空。');
  }
  const hasZh = Boolean('zh' in root && root.zh !== undefined);
  const zhPatch = hasZh ? readArticleLocalePatch(root.zh, 'zh', clearFields) : {};

  let hasEn = false;
  let enPatch: ArticleLocalePatch | undefined;
  if ('en' in root && root.en !== undefined) {
    if (root.en === null) {
      clearFields.add('en');
    } else {
      hasEn = true;
      enPatch = readArticleLocalePatch(root.en, 'en', clearFields);
    }
  }

  let hasJa = false;
  let jaPatch: ArticleLocalePatch | undefined;
  if ('ja' in root && root.ja !== undefined) {
    if (root.ja === null) {
      clearFields.add('ja');
    } else {
      hasJa = true;
      jaPatch = readArticleLocalePatch(root.ja, 'ja', clearFields);
    }
  }

  const patch: ArticlePackagePatch = {
    mode,
    clearFields: [...clearFields],
    shared: {
      status: readRequiredPresentString<ArticleDraftShape['status']>(root, 'status'),
      sort_order: readRequiredPresentInteger(root, 'sort_order'),
      category_slug: readRequiredPresentString<ArticleDraftShape['category_slug']>(root, 'category_slug'),
      date: readNullableStringField(root, 'date', 'date', clearFields),
      year: readNullableStringField(root, 'year', 'year', clearFields),
      read_time: readNullableStringField(root, 'read_time', 'read_time', clearFields),
    },
    zh: zhPatch,
    en: enPatch,
    ja: jaPatch,
    hasZh,
    hasEn,
    hasJa,
  };
  patch.clearFields = [...clearFields];

  const translations: ArticleTranslations = {};
  if (enPatch) {
    const en = serializeArticleTranslationEntry(articleLocaleToEditable(enPatch));
    if (en) translations.en = en;
  }
  if (jaPatch) {
    const ja = serializeArticleTranslationEntry(articleLocaleToEditable(jaPatch));
    if (ja) translations.ja = ja;
  }

  const now = new Date();
  const defaultDate = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`;
  const hasZhTitle = Boolean(zhPatch.title?.trim());
  const requiresExistingRecord = !hasZhTitle || mode === 'update';

  const draft: ArticleDraftShape = {
    slug,
    title: zhPatch.title?.trim() || '',
    subtitle: zhPatch.subtitle?.trim() || '',
    date: patch.shared.date ?? defaultDate,
    year: patch.shared.year ?? String(now.getFullYear()),
    category: zhPatch.category?.trim() || '思考',
    category_slug: patch.shared.category_slug ?? 'notes',
    tags: zhPatch.tags || [],
    read_time: patch.shared.read_time ?? '3 min',
    excerpt: zhPatch.excerpt?.trim() || '',
    content: {
      lead: zhPatch.content?.lead?.trim() || '',
      sections: zhPatch.content?.sections || [],
    },
    translations,
    status: patch.shared.status ?? 'draft',
    sort_order: patch.shared.sort_order ?? 0,
  };

  if (mode === 'create' && !hasZhTitle) {
    throw new Error('新建模式 (create) 笔记内容包必须提供非空的中文标题 "zh.title"。');
  }

  validateArticleInput(
    hasZhTitle ? draft : { ...draft, title: '__incremental_patch__' },
    true
  );

  const completeness = {
    zh: evaluateArticleLanguageCompleteness(draft, 'zh'),
    en: evaluateArticleLanguageCompleteness(draft, 'en'),
    ja: evaluateArticleLanguageCompleteness(draft, 'ja'),
  };
  const warnings: string[] = [];
  if (requiresExistingRecord && mode !== 'update') {
    warnings.push('内容包未包含中文标题 zh.title，仅可用于对已有记录执行增量更新。');
  }
  if (completeness.zh.status !== 'complete' && hasZh) {
    warnings.push(`中文基础内容未完整（缺少：${completeness.zh.missingFields.join('、')}）`);
  }
  if (completeness.en.status !== 'complete') {
    warnings.push(completeness.en.status === 'missing'
      ? '本次包未提供 English 翻译（更新现有记录时将保留已有译文）'
      : `包内 English 字段部分更新（未覆盖字段若已存在将保持原值；缺失：${completeness.en.missingFields.join('、')}）`);
  }
  if (completeness.ja.status !== 'complete') {
    warnings.push(completeness.ja.status === 'missing'
      ? '本次包未提供 日本語 翻译（更新现有记录时将保留已有译文）'
      : `包内 日本語 字段部分更新（未覆盖字段若已存在将保持原值；缺失：${completeness.ja.missingFields.join('、')}）`);
  }

  return {
    kind: 'article',
    schemaVersion,
    mode,
    requiresExistingRecord,
    draft,
    patch,
    completeness,
    linkChecks: [],
    warnings,
  };
}

function mergeStringField(
  existingValue: string,
  incomingValue: string | undefined,
  fieldPath: string,
  clearFields: Set<string>,
  ignoredBlankFields: string[]
): string {
  if (clearFields.has(fieldPath)) return '';
  if (incomingValue === undefined) return existingValue;
  const trimmed = incomingValue.trim();
  if (trimmed.length > 0) return trimmed;
  if (existingValue.trim().length > 0) {
    ignoredBlankFields.push(fieldPath);
    return existingValue;
  }
  return '';
}

function mergeStringListField(
  existingList: string[],
  incomingList: string[] | undefined,
  fieldPath: string,
  clearFields: Set<string>,
  ignoredBlankFields: string[]
): string[] {
  if (clearFields.has(fieldPath)) return [];
  if (incomingList === undefined) return existingList;
  const cleaned = incomingList.map(item => item.trim()).filter(Boolean);
  if (cleaned.length > 0) return cleaned;
  if (existingList.length > 0) {
    ignoredBlankFields.push(fieldPath);
    return existingList;
  }
  return [];
}

function mergeChallengeListField(
  existingList: { challenge: string; solution: string }[],
  incomingList: { challenge: string; solution: string }[] | undefined,
  fieldPath: string,
  clearFields: Set<string>,
  ignoredBlankFields: string[]
): { challenge: string; solution: string }[] {
  if (clearFields.has(fieldPath)) return [];
  if (incomingList === undefined) return existingList;
  const cleaned = incomingList
    .map(item => ({ challenge: item.challenge.trim(), solution: item.solution.trim() }))
    .filter(item => item.challenge || item.solution);
  if (cleaned.length > 0) return cleaned;
  if (existingList.length > 0) {
    ignoredBlankFields.push(fieldPath);
    return existingList;
  }
  return [];
}

export function mergeProjectPackageWithExisting(
  existing: ProjectRecord,
  parsed: ParsedProjectPackage,
  preserveMissingLanguages = true
): PackageMergeResult<ProjectDraftShape> {
  const { patch } = parsed;
  const clearFields = new Set(patch.clearFields);
  const ignoredBlankFields: string[] = [];
  const preservedLanguages: ContentLanguage[] = [];

  const mergeLocale = (
    lang: ContentLanguage,
    existingFields: ProjectEditableFields,
    incomingPatch: Partial<ProjectTranslationFields> | undefined
  ): ProjectEditableFields => ({
    title: lang === 'zh'
      ? (incomingPatch?.title?.trim() || existingFields.title)
      : mergeStringField(existingFields.title, incomingPatch?.title, `${lang}.title`, clearFields, ignoredBlankFields),
    subtitle: mergeStringField(existingFields.subtitle, incomingPatch?.subtitle, `${lang}.subtitle`, clearFields, ignoredBlankFields),
    tagline: mergeStringField(existingFields.tagline, incomingPatch?.tagline, `${lang}.tagline`, clearFields, ignoredBlankFields),
    category_label: mergeStringField(existingFields.category_label, incomingPatch?.category_label, `${lang}.category_label`, clearFields, ignoredBlankFields),
    description: mergeStringField(existingFields.description, incomingPatch?.description, `${lang}.description`, clearFields, ignoredBlankFields),
    overview: mergeStringField(existingFields.overview, incomingPatch?.overview, `${lang}.overview`, clearFields, ignoredBlankFields),
    features: mergeStringListField(existingFields.features, incomingPatch?.features, `${lang}.features`, clearFields, ignoredBlankFields),
    development_notes: mergeStringField(existingFields.development_notes, incomingPatch?.development_notes, `${lang}.development_notes`, clearFields, ignoredBlankFields),
    challenges_solutions: mergeChallengeListField(existingFields.challenges_solutions, incomingPatch?.challenges_solutions, `${lang}.challenges_solutions`, clearFields, ignoredBlankFields),
  });

  const mergedZh = mergeLocale('zh', getProjectLanguageFields(existing, 'zh'), patch.zh);
  const translations: ProjectTranslations = {};

  for (const lang of ['en', 'ja'] as const) {
    const hasLangPatch = lang === 'en' ? patch.hasEn : patch.hasJa;
    const langPatch = lang === 'en' ? patch.en : patch.ja;
    const existingFields = getProjectLanguageFields(existing, lang);
    const hasExistingLang = Boolean(existing.translations?.[lang]);

    if (clearFields.has(lang)) {
      continue;
    }
    if (!hasLangPatch) {
      if (preserveMissingLanguages && hasExistingLang && existing.translations?.[lang]) {
        translations[lang] = existing.translations[lang];
        preservedLanguages.push(lang);
      }
      continue;
    }

    const mergedLang = mergeLocale(lang, existingFields, langPatch);
    const serialized = serializeProjectTranslationEntry(mergedLang);
    if (serialized) translations[lang] = serialized;
  }

  const mergedDraft: ProjectDraftShape = {
    slug: existing.slug,
    title: mergedZh.title,
    subtitle: mergedZh.subtitle,
    tagline: mergedZh.tagline,
    category: patch.shared.category ?? existing.category,
    category_label: mergedZh.category_label,
    year: mergeStringField(existing.year, patch.shared.year, 'year', clearFields, ignoredBlankFields),
    featured: patch.shared.featured ?? existing.featured,
    description: mergedZh.description,
    overview: mergedZh.overview,
    features: mergedZh.features,
    development_notes: mergedZh.development_notes,
    challenges_solutions: mergedZh.challenges_solutions,
    tech_stack: mergeStringListField(existing.tech_stack || [], patch.shared.tech_stack, 'tech_stack', clearFields, ignoredBlankFields),
    github_url: mergeStringField(existing.github_url || '', patch.shared.github_url, 'github_url', clearFields, ignoredBlankFields),
    live_url: mergeStringField(existing.live_url || '', patch.shared.live_url, 'live_url', clearFields, ignoredBlankFields),
    cover_image: mergeStringField(existing.cover_image || '', patch.shared.cover_image, 'cover_image', clearFields, ignoredBlankFields),
    image_theme: {
      bgColor: patch.shared.image_theme?.bgColor ?? existing.image_theme.bgColor,
      accentColor: patch.shared.image_theme?.accentColor ?? existing.image_theme.accentColor,
      type: patch.shared.image_theme?.type ?? existing.image_theme.type,
    },
    translations,
    status: patch.shared.status ?? existing.status,
    sort_order: patch.shared.sort_order ?? existing.sort_order,
  };

  validateProjectInput(mergedDraft, true);

  return {
    draft: mergedDraft,
    clearFields: patch.clearFields,
    ignoredBlankFields,
    preservedLanguages,
  };
}

export function mergeArticlePackageWithExisting(
  existing: ArticleRecord,
  parsed: ParsedArticlePackage,
  preserveMissingLanguages = true
): PackageMergeResult<ArticleDraftShape> {
  const { patch } = parsed;
  const clearFields = new Set(patch.clearFields);
  const ignoredBlankFields: string[] = [];
  const preservedLanguages: ContentLanguage[] = [];

  const mergeLocale = (
    lang: ContentLanguage,
    existingFields: ArticleEditableFields,
    incomingPatch: ArticleLocalePatch | undefined
  ): ArticleEditableFields => {
    let content: Article['content'];
    if (clearFields.has(`${lang}.content`)) {
      content = { lead: '', sections: [] };
    } else {
      const lead = mergeStringField(
        existingFields.content?.lead || '',
        incomingPatch?.content?.lead,
        `${lang}.content.lead`,
        clearFields,
        ignoredBlankFields
      );
      let sections: Article['content']['sections'];
      if (clearFields.has(`${lang}.content.sections`)) {
        sections = [];
      } else if (incomingPatch?.content?.sections === undefined) {
        sections = existingFields.content?.sections || [];
      } else if (incomingPatch.content.sections.length > 0) {
        sections = incomingPatch.content.sections.map(serializeArticleSection);
      } else if ((existingFields.content?.sections || []).length > 0) {
        ignoredBlankFields.push(`${lang}.content.sections`);
        sections = existingFields.content.sections;
      } else {
        sections = [];
      }
      content = { lead, sections };
    }

    return {
      title: lang === 'zh'
        ? (incomingPatch?.title?.trim() || existingFields.title)
        : mergeStringField(existingFields.title, incomingPatch?.title, `${lang}.title`, clearFields, ignoredBlankFields),
      subtitle: mergeStringField(existingFields.subtitle, incomingPatch?.subtitle, `${lang}.subtitle`, clearFields, ignoredBlankFields),
      category: mergeStringField(existingFields.category, incomingPatch?.category, `${lang}.category`, clearFields, ignoredBlankFields),
      tags: mergeStringListField(existingFields.tags || [], incomingPatch?.tags, `${lang}.tags`, clearFields, ignoredBlankFields),
      excerpt: mergeStringField(existingFields.excerpt, incomingPatch?.excerpt, `${lang}.excerpt`, clearFields, ignoredBlankFields),
      content,
    };
  };

  const mergedZh = mergeLocale('zh', getArticleLanguageFields(existing, 'zh'), patch.zh);
  const translations: ArticleTranslations = {};

  for (const lang of ['en', 'ja'] as const) {
    const hasLangPatch = lang === 'en' ? patch.hasEn : patch.hasJa;
    const langPatch = lang === 'en' ? patch.en : patch.ja;
    const existingFields = getArticleLanguageFields(existing, lang);
    const hasExistingLang = Boolean(existing.translations?.[lang]);

    if (clearFields.has(lang)) {
      continue;
    }
    if (!hasLangPatch) {
      if (preserveMissingLanguages && hasExistingLang && existing.translations?.[lang]) {
        translations[lang] = existing.translations[lang];
        preservedLanguages.push(lang);
      }
      continue;
    }

    const mergedLang = mergeLocale(lang, existingFields, langPatch);
    const serialized = serializeArticleTranslationEntry(mergedLang);
    if (serialized) translations[lang] = serialized;
  }

  const mergedDraft: ArticleDraftShape = {
    slug: existing.slug,
    title: mergedZh.title,
    subtitle: mergedZh.subtitle,
    date: mergeStringField(existing.date, patch.shared.date, 'date', clearFields, ignoredBlankFields),
    year: mergeStringField(existing.year, patch.shared.year, 'year', clearFields, ignoredBlankFields),
    category: mergedZh.category || existing.category,
    category_slug: patch.shared.category_slug ?? existing.category_slug,
    tags: mergedZh.tags,
    read_time: mergeStringField(existing.read_time, patch.shared.read_time, 'read_time', clearFields, ignoredBlankFields),
    excerpt: mergedZh.excerpt,
    content: mergedZh.content,
    translations,
    status: patch.shared.status ?? existing.status,
    sort_order: patch.shared.sort_order ?? existing.sort_order,
  };

  validateArticleInput(mergedDraft, true);

  return {
    draft: mergedDraft,
    clearFields: patch.clearFields,
    ignoredBlankFields,
    preservedLanguages,
  };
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

function isEmptyDiffVal(val: unknown): boolean {
  if (val === undefined || val === null) return true;
  if (typeof val === 'string') return val.trim().length === 0;
  if (Array.isArray(val)) return val.length === 0;
  return false;
}

function summarizeValue(val: unknown): string {
  if (val === undefined || val === null) return '（空）';
  if (typeof val === 'string') return val.trim() ? val.trim() : '（空）';
  if (Array.isArray(val)) {
    if (val.length === 0) return '（空列表）';
    return val
      .map((item, idx) => {
        if (typeof item === 'string') return `${idx + 1}. ${item}`;
        if (item && typeof item === 'object' && 'challenge' in item && 'solution' in item) {
          const pair = item as { challenge: string; solution: string };
          return `${idx + 1}. 难点：${pair.challenge || '—'}｜解法：${pair.solution || '—'}`;
        }
        return `${idx + 1}. ${JSON.stringify(item)}`;
      })
      .join('\n');
  }
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}

function classifyOp(beforeVal: unknown, afterVal: unknown, changed: boolean): DiffOperation {
  if (!changed) return 'unchanged';
  if (isEmptyDiffVal(beforeVal) && !isEmptyDiffVal(afterVal)) return 'add';
  if (!isEmptyDiffVal(beforeVal) && isEmptyDiffVal(afterVal)) return 'clear';
  return 'update';
}

function createDiffPush(diffs: PackageDiffItem[]) {
  return (key: string, scope: string, label: string, beforeVal: unknown, afterVal: unknown, forcedOp?: DiffOperation) => {
    const changed = JSON.stringify(beforeVal ?? null) !== JSON.stringify(afterVal ?? null);
    const op = forcedOp && changed ? forcedOp : classifyOp(beforeVal, afterVal, changed);
    diffs.push({
      key,
      scope,
      label,
      before: summarizeValue(beforeVal),
      after: summarizeValue(afterVal),
      changed,
      op,
    });
  };
}

function formatStatusText(status: ContentStatus): string {
  if (status === 'published') return 'published（已发布·公开网站可见）';
  if (status === 'archived') return 'archived（已归档·不对外公开）';
  return 'draft（草稿·仅后台可见）';
}

function pushPublishStatusDiff(
  push: ReturnType<typeof createDiffPush>,
  existingStatus: ContentStatus,
  existingPublishedAt: string | null | undefined,
  nextStatus: ContentStatus
) {
  push('status', '发布控制', '发布状态', formatStatusText(existingStatus), formatStatusText(nextStatus));
  if (existingStatus === 'published' && nextStatus === 'draft') {
    push(
      'published_at',
      '发布控制',
      '公开可见性',
      existingPublishedAt ? `已发布（${existingPublishedAt}）` : '已发布（公开网站可见）',
      '清空发布时间（内容会立即从公开网站下线）',
      'clear'
    );
  } else if (existingStatus !== 'published' && nextStatus === 'published') {
    push(
      'published_at',
      '发布控制',
      '公开可见性',
      existingStatus === 'archived' ? '已归档（不对外公开）' : '草稿（仅后台可见）',
      '写入发布时间（保存后公开网站立即可见）',
      'add'
    );
  } else if (existingStatus === 'published' && nextStatus === 'published') {
    push(
      'published_at',
      '发布控制',
      '公开可见性',
      '已发布（公开网站可见）',
      '已发布（公开网站可见）'
    );
  }
}

export function diffProjectWithExisting(
  existing: ProjectRecord,
  incoming: ProjectDraftShape,
  targetStatus: ContentStatus = incoming.status
): PackageDiffItem[] {
  const diffs: PackageDiffItem[] = [];
  const push = createDiffPush(diffs);

  pushPublishStatusDiff(push, existing.status, existing.published_at, targetStatus);
  push('sort_order', '共享配置', '排序权重', existing.sort_order, incoming.sort_order);
  push('category', '共享配置', '主分类', existing.category, incoming.category);
  push('year', '共享配置', '年份', existing.year, incoming.year);
  push('featured', '共享配置', '精选标记', existing.featured, incoming.featured);
  push('tech_stack', '共享配置', '技术栈', existing.tech_stack || [], incoming.tech_stack || []);
  push('cover_image', '共享配置', '封面图片', existing.cover_image || '', incoming.cover_image || '');
  push('image_theme.type', '共享配置', '图像主题类型', existing.image_theme?.type || '', incoming.image_theme?.type || '');
  push('image_theme.bgColor', '共享配置', '图像主题背景色', existing.image_theme?.bgColor || '', incoming.image_theme?.bgColor || '');
  push('image_theme.accentColor', '共享配置', '图像主题强调色', existing.image_theme?.accentColor || '', incoming.image_theme?.accentColor || '');
  push('github_url', '共享配置', 'GitHub 链接', existing.github_url || '', incoming.github_url || '');
  push('live_url', '共享配置', '项目官网', existing.live_url || '', incoming.live_url || '');

  for (const lang of ['zh', 'en', 'ja'] as const) {
    const oldFields = getProjectLanguageFields(existing, lang);
    const newFields = getProjectLanguageFields(incoming, lang);
    const scope = lang === 'zh' ? '中文' : lang === 'en' ? 'English' : '日本語';
    push(`${lang}.title`, scope, '名称', oldFields.title, newFields.title);
    push(`${lang}.subtitle`, scope, '副标题', oldFields.subtitle, newFields.subtitle);
    push(`${lang}.tagline`, scope, '一句话定位', oldFields.tagline, newFields.tagline);
    push(`${lang}.category_label`, scope, '分类展示标签', oldFields.category_label, newFields.category_label);
    push(`${lang}.description`, scope, '卡片简介', oldFields.description, newFields.description);
    push(`${lang}.overview`, scope, '项目概览', oldFields.overview, newFields.overview);
    push(`${lang}.features`, scope, '核心功能', oldFields.features, newFields.features);
    push(`${lang}.development_notes`, scope, '工程思考', oldFields.development_notes, newFields.development_notes);
    push(`${lang}.challenges_solutions`, scope, '挑战与解决方案', oldFields.challenges_solutions, newFields.challenges_solutions);
  }
  return diffs;
}

function formatCodeSummary(code?: Article['content']['sections'][number]['code']): string {
  if (!code) return '';
  const head = `[${code.language}${code.filename ? ` · ${code.filename}` : ''}]`;
  return `${head}\n${code.snippet}`;
}

function formatTableSummary(table?: Article['content']['sections'][number]['table']): string {
  if (!table) return '';
  const headerLine = table.headers.join(' | ');
  const rowLines = table.rows.map(row => row.join(' | '));
  return [headerLine, ...rowLines].filter(Boolean).join('\n');
}

function formatCalloutSummary(callout?: Article['content']['sections'][number]['callout']): string {
  if (!callout) return '';
  return `[${callout.type}] ${callout.text}`;
}

function formatFullSectionSummary(section: Article['content']['sections'][number]): string {
  const parts: string[] = [];
  if (section.heading?.trim()) parts.push(`标题：${section.heading.trim()}`);
  if (section.body?.length) parts.push(`段落：${section.body.join('\n')}`);
  if (section.quote?.trim()) parts.push(`引述：${section.quote.trim()}`);
  if (section.code) parts.push(`代码：${formatCodeSummary(section.code)}`);
  if (section.table) parts.push(`表格：\n${formatTableSummary(section.table)}`);
  if (section.callout) parts.push(`提示框：${formatCalloutSummary(section.callout)}`);
  return parts.length ? parts.join('\n') : '（空小节）';
}

export function diffArticleWithExisting(
  existing: ArticleRecord,
  incoming: ArticleDraftShape,
  targetStatus: ContentStatus = incoming.status
): PackageDiffItem[] {
  const diffs: PackageDiffItem[] = [];
  const push = createDiffPush(diffs);

  pushPublishStatusDiff(push, existing.status, existing.published_at, targetStatus);
  push('sort_order', '共享配置', '排序权重', existing.sort_order, incoming.sort_order);
  push('category_slug', '共享配置', '分类分组', existing.category_slug, incoming.category_slug);
  push('date', '共享配置', '发布日期', existing.date, incoming.date);
  push('year', '共享配置', '归档年份', existing.year, incoming.year);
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
    push(`${lang}.content.lead`, scope, '全文导语', oldFields.content.lead, newFields.content.lead);

    const oldSections = (oldFields.content.sections || []).map(serializeArticleSection);
    const newSections = (newFields.content.sections || []).map(serializeArticleSection);
    const maxLen = Math.max(oldSections.length, newSections.length);

    for (let i = 0; i < maxLen; i++) {
      const oldSec = oldSections[i];
      const newSec = newSections[i];
      const idxLabel = `小节 #${i + 1}`;

      if (!oldSec && newSec) {
        push(`${lang}.sections.${i}`, scope, `${idxLabel}（新增整节）`, '', formatFullSectionSummary(newSec), 'add');
        continue;
      }
      if (oldSec && !newSec) {
        push(`${lang}.sections.${i}`, scope, `${idxLabel}（移除整节）`, formatFullSectionSummary(oldSec), '', 'remove');
        continue;
      }
      if (!oldSec || !newSec) continue;

      const sameSection = JSON.stringify(oldSec) === JSON.stringify(newSec);
      if (sameSection) {
        push(`${lang}.sections.${i}`, scope, `${idxLabel}（完整正文）`, formatFullSectionSummary(oldSec), formatFullSectionSummary(newSec));
        continue;
      }

      if ((oldSec.heading || '') !== (newSec.heading || '')) {
        push(`${lang}.sections.${i}.heading`, scope, `${idxLabel} · 标题`, oldSec.heading || '', newSec.heading || '');
      }
      if (JSON.stringify(oldSec.body || []) !== JSON.stringify(newSec.body || [])) {
        push(`${lang}.sections.${i}.body`, scope, `${idxLabel} · 正文段落`, oldSec.body || [], newSec.body || []);
      }
      if ((oldSec.quote || '') !== (newSec.quote || '')) {
        push(`${lang}.sections.${i}.quote`, scope, `${idxLabel} · 引述`, oldSec.quote || '', newSec.quote || '');
      }
      if (JSON.stringify(oldSec.code ?? null) !== JSON.stringify(newSec.code ?? null)) {
        push(`${lang}.sections.${i}.code`, scope, `${idxLabel} · 代码块`, formatCodeSummary(oldSec.code), formatCodeSummary(newSec.code));
      }
      if (JSON.stringify(oldSec.table ?? null) !== JSON.stringify(newSec.table ?? null)) {
        push(`${lang}.sections.${i}.table`, scope, `${idxLabel} · 表格`, formatTableSummary(oldSec.table), formatTableSummary(newSec.table));
      }
      if (JSON.stringify(oldSec.callout ?? null) !== JSON.stringify(newSec.callout ?? null)) {
        push(`${lang}.sections.${i}.callout`, scope, `${idxLabel} · 提示框`, formatCalloutSummary(oldSec.callout), formatCalloutSummary(newSec.callout));
      }
    }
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
