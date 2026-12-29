import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from '@testing-library/react';
import Workouts from './Workouts';
import api from '../api';
import Notices from './Notices';

vi.mock('../api');

// Mock ExerciseLibrary to decouple Workouts tests from ExerciseLibrary internals
vi.mock('./ExerciseLibrary', () => ({
  default: ({ onAddExercise, showAdd }) => (
    <div data-testid="mock-exercise-library">
      <button
        onClick={() =>
          onAddExercise?.({
            id: 'ex1',
            name: 'Exercise 1',
            primary_muscles: 'chest',
          })
        }
      >
        Add Exercise 1
      </button>
    </div>
  ),
}));

const mockPlans = [
  {
    id: 1,
    name: 'Test Plan',
    days: [
      {
        id: 10,
        name: 'Day 1',
        exercises: [
          {
            exercise_id: 'ex1',
            name: 'Exercise 1',
            sets: 3,
            reps: 10,
            primary_muscles: 'chest',
            exercise_type: 'weighted',
          },
        ],
      },
    ],
  },
];

describe('Workouts Component', () => {
  beforeEach(() => {
    api.get.mockImplementation((url) => {
      if (url === '/api/workouts/plans')
        return Promise.resolve({ data: mockPlans });
      if (url === '/api/workouts/sessions')
        return Promise.resolve({ data: [] });
      if (url === '/api/workouts/stats')
        return Promise.resolve({
          data: {
            totalSessions: 0,
            totalSets: 0,
            totalPRs: 0,
            recentPRs: [],
            muscleVolume: [],
          },
        });
      if (url.includes('/last-for-day/'))
        return Promise.resolve({ data: null });
      if (url.includes('/exercises/suggestion/'))
        return Promise.resolve({ data: { suggested_weight: 50 } });
      return Promise.resolve({ data: [] });
    });
    api.post.mockResolvedValue({ data: { success: true } });
    api.delete.mockResolvedValue({ data: { success: true } });
  });

  afterEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  test('renders workout plans', async () => {
    render(
      <>
        <Notices />
        <Workouts />
      </>
    );
    expect(screen.getByText(/Workout Tracking/i)).toBeInTheDocument();
    expect(await screen.findByText('Test Plan')).toBeInTheDocument();
  });

  test('creates a new plan using PlanBuilder', async () => {
    render(
      <>
        <Notices />
        <Workouts />
      </>
    );

    fireEvent.click(screen.getByText(/Create New Plan/i));

    fireEvent.change(screen.getByLabelText(/Plan Name/i), {
      target: { value: 'New Strength Plan' },
    });

    fireEvent.click(screen.getByText(/Browse Exercise Library/i));
    fireEvent.click(screen.getByText('Add Exercise 1'));
    fireEvent.click(screen.getByText(/Back to Plan/i));

    expect(screen.getByText('Exercise 1')).toBeInTheDocument();

    const saveBtn = screen.getByText(/Save Plan/i);
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(
        '/api/workouts/plans',
        expect.objectContaining({
          name: 'New Strength Plan',
        })
      );
    });
  });

  test('logs a session using ActiveWorkout', async () => {
    render(
      <>
        <Notices />
        <Workouts />
      </>
    );

    // Wait for plans to load before clicking
    fireEvent.click(await screen.findByText('Test Plan'));
    fireEvent.click(await screen.findByText('Day 1'));

    expect(await screen.findByDisplayValue('Day 1')).toBeInTheDocument();

    // Weight, Reps, RPE for Set 1
    const inputs = screen.getAllByRole('spinbutton');
    fireEvent.change(inputs[0], { target: { value: '60' } }); // weight
    fireEvent.change(inputs[1], { target: { value: '12' } }); // reps

    const finishBtn = screen.getByText(/Finish Workout/i);
    fireEvent.click(finishBtn);

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(
        '/api/workouts/sessions',
        expect.objectContaining({
          day_id: 10,
          logs: expect.arrayContaining([
            expect.objectContaining({ weight: 60, reps: 12 }),
          ]),
        })
      );
    });
  });

  test('saves only the ticked sets once any set is ticked', async () => {
    render(
      <>
        <Notices />
        <Workouts />
      </>
    );
    fireEvent.click(await screen.findByText('Test Plan'));
    fireEvent.click(await screen.findByText('Day 1'));
    await screen.findByDisplayValue('Day 1');

    fireEvent.click(screen.getByRole('button', { name: '2' }));
    fireEvent.click(screen.getByText(/Finish Workout/i));

    await waitFor(() => expect(api.post).toHaveBeenCalled());
    expect(api.post.mock.calls[0][1].logs).toEqual([
      expect.objectContaining({ exercise_id: 'ex1', set_number: 2, reps: 10 }),
    ]);
  });

  test('adds an ad-hoc workout to an existing plan', async () => {
    api.put.mockResolvedValue({ data: {} });
    render(
      <>
        <Notices />
        <Workouts />
      </>
    );
    await screen.findByText('Test Plan');
    fireEvent.click(screen.getByText('Empty Workout'));
    fireEvent.click(await screen.findByText(/Add Exercise/i));
    fireEvent.click(await screen.findByText('Add Exercise 1'));
    await waitFor(() =>
      expect(
        screen.queryByTestId('mock-exercise-library')
      ).not.toBeInTheDocument()
    );
    fireEvent.change(screen.getByLabelText('Exercise 1 set 1 kg'), {
      target: { value: '60' },
    });
    fireEvent.click(screen.getByText(/Finish Workout/i));

    const choose = (combobox, option) => {
      fireEvent.mouseDown(combobox);
      fireEvent.click(screen.getByRole('option', { name: option }));
    };
    const dialog = await screen.findByRole('dialog');
    choose(within(dialog).getAllByRole('combobox')[0], 'Add to Existing Plan');
    choose(within(dialog).getAllByRole('combobox')[1], 'Test Plan');
    fireEvent.click(within(dialog).getByText('Save Plan'));

    await waitFor(() => expect(api.put).toHaveBeenCalled());
    const [url, plan] = api.put.mock.calls[0];
    expect(url).toBe('/api/workouts/plans/1');
    expect(plan.days).toHaveLength(2);
    expect(plan.days[1].exercises[0].exercise_id).toBe('ex1');
  });

  test('renders StatsPanel with stats data', async () => {
    const mockStats = {
      totalSessions: 10,
      totalSets: 100,
      totalPRs: 5,
      recentPRs: [
        { name: 'Bench Press', weight: 100, reps: 5, date: '2023-01-01' },
      ],
      muscleVolume: [{ muscle: 'chest', volume: 5000 }],
    };
    api.get.mockImplementation((url) => {
      if (url === '/api/workouts/stats')
        return Promise.resolve({ data: mockStats });
      return Promise.resolve({ data: [] });
    });

    render(
      <>
        <Notices />
        <Workouts />
      </>
    );

    fireEvent.click(screen.getByText('Stats'));

    expect(await screen.findByText('10')).toBeInTheDocument();
    expect(screen.getByText('Total Sessions')).toBeInTheDocument();
    expect(screen.getByText('Bench Press')).toBeInTheDocument();
  });

  test('renders HistoryPanel with session data', async () => {
    const mockHistory = [
      {
        id: 1,
        date: '2023-10-25',
        day_name: 'Chest Day',
        plan_name: 'Bulk Plan',
        logs: [
          {
            exercise_id: 'ex1',
            exercise_name: 'Bench Press',
            weight: 80,
            reps: 10,
            is_pr: true,
          },
        ],
      },
    ];
    api.get.mockImplementation((url) => {
      if (url === '/api/workouts/sessions?limit=30')
        return Promise.resolve({ data: mockHistory });
      return Promise.resolve({ data: [] });
    });

    render(
      <>
        <Notices />
        <Workouts />
      </>
    );

    fireEvent.click(screen.getByText('History'));

    expect(await screen.findByText(/2023-10-25/)).toBeInTheDocument();
    expect(await screen.findByText(/Chest Day/i)).toBeInTheDocument();
  });

  test('edits a saved workout', async () => {
    const session = {
      id: 7,
      date: '2026-12-20',
      day_name: 'Push',
      notes: 'watch',
      logs: [
        {
          exercise_id: 'bench',
          exercise_name: 'Bench Press',
          set_number: 1,
          weight: 80,
          reps: 8,
          notes: 'Garmin: Chest Press',
        },
        {
          exercise_id: 'bench',
          exercise_name: 'Bench Press',
          set_number: 2,
          weight: 80,
          reps: 6,
        },
      ],
    };
    api.get.mockImplementation((url) =>
      Promise.resolve({
        data: url.startsWith('/api/workouts/sessions') ? [session] : [],
      })
    );
    api.put.mockResolvedValue({ data: {} });
    render(
      <>
        <Notices />
        <Workouts />
      </>
    );
    fireEvent.click(screen.getByText('History'));
    fireEvent.click(await screen.findByText(/2026-12-20/));
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));

    fireEvent.change(screen.getByLabelText('Bench Press set 1 kg'), {
      target: { value: '82,5' },
    });
    fireEvent.click(screen.getByLabelText('Remove Bench Press set 2'));
    fireEvent.click(screen.getByText('Change'));
    fireEvent.click(screen.getByText('Add Exercise 1'));
    fireEvent.click(screen.getByText('Add set')); // left blank: not saved
    fireEvent.click(screen.getByText('Save'));

    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith('/api/workouts/sessions/7', {
        date: '2026-12-20',
        name: '',
        notes: 'watch',
        logs: [
          {
            exercise_id: 'ex1',
            set_number: 1,
            weight: 82.5,
            reps: 8,
            rpe: null,
            duration_seconds: null,
            notes: null,
            tempo: null,
          },
        ],
      })
    );
    await waitFor(() =>
      expect(screen.queryByText('Edit Workout')).not.toBeInTheDocument()
    );
  });

  test('WeeklyVolumeSummary calculates set counts correctly', async () => {
    render(
      <>
        <Notices />
        <Workouts />
      </>
    );

    fireEvent.click(screen.getByText(/Create New Plan/i));

    fireEvent.click(screen.getByText(/Browse Exercise Library/i));
    fireEvent.click(screen.getByText('Add Exercise 1'));
    fireEvent.click(screen.getByText(/Back to Plan/i));

    expect(await screen.findByText('3 sets')).toBeInTheDocument();
    expect(screen.getAllByText(/chest/i).length).toBeGreaterThan(0);
  });

  const startDay1 = async () => {
    fireEvent.click(await screen.findByText('Test Plan'));
    fireEvent.click(await screen.findByText('Day 1'));
    await screen.findByDisplayValue('Day 1');
  };
  const weightOfSet1 = () => screen.getAllByRole('spinbutton')[0];

  test('keeps an unfinished workout until it is saved', async () => {
    api.get.mockImplementation((url) => {
      if (url === '/api/workouts/plans')
        return Promise.resolve({ data: mockPlans });
      if (url.includes('/last-for-day/'))
        return Promise.resolve({
          data: { date: '2026-12-20', notes: 'old note', logs: [] },
        });
      return Promise.resolve({ data: [] });
    });
    const first = render(
      <>
        <Notices />
        <Workouts />
      </>
    );
    await startDay1();
    fireEvent.change(weightOfSet1(), { target: { value: '77' } });
    fireEvent.change(screen.getByPlaceholderText('How did it go?'), {
      target: { value: 'new note' },
    });
    first.unmount();

    // Starting another workout must not overwrite it
    const second = render(
      <>
        <Notices />
        <Workouts activeDay={{ name: 'Other' }} />
      </>
    );
    expect(await screen.findByText(/before you start another/)).toBeVisible();
    fireEvent.click(screen.getByText('Continue'));
    expect(weightOfSet1()).toHaveValue(77);
    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith(
        '/api/workouts/sessions/last-for-day/10'
      )
    );
    expect(await screen.findByText('Prev: 2026-12-20')).toBeInTheDocument();
    expect(screen.getByDisplayValue('new note')).toBeInTheDocument();

    api.post.mockRejectedValueOnce(new Error('offline'));
    fireEvent.click(screen.getByText('Finish Workout'));
    expect(
      await screen.findByText('Failed to save session')
    ).toBeInTheDocument();
    expect(localStorage.getItem('workout_draft')).toContain('77');

    fireEvent.click(screen.getByText('Finish Workout'));
    await waitFor(() =>
      expect(localStorage.getItem('workout_draft')).toBeNull()
    );
    second.unmount();
  });

  test('fills in the last weights, but not over typed ones', async () => {
    let answer;
    api.get.mockImplementation((url) => {
      if (url === '/api/workouts/plans')
        return Promise.resolve({ data: mockPlans });
      if (url.includes('/last-for-day/'))
        return new Promise((resolve) => {
          answer = () =>
            resolve({
              data: {
                date: '2026-12-20',
                logs: [{ exercise_id: 'ex1', set_number: 1, weight: 80 }],
              },
            });
        });
      return Promise.resolve({ data: [] });
    });
    render(
      <>
        <Notices />
        <Workouts />
      </>
    );
    await startDay1();
    answer();
    await waitFor(() => expect(weightOfSet1()).toHaveValue(80));
    fireEvent.click(screen.getByText('Cancel')); // filling in is no change
    expect(screen.queryByText(/Discard this/)).not.toBeInTheDocument();

    fireEvent.click(await screen.findByText('Day 1'));
    fireEvent.change(weightOfSet1(), { target: { value: '77' } });
    answer();
    expect(await screen.findByText('Prev: 2026-12-20')).toBeInTheDocument();
    expect(weightOfSet1()).toHaveValue(77);
  });

  test('asks before it throws an entered workout away', async () => {
    render(
      <>
        <Notices />
        <Workouts />
      </>
    );
    await startDay1();
    fireEvent.click(screen.getByText('Cancel')); // nothing entered: no question
    expect(screen.queryByText(/Discard this/)).not.toBeInTheDocument();

    fireEvent.click(await screen.findByText('Day 1')); // plan is still open
    fireEvent.change(weightOfSet1(), { target: { value: '77' } });
    fireEvent.click(screen.getByText('Cancel'));
    fireEvent.click(await screen.findByText('Keep'));
    await waitFor(() =>
      expect(screen.queryByText('Keep')).not.toBeInTheDocument()
    );
    expect(weightOfSet1()).toHaveValue(77);
    fireEvent.click(screen.getByText('Cancel'));
    fireEvent.click(await screen.findByText('Discard'));
    expect(await screen.findByText('Select Plan')).toBeInTheDocument();
    expect(screen.queryByText(/unfinished workout/)).not.toBeInTheDocument();
  });

  test('says when plans cannot be loaded and tries again', async () => {
    const working = api.get.getMockImplementation();
    api.get.mockImplementation(() => Promise.reject(new Error('down')));
    render(
      <>
        <Notices />
        <Workouts />
      </>
    );
    expect(await screen.findByText('Failed to load plans')).toBeInTheDocument();
    expect(screen.queryByText(/No plans yet/)).not.toBeInTheDocument();
    api.get.mockImplementation(working);
    fireEvent.click(screen.getByText('Try again'));
    expect(await screen.findByText('Test Plan')).toBeInTheDocument();
    expect(screen.queryByText('Failed to load plans')).not.toBeInTheDocument();
  });
});
