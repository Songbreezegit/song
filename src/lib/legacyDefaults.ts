const LEGACY_ZH_DEFAULTS: Record<string, string> = {
  'Building small tools for a brighter day.': 'home.hero.defaultCurrently',
  'Chongqing, China': 'home.hero.defaultLocation',
  'Open for freelance, interesting open-source collabs & discussions.': 'contact.statusDefault',
};

/**
 * Only maps known legacy English seed defaults into Chinese UI copy so
 * custom values edited in the admin dashboard remain verbatim.
 */
export function localizeLegacyDefault(
  value: string | null | undefined,
  language: string,
  t: (key: string) => string,
  fallbackKey: string,
): string {
  const trimmed = value?.trim();
  if (!trimmed) return t(fallbackKey);
  if (language === 'zh') {
    const mappedKey = LEGACY_ZH_DEFAULTS[trimmed];
    if (mappedKey) return t(mappedKey);
  }
  return value!;
}
