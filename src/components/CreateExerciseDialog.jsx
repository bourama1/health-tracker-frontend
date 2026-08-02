import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Autocomplete,
  Box,
  Alert,
  IconButton,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import axios from '../api';

const FORCE_OPTIONS = ['push', 'pull', 'static'];
const LEVEL_OPTIONS = ['beginner', 'intermediate', 'expert'];
const MECHANIC_OPTIONS = ['compound', 'isolation'];

const emptyForm = {
  name: '',
  category: '',
  equipment: '',
  primary_muscles: [],
  secondary_muscles: [],
  force: '',
  level: '',
  mechanic: '',
  instructions: '',
};

// `exercise` (optional) switches this into edit mode for an existing
// custom exercise. `filters` supplies autocomplete option lists sourced
// from the current exercise library (categories/equipment/muscles).
export default function CreateExerciseDialog({
  open,
  onClose,
  onSaved,
  filters = {},
  exercise = null,
}) {
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (exercise) {
      let instructions = '';
      try {
        const parsed =
          typeof exercise.instructions === 'string'
            ? JSON.parse(exercise.instructions)
            : exercise.instructions;
        if (Array.isArray(parsed)) instructions = parsed.join('\n');
      } catch (_) {
        instructions = exercise.instructions || '';
      }
      setForm({
        name: exercise.name || '',
        category: exercise.category || '',
        equipment: exercise.equipment || '',
        primary_muscles: (exercise.primary_muscles || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        secondary_muscles: (exercise.secondary_muscles || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        force: exercise.force || '',
        level: exercise.level || '',
        mechanic: exercise.mechanic || '',
        instructions,
      });
    } else {
      setForm(emptyForm);
    }
    setError('');
  }, [open, exercise]);

  const set = (key) => (val) => setForm((f) => ({ ...f, [key]: val }));

  const handleSave = async () => {
    if (!form.name.trim()) {
      setError('Exercise name is required.');
      return;
    }
    setSaving(true);
    setError('');
    const payload = {
      ...form,
      instructions: form.instructions
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
    };
    try {
      const res = exercise
        ? await axios.put(`/api/workouts/exercises/${exercise.id}`, payload)
        : await axios.post('/api/workouts/exercises', payload);
      onSaved?.(res.data);
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save exercise');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ pr: 6 }}>
        {exercise ? 'Edit Exercise' : 'Add Exercise'}
        <IconButton
          onClick={onClose}
          sx={{ position: 'absolute', right: 8, top: 8 }}
          aria-label="close"
        >
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 0.5 }}>
          <TextField
            label="Exercise name"
            value={form.name}
            onChange={(e) => set('name')(e.target.value)}
            autoFocus
            fullWidth
            required
          />

          <Box sx={{ display: 'flex', gap: 2 }}>
            <Autocomplete
              freeSolo
              options={filters.categories || []}
              value={form.category}
              onInputChange={(_, v) => set('category')(v)}
              fullWidth
              renderInput={(params) => (
                <TextField {...params} label="Category" />
              )}
            />
            <Autocomplete
              freeSolo
              options={filters.equipment || []}
              value={form.equipment}
              onInputChange={(_, v) => set('equipment')(v)}
              fullWidth
              renderInput={(params) => (
                <TextField {...params} label="Equipment" />
              )}
            />
          </Box>

          <Autocomplete
            multiple
            freeSolo
            options={filters.muscles || []}
            value={form.primary_muscles}
            onChange={(_, v) => set('primary_muscles')(v)}
            renderInput={(params) => (
              <TextField
                {...params}
                label="Primary muscles"
                placeholder="Add a muscle…"
              />
            )}
          />

          <Autocomplete
            multiple
            freeSolo
            options={filters.muscles || []}
            value={form.secondary_muscles}
            onChange={(_, v) => set('secondary_muscles')(v)}
            renderInput={(params) => (
              <TextField
                {...params}
                label="Secondary muscles"
                placeholder="Add a muscle…"
              />
            )}
          />

          <Box sx={{ display: 'flex', gap: 2 }}>
            <Autocomplete
              freeSolo
              options={FORCE_OPTIONS}
              value={form.force}
              onInputChange={(_, v) => set('force')(v)}
              fullWidth
              renderInput={(params) => <TextField {...params} label="Force" />}
            />
            <Autocomplete
              freeSolo
              options={LEVEL_OPTIONS}
              value={form.level}
              onInputChange={(_, v) => set('level')(v)}
              fullWidth
              renderInput={(params) => <TextField {...params} label="Level" />}
            />
            <Autocomplete
              freeSolo
              options={MECHANIC_OPTIONS}
              value={form.mechanic}
              onInputChange={(_, v) => set('mechanic')(v)}
              fullWidth
              renderInput={(params) => (
                <TextField {...params} label="Mechanic" />
              )}
            />
          </Box>

          <TextField
            label="Instructions"
            value={form.instructions}
            onChange={(e) => set('instructions')(e.target.value)}
            multiline
            minRows={3}
            fullWidth
            placeholder={'One step per line…'}
            helperText="Each line becomes one numbered step."
          />
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button
          onClick={handleSave}
          variant="contained"
          disabled={saving || !form.name.trim()}
        >
          {exercise ? 'Save Changes' : 'Create Exercise'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
