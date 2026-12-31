import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import Photos from './Photos';
import axios from '../api';
import Notices from './Notices';

vi.mock('../api');

const mockDates = [{ date: '2023-01-01' }, { date: '2023-01-15' }];
const mockPhotos = {
  date: '2023-01-01',
  front_path: 'https://res.cloudinary.com/demo/front',
  side_path: 'https://res.cloudinary.com/demo/side',
  back_path: 'https://res.cloudinary.com/demo/back',
};

describe('Photos Component', () => {
  beforeEach(() => {
    axios.get.mockImplementation((url) => {
      if (url === '/api/auth/status') {
        return Promise.resolve({ data: { authenticated: true } });
      }
      if (url === '/api/photos/dates') {
        return Promise.resolve({ data: mockDates });
      }
      if (url.startsWith('/api/photos/')) {
        return Promise.resolve({ data: mockPhotos });
      }
      return Promise.reject(new Error('not found'));
    });
    axios.post.mockResolvedValue({ data: { success: true } });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  test('renders correctly and fetches dates when authenticated', async () => {
    render(
      <>
        <Notices />
        <Photos />
      </>
    );

    // Wait for auth check to complete before asserting on main UI
    expect(await screen.findByText(/Progress Photos/i)).toBeInTheDocument();

    const date1Select = screen.getByLabelText(/Date 1/i);
    fireEvent.mouseDown(date1Select);

    expect(await screen.findByText('2023-01-01')).toBeInTheDocument();
    expect(await screen.findByText('2023-01-15')).toBeInTheDocument();
  });

  test('selecting a date fetches and displays photos', async () => {
    render(
      <>
        <Notices />
        <Photos />
      </>
    );

    // Wait for auth check to complete before interacting
    const date1Select = await screen.findByRole('combobox', {
      name: /Date 1/i,
    });
    fireEvent.mouseDown(date1Select);

    const option1 = await screen.findByRole('option', { name: '2023-01-01' });
    fireEvent.click(option1);

    expect(
      await screen.findByText('2023-01-01', { selector: 'h6' })
    ).toBeInTheDocument();

    const images = await screen.findAllByRole('img');
    // 3 images in selection preview + 3 images in view = 6
    // Actually, initially selection is empty.
    const frontImage = images.find(
      (img) => img.getAttribute('alt') === 'front'
    );
    expect(frontImage).toHaveAttribute(
      'src',
      'https://res.cloudinary.com/demo/front'
    );
  });

  test('deletes one photo after asking', async () => {
    axios.delete.mockResolvedValue({ data: {} });
    render(
      <>
        <Notices />
        <Photos initialDate="2023-01-01" />
      </>
    );
    fireEvent.click(
      await screen.findByRole('button', { name: 'Delete side photo' })
    );
    expect(axios.delete).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));

    expect(await screen.findByText('Photo deleted')).toBeInTheDocument();
    expect(axios.delete).toHaveBeenCalledWith('/api/photos/2023-01-01/side');
    expect(screen.queryByAltText('side')).not.toBeInTheDocument();
    expect(screen.getByAltText('front')).toBeInTheDocument();
  });

  test('comparing two dates fetches both sets of photos', async () => {
    render(
      <>
        <Notices />
        <Photos />
      </>
    );

    // Wait for auth check to complete before interacting
    const date1Select = await screen.findByRole('combobox', {
      name: /Date 1/i,
    });
    fireEvent.mouseDown(date1Select);
    fireEvent.click(await screen.findByRole('option', { name: '2023-01-01' }));

    const date2Select = screen.getByRole('combobox', { name: /Date 2/i });
    fireEvent.mouseDown(date2Select);
    fireEvent.click(await screen.findByRole('option', { name: '2023-01-15' }));

    expect(
      await screen.findByText('2023-01-01', { selector: 'h6' })
    ).toBeInTheDocument();
    expect(
      await screen.findByText('2023-01-15', { selector: 'h6' })
    ).toBeInTheDocument();
  });

  test('handles photo selection and upload', async () => {
    render(
      <>
        <Notices />
        <Photos />
      </>
    );

    // Wait for auth check to complete before interacting
    expect(await screen.findByText(/Upload New Photos/i)).toBeInTheDocument();

    const file = new File(['hello'], 'hello.png', { type: 'image/png' });
    // The inputs are hidden (display:none) — the component exposes data-testid for each
    const frontInput = screen.getByTestId('front-file-input');
    fireEvent.change(frontInput, { target: { files: [file] } });

    const uploadBtn = screen.getByRole('button', {
      name: /Upload photos/i,
    });
    expect(uploadBtn).not.toBeDisabled();

    fireEvent.click(uploadBtn);

    await waitFor(() => {
      expect(axios.post).toHaveBeenCalledWith(
        '/api/photos',
        expect.any(FormData),
        expect.any(Object)
      );
    });
    expect(await screen.findByText('Photos uploaded')).toBeInTheDocument();
  });

  test('shows login screen when not authenticated', async () => {
    axios.get.mockImplementation((url) => {
      if (url === '/api/auth/status') {
        return Promise.resolve({ data: { authenticated: false } });
      }
      return Promise.reject(new Error('not found'));
    });

    render(
      <>
        <Notices />
        <Photos />
      </>
    );

    expect(
      await screen.findByText(/Sign in to Track Progress/i)
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Sign in with Google/i })
    ).toBeInTheDocument();
  });
});
