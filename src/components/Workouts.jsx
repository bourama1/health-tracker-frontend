import { useState, useEffect, useCallback } from 'react';
import { alpha } from '@mui/material/styles';
import {
  Alert,
  Box,
  Button,
  Typography,
  Paper,
  Grid,
  Select,
  MenuItem,
  TextField,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Chip,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  LinearProgress,
  Tooltip,
  Tab,
  Tabs,
} from '@mui/material';
import TimerIcon from '@mui/icons-material/Timer';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import AddIcon from '@mui/icons-material/Add';
import EmojiEventsIcon from '@mui/icons-material/EmojiEvents';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import LibraryAddIcon from '@mui/icons-material/LibraryAdd';
import SaveIcon from '@mui/icons-material/Save';
import axios from '../api';
import { asButton } from '../utils/asButton';
import { ask, notify } from './Notices';
import LoadError from './LoadError';
import { toDateStr } from '../utils/date';
import { clearDraft, loadDraft, saveDraft } from '../utils/workoutDraft';
import {
  splitNotes,
  summarizeExercises,
  withLastWeights,
} from '../utils/workoutSummary';
import { addTrendline, calcDomain, formatDateTick } from '../utils/chartUtils';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as ChartTooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import ExerciseLibrary from './ExerciseLibrary';
import AiInsights from './AiInsights';
import EditWorkoutDialog from './EditWorkoutDialog';

// Builds a single readable summary of an exercise's prescription, e.g.
// "4 x 6-8 reps · RPE 8 · Rest 180s · Tempo 3-1-1-0". Used anywhere a
// workout day is previewed so the same fields show consistently.
function formatExercisePrescription(ex) {
  const parts = [];
  const sets = ex.sets ?? ex.default_sets;
  const repsLabel =
    ex.reps_min || ex.reps_max
      ? `${ex.reps_min ?? '?'}${ex.reps_max ? `-${ex.reps_max}` : ''}`
      : (ex.reps ?? ex.default_reps);
  if (sets && repsLabel) parts.push(`${sets} x ${repsLabel} reps`);
  else if (sets) parts.push(`${sets} sets`);
  else if (repsLabel) parts.push(`${repsLabel} reps`);
  if (ex.target_rpe) parts.push(`RPE ${ex.target_rpe}`);
  if (ex.rest_seconds) parts.push(`Rest ${ex.rest_seconds}s`);
  if (ex.tempo) parts.push(`Tempo ${ex.tempo}`);
  return parts.join(' \u00b7 ');
}

const DAYS_OF_WEEK = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

// ─── Rest Timer ──────────────────────────────────────────────────────────────

function RestTimer({ seconds, onDone }) {
  const [remaining, setRemaining] = useState(seconds);
  useEffect(() => {
    if (remaining <= 0) {
      onDone?.();
      return;
    }
    const t = setTimeout(() => setRemaining((r) => r - 1), 1000);
    return () => clearTimeout(t);
  }, [remaining, onDone]);

  const pct = (remaining / seconds) * 100;
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1 }}>
      <TimerIcon fontSize="small" color="primary" />
      <Box sx={{ flex: 1 }}>
        <LinearProgress
          variant="determinate"
          value={pct}
          sx={{ height: 6, borderRadius: 3 }}
        />
      </Box>
      <Typography variant="body2" color="primary" sx={{ minWidth: 32 }}>
        {remaining}s
      </Typography>
      <Button size="small" onClick={onDone}>
        Skip
      </Button>
    </Box>
  );
}

// ─── Exercise Progress Dialog ─────────────────────────────────────────────────

