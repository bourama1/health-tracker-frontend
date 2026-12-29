import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  TextField,
  Typography,
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import axios from '../api';
import ExerciseLibrary from './ExerciseLibrary';
import { changeExercise, toGroups, toLogs } from '../utils/editWorkout';

const FIELDS = [
  { key: 'weight', label: 'kg' },
  { key: 'reps', label: 'Reps' },
  { key: 'duration_seconds', label: 'Sec' },
  { key: 'rpe', label: 'RPE' },
];

export default function EditWorkoutDialog({ session, onClose, onSaved }) {
  const [date, setDate] = useState(session.date);
  const [name, setName] = useState(session.session_custom_name || '');
  const [notes, setNotes] = useState(session.notes || '');
  const [groups, setGroups] = useState(() => toGroups(session.logs));
  // Index of the exercise to replace, groups.length to add one, null = closed
  const [picking, setPicking] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const updateGroup = (index, change) =>
    setGroups((all) => all.map((g, i) => (i === index ? change(g) : g)));

  const setValue = (groupIndex, setIndex, key, value) =>
    updateGroup(groupIndex, (g) => ({
      ...g,
      sets: g.sets.map((s, i) => (i === setIndex ? { ...s, [key]: value } : s)),
    }));

  const pick = (exercise) => {
    if (picking === groups.length) {
      setGroups([
        ...groups,
        { exercise_id: exercise.id, name: exercise.name, sets: [{}] },
      ]);
    } else {
      updateGroup(picking, (g) => changeExercise(g, exercise));
    }
    setPicking(null);
  };

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      await axios.put(`/api/workouts/sessions/${session.id}`, {
        date,
        name,
        notes,
        logs: toLogs(groups),
      });
      onSaved();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save the workout');
      setSaving(false);
    }
  };

  if (picking !== null) {
    return (
      <Dialog open onClose={() => setPicking(null)} maxWidth="lg" fullWidth>
        <DialogTitle>Choose Exercise</DialogTitle>
        <DialogContent dividers sx={{ p: 0 }}>
          <ExerciseLibrary showAdd onAddExercise={pick} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPicking(null)}>Back</Button>
        </DialogActions>
      </Dialog>
    );
  }

  return (
    <Dialog
      open
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      slotProps={{
        paper: { sx: { m: { xs: 1, sm: 4 }, width: { xs: '100%' } } },
      }}
    >
      <DialogTitle>Edit Workout</DialogTitle>
      <DialogContent dividers sx={{ px: { xs: 1.5, sm: 3 } }}>
        <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
          <TextField
            label="Date"
            type="date"
            size="small"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            sx={{ minWidth: 160 }}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            label="Name"
            size="small"
            fullWidth
            value={name}
            placeholder={session.day_name}
            onChange={(e) => setName(e.target.value)}
          />
        </Box>

        {groups.map((group, gi) => (
          <Box key={gi} sx={{ mb: 3 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
              <Typography sx={{ flexGrow: 1, fontWeight: 600 }}>
                {group.name}
              </Typography>
              <Button size="small" onClick={() => setPicking(gi)}>
                Change
              </Button>
              <IconButton
                size="small"
                aria-label={`Remove ${group.name}`}
                onClick={() => setGroups(groups.filter((_, i) => i !== gi))}
              >
                <DeleteIcon fontSize="small" />
              </IconButton>
            </Box>
            {group.sets.map((set, si) => (
              <Box
                key={si}
                sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}
              >
                <Typography sx={{ width: 20 }}>{si + 1}</Typography>
                {FIELDS.map(({ key, label }) => (
                  <TextField
                    key={key}
                    label={label}
                    size="small"
                    value={set[key] ?? ''}
                    onChange={(e) => setValue(gi, si, key, e.target.value)}
                    slotProps={{
                      inputLabel: { shrink: true },
                      htmlInput: {
                        inputMode: 'decimal',
                        style: { paddingLeft: 10, paddingRight: 4 },
                        'aria-label': `${group.name} set ${si + 1} ${label}`,
                      },
                    }}
                  />
                ))}
                <IconButton
                  size="small"
                  aria-label={`Remove ${group.name} set ${si + 1}`}
                  onClick={() =>
                    updateGroup(gi, (g) => ({
                      ...g,
                      sets: g.sets.filter((_, i) => i !== si),
                    }))
                  }
                >
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Box>
            ))}
            <Button
              size="small"
              onClick={() =>
                updateGroup(gi, (g) => ({ ...g, sets: [...g.sets, {}] }))
              }
            >
              Add set
            </Button>
          </Box>
        ))}

        <Button
          variant="outlined"
          onClick={() => setPicking(groups.length)}
          sx={{ mb: 2 }}
        >
          Add exercise
        </Button>
        <TextField
          label="Notes"
          fullWidth
          multiline
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
        {error && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {error}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={save} disabled={saving || !date}>
          Save
        </Button>
      </DialogActions>
    </Dialog>
  );
}
