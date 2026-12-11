import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const backend = vi.hoisted(() => {
  const query: Record<string, ReturnType<typeof vi.fn>> = {};
  for (const method of ['select', 'eq', 'is', 'order', 'neq', 'insert', 'update', 'delete', 'upsert']) query[method] = vi.fn(() => query);
  query.then = vi.fn();
  query.maybeSingle = vi.fn();
  query.single = vi.fn();
  const storage = { upload: vi.fn(), list: vi.fn(), remove: vi.fn(), getPublicUrl: vi.fn((path: string) => ({ data: { publicUrl: `https://test.invalid/media/${path}` } })) };
  return { configured: true, query, from: vi.fn(() => query), storage };
});
vi.mock('../src/lib/supabase', () => ({
  get isSupabaseConfigured() { return backend.configured; },
  supabase: { from: backend.from, storage: { from: () => backend.storage } },
}));

import { fetchPublishedProjects, createProject, updateProject } from '../src/services/projectService';
import { fetchPublishedArticles, updateArticle } from '../src/services/articleService';
import { fetchSiteSettings } from '../src/services/siteService';
import { verifyAdmin } from '../src/services/adminService';
import { uploadMedia, listMedia } from '../src/services/mediaService';
import { PROJECTS, ARTICLES } from '../src/data/portfolioData';
import type { ProjectRecord } from '../src/types/database';

beforeEach(() => {
  vi.clearAllMocks();
  backend.configured = true;
  backend.query.then.mockImplementation(resolve => Promise.resolve({ data: [], error: null }).then(resolve));
  backend.query.maybeSingle.mockResolvedValue({ data: null, error: null });
  vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 1, height: 1, close: vi.fn() }));
});
afterEach(() => vi.unstubAllGlobals());

describe('configured public data never revives static content', () => {
  it('returns empty published lists and missing settings', async () => {
    expect(await fetchPublishedProjects()).toEqual([]);
    expect(await fetchPublishedArticles()).toEqual([]);
    expect(await fetchSiteSettings()).toBeNull();
    expect(backend.query.eq).toHaveBeenCalledWith('status', 'published');
    expect(backend.query.order).toHaveBeenCalledWith('sort_order', { ascending: true });
    expect(backend.query.order).toHaveBeenCalledWith('created_at', { ascending: false });
  });
  it('propagates query errors and network rejection', async () => {
    const failure = new Error('offline');
    backend.query.then.mockImplementation(resolve => Promise.resolve({ data: null, error: failure }).then(resolve));
    backend.query.maybeSingle.mockRejectedValue(failure);
    await expect(fetchPublishedProjects()).rejects.toThrow('offline');
    await expect(fetchPublishedArticles()).rejects.toThrow('offline');
    await expect(fetchSiteSettings()).rejects.toThrow('offline');
  });
  it('uses local data only when unconfigured', async () => {
    backend.configured = false;
    expect(await fetchPublishedProjects()).toBe(PROJECTS);
    expect(await fetchPublishedArticles()).toBe(ARTICLES);
    expect((await fetchSiteSettings())?.site_intro).toBeTruthy();
    expect(backend.from).not.toHaveBeenCalled();
  });
  it('normalizes empty JSON settings without static values', async () => {
    backend.query.maybeSingle.mockResolvedValue({ data: { id: 'default', currently: {}, contact: {}, about: {} }, error: null });
    const data = await fetchSiteSettings();
    expect(data?.about.now).toEqual([]);
    expect(data?.currently.building).toBe('');
  });
});

it('requires admin membership and fails closed on errors', async () => {
  expect(await verifyAdmin('user')).toBe(false);
  backend.query.maybeSingle.mockResolvedValue({ data: { user_id: 'user' }, error: null });
  expect(await verifyAdmin('user')).toBe(true);
  backend.query.maybeSingle.mockResolvedValue({ data: null, error: { message: 'denied' } });
  await expect(verifyAdmin('user')).rejects.toThrow('无法验证');
});

