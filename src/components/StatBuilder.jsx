import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Box,
  Typography,
  Card,
  Paper,
  Button,
  IconButton,
  LinearProgress,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Snackbar,
  Alert,
  useTheme,
  alpha,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import CasinoIcon from '@mui/icons-material/Casino';
import AcUnitIcon from '@mui/icons-material/AcUnit';
import CheckIcon from '@mui/icons-material/Check';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import TodayIcon from '@mui/icons-material/Today';
import axios from '../api';
import { ask } from './Notices';
import { asButton } from '../utils/asButton';
import { formatDateTick } from '../utils/chartUtils';
import LoadError from './LoadError';
import { toDateStr } from '../utils/date';

const STAT_CONFIG = [
  { key: 'strength', label: 'Strength', color: '#e53935', icon: '💪' },
  { key: 'dexterity', label: 'Dexterity', color: '#43a047', icon: '⚡' },
  { key: 'constitution', label: 'Constitution', color: '#fb8c00', icon: '🛡️' },
  { key: 'intelligence', label: 'Intelligence', color: '#1e88e5', icon: '🧠' },
  { key: 'wisdom', label: 'Wisdom', color: '#8e24aa', icon: '👁️' },
  { key: 'charisma', label: 'Charisma', color: '#ec407a', icon: '⭐' },
];

const FREEZE_COLOR = '#4fc3f7';

const startOfMonth = (d) => new Date(d.getFullYear(), d.getMonth(), 1);

