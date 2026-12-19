import { render, screen } from '@testing-library/react-native';
import { demoBundle } from '../../dev/demoBundle';
import type { Row } from '../../engine/rows';
import { DepartureRow } from '../DepartureRow';

it("'none' row shows \"dnes už nejede\" with a matching accessibility label", async () => {
  const row: Row = { key: 'k', platform: 0, route: 0, headsign: 'Komárov', state: 'none', first: null, second: null };
  await render(<DepartureRow row={row} bundle={demoBundle} now={Date.now()} />);
  expect(screen.getByText('dnes už nejede')).toBeTruthy();
  expect(screen.getByLabelText('Tramvaj 12 směr Komárov, dnes už nejede')).toBeTruthy();
});
