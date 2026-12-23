import type { TimedDeparture } from '../engine/rows';
import { pragueClock } from '../engine/time';

const MIN = 60000;
/** Shown and spoken for a line with nothing left to leave. */
export const NO_DEPARTURE = 'dnes už nejede';
const VE_HOURS = new Set([2, 3, 4, 12, 13, 14, 20, 21, 22, 23]);

/** Whole minutes from now until a time. */
const minutesUntil = (ms: number, nowMs: number) => Math.floor((ms - nowMs) / MIN);

/** True for a departure so far ahead that it is given as a clock time, not as minutes. */
export const isOverAnHourAway = (ms: number, nowMs: number) => ms - nowMs > 60 * MIN;

/** "teď" when under a minute away (or just departed), else "N min". */
export function minutesLabel(expectedMs: number, nowMs: number): string {
  const minutes = minutesUntil(expectedMs, nowMs);
  return minutes < 1 ? 'teď' : `${minutes} min`;
}

/** "aktualizováno teď" / "aktualizováno před N min" for live data, else "bez živých dat". */
export function realtimeLabel(live: boolean, updatedAt: number | null, nowMs: number): string {
  if (!live || updatedAt === null) return 'bez živých dat';
  const age = minutesLabel(nowMs, updatedAt); // the same wording, counted backwards
  return `aktualizováno ${age === 'teď' ? age : `před ${age}`}`;
}

/** Prague time "7:43" (no leading zero on hours). */
export function clockLabel(ms: number): string {
  const { hours, minutes } = pragueClock(ms);
  return `${hours}:${String(minutes).padStart(2, '0')}`;
}

/** "další spoj v|ve H:MM" for a departure more than an hour away. */
export function nextAtLabel(ms: number): string {
  const prep = VE_HOURS.has(pragueClock(ms).hours) ? 've' : 'v';
  return `další spoj ${prep} ${clockLabel(ms)}`;
}

/** "2026-12-05" -> "5. 12. 2026". */
export function dateLabel(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  return `${day}. ${month}. ${year}`;
}

/** "+N" = whole minutes from now to the second departure; "" if there is none. */
export function plusLabel(second: TimedDeparture | null, nowMs: number): string {
  return second ? `+${minutesUntil(second.expectedMs, nowMs)}` : '';
}

/**
 * Next departures on one line: "2 · 9 · 17 min". Those more than 60 minutes away are clock times
 * ("5 · 60 min · 9:30"), so the list never reads like "1452 min".
 */
export function timesLabel(times: number[], nowMs: number): string {
  const soon = times.filter((t) => !isOverAnHourAway(t, nowMs)).map((t) => minutesUntil(t, nowMs));
  const numbers = soon.map((m) => (m < 1 ? 'teď' : String(m))).join(' · ');
  const minutes = soon.some((m) => m >= 1) ? `${numbers} min` : numbers;
  const clocks = times.slice(soon.length).map(clockLabel);
  return [minutes, ...clocks].filter(Boolean).join(' · ');
}

/**
 * Direction names of one stop's platforms. Identical ones get the platform number from the id ("U1Z3" -> 3), or
 * the whole id when that number repeats too.
 */
export function directionLabels(platforms: { id: string; dir: string }[]): string[] {
  const number = (id: string) => /Z(\w+)$/.exec(id)?.[1];
  return platforms.map(({ id, dir }) => {
    const same = platforms.filter((p) => p.dir === dir);
    if (same.length === 1) return dir;
    const n = number(id);
    const unique = n !== undefined && same.filter((p) => number(p.id) === n).length === 1;
    return `${dir} (nástupiště ${unique ? n : id})`;
  });
}

const FAVOURITES_NOTE = {
  load: 'Oblíbené se nepodařilo načíst - změny se neuloží.',
  save: 'Oblíbené se nepodařilo uložit.',
  damaged: 'Uložené oblíbené byly poškozené a nešly načíst.',
  outdated: 'Část uložených oblíbených byla poškozená - poslední změna může chybět.',
};

/** What to tell the user when something is wrong with the stored favourites. */
export function favouritesNote(problem: keyof typeof FAVOURITES_NOTE): string {
  return FAVOURITES_NOTE[problem];
}

/** "1 minutu" / "2 minuty" / "5 minut" for spoken labels. */
export function minutesSpoken(n: number): string {
  return `${n} ${n === 1 ? 'minutu' : n >= 2 && n <= 4 ? 'minuty' : 'minut'}`;
}

/** Spoken "za N minut". */
export function inSpoken(ms: number, nowMs: number): string {
  return `za ${minutesSpoken(minutesUntil(ms, nowMs))}`;
}

/** Spoken time of the next departure: "odjíždí teď" when under a minute away, else "za N minut". */
export function leavingSpoken(ms: number, nowMs: number): string {
  return minutesUntil(ms, nowMs) < 1 ? 'odjíždí teď' : inSpoken(ms, nowMs);
}

/** The times of one departure, as the engine gives them. */
export type Timing = Pick<TimedDeparture, 'scheduledMs' | 'expectedMs' | 'delaySec'>;

/** True when a departure is known to run off its timetable time. */
export const isDelayed = (d: Timing): boolean => d.delaySec !== null && d.delaySec !== 0;

/** What to add to a spoken label about a delayed or early departure; "" for one on the timetable time. */
export function delaySpoken(d: Timing): string {
  if (!isDelayed(d)) return '';
  const minutes = Math.round(d.delaySec! / 60);
  const words = minutes > 0 ? `zpoždění o ${minutesSpoken(minutes)}` : `o ${minutesSpoken(-minutes)} dříve`;
  return `, ${words}, podle jízdního řádu ${clockLabel(d.scheduledMs)}`;
}

/** The hint to add the first favourite; null when there are some, or when they could not be loaded. */
export function noFavouritesHint(empty: boolean, error: keyof typeof FAVOURITES_NOTE | null): string | null {
  return empty && error !== 'load' ? 'Přidej oblíbenou zastávku ☆' : null;
}

const VEHICLE: Record<number, string> = { 0: 'Tramvaj', 3: 'Autobus', 800: 'Trolejbus' };
/** Czech vehicle name for a route type; a generic word for "line" when the type is unknown. */
export const vehicleName = (type: number): string => VEHICLE[type] ?? 'Linka';

/** The start of a departure row's spoken label: vehicle, line number and direction. */
export function lineSpoken(route: { type: number; name: string }, headsign: string): string {
  return `${vehicleName(route.type)} ${route.name} směr ${headsign}`;
}
