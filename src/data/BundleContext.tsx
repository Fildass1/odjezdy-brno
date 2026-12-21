import type { Bundle } from '../../shared/bundle-format';
import { demoBundle } from '../dev/demoBundle';
import { coverage } from '../engine/time';

export type BundleStatus = 'loading' | 'ready' | 'missing' | 'expired';

// TEMPORARY until Task 6 (bundle store): always the synthetic demo bundle. Task 6 swaps the implementation only.
export function useBundle(): { bundle: Bundle | null; status: BundleStatus; refresh(): void } {
  const status: BundleStatus = coverage(demoBundle, Date.now()) === 'expired' ? 'expired' : 'ready';
  return { bundle: demoBundle, status, refresh: () => {} };
}
