import { render, screen } from '@testing-library/react';
import Activity from './Activity';
import api from '../api';

jest.mock('../api');

test('shows columns only for data the user has', async () => {
  api.get.mockResolvedValue({
    data: [
      { id: 2, date: '2026-12-29', steps: 15405, floors: null, stress: 30 },
      { id: 1, date: '2026-12-28', steps: null, floors: null, stress: 0 },
    ],
  });
  render(<Activity />);
  const headers = (await screen.findAllByRole('columnheader')).map(
    (cell) => cell.textContent
  );
  expect(headers).toEqual(['Date', 'Steps', 'Stress']);
  const cells = (row) =>
    [...row.querySelectorAll('td')].map((cell) => cell.textContent);
  const [, newest, oldest] = screen.getAllByRole('row');
  expect(cells(newest)).toEqual(['2026-12-29', '15,405', '30']);
  expect(cells(oldest)).toEqual(['2026-12-28', '-', '0']);
});

test('says what to do when there is no data', async () => {
  api.get.mockResolvedValue({ data: [] });
  render(<Activity />);
  expect(await screen.findByText(/Connect a source/)).toBeInTheDocument();
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
});
