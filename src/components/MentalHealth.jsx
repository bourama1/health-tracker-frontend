import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Box,
  Typography,
  Paper,
  Grid,
  TextField,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  CircularProgress,
  Alert,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Snackbar,
  ToggleButtonGroup,
  ToggleButton,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import axios from '../api';
import LoadError from './LoadError';
import { toDateStr } from '../utils/date';
import { formatDateTick } from '../utils/chartUtils';

const metrics = [
  {
    key: 'energy',
    label: 'Energy',
    lowDesc: 'Lethargic, unmotivated, disinterested',
    balancedDesc: 'Bright, focused, consistent',
    highDesc: 'Irrational, inefficient, distracted',
  },
  {
    key: 'mood',
    label: 'Mood',
    lowDesc: 'Depressed, irritable, at risk of harmful behaviors',
    balancedDesc: 'Happy, content, stable',
    highDesc: 'Inflated, obsessive, avoidant of difficult situations',
  },
  {
    key: 'composure',
    label: 'Composure',
    lowDesc: 'Anxious, hyper-reactive, self-doubting',
    balancedDesc: 'Stable, responsive, able to solve problems',
    highDesc: 'Careless, lacking empathy, alienating',
  },
  {
    key: 'physicality',
    label: 'Physicality',
    lowDesc: 'Tired, tense, slow',
    balancedDesc: 'Relaxed, energized, moving',
    highDesc: 'Physically stressed, too narrowly focused, at risk of burnout',
  },
  {
    key: 'connectivity',
    label: 'Connectivity',
    lowDesc: 'Negative, awkward, pessimistic, lonely',
    balancedDesc: 'Sociable, affectionate, community-focused',
    highDesc: 'Over-extended, delusional, codependent',
  },
];

const valueLabel = (val) => {
  if (val === -1) return 'Low';
  if (val === 1) return 'High';
  return 'Balanced';
};

const metricColors = {
  energy: '#ff7300',
  mood: '#8884d8',
  composure: '#82ca9d',
  physicality: '#1976d2',
  connectivity: '#e91e63',
};

const helmPrompts = [
  {
    key: 'prompt1',
    question:
      "How are you feeling? Why do you think that is? If you don't know, make two guesses.",
  },
  {
    key: 'prompt2',
    question:
      'What are you thinking about? Write at least three sentences about a current problem, a new idea, or what you are currently grateful for.',
  },
  {
    key: 'prompt3',
    question:
      'What action steps can you take now? Where are you going next and what will you be doing before your next journal entry?',
  },
];

