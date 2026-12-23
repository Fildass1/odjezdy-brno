import { isBoardable } from '@/engine/platforms';
import { makeBundle } from './fixture';

it('a platform is boardable when some pattern can be boarded there', () => {
  const platform = makeBundle().platforms[0]!;
  expect(isBoardable(platform)).toBe(true);
  expect(isBoardable({ ...platform, stops: [] })).toBe(false);
});
