import { render, screen } from '@testing-library/react-native';
import { RealtimeStatus } from '@/ui/RealtimeStatus';

const NOW = 1_800_000_000_000;

it.each([
  [true, NOW, 'aktualizováno teď'],
  [true, NOW - 59_000, 'aktualizováno teď'],
  [true, NOW + 20_000, 'aktualizováno teď'], // the feed's clock is ahead of the phone's
  [true, NOW - 180_000, 'aktualizováno před 3 min'],
  [false, NOW, 'bez živých dat'],
  [false, null, 'bez živých dat'],
])('live %s, updated at %s -> "%s"', async (live, updatedAt, label) => {
  await render(<RealtimeStatus live={live} updatedAt={updatedAt} now={NOW} />);
  expect(screen.getByText(label)).toBeTruthy();
});
