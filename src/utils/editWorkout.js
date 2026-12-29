const toNumber = (value) => {
  const n = parseFloat(String(value ?? '').replace(',', '.'));
  return Number.isNaN(n) ? null : n;
};

// Saved sets -> one group per exercise, as the edit window shows them
export const toGroups = (logs) => {
  const groups = new Map();
  logs.forEach((log) => {
    if (!groups.has(log.exercise_id)) {
      groups.set(log.exercise_id, {
        exercise_id: log.exercise_id,
        name: log.exercise_name,
        sets: [],
      });
    }
    groups.get(log.exercise_id).sets.push({ ...log });
  });
  return [...groups.values()];
};

export const changeExercise = (group, exercise) => ({
  exercise_id: exercise.id,
  name: exercise.name,
  // The note with the watch's own exercise name is no longer true
  sets: group.sets.map((set) => ({
    ...set,
    notes: set.notes?.startsWith('Garmin: ') ? null : set.notes,
  })),
});

// Groups -> the sets to save. Blank sets are left out, the rest is renumbered.
export const toLogs = (groups) => {
  const count = {};
  return groups.flatMap(({ exercise_id, sets }) =>
    sets
      .map((set) => ({
        exercise_id,
        weight: toNumber(set.weight),
        reps: toNumber(set.reps),
        rpe: toNumber(set.rpe),
        duration_seconds: toNumber(set.duration_seconds),
        notes: set.notes || null,
        tempo: set.tempo || null,
      }))
      .filter(
        (set) =>
          set.weight !== null ||
          set.reps !== null ||
          set.duration_seconds !== null
      )
      .map((set) => {
        count[exercise_id] = (count[exercise_id] || 0) + 1;
        return { ...set, set_number: count[exercise_id] };
      })
  );
};
