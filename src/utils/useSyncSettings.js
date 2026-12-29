import { useEffect, useState } from 'react';
import axios from '../api';

const NOTHING = {
  mfp_username: '',
  google_fit: false,
  google_fit_food: false,
  garmin: false,
};

/** What the user has connected: null while loading. */
export default function useSyncSettings() {
  const [settings, setSettings] = useState(null);
  useEffect(() => {
    axios
      .get('/api/user/settings')
      .then((res) => setSettings({ ...NOTHING, ...res.data }))
      .catch(() => setSettings(NOTHING));
  }, []);
  return [settings, setSettings];
}
