import { macroTargets } from './macroTargets';

const profile = {
  sex: 'male',
  birth_year: new Date().getFullYear() - 30,
  height_cm: 180,
  activity: 1.55,
  goal_kg_week: 0,
  protein_per_kg: 2,
  fat_share: 60,
};

test('calculates calories and splits them', () => {
  // Resting: 800 + 1125 - 150 + 5 = 1780
  const t = macroTargets(80, profile);
  expect(t).toEqual({
    maintenance: 2759,
    calories: 2759,
    protein: 160,
    carbohydrates: 212,
    fat: 141,
    raised: false,
  });
  const sum = t.protein * 4 + t.carbohydrates * 4 + t.fat * 9;
  expect(Math.abs(sum - t.calories)).toBeLessThan(10);
});

test('follows sex, goal and own split', () => {
  const kcal = (changes) =>
    macroTargets(80, { ...profile, ...changes }).calories;
  expect(kcal({ sex: 'female' })).toBe(2502);
  expect(kcal({ goal_kg_week: -0.5 })).toBe(2209);
  expect(kcal({ goal_kg_week: 0.25 })).toBe(3034);
  const own = macroTargets(80, {
    ...profile,
    protein_per_kg: 1.5,
    fat_share: 40,
  });
  expect(own).toMatchObject({ protein: 120, fat: 101, carbohydrates: 342 });
});

test('does not go below a sensible minimum', () => {
  const small = {
    ...profile,
    sex: 'female',
    height_cm: 155,
    activity: 1.2,
    goal_kg_week: -0.5,
  };
  expect(macroTargets(50, small)).toMatchObject({
    calories: 1200,
    raised: true,
  });
});

test('has no targets while something is missing', () => {
  expect(macroTargets(null, profile)).toBeNull();
  expect(macroTargets(80, null)).toBeNull();
  expect(macroTargets(80, { ...profile, height_cm: NaN })).toBeNull();
});
