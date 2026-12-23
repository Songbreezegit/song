import { describe, expect, it } from 'vitest';
import { localizeLegacyDefault } from '../src/lib/legacyDefaults';
import { translateKey } from '../src/i18n/utils';

describe('localizeLegacyDefault', () => {
  const zhT = (key: string) => translateKey(key, 'zh');
  const enT = (key: string) => translateKey(key, 'en');

  it('localizes known legacy English defaults on zh routes', () => {
    expect(localizeLegacyDefault('Building small tools for a brighter day.', 'zh', zhT, 'home.hero.defaultCurrently'))
      .toBe('在整理笔记与日常工具');
    expect(localizeLegacyDefault('Chongqing, China', 'zh', zhT, 'home.hero.defaultLocation'))
      .toBe('中国 · 重庆');
    expect(localizeLegacyDefault('Open for freelance, interesting open-source collabs & discussions.', 'zh', zhT, 'contact.statusDefault'))
      .toBe('欢迎开源协作与技术交流。');
  });

  it('preserves custom admin copy verbatim in zh', () => {
    expect(localizeLegacyDefault('正在打磨一个本地笔记插件', 'zh', zhT, 'home.hero.defaultCurrently'))
      .toBe('正在打磨一个本地笔记插件');
    expect(localizeLegacyDefault('Chengdu, China', 'zh', zhT, 'home.hero.defaultLocation'))
      .toBe('Chengdu, China');
    expect(localizeLegacyDefault('Custom availability note', 'zh', zhT, 'contact.statusDefault'))
      .toBe('Custom availability note');
  });

  it('falls back when empty and leaves non-zh values untouched', () => {
    expect(localizeLegacyDefault('  ', 'zh', zhT, 'home.hero.defaultCurrently'))
      .toBe('在整理笔记与日常工具');
    expect(localizeLegacyDefault('Custom text', 'en', enT, 'home.hero.defaultCurrently'))
      .toBe('Custom text');
  });
});
