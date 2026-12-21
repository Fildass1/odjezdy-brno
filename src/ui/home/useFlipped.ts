import { useCallback, useState } from 'react';

/** Remembers which cards the user flipped from their default (collapsed or expanded). */
export function useFlipped() {
  const [flipped, setFlipped] = useState<ReadonlySet<string>>(new Set());
  const toggle = useCallback((key: string) => {
    setFlipped((old) => {
      const next = new Set(old);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  }, []);
  return { flipped, toggle };
}