export default function StatBuilder() {
  const theme = useTheme();
  const [profile, setProfile] = useState(null);
  const [stats, setStats] = useState([]);
  const [skills, setSkills] = useState([]);
  const [unlocks, setUnlocks] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dataFailed, setDataFailed] = useState(false);
  const [logsFailed, setLogsFailed] = useState(false);
  const [snackbar, setSnackbar] = useState({
    open: false,
    message: '',
    severity: 'success',
  });

  const todayStr = useMemo(() => toDateStr(new Date()), []);
  const [currentMonth, setCurrentMonth] = useState(() =>
    startOfMonth(new Date())
  );
  const [selectedDate, setSelectedDate] = useState(todayStr);

  const [skillDialog, setSkillDialog] = useState({ open: false, edit: null });
  const [skillForm, setSkillForm] = useState({
    stat_name: 'strength',
    name: '',
    difficulty: 1,
  });

  const [unlockDialog, setUnlockDialog] = useState(false);
  const [unlockForm, setUnlockForm] = useState({
    xp_threshold: 150,
    reward_text: '',
  });

  const showSnackbar = (message, severity = 'success') =>
    setSnackbar({ open: true, message, severity });

  const fetchData = useCallback(async () => {
    try {
      const dataRes = await axios.get('/api/stat-builder/data', {
        params: { today: toDateStr(new Date()) },
      });
      setProfile(dataRes.data.profile);
      setStats(dataRes.data.stats);
      setSkills(
        (dataRes.data.skills || []).sort((a, b) => a.difficulty - b.difficulty)
      );
      setUnlocks(dataRes.data.unlocks);
      setDataFailed(false);
    } catch (err) {
      console.error('StatBuilder fetch error:', err);
      setDataFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  const monthRange = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const lastDay = new Date(year, month + 1, 0).getDate();
    return {
      from: toDateStr(new Date(year, month, 1)),
      to: toDateStr(new Date(year, month, lastDay)),
    };
  }, [currentMonth]);

  const fetchLogs = useCallback(async () => {
    try {
      const res = await axios.get(
        `/api/stat-builder/logs?from=${monthRange.from}&to=${monthRange.to}`
      );
      setLogs(res.data || []);
      setLogsFailed(false);
    } catch {
      setLogsFailed(true);
    }
  }, [monthRange]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const refreshAfterAction = () => Promise.all([fetchData(), fetchLogs()]);

  const statMap = {};
  stats.forEach((s) => {
    statMap[s.stat_name] = s;
  });

  const skillsByStat = {};
  STAT_CONFIG.forEach((sc) => {
    skillsByStat[sc.key] = [];
  });
  skills.forEach((sk) => {
    if (skillsByStat[sk.stat_name]) skillsByStat[sk.stat_name].push(sk);
  });

  const logMap = {};
  logs.forEach((l) => {
    if (!logMap[l.skill_id]) logMap[l.skill_id] = {};
    logMap[l.skill_id][l.date] = l;
  });

  const isLogged = (skillId, date) => {
    const entry = logMap[skillId]?.[date];
    return entry ? entry.completed === 1 : false;
  };

  const isFrozen = (skillId, date) => {
    const entry = logMap[skillId]?.[date];
    return entry ? entry.frozen === 1 : false;
  };

  const handleToggle = async (skillId, date) => {
    try {
      const res = await axios.post('/api/stat-builder/log', {
        skill_id: skillId,
        date,
      });
      setProfile(res.data.profile);
      if (res.data.leveledUp) showSnackbar('Level Up!', 'success');
      fetchLogs();
      fetchData();
    } catch (err) {
      showSnackbar('Failed to toggle log', 'error');
    }
  };

  const handleToggleFreeze = async (skillId, date) => {
    try {
      const res = await axios.post('/api/stat-builder/freeze', {
        skill_id: skillId,
        date,
      });
      showSnackbar(res.data.message);
      refreshAfterAction();
    } catch (err) {
      showSnackbar(
        err.response?.data?.error || 'Failed to toggle freeze',
        'error'
      );
    }
  };

  const handleSaveSkill = async () => {
    try {
      if (skillDialog.edit) {
        await axios.put(
          `/api/stat-builder/skills/${skillDialog.edit.id}`,
          skillForm
        );
      } else {
        await axios.post('/api/stat-builder/skills', skillForm);
      }
      setSkillDialog({ open: false, edit: null });
      setSkillForm({ stat_name: 'strength', name: '', difficulty: 1 });
      fetchData();
      showSnackbar(skillDialog.edit ? 'Skill updated' : 'Skill created');
    } catch (err) {
      console.error(
        'Save skill error:',
        err.response?.data || err.message,
        err
      );
      showSnackbar(
        `Failed to save skill: ${err.response?.data?.error || err.message}`,
        'error'
      );
    }
  };

  const handleDeleteSkill = async (id) => {
    if (!(await ask('Delete this skill?'))) return;
    try {
      await axios.delete(`/api/stat-builder/skills/${id}`);
      fetchData();
      showSnackbar('Skill deleted');
    } catch (err) {
      showSnackbar('Failed to delete skill', 'error');
    }
  };

  const handleSaveUnlock = async () => {
    try {
      await axios.put('/api/stat-builder/unlock', unlockForm);
      setUnlockDialog(false);
      fetchData();
      showSnackbar('Unlock reward saved');
    } catch (err) {
      showSnackbar('Failed to save unlock', 'error');
    }
  };

  const xpForLevel = (lvl) => {
    if (lvl <= 1) return 0;
    let total = 0,
      inc = 150;
    for (let i = 2; i <= lvl; i++) {
      total += inc;
      inc = Math.floor(inc * 1.4);
    }
    return total;
  };
  const xpForNext = profile ? xpForLevel((profile.level || 1) + 1) : 150;
  const currentXp = profile?.total_xp || 0;
  const xpProgress = Math.min(100, (currentXp / xpForNext) * 100);

  const calendarDays = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDayRaw = new Date(year, month, 1).getDay(); // 0=Sun..6=Sat
    const firstDay = (firstDayRaw + 6) % 7; // 0=Mon..6=Sun
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const days = [];
    for (let i = 0; i < firstDay; i++) days.push(null);
    for (let i = 1; i <= daysInMonth; i++) {
      const dateStr = toDateStr(new Date(year, month, i));
      const dayLogs = logs.filter((l) => l.date === dateStr);
      const completedLogs = dayLogs.filter((l) => l.completed === 1);
      const completedCount = completedLogs.length;
      const frozenCount = dayLogs.filter((l) => l.frozen === 1).length;

      const statPoints = {};
      STAT_CONFIG.forEach((sc) => {
        statPoints[sc.key] = 0;
      });
      let totalPoints = 0;
      completedLogs.forEach((l) => {
        const pts = l.difficulty || 1;
        if (statPoints[l.stat_name] !== undefined) {
          statPoints[l.stat_name] += pts;
        }
        totalPoints += pts;
      });

      days.push({
        day: i,
        dateStr,
        completedCount,
        frozenCount,
        statPoints,
        totalPoints,
      });
    }
    return days;
  }, [currentMonth, logs]);

  const changeMonth = (offset) => {
    const d = new Date(currentMonth);
    d.setMonth(d.getMonth() + offset);
    setCurrentMonth(startOfMonth(d));
  };

  const shiftSelectedDay = (delta) => {
    const d = new Date(`${selectedDate}T00:00:00`);
    d.setDate(d.getDate() + delta);
    const newDateStr = toDateStr(d);
    setSelectedDate(newDateStr);
    const newMonth = startOfMonth(d);
    if (newMonth.getTime() !== currentMonth.getTime())
      setCurrentMonth(newMonth);
  };

  const selectedDateLabel = useMemo(() => {
    const d = new Date(`${selectedDate}T00:00:00`);
    return d.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    });
  }, [selectedDate]);

  if (loading)
    return (
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          height: '100%',
        }}
      >
        <LinearProgress sx={{ width: 200 }} />
      </Box>
    );

  return (
    <Box
      sx={{
        height: '100%',
        // On a phone the whole page scrolls, on a wide screen its parts do
        display: { xs: 'block', md: 'flex' },
        flexDirection: 'column',
        overflow: { xs: 'auto', md: 'hidden' },
        p: 2,
      }}
    >
      {(dataFailed || logsFailed) && (
        <LoadError what="Stat Builder" onRetry={refreshAfterAction} />
      )}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 1.5 }}>
        <CasinoIcon sx={{ fontSize: 32, color: '#ffd700' }} />
        <Typography variant="h5" fontWeight="bold" sx={{ mr: 'auto' }}>
          Stat Builder
        </Typography>
        <Box sx={{ textAlign: 'right' }}>
          <Typography variant="body2" fontWeight="bold">
            Level {profile?.level || 1}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {currentXp} / {xpForNext} XP
          </Typography>
        </Box>
      </Box>
      <LinearProgress
        variant="determinate"
        value={xpProgress}
        sx={{
          height: 8,
          borderRadius: 4,
          mb: 1,
          '& .MuiLinearProgress-bar': {
            background: 'linear-gradient(90deg, #ffd700, #ff6b35)',
          },
        }}
      />
      {unlocks[0]?.reward_text && (
        <Box
          sx={{
            mb: 1.5,
            px: 1.5,
            py: 0.5,
            borderRadius: 1,
            backgroundColor: 'rgba(255,215,0,0.12)',
            border: '1px solid rgba(255,215,0,0.3)',
            textAlign: 'center',
          }}
        >
          <Typography
            variant="body2"
            sx={{ color: '#b8860b', fontWeight: 'bold' }}
          >
            {unlocks[0].reward_text}
          </Typography>
        </Box>
      )}

      <Box
        sx={{
          flex: 1,
          display: 'flex',
          flexDirection: { xs: 'column', md: 'row' },
          gap: 1.5,
          mb: 1.5,
          minHeight: 0,
          overflow: { xs: 'visible', md: 'hidden' },
        }}
      >
        {/* Calendar */}
        <Paper
          sx={{
            width: { xs: '100%', md: '50%' },
            flexShrink: 0,
            p: 2,
            display: 'flex',
            flexDirection: 'column',
            borderRadius: 2,
          }}
        >
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              mb: 1.5,
            }}
          >
            <Typography variant="h6" fontWeight="bold">
              {currentMonth.toLocaleDateString('en-US', {
                month: 'long',
                year: 'numeric',
              })}
            </Typography>
            <Box>
              <IconButton
                aria-label="Previous month"
                size="small"
                onClick={() => changeMonth(-1)}
              >
                <ChevronLeftIcon fontSize="small" />
              </IconButton>
              <IconButton
                aria-label="Next month"
                size="small"
                onClick={() => changeMonth(1)}
              >
                <ChevronRightIcon fontSize="small" />
              </IconButton>
            </Box>
          </Box>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, 1fr)',
              gridTemplateRows: 'auto',
              gridAutoRows: '1fr',
              flexGrow: 1,
              gap: 0.8,
              textAlign: 'center',
            }}
          >
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d, i) => (
              <Typography
                key={i}
                variant="caption"
                color="text.secondary"
                sx={{ fontSize: '0.75rem', fontWeight: 'bold' }}
              >
                {d}
              </Typography>
            ))}
            {calendarDays.map((d, idx) => {
              if (!d) return <Box key={`empty-${idx}`} />;
              const isSelected = d.dateStr === selectedDate;
              const isToday = d.dateStr === todayStr;
              const statSegments = STAT_CONFIG.filter(
                (sc) => d.statPoints[sc.key] > 0
              );
              return (
                <Box
                  key={d.dateStr}
                  {...asButton(() => setSelectedDate(d.dateStr))}
                  aria-pressed={isSelected}
                  aria-label={`${formatDateTick(d.dateStr)}${d.totalPoints > 0 ? `: ${d.totalPoints} points` : ''}`}
                  sx={{
                    cursor: 'pointer',
                    borderRadius: 1.5,
                    py: 0.8,
                    px: 0.4,
                    border: '1.5px solid',
                    borderColor: isSelected ? 'primary.main' : 'transparent',
                    bgcolor: isSelected
                      ? alpha(theme.palette.primary.main, 0.12)
                      : 'transparent',
                    '&:hover': {
                      bgcolor: alpha(theme.palette.primary.main, 0.06),
                    },
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'flex-start',
                    minHeight: 76,
                    position: 'relative',
                  }}
                >
                  {d.frozenCount > 0 && (
                    <Typography
                      sx={{
                        position: 'absolute',
                        top: 2,
                        right: 4,
                        fontSize: '0.65rem',
                        lineHeight: 1,
                      }}
                    >
                      ❄
                    </Typography>
                  )}
                  <Typography
                    variant="body2"
                    sx={{
                      fontSize: '0.85rem',
                      fontWeight: isToday ? 'bold' : 'normal',
                      color: isToday ? 'primary.main' : 'text.primary',
                    }}
                  >
                    {d.day}
                  </Typography>

                  {statSegments.length > 0 && (
                    <Box
                      sx={{
                        display: 'flex',
                        width: '85%',
                        height: 7,
                        borderRadius: 1,
                        overflow: 'hidden',
                        mt: 0.6,
                        gap: '1px',
                      }}
                    >
                      {statSegments.map((sc) => (
                        <Box
                          key={sc.key}
                          title={`${sc.label}: +${d.statPoints[sc.key]}`}
                          sx={{
                            flex: d.statPoints[sc.key],
                            bgcolor: sc.color,
                          }}
                        />
                      ))}
                    </Box>
                  )}

                  {d.totalPoints > 0 && (
                    <Typography
                      variant="caption"
                      sx={{
                        mt: 0.4,
                        fontWeight: 'bold',
                        fontSize: '0.7rem',
                        color: 'text.secondary',
                      }}
                    >
                      +{d.totalPoints}
                    </Typography>
                  )}
                </Box>
              );
            })}
          </Box>

          <Button
            size="small"
            startIcon={<TodayIcon sx={{ fontSize: 14 }} />}
            onClick={() => {
              setSelectedDate(todayStr);
              setCurrentMonth(startOfMonth(new Date()));
            }}
            sx={{ mt: 1.5, alignSelf: 'flex-start', fontSize: '0.7rem' }}
          >
            Jump to today
          </Button>
        </Paper>

        {/* Skills for selected day */}
        <Box
          sx={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            minHeight: 0,
            minWidth: 0,
            overflow: 'hidden',
          }}
        >
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 0.5,
              mb: 1,
            }}
          >
            <IconButton
              aria-label="Previous day"
              size="small"
              onClick={() => shiftSelectedDay(-1)}
            >
              <ChevronLeftIcon fontSize="small" />
            </IconButton>
            <Typography
              variant="subtitle1"
              fontWeight="bold"
              sx={{ flex: 1, textAlign: 'center' }}
            >
              {selectedDateLabel}
              {selectedDate === todayStr && (
                <Chip
                  label="Today"
                  size="small"
                  color="primary"
                  sx={{ ml: 1, height: 18, fontSize: '0.65rem' }}
                />
              )}
            </Typography>
            <IconButton
              aria-label="Next day"
              size="small"
              onClick={() => shiftSelectedDay(1)}
            >
              <ChevronRightIcon fontSize="small" />
            </IconButton>
          </Box>

          <Box
            sx={{
              flex: 1,
              overflow: 'auto',
              display: 'grid',
              gridTemplateColumns: {
                xs: '1fr',
                sm: 'repeat(2, 1fr)',
                lg: 'repeat(3, 1fr)',
              },
              gridAutoRows: 'min-content',
              gap: 1,
              alignContent: 'start',
            }}
          >
            {STAT_CONFIG.map((sc) => {
              const stat = statMap[sc.key];
              const val = stat?.value || 1;
              const statSkills = skillsByStat[sc.key] || [];
              return (
                <Card
                  key={sc.key}
                  sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden',
                    borderTop: `3px solid ${sc.color}`,
                  }}
                >
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1,
                      px: 1.5,
                      py: 0.75,
                      backgroundColor: `${sc.color}11`,
                      borderBottom: `1px solid ${sc.color}22`,
                    }}
                  >
                    <Typography
                      variant="h5"
                      sx={{ fontSize: '1.5rem', lineHeight: 1 }}
                    >
                      {sc.icon}
                    </Typography>
                    <Box>
                      <Typography
                        variant="caption"
                        fontWeight="bold"
                        sx={{ lineHeight: 1, color: 'text.secondary' }}
                      >
                        {sc.label}
                      </Typography>
                      <Typography
                        variant="h4"
                        fontWeight="bold"
                        sx={{ lineHeight: 1.1 }}
                      >
                        {val}
                      </Typography>
                    </Box>
                  </Box>
                  <Box sx={{ flex: 1, px: 1.5, py: 0.75 }}>
                    {statSkills.length === 0 ? (
                      <Typography
                        variant="body2"
                        sx={{
                          color: 'text.disabled',
                          textAlign: 'center',
                          py: 1,
                        }}
                      >
                        No skills
                      </Typography>
                    ) : (
                      statSkills.map((sk) => {
                        const logged = isLogged(sk.id, selectedDate);
                        const frozen = isFrozen(sk.id, selectedDate);
                        return (
                          <Box
                            key={sk.id}
                            sx={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 0.6,
                              py: 0.5,
                            }}
                          >
                            <Chip
                              label={`+${sk.difficulty}`}
                              size="small"
                              color={
                                sk.difficulty === 3
                                  ? 'error'
                                  : sk.difficulty === 2
                                    ? 'warning'
                                    : 'success'
                              }
                              sx={{ minWidth: 32, fontWeight: 'bold' }}
                            />
                            <Box
                              {...asButton(() =>
                                frozen
                                  ? handleToggleFreeze(sk.id, selectedDate)
                                  : handleToggle(sk.id, selectedDate)
                              )}
                              aria-pressed={logged}
                              aria-label={sk.name}
                              title={
                                frozen
                                  ? 'Streak frozen for this day — click to unfreeze'
                                  : logged
                                    ? 'Mark as not done'
                                    : 'Mark as done'
                              }
                              sx={{
                                width: 20,
                                height: 20,
                                flexShrink: 0,
                                borderRadius: '50%',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                border: `2px solid ${
                                  frozen ? FREEZE_COLOR : sc.color
                                }`,
                                backgroundColor: logged
                                  ? sc.color
                                  : frozen
                                    ? alpha(FREEZE_COLOR, 0.25)
                                    : 'transparent',
                              }}
                            >
                              {logged && (
                                <CheckIcon
                                  sx={{ fontSize: 14, color: '#fff' }}
                                />
                              )}
                              {!logged && frozen && (
                                <Typography sx={{ fontSize: '0.6rem' }}>
                                  ❄
                                </Typography>
                              )}
                            </Box>
                            <Typography
                              variant="body2"
                              sx={{
                                flex: 1,
                                minWidth: 0,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {sk.name}
                            </Typography>
                            {sk.current_streak > 0 && (
                              <Chip
                                label={`🔥${sk.current_streak}`}
                                size="small"
                                sx={{
                                  height: 18,
                                  fontSize: '0.6rem',
                                  '& .MuiChip-label': { px: 0.6 },
                                }}
                              />
                            )}
                            {!logged && (
                              <IconButton
                                aria-label={`Freeze ${sk.name}`}
                                size="small"
                                onClick={() =>
                                  handleToggleFreeze(sk.id, selectedDate)
                                }
                                title={
                                  frozen
                                    ? 'Remove freeze for this day'
                                    : "Freeze this day's streak (once/week)"
                                }
                                sx={{ p: 0.25 }}
                              >
                                <AcUnitIcon
                                  sx={{
                                    fontSize: 14,
                                    color: frozen ? FREEZE_COLOR : undefined,
                                  }}
                                />
                              </IconButton>
                            )}
                            <IconButton
                              aria-label={`Edit ${sk.name}`}
                              size="small"
                              onClick={() => {
                                setSkillDialog({ open: true, edit: sk });
                                setSkillForm({
                                  stat_name: sk.stat_name,
                                  name: sk.name,
                                  difficulty: sk.difficulty,
                                });
                              }}
                              sx={{ p: 0.25 }}
                            >
                              <EditIcon sx={{ fontSize: 14 }} />
                            </IconButton>
                            <IconButton
                              aria-label={`Delete ${sk.name}`}
                              size="small"
                              onClick={() => handleDeleteSkill(sk.id)}
                              sx={{ p: 0.25 }}
                            >
                              <DeleteIcon sx={{ fontSize: 14 }} />
                            </IconButton>
                          </Box>
                        );
                      })
                    )}
                  </Box>
                </Card>
              );
            })}
          </Box>
        </Box>
      </Box>

      <Box sx={{ display: 'flex', gap: 1 }}>
        <Button
          variant="contained"
          size="small"
          startIcon={<AddIcon />}
          onClick={() => setSkillDialog({ open: true, edit: null })}
        >
          Add Skill
        </Button>
        <Button
          variant="outlined"
          size="small"
          onClick={() => {
            setUnlockDialog(true);
            setUnlockForm({
              xp_threshold: unlocks[0]?.xp_threshold || 150,
              reward_text: unlocks[0]?.reward_text || '',
            });
          }}
        >
          {unlocks[0]?.reward_text ? 'Edit Reward' : 'Set Reward'}
        </Button>
      </Box>

      <Dialog
        open={skillDialog.open}
        onClose={() => setSkillDialog({ open: false, edit: null })}
      >
        <DialogTitle>
          {skillDialog.edit ? 'Edit Skill' : 'Add Skill'}
        </DialogTitle>
        <DialogContent>
          <FormControl fullWidth sx={{ mt: 1 }}>
            <InputLabel>Stat</InputLabel>
            <Select
              value={skillForm.stat_name}
              label="Stat"
              onChange={(e) =>
                setSkillForm({ ...skillForm, stat_name: e.target.value })
              }
            >
              {STAT_CONFIG.map((sc) => (
                <MenuItem key={sc.key} value={sc.key}>
                  {sc.icon} {sc.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <TextField
            fullWidth
            label="Skill name"
            value={skillForm.name}
            onChange={(e) =>
              setSkillForm({ ...skillForm, name: e.target.value })
            }
            sx={{ mt: 2 }}
          />
          <FormControl fullWidth sx={{ mt: 2 }}>
            <InputLabel>Difficulty</InputLabel>
            <Select
              value={skillForm.difficulty}
              label="Difficulty"
              onChange={(e) =>
                setSkillForm({ ...skillForm, difficulty: e.target.value })
              }
            >
              <MenuItem value={1}>+1 Easy</MenuItem>
              <MenuItem value={2}>+2 Medium</MenuItem>
              <MenuItem value={3}>+3 Hard</MenuItem>
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSkillDialog({ open: false, edit: null })}>
            Cancel
          </Button>
          <Button
            onClick={handleSaveSkill}
            variant="contained"
            disabled={!skillForm.name}
          >
            Save
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={unlockDialog} onClose={() => setUnlockDialog(false)}>
        <DialogTitle>Level Up Reward</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            label="XP Threshold"
            type="number"
            value={unlockForm.xp_threshold}
            onChange={(e) =>
              setUnlockForm({
                ...unlockForm,
                xp_threshold: parseInt(e.target.value) || 150,
              })
            }
            sx={{ mt: 1 }}
          />
          <TextField
            fullWidth
            label="Reward Description"
            value={unlockForm.reward_text}
            onChange={(e) =>
              setUnlockForm({ ...unlockForm, reward_text: e.target.value })
            }
            sx={{ mt: 2 }}
            multiline
            rows={2}
            placeholder="e.g., Date night, new purchase, stay-cation..."
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setUnlockDialog(false)}>Cancel</Button>
          <Button onClick={handleSaveUnlock} variant="contained">
            Save
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
      >
        <Alert
          severity={snackbar.severity}
          onClose={() => setSnackbar({ ...snackbar, open: false })}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}
