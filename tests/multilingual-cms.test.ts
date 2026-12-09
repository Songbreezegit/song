import { describe, expect, it } from 'vitest';
import { resolveArticle, resolveProject } from '../src/data/i18nDataResolvers';
import {
  evaluateArticleTranslationStates,
  evaluateProjectTranslationStates,
  getProjectLanguageFields,
  setProjectLanguageFields,
} from '../src/lib/contentI18n';
import {
  diffProjectWithExisting,
  mergeIncomingProjectTranslations,
  parseContentPackageJson,
  SAMPLE_ARTICLE_PACKAGE_JSON,
  SAMPLE_PROJECT_PACKAGE_JSON,
} from '../src/lib/contentPackage';
import { evaluateArticlePublishChecks, evaluateProjectPublishChecks } from '../src/lib/contentPublishCheck';
import { articleRecordToUiModel, projectRecordToUiModel, type ArticleRecord, type ProjectRecord } from '../src/types/database';
import { createProjectDraft, serializeProjectDraft } from '../src/admin/features/projects/projectForm';
import { createArticleDraft, serializeArticleDraft } from '../src/admin/features/articles/articleForm';

describe('CMS M4 multilingual parsing, resolvers, completeness & packages', () => {
  it('prioritizes DB translations over legacy local translations without altering ID or slug', () => {
    const dbRecord: ProjectRecord = {
      ...createProjectDraft(),
      id: '0938da78-5a9a-4146-99f0-2af26548b87f',
      slug: 'lizhang',
      title: '礼账 · Lizhang',
      subtitle: '礼金记账',
      translations: {
        en: {
          title: 'LizhangApp (DB)',
          subtitle: 'DB Gift Tracker',
          overview: 'Database overview v1.0.0',
        },
        ja: {
          title: 'LizhangApp (DB JA)',
        },
      },
      created_at: '2026-09-01T00:00:00Z',
      updated_at: '2026-12-10T00:00:00Z',
    };

    const uiModel = projectRecordToUiModel(dbRecord);
    const en = resolveProject(uiModel, 'en');
    expect(en.id).toBe(dbRecord.id);
    expect(en.slug).toBe('lizhang');
    expect(en.title).toBe('LizhangApp (DB)');
    expect(en.subtitle).toBe('DB Gift Tracker');
    expect(en.overview).toBe('Database overview v1.0.0');
    // Partial DB EN preserves legacy fallback for fields not yet stored in DB EN
    expect(en.features.length).toBeGreaterThan(0);

    const ja = resolveProject(uiModel, 'ja');
    expect(ja.id).toBe(dbRecord.id);
    expect(ja.slug).toBe('lizhang');
    expect(ja.title).toBe('LizhangApp (DB JA)');
  });

  it('resolves full 3-language articles and falls back cleanly for partial/missing translations', () => {
    const articleRecord: ArticleRecord = {
      ...createArticleDraft(),
      id: 'art-1',
      slug: 'test-multilingual-note',
      title: '中文标题',
      subtitle: '中文副标题',
      category: '工程',
      tags: ['标签A'],
      excerpt: '中文摘要',
      content: { lead: '中文导语', sections: [{ heading: '第一节', body: ['中文段落'] }] },
      translations: {
        en: {
          title: 'English Title',
          excerpt: '',
          content: { lead: 'English Lead', sections: [] },
        },
      },
      created_at: '2026-12-01T00:00:00Z',
      updated_at: '2026-12-01T00:00:00Z',
    };

    const ui = articleRecordToUiModel(articleRecord);
    const resolvedEn = resolveArticle(ui, 'en');
    expect(resolvedEn.id).toBe('art-1');
    expect(resolvedEn.slug).toBe('test-multilingual-note');
    expect(resolvedEn.isFallback).toBe(false);
    expect(resolvedEn.title).toBe('English Title');
    // Empty excerpt / sections in partial EN translation fall back to Chinese instead of blanking out
    expect(resolvedEn.excerpt).toBe('中文摘要');
    expect(resolvedEn.content.lead).toBe('English Lead');
    expect(resolvedEn.content.sections).toEqual([{ heading: '第一节', body: ['中文段落'] }]);

    const resolvedJa = resolveArticle(ui, 'ja');
    expect(resolvedJa.title).toBe('English Title');
    expect(resolvedJa.isFallback).toBe(false);

    const zhOnly = articleRecordToUiModel({ ...articleRecord, translations: {} });
    expect(resolveArticle(zhOnly, 'en').isFallback).toBe(true);
    expect(resolveArticle(zhOnly, 'ja').isFallback).toBe(true);
  });

  it('keeps zh/en/ja edits isolated and never marks unsaved or unverified translations complete', () => {
    let draft = createProjectDraft();
    draft.slug = 'stilldue';
    draft = setProjectLanguageFields(draft, 'zh', {
      title: 'StillDue',
      subtitle: '未完成的事，会再提醒你',
      tagline: '随手记下，到时提醒',
      category_label: 'Android / Compose',
      description: '简介',
      overview: '概览',
      features: ['持续提醒'],
      development_notes: '工程说明',
      challenges_solutions: [],
    });
    draft = setProjectLanguageFields(draft, 'en', {
      title: 'StillDue',
      subtitle: 'Reminders that come back',
      tagline: 'Capture what matters',
      category_label: 'Android / Kotlin',
      description: 'EN description',
      overview: 'EN overview',
      features: ['Persistent reminders'],
      development_notes: 'EN dev notes',
      challenges_solutions: [],
    });
    draft = setProjectLanguageFields(draft, 'ja', {
      title: 'StillDue JA',
      subtitle: '',
      tagline: '',
      category_label: '',
      description: '',
      overview: '',
      features: [],
      development_notes: '',
      challenges_solutions: [],
    });

    expect(getProjectLanguageFields(draft, 'zh').title).toBe('StillDue');
    expect(getProjectLanguageFields(draft, 'en').subtitle).toBe('Reminders that come back');
    expect(getProjectLanguageFields(draft, 'ja').title).toBe('StillDue JA');

    // Before saving, even full EN must NOT be marked complete!
    const unsavedStates = evaluateProjectTranslationStates(draft, null);
    expect(unsavedStates.en.displayStatus).toBe('unsaved');
    expect(unsavedStates.ja.displayStatus).toBe('unsaved');

    const saved: ProjectRecord = {
      ...serializeProjectDraft(draft, 'draft'),
      id: 'stilldue-id',
      created_at: '2026-12-10T00:00:00Z',
      updated_at: '2026-12-10T00:00:00Z',
      translation_meta: {
        zh: { status: 'complete', updated_at: '2026-12-10T00:00:00Z', verified_at: '2026-12-10T00:00:00Z' },
        en: { status: 'complete', updated_at: '2026-12-10T00:00:00Z', verified_at: '2026-12-10T00:00:00Z' },
        ja: { status: 'incomplete', updated_at: '2026-12-10T00:00:00Z', verified_at: null },
      },
    };

    const persistedStates = evaluateProjectTranslationStates(draft, saved);
    expect(persistedStates.zh.displayStatus).toBe('complete');
    expect(persistedStates.en.displayStatus).toBe('complete');
    expect(persistedStates.ja.displayStatus).toBe('incomplete');

    // After modifying EN without saving, EN immediately reverts to unsaved!
    const edited = setProjectLanguageFields(draft, 'en', {
      ...getProjectLanguageFields(draft, 'en'),
      subtitle: 'Modified unsaved subtitle',
    });
    const dirtyStates = evaluateProjectTranslationStates(edited, saved);
    expect(dirtyStates.en.displayStatus).toBe('unsaved');
    expect(dirtyStates.zh.displayStatus).toBe('complete');
  });

  it('parses valid Gemini project & article packages, rejects unsafe/invalid payloads, and diffs cleanly', () => {
    const parsedProject = parseContentPackageJson(SAMPLE_PROJECT_PACKAGE_JSON);
    expect(parsedProject.kind).toBe('project');
    expect(parsedProject.draft.slug).toBe('stilldue');
    expect(parsedProject.completeness.zh.status).toBe('complete');
    expect(parsedProject.completeness.en.status).toBe('complete');
    expect(parsedProject.completeness.ja.status).toBe('complete');

    const parsedArticle = parseContentPackageJson(SAMPLE_ARTICLE_PACKAGE_JSON);
    expect(parsedArticle.kind).toBe('article');
    expect(parsedArticle.completeness.zh.status).toBe('complete');
    expect(parsedArticle.completeness.en.status).toBe('complete');
    expect(parsedArticle.completeness.ja.status).toBe('complete');

    expect(() => parseContentPackageJson('{ bad json')).toThrow('JSON 解析失败');
    expect(() => parseContentPackageJson(JSON.stringify({ schemaVersion: '2.0', kind: 'project' }))).toThrow('schemaVersion');
    expect(() => parseContentPackageJson(JSON.stringify({
      schemaVersion: '1.0',
      kind: 'project',
      slug: 'xss',
      github_url: 'javascript:alert(1)',
      zh: { title: 'Test' },
    }))).toThrow('HTTP(S)');

    const existing: ProjectRecord = {
      ...createProjectDraft(),
      id: 'stilldue-id',
      slug: 'stilldue',
      title: 'StillDue 旧名称',
      translations: {
        ja: { title: 'Existing JA', subtitle: 'Existing JA Sub' },
      },
      created_at: '2026-12-01T00:00:00Z',
      updated_at: '2026-12-01T00:00:00Z',
    };
    const partialPkg = parseContentPackageJson(JSON.stringify({
      schemaVersion: '1.0',
      kind: 'project',
      slug: 'stilldue',
      zh: { title: 'StillDue 新名称' },
      en: { title: 'StillDue EN' },
    }));
    expect(partialPkg.kind).toBe('project');
    if (partialPkg.kind === 'project') {
      const merged = mergeIncomingProjectTranslations(existing, partialPkg.draft, true);
      expect(merged.translations?.ja?.title).toBe('Existing JA');
      expect(merged.translations?.en?.title).toBe('StillDue EN');
      const diffs = diffProjectWithExisting(existing, merged);
      expect(diffs.find(item => item.key === 'zh.title')?.changed).toBe(true);
      expect(diffs.find(item => item.key === 'ja.title')?.changed).toBe(false);
    }
  });

  it('evaluates pre-publish checklist accurately for projects and articles', () => {
    const articleDraft = createArticleDraft();
    articleDraft.title = '测试笔记';
    articleDraft.slug = 'test-note';
    const report = evaluateArticlePublishChecks(articleDraft, null, d => serializeArticleDraft(d));
    expect(report.canPublish).toBe(true);
    expect(report.checks.find(c => c.id === 'title-slug')?.complete).toBe(true);
    expect(report.checks.find(c => c.id === 'card-intro')?.complete).toBe(false);
    expect(report.checks.find(c => c.id === 'multilingual')?.complete).toBe(false);

    const projectDraft = createProjectDraft();
    projectDraft.title = 'Bad Link Project';
    projectDraft.slug = 'bad-link';
    projectDraft.github_url = 'javascript:alert(1)';
    const projReport = evaluateProjectPublishChecks(projectDraft, null, d => serializeProjectDraft(d));
    expect(projReport.securityValid).toBe(false);
    expect(projReport.canPublish).toBe(false);

    expect(evaluateArticleTranslationStates(articleDraft, null).zh.displayStatus).toBe('unsaved');
  });
});
