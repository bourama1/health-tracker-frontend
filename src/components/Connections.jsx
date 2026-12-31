import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  FormControlLabel,
  Link,
  Paper,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import axios from '../api';
import LoadError from './LoadError';
import useSyncSettings from '../utils/useSyncSettings';

const API_BASE_URL =
  import.meta.env.REACT_APP_API_URL || 'http://localhost:5000';

// How Google sent the user back, see /api/auth/google/callback
const FIT_RESULTS = {
  connected: { severity: 'success', text: 'Google Fit is connected' },
  denied: {
    severity: 'error',
    text: 'Google Fit is not connected. Allow access to your data on the Google page.',
  },
  'other-account': {
    severity: 'error',
    text: 'Google Fit is not connected. Choose the same Google account you log in with.',
  },
};

function Source({ title, connected, children }) {
  return (
    <Paper sx={{ p: 3, mb: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
        <Typography variant="h6">{title}</Typography>
        {connected && <Chip label="Connected" color="success" size="small" />}
      </Box>
      {children}
    </Paper>
  );
}

export default function Connections() {
  const [settings, setSettings, loadFailed, reload] = useSyncSettings();
  const [garminKey, setGarminKey] = useState('');
  const [mfpUsername, setMfpUsername] = useState(null); // null = not edited
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(
    () =>
      FIT_RESULTS[new URLSearchParams(window.location.search).get('fit')] ||
      null
  );

  // Show the result only once, not again after a reload
  useEffect(() => {
    if (window.location.search) {
      window.history.replaceState(
        {},
        '',
        window.location.pathname + window.location.hash
      );
    }
  }, []);

  const save = async (changes, text) => {
    setSaving(true);
    setMessage(null);
    try {
      const { data } = await axios.patch('/api/user/settings', changes);
      setSettings(data);
      setGarminKey('');
      setMfpUsername(null);
      setMessage({ severity: 'success', text });
    } catch (err) {
      setMessage({
        severity: 'error',
        text: err.response?.data?.error || 'Failed to save',
      });
    } finally {
      setSaving(false);
    }
  };

  const syncFood = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const { data } = await axios.post(
        `/api/fit/sync-food?days=90&tz=${encodeURIComponent(tz)}`
      );
      setMessage({ severity: 'success', text: data.message });
    } catch (err) {
      setMessage({
        severity: 'error',
        text: err.response?.data?.error || 'Failed to sync food',
      });
    } finally {
      setSaving(false);
    }
  };

  if (loadFailed) return <LoadError what="connections" onRetry={reload} />;
  if (!settings) return <CircularProgress />;

  return (
    <Box sx={{ maxWidth: 700 }}>
      <Typography variant="h4" sx={{ mb: 1 }}>
        Connections
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        Choose where your data comes from. These settings are only for your
        account. Connected sources sync when you open the app.
      </Typography>
      {message && (
        <Alert severity={message.severity} sx={{ mb: 2 }}>
          {message.text}
        </Alert>
      )}

      <Source title="Garmin" connected={settings.garmin}>
        <Typography variant="body2" sx={{ mb: 2 }}>
          Sleep, HRV, steps, weight, VO2 max and workouts. Create a key on{' '}
          <Link
            href="https://connect.garmin.com/app/settings/personalApiToken"
            target="_blank"
            rel="noopener noreferrer"
          >
            Garmin&apos;s key page
          </Link>{' '}
          with your own Garmin account and paste it here. It is stored encrypted
          and never shown again.
        </Typography>
        <Box
          component="form"
          onSubmit={(e) => {
            e.preventDefault();
            save({ garmin_key: garminKey }, 'Garmin is connected');
          }}
          sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}
        >
          <TextField
            label={settings.garmin ? 'New Garmin key' : 'Garmin key'}
            type="password"
            size="small"
            value={garminKey}
            onChange={(e) => setGarminKey(e.target.value)}
            slotProps={{ htmlInput: { autoComplete: 'off' } }}
            sx={{ flexGrow: 1 }}
          />
          <Button
            type="submit"
            variant="contained"
            disabled={saving || !garminKey.trim()}
          >
            {settings.garmin ? 'Replace key' : 'Connect'}
          </Button>
          {settings.garmin && (
            <Button
              color="error"
              disabled={saving}
              onClick={() =>
                save(
                  { garmin_key: '' },
                  'Garmin is disconnected. Data already synced stays.'
                )
              }
            >
              Disconnect
            </Button>
          )}
        </Box>
      </Source>

      <Source title="Google Fit" connected={settings.google_fit_access}>
        <Typography variant="body2" sx={{ mb: 1 }}>
          Sleep, and meals that a food app such as Fitia saves to Google Fit.
          Use the Google account you log in with.
          {!settings.google_fit_access &&
            ' Google may warn that this app is not verified: choose Advanced to continue.'}
        </Typography>
        {settings.google_fit_access && (
          <>
            <FormControlLabel
              control={
                <Switch
                  checked={settings.google_fit}
                  disabled={saving}
                  onChange={(e) =>
                    save(
                      { google_fit: e.target.checked },
                      `Sleep sync is ${e.target.checked ? 'on' : 'off'}`
                    )
                  }
                />
              }
              label="Sync sleep"
            />
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              If Garmin records your sleep, turn this off: both write to the
              same night.
            </Typography>
            <FormControlLabel
              control={
                <Switch
                  checked={settings.google_fit_food}
                  disabled={saving}
                  onChange={(e) =>
                    save(
                      { google_fit_food: e.target.checked },
                      `Food sync is ${e.target.checked ? 'on' : 'off'}`
                    )
                  }
                />
              }
              label="Sync food"
            />
          </>
        )}
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1 }}>
          <Button
            variant={settings.google_fit_access ? 'text' : 'contained'}
            href={`${API_BASE_URL}/api/auth/google/fit`}
          >
            {settings.google_fit_access
              ? 'Connect again'
              : 'Connect Google Fit'}
          </Button>
          {settings.google_fit_food && (
            <Button variant="outlined" disabled={saving} onClick={syncFood}>
              Sync the last 90 days of food
            </Button>
          )}
        </Box>
      </Source>

      <Source title="MyFitnessPal" connected={!!settings.mfp_username}>
        <Typography variant="body2" sx={{ mb: 2 }}>
          Food diary. Your MyFitnessPal diary must be public. Leave the name
          empty to disconnect.
        </Typography>
        <Box
          component="form"
          onSubmit={(e) => {
            e.preventDefault();
            save(
              { mfp_username: mfpUsername },
              mfpUsername.trim()
                ? 'MyFitnessPal is connected'
                : 'MyFitnessPal is disconnected'
            );
          }}
          sx={{ display: 'flex', gap: 1 }}
        >
          <TextField
            label="MyFitnessPal username"
            size="small"
            value={mfpUsername ?? settings.mfp_username}
            onChange={(e) => setMfpUsername(e.target.value)}
            sx={{ flexGrow: 1 }}
          />
          <Button
            type="submit"
            variant="contained"
            disabled={saving || mfpUsername === null}
          >
            Save
          </Button>
        </Box>
      </Source>
    </Box>
  );
}