it('reports duplicate slug even when a concurrent insert wins after precheck', async () => {
  backend.query.single.mockResolvedValue({ error: { code: '23505' }, data: null });
  await expect(createProject({ title: 'Test', slug: 'duplicate', status: 'draft' } as ProjectRecord)).rejects.toThrow('Slug 已存在');
});

describe('media validation and listing', () => {
  it('rejects GIF and files over 5MB before upload', async () => {
    await expect(uploadMedia(new File(['gif'], 'bad.gif', { type: 'image/gif' }))).rejects.toThrow('JPG');
    await expect(uploadMedia(new File(['png'], 'bad.gif', { type: 'image/png' }))).rejects.toThrow('JPG');
    await expect(uploadMedia(new File([new Uint8Array(5242881)], 'large.png', { type: 'image/png' }))).rejects.toThrow('5MB');
    expect(backend.storage.upload).not.toHaveBeenCalled();
  });
  it.each([['jpg', 'image/jpeg'], ['jpeg', 'image/jpeg'], ['png', 'image/png'], ['webp', 'image/webp']])('accepts %s', async (ext, type) => {
    backend.storage.upload.mockResolvedValue({ error: null });
    const bytes = type === 'image/jpeg' ? new Uint8Array([255, 216, 255]) : type === 'image/png' ? new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]) : new TextEncoder().encode('RIFF1234WEBP');
    expect((await uploadMedia(new File([bytes], `ok.${ext}`, { type }))).path).toMatch(new RegExp(`\\.${ext}$`));
  });
  it('rejects forged image MIME/extension and corrupt images before Storage', async () => {
    await expect(uploadMedia(new File(['<script>bad</script>'], 'fake.png', { type: 'image/png' }))).rejects.toThrow('内容与文件格式');
    const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    await expect(uploadMedia(new File([png], 'fake.jpg', { type: 'image/png' }))).rejects.toThrow('内容与文件格式');
    vi.mocked(createImageBitmap).mockRejectedValue(new Error('decode failed'));
    await expect(uploadMedia(new File([png], 'broken.png', { type: 'image/png' }))).rejects.toThrow('无法解码');
    expect(backend.storage.upload).not.toHaveBeenCalled();
  });
  it('retains nested folder paths and paginates past 100 objects', async () => {
    backend.storage.list.mockImplementation((folder, { offset }) => Promise.resolve({ error: null, data:
      !folder ? [{ name: 'projects', id: null }] : folder === 'projects' ? [{ name: 'nested', id: null }] :
      offset === 0 ? Array.from({ length: 100 }, (_, n) => ({ id: String(n), name: `${n}.png` })) : [{ id: 'last', name: 'last.png' }],
    }));
    const files = await listMedia();
    expect(files).toHaveLength(101);
    expect(files[100].path).toBe('projects/nested/last.png');
  });
});

describe('optimistic concurrency guard for content updates', () => {
  it('blocks updateProject and updateArticle when expectedUpdatedAt or expectedTranslationsUpdatedAt does not match live row', async () => {
    backend.query.maybeSingle.mockResolvedValueOnce({ data: null, error: null });
    await expect(
      updateProject('proj-1', { title: 'Updated' }, {
        expectedUpdatedAt: '2026-12-01T00:00:00Z',
        expectedTranslationsUpdatedAt: '2026-12-02T00:00:00Z',
      })
    ).rejects.toThrow('静默覆盖');
    expect(backend.query.eq).toHaveBeenCalledWith('updated_at', '2026-12-01T00:00:00Z');
    expect(backend.query.eq).toHaveBeenCalledWith('translations_updated_at', '2026-12-02T00:00:00Z');

    backend.query.maybeSingle.mockResolvedValueOnce({ data: null, error: { code: 'PGRST116' } });
    await expect(
      updateArticle('art-1', { title: 'Updated' }, {
        expectedUpdatedAt: '2026-12-01T00:00:00Z',
        expectedTranslationsUpdatedAt: null,
      })
    ).rejects.toThrow('静默覆盖');
    expect(backend.query.is).toHaveBeenCalledWith('translations_updated_at', null);
  });
});
