import { useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';
import axios from '../api';
import { macroTargets } from '../utils/macroTargets';

const START = {
  sex: '',
  birth_year: '',
  height_cm: '',
  activity: '',
  goal_kg_week: 0,
  protein_per_kg: 2,
  fat_share: 60,
};

const YEAR = new Date().getFullYear();

const ABOUT_YOU = [
  {
    name: 'sex',
    label: 'Sex',
    options: [
      ['male', 'Male'],
      ['female', 'Female'],
    ],
  },
  { name: 'birth_year', label: 'Birth year', min: YEAR - 100, max: YEAR - 18 },
  { name: 'height_cm', label: 'Height (cm)', min: 120, max: 230, step: 'any' },
  {
    name: 'activity',
    label: 'Activity',
    options: [
      [1.2, 'Little or no exercise'],
      [1.375, 'Exercise 1–3 days a week'],
      [1.55, 'Exercise 3–5 days a week'],
      [1.725, 'Exercise 6–7 days a week'],
      [1.9, 'Physical job and hard training'],
    ],
  },
  {
    name: 'goal_kg_week',
    label: 'Goal',
    wide: true,
    options: [
      [-0.5, 'Lose 0.5 kg a week'],
      [-0.25, 'Lose 0.25 kg a week'],
      [0, 'Keep my weight'],
      [0.25, 'Gain 0.25 kg a week'],
      [0.5, 'Gain 0.5 kg a week'],
    ],
  },
];

const MACROS = [
  {
    name: 'protein_per_kg',
    label: 'Protein (g per kg)',
    min: 0.8,
    max: 3.5,
    step: 'any',
  },
  { name: 'fat_share', label: 'Fat (% of the rest)', min: 0, max: 100 },
];

/** The details behind the calorie and macro targets. Mount it to open it. */
export default function NutritionProfileDialog({
  profile,
  weight,
  onSaved,
  onClose,
}) {
  const [form, setForm] = useState({ ...START, ...profile });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const complete = Object.values(form).every((v) => v !== '');
  const values = Object.fromEntries(
    Object.entries(form).map(([k, v]) => [k, k === 'sex' ? v : Number(v)])
  );
  const targets = complete ? macroTargets(weight, values) : null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const { data } = await axios.patch('/api/user/settings', {
        nutrition_profile: values,
      });
      onSaved(data.nutrition_profile);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save');
      setSaving(false);
    }
  };

  const field = ({ name, label, options, wide, ...limits }) => (
    <Grid key={name} size={{ xs: 12, sm: wide ? 12 : 6 }}>
      <TextField
        id={`profile-${name}`}
        fullWidth
        required
        size="small"
        label={label}
        select={!!options}
        type={options ? undefined : 'number'}
        slotProps={{ htmlInput: limits }}
        value={form[name]}
        onChange={(e) => setForm({ ...form, [name]: e.target.value })}
      >
        {options?.map(([value, text]) => (
          <MenuItem key={value} value={value}>
            {text}
          </MenuItem>
        ))}
      </TextField>
    </Grid>
  );

  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <form onSubmit={handleSubmit}>
        <DialogTitle>Daily targets</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ pt: 1 }}>
            {ABOUT_YOU.map(field)}
          </Grid>
          <Typography variant="subtitle2" sx={{ mt: 2, mb: 1.5 }}>
            Macros
          </Typography>
          <Grid container spacing={2}>
            {MACROS.map(field)}
          </Grid>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            Protein comes first. Fat gets its share of the calories that are
            left, and carbs get the other {100 - values.fat_share}%.
          </Typography>

          <Alert severity="info" icon={false} sx={{ mt: 2 }}>
            {targets ? (
              <>
                <b>{targets.calories} kcal a day</b>: {targets.protein} g
                protein, {targets.carbohydrates} g carbs, {targets.fat} g fat.
                <br />
                You burn about {targets.maintenance} kcal a day at {weight} kg.
                {targets.raised &&
                  ' The target is kept at a sensible minimum, so you may lose weight more slowly.'}
              </>
            ) : weight ? (
              'Fill in all fields to see your targets.'
            ) : (
              'Save your weight on the Measurements page to see your targets.'
            )}
          </Alert>
          {error && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {error}
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={saving}>
            Save
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
