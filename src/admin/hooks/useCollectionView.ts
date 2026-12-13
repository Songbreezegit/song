import { useSearchParams } from 'react-router-dom';
import { filterCollection, readCollectionFilters, type CollectionFilters, type CollectionViewItem } from '../lib/collection';

export function useCollectionView<T extends CollectionViewItem>(items: T[], pageSize = 10) {
  const [params, setParams] = useSearchParams();
  const filters = readCollectionFilters(params);
  const filtered = filterCollection(items, filters);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const page = Math.min(filters.page, pageCount);

  const updateSearch = (edit: (next: URLSearchParams) => void) => {
    // Browser history can already contain the last filter while React is rendering it.
    const next = new URLSearchParams(window.location.search);
    edit(next);
    setParams(next, { replace: true });
  };

  const updateFilter = <K extends keyof CollectionFilters>(key: K, value: CollectionFilters[K]) => {
    updateSearch(next => {
      const parameter = key === 'query' ? 'q' : key;
      const isDefault = value === '' || (key === 'status' && value === 'all') ||
        (key === 'sort' && value === 'updated-desc') || (key === 'page' && value === 1);
      if (isDefault) next.delete(parameter);
      else next.set(parameter, String(value));
      if (key !== 'page') next.delete('page');
    });
  };

  const clearFilters = () => updateSearch(next => {
    for (const key of ['q', 'status', 'category', 'sort', 'page']) next.delete(key);
  });

  return {
    filters, updateFilter, updateSearch, clearFilters, filtered,
    visible: filtered.slice((page - 1) * pageSize, page * pageSize),
    page, pageSize, pageCount, total: filtered.length,
    hasFilters: Boolean(filters.query || filters.status !== 'all' || filters.category || filters.sort !== 'updated-desc'),
    search: params.toString() ? `?${params.toString()}` : '',
  };
}
