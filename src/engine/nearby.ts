import type { Bundle } from '../../contracts/timetable';
import { isBoardable } from './platforms';

export interface NearbyGroup {
  group: number;
  distanceM: number;
  /** Platform indices still to show (favourited platforms removed). */
  platforms: number[];
}

const EARTH_RADIUS_M = 6371000;
const rad = (d: number) => (d * Math.PI) / 180;

export const NEARBY_RADIUS_M = 800;

/** Great-circle distance between two coordinates, in metres. */
export function haversineM(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Distance in metres to the nearest of the platforms (indices into the bundle); Infinity for none. */
export function nearestPlatformM(b: Bundle, platforms: number[], lat: number, lon: number): number {
  return Math.min(...platforms.map((p) => haversineM(lat, lon, b.platforms[p]!.lat, b.platforms[p]!.lon)));
}

/**
 * Stop groups within `radiusM` (inclusive), nearest first. Group distance is the distance to its nearest
 * remaining platform; platforms in `hiddenPlatformIds` (favourites) and arrival-only platforms are removed, and a
 * group with no platform left is dropped.
 */
export function nearbyGroups(
  b: Bundle,
  lat: number,
  lon: number,
  hiddenPlatformIds: ReadonlySet<string>,
  radiusM = NEARBY_RADIUS_M,
): NearbyGroup[] {
  const out: NearbyGroup[] = [];
  // The platform indices of a bundle point inside its list (isBundle checks it).
  b.groups.forEach((g, group) => {
    const platforms = g.platforms.filter(
      (p) => isBoardable(b.platforms[p]!) && !hiddenPlatformIds.has(b.platforms[p]!.id),
    );
    if (platforms.length === 0) return;
    const distanceM = nearestPlatformM(b, platforms, lat, lon);
    if (distanceM <= radiusM) out.push({ group, distanceM, platforms });
  });
  return out.sort((a, c) => a.distanceM - c.distanceM);
}

export interface ArrangedCard {
  /** Position in the input list. */
  index: number;
  /** True when other cards are near and this one is not: it starts collapsed. */
  far: boolean;
}

/**
 * Order of favourite cards for a position: cards with a platform within `radiusM` first (nearest first), the
 * rest after them in saved order. With no position or no near card, saved order and nothing is far.
 */
export function arrangeFavourites(
  b: Bundle,
  cards: number[][],
  coords: { lat: number; lon: number } | null,
  radiusM = NEARBY_RADIUS_M,
): ArrangedCard[] {
  const saved = cards.map((_, index) => ({ index, far: false }));
  if (!coords) return saved;
  const distance = cards.map((platforms) => nearestPlatformM(b, platforms, coords.lat, coords.lon));
  const distanceOf = (c: ArrangedCard) => distance[c.index]!; // one distance per card
  const near = saved.filter((c) => distanceOf(c) <= radiusM);
  if (near.length === 0) return saved;
  near.sort((a, c) => distanceOf(a) - distanceOf(c));
  return [...near, ...saved.filter((c) => distanceOf(c) > radiusM).map((c) => ({ ...c, far: true }))];
}
