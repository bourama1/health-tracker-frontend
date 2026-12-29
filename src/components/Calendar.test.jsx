import { fireEvent, render, screen } from '@testing-library/react';
import Calendar from './Calendar';

const props = {
  sleep: [
    { date: '2026-12-30', sleep_score: 87 },
    { date: '2027-01-02', sleep_score: null },
  ],
  workouts: [{ date: '2026-12-30' }],
  nutrition: [{ date: '2026-12-31' }],
  activeDate: '2026-12-31',
};
const phone = (matches) => {
  window.matchMedia = () => ({
    matches,
    addEventListener: () => {},
    removeEventListener: () => {},
  });
};
const days = () =>
  screen.getAllByRole('button').filter((b) => b.hasAttribute('aria-pressed'));

afterEach(() => delete window.matchMedia);

test('says what each day has and lets the user pick one', () => {
  phone(false);
  const onSelect = jest.fn();
  render(<Calendar {...props} onSelect={onSelect} />);
  expect(days()).toHaveLength(31);
  fireEvent.click(
    screen.getByLabelText('Wednesday, December 30: sleep 87, good, workout')
  );
  expect(onSelect).toHaveBeenCalledWith('2026-12-30');
  expect(screen.getByLabelText('Thursday, December 31: food')).toHaveAttribute(
    'aria-pressed',
    'true'
  );

  // From the 31st: February must not be skipped
  fireEvent.click(screen.getByLabelText('Next month'));
  fireEvent.click(screen.getByLabelText('Next month'));
  expect(screen.getByText('February 2027')).toBeInTheDocument();
  expect(days()).toHaveLength(28);
});

test('a phone starts with the week of the chosen day', () => {
  phone(true);
  render(<Calendar {...props} onSelect={() => {}} />);
  expect(screen.getByText('Dec 28 – Jan 3')).toBeInTheDocument();
  expect(days()).toHaveLength(7);
  expect(screen.getByLabelText('Saturday, January 2: sleep')).toBeVisible();
  fireEvent.click(screen.getByLabelText('Next week'));
  expect(screen.getByText('Jan 4 – Jan 10')).toBeInTheDocument();
  fireEvent.click(screen.getByText('Show month'));
  expect(days()).toHaveLength(31);
  fireEvent.click(screen.getByText('Show week')); // back to the chosen day
  expect(screen.getByText('Dec 28 – Jan 3')).toBeInTheDocument();
});
