import { render, screen } from '@testing-library/react-native';

import About from '../app/about';

it('shows the data attribution', async () => {
  await render(<About />);
  expect(screen.getByText('Data: KORDIS JMK (CC BY)')).toBeTruthy();
});
