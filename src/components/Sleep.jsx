import React, { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Button,
  TextField,
  Typography,
  Paper,
  Grid,
  CircularProgress,
  Alert,
  Snackbar,
  Tooltip,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
} from '@mui/material';
import SyncIcon from '@mui/icons-material/Sync';

import axios from '../api';
import LoadError from './LoadError';
import useSyncSettings from '../utils/useSyncSettings';
import { toDateStr } from '../utils/date';
import AiInsights from './AiInsights';
import { SLEEP_METRICS, minutesToHm, withTotalSleep } from '../utils/metrics';
import { MetricOverview, MetricTable, MetricTrend } from './MetricStats';

// ─── HELPERS ────────────────────────────────────────────────────────────────

const hmToMinutes = (hm) => {
  if (!hm || typeof hm !== 'string' || !hm.includes(':')) return hm;
  const [h, m] = hm.split(':').map(Number);
  if (isNaN(h) || isNaN(m)) return hm;
  return h * 60 + m;
};

// ─── COMPONENT ──────────────────────────────────────────────────────────────

export default function Sleep() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [selectedStat, setSelectedStat] = useState('rhr');
  const [formData, setFormData] = useState({
    date: toDateStr(new Date()),
    bedtime: '',
    wake_time: '',
    rhr: '',
    hrv: '',
    sleep_score: '',
    temp_dev: '',
    deep_sleep_minutes: '',
    rem_sleep_minutes: '',
    light_minutes: '',
    awake_minutes: '',
    restorative_sleep_percentage: '',
    movements: '',
    tosses_and_turns: '',
  });

  const [syncing, setSyncing] = useState(false);
  const [syncingGarmin, setSyncingGarmin] = useState(false);
  const [connected] = useSyncSettings();
  const [syncDays, setSyncDays] = useState(30);
  const [snackbar, setSnackbar] = useState({
    open: false,
    message: '',
    severity: 'success',
  });

  const showSnackbar = (message, severity = 'success') =>
    setSnackbar({ open: true, message, severity });

  const fetchHistory = useCallback(async () => {
    try {
      const response = await axios.get('/api/sleep');
      const sortedData = response.data.sort(
        (a, b) => new Date(a.date) - new Date(b.date)
      );
      setHistory(sortedData.map(withTotalSleep));
      setLoadFailed(false);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching sleep data:', error);
      setLoadFailed(true);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  // ─── HANDLERS ─────────────────────────────────────────────────────────────

  useEffect(() => {
    const existing = history.find((h) => h.date === formData.date);
    if (existing) {
      setFormData((prev) => ({
        ...prev,
        bedtime: existing.bedtime || '',
        wake_time: existing.wake_time || '',
        rhr: existing.rhr || '',
        hrv: existing.hrv || '',
        sleep_score: existing.sleep_score || '',
        temp_dev: existing.temp_dev || '',
        deep_sleep_minutes:
          minutesToHm(existing.deep_sleep_minutes) === '-'
            ? ''
            : minutesToHm(existing.deep_sleep_minutes),
        rem_sleep_minutes:
          minutesToHm(existing.rem_sleep_minutes) === '-'
            ? ''
            : minutesToHm(existing.rem_sleep_minutes),
        light_minutes:
          minutesToHm(existing.light_minutes) === '-'
            ? ''
            : minutesToHm(existing.light_minutes),
        awake_minutes:
          minutesToHm(existing.awake_minutes) === '-'
            ? ''
            : minutesToHm(existing.awake_minutes),
        restorative_sleep_percentage:
          existing.restorative_sleep_percentage || '',
        movements: existing.movements || '',
        tosses_and_turns: existing.tosses_and_turns || '',
      }));
    } else {
      setFormData((prev) => ({
        ...prev,
        bedtime: '',
        wake_time: '',
        rhr: '',
        hrv: '',
        sleep_score: '',
        temp_dev: '',
        deep_sleep_minutes: '',
        rem_sleep_minutes: '',
        light_minutes: '',
        awake_minutes: '',
        restorative_sleep_percentage: '',
        movements: '',
        tosses_and_turns: '',
      }));
    }
  }, [formData.date, history]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const dataToSubmit = {
        ...formData,
        deep_sleep_minutes: hmToMinutes(formData.deep_sleep_minutes),
        rem_sleep_minutes: hmToMinutes(formData.rem_sleep_minutes),
        light_minutes: hmToMinutes(formData.light_minutes),
        awake_minutes: hmToMinutes(formData.awake_minutes),
      };
      await axios.post('/api/sleep', dataToSubmit);
      fetchHistory();
      setFormData({
        ...formData,
        bedtime: '',
        wake_time: '',
        rhr: '',
        hrv: '',
        sleep_score: '',
        temp_dev: '',
        deep_sleep_minutes: '',
        rem_sleep_minutes: '',
        light_minutes: '',
        awake_minutes: '',
      });
      showSnackbar('Sleep entry saved!');
    } catch (error) {
      showSnackbar('Failed to save sleep data', 'error');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this entry?')) return;
    try {
      await axios.delete(`/api/sleep/${id}`);
      fetchHistory();
      showSnackbar('Entry deleted');
    } catch (error) {
      showSnackbar('Failed to delete entry', 'error');
    }
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleGoogleFitSync = async () => {
    setSyncing(true);
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const response = await axios.post(
        `/api/fit/sync-sleep?days=${syncDays}&tz=${encodeURIComponent(tz)}`
      );
      showSnackbar(response.data.message, 'success');
      fetchHistory();
    } catch (err) {
      const msg = err.response?.data?.error || 'Sync failed. Please try again.';
      if (err.response?.status === 401) {
        showSnackbar('Google session expired. Please log in again.', 'warning');
      } else {
        showSnackbar(msg, 'error');
      }
    } finally {
      setSyncing(false);
    }
  };

  const handleGarminSync = async () => {
    setSyncingGarmin(true);
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const { data } = await axios.post(
        `/api/garmin/sync?days=${syncDays}&tz=${encodeURIComponent(tz)}`
      );
      showSnackbar(data.message, data.failed.length ? 'warning' : 'success');
      fetchHistory();
    } catch (err) {
      const msg = err.response?.data?.error || 'Sync failed. Please try again.';
      showSnackbar(msg, 'error');
    } finally {
      setSyncingGarmin(false);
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
          pt: 1, // room for the field label
          flexShrink: 0,
        }}
      >
        <Typography variant="h4">Sleep Analysis</Typography>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {(connected?.google_fit || connected?.garmin) && (
            <FormControl size="small" sx={{ minWidth: 110 }}>
              <InputLabel id="sync-days-label">Sync period</InputLabel>
              <Select
                labelId="sync-days-label"
                value={syncDays}
                label="Sync period"
                onChange={(e) => setSyncDays(e.target.value)}
                disabled={syncing}
              >
                <MenuItem value={7}>Last 7 days</MenuItem>
                <MenuItem value={30}>Last 30 days</MenuItem>
                <MenuItem value={60}>Last 60 days</MenuItem>
                <MenuItem value={90}>Last 90 days</MenuItem>
              </Select>
            </FormControl>
          )}

          {connected?.google_fit && (
            <Tooltip title="Sync with Google Fit">
              <span>
                <Button
                  variant="outlined"
                  startIcon={
                    syncing ? <CircularProgress size={16} /> : <SyncIcon />
                  }
                  onClick={handleGoogleFitSync}
                  disabled={syncing || syncingGarmin}
                  sx={{ whiteSpace: 'nowrap' }}
                >
                  {syncing ? 'Syncing…' : 'Sync Google Fit'}
                </Button>
              </span>
            </Tooltip>
          )}

          {connected?.garmin && (
            <Tooltip title="Sync with Garmin">
              <span>
                <Button
                  variant="outlined"
                  color="secondary"
                  startIcon={
                    syncingGarmin ? (
                      <CircularProgress size={16} />
                    ) : (
                      <SyncIcon />
                    )
                  }
                  onClick={handleGarminSync}
                  disabled={syncing || syncingGarmin}
                  sx={{ whiteSpace: 'nowrap' }}
                >
                  {syncingGarmin ? 'Syncing…' : 'Sync Garmin'}
                </Button>
              </span>
            </Tooltip>
          )}
        </Box>
      </Box>

      {loadFailed && <LoadError what="sleep" onRetry={fetchHistory} />}

      {/* ── Top row: form left, chart right, same height ── */}
      <Grid container spacing={3} sx={{ alignItems: 'stretch' }}>
        <Grid size={{ xs: 12, md: 4 }} sx={{ display: 'flex' }}>
          <Paper
            sx={{
              p: 2,
              display: 'flex',
              flexDirection: 'column',
              width: '100%',
            }}
          >
            <Typography variant="h6" gutterBottom>
              Add Sleep Entry
            </Typography>
            <form
              onSubmit={handleSubmit}
              style={{ display: 'flex', flexDirection: 'column', flex: 1 }}
            >
              <TextField
                fullWidth
                label="Date"
                type="date"
                name="date"
                value={formData.date}
                onChange={handleChange}
                sx={{ mb: 2 }}
                InputLabelProps={{ shrink: true }}
                required
              />
              <Grid container spacing={2}>
                <Grid size={6}>
                  <TextField
                    fullWidth
                    label="Bedtime"
                    type="time"
                    name="bedtime"
                    value={formData.bedtime}
                    onChange={handleChange}
                    sx={{ mb: 2 }}
                    InputLabelProps={{ shrink: true }}
                  />
                </Grid>
                <Grid size={6}>
                  <TextField
                    fullWidth
                    label="Wake Time"
                    type="time"
                    name="wake_time"
                    value={formData.wake_time}
                    onChange={handleChange}
                    sx={{ mb: 2 }}
                    InputLabelProps={{ shrink: true }}
                  />
                </Grid>
                <Grid size={6}>
                  <TextField
                    fullWidth
                    label="RHR (bpm)"
                    name="rhr"
                    type="number"
                    value={formData.rhr}
                    onChange={handleChange}
                    sx={{ mb: 2 }}
                  />
                </Grid>
                <Grid size={6}>
                  <TextField
                    fullWidth
                    label="HRV (ms)"
                    name="hrv"
                    type="number"
                    value={formData.hrv}
                    onChange={handleChange}
                    sx={{ mb: 2 }}
                  />
                </Grid>
                <Grid size={6}>
                  <TextField
                    fullWidth
                    label="Sleep Score"
                    name="sleep_score"
                    type="number"
                    value={formData.sleep_score}
                    onChange={handleChange}
                    sx={{ mb: 2 }}
                  />
                </Grid>
                <Grid size={6}>
                  <TextField
                    fullWidth
                    label="Temp Dev (°C)"
                    name="temp_dev"
                    type="number"
                    inputProps={{ step: '0.01' }}
                    value={formData.temp_dev}
                    onChange={handleChange}
                    sx={{ mb: 2 }}
                  />
                </Grid>
                <Grid size={6}>
                  <TextField
                    fullWidth
                    label="Deep (h:mm)"
                    name="deep_sleep_minutes"
                    placeholder="1:30"
                    value={formData.deep_sleep_minutes}
                    onChange={handleChange}
                    sx={{ mb: 2 }}
                  />
                </Grid>
                <Grid size={6}>
                  <TextField
                    fullWidth
                    label="REM (h:mm)"
                    name="rem_sleep_minutes"
                    placeholder="1:15"
                    value={formData.rem_sleep_minutes}
                    onChange={handleChange}
                    sx={{ mb: 2 }}
                  />
                </Grid>
                <Grid size={6}>
                  <TextField
                    fullWidth
                    label="Light (h:mm)"
                    name="light_minutes"
                    placeholder="4:30"
                    value={formData.light_minutes}
                    onChange={handleChange}
                    sx={{ mb: 2 }}
                  />
                </Grid>
                <Grid size={6}>
                  <TextField
                    fullWidth
                    label="Awake (h:mm)"
                    name="awake_minutes"
                    placeholder="0:45"
                    value={formData.awake_minutes}
                    onChange={handleChange}
                    sx={{ mb: 2 }}
                  />
                </Grid>
                <Grid size={4}>
                  <TextField
                    fullWidth
                    label="Restorative %"
                    name="restorative_sleep_percentage"
                    type="number"
                    value={formData.restorative_sleep_percentage}
                    onChange={handleChange}
                    sx={{ mb: 2 }}
                  />
                </Grid>
                <Grid size={4}>
                  <TextField
                    fullWidth
                    label="Movements"
                    name="movements"
                    type="number"
                    value={formData.movements}
                    onChange={handleChange}
                    sx={{ mb: 2 }}
                  />
                </Grid>
                <Grid size={4}>
                  <TextField
                    fullWidth
                    label="Toss & Turn"
                    name="tosses_and_turns"
                    type="number"
                    value={formData.tosses_and_turns}
                    onChange={handleChange}
                    sx={{ mb: 2 }}
                  />
                </Grid>
              </Grid>
              <Box sx={{ mt: 'auto' }}>
                <Button
                  variant="contained"
                  type="submit"
                  fullWidth
                  color="primary"
                >
                  Save Entry
                </Button>
              </Box>
            </form>
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, md: 8 }} sx={{ display: 'flex' }}>
          <Paper
            sx={{
              p: 2,
              display: 'flex',
              flexDirection: 'column',
              width: '100%',
            }}
          >
            <MetricTrend
              title="Sleep Trends"
              selectLabel="Select Statistic"
              rows={history}
              metrics={SLEEP_METRICS}
              selected={selectedStat}
              onSelect={setSelectedStat}
            />
            <AiInsights data={history.slice(-14)} contextType="sleep" />
          </Paper>
        </Grid>
      </Grid>

      <MetricOverview
        rows={history}
        metrics={SLEEP_METRICS}
        selected={selectedStat}
        onSelect={setSelectedStat}
      />
      <MetricTable
        rows={history}
        metrics={SLEEP_METRICS}
        onDelete={handleDelete}
      />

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
