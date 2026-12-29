import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import Connections from './Connections';
import api from '../api';

jest.mock('../api');

const off = { mfp_username: '', google_fit: false, garmin: false };

beforeEach(() => {
  api.get.mockResolvedValue({ data: off });
});

test('connects Garmin and clears the key from the page', async () => {
  api.patch.mockResolvedValue({ data: { ...off, garmin: true } });
  render(<Connections />);
  fireEvent.change(await screen.findByLabelText('Garmin key'), {
    target: { value: 'secret' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Connect' }));

  expect(await screen.findByText('Garmin is connected')).toBeInTheDocument();
  expect(api.patch).toHaveBeenCalledWith('/api/user/settings', {
    garmin_key: 'secret',
  });
  expect(screen.getByLabelText('New Garmin key')).toHaveValue('');
  expect(
    screen.getByRole('button', { name: 'Disconnect' })
  ).toBeInTheDocument();
});

test('shows why a key was refused and keeps it for correction', async () => {
  api.patch.mockRejectedValue({
    response: { data: { error: 'Garmin refused the API key.' } },
  });
  render(<Connections />);
  fireEvent.change(await screen.findByLabelText('Garmin key'), {
    target: { value: 'wrong' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Connect' }));

  expect(
    await screen.findByText('Garmin refused the API key.')
  ).toBeInTheDocument();
  await waitFor(() =>
    expect(screen.getByLabelText('Garmin key')).toHaveValue('wrong')
  );
});