export default function MentalHealth() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [journalFailed, setJournalFailed] = useState(false);
  const [selectedMetric, setSelectedMetric] = useState('energy');
  const [formData, setFormData] = useState({
    date: toDateStr(new Date()),
    energy: '',
    mood: '',
    composure: '',
    physicality: '',
    connectivity: '',
    notes: '',
    prompt1: '',
    prompt2: '',
    prompt3: '',
  });

  const [journalEntries, setJournalEntries] = useState([]);
  const [journalLoading, setJournalLoading] = useState(false);

  const [snackbar, setSnackbar] = useState({
    open: false,
    message: '',
    severity: 'success',
  });

  const showSnackbar = (message, severity = 'success') =>
    setSnackbar({ open: true, message, severity });

  const fetchEntries = useCallback(async () => {
    try {
      const response = await axios.get('/api/mental-health');
      setEntries(response.data);
      setLoadFailed(false);
      setLoading(false);
    } catch (err) {
      console.error('Error fetching mental health entries:', err);
      setLoadFailed(true);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEntries();
  }, [fetchEntries]);

  const fetchJournalEntries = useCallback(async () => {
    setJournalLoading(true);
    try {
      const response = await axios.get('/api/mental-health/journal');
      setJournalEntries(response.data);
      setJournalFailed(false);
    } catch (err) {
      console.error('Error fetching journal entries:', err);
      setJournalFailed(true);
    } finally {
      setJournalLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchJournalEntries();
  }, [fetchJournalEntries]);

  useEffect(() => {
    const fetchCheckin = async () => {
      try {
        const response = await axios.get(
          `/api/mental-health/checkin/${formData.date}`
        );
        const { mental, journal } = response.data;
        if (mental) {
          setFormData((prev) => ({
            ...prev,
            energy: mental.energy ?? '',
            mood: mental.mood ?? '',
            composure: mental.composure ?? '',
            physicality: mental.physicality ?? '',
            connectivity: mental.connectivity ?? '',
            notes: mental.notes ?? '',
          }));
        } else {
          setFormData((prev) => ({
            ...prev,
            energy: '',
            mood: '',
            composure: '',
            physicality: '',
            connectivity: '',
            notes: '',
          }));
        }
        if (journal) {
          setFormData((prev) => ({
            ...prev,
            prompt1: journal.prompt1 ?? '',
            prompt2: journal.prompt2 ?? '',
            prompt3: journal.prompt3 ?? '',
          }));
        } else {
          setFormData((prev) => ({
            ...prev,
            prompt1: '',
            prompt2: '',
            prompt3: '',
          }));
        }
      } catch {
        // 404 or error = no entry for this date, reset all
        setFormData((prev) => ({
          ...prev,
          energy: '',
          mood: '',
          composure: '',
          physicality: '',
          connectivity: '',
          notes: '',
          prompt1: '',
          prompt2: '',
          prompt3: '',
        }));
      }
    };
    fetchCheckin();
  }, [formData.date]);

  const handleToggleChange = (metric) => (_, newValue) => {
    if (newValue !== null) {
      setFormData((prev) => ({ ...prev, [metric]: newValue }));
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handlePromptChange = (key) => (e) => {
    setFormData((prev) => ({ ...prev, [key]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.post('/api/mental-health/checkin', formData);
      fetchEntries();
      fetchJournalEntries();
      showSnackbar('Check-in saved!');
    } catch (err) {
      console.error('Error saving check-in:', err);
      showSnackbar('Failed to save check-in', 'error');
    }
  };

  const chartData = useMemo(() => {
    const data = entries
      .slice()
      .reverse()
      .map((e) => ({
        date: e.date,
        value: e[selectedMetric],
      }))
      .filter(
        (d) => d.value !== null && d.value !== undefined && d.value !== ''
      );
    return data;
  }, [entries, selectedMetric]);

  const yDomain = [-1, 1];

  const renderMetricToggle = (metric) => (
    <Box key={metric.key} sx={{ mb: 2 }}>
      <Typography variant="subtitle2" gutterBottom>
        {metric.label}
      </Typography>
      <ToggleButtonGroup
        value={formData[metric.key]}
        exclusive
        onChange={handleToggleChange(metric.key)}
        size="small"
        fullWidth
        color="primary"
      >
        <ToggleButton
          value={-1}
          sx={{
            flex: 1,
            '&.Mui-selected': {
              bgcolor: 'error.main',
              color: '#fff',
              '&:hover': { bgcolor: 'error.dark' },
            },
          }}
        >
          Low
        </ToggleButton>
        <ToggleButton
          value={0}
          sx={{
            flex: 1,
            '&.Mui-selected': {
              bgcolor: 'success.main',
              color: '#fff',
              '&:hover': { bgcolor: 'success.dark' },
            },
          }}
        >
          Balanced
        </ToggleButton>
        <ToggleButton
          value={1}
          sx={{
            flex: 1,
            '&.Mui-selected': {
              bgcolor: 'warning.main',
              color: '#fff',
              '&:hover': { bgcolor: 'warning.dark' },
            },
          }}
        >
          High
        </ToggleButton>
      </ToggleButtonGroup>
    </Box>
  );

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
      <Typography variant="h4" gutterBottom>
        Mental Health
      </Typography>

      {loadFailed && (
        <LoadError what="mental health data" onRetry={fetchEntries} />
      )}

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 4 }}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>
              Daily Check-In
            </Typography>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ fontStyle: 'italic', mb: 2 }}
            >
              "Track your experiences, goals, blessings, and overall progress."
            </Typography>
            <form onSubmit={handleSubmit}>
              <TextField
                fullWidth
                label="Date"
                name="date"
                type="date"
                value={formData.date}
                onChange={handleInputChange}
                sx={{ mb: 2 }}
                InputLabelProps={{ shrink: true }}
                required
              />
              {metrics.map(renderMetricToggle)}
              <TextField
                fullWidth
                label="Notes"
                name="notes"
                multiline
                rows={2}
                value={formData.notes}
                onChange={handleInputChange}
                sx={{ mb: 2 }}
              />
              {helmPrompts.map((p) => (
                <TextField
                  key={p.key}
                  fullWidth
                  label={p.question}
                  multiline
                  rows={2}
                  value={formData[p.key]}
                  onChange={handlePromptChange(p.key)}
                  name={p.key}
                  sx={{ mb: 2 }}
                />
              ))}
              <Button
                type="submit"
                variant="contained"
                fullWidth
                color="primary"
              >
                Save Check-In
              </Button>
            </form>
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, md: 8 }}>
          <Paper sx={{ p: 2, mb: 3 }}>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                mb: 2,
                flexWrap: 'wrap',
                gap: 1,
              }}
            >
              <Typography variant="h6">Progress Chart</Typography>
              <FormControl size="small" sx={{ minWidth: 180 }}>
                <InputLabel id="metric-select-label">Metric</InputLabel>
                <Select
                  labelId="metric-select-label"
                  value={selectedMetric}
                  label="Metric"
                  onChange={(e) => setSelectedMetric(e.target.value)}
                >
                  {metrics.map((m) => (
                    <MenuItem key={m.key} value={m.key}>
                      {m.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Box>
            <Box sx={{ height: 'max(200px, 30vh)', position: 'relative' }}>
              {chartData.length > 1 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 10 }}
                      tickFormatter={formatDateTick}
                      interval="preserveStartEnd"
                    />
                    <YAxis
                      domain={yDomain}
                      tick={{ fontSize: 11 }}
                      ticks={[-1, 0, 1]}
                      tickFormatter={(v) => valueLabel(v)}
                    />
                    <Tooltip
                      formatter={(v) => [
                        valueLabel(v),
                        metrics.find((m) => m.key === selectedMetric)?.label,
                      ]}
                      labelFormatter={(l) => `Date: ${l}`}
                    />
                    <Legend />
                    <Line
                      type="monotone"
                      dataKey="value"
                      name={
                        metrics.find((m) => m.key === selectedMetric)?.label
                      }
                      stroke={metricColors[selectedMetric] || '#1976d2'}
                      activeDot={{ r: 8 }}
                      dot={{ r: 3 }}
                      strokeWidth={2}
                      connectNulls
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <Box
                  sx={{
                    height: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Typography color="text.secondary">
                    {chartData.length === 1
                      ? 'Need at least 2 entries to show a chart'
                      : 'No data yet. Start tracking!'}
                  </Typography>
                </Box>
              )}
            </Box>
          </Paper>

          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>
              Journal History
            </Typography>
            {journalLoading ? (
              <CircularProgress />
            ) : journalFailed ? (
              <LoadError what="journal" onRetry={fetchJournalEntries} />
            ) : journalEntries.length === 0 ? (
              <Typography color="text.secondary">
                No journal entries yet.
              </Typography>
            ) : (
              journalEntries.map((entry) => (
                <Accordion key={entry.id}>
                  <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                    <Typography fontWeight="bold">{entry.date}</Typography>
                  </AccordionSummary>
                  <AccordionDetails>
                    {helmPrompts.map((p) => (
                      <Box key={p.key} sx={{ mb: 2 }}>
                        <Typography variant="caption" color="text.secondary">
                          {p.question}
                        </Typography>
                        <Typography
                          variant="body2"
                          sx={{ whiteSpace: 'pre-wrap' }}
                        >
                          {entry[p.key] || '(empty)'}
                        </Typography>
                      </Box>
                    ))}
                  </AccordionDetails>
                </Accordion>
              ))
            )}
          </Paper>

          <Paper sx={{ p: 2, mt: 3 }}>
            <Typography variant="h6" gutterBottom>
              Metric Descriptions
            </Typography>
            <Grid container spacing={2}>
              {metrics.map((m) => (
                <Grid key={m.key} size={{ xs: 12, sm: 6, md: 4 }}>
                  <Paper variant="outlined" sx={{ p: 1.5 }}>
                    <Typography variant="subtitle2" gutterBottom>
                      {m.label}
                    </Typography>
                    <Typography
                      variant="caption"
                      display="block"
                      sx={{ mb: 0.5 }}
                    >
                      <b>Low:</b> {m.lowDesc}
                    </Typography>
                    <Typography
                      variant="caption"
                      display="block"
                      sx={{ mb: 0.5 }}
                    >
                      <b>Balanced:</b> {m.balancedDesc}
                    </Typography>
                    <Typography variant="caption" display="block">
                      <b>High:</b> {m.highDesc}
                    </Typography>
                  </Paper>
                </Grid>
              ))}
            </Grid>
          </Paper>
        </Grid>
      </Grid>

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
