import { useCallback, useEffect, useState } from 'react';
import { Box, CircularProgress, Paper, Typography } from '@mui/material';
import axios from '../api';
import LoadError from './LoadError';
import { ACTIVITY_METRICS } from '../utils/metrics';
import { MetricOverview, MetricTable, MetricTrend } from './MetricStats';

export default function Activity() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(false);
  const [selected, setSelected] = useState('steps');

  const fetchRows = useCallback(() => {
    setError(false);
    axios
      .get('/api/activity')
      .then((res) => setRows(res.data))
      .catch(() => setError(true));
  }, []);

  useEffect(() => {
    fetchRows();
  }, [fetchRows]);

  if (error) return <LoadError what="activity" onRetry={fetchRows} />;
  if (!rows) return <CircularProgress />;

  return (
    <Box sx={{ height: '100%', overflow: 'auto' }}>
      <Typography variant="h4" gutterBottom>
        Activity
      </Typography>
      {rows.length === 0 ? (
        <Typography color="text.secondary">
          No activity yet. Connect a source on the Connections page.
        </Typography>
      ) : (
        <>
          <Paper
            sx={{ p: 2, display: 'flex', flexDirection: 'column', height: 400 }}
          >
            <MetricTrend
              title="Activity Trends"
              selectLabel="Select Statistic"
              rows={rows}
              metrics={ACTIVITY_METRICS}
              selected={selected}
              onSelect={setSelected}
            />
          </Paper>
          <MetricOverview
            rows={rows}
            metrics={ACTIVITY_METRICS}
            selected={selected}
            onSelect={setSelected}
          />
          <MetricTable rows={rows} metrics={ACTIVITY_METRICS} />
        </>
      )}
    </Box>
  );
}
