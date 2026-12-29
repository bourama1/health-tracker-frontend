import { render, screen, fireEvent } from '@testing-library/react';
import AiInsights from './AiInsights';
import api from '../api';

jest.mock('../api');

test('shows HTML in an AI answer as plain text', async () => {
  window.HTMLElement.prototype.scrollIntoView = jest.fn();
  localStorage.setItem('ai_api_key', 'key');
  api.post.mockResolvedValue({
    data: { insights: '**Sleep** <img src=x onerror=alert(1)> & rest' },
  });

  render(<AiInsights data={[]} contextType="sleep" />);
  fireEvent.click(screen.getByText('AI Insights'));

  expect(
    await screen.findByText(/<img src=x onerror=alert\(1\)> & rest/)
  ).toBeInTheDocument();
  expect(document.querySelector('img')).toBeNull();
});
