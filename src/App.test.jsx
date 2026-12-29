import { render, screen, fireEvent } from '@testing-library/react';
import App from './App';
import api from './api';

jest.mock('./api');

beforeEach(() => {
  window.location.hash = '';
});

test('renders dashboard title', async () => {
  api.get.mockImplementation((url) => {
    if (url === '/api/auth/status') {
      return Promise.resolve({ data: { authenticated: true } });
    }
    return Promise.resolve({ data: [] });
  });
  render(<App />);
  const linkElement = await screen.findByText(/Personal Health Dashboard/i);
  expect(linkElement).toBeInTheDocument();
});

test('navigates to different tabs', async () => {
  api.get.mockImplementation((url) => {
    if (url === '/api/auth/status') {
      return Promise.resolve({ data: { authenticated: true } });
    }
    return Promise.resolve({ data: [] });
  });
  render(<App />);

  // Default tab is Dashboard
  expect(
    await screen.findByRole('button', { name: /Dashboard/i })
  ).toBeInTheDocument();

  // Click on Measurements tab
  const measurementsTab = screen.getAllByRole('button', {
    name: /Measurements/i,
  })[0];
  fireEvent.click(measurementsTab);
  expect(await screen.findByText(/Body Measurements/i)).toBeInTheDocument();

  // Click on Photos tab
  const photosTab = screen.getAllByRole('button', { name: /Photos/i })[0];
  fireEvent.click(photosTab);
  expect(await screen.findByText(/Progress Photos/i)).toBeInTheDocument();

  // Click on Sleep tab
  const sleepTab = screen.getAllByRole('button', { name: /Sleep/i })[0];
  fireEvent.click(sleepTab);
  expect(await screen.findByText(/Sleep Analysis/i)).toBeInTheDocument();
});

test('remembers the theme', async () => {
  api.get.mockImplementation((url) =>
    Promise.resolve({
      data: url === '/api/auth/status' ? { authenticated: true } : [],
    })
  );
  const first = render(<App />);
  fireEvent.click(
    (await screen.findByTestId('Brightness7Icon')).closest('button')
  );
  first.unmount();
  render(<App />);
  expect(await screen.findByTestId('Brightness4Icon')).toBeInTheDocument();
});

test('keeps the page in the address', async () => {
  api.get.mockImplementation((url) =>
    Promise.resolve({
      data: url === '/api/auth/status' ? { authenticated: true } : [],
    })
  );
  window.location.hash = '#/measurements';
  render(<App />);
  expect(await screen.findByText('Body Measurements')).toBeInTheDocument();
  fireEvent.click(screen.getAllByRole('button', { name: 'Mental Health' })[0]);
  expect(await screen.findByText('Daily Check-In')).toBeInTheDocument();
  expect(window.location.hash).toBe('#/mental-health');
  window.history.back();
  expect(await screen.findByText('Body Measurements')).toBeInTheDocument();
});
