import { render, screen } from '@testing-library/react-native';

import About from '@/app/about';
import { useBundle } from '@/data/BundleContext';
import { bundle } from '../data/memoryIo';

jest.mock('@/data/BundleContext');

beforeEach(() =>
  jest.mocked(useBundle).mockReturnValue({
    bundle: bundle('abc123', '2026-12-28'),
    status: 'ready',
    updateFailed: false,
    stale: false,
    appOutdated: false,
    updating: false,
    refresh: jest.fn(),
  }),
);

it('shows the data attribution', async () => {
  await render(<About />);
  expect(screen.getByText('Data: KORDIS JMK (CC BY)')).toBeTruthy();
});

it('shows the version and validity dates of the loaded timetable', async () => {
  await render(<About />);
  expect(screen.getByText('Verze jízdního řádu: abc123')).toBeTruthy();
  const { days } = bundle('abc123');
  const end = new Date(Date.UTC(2026, 11, 28 + days - 1));
  expect(
    screen.getByText(`Platnost: 28. 12. 2026 - ${end.getUTCDate()}. ${end.getUTCMonth() + 1}. ${end.getUTCFullYear()}`),
  ).toBeTruthy();
});
