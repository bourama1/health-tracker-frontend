import React, { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Typography,
  Card,
  Button,
  IconButton,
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
  Tabs,
  Tab,
  Divider,
  Tooltip,
  LinearProgress,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import RadioButtonUncheckedIcon from '@mui/icons-material/RadioButtonUnchecked';
import FlagIcon from '@mui/icons-material/Flag';
import ScheduleIcon from '@mui/icons-material/Schedule';
import StarIcon from '@mui/icons-material/Star';
import AssignmentIcon from '@mui/icons-material/Assignment';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import axios from '../api';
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

const PRIORITY_CONFIG = [
  { value: 1, label: 'Low', color: 'default' },
  { value: 2, label: 'Medium', color: 'warning' },
  { value: 3, label: 'High', color: 'error' },
];

const defaultForm = {
  title: '',
  description: '',
  xp_reward: 5,
  priority: 1,
  start_date: '',
  due_date: '',
  rewards: [{ stat_name: 'strength', bonus: 1 }],
};

export default function TodoList() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [filter, setFilter] = useState('active');
  const [dialog, setDialog] = useState({ open: false, edit: null });
  const [form, setForm] = useState({ ...defaultForm });
  const [snackbar, setSnackbar] = useState({
    open: false,
    message: '',
    severity: 'success',
  });
  const [confirmDelete, setConfirmDelete] = useState(null);

  const showSnackbar = (message, severity = 'success') =>
    setSnackbar({ open: true, message, severity });

  const fetchTasks = useCallback(async () => {
    try {
      const res = await axios.get(
        `/api/todo/tasks?status=${filter === 'overdue' ? 'active' : filter}`
      );
      let data = res.data;
      if (filter === 'overdue') {
        const today = toDateStr(new Date());
        data = data.filter(
          (t) => t.due_date && t.due_date < today && t.completed === 0
        );
      }
      setTasks(data);
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const getDaysUntil = (dateStr) => {
    if (!dateStr) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const due = new Date(dateStr + 'T00:00:00');
    const diff = Math.ceil((due - today) / (1000 * 60 * 60 * 24));
    return diff;
  };

  const getDueLabel = (dateStr) => {
    const days = getDaysUntil(dateStr);
    if (days === null) return null;
    if (days < 0) return `${Math.abs(days)}d overdue`;
    if (days === 0) return 'Due today';
    if (days === 1) return 'Due tomorrow';
    return `${days}d left`;
  };

  const getDueColor = (dateStr, completed) => {
    if (completed) return 'default';
    const days = getDaysUntil(dateStr);
    if (days === null) return 'default';
    if (days < 0) return 'error';
    if (days <= 2) return 'warning';
    return 'default';
  };

  const handleOpenCreate = () => {
    setForm({ ...defaultForm });
    setDialog({ open: true, edit: null });
  };

  const handleOpenEdit = (task) => {
    setForm({
      title: task.title,
      description: task.description || '',
      xp_reward: task.xp_reward || 5,
      priority: task.priority || 1,
      start_date: task.start_date || '',
      due_date: task.due_date || '',
      rewards:
        task.rewards && task.rewards.length > 0
          ? task.rewards.map((r) => ({
              stat_name: r.stat_name,
              bonus: r.bonus,
            }))
          : [{ stat_name: 'strength', bonus: 1 }],
    });
    setDialog({ open: true, edit: task });
  };

  const handleSave = async () => {
    try {
      const payload = {
        ...form,
        xp_reward: parseInt(form.xp_reward) || 5,
        priority: parseInt(form.priority) || 1,
        rewards: form.rewards.map((r) => ({
          ...r,
          bonus: parseInt(r.bonus) || 1,
        })),
      };
      if (dialog.edit) {
        await axios.put(`/api/todo/tasks/${dialog.edit.id}`, payload);
      } else {
        await axios.post('/api/todo/tasks', payload);
      }
      setDialog({ open: false, edit: null });
      fetchTasks();
      showSnackbar(dialog.edit ? 'Task updated' : 'Task created');
    } catch (err) {
      showSnackbar(
        `Failed to save: ${err.response?.data?.error || err.message}`,
        'error'
      );
    }
  };

  const handleComplete = async (task) => {
    try {
      const res = await axios.post(
        `/api/todo/tasks/${task.id}/complete`,
        null,
        { params: { today: toDateStr(new Date()) } }
      );
      fetchTasks();
      const xpMsg = `+${res.data.xpGained} XP`;
      const statMsg = task.rewards
        .map((r) => {
          const cfg = STAT_CONFIG.find((s) => s.key === r.stat_name);
          return `${cfg?.icon || ''} +${r.bonus} ${cfg?.label || r.stat_name}`;
        })
        .join(', ');
      showSnackbar(
        `${xpMsg}${statMsg ? ' | ' + statMsg : ''}${res.data.leveledUp ? ' | LEVEL UP!' : ''}`
      );
    } catch (err) {
      showSnackbar(
        `Failed: ${err.response?.data?.error || err.message}`,
        'error'
      );
    }
  };

  const handleUncomplete = async (task) => {
    try {
      await axios.post(`/api/todo/tasks/${task.id}/uncomplete`);
      fetchTasks();
      showSnackbar('Completion undone');
    } catch (err) {
      showSnackbar(
        `Failed: ${err.response?.data?.error || err.message}`,
        'error'
      );
    }
  };

  const handleDelete = async (id) => {
    try {
      await axios.delete(`/api/todo/tasks/${id}`);
      setConfirmDelete(null);
      fetchTasks();
      showSnackbar('Task deleted');
    } catch (err) {
      showSnackbar('Failed to delete task', 'error');
    }
  };

  const addRewardRow = () => {
    setForm({
      ...form,
      rewards: [...form.rewards, { stat_name: 'strength', bonus: 1 }],
    });
  };

  const updateReward = (index, field, value) => {
    const updated = form.rewards.map((r, i) =>
      i === index ? { ...r, [field]: value } : r
    );
    setForm({ ...form, rewards: updated });
  };

  const removeReward = (index) => {
    if (form.rewards.length <= 1) return;
    setForm({ ...form, rewards: form.rewards.filter((_, i) => i !== index) });
  };

  const renderTaskCard = (task) => {
    const priorityCfg =
      PRIORITY_CONFIG.find((p) => p.value === task.priority) ||
      PRIORITY_CONFIG[0];
    const dueLabel = getDueLabel(task.due_date);
    const dueColor = getDueColor(task.due_date, task.completed);

    return (
      <Card
        key={task.id}
        sx={{
          mb: 1,
          display: 'flex',
          alignItems: 'flex-start',
          opacity: task.completed ? 0.6 : 1,
          borderLeft: `4px solid`,
          borderLeftColor: task.completed
            ? 'success.main'
            : task.rewards[0]
              ? STAT_CONFIG.find((s) => s.key === task.rewards[0].stat_name)
                  ?.color || 'primary.main'
              : 'primary.main',
        }}
      >
        <Box sx={{ p: 1.5, flex: 1, minWidth: 0 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
            <IconButton
              aria-label={`${task.completed ? 'Undo' : 'Complete'} ${task.title}`}
              size="small"
              onClick={() =>
                task.completed ? handleUncomplete(task) : handleComplete(task)
              }
              sx={{ p: 0.5 }}
            >
              {task.completed ? (
                <CheckCircleIcon sx={{ color: 'success.main', fontSize: 22 }} />
              ) : (
                <RadioButtonUncheckedIcon sx={{ fontSize: 22 }} />
              )}
            </IconButton>
            <Typography
              variant="body1"
              fontWeight="bold"
              sx={{
                flex: 1,
                textDecoration: task.completed ? 'line-through' : 'none',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {task.title}
            </Typography>
            {!task.completed && (
              <Tooltip title="Edit">
                <IconButton
                  aria-label={`Edit ${task.title}`}
                  size="small"
                  onClick={() => handleOpenEdit(task)}
                  sx={{ p: 0.5 }}
                >
                  <EditIcon sx={{ fontSize: 16 }} />
                </IconButton>
              </Tooltip>
            )}
            {!task.completed && (
              <Tooltip title="Delete">
                <IconButton
                  aria-label={`Delete ${task.title}`}
                  size="small"
                  onClick={() => setConfirmDelete(task)}
                  sx={{ p: 0.5 }}
                >
                  <DeleteIcon sx={{ fontSize: 16 }} />
                </IconButton>
              </Tooltip>
            )}
          </Box>

          {task.description && (
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ ml: 4.5, mb: 0.5 }}
            >
              {task.description}
            </Typography>
          )}

          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 0.5,
              flexWrap: 'wrap',
              ml: 4.5,
            }}
          >
            <Chip
              label={priorityCfg.label}
              size="small"
              color={priorityCfg.color}
              icon={task.priority >= 2 ? <FlagIcon /> : undefined}
              sx={{ height: 20, fontSize: '0.7rem' }}
            />

            <Chip
              label={`+${task.xp_reward} XP`}
              size="small"
              icon={<StarIcon />}
              sx={{
                height: 20,
                fontSize: '0.7rem',
                bgcolor: 'rgba(255,215,0,0.15)',
                color: '#b8860b',
                '& .MuiChip-icon': { color: '#b8860b' },
              }}
            />

            {task.rewards.map((r, i) => {
              const cfg = STAT_CONFIG.find((s) => s.key === r.stat_name);
              return (
                <Chip
                  key={i}
                  label={`+${r.bonus} ${cfg?.label || r.stat_name}`}
                  size="small"
                  sx={{
                    height: 20,
                    fontSize: '0.7rem',
                    bgcolor: `${cfg?.color || '#666'}18`,
                    color: cfg?.color || '#666',
                    '& .MuiChip-icon': { color: cfg?.color || '#666' },
                  }}
                  icon={
                    <span style={{ fontSize: '0.75rem' }}>{cfg?.icon}</span>
                  }
                />
              );
            })}

            {dueLabel && (
              <Chip
                label={dueLabel}
                size="small"
                color={dueColor}
                icon={
                  dueColor === 'error' ? <WarningAmberIcon /> : <ScheduleIcon />
                }
                sx={{ height: 20, fontSize: '0.7rem' }}
              />
            )}

            {!!task.completed && task.completed_date && (
              <Typography variant="caption" color="text.secondary">
                Done {task.completed_date}
              </Typography>
            )}
          </Box>
        </Box>
      </Card>
    );
  };

  if (loading) {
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
  }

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
        <AssignmentIcon sx={{ fontSize: 32, color: '#42a5f5' }} />
        <Typography variant="h5" fontWeight="bold" sx={{ mr: 'auto' }}>
          Quests
        </Typography>
        <Button
          variant="contained"
          size="small"
          startIcon={<AddIcon />}
          onClick={handleOpenCreate}
        >
          New Quest
        </Button>
      </Box>

      <Tabs
        value={filter}
        onChange={(_, v) => setFilter(v)}
        sx={{
          mb: 1.5,
          minHeight: 32,
          '& .MuiTab-root': {
            minHeight: 32,
            py: 0,
            textTransform: 'none',
            fontWeight: 600,
          },
        }}
      >
        <Tab label="Active" value="active" />
        <Tab label="All" value="all" />
        <Tab label="Overdue" value="overdue" />
        <Tab label="Completed" value="completed" />
      </Tabs>

      <Box sx={{ flex: 1, overflow: 'auto' }}>
        {loadFailed ? (
          <LoadError what="tasks" onRetry={fetchTasks} />
        ) : tasks.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 6 }}>
            <AssignmentIcon
              sx={{ fontSize: 48, color: 'text.disabled', mb: 1 }}
            />
            <Typography variant="body1" color="text.secondary">
              {filter === 'active' &&
                'No active quests. Create one to start earning XP!'}
              {filter === 'all' && 'No quests yet. Create your first quest!'}
              {filter === 'overdue' && 'No overdue quests. Nice work!'}
              {filter === 'completed' &&
                'No completed quests yet. Get to work!'}
            </Typography>
          </Box>
        ) : (
          tasks.map(renderTaskCard)
        )}
      </Box>

      <Dialog
        open={dialog.open}
        onClose={() => setDialog({ open: false, edit: null })}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>{dialog.edit ? 'Edit Quest' : 'New Quest'}</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            label="Quest title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            sx={{ mt: 1 }}
          />
          <TextField
            fullWidth
            label="Description (optional)"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            multiline
            rows={2}
            sx={{ mt: 2 }}
          />

          <Box sx={{ display: 'flex', gap: 2, mt: 2 }}>
            <TextField
              label="XP Reward"
              type="number"
              value={form.xp_reward}
              onChange={(e) => setForm({ ...form, xp_reward: e.target.value })}
              sx={{ flex: 1 }}
            />
            <FormControl sx={{ flex: 1 }}>
              <InputLabel>Priority</InputLabel>
              <Select
                value={form.priority}
                label="Priority"
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
              >
                {PRIORITY_CONFIG.map((p) => (
                  <MenuItem key={p.value} value={p.value}>
                    {p.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Box>

          <Box sx={{ display: 'flex', gap: 2, mt: 2 }}>
            <TextField
              label="Start Date"
              type="date"
              value={form.start_date}
              onChange={(e) => setForm({ ...form, start_date: e.target.value })}
              sx={{ flex: 1 }}
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              label="Due Date"
              type="date"
              value={form.due_date}
              onChange={(e) => setForm({ ...form, due_date: e.target.value })}
              sx={{ flex: 1 }}
              InputLabelProps={{ shrink: true }}
            />
          </Box>

          <Divider sx={{ my: 2 }} />
          <Typography variant="subtitle2" fontWeight="bold" sx={{ mb: 1 }}>
            Stat Rewards
          </Typography>

          {form.rewards.map((r, i) => (
            <Box
              key={i}
              sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}
            >
              <FormControl sx={{ flex: 2 }}>
                <InputLabel>Stat</InputLabel>
                <Select
                  value={r.stat_name}
                  label="Stat"
                  onChange={(e) => updateReward(i, 'stat_name', e.target.value)}
                >
                  {STAT_CONFIG.map((sc) => (
                    <MenuItem key={sc.key} value={sc.key}>
                      {sc.icon} {sc.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <TextField
                label="Bonus"
                type="number"
                value={r.bonus}
                onChange={(e) => updateReward(i, 'bonus', e.target.value)}
                sx={{ flex: 1 }}
                inputProps={{ min: 1, max: 50 }}
              />
              <IconButton
                aria-label="Remove reward"
                size="small"
                onClick={() => removeReward(i)}
                disabled={form.rewards.length <= 1}
              >
                <DeleteIcon sx={{ fontSize: 18 }} />
              </IconButton>
            </Box>
          ))}

          <Button
            size="small"
            startIcon={<AddIcon />}
            onClick={addRewardRow}
            sx={{ mt: 0.5 }}
          >
            Add Stat Reward
          </Button>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog({ open: false, edit: null })}>
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            variant="contained"
            disabled={!form.title || form.rewards.length === 0}
          >
            {dialog.edit ? 'Update' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!confirmDelete} onClose={() => setConfirmDelete(null)}>
        <DialogTitle>Delete Quest</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to delete &quot;{confirmDelete?.title}&quot;?
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmDelete(null)}>Cancel</Button>
          <Button
            onClick={() => handleDelete(confirmDelete.id)}
            color="error"
            variant="contained"
          >
            Delete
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
