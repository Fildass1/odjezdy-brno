import { useToggleSet } from '../useToggleSet';

/** Which directions of a stop are ticked; a stop with a single direction starts ticked. */
export function useDirectionPick(platforms: { id: string }[]) {
  const [picked, flip] = useToggleSet(() => (platforms.length === 1 ? platforms.map((p) => p.id) : []));
  // In the order of the stop, whatever order they were ticked in.
  const ids = platforms.map((p) => p.id).filter((id) => picked.has(id));
  return { picked, ids, flip };
}
