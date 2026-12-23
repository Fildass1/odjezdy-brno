import { fireEvent, render, screen } from '@testing-library/react-native';
import { FirstLaunch } from '@/ui/FirstLaunch';

it('says it is downloading and needs internet', async () => {
  await render(<FirstLaunch failed={false} appOutdated={false} onRetry={jest.fn()} />);
  expect(screen.getByText('Stahuji jízdní řád… (potřebuje internet)')).toBeTruthy();
  expect(screen.queryByRole('button')).toBeNull();
});

it('after a failure explains it and offers a retry', async () => {
  const onRetry = jest.fn();
  await render(<FirstLaunch failed appOutdated={false} onRetry={onRetry} />);
  expect(screen.getByText('Jízdní řád se nepodařilo stáhnout. Zkontroluj připojení a zkus to znovu.')).toBeTruthy();
  expect(screen.queryByText(/Stahuji/)).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Zkusit znovu' }));
  expect(onRetry).toHaveBeenCalledTimes(1);
});

it('says the app has to be updated instead of blaming the connection', async () => {
  await render(<FirstLaunch failed appOutdated onRetry={jest.fn()} />);
  expect(screen.getByText(/Nainstaluj novou verzi aplikace/)).toBeTruthy();
  expect(screen.queryByText(/nepodařilo stáhnout/)).toBeNull();
});
