import { cityBundle as b } from '../fixtures/cityBundle';
import { arrangeFavourites } from '@/engine/nearby';

const idx = (id: string) => b.platforms.findIndex((p) => p.id === id);
const CESKA = [idx('U1073Z1')];
const KONECNEHO = [idx('U1262Z1')];
const at = (p: number, dLat = 0) => ({ lat: b.platforms[p]!.lat + dLat, lon: b.platforms[p]!.lon });

it('expands the near card first and marks the far one, whatever the saved order', () => {
  expect(arrangeFavourites(b, [CESKA, KONECNEHO], at(KONECNEHO[0]!))).toEqual([
    { index: 1, far: false },
    { index: 0, far: true },
  ]);
});

it('expands every card within 800 m, nearest first', () => {
  const between = { lat: 49.2017, lon: 16.601 }; // both within 800 m, closer to Konečného nám. or Česká
  const near = arrangeFavourites(b, [CESKA, KONECNEHO], between);
  expect(near.every((c) => !c.far)).toBe(true);
  const closerToKonecneho = { lat: 49.2027, lon: 16.598 };
  expect(arrangeFavourites(b, [CESKA, KONECNEHO], closerToKonecneho).map((c) => c.index)).toEqual([1, 0]);
});

it('keeps everything expanded in saved order when nothing is near or location is unknown', () => {
  const all = [
    { index: 0, far: false },
    { index: 1, far: false },
  ];
  expect(arrangeFavourites(b, [KONECNEHO, CESKA], { lat: 50, lon: 14 })).toEqual(all);
  expect(arrangeFavourites(b, [KONECNEHO, CESKA], null)).toEqual(all);
});

it('uses the nearest stop of a multi-stop card', () => {
  expect(arrangeFavourites(b, [CESKA, [idx('U1121Z1'), KONECNEHO[0]!]], at(KONECNEHO[0]!, 0.001))[0]).toEqual({
    index: 1,
    far: false,
  });
});

it('treats a card without any known platform as far', () => {
  expect(arrangeFavourites(b, [[], CESKA], at(CESKA[0]!))).toEqual([
    { index: 1, far: false },
    { index: 0, far: true },
  ]);
});
