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
import AssignmentIcon from '@mui/icons-material/Assignment';
import FitnessCenterIcon from '@mui/icons-material/FitnessCenter';
import MonitorWeightIcon from '@mui/icons-material/MonitorWeight';
import PhotoCameraIcon from '@mui/icons-material/PhotoCamera';
import PsychologyIcon from '@mui/icons-material/Psychology';
import RestaurantIcon from '@mui/icons-material/Restaurant';
import { toDateStr } from '../utils/date';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const LEVELS = [
  { above: 80, name: 'good', color: 'success' },
  { above: 50, name: 'fair', color: 'warning' },
  { above: -Infinity, name: 'poor', color: 'error' },
];
const levelOf = (score) => LEVELS.find((level) => score > level.above);
const tint = (color) => (theme) => alpha(theme.palette[color].main, 0.4);

const SCORES = ['Sleep', 'Recovery', 'Movement'];

const EVENTS = {
  workout: { Icon: FitnessCenterIcon, color: 'error.main' },
  food: { Icon: RestaurantIcon, color: 'warning.main' },
  measurements: { Icon: MonitorWeightIcon, color: 'success.main' },
  'mental health': { Icon: PsychologyIcon, color: 'secondary.main' },
  photos: { Icon: PhotoCameraIcon, color: 'text.secondary' },
  quests: { Icon: AssignmentIcon, color: 'info.main' },
};

// The size of one day decides, not the screen: narrow days stack their scores
const MEDIUM = '@container (min-width: 88px)';
const WIDE = '@container (min-width: 115px)';
// A big enough day has room for words next to the icons
const ROOMY = '@container (min-width: 120px) and (min-height: 150px)';

const format = (date, options) => date.toLocaleDateString('en-US', options);
const addDays = (date, days) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
const mondayOf = (date) => addDays(date, -((date.getDay() + 6) % 7));

const byDate = (rows, key = 'date') => {
  const map = new Map();
  rows.forEach((row) => map.set(row[key], [...(map.get(row[key]) || []), row]));
  return (date) => map.get(date) || [];
};

/** Everything saved for a day: { steps, scores: {Sleep: 87}, events: {food: '2100 kcal'} } */
const readDays = (data) => {
  const sleep = byDate(data.sleep);
  const activity = byDate(data.activity);
  const sessions = byDate(data.sessions);
  const nutrition = byDate(data.nutrition);
  const measurements = byDate(data.measurements);
  const mentalHealth = byDate(data.mentalHealth);
  const photoDates = new Set(data.photoDates);
  const todos = byDate(data.todos, 'due_date');

  return (date) => {
    const [night] = sleep(date);
    const [moves] = activity(date);
    const [food] = nutrition(date);
    const [body] = measurements(date);
    const workouts = sessions(date);
    const quests = todos(date);
    const open = quests.filter((quest) => !quest.completed).length;
    const events = {
      workout:
        workouts.length > 0 &&
        workouts
          .map((w) => w.session_custom_name || w.day_name || '')
          .filter(Boolean)
          .join(', '),
      food:
        !!food && (food.calories ? `${Math.round(food.calories)} kcal` : ''),
      measurements: !!body && (body.bodyweight ? `${body.bodyweight} kg` : ''),
      quests: quests.length > 0 && (open ? `${open} to do` : 'all done'),
      'mental health': mentalHealth(date).length > 0 && '',
      photos: photoDates.has(date) && '',
    };
    const scores = {
      Sleep: night?.sleep_score,
      Recovery: night?.recovery_index,
      Movement: moves?.movement_index,
    };
    return {
      steps: moves?.steps,
      slept: !!night,
      scores: SCORES.filter((name) => scores[name] != null).map((name) => [
        name,
        Math.round(scores[name]),
      ]),
      events: Object.entries(events).filter(([, text]) => text !== false),
    };
  };
};

/**
 * What happened on every day. Takes the height it is given: the taller and
 * wider a day is, the more of it is written out.
 * A phone starts with one week, so that the day itself is on the screen.
 */
