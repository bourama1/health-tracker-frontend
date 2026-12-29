import { useMemo } from 'react';
import {
  Box,
  FormControl,
  Grid,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { asButton } from '../utils/asButton';
import { addTrendline, calcDomain, formatDateTick } from '../utils/chartUtils';
import {
  colorScale,
  formatMetric,
  hasValue,
  metricsWithData,
} from '../utils/metrics';

const oldestFirst = (a, b) => a.date.localeCompare(b.date);

const toSeries = (rows, metric) =>
  addTrendline(
    [...rows]
      .sort(oldestFirst)
      .filter((row) => hasValue(row[metric.value]))
      .map((row) => ({ date: row.date, value: row[metric.value] }))
  );

const chartable = (metrics, rows) =>
  metricsWithData(metrics, rows).filter((m) => m.kind !== 'clock');

/** One metric over time. Falls back to the first metric that has data. */
export function MetricTrend({
  title,
  selectLabel,
  rows,
  metrics,
  selected,
  onSelect,
}) {
  const options = useMemo(() => chartable(metrics, rows), [metrics, rows]);
  const metric = options.find((m) => m.value === selected) || options[0];
  const data = useMemo(
    () => (metric ? toSeries(rows, metric) : []),
    [rows, metric]
  );

  return (
    <>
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
        <Typography variant="h6">{title}</Typography>
        {metric && (
          <FormControl size="small" sx={{ minWidth: 180 }}>
            <InputLabel id="metric-select-label">{selectLabel}</InputLabel>
            <Select
              labelId="metric-select-label"
              value={metric.value}
              label={selectLabel}
              onChange={(e) => onSelect(e.target.value)}
            >
              {options.map((m) => (
                <MenuItem key={m.value} value={m.value}>
                  {m.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        )}
      </Box>
      <Box sx={{ flex: 1, minHeight: 240, position: 'relative' }}>
        {metric ? (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 10 }}
                tickFormatter={formatDateTick}
                interval="preserveStartEnd"
              />
              <YAxis
                domain={calcDomain(data)}
                tick={{ fontSize: 11 }}
                tickFormatter={(v) => formatMetric(metric, v)}
              />
              <Tooltip
                formatter={(v) => formatMetric(metric, v, { unit: true })}
              />
              <Legend />
              <Line
                type="monotone"
                dataKey="value"
                name={metric.label}
                stroke={metric.color}
                activeDot={{ r: 8 }}
                strokeWidth={2}
                dot={{ r: 3 }}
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
        ) : (
          <Typography color="text.secondary">No data yet.</Typography>
        )}
      </Box>
    </>
  );
}

function MetricCard({ metric, rows, active, onSelect }) {
  const data = useMemo(() => toSeries(rows, metric), [rows, metric]);
  const latest = Number(data[data.length - 1].value);
  // Along the trend line: two single days say little about daily figures
  const delta = data[data.length - 1].trend - data[0].trend;
  const improving = metric.better === 'lower' ? delta < 0 : delta > 0;
  const color =
    !metric.better || delta === 0
      ? 'text.secondary'
      : improving
        ? 'success.main'
        : 'error.main';

  return (
    <Paper
      variant="outlined"
      {...asButton(() => onSelect(metric.value))}
      sx={{
        p: 1.5,
        cursor: 'pointer',
        borderColor: active ? 'primary.main' : 'divider',
        borderWidth: active ? 2 : 1,
        '&:hover': { borderColor: 'primary.light' },
      }}
    >
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'baseline',
          mb: 0.5,
        }}
      >
        <Typography variant="caption" color="text.secondary" noWrap>
          {metric.label}
        </Typography>
        {data.length > 1 && (
          <Typography
            variant="caption"
            color={color}
            sx={{ ml: 1, flexShrink: 0 }}
          >
            {delta > 0 ? '+' : delta < 0 ? '−' : ''}
            {formatMetric({ ...metric, signed: false }, Math.abs(delta))}
          </Typography>
        )}
      </Box>
      <Typography variant="body2" fontWeight="bold" sx={{ mb: 0.5 }}>
        {formatMetric(metric, latest, { unit: true })}
      </Typography>
      <Box sx={{ width: '100%', height: 50, position: 'relative' }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <YAxis domain={calcDomain(data)} hide />
            <Line
              type="monotone"
              dataKey="value"
              stroke={metric.color}
              strokeWidth={1.5}
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="trend"
              stroke="#ff7043"
              strokeWidth={1}
              strokeDasharray="4 2"
              dot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </Box>
    </Paper>
  );
}

/** A small chart per metric that has data. */
export function MetricOverview({ rows, metrics, selected, onSelect }) {
  const shown = chartable(metrics, rows);
  if (!shown.length) return null;
  return (
    <Paper sx={{ p: 2, mt: 3 }}>
      <Typography variant="h6" gutterBottom>
        All Metrics Overview
      </Typography>
      <Grid container spacing={2}>
        {shown.map((metric) => (
          <Grid key={metric.value} size={{ xs: 12, sm: 6, md: 3, lg: 2 }}>
            <MetricCard
              metric={metric}
              rows={rows}
              active={selected === metric.value}
              onSelect={onSelect}
            />
          </Grid>
        ))}
      </Grid>
    </Paper>
  );
}

/** All days, newest first, with a column per metric that has data. */
export function MetricTable({ rows, metrics, onDelete }) {
  const columns = useMemo(
    () =>
      metricsWithData(metrics, rows).map((metric) => ({
        metric,
        color: colorScale(metric, rows),
      })),
    [metrics, rows]
  );
  if (!rows.length) return null;

  // The date stays in view while a wide table scrolls sideways
  const pinned = { position: 'sticky', left: 0, bgcolor: 'background.paper' };
  return (
    <TableContainer
      component={Paper}
      variant="outlined"
      sx={{ mt: 3, maxHeight: 600, flexShrink: 0 }}
    >
      <Table size="small" stickyHeader>
        <TableHead>
          <TableRow>
            <TableCell sx={{ ...pinned, zIndex: 3 }}>Date</TableCell>
            {columns.map(({ metric }) => (
              <TableCell
                key={metric.value}
                align="right"
                sx={{ whiteSpace: 'nowrap' }}
              >
                {metric.short}
              </TableCell>
            ))}
            {onDelete && <TableCell align="right">Actions</TableCell>}
          </TableRow>
        </TableHead>
        <TableBody>
          {[...rows]
            .sort((a, b) => oldestFirst(b, a))
            .map((row) => (
              <TableRow key={row.id} hover>
                <TableCell
                  sx={{
                    ...pinned,
                    zIndex: 1,
                    fontWeight: 'bold',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {row.date}
                </TableCell>
                {columns.map(({ metric, color }) => (
                  <TableCell
                    key={metric.value}
                    align="right"
                    sx={{ color: color(row[metric.value]), fontWeight: 'bold' }}
                  >
                    {formatMetric(metric, row[metric.value])}
                  </TableCell>
                ))}
                {onDelete && (
                  <TableCell align="right">
                    <IconButton
                      size="small"
                      color="error"
                      onClick={() => onDelete(row.id)}
                      aria-label={`Delete ${row.date}`}
                    >
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </TableCell>
                )}
              </TableRow>
            ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
