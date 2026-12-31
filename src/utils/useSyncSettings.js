import { useCallback, useEffect, useState } from 'react';
import axios from '../api';

const NOTHING = {
  mfp_username: '',
  google_fit_access: false,
  google_fit: false,
  google_fit_food: false,
  garmin: false,
};

/**
 * What the user has connected: null while loading. When loading fails nothing
 * counts as connected, and `failed` is true.
 */
export default function useSyncSettings() {
  const [settings, setSettings] = useState(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    axios
      .get('/api/user/settings')
      .then((res) => {
        setSettings({ ...NOTHING, ...res.data });
        setFailed(false);
      })
      .catch(() => {
        setSettings(NOTHING);
        setFailed(true);
      });
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  return [settings, setSettings, failed, load];
}
