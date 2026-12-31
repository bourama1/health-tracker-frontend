import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Box,
  Drawer,
  AppBar,
  CssBaseline,
  Toolbar,
  List,
  Typography,
  Divider,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  IconButton,
  Button,
  Avatar,
  createTheme,
  ThemeProvider,
  CircularProgress,
  Paper,
  Link,
  useMediaQuery,
} from '@mui/material';
import axios from './api';
import MenuIcon from '@mui/icons-material/Menu';
import FitnessCenterIcon from '@mui/icons-material/FitnessCenter';
import StraightenIcon from '@mui/icons-material/Straighten';
import PhotoCameraIcon from '@mui/icons-material/PhotoCamera';
import BedtimeIcon from '@mui/icons-material/Bedtime';
import DashboardIcon from '@mui/icons-material/Dashboard';
import Brightness4Icon from '@mui/icons-material/Brightness4';
import Brightness7Icon from '@mui/icons-material/Brightness7';
import GoogleIcon from '@mui/icons-material/Google';
import PsychologyIcon from '@mui/icons-material/Psychology';
import RestaurantIcon from '@mui/icons-material/Restaurant';
import CasinoIcon from '@mui/icons-material/Casino';
import AssignmentIcon from '@mui/icons-material/Assignment';
import SyncIcon from '@mui/icons-material/Sync';
import DirectionsWalkIcon from '@mui/icons-material/DirectionsWalk';
import Measurements from './components/Measurements';
import Photos from './components/Photos';
import Sleep from './components/Sleep';
import Workouts from './components/Workouts';
import Dashboard from './components/Dashboard';
import MentalHealth from './components/MentalHealth';
import Nutrition from './components/Nutrition';
import StatBuilder from './components/StatBuilder';
import TodoList from './components/TodoList';
import Connections from './components/Connections';
import Activity from './components/Activity';
import Notices from './components/Notices';

const drawerWidth = 240;
const railWidth = 64;
const API_BASE_URL =
  import.meta.env.REACT_APP_API_URL || 'http://localhost:5000';

const menuItems = [
  { text: 'Dashboard', icon: <DashboardIcon /> },
  { text: 'Workouts', icon: <FitnessCenterIcon /> },
  { text: 'Measurements', icon: <StraightenIcon /> },
  { text: 'Photos', icon: <PhotoCameraIcon /> },
  { text: 'Sleep', icon: <BedtimeIcon /> },
  { text: 'Activity', icon: <DirectionsWalkIcon /> },
  { text: 'Mental Health', icon: <PsychologyIcon /> },
  { text: 'Nutrition', icon: <RestaurantIcon /> },
  { text: 'Stat Builder', icon: <CasinoIcon /> },
  { text: 'Quests', icon: <AssignmentIcon /> },
  { text: 'Connections', icon: <SyncIcon /> },
];

// The page is kept in the address (#/mental-health), so that refresh, Back and
// bookmarks work. After the # because the server only knows one page.
const addressOf = (tab) => `#/${tab.toLowerCase().replace(/ /g, '-')}`;
const tabFromAddress = () =>
  menuItems.find((item) => addressOf(item.text) === window.location.hash)
    ?.text || 'Dashboard';
const goTo = (tab) => {
  window.location.hash = addressOf(tab);
};

