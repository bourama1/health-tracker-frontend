/** One line per exercise: what fits it best, weight, repetitions or time. */
export const summarizeExercises = (logs) => {
  const byExercise = new Map();
  for (const log of logs) {
    if (!byExercise.has(log.exercise_id)) byExercise.set(log.exercise_id, []);
    byExercise.get(log.exercise_id).push(log);
  }
  return [...byExercise].map(([id, sets]) => {
    const best = sets.reduce((a, b) => {
      const byWeight = (b.weight || 0) - (a.weight || 0);
      return byWeight > 0 || (byWeight === 0 && (b.reps || 0) > (a.reps || 0))
        ? b
        : a;
    });
    const reps = best.reps ? `${best.reps} reps` : '';
    const seconds = sets.reduce((sum, s) => sum + (s.duration_seconds || 0), 0);
    return {
      id,
      name: sets[0].exercise_name,
      sets: sets.length,
      hasPR: sets.some((s) => s.is_pr),
      best: best.weight ? `${best.weight} kg × ${best.reps ?? '—'}` : reps,
      time: seconds
        ? `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}`
        : '',
      volume: Math.round(
        sets.reduce((sum, s) => sum + (s.weight || 0) * (s.reps || 0), 0)
      ),
      notes: [...new Set(sets.map((s) => s.notes).filter(Boolean))].join('; '),
    };
  });
};

/**
 * Sets start from the weight of the same set last time. An extra set takes the
 * weight of the set before it.
 */
export const withLastWeights = (logs, exercises, lastLogs) => {
  const filled = { ...logs };
  for (const { exercise_id: id, exercise_type: type } of exercises) {
    if (type === 'bodyweight' || type === 'cardio' || !logs[id]) continue;
    const last = lastLogs
      .filter((l) => l.exercise_id === id && l.weight)
      .sort((a, b) => a.set_number - b.set_number);
    if (!last.length) continue;
    filled[id] = logs[id].map((set, i) => ({
      ...set,
      weight: (last.filter((l) => l.set_number <= i + 1).pop() || last[0])
        .weight,
    }));
  }
  return filled;
};

/** Splits the line of figures that the Garmin sync writes from own notes. */
export const splitNotes = (notes) => {
  const lines = (notes || '').split('\n');
  const isGarmin = (line) => line.startsWith('Garmin ') && line.includes(' · ');
  const [type, ...figures] = lines.find(isGarmin)?.split(' · ') || [];
  return {
    figures: type ? [type.replace('Garmin ', ''), ...figures] : [],
    text: lines
      .filter((line) => !isGarmin(line))
      .join('\n')
      .trim(),
  };
};
