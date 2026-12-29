import {
  MEASUREMENT_METRICS,
  SLEEP_METRICS,
  colorScale,
  formatMetric,
  metricsWithData,
  withTotalSleep,
} from './metrics';
import {
  splitNotes,
  summarizeExercises,
  withLastWeights,
} from './workoutSummary';

const find = (metrics, value) => metrics.find((m) => m.value === value);

test('shows only metrics with data, and zero is data', () => {
  const rows = [
    { rhr: 50, rem_sleep_minutes: 0, movements: null, temp_dev: '' },
    { rhr: null, spo2: 95.4 },
  ];
  expect(metricsWithData(SLEEP_METRICS, rows).map((m) => m.value)).toEqual([
    'rhr',
    'rem_sleep_minutes',
    'spo2',
  ]);
});

test('writes values the way each metric is read', () => {
  const show = (value, v) =>
    formatMetric(find(SLEEP_METRICS, value), v, { unit: true });
  expect(show('rem_sleep_minutes', 0)).toBe('0:00');
  expect(show('rhr', null)).toBe('-');
  expect(show('spo2', 95.4)).toBe('95%');
  expect(show('temp_dev', 0.25)).toBe('+0.25°C');
  expect(formatMetric({ value: 'steps' }, 15405)).toBe('15,405');
});

test('adds up the sleep stages', () => {
  const total = (row) => withTotalSleep(row).total_sleep_minutes;
  expect(total({ deep_sleep_minutes: 60, light_minutes: 200 })).toBe(260);
  expect(total({ rhr: 50 })).toBeNull();
});

test('colours from worst to best, also across midnight', () => {
  const green = 'light-dark(hsl(120, 80%, 26%), hsl(120, 70%, 64%))';
  const red = 'light-dark(hsl(0, 80%, 26%), hsl(0, 70%, 64%))';
  const weight = colorScale(find(MEASUREMENT_METRICS, 'bodyweight'), [
    { bodyweight: 105 },
    { bodyweight: 101 },
  ]);
  expect([weight(101), weight(105)]).toEqual([green, red]);
  const bed = colorScale(find(SLEEP_METRICS, 'bedtime'), [
    { bedtime: '21:30' },
    { bedtime: '00:30' },
  ]);
  expect([bed('21:30'), bed('00:30')]).toEqual([green, red]);
});

test('describes each exercise by what it has', () => {
  const log = (exercise_id, rest) => ({
    exercise_id,
    exercise_name: exercise_id,
    ...rest,
  });
  const [squat, pullUp, cardio] = summarizeExercises([
    log('squat', { weight: 100, reps: 5 }),
    log('squat', { weight: 110, reps: 3, is_pr: 1 }),
    log('pull-up', { weight: null, reps: 6 }),
    log('pull-up', { weight: null, reps: 9 }),
    log('cardio', { weight: null, reps: null, duration_seconds: 305 }),
  ]);
  expect(squat).toMatchObject({
    sets: 2,
    best: '110 kg × 3',
    volume: 830,
    hasPR: true,
  });
  expect(pullUp).toMatchObject({ best: '9 reps', volume: 0, time: '' });
  expect(cardio).toMatchObject({ best: '', time: '5:05' });
});

test('starts sets from the last weights', () => {
  const plan = { bench: [{ weight: 60 }, { weight: 60 }, { weight: 60 }] };
  const last = (set_number, weight) => ({
    exercise_id: 'bench',
    set_number,
    weight,
  });
  const weights = (type, logs) =>
    withLastWeights(
      plan,
      [{ exercise_id: 'bench', exercise_type: type }],
      logs
    ).bench.map((s) => s.weight);
  expect(weights('weighted', [last(1, 80), last(2, 82.5)])).toEqual([
    80, 82.5, 82.5,
  ]);
  expect(weights('weighted', [last(2, 80)])).toEqual([80, 80, 80]);
  expect(weights('weighted', [last(1, null)])).toEqual([60, 60, 60]);
  expect(weights('bodyweight', [last(1, 80)])).toEqual([60, 60, 60]);
});

test('separates the Garmin figures from own notes', () => {
  expect(splitNotes('felt strong\nGarmin running · 5.40 km · 30 min')).toEqual({
    figures: ['running', '5.40 km', '30 min'],
    text: 'felt strong',
  });
  expect(splitNotes('Garmin is great')).toEqual({
    figures: [],
    text: 'Garmin is great',
  });
  expect(splitNotes(null)).toEqual({ figures: [], text: '' });
});
