import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import Connections from './Connections';
import api from '../api';

jest.mock('../api');

const off = {
  mfp_username: '',
  google_fit: false,
  google_fit_food: false,
  garmin: false,
};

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

test('turns on food separately from sleep and syncs it', async () => {
  api.patch.mockResolvedValue({ data: { ...off, google_fit_food: true } });
  api.post.mockResolvedValue({ data: { message: 'Synced 28 meals' } });
  render(<Connections />);
  fireEvent.click(await screen.findByLabelText('Sync food'));
  fireEvent.click(await screen.findByText('Sync the last 90 days'));

  expect(await screen.findByText('Synced 28 meals')).toBeInTheDocument();
  expect(api.patch).toHaveBeenCalledWith('/api/user/settings', {
    google_fit_food: true,
  });
  expect(api.post.mock.calls[0][0]).toMatch(/^\/api\/fit\/sync-food\?days=90/);
  expect(screen.getByLabelText('Sync sleep')).not.toBeChecked();
});