export default function Calendar({ data, activeDate, onSelect }) {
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
    const read = readDays(data);

    const list = [];
    for (let date = first; date <= last; date = addDays(date, 1)) {
      const dateStr = toDateStr(date);
      list.push({
        date,
        dateStr,
        blank: !weekOnly && date.getMonth() !== month,
        ...read(dateStr),
      });
    }
    return list;
  }, [shown, weekOnly, data]);

  const move = (step) =>
    setShown(
      weekOnly
        ? addDays(shown, 7 * step)
        : new Date(shown.getFullYear(), shown.getMonth() + step, 1)
    );

  const describe = ({ date, steps, slept, scores, events }) => {
    const parts = [
      slept && scores[0]?.[0] !== 'Sleep' && 'sleep',
      ...scores.map(
        ([name, score]) =>
          `${name.toLowerCase()} ${score}, ${levelOf(score).name}`
      ),
      steps > 0 && `${steps.toLocaleString('en-US')} steps`,
      ...events.map(([name, text]) => (text ? `${name} ${text}` : name)),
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
          gridTemplateRows: 'auto',
          gridAutoRows: { xs: 'minmax(126px, 1fr)', xl: 'minmax(104px, 1fr)' },
          flexGrow: 1,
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
                containerType: 'size',
                flexDirection: 'column',
                alignItems: 'stretch',
                justifyContent: 'flex-start',
                gap: 0.5,
                p: { xs: 0.25, sm: 0.75 },
                overflow: 'hidden',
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
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'baseline',
                  justifyContent: 'center',
                  [MEDIUM]: { justifyContent: 'space-between' },
                }}
              >
                <Typography
                  variant="body2"
                  color={isToday ? 'primary' : 'text.primary'}
                  fontWeight={isToday ? 'bold' : 'normal'}
                >
                  {day.date.getDate()}
                </Typography>
                {day.steps > 0 && (
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ display: 'none', [MEDIUM]: { display: 'block' } }}
                  >
                    {day.steps.toLocaleString('en-US')}
                  </Typography>
                )}
              </Box>
              <Box
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  [MEDIUM]: { flexDirection: 'row' },
                  gap: 0.25,
                }}
              >
                {day.scores.map(([name, score]) => (
                  <Box
                    key={name}
                    sx={{
                      flex: 1,
                      borderRadius: 1,
                      bgcolor: tint(levelOf(score).color),
                      fontSize: '0.65rem',
                      [WIDE]: { fontSize: '0.75rem', lineHeight: 1.7 },
                      fontWeight: 700,
                      lineHeight: 1.4,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {name[0]} {score}
                  </Box>
                ))}
              </Box>
              <Box
                sx={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'center',
                  gap: 0.25,
                  mt: 'auto',
                  '& svg': { fontSize: 13 },
                  [MEDIUM]: { '& svg': { fontSize: 17 } },
                  [ROOMY]: { justifyContent: 'flex-start', mt: 0.5, gap: 0.5 },
                }}
              >
                {day.events.map(([name, text]) => {
                  const { Icon, color } = EVENTS[name];
                  return (
                    <Box
                      key={name}
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 0.75,
                        minWidth: 0,
                        [ROOMY]: text ? { width: '100%' } : {},
                      }}
                    >
                      <Icon sx={{ color }} />
                      {text && (
                        <Typography
                          variant="caption"
                          noWrap
                          sx={{
                            display: 'none',
                            [ROOMY]: { display: 'block' },
                          }}
                        >
                          {text}
                        </Typography>
                      )}
                    </Box>
                  );
                })}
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
        {SCORES.map((name) => (
          <Typography key={name} component="span" variant="caption">
            <b>{name[0]}</b> {name.toLowerCase()}
          </Typography>
        ))}
        {LEVELS.map(({ name, color }) => (
          <Typography key={name} component="span" variant="caption">
            <Box
              sx={{
                width: 16,
                height: 10,
                borderRadius: 1,
                bgcolor: tint(color),
              }}
            />{' '}
            {name}
          </Typography>
        ))}
        {Object.entries(EVENTS).map(([name, { Icon, color }]) => (
          <Typography key={name} component="span" variant="caption">
            <Icon sx={{ color }} /> {name}
          </Typography>
        ))}
      </Box>
    </>
  );
}