export default function App() {
  const [activeTab, setActiveTab] = useState(tabFromAddress);
  const [mode, setMode] = useState(
    () => localStorage.getItem('color_mode') || 'dark'
  );
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [user, setUser] = useState(null);
  const [activeWorkoutDay, setActiveWorkoutDay] = useState(null);
  const [activePhotoDate, setActivePhotoDate] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [hoverOpen, setHoverOpen] = useState(false);
  const isMobile = useMediaQuery('(max-width:899px)');

  useEffect(() => {
    const onAddressChange = () => setActiveTab(tabFromAddress());
    window.addEventListener('hashchange', onAddressChange);
    return () => window.removeEventListener('hashchange', onAddressChange);
  }, []);

  const effectiveWidth = useMemo(() => {
    if (isMobile) return 0;
    return drawerOpen ? drawerWidth : hoverOpen ? drawerWidth : railWidth;
  }, [isMobile, drawerOpen, hoverOpen]);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        // Check if returning from Google OAuth
        const params = new URLSearchParams(window.location.search);
        const authStatus = params.get('auth');
        const token = params.get('token');

        if (authStatus === 'success' && token) {
          // Verify token with backend to establish session
          await axios.post('/api/auth/google/verify', { access_token: token });
          window.history.replaceState({}, document.title, '/');
        }

        const response = await axios.get('/api/auth/status');
        if (response.data.authenticated) {
          setIsAuthenticated(true);
          setUser(response.data.user);
        } else {
          setIsAuthenticated(false);
          setUser(null);
        }
      } catch (error) {
        setIsAuthenticated(false);
        setUser(null);
      } finally {
        setIsCheckingAuth(false);
      }
    };
    checkAuth();
  }, []);

  const handleLogin = () => {
    window.location.href = `${API_BASE_URL}/api/auth/google`;
  };

  const handleLogout = async () => {
    try {
      await axios.post('/api/auth/logout');
      setIsAuthenticated(false);
      setUser(null);
      window.history.replaceState({}, document.title, '/');
      window.location.reload();
    } catch (error) {
      console.error('Logout failed:', error);
    }
  };

  const theme = useMemo(
    () =>
      createTheme({
        palette: {
          mode,
        },
      }),
    [mode]
  );

  const toggleColorMode = () => {
    const next = mode === 'light' ? 'dark' : 'light';
    setMode(next);
    localStorage.setItem('color_mode', next);
  };

  const handleNavigate = (tab, params = {}) => {
    if (tab === 'Photos' && params.date) {
      setActivePhotoDate(params.date);
    }
    goTo(tab);
    if (isMobile) setMobileOpen(false);
  };

  const handleDrawerToggle = useCallback(() => {
    if (isMobile) {
      setMobileOpen((o) => !o);
    } else {
      setDrawerOpen((o) => !o);
      setHoverOpen(false);
    }
  }, [isMobile]);

  const renderContent = () => {
    switch (activeTab) {
      case 'Dashboard':
        return (
          <Dashboard
            onNavigate={handleNavigate}
            onStartWorkout={(day, date) => {
              setActiveWorkoutDay({ ...day, selectedDate: date });
              goTo('Workouts');
            }}
          />
        );
      case 'Workouts':
        return (
          <Workouts
            draftKey={`workout_draft_${user?.id}`}
            activeDay={activeWorkoutDay}
            onActiveDayChange={setActiveWorkoutDay}
          />
        );
      case 'Measurements':
        return <Measurements />;
      case 'Photos':
        return (
          <Photos
            initialDate={activePhotoDate}
            onDateChange={setActivePhotoDate}
          />
        );
      case 'Sleep':
        return <Sleep />;
      case 'Mental Health':
        return <MentalHealth />;
      case 'Nutrition':
        return <Nutrition />;
      case 'Stat Builder':
        return <StatBuilder />;
      case 'Quests':
        return <TodoList />;
      case 'Activity':
        return <Activity />;
      case 'Connections':
        return <Connections />;
      default:
        return <Typography variant="h4">Welcome</Typography>;
    }
  };

  if (isCheckingAuth) {
    return (
      <ThemeProvider theme={theme}>
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            height: '100vh',
            bgcolor: 'background.default',
          }}
        >
          <CircularProgress />
        </Box>
      </ThemeProvider>
    );
  }

  if (!isAuthenticated) {
    return (
      <ThemeProvider theme={theme}>
        <CssBaseline enableColorScheme />
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            height: '100vh',
            bgcolor: 'background.default',
            backgroundImage:
              'radial-gradient(circle at 2% 10%, rgba(25, 118, 210, 0.05) 0%, transparent 20%), radial-gradient(circle at 98% 90%, rgba(25, 118, 210, 0.05) 0%, transparent 20%)',
          }}
        >
          <Paper
            elevation={3}
            sx={{ p: 5, textAlign: 'center', maxWidth: 400, borderRadius: 3 }}
          >
            <Typography
              variant="h4"
              gutterBottom
              fontWeight="bold"
              color="primary"
            >
              Health Tracker
            </Typography>
            <Typography variant="body1" sx={{ mb: 4, color: 'text.secondary' }}>
              Track your progress, workouts, and health data in one place.
            </Typography>
            <Button
              variant="contained"
              size="large"
              fullWidth
              startIcon={<GoogleIcon />}
              onClick={handleLogin}
              sx={{
                py: 1.5,
                textTransform: 'none',
                fontSize: '1.1rem',
                borderRadius: 2,
              }}
            >
              Sign in with Google
            </Button>
            <Typography
              variant="caption"
              sx={{ mt: 3, display: 'block', color: 'text.disabled' }}
            >
              Sign in to track your workouts, measurements, and progress photos.
            </Typography>
            <Typography
              variant="body2"
              sx={{ mt: 2, display: 'flex', gap: 2, justifyContent: 'center' }}
            >
              <Link href="/about.html">About</Link>
              <Link href="/privacy.html">Privacy policy</Link>
            </Typography>
          </Paper>
        </Box>
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider theme={theme}>
      <Box sx={{ display: 'flex', height: '100vh' }}>
        <CssBaseline enableColorScheme />
        <AppBar
          position="fixed"
          sx={{
            zIndex: (theme) => theme.zIndex.drawer + 1,
          }}
        >
          <Toolbar>
            <IconButton
              aria-label="Menu"
              color="inherit"
              edge="start"
              onClick={handleDrawerToggle}
              sx={{ mr: 2 }}
            >
              <MenuIcon />
            </IconButton>
            <Typography
              variant="h6"
              noWrap
              component="div"
              sx={{ flexGrow: 1 }}
            >
              Personal Health Dashboard
            </Typography>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              {user && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Typography
                    variant="body2"
                    sx={{ display: { xs: 'none', sm: 'block' } }}
                  >
                    {user.name}
                  </Typography>
                  <Avatar
                    src={user.picture}
                    alt={user.name}
                    sx={{ width: 32, height: 32 }}
                  />
                </Box>
              )}
              <Button color="inherit" onClick={handleLogout}>
                Logout
              </Button>
              <IconButton
                aria-label={mode === 'dark' ? 'Light theme' : 'Dark theme'}
                onClick={toggleColorMode}
                color="inherit"
              >
                {mode === 'dark' ? <Brightness7Icon /> : <Brightness4Icon />}
              </IconButton>
            </Box>
          </Toolbar>
        </AppBar>
        {/* Mobile drawer */}
        <Drawer
          variant="temporary"
          open={isMobile && mobileOpen}
          onClose={handleDrawerToggle}
          ModalProps={{ keepMounted: true }}
          sx={{
            display: { xs: 'block', md: 'none' },
            [`& .MuiDrawer-paper`]: {
              width: drawerWidth,
              boxSizing: 'border-box',
            },
          }}
        >
          <Toolbar />
          <Box sx={{ overflow: 'auto' }}>
            <List>
              {menuItems.map((item) => (
                <ListItem key={item.text} disablePadding>
                  <ListItemButton
                    selected={activeTab === item.text}
                    onClick={() => {
                      goTo(item.text);
                      setMobileOpen(false);
                    }}
                  >
                    <ListItemIcon>{item.icon}</ListItemIcon>
                    <ListItemText primary={item.text} />
                  </ListItemButton>
                </ListItem>
              ))}
            </List>
            <Divider />
          </Box>
        </Drawer>
        {/* Desktop drawer */}
        {!isMobile && (
          <Drawer
            variant="permanent"
            onMouseEnter={() => setHoverOpen(true)}
            onMouseLeave={() => setHoverOpen(false)}
            sx={{
              transition: 'width 0.2s ease',
              width: effectiveWidth,
              flexShrink: 0,
              [`& .MuiDrawer-paper`]: {
                width: effectiveWidth,
                boxSizing: 'border-box',
                transition: 'width 0.2s ease',
                overflowX: 'hidden',
              },
            }}
            open
          >
            <Toolbar />
            <Box sx={{ overflow: 'auto' }}>
              <List>
                {menuItems.map((item) => (
                  <ListItem key={item.text} disablePadding>
                    <ListItemButton
                      selected={activeTab === item.text}
                      onClick={() => goTo(item.text)}
                      sx={{
                        justifyContent:
                          effectiveWidth === railWidth
                            ? 'center'
                            : 'flex-start',
                        px: effectiveWidth === railWidth ? 0 : 2,
                      }}
                    >
                      <ListItemIcon
                        sx={{
                          minWidth: effectiveWidth === railWidth ? 0 : 56,
                          justifyContent: 'center',
                        }}
                      >
                        {item.icon}
                      </ListItemIcon>
                      {effectiveWidth > railWidth && (
                        <ListItemText primary={item.text} />
                      )}
                    </ListItemButton>
                  </ListItem>
                ))}
              </List>
              <Divider />
            </Box>
          </Drawer>
        )}
        <Box
          component="main"
          sx={{
            flexGrow: 1,
            p: { xs: 1.5, sm: 2, md: 3 },
            overflow: 'auto',
            display: 'flex',
            flexDirection: 'column',
            minWidth: 0,
            transition: 'margin-left 0.2s ease',
          }}
        >
          <Toolbar />
          {/* Active Component renders here */}
          <Box sx={{ flex: 1, minHeight: 0 }}>{renderContent()}</Box>
          <Notices />
        </Box>
      </Box>
    </ThemeProvider>
  );
}
