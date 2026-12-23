import { useCallback, useState } from 'react';

/** A set of keys and a stable way to add or remove one; `initial` is read on the first render only. */
export function useToggleSet(initial: () => Iterable<string> = () => []) {
  const [set, setSet] = useState<ReadonlySet<string>>(() => new Set(initial()));
  const toggle = useCallback((key: string) => {
    setSet((old) => {
      const next = new Set(old);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  }, []);
  return [set, toggle] as const;
}