function ProgressDialog({ exerciseId, exerciseName, open, onClose }) {
  const [data, setData] = useState([]);
  useEffect(() => {
    if (!open || !exerciseId) return;
    axios
      .get(`/api/workouts/progress/${exerciseId}`)
      .then((r) => setData(r.data))
      .catch(console.error);
  }, [open, exerciseId]);

  const weightData = addTrendline(
    data
      .map((d) => ({
        date: d.date,
        value: d.max_weight,
        had_pr: d.had_pr,
        reps: d.max_reps,
      }))
      .filter(
        (d) => d.value !== null && d.value !== undefined && d.value !== ''
      )
  );
  const volumeData = addTrendline(
    data
      .map((d) => ({ date: d.date, value: Math.round(d.total_volume) }))
      .filter(
        (d) => d.value !== null && d.value !== undefined && d.value !== ''
      )
  );
  const weightDomain = calcDomain(weightData);
  const volumeDomain = calcDomain(volumeData);

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>
        <TrendingUpIcon sx={{ mr: 1, verticalAlign: 'middle' }} />
        {exerciseName} — Progress
      </DialogTitle>
      <DialogContent>
        {data.length === 0 ? (
          <Typography color="text.secondary">No history yet.</Typography>
        ) : (
          <>
            <Typography variant="subtitle2" gutterBottom sx={{ mt: 1 }}>
              Max Weight per Session (kg)
            </Typography>
            <Box sx={{ width: '100%', height: 220, mb: 3 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={weightData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 10 }}
                    tickFormatter={formatDateTick}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    domain={weightDomain}
                    tick={{ fontSize: 11 }}
                    unit=" kg"
                  />
                  <ChartTooltip
                    formatter={(v, name) => [
                      name === 'Trend' ? `${v} kg` : `${v} kg`,
                      name,
                    ]}
                    labelFormatter={formatDateTick}
                  />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="value"
                    name="Max weight"
                    stroke="#1976d2"
                    strokeWidth={2}
                    dot={(props) => {
                      const { cx, cy, payload } = props;
                      return payload.had_pr ? (
                        <circle
                          key={`dot-${cx}`}
                          cx={cx}
                          cy={cy}
                          r={5}
                          fill="#ed6c02"
                          stroke="#fff"
                          strokeWidth={1}
                        />
                      ) : (
                        <circle
                          key={`dot-${cx}`}
                          cx={cx}
                          cy={cy}
                          r={3}
                          fill="#1976d2"
                        />
                      );
                    }}
                    activeDot={{ r: 6 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="trend"
                    name="Trend"
                    stroke="#ff7043"
                    strokeWidth={2}
                    strokeDasharray="6 3"
                    dot={false}
                    activeDot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </Box>
            <Box
              sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 2 }}
            >
              <Box
                sx={{
                  width: 10,
                  height: 10,
                  borderRadius: '50%',
                  bgcolor: 'warning.main',
                }}
              />
              <Typography variant="caption" color="text.secondary">
                Orange dot = personal record on that session
              </Typography>
            </Box>

            <Typography variant="subtitle2" gutterBottom>
              Total Volume per Session (kg lifted)
            </Typography>
            <Box sx={{ width: '100%', height: 200 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={volumeData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 10 }}
                    tickFormatter={formatDateTick}
                    interval="preserveStartEnd"
                  />
                  <YAxis domain={volumeDomain} tick={{ fontSize: 11 }} />
                  <ChartTooltip labelFormatter={formatDateTick} />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="value"
                    name="Volume"
                    stroke="#9c27b0"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                    activeDot={{ r: 6 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="trend"
                    name="Trend"
                    stroke="#ff7043"
                    strokeWidth={2}
                    strokeDasharray="6 3"
                    dot={false}
                    activeDot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </Box>
          </>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}

// ─── Weekly Volume Summary ──────────────────────────────────────────────────

function WeeklyVolumeSummary({ plan }) {
  const muscleSets = {};

  plan.days.forEach((day) => {
    const frequency = Math.max(1, day.scheduled_days?.length || 0);
    day.exercises.forEach((ex) => {
      const sets = (parseInt(ex.sets) || 0) * frequency;
      const primaryMuscles = (ex.primary_muscles || '')
        .split(',')
        .map((m) => m.trim().toLowerCase())
        .filter(Boolean);

      primaryMuscles.forEach((m) => {
        muscleSets[m] = (muscleSets[m] || 0) + sets;
      });
    });
  });

  const sortedMuscles = Object.entries(muscleSets).sort((a, b) => b[1] - a[1]);

  if (sortedMuscles.length === 0) return null;

  return (
    <Paper sx={{ p: 2, mb: 3 }} variant="outlined">
      <Typography variant="subtitle2" fontWeight="bold" gutterBottom>
        Weekly Volume Summary (Sets per Muscle)
      </Typography>
      <Grid container spacing={2}>
        {sortedMuscles.map(([muscle, sets]) => {
          // Scientific guideline: ~10-20 sets per week for hypertrophy
          const color = sets < 6 ? 'warning' : sets > 20 ? 'error' : 'success';
          return (
            <Grid key={muscle} size={{ xs: 12, sm: 6, md: 4 }}>
              <Box sx={{ mb: 1 }}>
                <Box
                  sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    mb: 0.5,
                  }}
                >
                  <Typography
                    variant="caption"
                    sx={{ textTransform: 'capitalize' }}
                  >
                    {muscle}
                  </Typography>
                  <Typography variant="caption" fontWeight="bold">
                    {sets} sets
                  </Typography>
                </Box>
                <LinearProgress
                  variant="determinate"
                  value={Math.min((sets / 20) * 100, 100)}
                  color={color}
                  sx={{ height: 6, borderRadius: 3 }}
                />
              </Box>
            </Grid>
          );
        })}
      </Grid>
      <Typography
        variant="caption"
        color="text.secondary"
        sx={{ mt: 1, display: 'block' }}
      >
        Guidelines: 10-20 sets/week is often optimal for hypertrophy.
      </Typography>
    </Paper>
  );
}

// ─── Muscle Readiness ─────────────────────────────────────────────────────────

function MuscleReadiness({ day, lastTrainedMuscles }) {
  if (!lastTrainedMuscles) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const muscles = new Set();
  day.exercises.forEach((ex) => {
    (ex.primary_muscles || '').split(',').forEach((m) => {
      const t = m.trim().toLowerCase();
      if (t) muscles.add(t);
    });
  });

  const muscleStatus = Array.from(muscles).map((m) => {
    const lastDateStr = lastTrainedMuscles[m];
    if (!lastDateStr) return { muscle: m, status: 'ready', days: Infinity };

    const lastDate = new Date(lastDateStr);
    lastDate.setHours(0, 0, 0, 0);
    const diffDays = Math.floor((today - lastDate) / (1000 * 60 * 60 * 24));

    if (diffDays >= 2) return { muscle: m, status: 'ready', days: diffDays };
    if (diffDays >= 1)
      return { muscle: m, status: 'recovering', days: diffDays };
    return { muscle: m, status: 'needs_rest', days: diffDays };
  });

  if (muscleStatus.length === 0) return null;

  const overallStatus = muscleStatus.reduce((acc, curr) => {
    if (curr.status === 'needs_rest') return 'needs_rest';
    if (curr.status === 'recovering' && acc !== 'needs_rest')
      return 'recovering';
    return acc;
  }, 'ready');

  const statusColors = {
    ready: 'success',
    recovering: 'warning',
    needs_rest: 'error',
  };

  const statusLabels = {
    ready: 'Ready',
    recovering: 'Recovering (1 day rest)',
    needs_rest: 'Needs Rest (0 days rest)',
  };

  return (
    <Box sx={{ mt: 1 }}>
      <Tooltip
        title={
          <Box sx={{ p: 0.5 }}>
            {muscleStatus.map((m) => (
              <Typography key={m.muscle} variant="caption" display="block">
                {m.muscle.charAt(0).toUpperCase() + m.muscle.slice(1)}:{' '}
                {m.status.replace('_', ' ')} (
                {m.days === Infinity ? 'never' : m.days + ' days ago'})
              </Typography>
            ))}
          </Box>
        }
      >
        <Chip
          label={statusLabels[overallStatus]}
          color={statusColors[overallStatus]}
          size="small"
          variant="outlined"
        />
      </Tooltip>
    </Box>
  );
}

// ─── Plan Builder ─────────────────────────────────────────────────────────────

function PlanBuilder({ onSaved, onCancel, planToEdit }) {
  const [plan, setPlan] = useState(
    planToEdit || {
      name: '',
      description: '',
      days: [{ name: 'Day 1', exercises: [], scheduled_days: [] }],
    }
  );
  const [pickingForDay, setPickingForDay] = useState(null); // day index while library picker is open

  const addDay = () =>
    setPlan((p) => ({
      ...p,
      days: [
        ...p.days,
        { name: `Day ${p.days.length + 1}`, exercises: [], scheduled_days: [] },
      ],
    }));

  const removeDay = (dIdx) =>
    setPlan((p) => ({ ...p, days: p.days.filter((_, i) => i !== dIdx) }));

  const toggleScheduledDay = (dIdx, dayName) => {
    setPlan((p) => ({
      ...p,
      days: p.days.map((d, i) =>
        i !== dIdx
          ? d
          : {
              ...d,
              scheduled_days: d.scheduled_days.includes(dayName)
                ? d.scheduled_days.filter((name) => name !== dayName)
                : [...d.scheduled_days, dayName],
            }
      ),
    }));
  };

  const addExerciseToDay = (dIdx, ex) =>
    setPlan((p) => ({
      ...p,
      days: p.days.map((d, i) =>
        i !== dIdx
          ? d
          : {
              ...d,
              exercises: [
                ...d.exercises,
                {
                  exercise_id: ex.id,
                  name: ex.name,
                  primary_muscles: ex.primary_muscles,
                  sets: 3,
                  reps: 10,
                  weight: 0,
                  exercise_type: 'weighted',
                },
              ],
            }
      ),
    }));

  const removeExercise = (dIdx, eIdx) =>
    setPlan((p) => ({
      ...p,
      days: p.days.map((d, i) =>
        i !== dIdx
          ? d
          : {
              ...d,
              exercises: d.exercises.filter((_, j) => j !== eIdx),
            }
      ),
    }));

  const updateExerciseField = (dIdx, eIdx, field, value) =>
    setPlan((p) => ({
      ...p,
      days: p.days.map((d, i) =>
        i !== dIdx
          ? d
          : {
              ...d,
              exercises: d.exercises.map((ex, j) =>
                j !== eIdx ? ex : { ...ex, [field]: value }
              ),
            }
      ),
    }));

  const handleSave = async () => {
    if (!plan.name) return notify('Plan name is required', 'warning');
    try {
      if (plan.id) {
        await axios.put(`/api/workouts/plans/${plan.id}`, plan);
      } else {
        await axios.post('/api/workouts/plans', plan);
      }
      onSaved();
    } catch {
      notify(`Failed to ${plan.id ? 'update' : 'create'} plan`, 'error');
    }
  };

  // ── Library picker view ──────────────────────────────────────────────────
  if (pickingForDay !== null) {
    return (
      <Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
          <Button variant="outlined" onClick={() => setPickingForDay(null)}>
            ← Back to Plan
          </Button>
          <Typography variant="h6">
            Adding to: <strong>{plan.days[pickingForDay]?.name}</strong>
          </Typography>
        </Box>
        <ExerciseLibrary
          showAdd
          onAddExercise={(ex) => addExerciseToDay(pickingForDay, ex)}
        />
      </Box>
    );
  }

  // ── Plan editor view ─────────────────────────────────────────────────────
  return (
    <Paper sx={{ p: 3 }}>
      <Typography variant="h6" gutterBottom>
        {plan.id ? 'Edit Workout Plan' : 'Create New Workout Plan'}
      </Typography>
      <TextField
        fullWidth
        label="Plan Name"
        sx={{ mb: 2 }}
        value={plan.name}
        onChange={(e) => setPlan((p) => ({ ...p, name: e.target.value }))}
      />
      <TextField
        fullWidth
        label="Description (optional)"
        sx={{ mb: 3 }}
        value={plan.description}
        onChange={(e) =>
          setPlan((p) => ({ ...p, description: e.target.value }))
        }
      />

      <WeeklyVolumeSummary plan={plan} />

      {plan.days.map((day, dIdx) => (
        <Box
          key={dIdx}
          sx={{
            mb: 3,
            p: 2,
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: 2,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', mb: 1, gap: 1 }}>
            <TextField
              label={`Day ${dIdx + 1} Name`}
              size="small"
              value={day.name}
              onChange={(e) => {
                const days = [...plan.days];
                days[dIdx].name = e.target.value;
                setPlan((p) => ({ ...p, days }));
              }}
            />
            {plan.days.length > 1 && (
              <IconButton
                aria-label="Remove day"
                size="small"
                color="error"
                onClick={() => removeDay(dIdx)}
              >
                <DeleteIcon fontSize="small" />
              </IconButton>
            )}
          </Box>

          <Box sx={{ mb: 2 }}>
            <Typography
              variant="caption"
              color="text.secondary"
              display="block"
              sx={{ mb: 0.5 }}
            >
              Scheduled Days:
            </Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
              {DAYS_OF_WEEK.map((dw) => (
                <Chip
                  key={dw}
                  label={dw.slice(0, 3)}
                  size="small"
                  onClick={() => toggleScheduledDay(dIdx, dw)}
                  color={
                    day.scheduled_days.includes(dw) ? 'primary' : 'default'
                  }
                  variant={
                    day.scheduled_days.includes(dw) ? 'filled' : 'outlined'
                  }
                  sx={{ cursor: 'pointer' }}
                />
              ))}
            </Box>
          </Box>

          {day.exercises.length === 0 && (
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              No exercises yet — browse the library to add some.
            </Typography>
          )}

          {day.exercises.map((ex, eIdx) => (
            <Box
              key={eIdx}
              sx={{
                display: 'flex',
                gap: 1,
                mb: 1,
                alignItems: 'center',
                flexWrap: 'wrap',
              }}
            >
              <Box sx={{ flex: 1, minWidth: 160 }}>
                <Typography variant="body2" fontWeight={600}>
                  {ex.name}
                </Typography>
                {ex.primary_muscles && (
                  <Typography variant="caption" color="text.secondary">
                    {ex.primary_muscles}
                  </Typography>
                )}
                {ex.notes && (
                  <Typography
                    variant="caption"
                    display="block"
                    color="primary.main"
                    sx={{ fontWeight: 'bold' }}
                  >
                    {ex.notes}
                  </Typography>
                )}
                {ex.rest_seconds > 0 && (
                  <Typography
                    variant="caption"
                    display="block"
                    color="text.secondary"
                  >
                    Rest: {ex.rest_seconds}s
                  </Typography>
                )}
              </Box>
              <TextField
                label="Sets"
                size="small"
                type="number"
                sx={{ width: 65 }}
                value={ex.sets}
                onChange={(e) =>
                  updateExerciseField(dIdx, eIdx, 'sets', e.target.value)
                }
              />
              <TextField
                label="Reps"
                size="small"
                type="number"
                sx={{ width: 65 }}
                value={ex.reps}
                onChange={(e) =>
                  updateExerciseField(dIdx, eIdx, 'reps', e.target.value)
                }
              />
              <TextField
                label="kg"
                size="small"
                type="number"
                sx={{ width: 75 }}
                value={ex.weight}
                onChange={(e) =>
                  updateExerciseField(dIdx, eIdx, 'weight', e.target.value)
                }
              />
              <TextField
                label="Min"
                size="small"
                type="number"
                sx={{ width: 60 }}
                value={ex.reps_min || ''}
                onChange={(e) =>
                  updateExerciseField(dIdx, eIdx, 'reps_min', e.target.value)
                }
              />
              <TextField
                label="Max"
                size="small"
                type="number"
                sx={{ width: 60 }}
                value={ex.reps_max || ''}
                onChange={(e) =>
                  updateExerciseField(dIdx, eIdx, 'reps_max', e.target.value)
                }
              />
              <TextField
                label="RPE"
                size="small"
                type="number"
                sx={{ width: 55 }}
                value={ex.target_rpe || ''}
                onChange={(e) =>
                  updateExerciseField(dIdx, eIdx, 'target_rpe', e.target.value)
                }
              />
              <TextField
                label="Rest"
                size="small"
                type="number"
                sx={{ width: 60 }}
                value={ex.rest_seconds || ''}
                onChange={(e) =>
                  updateExerciseField(
                    dIdx,
                    eIdx,
                    'rest_seconds',
                    e.target.value
                  )
                }
              />
              <TextField
                label="Tempo"
                size="small"
                sx={{ width: 80 }}
                placeholder="3010"
                value={ex.tempo || ''}
                onChange={(e) =>
                  updateExerciseField(dIdx, eIdx, 'tempo', e.target.value)
                }
              />
              <TextField
                label="Notes"
                size="small"
                sx={{ width: 120 }}
                value={ex.notes || ''}
                onChange={(e) =>
                  updateExerciseField(dIdx, eIdx, 'notes', e.target.value)
                }
              />
              <Select
                size="small"
                sx={{ width: 115 }}
                value={ex.exercise_type}
                onChange={(e) =>
                  updateExerciseField(
                    dIdx,
                    eIdx,
                    'exercise_type',
                    e.target.value
                  )
                }
              >
                <MenuItem value="weighted">Weighted</MenuItem>
                <MenuItem value="bodyweight">Bodyweight</MenuItem>
                <MenuItem value="cardio">Cardio</MenuItem>
              </Select>
              <IconButton
                aria-label="Remove exercise"
                size="small"
                color="error"
                onClick={() => removeExercise(dIdx, eIdx)}
              >
                <DeleteIcon fontSize="small" />
              </IconButton>
            </Box>
          ))}

          <Button
            size="small"
            variant="outlined"
            startIcon={<AddIcon />}
            sx={{ mt: 1 }}
            onClick={() => setPickingForDay(dIdx)}
          >
            Browse Exercise Library
          </Button>
        </Box>
      ))}

      <Box sx={{ display: 'flex', gap: 2 }}>
        <Button variant="outlined" onClick={addDay} startIcon={<AddIcon />}>
          Add Day
        </Button>
        <Button variant="contained" onClick={handleSave}>
          Save Plan
        </Button>
        <Button variant="text" onClick={onCancel}>
          Cancel
        </Button>
      </Box>
    </Paper>
  );
}

// ─── Active Workout ───────────────────────────────────────────────────────────

// On a phone every set is a small two-line form instead of a wide table row
const setTableSx = (theme) => ({
  [theme.breakpoints.down('sm')]: {
    display: 'block',
    '& thead': { display: 'none' },
    '& tbody': { display: 'block' },
    '& tr': {
      display: 'grid',
      gridTemplateColumns: '32px repeat(3, minmax(0, 1fr)) 30px',
      gridTemplateAreas:
        '"set weight reps rpe delete" "prev prev tempo notes notes"',
      alignItems: 'end',
      columnGap: 1,
      rowGap: 0.5,
      py: 1,
      borderBottom: `1px solid ${theme.palette.divider}`,
    },
    '& td.MuiTableCell-root': { display: 'block', p: 0, border: 0 },
    '& td[data-label]::before': {
      content: 'attr(data-label)',
      display: 'block',
      fontSize: '0.75rem',
      color: theme.palette.text.secondary,
    },
  },
});

function ActiveWorkout({
  day,
  draft, // set when an unfinished workout is continued
  draftKey,
  onSaved,
  onCancel,
  plans,
  onFetchPlans,
}) {
  const [localExercises, setLocalExercises] = useState(
    draft?.localExercises || day?.exercises || []
  );
  const [logs, setLogs] = useState(() => {
    if (draft) return draft.logs;
    const init = {};
    if (day?.exercises) {
      day.exercises.forEach((ex) => {
        init[ex.exercise_id] = Array.from({ length: ex.sets || 3 }, () => ({
          weight: ex.weight || '',
          reps: ex.reps || '',
          duration_seconds: '',
          rpe: '',
          notes: '',
          tempo: ex.tempo || '',
          completed: false,
        }));
      });
    }
    return init;
  });
  const [prevSession, setPrevSession] = useState(null);
  const [restTimer, setRestTimer] = useState(null);
  const [sessionNotes, setSessionNotes] = useState(draft?.sessionNotes || '');
  const [progressEx, setProgressEx] = useState(null);
  const [suggestions, setSuggestions] = useState({});
  const [templateUpdate, setTemplateUpdate] = useState(null);
  const [openLibrary, setOpenLibrary] = useState(false);
  const [saveAsTemplate, setSaveAsTemplate] = useState(false);
  const [newPlanName, setNewPlanName] = useState('');
  const [saveAsMode, setSaveAsMode] = useState('new'); // 'new' or 'existing'
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [newDayName, setNewDayName] = useState('Day 1');
  const [sessionName, setSessionName] = useState(
    draft?.sessionName ?? day?.name ?? ''
  );
  const [selectedDate, setSelectedDate] = useState(
    draft?.selectedDate || day?.selectedDate || toDateStr(new Date())
  );

  const [start, setStart] = useState({
    localExercises,
    logs,
    sessionName,
    selectedDate,
  });
  const changed =
    !!draft ||
    localExercises !== start.localExercises ||
    logs !== start.logs ||
    sessionName !== start.sessionName ||
    selectedDate !== start.selectedDate ||
    sessionNotes !== (prevSession?.notes || '');

  useEffect(() => {
    if (!changed) return;
    saveDraft(draftKey, {
      day,
      localExercises,
      logs,
      sessionNotes,
      sessionName,
      selectedDate,
    });
  }, [
    changed,
    draftKey,
    day,
    localExercises,
    logs,
    sessionNotes,
    sessionName,
    selectedDate,
  ]);

  const handleCancel = async () => {
    if (
      changed &&
      !(await ask(
        'Discard this workout? What you entered will be lost.',
        'Discard'
      ))
    )
      return;
    clearDraft(draftKey);
    onCancel();
  };

  useEffect(() => {
    if (day?.id) {
      axios
        .get(`/api/workouts/sessions/last-for-day/${day.id}`)
        .then((r) => {
          setPrevSession(r.data);
          if (!r.data || draft) return;
          if (r.data.notes) {
            setSessionNotes((typed) => typed || r.data.notes);
          }
          const { logs: untouched, localExercises: exercises } = start;
          const filled = withLastWeights(untouched, exercises, r.data.logs);
          setStart((s) => ({ ...s, logs: filled }));
          // Too late for anything the user has already typed
          setLogs((current) => (current === untouched ? filled : current));
        })
        .catch(() => {});
    }
    // Only once per workout: `start` changes when the weights arrive
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day?.id, draft]);

  useEffect(() => {
    localExercises.forEach((ex) => {
      if (suggestions[ex.exercise_id]) return;
      const targetReps = ex.reps_max || ex.reps_min || ex.reps || 8;
      const targetRPE = ex.target_rpe || 8;
      axios
        .get(
          `/api/workouts/exercises/suggestion/${ex.exercise_id}?target_reps=${targetReps}&target_rpe=${targetRPE}`
        )
        .then((r) => {
          setSuggestions((prev) => ({
            ...prev,
            [ex.exercise_id]: r.data,
          }));
        })
        .catch(() => {});
    });
  }, [localExercises, suggestions]);

  const addExercise = (ex) => {
    const exerciseId = ex.id || ex.exercise_id;
    if (localExercises.find((le) => le.exercise_id === exerciseId)) {
      notify('Exercise already added', 'warning');
      return;
    }
    const newEx = {
      exercise_id: exerciseId,
      name: ex.name,
      primary_muscles: ex.primary_muscles,
      sets: 3,
      reps: 10,
      weight: 0,
      exercise_type: ex.category === 'cardio' ? 'cardio' : 'weighted',
    };
    setLocalExercises((prev) => [...prev, newEx]);
    setLogs((prev) => ({
      ...prev,
      [exerciseId]: Array.from({ length: 3 }, () => ({
        weight: '',
        reps: '',
        duration_seconds: '',
        rpe: '',
        notes: '',
        tempo: '',
        completed: false,
      })),
    }));
    setOpenLibrary(false);
  };

  const moveExercise = (index, direction) => {
    const newExercises = [...localExercises];
    const newIndex = index + direction;
    if (newIndex < 0 || newIndex >= newExercises.length) return;
    const [moved] = newExercises.splice(index, 1);
    newExercises.splice(newIndex, 0, moved);
    setLocalExercises(newExercises);
  };

  const removeExerciseFromWorkout = (exId) => {
    setLocalExercises((prev) => prev.filter((ex) => ex.exercise_id !== exId));
    setLogs((prev) => {
      const newLogs = { ...prev };
      delete newLogs[exId];
      return newLogs;
    });
  };

  const prevMap = useCallback(
    (exerciseId) => {
      if (!prevSession) return {};
      const sets = prevSession.logs.filter((l) => l.exercise_id === exerciseId);
      const bySet = {};
      sets.forEach((s) => {
        bySet[s.set_number] = s;
      });
      return bySet;
    },
    [prevSession]
  );

  const handleChange = (exId, setIdx, field, value) => {
    setLogs((prev) => ({
      ...prev,
      [exId]: prev[exId].map((s, i) =>
        i === setIdx ? { ...s, [field]: value } : s
      ),
    }));
  };

  const toggleSetComplete = (exId, setIdx) => {
    setLogs((prev) => {
      const isCompleted = !prev[exId][setIdx].completed;
      if (isCompleted) {
        const exercise = localExercises.find((e) => e.exercise_id === exId);
        const rest = exercise?.rest_seconds;
        if (rest && rest > 0) {
          setRestTimer({ seconds: rest });
        }
      }
      return {
        ...prev,
        [exId]: prev[exId].map((s, i) =>
          i === setIdx ? { ...s, completed: isCompleted } : s
        ),
      };
    });
  };

  const addSet = (exId) => {
    setLogs((prev) => ({
      ...prev,
      [exId]: [
        ...prev[exId],
        {
          weight: '',
          reps: '',
          duration_seconds: '',
          rpe: '',
          notes: '',
          tempo: '',
          completed: false,
        },
      ],
    }));
  };

  const removeSet = (exId, setIdx) => {
    setLogs((prev) => ({
      ...prev,
      [exId]: prev[exId].filter((_, i) => i !== setIdx),
    }));
  };

  // Sets start pre-filled from the template. Once any set is ticked, only the
  // ticked ones count as done.
  const doneSets = (exId) =>
    Object.values(logs)
      .flat()
      .some((s) => s.completed)
      ? logs[exId].filter((s) => s.completed)
      : logs[exId];

  const handleSave = async () => {
    const flatLogs = [];
    Object.keys(logs).forEach((exId) => {
      doneSets(exId).forEach((set) => {
        if (
          set.weight !== '' ||
          set.reps !== '' ||
          set.duration_seconds !== '' ||
          set.rpe !== '' ||
          set.notes !== '' ||
          set.tempo !== ''
        ) {
          flatLogs.push({
            exercise_id: exId,
            set_number: logs[exId].indexOf(set) + 1,
            weight: set.weight !== '' ? parseFloat(set.weight) : null,
            reps: set.reps !== '' ? parseInt(set.reps) : null,
            duration_seconds:
              set.duration_seconds !== ''
                ? parseInt(set.duration_seconds)
                : null,
            rpe: set.rpe !== '' ? parseFloat(set.rpe) : null,
            notes: set.notes || null,
            tempo: set.tempo || null,
          });
        }
      });
    });

    if (flatLogs.length === 0) {
      notify('No data to save', 'warning');
      return;
    }

    try {
      await axios.post('/api/workouts/sessions', {
        day_id: day?.id || null,
        date: selectedDate,
        name: sessionName || null,
        notes: sessionNotes || null,
        logs: flatLogs,
      });
      clearDraft(draftKey);

      if (!day?.id) {
        // Ad-hoc workout, ask to save as template
        setSaveAsTemplate(true);
      } else {
        // Check for template updates
        const newDayExercises = localExercises.map((ex) => {
          const sessionSets = doneSets(ex.exercise_id).filter(
            (s) => s.weight !== '' || s.reps !== ''
          );
          if (sessionSets.length === 0) return ex;

          const firstSet = sessionSets[0];
          return {
            ...ex,
            sets: sessionSets.length,
            weight: firstSet.weight !== '' ? firstSet.weight : ex.weight,
            reps: firstSet.reps !== '' ? firstSet.reps : ex.reps,
          };
        });

        const hasChanges = newDayExercises.some((ex, i) => {
          const orig = day.exercises[i];
          if (!orig) return true;
          return (
            parseInt(ex.sets) !== parseInt(orig.sets) ||
            parseFloat(ex.weight) !== parseFloat(orig.weight) ||
            parseInt(ex.reps) !== parseInt(orig.reps)
          );
        });

        if (hasChanges || localExercises.length !== day.exercises.length) {
          setTemplateUpdate(newDayExercises);
        } else {
          onSaved();
        }
      }
    } catch {
      notify('Failed to save session', 'error');
    }
  };

  const handleCreateNewPlan = async () => {
    if (saveAsMode === 'new' && !newPlanName) {
      notify('Please enter a name for the plan', 'warning');
      return;
    }
    if (saveAsMode === 'existing' && !selectedPlanId) {
      notify('Please select a plan', 'warning');
      return;
    }

    try {
      const planExercises = localExercises.map((ex) => {
        const sessionSets = doneSets(ex.exercise_id).filter(
          (s) => s.weight !== '' || s.reps !== '' || s.duration_seconds !== ''
        );
        const firstSet = sessionSets[0] || {};
        return {
          exercise_id: ex.exercise_id,
          sets: sessionSets.length || 3,
          reps: firstSet.reps || 10,
          weight: firstSet.weight || 0,
          exercise_type: ex.exercise_type || 'weighted',
          target_rpe: ex.target_rpe || null,
          reps_min: ex.reps_min || null,
          reps_max: ex.reps_max || null,
          notes: ex.notes || null,
          rest_seconds: ex.rest_seconds || null,
          tempo: ex.tempo || null,
        };
      });

      if (saveAsMode === 'new') {
        await axios.post('/api/workouts/plans', {
          name: newPlanName,
          days: [
            {
              name: newDayName || 'Day 1',
              exercises: planExercises,
            },
          ],
        });
      } else {
        // Add to existing
        const existingPlan = plans.find(
          (p) => String(p.id) === String(selectedPlanId)
        );
        const updatedPlan = {
          ...existingPlan,
          days: [
            ...existingPlan.days,
            {
              name: newDayName || `Day ${existingPlan.days.length + 1}`,
              exercises: planExercises,
            },
          ],
        };
        await axios.put(`/api/workouts/plans/${selectedPlanId}`, updatedPlan);
      }
      if (onFetchPlans) await onFetchPlans();
      onSaved();
    } catch (err) {
      notify('Failed to save plan: ' + err.message, 'error');
    }
  };

  const handleUpdateTemplate = async () => {
    try {
      await axios.put(`/api/workouts/days/${day.id}/exercises`, {
        exercises: templateUpdate,
      });
      onSaved();
    } catch {
      notify('Failed to update template', 'error');
      onSaved();
    }
  };

  return (
    <Box>
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          mb: 2,
          flexWrap: 'wrap',
          gap: 2,
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 2,
            width: { xs: '100%', sm: 'auto' },
          }}
        >
          <TextField
            label="Session Name"
            size="small"
            value={sessionName}
            onChange={(e) => setSessionName(e.target.value)}
            sx={{ width: { xs: '100%', sm: 200 } }}
          />
          <TextField
            type="date"
            size="small"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            sx={{ width: 150, flexShrink: 0 }}
          />
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button
            variant="outlined"
            size="small"
            startIcon={<LibraryAddIcon />}
            onClick={() => setOpenLibrary(true)}
          >
            Add Exercise
          </Button>
          {prevSession && (
            <Chip
              size="small"
              label={`Prev: ${prevSession.date}`}
              variant="outlined"
            />
          )}
        </Box>
      </Box>

      {restTimer && (
        <Paper
          sx={{ p: 1.5, mb: 2, bgcolor: 'primary.50' }}
          elevation={0}
          variant="outlined"
        >
          <RestTimer
            seconds={restTimer.seconds}
            onDone={() => setRestTimer(null)}
          />
        </Paper>
      )}

      {localExercises.length === 0 && (
        <Paper sx={{ p: 4, textAlign: 'center', mb: 2 }} variant="outlined">
          <Typography color="text.secondary">
            Empty workout. Add some exercises to get started!
          </Typography>
          <Button
            sx={{ mt: 2 }}
            startIcon={<AddIcon />}
            onClick={() => setOpenLibrary(true)}
          >
            Browse Library
          </Button>
        </Paper>
      )}

      {localExercises.map((ex, idx) => {
        const prev = prevMap(ex.exercise_id);
        return (
          <Paper key={ex.exercise_id} sx={{ p: 2, mb: 2 }} variant="outlined">
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                mb: 1,
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                  <IconButton
                    aria-label={`Move ${ex.name} up`}
                    size="small"
                    disabled={idx === 0}
                    onClick={() => moveExercise(idx, -1)}
                  >
                    <ArrowUpwardIcon fontSize="inherit" />
                  </IconButton>
                  <IconButton
                    aria-label={`Move ${ex.name} down`}
                    size="small"
                    disabled={idx === localExercises.length - 1}
                    onClick={() => moveExercise(idx, 1)}
                  >
                    <ArrowDownwardIcon fontSize="inherit" />
                  </IconButton>
                </Box>
                <Box>
                  <Typography variant="subtitle1" fontWeight="bold">
                    {ex.name}
                  </Typography>
                  <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                    {(ex.reps_min || ex.reps_max) && (
                      <Chip
                        size="small"
                        label={`Target: ${ex.reps_min || 0}${ex.reps_max ? '-' + ex.reps_max : ''} reps`}
                        variant="outlined"
                      />
                    )}
                    {ex.target_rpe && (
                      <Chip
                        size="small"
                        label={`Target RPE: ${ex.target_rpe}`}
                        color="info"
                        variant="outlined"
                      />
                    )}
                    {ex.tempo && (
                      <Chip
                        size="small"
                        label={`Tempo: ${ex.tempo}`}
                        variant="outlined"
                        color="warning"
                      />
                    )}
                    {suggestions[ex.exercise_id]?.suggested_weight && (
                      <Chip
                        size="small"
                        label={`Suggested: ${suggestions[ex.exercise_id].suggested_weight} kg`}
                        color="primary"
                      />
                    )}
                    {ex.notes && (
                      <Chip
                        size="small"
                        label={ex.notes}
                        color="secondary"
                        variant="outlined"
                        sx={{ fontWeight: 'bold' }}
                      />
                    )}
                    {ex.rest_seconds > 0 && (
                      <Chip
                        size="small"
                        label={`Rest: ${ex.rest_seconds}s`}
                        variant="outlined"
                      />
                    )}
                  </Box>
                </Box>
              </Box>
              <Box>
                <IconButton
                  aria-label={`Progress of ${ex.name}`}
                  size="small"
                  onClick={() =>
                    setProgressEx({ id: ex.exercise_id, name: ex.name })
                  }
                >
                  <TrendingUpIcon fontSize="small" />
                </IconButton>
                <IconButton
                  aria-label={`Remove ${ex.name}`}
                  size="small"
                  color="error"
                  onClick={() => removeExerciseFromWorkout(ex.exercise_id)}
                >
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Box>
            </Box>

            <TableContainer>
              <Table size="small" sx={setTableSx}>
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ width: 32 }}>Set</TableCell>
                    {ex.exercise_type !== 'cardio' && (
                      <TableCell>Prev</TableCell>
                    )}
                    {ex.exercise_type !== 'bodyweight' &&
                      ex.exercise_type !== 'cardio' && (
                        <TableCell>kg</TableCell>
                      )}
                    {ex.exercise_type !== 'cardio' && (
                      <TableCell>Reps</TableCell>
                    )}
                    {ex.exercise_type === 'cardio' && (
                      <TableCell>Time</TableCell>
                    )}
                    <TableCell>Tempo</TableCell>
                    <TableCell>RPE</TableCell>
                    <TableCell>Note</TableCell>
                    <TableCell sx={{ width: 32 }}></TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {logs[ex.exercise_id]?.map((set, i) => {
                    const p = prev[i + 1];
                    const rowTextColor = set.completed
                      ? 'success.main'
                      : 'text.primary';
                    const prevTextColor = set.completed
                      ? 'success.light'
                      : 'text.secondary';

                    return (
                      <TableRow
                        key={i}
                        sx={{
                          bgcolor: set.completed
                            ? (theme) => alpha(theme.palette.success.main, 0.15)
                            : 'inherit',
                          transition: 'background-color 0.3s ease',
                          '& .MuiTableCell-root': {
                            color: rowTextColor,
                            borderBottom: set.completed
                              ? (theme) =>
                                  `1px solid ${alpha(theme.palette.success.main, 0.2)}`
                              : 'inherit',
                          },
                        }}
                      >
                        <TableCell sx={{ gridArea: 'set' }}>
                          <Chip
                            label={i + 1}
                            size="small"
                            onClick={() => toggleSetComplete(ex.exercise_id, i)}
                            color={set.completed ? 'success' : 'default'}
                            variant={set.completed ? 'filled' : 'outlined'}
                            sx={{
                              cursor: 'pointer',
                              fontWeight: 'bold',
                            }}
                          />
                        </TableCell>

                        {ex.exercise_type !== 'cardio' && (
                          <TableCell
                            data-label="Prev"
                            sx={{ gridArea: 'prev' }}
                          >
                            <Typography
                              variant="caption"
                              sx={{ color: prevTextColor }}
                            >
                              {p
                                ? p.weight
                                  ? `${p.weight}kg × ${p.reps ?? '—'}`
                                  : `${p.reps ?? '—'} reps`
                                : '—'}
                            </Typography>
                          </TableCell>
                        )}

                        {ex.exercise_type === 'cardio' && (
                          <TableCell
                            data-label="Time (min : s)"
                            sx={{ gridArea: '1 / 2 / 2 / 4' }}
                          >
                            <Box
                              sx={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 0.5,
                              }}
                            >
                              <TextField
                                size="small"
                                type="number"
                                variant="standard"
                                placeholder="m"
                                sx={{
                                  width: 30,
                                  '& .MuiInputBase-input': {
                                    color: rowTextColor,
                                    fontWeight: set.completed ? 600 : 400,
                                    textAlign: 'center',
                                    fontSize: '0.8rem',
                                  },
                                }}
                                value={
                                  Math.floor(
                                    (parseInt(set.duration_seconds) || 0) / 60
                                  ) || ''
                                }
                                onChange={(e) => {
                                  const mins = parseInt(e.target.value) || 0;
                                  const secs =
                                    (parseInt(set.duration_seconds) || 0) % 60;
                                  handleChange(
                                    ex.exercise_id,
                                    i,
                                    'duration_seconds',
                                    mins * 60 + secs
                                  );
                                }}
                              />
                              <Typography
                                variant="caption"
                                sx={{ color: rowTextColor }}
                              >
                                :
                              </Typography>
                              <TextField
                                size="small"
                                type="number"
                                variant="standard"
                                placeholder="s"
                                sx={{
                                  width: 30,
                                  '& .MuiInputBase-input': {
                                    color: rowTextColor,
                                    fontWeight: set.completed ? 600 : 400,
                                    textAlign: 'center',
                                    fontSize: '0.8rem',
                                  },
                                }}
                                value={
                                  (parseInt(set.duration_seconds) || 0) % 60 ||
                                  ''
                                }
                                onChange={(e) => {
                                  const mins = Math.floor(
                                    (parseInt(set.duration_seconds) || 0) / 60
                                  );
                                  const secs = parseInt(e.target.value) || 0;
                                  handleChange(
                                    ex.exercise_id,
                                    i,
                                    'duration_seconds',
                                    mins * 60 + secs
                                  );
                                }}
                              />
                            </Box>
                          </TableCell>
                        )}

                        {[
                          {
                            field: 'weight',
                            label: 'kg',
                            show:
                              ex.exercise_type !== 'bodyweight' &&
                              ex.exercise_type !== 'cardio',
                            width: 60,
                          },
                          {
                            field: 'reps',
                            label: 'Reps',
                            show: ex.exercise_type !== 'cardio',
                            width: 50,
                          },
                          {
                            field: 'tempo',
                            label: 'Tempo',
                            show: true,
                            width: 60,
                          },
                          { field: 'rpe', label: 'RPE', show: true, width: 45 },
                          {
                            field: 'notes',
                            label: 'Note',
                            show: true,
                            width: 120,
                          },
                        ].map(
                          (input) =>
                            input.show && (
                              <TableCell
                                key={input.field}
                                data-label={input.label}
                                sx={{ gridArea: input.field }}
                              >
                                <TextField
                                  slotProps={{
                                    htmlInput: {
                                      'aria-label': `${ex.name} set ${i + 1} ${input.label}`,
                                    },
                                  }}
                                  size="small"
                                  type={
                                    input.field === 'notes' ? 'text' : 'number'
                                  }
                                  variant="standard"
                                  sx={{
                                    width: { xs: '100%', sm: input.width },
                                    '& .MuiInputBase-input': {
                                      color: rowTextColor,
                                      fontWeight: set.completed ? 600 : 400,
                                      textAlign:
                                        input.field === 'notes'
                                          ? 'left'
                                          : 'center',
                                      fontSize: '0.8rem',
                                    },
                                  }}
                                  value={set[input.field]}
                                  onChange={(e) =>
                                    handleChange(
                                      ex.exercise_id,
                                      i,
                                      input.field,
                                      e.target.value
                                    )
                                  }
                                />
                              </TableCell>
                            )
                        )}

                        <TableCell sx={{ gridArea: 'delete' }}>
                          <IconButton
                            size="small"
                            aria-label={`Remove ${ex.name} set ${i + 1}`}
                            onClick={() => removeSet(ex.exercise_id, i)}
                            sx={{
                              color: set.completed ? 'success.main' : 'inherit',
                              opacity: 0.7,
                            }}
                          >
                            <DeleteIcon fontSize="inherit" />
                          </IconButton>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>

            <Button
              size="small"
              startIcon={<AddIcon />}
              onClick={() => addSet(ex.exercise_id)}
              sx={{ mt: 1 }}
            >
              Add Set
            </Button>
          </Paper>
        );
      })}

      <Paper sx={{ p: 2, mb: 2 }} variant="outlined">
        <Typography variant="subtitle2" gutterBottom>
          Workout Notes
        </Typography>
        <TextField
          multiline
          rows={2}
          fullWidth
          placeholder="How did it go?"
          value={sessionNotes}
          onChange={(e) => setSessionNotes(e.target.value)}
        />
      </Paper>

      <Box sx={{ display: 'flex', gap: 2, mt: 3 }}>
        <Button
          variant="contained"
          size="large"
          fullWidth
          onClick={handleSave}
          startIcon={<SaveIcon />}
        >
          Finish Workout
        </Button>
        <Button variant="text" size="large" onClick={handleCancel}>
          Cancel
        </Button>
      </Box>

      {/* Exercise Library Dialog */}
      <Dialog
        open={openLibrary}
        onClose={() => setOpenLibrary(false)}
        maxWidth="lg"
        fullWidth
      >
        <DialogTitle>Add Exercise to Workout</DialogTitle>
        <DialogContent dividers sx={{ p: 0 }}>
          <ExerciseLibrary onAddExercise={addExercise} showAdd={true} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenLibrary(false)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Save as Template Dialog */}
      <Dialog
        open={saveAsTemplate}
        onClose={() => onSaved()}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Workout Finished!</DialogTitle>
        <DialogContent>
          <Typography gutterBottom variant="body2">
            Would you like to save this workout as a template?
          </Typography>

          <Box sx={{ mt: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Select
              size="small"
              value={saveAsMode}
              onChange={(e) => setSaveAsMode(e.target.value)}
              fullWidth
            >
              <MenuItem value="new">Create New Plan</MenuItem>
              <MenuItem value="existing">Add to Existing Plan</MenuItem>
            </Select>

            {saveAsMode === 'new' ? (
              <TextField
                autoFocus
                label="Plan Name"
                fullWidth
                size="small"
                value={newPlanName}
                onChange={(e) => setNewPlanName(e.target.value)}
                placeholder="e.g. My Custom Leg Day"
              />
            ) : (
              <Select
                size="small"
                value={selectedPlanId}
                onChange={(e) => setSelectedPlanId(e.target.value)}
                fullWidth
                displayEmpty
              >
                <MenuItem value="" disabled>
                  Select a Plan
                </MenuItem>
                {plans?.map((p) => (
                  <MenuItem key={p.id} value={p.id}>
                    {p.name}
                  </MenuItem>
                ))}
              </Select>
            )}

            <TextField
              label="Day Name"
              fullWidth
              size="small"
              value={newDayName}
              onChange={(e) => setNewDayName(e.target.value)}
              placeholder="e.g. Day 1 or Leg Day"
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => onSaved()}>No, thanks</Button>
          <Button
            onClick={handleCreateNewPlan}
            color="primary"
            variant="contained"
            disabled={saveAsMode === 'new' ? !newPlanName : !selectedPlanId}
          >
            Save Plan
          </Button>
        </DialogActions>
      </Dialog>

      {/* Progress Dialog */}
      <ProgressDialog
        open={!!progressEx}
        onClose={() => setProgressEx(null)}
        exerciseId={progressEx?.id}
        exerciseName={progressEx?.name}
      />

      {/* Template Update Confirmation */}
      <Dialog open={!!templateUpdate} onClose={() => onSaved()}>
        <DialogTitle>Update Plan?</DialogTitle>
        <DialogContent>
          <Typography>
            You made some changes to the default sets/reps/weight or exercise
            list. Would you like to update your workout plan template with these
            new values?
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => onSaved()}>No</Button>
          <Button
            onClick={handleUpdateTemplate}
            variant="contained"
            color="primary"
          >
            Update Template
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
function StatsPanel() {
  const [stats, setStats] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const fetchStats = useCallback(() => {
    setLoadFailed(false);
    axios
      .get('/api/workouts/stats')
      .then((r) => setStats(r.data))
      .catch(() => setLoadFailed(true));
  }, []);
  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  if (loadFailed) return <LoadError what="stats" onRetry={fetchStats} />;

  if (!stats)
    return <Typography color="text.secondary">Loading stats…</Typography>;

  return (
    <Box>
      <Grid container spacing={2} sx={{ mb: 3 }}>
        {[
          { label: 'Total Sessions', value: stats.totalSessions },
          { label: 'Total Sets', value: stats.totalSets },
          { label: 'Personal Records', value: stats.totalPRs },
        ].map((s) => (
          <Grid key={s.label} size={{ xs: 4 }}>
            <Paper sx={{ p: 2, textAlign: 'center' }} variant="outlined">
              <Typography variant="h4" fontWeight="bold" color="primary">
                {s.value}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {s.label}
              </Typography>
            </Paper>
          </Grid>
        ))}
      </Grid>

      {stats.recentPRs.length > 0 && (
        <Box sx={{ mb: 3 }}>
          <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
            <EmojiEventsIcon
              sx={{ mr: 0.5, color: 'warning.main', verticalAlign: 'middle' }}
            />
            Recent PRs
          </Typography>
          {stats.recentPRs.map((pr, i) => (
            <Box
              key={i}
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                py: 0.5,
                borderBottom: '1px solid',
                borderColor: 'divider',
              }}
            >
              <Typography variant="body2">{pr.name}</Typography>
              <Typography variant="body2" color="primary">
                {pr.weight ? `${pr.weight} kg × ` : ''}
                {pr.reps} reps
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {pr.date}
              </Typography>
            </Box>
          ))}
        </Box>
      )}

      {stats.muscleVolume.length > 0 && (
        <Box>
          <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
            Volume by Muscle Group
          </Typography>
          {stats.muscleVolume.map((m, i) => {
            const max = stats.muscleVolume[0].volume;
            return (
              <Box key={i} sx={{ mb: 1 }}>
                <Box
                  sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    mb: 0.3,
                  }}
                >
                  <Typography variant="caption">
                    {m.muscle || 'Unknown'}
                  </Typography>
                  <Typography variant="caption">
                    {Math.round(m.volume)} kg total
                  </Typography>
                </Box>
                <LinearProgress
                  variant="determinate"
                  value={(m.volume / max) * 100}
                  sx={{ height: 8, borderRadius: 2 }}
                />
              </Box>
            );
          })}
        </Box>
      )}
      <AiInsights data={stats} contextType="workout stats" />
    </Box>
  );
}

// ─── History Panel ───────────────────────────────────────────────────────────

function HistoryPanel() {
  const [history, setHistory] = useState([]);
  const [loadFailed, setLoadFailed] = useState(false);
  const [progressEx, setProgressEx] = useState(null);
  const [editing, setEditing] = useState(null);

  const fetchHistory = useCallback(() => {
    axios
      .get('/api/workouts/sessions?limit=30')
      .then((r) => {
        setHistory(r.data);
        setLoadFailed(false);
      })
      .catch(() => setLoadFailed(true));
  }, []);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  return (
    <Box>
      <Typography variant="h6" gutterBottom>
        Workout History
      </Typography>
      {loadFailed && (
        <LoadError what="workout history" onRetry={fetchHistory} />
      )}
      {!loadFailed && history.length === 0 && (
        <Typography color="text.secondary">No sessions yet.</Typography>
      )}
      {history.map((session) => {
        const exercises = summarizeExercises(session.logs);
        const { figures, text } = splitNotes(session.notes);
        const hasTime = exercises.some((e) => e.time);
        const hasVolume = exercises.some((e) => e.volume);

        return (
          <Accordion key={session.id} sx={{ mb: 1 }}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1,
                  width: '100%',
                }}
              >
                <Typography sx={{ flexGrow: 1 }}>
                  {session.date} —{' '}
                  {session.session_custom_name || session.day_name}
                  {figures.length > 1 && (
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      component="span"
                      sx={{ ml: 1 }}
                    >
                      {figures.slice(1, 3).join(' · ')}
                    </Typography>
                  )}
                </Typography>
                {session.plan_name && (
                  <Chip
                    label={session.plan_name}
                    size="small"
                    variant="outlined"
                  />
                )}
                {exercises.some((e) => e.hasPR) && (
                  <Tooltip title="Personal Record!">
                    <EmojiEventsIcon fontSize="small" color="warning" />
                  </Tooltip>
                )}
              </Box>
            </AccordionSummary>
            <AccordionDetails>
              <Button
                size="small"
                startIcon={<EditIcon />}
                onClick={() => setEditing(session)}
                sx={{ mb: 1 }}
              >
                Edit
              </Button>
              {figures.length > 0 && (
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 1 }}>
                  {figures.map((figure) => (
                    <Chip key={figure} label={figure} size="small" />
                  ))}
                </Box>
              )}
              {text && (
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ mb: 1, fontStyle: 'italic', whiteSpace: 'pre-line' }}
                >
                  "{text}"
                </Typography>
              )}
              {exercises.length > 0 && (
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Exercise</TableCell>
                        <TableCell align="right">Sets</TableCell>
                        <TableCell align="right">Best Set</TableCell>
                        {hasTime && <TableCell align="right">Time</TableCell>}
                        {hasVolume && (
                          <TableCell align="right">Volume</TableCell>
                        )}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {exercises.map((ex) => (
                        <TableRow
                          key={ex.id}
                          hover
                          sx={{ cursor: 'pointer' }}
                          {...asButton(() =>
                            setProgressEx({ id: ex.id, name: ex.name })
                          )}
                          role={undefined /* stays a table row */}
                        >
                          <TableCell>
                            <Box
                              sx={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 0.5,
                              }}
                            >
                              {ex.name}
                              {ex.hasPR && (
                                <EmojiEventsIcon
                                  fontSize="inherit"
                                  color="warning"
                                />
                              )}
                            </Box>
                            {ex.notes && (
                              <Typography
                                variant="caption"
                                color="text.secondary"
                                display="block"
                                sx={{ fontStyle: 'italic', ml: 1 }}
                              >
                                {ex.notes}
                              </Typography>
                            )}
                          </TableCell>
                          <TableCell align="right">{ex.sets}</TableCell>
                          <TableCell align="right">{ex.best || '—'}</TableCell>
                          {hasTime && (
                            <TableCell align="right">
                              {ex.time || '—'}
                            </TableCell>
                          )}
                          {hasVolume && (
                            <TableCell align="right">
                              {ex.volume ? `${ex.volume} kg` : '—'}
                            </TableCell>
                          )}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </AccordionDetails>
          </Accordion>
        );
      })}

      {progressEx && (
        <ProgressDialog
          exerciseId={progressEx.id}
          exerciseName={progressEx.name}
          open={!!progressEx}
          onClose={() => setProgressEx(null)}
        />
      )}
      {editing && (
        <EditWorkoutDialog
          session={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            fetchHistory();
          }}
        />
      )}
      <AiInsights data={history} contextType="workout history" />
    </Box>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function Workouts({
  activeDay: propActiveDay,
  onActiveDayChange,
  draftKey = 'workout_draft',
}) {
  const [tab, setTab] = useState(0);
  const [plans, setPlans] = useState([]);
  const [plansFailed, setPlansFailed] = useState(false);
  const [draft, setDraft] = useState(() => loadDraft(draftKey));
  const [resuming, setResuming] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [activeDay, setActiveDay] = useState(propActiveDay || null);
  const [planToEdit, setPlanToEdit] = useState(null);
  const [lastTrainedMuscles, setLastTrainedMuscles] = useState(null);

  // Sync prop with state
  useEffect(() => {
    if (propActiveDay) {
      setActiveDay(propActiveDay);
    }
  }, [propActiveDay]);

  const handleActiveDayChange = (day) => {
    setActiveDay(day);
    if (!day && onActiveDayChange) {
      onActiveDayChange(null);
    }
  };

  const fetchPlans = useCallback(async () => {
    try {
      const r = await axios.get('/api/workouts/plans');
      setPlans(r.data);
      setPlansFailed(false);
    } catch {
      setPlansFailed(true);
    }
  }, []);

  const fetchTrainedMuscles = useCallback(async () => {
    const r = await axios
      .get('/api/workouts/last-trained-muscles')
      .catch(() => ({ data: {} }));
    setLastTrainedMuscles(r.data);
  }, []);

  useEffect(() => {
    fetchPlans();
    fetchTrainedMuscles();
  }, [fetchPlans, fetchTrainedMuscles]);

  const handleDeletePlan = async (planId) => {
    if (!(await ask('Delete this plan?'))) return;
    try {
      await axios.delete(`/api/workouts/plans/${planId}`);
    } catch {
      notify('Failed to delete the plan', 'error');
      return;
    }
    fetchPlans();
    if (selectedPlan?.id === planId) setSelectedPlan(null);
  };

  const continueDraft = () => {
    setResuming(true);
    handleActiveDayChange(draft.day);
  };

  const discardDraft = async () => {
    if (!(await ask('Discard the unfinished workout?', 'Discard'))) return;
    clearDraft(draftKey);
    setDraft(null);
  };

  const closeWorkout = () => {
    setDraft(null);
    setResuming(false);
    handleActiveDayChange(null);
  };

  const draftPrompt = draft && !resuming && (
    <Alert severity="info" sx={{ mb: 2, flexShrink: 0 }}>
      You have an unfinished workout: {draft.sessionName || 'Workout'},{' '}
      {draft.selectedDate}.
      {activeDay && ' Continue or discard it before you start another one.'}
      <Box sx={{ mt: 1, display: 'flex', gap: 1 }}>
        <Button size="small" variant="contained" onClick={continueDraft}>
          Continue
        </Button>
        <Button size="small" color="error" onClick={discardDraft}>
          Discard
        </Button>
        {activeDay && (
          <Button size="small" onClick={() => handleActiveDayChange(null)}>
            Back
          </Button>
        )}
      </Box>
    </Alert>
  );

  if (activeDay && draftPrompt) return draftPrompt;

  if (activeDay) {
    return (
      <ActiveWorkout
        day={activeDay}
        draft={resuming ? draft : null}
        draftKey={draftKey}
        onSaved={() => {
          closeWorkout();
          setTab(1);
        }}
        onCancel={closeWorkout}
        plans={plans}
        onFetchPlans={fetchPlans}
      />
    );
  }

  if (planToEdit !== null) {
    return (
      <PlanBuilder
        planToEdit={planToEdit === true ? null : planToEdit}
        onSaved={() => {
          fetchPlans();
          setPlanToEdit(null);
        }}
        onCancel={() => setPlanToEdit(null)}
      />
    );
  }

  return (
    <Box
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'auto',
      }}
    >
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          mb: 2,
          flexShrink: 0,
        }}
      >
        <Typography variant="h4">Workout Tracking</Typography>
        <Button
          variant="contained"
          color="secondary"
          onClick={() => setPlanToEdit(true)}
        >
          Create New Plan
        </Button>
      </Box>

      {draftPrompt}

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
        <Tab label="Start Workout" />
        <Tab label="History" />
        <Tab label="Stats" />
        <Tab label="Exercise Library" />
      </Tabs>

      {tab === 0 && (
        <Grid container spacing={3}>
          <Grid size={{ xs: 12, md: 5 }}>
            <Paper sx={{ p: 2 }}>
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  mb: 1,
                }}
              >
                <Typography variant="h6">Select Plan</Typography>
                <Button
                  variant="outlined"
                  size="small"
                  startIcon={<AddIcon />}
                  onClick={() => handleActiveDayChange({ name: 'Ad-hoc' })}
                >
                  Empty Workout
                </Button>
              </Box>
              {plansFailed && <LoadError what="plans" onRetry={fetchPlans} />}
              {!plansFailed && plans.length === 0 && (
                <Typography color="text.secondary">
                  No plans yet. Create one to get started.
                </Typography>
              )}
              {plans.map((plan) => (
                <Paper
                  key={plan.id}
                  variant="outlined"
                  sx={{
                    p: 1.5,
                    mb: 1,
                    cursor: 'pointer',
                    bgcolor:
                      selectedPlan?.id === plan.id
                        ? 'primary.50'
                        : 'transparent',
                    borderColor:
                      selectedPlan?.id === plan.id ? 'primary.main' : 'divider',
                  }}
                  onClick={() => setSelectedPlan(plan)}
                >
                  <Box
                    sx={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <Box>
                      <Typography fontWeight="bold">{plan.name}</Typography>
                      {plan.description && (
                        <Typography variant="caption" color="text.secondary">
                          {plan.description}
                        </Typography>
                      )}
                      <Typography
                        variant="caption"
                        display="block"
                        color="text.secondary"
                      >
                        {plan.days?.length ?? 0} days
                      </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', gap: 0.5 }}>
                      <IconButton
                        aria-label={`Edit ${plan.name}`}
                        size="small"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPlanToEdit(plan);
                        }}
                      >
                        <EditIcon fontSize="small" />
                      </IconButton>
                      <IconButton
                        aria-label={`Delete ${plan.name}`}
                        size="small"
                        color="error"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeletePlan(plan.id);
                        }}
                      >
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Box>
                  </Box>
                </Paper>
              ))}
            </Paper>
          </Grid>

          <Grid size={{ xs: 12, md: 7 }}>
            {selectedPlan ? (
              <Paper sx={{ p: 2 }}>
                <Typography variant="h6" gutterBottom>
                  {selectedPlan.name}
                </Typography>
                <Typography
                  variant="subtitle2"
                  color="text.secondary"
                  gutterBottom
                >
                  Choose a day to start:
                </Typography>
                <Grid container spacing={1}>
                  {selectedPlan.days?.map((day) => (
                    <Grid key={day.id} size={{ xs: 12, sm: 6 }}>
                      <Paper
                        variant="outlined"
                        sx={{
                          p: 2,
                          cursor: 'pointer',
                          '&:hover': { borderColor: 'primary.main' },
                        }}
                        {...asButton(() => handleActiveDayChange(day))}
                      >
                        <Box
                          sx={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'flex-start',
                          }}
                        >
                          <Box>
                            <Typography fontWeight="bold">
                              {day.name}
                            </Typography>
                            {day.scheduled_days?.length > 0 && (
                              <Typography
                                variant="caption"
                                color="primary"
                                display="block"
                                fontWeight="bold"
                              >
                                {day.scheduled_days
                                  .map((d) => d.slice(0, 3))
                                  .join(', ')}
                              </Typography>
                            )}
                            <Typography
                              variant="caption"
                              color="text.secondary"
                              display="block"
                            >
                              {day.exercises?.length ?? 0} exercises
                            </Typography>
                          </Box>
                          <MuscleReadiness
                            day={day}
                            lastTrainedMuscles={lastTrainedMuscles}
                          />
                        </Box>

                        <Box sx={{ mt: 1 }}>
                          {day.exercises?.map((ex, i) => {
                            const spec = formatExercisePrescription(ex);
                            return (
                              <Box
                                key={i}
                                sx={{
                                  py: 0.4,
                                  borderBottom:
                                    i < day.exercises.length - 1
                                      ? '1px solid'
                                      : 'none',
                                  borderColor: 'divider',
                                }}
                              >
                                <Typography variant="body2" fontWeight={600}>
                                  {ex.name}
                                </Typography>
                                {spec && (
                                  <Typography
                                    variant="caption"
                                    color="text.secondary"
                                    display="block"
                                  >
                                    {spec}
                                  </Typography>
                                )}
                                {ex.notes && (
                                  <Tooltip title={ex.notes}>
                                    <Typography
                                      variant="caption"
                                      color="text.secondary"
                                      display="block"
                                      sx={{
                                        fontStyle: 'italic',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        whiteSpace: 'nowrap',
                                        maxWidth: '100%',
                                      }}
                                    >
                                      {ex.notes}
                                    </Typography>
                                  </Tooltip>
                                )}
                              </Box>
                            );
                          })}
                        </Box>
                      </Paper>
                    </Grid>
                  ))}
                </Grid>
              </Paper>
            ) : (
              <Paper
                sx={{ p: 3, textAlign: 'center', color: 'text.secondary' }}
              >
                Select a plan on the left to begin.
              </Paper>
            )}
          </Grid>
        </Grid>
      )}

      {tab === 1 && <HistoryPanel />}
      {tab === 2 && <StatsPanel />}
      {tab === 3 && <ExerciseLibrary />}
    </Box>
  );
}
