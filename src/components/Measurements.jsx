import React, { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Typography,
  Paper,
  Grid,
  TextField,
  Button,
  CircularProgress,
  Alert,
  Snackbar,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import axios from '../api';
import { ask } from './Notices';
import LoadError from './LoadError';
import { toDateStr } from '../utils/date';
import AiInsights from './AiInsights';
import { MEASUREMENT_METRICS } from '../utils/metrics';
import { MetricOverview, MetricTable, MetricTrend } from './MetricStats';

export default function Measurements() {
  const [measurements, setMeasurements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [selectedMeasurement, setSelectedMeasurement] = useState('bodyweight');
  const [formData, setFormData] = useState({
    date: toDateStr(new Date()),
    bodyweight: '',
    body_fat: '',
    chest: '',
    waist: '',
    biceps: '',
    forearm: '',
    calf: '',
    thigh: '',
  });

  const [snackbar, setSnackbar] = useState({
    open: false,
    message: '',
    severity: 'success',
  });

  const showSnackbar = (message, severity = 'success') =>
    setSnackbar({ open: true, message, severity });

  const fetchMeasurements = useCallback(async () => {
    try {
      const response = await axios.get('/api/measurements');
      setMeasurements(response.data);
      setLoadFailed(false);
      setLoading(false);
    } catch (err) {
      console.error('Error fetching measurements:', err);
      setLoadFailed(true);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMeasurements();
  }, [fetchMeasurements]);

  useEffect(() => {
    const existing = measurements.find((m) => m.date === formData.date);
    if (existing) {
      setFormData((prev) => ({
        ...prev,
        bodyweight: existing.bodyweight || '',
        body_fat: existing.body_fat || '',
        chest: existing.chest || '',
        waist: existing.waist || '',
        biceps: existing.biceps || '',
        forearm: existing.forearm || '',
        calf: existing.calf || '',
        thigh: existing.thigh || '',
      }));
    } else {
      setFormData((prev) => ({
        ...prev,
        bodyweight: '',
        body_fat: '',
        chest: '',
        waist: '',
        biceps: '',
        forearm: '',
        calf: '',
        thigh: '',
      }));
    }
  }, [formData.date, measurements]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.post('/api/measurements', formData);
      fetchMeasurements();
      // Reset form (except date)
      setFormData((prev) => ({
        ...prev,
        bodyweight: '',
        body_fat: '',
        chest: '',
        waist: '',
        biceps: '',
        forearm: '',
        calf: '',
        thigh: '',
      }));
      setFormOpen(false);
      showSnackbar('Measurement entry saved!');
    } catch (err) {
      console.error('Error saving measurement:', err);
      showSnackbar('Failed to save measurement', 'error');
    }
  };

  const handleDelete = async (id) => {
    if (!(await ask('Are you sure you want to delete this entry?'))) return;
    try {
      await axios.delete(`/api/measurements/${id}`);
      fetchMeasurements();
      showSnackbar('Entry deleted');
    } catch (error) {
      showSnackbar('Failed to delete entry', 'error');
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}>
        <CircularProgress />
      </Box>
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
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 1,
          mb: 2,
        }}
      >
        <Typography variant="h4">Body Measurements</Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          // Without the saved data an entry could be overwritten unseen
          disabled={loadFailed}
          onClick={() => setFormOpen(true)}
        >
          Add entry
        </Button>
      </Box>

      {loadFailed && (
        <LoadError what="measurements" onRetry={fetchMeasurements} />
      )}

      <Paper sx={{ p: 2 }}>
        <Box sx={{ height: 400, display: 'flex', flexDirection: 'column' }}>
          <MetricTrend
            title="Progress Chart"
            selectLabel="Select Measurement"
            rows={measurements}
            metrics={MEASUREMENT_METRICS}
            selected={selectedMeasurement}
            onSelect={setSelectedMeasurement}
          />
        </Box>
        <AiInsights
          data={measurements.slice(0, 14)}
          contextType="measurements"
        />
      </Paper>

      <MetricOverview
        rows={measurements}
        metrics={MEASUREMENT_METRICS}
        selected={selectedMeasurement}
        onSelect={setSelectedMeasurement}
      />
      <MetricTable
        rows={measurements}
        metrics={MEASUREMENT_METRICS}
        onDelete={handleDelete}
      />

      <Dialog open={formOpen} onClose={() => setFormOpen(false)} maxWidth="sm">
        <form onSubmit={handleSubmit}>
          <DialogTitle>Measurement Entry</DialogTitle>
          <DialogContent>
            <TextField
              fullWidth
              label="Date"
              name="date"
              type="date"
              value={formData.date}
              onChange={handleInputChange}
              sx={{ mt: 1, mb: 2 }}
              InputLabelProps={{ shrink: true }}
              required
            />
            <Grid container spacing={2}>
              <Grid size={6}>
                <TextField
                  fullWidth
                  label="Weight (kg)"
                  name="bodyweight"
                  type="number"
                  inputProps={{ step: '0.1' }}
                  value={formData.bodyweight}
                  onChange={handleInputChange}
                  sx={{ mb: 2 }}
                />
              </Grid>
              <Grid size={6}>
                <TextField
                  fullWidth
                  label="Body Fat (%)"
                  name="body_fat"
                  type="number"
                  inputProps={{ step: '0.1' }}
                  value={formData.body_fat}
                  onChange={handleInputChange}
                  sx={{ mb: 2 }}
                />
              </Grid>
              <Grid size={6}>
                <TextField
                  fullWidth
                  label="Chest (cm)"
                  name="chest"
                  type="number"
                  inputProps={{ step: '0.1' }}
                  value={formData.chest}
                  onChange={handleInputChange}
                  sx={{ mb: 2 }}
                />
              </Grid>
              <Grid size={6}>
                <TextField
                  fullWidth
                  label="Waist (cm)"
                  name="waist"
                  type="number"
                  inputProps={{ step: '0.1' }}
                  value={formData.waist}
                  onChange={handleInputChange}
                  sx={{ mb: 2 }}
                />
              </Grid>
              <Grid size={6}>
                <TextField
                  fullWidth
                  label="Biceps (cm)"
                  name="biceps"
                  type="number"
                  inputProps={{ step: '0.1' }}
                  value={formData.biceps}
                  onChange={handleInputChange}
                  sx={{ mb: 2 }}
                />
              </Grid>
              <Grid size={6}>
                <TextField
                  fullWidth
                  label="Forearm (cm)"
                  name="forearm"
                  type="number"
                  inputProps={{ step: '0.1' }}
                  value={formData.forearm}
                  onChange={handleInputChange}
                  sx={{ mb: 2 }}
                />
              </Grid>
              <Grid size={6}>
                <TextField
                  fullWidth
                  label="Calf (cm)"
                  name="calf"
                  type="number"
                  inputProps={{ step: '0.1' }}
                  value={formData.calf}
                  onChange={handleInputChange}
                  sx={{ mb: 2 }}
                />
              </Grid>
              <Grid size={6}>
                <TextField
                  fullWidth
                  label="Thigh (cm)"
                  name="thigh"
                  type="number"
                  inputProps={{ step: '0.1' }}
                  value={formData.thigh}
                  onChange={handleInputChange}
                  sx={{ mb: 2 }}
                />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained">
              Save Entry
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={() => setSnackbar((s) => ({ ...s, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          onClose={() => setSnackbar((s) => ({ ...s, open: false }))}
          severity={snackbar.severity}
          variant="filled"
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}
