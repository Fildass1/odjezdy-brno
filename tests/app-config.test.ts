import { expo } from '../app.json';

it('keeps the app data out of Android backups: favourites stay only on the phone', () => {
  expect(expo.android).toHaveProperty('allowBackup', false);
});
