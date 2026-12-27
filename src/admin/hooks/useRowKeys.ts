import { useMemo, useRef, useState } from 'react';

// Editor rows don't have database IDs. Keep their React identity local to
// the editor, including blank and duplicate rows, without touching the draft.
export function useRowKeys(length: number) {
  const initial = useMemo(() => Array.from({ length }, (_, i) => i), [length]);
  const [order, setOrder] = useState(initial);
  const serial = useRef(0);
  // A refresh may replace the draft or trim blank rows on save.
  const keys = order.length === length ? order : initial;
  return {
    keys,
    insert(index = length) {
      const next = [...keys];
      next.splice(index, 0, --serial.current);
      setOrder(next);
    },
    remove(index: number) {
      setOrder(keys.filter((_, i) => i !== index));
    },
    swap(index: number, other: number) {
      const next = [...keys];
      [next[index], next[other]] = [next[other], next[index]];
      setOrder(next);
    },
  };
}
