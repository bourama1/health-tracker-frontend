import { useMemo, useState } from 'react';
import {
  Box,
  Button,
  ButtonBase,
  IconButton,
  Typography,
  alpha,
  useMediaQuery,
} from '@mui/material';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import FitnessCenterIcon from '@mui/icons-material/FitnessCenter';
import RestaurantIcon from '@mui/icons-material/Restaurant';
import { toDateStr } from '../utils/date';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const SLEEP_LEVELS = [
  { above: 80, name: 'good', color: 'success.main' },
  { above: 50, name: 'fair', color: 'warning.main' },
  { above: -Infinity, name: 'poor', color: 'error.main' },
];
const levelOf = (score) => SLEEP_LEVELS.find((level) => score > level.above);

const format = (date, options) => date.toLocaleDateString('en-US', options);
const addDays = (date, days) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
const mondayOf = (date) => addDays(date, -((date.getDay() + 6) % 7));

// The longer the bar, the better the night: colour is not the only sign
function SleepBar({ score, width }) {
  return (
    <Box
      sx={{
        width,
        height: 6,
        borderRadius: 3,
        bgcolor: 'action.selected',
        overflow: 'hidden',
      }}
    >
      {score != null && (
        <Box
          sx={{
            width: `${score}%`,
            height: '100%',
            bgcolor: levelOf(score).color,
          }}
        />
      )}
    </Box>
  );
}

/**
 * Sleep, workouts and food per day; the rest of a day is shown next to it.
 * A phone starts with one week, so that the day itself is on the screen.
 */
export default function Calendar({
  sleep,
  workouts,
  nutrition,
  activeDate,
  onSelect,
}) {
  const isPhone = useMediaQuery('(max-width:599px)');
  const [wholeMonth, setWholeMonth] = useState(false);
  const [shown, setShown] = useState(() => new Date(activeDate + 'T00:00:00'));
  const weekOnly = isPhone && !wholeMonth;
  const today = toDateStr(new Date());

  const days = useMemo(() => {
    const month = shown.getMonth();
    const first = mondayOf(
      weekOnly ? shown : new Date(shown.getFullYear(), month, 1)
    );
    const last = weekOnly
      ? addDays(first, 6)
      : new Date(shown.getFullYear(), month + 1, 0);
    const sleepByDate = new Map(sleep.map((s) => [s.date, s]));
    const workoutDates = new Set(workouts.map((w) => w.date));
    const foodDates = new Set(nutrition.map((n) => n.date));

    const list = [];
    for (let date = first; date <= last; date = addDays(date, 1)) {
      const dateStr = toDateStr(date);
      list.push({
        date,
        dateStr,
        blank: !weekOnly && date.getMonth() !== month,
        sleep: sleepByDate.get(dateStr),
        workout: workoutDates.has(dateStr),
        food: foodDates.has(dateStr),
      });
    }
    return list;
  }, [shown, weekOnly, sleep, workouts, nutrition]);

  const move = (step) =>
    setShown(
      weekOnly
        ? addDays(shown, 7 * step)
        : new Date(shown.getFullYear(), shown.getMonth() + step, 1)
    );

  const describe = ({ date, sleep: night, workout, food }) => {
    const score = night?.sleep_score;
    const parts = [
      night &&
        (score != null
          ? `sleep ${Math.round(score)}, ${levelOf(score).name}`
          : 'sleep'),
      workout && 'workout',
      food && 'food',
    ].filter(Boolean);
    const day = format(date, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    });
    return parts.length ? `${day}: ${parts.join(', ')}` : day;
  };

  const monthDay = { month: 'short', day: 'numeric' };
  const unit = weekOnly ? 'week' : 'month';
  return (
    <>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          mb: 2,
        }}
      >
        <Typography variant="h6" fontWeight="bold">
          {weekOnly
            ? `${format(days[0].date, monthDay)} – ${format(days[6].date, monthDay)}`
            : format(shown, { month: 'long', year: 'numeric' })}
        </Typography>
        <Box sx={{ whiteSpace: 'nowrap' }}>
          {isPhone && (
            <Button
              size="small"
              onClick={() => {
                if (wholeMonth) setShown(new Date(activeDate + 'T00:00:00'));
                setWholeMonth(!wholeMonth);
              }}
            >
              {wholeMonth ? 'Show week' : 'Show month'}
            </Button>
          )}
          <IconButton
            size="small"
            aria-label={`Previous ${unit}`}
            onClick={() => move(-1)}
          >
            <ChevronLeftIcon />
          </IconButton>
          <IconButton
            size="small"
            aria-label={`Next ${unit}`}
            onClick={() => move(1)}
          >
            <ChevronRightIcon />
          </IconButton>
        </Box>
      </Box>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
          gap: { xs: 0.5, sm: 1 },
          textAlign: 'center',
        }}
      >
        {WEEKDAYS.map((name) => (
          <Typography key={name} variant="caption" color="text.secondary">
            {name}
          </Typography>
        ))}
        {days.map((day) => {
          if (day.blank) return <Box key={day.dateStr} />;
          const isActive = day.dateStr === activeDate;
          const isToday = day.dateStr === today;
          return (
            <ButtonBase
              key={day.dateStr}
              focusRipple
              aria-label={describe(day)}
              aria-pressed={isActive}
              aria-current={isToday ? 'date' : undefined}
              onClick={() => onSelect(day.dateStr)}
              sx={{
                flexDirection: 'column',
                justifyContent: 'flex-start',
                gap: 0.75,
                minHeight: 68,
                py: 0.75,
                border: '2px solid',
                borderColor: isActive ? 'primary.main' : 'transparent',
                borderRadius: 1,
                bgcolor: (theme) =>
                  isActive
                    ? alpha(theme.palette.primary.main, 0.12)
                    : 'action.hover',
                '&:hover, &.Mui-focusVisible': { borderColor: 'primary.light' },
              }}
            >
              <Typography
                variant="body2"
                color={isToday ? 'primary' : 'text.primary'}
                fontWeight={isToday ? 'bold' : 'normal'}
              >
                {day.date.getDate()}
              </Typography>
              {day.sleep && (
                <SleepBar score={day.sleep.sleep_score} width="80%" />
              )}
              <Box
                sx={{
                  display: 'flex',
                  gap: 0.25,
                  mt: 'auto',
                  color: 'text.secondary',
                  '& svg': { fontSize: { xs: 14, sm: 16 } },
                }}
              >
                {day.workout && <FitnessCenterIcon />}
                {day.food && <RestaurantIcon />}
              </Box>
            </ButtonBase>
          );
        })}
      </Box>

      <Box
        sx={{
          mt: 2,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexWrap: 'wrap',
          columnGap: 2,
          rowGap: 0.5,
          color: 'text.secondary',
          '& > *': { display: 'flex', alignItems: 'center', gap: 0.5 },
          '& svg': { fontSize: 16 },
        }}
      >
        {[
          ['good', 90],
          ['fair', 65],
          ['poor', 35],
        ].map(([name, score]) => (
          <Typography key={name} component="span" variant="caption">
            <SleepBar score={score} width={24} /> {name} sleep
          </Typography>
        ))}
        <Typography component="span" variant="caption">
          <FitnessCenterIcon /> workout
        </Typography>
        <Typography component="span" variant="caption">
          <RestaurantIcon /> food
        </Typography>
      </Box>
    </>
  );
}
