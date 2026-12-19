import type { Bundle } from '../../shared/bundle-format';

export interface NearbyGroup {
  group: number;
  distanceM: number;
  /** Platform indices still to show (favourited platforms removed). */
  platforms: number[];
}

const EARTH_RADIUS_M = 6371000;
const rad = (d: number) => (d * Math.PI) / 180;

export function haversineM(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(a)));
}

/**
 * Stop groups within `radiusM` (inclusive), nearest first. Group distance is the distance to its nearest
 * remaining platform; platforms in `hiddenPlatformIds` (favourites) are removed, and a group with no platform
 * left is dropped.
 */
export function nearbyGroups(
  b: Bundle,
  lat: number,
  lon: number,
  hiddenPlatformIds: ReadonlySet<string>,
  radiusM = 800,
): NearbyGroup[] {
  const out: NearbyGroup[] = [];
  b.groups.forEach((g, group) => {
    const platforms = g.platforms.filter((p) => !hiddenPlatformIds.has(b.platforms[p].id));
    if (platforms.length === 0) return;
    let distanceM = Infinity;
    for (const p of platforms) {
      const pl = b.platforms[p];
      distanceM = Math.min(distanceM, haversineM(lat, lon, pl.lat, pl.lon));
    }
    if (distanceM <= radiusM) out.push({ group, distanceM, platforms });
  });
  return out.sort((a, c) => a.distanceM - c.distanceM);
}
