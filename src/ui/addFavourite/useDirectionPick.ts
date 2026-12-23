import { useState } from 'react';

/** Which directions of a stop are ticked; a stop with a single direction starts ticked. */
export function useDirectionPick(platforms: { id: string }[]) {
  const [picked, setPicked] = useState<ReadonlySet<string>>(
    () => new Set(platforms.length === 1 ? platforms.map((p) => p.id) : []),
  );
  // In the order of the stop, whatever order they were ticked in.
  const ids = platforms.map((p) => p.id).filter((id) => picked.has(id));
  const flip = (id: string) =>
    setPicked((old) => {
      const next = new Set(old);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  return { picked, ids, flip };
}
