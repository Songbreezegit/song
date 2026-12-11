export interface OptimisticVersionExpectation {
  expectedUpdatedAt?: string;
  expectedTranslationsUpdatedAt?: string | null;
}

export function hasOptimisticExpectation(options?: OptimisticVersionExpectation): boolean {
  return Boolean(options?.expectedUpdatedAt) || options?.expectedTranslationsUpdatedAt !== undefined;
}

export function applyOptimisticExpectation<
  T extends {
    eq: (column: string, value: string) => T;
    is: (column: string, value: null) => T;
  },
>(query: T, options?: OptimisticVersionExpectation): T {
  let next = query;
  if (options?.expectedUpdatedAt) {
    next = next.eq('updated_at', options.expectedUpdatedAt);
  }
  if (options?.expectedTranslationsUpdatedAt !== undefined) {
    next = options.expectedTranslationsUpdatedAt === null
      ? next.is('translations_updated_at', null)
      : next.eq('translations_updated_at', options.expectedTranslationsUpdatedAt);
  }
  return next;
}
