import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Box,
  Typography,
  Card,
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
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import CasinoIcon from '@mui/icons-material/Casino';
import axios from '../api';

const STAT_CONFIG = [
  { key: 'strength', label: 'Strength', color: '#e53935', icon: '💪' },
  { key: 'dexterity', label: 'Dexterity', color: '#43a047', icon: '⚡' },
  { key: 'constitution', label: 'Constitution', color: '#fb8c00', icon: '🛡️' },
  { key: 'intelligence', label: 'Intelligence', color: '#1e88e5', icon: '🧠' },
  { key: 'wisdom', label: 'Wisdom', color: '#8e24aa', icon: '👁️' },
  { key: 'charisma', label: 'Charisma', color: '#ec407a', icon: '⭐' },
];

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function StatBuilder() {
  const [profile, setProfile] = useState(null);
  const [stats, setStats] = useState([]);
  const [skills, setSkills] = useState([]);
  const [unlocks, setUnlocks] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [snackbar, setSnackbar] = useState({
    open: false,
    message: '',
    severity: 'success',
  });

  const getWeekDates = () => {
    const now = new Date();
    const day = now.getDay();
    const diff = now.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(now.setDate(diff));
    return DAYS.map((_, i) => {
      const d = new Date(monday);
      d.setDate(d.getDate() + i);
      return d.toISOString().split('T')[0];
    });
  };
  const weekDates = useMemo(getWeekDates, []);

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
      const [dataRes, logsRes] = await Promise.all([
        axios.get('/api/stat-builder/data'),
        axios.get(
          `/api/stat-builder/logs?from=${weekDates[0]}&to=${weekDates[6]}`
        ),
      ]);
      setProfile(dataRes.data.profile);
      setStats(dataRes.data.stats);
      setSkills(
        (dataRes.data.skills || []).sort((a, b) => a.difficulty - b.difficulty)
      );
      setUnlocks(dataRes.data.unlocks);
      setLogs(logsRes.data);
    } catch (err) {
      console.error('StatBuilder fetch error:', err);
      showSnackbar('Failed to load data', 'error');
    } finally {
      setLoading(false);
    }
  }, [weekDates]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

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

  const handleToggle = async (skillId, date) => {
    try {
      const res = await axios.post('/api/stat-builder/log', {
        skill_id: skillId,
        date,
      });
      setStats(res.data.stats);
      setProfile(res.data.profile);
      if (res.data.leveledUp) {
        showSnackbar('Level Up!', 'success');
      }
    } catch (err) {
      showSnackbar('Failed to toggle log', 'error');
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
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        p: 2,
      }}
    >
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
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gridTemplateRows: 'repeat(2, 1fr)',
          gap: 1,
          mb: 1.5,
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
              <Box sx={{ flex: 1, overflow: 'auto', px: 1.5, py: 0.5 }}>
                {statSkills.length === 0 ? (
                  <Typography
                    variant="body2"
                    sx={{ color: 'text.disabled', textAlign: 'center', py: 1 }}
                  >
                    No skills
                  </Typography>
                ) : (
                  statSkills.map((sk) => (
                    <Box
                      key={sk.id}
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 0.75,
                        py: 0.35,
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
                      <Typography
                        variant="body2"
                        sx={{
                          flex: 1,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {sk.name}
                      </Typography>
                      <Box sx={{ display: 'flex', gap: 0.35 }}>
                        {weekDates.map((date) => (
                          <Button
                            key={date}
                            size="small"
                            variant={
                              isLogged(sk.id, date) ? 'contained' : 'outlined'
                            }
                            onClick={() => handleToggle(sk.id, date)}
                            sx={{
                              minWidth: 26,
                              height: 26,
                              p: 0,
                              fontSize: '0.65rem',
                              backgroundColor: isLogged(sk.id, date)
                                ? sc.color
                                : undefined,
                              borderColor: sc.color,
                              '&:hover': {
                                backgroundColor: isLogged(sk.id, date)
                                  ? sc.color
                                  : `${sc.color}22`,
                              },
                            }}
                          >
                            {DAYS[weekDates.indexOf(date)].charAt(0)}
                          </Button>
                        ))}
                      </Box>
                      <IconButton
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
                        size="small"
                        onClick={() => handleDeleteSkill(sk.id)}
                        sx={{ p: 0.25 }}
                      >
                        <DeleteIcon sx={{ fontSize: 14 }} />
                      </IconButton>
                    </Box>
                  ))
                )}
              </Box>
            </Card>
          );
        })}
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
