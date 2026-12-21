import { FORMAT_VERSION, type Bundle, type Manifest, type RouteType } from '../shared/bundle-format';

// Compile-time check (covered by `typecheck`): the contract types are usable and strict.
const routeTypes: RouteType[] = [0, 3, 800];
// @ts-expect-error rail (2) is not an allowed route type
const rail: RouteType = 2;
void rail;

it('exposes the bundle format version used by Bundle and Manifest', () => {
  const v: Manifest['formatVersion'] & Bundle['formatVersion'] = FORMAT_VERSION;
  expect(v).toBe(1);
  expect(routeTypes).toEqual([0, 3, 800]);
});
