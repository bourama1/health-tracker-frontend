import { fireEvent, render, screen, within } from '@testing-library/react';
import Nutrition from './Nutrition';
import api from '../api';
import { toDateStr } from '../utils/date';

jest.mock('../api');

const profile = {
  sex: 'male',
  birth_year: new Date().getFullYear() - 30,
  height_cm: 180,
  activity: 1.55,
  goal_kg_week: 0,
  protein_per_kg: 2,
  fat_share: 60,
};
const weights = [
  { date: '2026-12-01', bodyweight: 90 },
  { date: '2026-12-28', bodyweight: null, chest: 100 },
  { date: '2026-12-20', bodyweight: 80 },
];

const answer = (measurements, nutrition_profile) =>
  api.get.mockImplementation((url) => {
    if (url === '/api/measurements')
      return Promise.resolve({ data: measurements });
    if (url === '/api/user/settings')
      return Promise.resolve({ data: { nutrition_profile } });
    if (url.startsWith('/api/nutrition/diary'))
      return Promise.resolve({
        data: {
          items: [
            {
              id: 1,
              date: toDateStr(new Date()),
              meal_name: 'Lunch',
              nutritional_contents: { energy: { value: 1200 }, protein: 80 },
            },
          ],
        },
      });
    return Promise.resolve({ data: [] });
  });

test('compares the day with targets from the last saved weight', async () => {
  answer(weights, profile);
  render(<Nutrition />);
  expect(await screen.findByText('1200 / 2759 kcal')).toBeInTheDocument();
  expect(screen.getByText('80 / 160 g')).toBeInTheDocument();
  expect(screen.getByRole('progressbar', { name: 'Protein' })).toHaveAttribute(
    'aria-valuenow',
    '50'
  );
});

test('says what is missing instead of showing bars without a target', async () => {
  answer([], profile);
  render(<Nutrition />);
  expect(await screen.findByText(/Save your weight/)).toBeInTheDocument();
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
});

test('sets a goal and own macros, and keeps the form when saving fails', async () => {
  answer(weights, profile);
  render(<Nutrition />);
  fireEvent.click(await screen.findByText('Change targets'));
  const dialog = await screen.findByRole('dialog');
  fireEvent.mouseDown(within(dialog).getByLabelText(/Goal/));
  fireEvent.click(await screen.findByText('Lose 0.5 kg a week'));
  fireEvent.change(within(dialog).getByLabelText(/Fat/), {
    target: { value: '40' },
  });
  expect(within(dialog).getByText('2209 kcal a day')).toBeInTheDocument();

  const sent = { ...profile, goal_kg_week: -0.5, fat_share: 40 };
  api.patch.mockRejectedValueOnce({ response: { data: { error: 'Nope' } } });
  fireEvent.click(within(dialog).getByText('Save'));
  expect(await within(dialog).findByText('Nope')).toBeInTheDocument();
  expect(api.patch).toHaveBeenCalledWith('/api/user/settings', {
    nutrition_profile: sent,
  });

  api.patch.mockResolvedValueOnce({ data: { nutrition_profile: sent } });
  fireEvent.click(within(dialog).getByText('Save'));
  expect(await screen.findByText('1200 / 2209 kcal')).toBeInTheDocument();
});
