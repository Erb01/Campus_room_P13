import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import App from './App';

describe('App UI render', () => {
  it('renders the header, room selector, time inputs, and action buttons without crashing', () => {
    const html = renderToStaticMarkup(<App />);
    expect(html).toContain('Smart Campus Room Availability');
    expect(html).toContain('Select a room');
    expect(html).toContain('Check Availability');
    expect(html).toContain('Reset');
  });

  it('renders the existing booking for the default room', () => {
    const html = renderToStaticMarkup(<App />);
    expect(html).toContain('600');
    expect(html).toContain('660');
  });

  it('renders the blocked-room indicator for B202', () => {
    const html = renderToStaticMarkup(<App />);
    expect(html).toContain('Blocked');
  });
});
